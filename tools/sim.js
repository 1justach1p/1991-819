#!/usr/bin/env node
/* 1991 · 八一九 —— 无界面对局模拟器
   用法：node tools/sim.js [N=2000] [strategies=random,greedy,lazy] [--seed=1] [--side=wh|gk] [--legw=1.2] [--traj] [--quiet] [--acts] [--ev]
   例：  node tools/sim.js 2000 greedy --traj
         node tools/sim.js 1000 random,greedy,lazy --side=gk      （以紧急委员会一方游玩）      */
'use strict';
const path = require('path');
const JS = path.join(__dirname, '..', 'js');

/* ---------- 可复现的随机数 ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(1);
Math.random = () => rng(); // data.js 里的 GK pressure 直接用了 Math.random

require(path.join(JS, 'data.js'));
require(path.join(JS, 'data_gk.js'));
require(path.join(JS, 'core.js'));
const D = globalThis.D, C = globalThis.C;
C.rand = () => rng();

/* ---------- 参数 ---------- */
const argv = process.argv.slice(2);
const opt = k => { const a = argv.find(x => x.startsWith('--' + k)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const pos = argv.filter(x => !x.startsWith('--'));
const N = +(pos[0] || 2000);
const STRATS = (pos[1] || 'random,greedy,lazy').split(',');
const SEED = +(opt('seed') || 1);
const TRAJ = !!opt('traj');
const SIDE = opt('side') === 'gk' ? 'gk' : 'wh';
const GK = SIDE === 'gk';
const LEGW = +(opt('legw') || 1.2); // gk 贪心对合法性的重视程度（调高 = 偏重宣传路线）

/* ---------- 工具 ---------- */
const NT = D.TURNS.length;
const lightClone = s => {
  const c = Object.assign({}, s);
  c.loc = Object.assign({}, s.loc); c.f = Object.assign({}, s.f); c.dec = Object.assign({}, s.dec);
  c.used = Object.assign({}, s.used); c.cd = Object.assign({}, s.cd); c.seen = Object.assign({}, s.seen);
  c.log = []; return c;
};
const pick = arr => arr[Math.floor(rng() * arr.length)];

function availableOpts(s) {
  const out = [];
  for (const l of C.locs(s)) for (const a of C.acts(s, l)) if (C.actStatus(s, l, a).ok) out.push({ kind: 'act', l, a, key: l.id + '.' + a.id });
  for (const d of C.decrees(s)) if (C.decStatus(s, d).ok) out.push({ kind: 'dec', d, a: d, key: 'dec.' + d.id });
  return out;
}
function runOpt(s, o) { return o.kind === 'act' ? C.doAct(s, o.l, o.a) : C.doDecree(s, o.d); }

/* ---------- 贪心：给“效果预览”打分 ----------
   在状态副本上应用效果，用一个可读的估值函数比较前后差值（玩家看标签时大致就是这么想的）。 */
const LOC_W = { lubyanka: 0.35, mvd: 0.25, mod: 0.3, ostankino: 0.3, garden: 0.3, mossovet: 0.15, echo: 0.15, leningrad: 0.2, world: 0.15 };
const LOC_STEP = { lubyanka: [20, 35], mvd: [20, 12], mod: [30, 12], ostankino: [30, 18], garden: [40, 8], mossovet: [0, 15], echo: [0, 8], leningrad: [30, 8], world: [30, 5] };
function V(s) {
  if (s.lose || s.split) return -1e5;
  if (s.win) return 1e5;
  const t = s.turn, left = Math.max(0, NT - t);
  const nightNow = !!C.T(s).night;
  let v = 0;
  v -= 3 * s.res;
  v -= (t <= 14 ? 2.2 : (s.res > 60 ? 1.2 : 0.3)) * s.storm;
  v += 1.2 * s.leg + 4 * Math.max(0, 20 - s.leg);
  v += 1.5 * s.army;
  v += 1.0 * s.voice;
  v += 0.7 * Math.min(s.def, 90);
  v += 2.5 * s.tanks;
  const k = s.crowd / 1000;
  v += Math.min(k, 120) * 0.9 + Math.max(0, k - 120) * 0.2;
  if (t >= 3) v -= 6 * Math.max(0, 4 - k);
  for (const id in LOC_W) {
    const x = s.loc[id];
    v += LOC_W[id] * x;
    if (x > LOC_STEP[id][0]) v += LOC_STEP[id][1];
  }
  const F = s.f;
  if (F.radioWH) v += 3 * left;
  if (F.strike) v += 1.0 * left;
  if (F.kobets && t <= 14) v += 6;
  if (F.gromov) v += 10;
  if (F.grachev) v += 10;
  if (F.shapo) v += 6;
  if (F.vremya) v += 30;
  if (F.tankSpeech) v += 8;
  if (F.food && nightNow) v += 6;
  if (F.stay && nightNow) v += 6;
  if (F.food && !nightNow) v += 0.5;
  if (F.echoOff) v -= 8;
  if (F.defyCurfew) v += 4;
  if (F.gorbyContact) v += 3;
  if (F.intel) v += 1;
  if (F.blockade) v += 1;
  if (F.noblood) v += 3;
  if (F.embassy) v -= 10;
  v -= 3 * Math.max(0, s.sep - 55);                 // 离心倾向：到 100 两边都输
  if (F.reserve) v += 4; if (F.treaty) v += 6;
  // 解锁价值：玩家看得到“需要第59号令/第61号令”的提示
  if (s.dec.d59 && !s.dec.d61) v += 10;
  if (s.dec.d61 && !s.dec.d63) v += 6;
  if (s.dec.d63) v += 4;
  return v;
}

/* ---------- 委员会一方的估值（--side=gk） ----------
   同一套世界数值，用 C.good / C.locGood 翻转方向；再加上委员会特有的东西：
   决心见底就输、群众/合法性压到门槛以下就赢、强攻 = 按成功率加权的胜利。 */
const GK_WIN = 1000;        // 委员会获胜（白宫陷落 / 人群散尽 / 外省倒戈 / 扣押 / 签字）
const GK_AFTER_FAIL = -550; // 强攻被拒绝或被击退之后的局面：大势已去，但还没输
// 地点：倾向越高（越支持白宫）越糟；越过门槛后有持续的被动效果
const GK_LOC_W = { lubyanka: 0.45, mvd: 0.25, mod: 0.3, ostankino: 0.3, garden: 0.3, mossovet: 0.15, echo: 0.1, leningrad: 0.2, world: 0.15 };
// 越过门槛后的代价 = 固定部分 + 每回合的被动效果 × 剩余回合（最多算 10 回合）：
//   卢比扬卡 > 20：进攻力量 −10、强攻准备每回合 −1；内务部 > 20：强攻准备 −0.5/回合；国防部 > 30：军队动摇 +2/回合；
//   奥斯坦基诺 > 30：舆论 +3/回合；花园环路 > 40：35% 坦克 +1；市政府 > 0：人群流入 +1200；回声 > 0：舆论 +2；
//   列宁格勒 > 30：合法性 +1、决心 −1/回合；华盛顿 > 30：合法性 +1/回合
const GK_LOC_STEP = { lubyanka: [20, 40, 2.2], mvd: [20, 4, 1.1], mod: [30, 4, 3], ostankino: [30, 4, 3], garden: [40, 3, 0.9], mossovet: [0, 3, 1.1], echo: [0, 2, 2], leningrad: [30, 3, 4.2], world: [30, 2, 1.2] };
const assaultP = s => 1 - C.holdChance(s); // 白宫陷落的概率（进攻力量低于门槛 → 0）
function Vgk(s) {
  if (s.split) return -GK_WIN;
  if (s.lose || s.gkEnd) return C.endingId(s) === 'junta' ? -GK_WIN : GK_WIN;
  if (s.win) return -GK_WIN;
  const t = s.turn;
  const g = k => C.good(s, k); // gk：leg/crowd/def/tanks/voice/army → −1，res/storm → +1
  let v = 0;
  // 决心：见底就是“瓦解”；第17回合结束时 > 60 才会有最后一次强攻
  v += g('res') * 3 * s.res - 5 * Math.max(0, 25 - s.res);
  v -= 3 * Math.max(0, s.sep - 55) + 4 * Math.max(0, s.hard - 45); // 离心倾向、强硬派：过线就输
  if (t >= 15) v += 4 * Math.min(12, Math.max(0, s.res - 48)); // 撑到最后：决心 > 60 才能再试一次
  // 强攻准备：凌晨三点之前最值钱；之后只对最后一次强攻有用
  v += g('storm') * (!s.assaultDone && t <= 14 ? 2.2 : 0.6) * s.storm;
  v += g('army') * 1.5 * s.army + g('voice') * 1.0 * s.voice;
  v += g('def') * 0.7 * Math.min(s.def, 90) + g('tanks') * 2.5 * s.tanks;
  v += g('leg') * LEGW * s.leg;
  const k = s.crowd / 1000;
  v += g('crowd') * (Math.min(k, 120) * 0.9 + Math.max(0, k - 120) * 0.2);
  // 接近另外两种胜利的门槛：合法性 ≤ 10（外省倒向委员会）、白宫前的人散尽
  const near = 4 * Math.max(0, 25 - s.leg) + (t >= 3 ? 7 * Math.max(0, 16 - k) : 0);
  const lg = C.locGood(s);
  for (const id in GK_LOC_W) {
    const x = s.loc[id];
    v += lg * GK_LOC_W[id] * x;
    const st = GK_LOC_STEP[id];
    // 回声电台被切断后，白宫一两个回合就能找到新线路：它的被动效果最多算 2 回合
    if (x > st[0] && !(id === 'echo' && s.f.echoOff)) v += lg * (st[1] + st[2] * Math.min(id === 'echo' ? 2 : 10, Math.max(0, NT - t)));
  }
  const F = s.f, left = Math.max(0, NT - t);
  if (F.echoOff) v += 3;
  if (F.curfew && !F.defyCurfew) v += Math.min(10, left);
  if (F.gorbyContact) v -= 3;
  if (F.vremyaBan && t <= 5) v += 10;
  if (F.written && !s.assaultDone) v += 10; // 书面命令：三点钟的命令有人签字（第二天下午起由下面的预估接管）
  if (F.patrol) v -= 2; // 夜里巡逻容易出事（隧道）
  if (s.dec.g1 && !s.dec.g2) v += 5;
  // 强攻：已经下令（或第14回合拍板）→ 按成功率加权
  if (s.pendingAssault || (F.goThunder && !s.assaultDone)) return evAssault(s, v);
  if (F.noThunder && !s.assaultDone) return v + near - (3 * 10 + 2.2 * 30); // 三点钟什么也没发生：还要再丢一截决心和准备
  // 第二天下午起，局面的价值越来越取决于三点钟那次强攻的胜算：
  // 按第14回合“下令执行”的效果（没有书面命令就有代价）预估；胜算太低则宁可取消
  let out = v + near;
  if (!s.assaultDone && t >= 9 && t <= 14) {
    const lam = Math.min(1, (t - 8) / 4);
    const c = lightClone(s); C.apply(c, goThunderEff());
    out = (1 - lam) * v + lam * Math.max(evAssault(c, v), v - 100) + near;
  }
  // 夜里：回合结束时白宫前的人少于门槛，委员会直接获胜——按预计的人数估一个概率
  const pc = crowdWinP(s);
  return pc > 0 ? pc * GK_WIN + (1 - pc) * out : out;
}
/* 夜间人群的粗略预测（照着 core.js 的规则：流入 × 夜间系数，流失 36% + 宵禁/雨 − 食物/留守，再加上白宫的号召） */
function crowdWinP(s) {
  const T = C.T(s), t = s.turn;
  if (!T.night || t < 5 || t >= NT) return 0;
  const thr = t + 1 >= 13 && !s.assaultDone ? 10000 : 6000;
  const inflow = (s.voice * 130 + Math.max(0, s.leg - 45) * 60 + (s.loc.mossovet > 0 ? 1200 : 0)) * (0.3 + s.storm / 200);
  const outR = 0.36 + (s.f.curfew && !s.f.defyCurfew ? 0.10 : 0) + (T.rain ? 0.05 : 0) - (s.f.food ? 0.08 : 0) - (s.f.stay ? 0.08 : 0);
  const pred = s.crowd * (1 - outR) + inflow + 1500;
  return C.clamp((thr - pred) / 6000 + 0.5, 0, 1);
}
function evAssault(s, v) { const p = assaultP(s); return p * GK_WIN + (1 - p) * Math.min(GK_AFTER_FAIL, v - 250); }
const goThunderEff = () => { const e = C.ev('g_thunder_hour'); return (e && e.choices[0].eff) || { flag: 'goThunder' }; };
const VAL = GK ? Vgk : V;
function evalOutcomes(s, outs) {
  const base = VAL(s); let tot = 0;
  for (const [p, eff] of outs) {
    if (p <= 0) continue;
    const c = lightClone(s); C.apply(c, eff); tot += p * (VAL(c) - base);
  }
  return tot;
}
function actOutcomes(s, a) {
  if (a.chance) { const p = C.prob(s, a); return [[p, a.ok], [1 - p, a.fail]]; }
  return [[1, a.eff]];
}
function choiceOutcomes(s, ch) {
  if (ch.chance) { const p = C.clamp(ch.chance(s), 0.05, 0.95); return [[p, ch.ok], [1 - p, ch.fail]]; }
  return [[1, ch.eff]];
}
const ORDER_VALUE = 12; // 一条指令大约值多少

const STRATEGIES = {
  random: {
    choose: (s, e) => Math.floor(rng() * e.choices.length),
    orders(s, rec) {
      while (s.orders > 0 && !C.over(s)) {
        const os = availableOpts(s); if (!os.length) break;
        const o = pick(os); rec(o); runOpt(s, o);
      }
    },
  },
  greedy: {
    choose(s, e) {
      let best = 0, bv = -Infinity;
      e.choices.forEach((ch, i) => {
        let v = evalOutcomes(s, choiceOutcomes(s, ch));
        if (ch.eff && ch.eff.orders) v += ch.eff.orders * ORDER_VALUE; // eff.orders 已经被 V 忽略，这里补上代价
        if (v > bv) { bv = v; best = i; }
      });
      return best;
    },
    orders(s, rec) {
      while (s.orders > 0 && !C.over(s)) {
        const os = availableOpts(s); if (!os.length) break;
        let best = null, bv = -Infinity;
        for (const o of os) {
          const v = evalOutcomes(s, actOutcomes(s, o.a)) + rng() * 0.5; // 打破平局
          if (v > bv) { bv = v; best = o; }
        }
        rec(best); runOpt(s, best);
      }
    },
  },
  lazy: {
    choose: () => 0,
    orders(s, rec) {
      // 白宫：只用“白宫”的第一个可用行动；委员会：只用克里姆林宫的第一个可用行动
      const hq = C.loc(C.isGK(s) ? D.GKS.hq : 'wh');
      const a = C.acts(s, hq).find(a => C.actStatus(s, hq, a).ok);
      if (a) { const o = { kind: 'act', l: hq, a, key: hq.id + '.' + a.id }; rec(o); runOpt(s, o); }
    },
  },
};

/* ---------- 一局 ---------- */
function playGame(strat) {
  const S = STRATEGIES[strat];
  const s = C.newState(SIDE, opt('diff') || 'normal');
  const g = { acts: {}, th: null, thTurn: null, snaps: [], tunnel: false, evChoices: {}, ths: [], actTurns: {}, avail: {} };
  const rec = o => { g.acts[o.key] = (g.acts[o.key] || 0) + 1; (g.actTurns[o.key] = g.actTurns[o.key] || []).push(s.turn); };
  const thunder0 = C.thunder;
  C.thunder = function (st) {
    const pre = { storm: st.storm, res: st.res, army: st.army, def: st.def, crowd: st.crowd, tanks: st.tanks };
    const forced = !!(st.thForced || st.pendingAssault), go = !!st.f.goThunder, p = 1 - C.holdChance(st);
    const id = thunder0(st); g.thTurn = st.turn; g.th = id; g.thA = st.th.a; g.thD = st.th.d; g.thPre = pre;
    g.ths.push({ id: id.replace(/^g_/, ''), t: st.turn, forced, go, p, ordered: !!g.acts['mod.early'] && st.turn <= 13 });
    return id;
  };
  let guard = 0;
  try {
    for (;;) {
      if (++guard > 40) throw new Error('loop guard');
      C.startTurn(s);
      for (let id; (id = C.nextEvent(s)); ) {
        const e = C.ev(id);
        C.openEvent(s, id);
        if (id === 'tunnel' || id === 'g_tunnel') g.tunnel = true;
        const i = S.choose(s, e);
        g.evChoices[id] = i;
        C.choose(s, id, i);
        if (C.over(s)) break;
      }
      if (C.over(s)) break;
      C.afterQueue(s);
      if (C.over(s)) break;
      if (s.turn >= NT) break; // 不应发生
      if (GK) for (const o of availableOpts(s)) g.avail[o.key] = (g.avail[o.key] || 0) + 1; // 本回合开始时可用（统计利用率）
      S.orders(s, rec);
      if (C.over(s)) break;
      C.endTurn(s);
      g.snaps.push({ turn: s.turn - 1, leg: s.leg, crowd: s.crowd, def: s.def, tanks: s.tanks, voice: s.voice, army: s.army, res: s.res, storm: s.storm });
      if (C.over(s)) break;
    }
  } finally { C.thunder = thunder0; }
  g.s = s;
  return g;
}

/* ---------- 统计 ---------- */
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-');
const avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
function runStrategy(strat) {
  rng = mulberry32(SEED * 7919 + strat.length * 104729 + strat.charCodeAt(0));
  const R = { n: N, win: {}, lose: {}, endTurn: {}, th: {}, thTurn: {}, peak: [], fin: { leg: [], res: [], storm: [], army: [], tanks: [], def: [], voice: [], crowd: [] },
    tunnel: 0, blood: 0, thx: [], minCrowd: [], minLeg: [], acts: {}, actGames: {}, pin: {}, pinN: 0, early: 0, late: 0, cap: 0, traj: [], ev: {}, wins: 0, loses: 0, none: 0, fallenByTurn: {} };
  for (let i = 0; i < N; i++) {
    const g = playGame(strat), s = g.s;
    R.endings = R.endings || {}; R.endings[C.over(s) ? C.endingId(s) : 'none'] = (R.endings[C.over(s) ? C.endingId(s) : 'none'] || 0) + 1;
    if (s.win) { R.wins++; R.win[s.win] = (R.win[s.win] || 0) + 1; if (s.winTurn <= 12) R.early++; if (s.winTurn >= 13) R.late++; }
    else if (s.lose) { R.loses++; R.lose[s.lose] = (R.lose[s.lose] || 0) + 1; }
    else if (s.split) R.split = (R.split || 0) + 1;
    else R.none++;
    const et = s.win ? s.winTurn : s.turn;
    R.endTurn[et] = (R.endTurn[et] || 0) + 1;
    const th = g.th ? g.th + '@' + g.thTurn : 'none';
    R.th[g.th || 'none'] = (R.th[g.th || 'none'] || 0) + 1;
    if (g.th) R.thx.push(Object.assign({ id: g.th, t: g.thTurn, a: g.thA, d: g.thD }, g.thPre));
    R.thTurn[th] = (R.thTurn[th] || 0) + 1;
    R.peak.push(s.peak); if (s.peak >= 250000) R.cap++;
    for (const k in R.fin) R.fin[k].push(s[k]);
    if (g.tunnel) { R.tunnel++; if (s.f.blood) R.blood++; }
    for (const k in g.acts) { R.acts[k] = (R.acts[k] || 0) + g.acts[k]; R.actGames[k] = (R.actGames[k] || 0) + 1; }
    { const late = g.snaps.filter(x => x.turn >= 4); if (late.length) { R.minCrowd.push(Math.min(...late.map(x => x.crowd))); R.minLeg.push(Math.min(...late.map(x => x.leg))); } }
    for (const sn of g.snaps) {
      R.pinN++;
      for (const k of ['leg', 'def', 'voice', 'army', 'res', 'storm']) {
        if (sn[k] <= 0) R.pin[k + '=0'] = (R.pin[k + '=0'] || 0) + 1;
        if (sn[k] >= 100) R.pin[k + '=100'] = (R.pin[k + '=100'] || 0) + 1;
      }
      (R.traj[sn.turn] = R.traj[sn.turn] || []).push(sn);
    }
    for (const id in g.evChoices) { const key = id + '#' + g.evChoices[id]; R.ev[key] = (R.ev[key] || 0) + 1; }
    if (GK) gkTally(R, g, s);
  }
  return R;
}

/* ---------- 委员会一方的统计：委员会赢 = s.lose / s.gkEnd，委员会输 = s.win ---------- */
const inc = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1); };
function gkTally(R, g, s) {
  const G = R.gk = R.gk || { win: {}, lose: {}, wins: 0, loses: 0, none: 0, endTurn: {}, early: {}, earlyN: 0, th: {}, thKind: {}, launched: 0, fallen: 0,
    gamesLaunched: 0, pFallen: [], pFailed: [], turns: 0, maxStreak: {}, kindOutcome: {}, avail: {} };
  for (const k in g.avail) inc(G.avail, k, g.avail[k]);
  const et = s.gkEnd || s.win ? s.winTurn : s.turn;
  const eid = C.over(s) ? C.endingId(s) : null;
  if (eid === 'junta' || eid === 'split') { G.loses++; inc(G.lose, eid); }
  else if (s.lose || s.gkEnd) { G.wins++; inc(G.win, eid); }
  else if (s.win) { G.loses++; inc(G.lose, s.win); }
  else G.none++;
  inc(G.endTurn, et);
  if (et <= 12) { G.earlyN++; inc(G.early, s.win ? 'lose:' + s.win : C.endingId(s)); }
  let launched = false;
  for (const x of g.ths) {
    const kind = x.t === 14 ? (x.go ? '03:00 ordered' : '03:00 auto') : x.t >= 18 ? 'final(18)' : x.ordered ? 'early ordered' : 'early storm100';
    inc(G.th, x.id); inc(G.thKind, kind);
    if (x.id !== 'th_quiet') {
      launched = true; G.launched++; inc(G.kindOutcome, kind + ' ' + x.id);
      if (x.id === 'th_fallen') { G.fallen++; G.pFallen.push(x.p); } else G.pFailed.push(x.p);
    }
  }
  if (launched) G.gamesLaunched++;
  G.turns += Math.min(et, NT);
  // 同一个行动连续使用的最长回合数（检查是否每回合都在刷同一个行动）
  for (const k in g.actTurns) {
    const ts = [...new Set(g.actTurns[k])].sort((a, b) => a - b); let best = 1, cur = 1;
    for (let i = 1; i < ts.length; i++) { cur = ts[i] === ts[i - 1] + 1 ? cur + 1 : 1; if (cur > best) best = cur; }
    (G.maxStreak[k] = G.maxStreak[k] || []).push(best);
  }
}
function gkReport(strat, R) {
  const G = R.gk, L = [];
  const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', ');
  L.push('=== gk ' + strat + '  (N=' + R.n + ', seed=' + SEED + ') ===');
  L.push('committee WIN ' + pct(G.wins, R.n) + '  [' + list(G.win) + ']');
  L.push('committee LOSE ' + pct(G.loses, R.n) + '  [' + list(G.lose) + ']' + (G.none ? '  UNRESOLVED ' + G.none : ''));
  L.push('endings: ' + Object.entries(R.endings || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', '));
  L.push('early endings (turn<=12): ' + pct(G.earlyN, R.n) + '  [' + list(G.early) + ']');
  L.push('end turn: ' + Object.keys(G.endTurn).sort((a, b) => a - b).map(k => k + ':' + pct(G.endTurn[k], R.n)).join(' '));
  L.push('assault results (per game): ' + list(G.th));
  L.push('assault kinds: ' + list(G.thKind));
  L.push('launched (not quiet): ' + G.launched + ' in ' + pct(G.gamesLaunched, R.n) + ' of games;  fallen ' + pct(G.fallen, G.launched) + ' of launched' +
    '  (est. p avg: fallen ' + avg(G.pFallen).toFixed(2) + ', failed ' + avg(G.pFailed).toFixed(2) + ')');
  L.push('  by kind: ' + Object.entries(G.kindOutcome).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
  {
    const at14 = R.thx.filter(x => x.t === 14 && x.id !== 'g_th_quiet');
    if (at14.length) {
      const m = k => avg(at14.map(x => x[k])).toFixed(k === 'crowd' ? 0 : 1);
      L.push('  @14 launched avg: atk ' + m('a') + ' dfn ' + m('d') + ' storm ' + m('storm') + ' res ' + m('res') + ' army ' + m('army') + ' def ' + m('def') + ' crowd ' + m('crowd') + ' tanks ' + m('tanks') +
        '  atk<REF ' + pct(at14.filter(x => x.a < C.REFUSE).length, at14.length));
    }
  }
  const pk = R.peak.slice().sort((a, b) => a - b), q = f => pk[Math.floor(f * (pk.length - 1))];
  L.push('peak crowd: avg ' + Math.round(avg(pk)) + '  p10 ' + q(0.1) + '  p50 ' + q(0.5) + '  p90 ' + q(0.9));
  { const qq = (arr, f) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.floor(f * (a.length - 1))]; };
    L.push('min crowd (t>=4) p5 ' + qq(R.minCrowd, 0.05) + ' p25 ' + qq(R.minCrowd, 0.25) + ' p50 ' + qq(R.minCrowd, 0.5) + '   min leg p5 ' + qq(R.minLeg, 0.05) + ' p25 ' + qq(R.minLeg, 0.25) + ' p50 ' + qq(R.minLeg, 0.5)); }
  L.push('final avg: ' + Object.keys(R.fin).map(k => k + ' ' + avg(R.fin[k]).toFixed(k === 'crowd' ? 0 : 1)).join('  '));
  L.push('tunnel seen ' + pct(R.tunnel, R.n) + ', deaths ' + pct(R.blood, R.tunnel) + ' of those');
  L.push('pinned (share of turn-end samples): ' + (Object.entries(R.pin).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.pinN)).join(', ') || 'none'));
  if (strat === 'greedy' || opt('acts')) {
    L.push('actions (avg uses/game | % games used | uses per turn available | avg longest run of consecutive turns):');
    const keys = [], st = C.newState('gk');
    D.LOCS.forEach(l => C.acts(st, l).forEach(a => keys.push(l.id + '.' + a.id)));
    C.decrees(st).forEach(d => keys.push('dec.' + d.id));
    const rows = keys.map(k => '  ' + k.padEnd(22) + ((R.acts[k] || 0) / R.n).toFixed(2).padStart(5) + ' ' + pct(R.actGames[k] || 0, R.n).padStart(6) + ' ' + pct(R.acts[k] || 0, G.avail[k] || 0).padStart(6) + ' ' + avg(G.maxStreak[k] || []).toFixed(1).padStart(4));
    for (let i = 0; i < rows.length; i += 3) L.push(rows.slice(i, i + 3).join('  '));
  }
  if (opt('ev') && (strat === 'greedy' || opt('ev') === 'all')) {
    L.push('event choices:');
    const byEv = {};
    for (const k in R.ev) { const [id, i] = k.split('#'); (byEv[id] = byEv[id] || {})[i] = R.ev[k]; }
    for (const id in byEv) L.push('  ' + id.padEnd(16) + Object.entries(byEv[id]).map(([i, v]) => i + ':' + v).join(' '));
  }
  if (TRAJ) {
    L.push('trajectory (avg at end of turn, alive games):');
    L.push('  t   n     leg  crowd   def tanks voice army  res storm');
    R.traj.forEach((arr, t) => {
      if (!arr) return;
      const a = k => avg(arr.map(x => x[k]));
      L.push('  ' + String(t).padStart(2) + ' ' + String(arr.length).padStart(5) + '  ' + a('leg').toFixed(0).padStart(4) + ' ' + Math.round(a('crowd')).toString().padStart(6) + ' ' +
        a('def').toFixed(0).padStart(5) + ' ' + a('tanks').toFixed(1).padStart(5) + ' ' + a('voice').toFixed(0).padStart(5) + ' ' + a('army').toFixed(0).padStart(4) + ' ' + a('res').toFixed(0).padStart(4) + ' ' + a('storm').toFixed(0).padStart(5));
    });
  }
  return L.join('\n');
}

function report(strat, R) {
  if (GK) return gkReport(strat, R);
  const L = [];
  L.push('=== ' + strat + '  (N=' + R.n + ', seed=' + SEED + ') ===');
  L.push('win ' + pct(R.wins, R.n) + '  [' + Object.entries(R.win).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', ') + ']');
  L.push('lose ' + pct(R.loses, R.n) + '  [' + Object.entries(R.lose).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', ') + ']' + (R.none ? '  UNRESOLVED ' + R.none : ''));
  L.push('endings: ' + Object.entries(R.endings || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', '));
  L.push('early collapse/win (winTurn<=12): ' + pct(R.early, R.n) + '   late win (winTurn>=13): ' + pct(R.late, R.n));
  L.push('end turn: ' + Object.keys(R.endTurn).sort((a, b) => a - b).map(k => k + ':' + pct(R.endTurn[k], R.n)).join(' '));
  L.push('assault: ' + Object.entries(R.th).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', '));
  L.push('assault@turn: ' + Object.entries(R.thTurn).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.n)).join(', '));
  {
    const at14 = R.thx.filter(x => x.t === 14);
    if (at14.length) {
      const m = k => avg(at14.map(x => x[k])).toFixed(k === 'crowd' ? 0 : 1);
      L.push('  @14 avg: atk ' + m('a') + ' dfn ' + m('d') + ' storm ' + m('storm') + ' res ' + m('res') + ' army ' + m('army') + ' def ' + m('def') + ' crowd ' + m('crowd') + ' tanks ' + m('tanks') +
        '  storm<45 ' + pct(at14.filter(x => x.storm < 45).length, at14.length) + '  atk<REF ' + pct(at14.filter(x => x.a < C.REFUSE).length, at14.length));
    }
  }
  const pk = R.peak.slice().sort((a, b) => a - b), q = f => pk[Math.floor(f * (pk.length - 1))];
  L.push('peak crowd: avg ' + Math.round(avg(pk)) + '  p10 ' + q(0.1) + '  p50 ' + q(0.5) + '  p90 ' + q(0.9) + '  hit cap ' + pct(R.cap, R.n));
  { const qq = (arr, f) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.floor(f * (a.length - 1))]; };
    L.push('min crowd (t>=4) p5 ' + qq(R.minCrowd, 0.05) + ' p25 ' + qq(R.minCrowd, 0.25) + ' p50 ' + qq(R.minCrowd, 0.5) + '   min leg p5 ' + qq(R.minLeg, 0.05) + ' p25 ' + qq(R.minLeg, 0.25) + ' p50 ' + qq(R.minLeg, 0.5)); }
  L.push('final avg: ' + Object.keys(R.fin).map(k => k + ' ' + avg(R.fin[k]).toFixed(k === 'crowd' ? 0 : 1)).join('  '));
  L.push('tunnel seen ' + pct(R.tunnel, R.n) + ', deaths ' + pct(R.blood, R.tunnel) + ' of those');
  L.push('pinned (share of turn-end samples): ' + (Object.entries(R.pin).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pct(v, R.pinN)).join(', ') || 'none'));
  if (strat === 'greedy' || opt('acts')) {
    L.push('actions (avg uses/game | % games used):');
    const keys = [];
    D.LOCS.forEach(l => l.acts.forEach(a => keys.push(l.id + '.' + a.id)));
    D.DECREES.forEach(d => keys.push('dec.' + d.id));
    const rows = keys.map(k => '  ' + k.padEnd(20) + ((R.acts[k] || 0) / R.n).toFixed(2).padStart(6) + '  ' + pct(R.actGames[k] || 0, R.n).padStart(7));
    for (let i = 0; i < rows.length; i += 3) L.push(rows.slice(i, i + 3).join('   '));
  }
  if (opt('ev') && (strat === 'greedy' || opt('ev') === 'all')) {
    L.push('event choices:');
    const byEv = {};
    for (const k in R.ev) { const [id, i] = k.split('#'); (byEv[id] = byEv[id] || {})[i] = R.ev[k]; }
    for (const id in byEv) L.push('  ' + id.padEnd(14) + Object.entries(byEv[id]).map(([i, v]) => i + ':' + v).join(' '));
  }
  if (TRAJ) {
    L.push('trajectory (avg at end of turn, alive games):');
    L.push('  t   n     leg  crowd   def tanks voice army  res storm');
    R.traj.forEach((arr, t) => {
      if (!arr) return;
      const a = k => avg(arr.map(x => x[k]));
      L.push('  ' + String(t).padStart(2) + ' ' + String(arr.length).padStart(5) + '  ' + a('leg').toFixed(0).padStart(4) + ' ' + Math.round(a('crowd')).toString().padStart(6) + ' ' +
        a('def').toFixed(0).padStart(5) + ' ' + a('tanks').toFixed(1).padStart(5) + ' ' + a('voice').toFixed(0).padStart(5) + ' ' + a('army').toFixed(0).padStart(4) + ' ' + a('res').toFixed(0).padStart(4) + ' ' + a('storm').toFixed(0).padStart(5));
    });
  }
  return L.join('\n');
}

if (require.main === module) {
  const t0 = Date.now();
  for (const st of STRATS) {
    if (!STRATEGIES[st]) { console.error('unknown strategy ' + st); continue; }
    console.log(report(st, runStrategy(st)));
    console.log('');
  }
  if (!opt('quiet')) console.log('(' + ((Date.now() - t0) / 1000).toFixed(1) + 's)');
}
module.exports = { playGame, runStrategy, report, STRATEGIES, V, Vgk, SIDE };
