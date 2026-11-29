/* 1991 · 八一九 —— 规则与状态（不依赖界面，可在 Node 里模拟） */
(function (root) {
'use strict';
const D = root.D;
const C = {};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
C.clamp = clamp;
C.rand = Math.random;

C.T = s => D.TURNS[Math.min(s.turn, D.TURNS.length - 1)];
C.loc = id => D.LOCS.find(l => l.id === id);
const GKS = () => D.GKS || null;
C.isGK = s => !!s && s.side === 'gk';
C.ev = id => D.EVENTS.find(e => e.id === id) || C.SPECIAL[id] ||
  (GKS() && (GKS().events.find(e => e.id === id) || (GKS().special || {})[id])) || C.epiEv(id) || null;
C.isSpecial = id => !!(C.SPECIAL[id] || (GKS() && (GKS().special || {})[id]));
/* 阵营相关的内容 */
C.events = s => (C.isGK(s) ? GKS().events : D.EVENTS);
C.acts = (s, l) => (C.isGK(s) ? (GKS().acts[l.id] || []) : l.acts);
C.decrees = s => (C.isGK(s) ? GKS().decrees : D.DECREES);
C.who = (s, l) => (C.isGK(s) && GKS().who && GKS().who[l.id]) || l.who;
C.locDesc = (s, l) => (C.isGK(s) && GKS().locDesc && GKS().locDesc[l.id]) || l.desc;
/* 某项数值增加对当前玩家是否有利：1 / -1 */
C.good = (s, k) => (D.STATS[k] ? D.STATS[k].good : 1) * (C.isGK(s) && k !== 'orders' && !(D.STATS[k] && D.STATS[k].both) ? -1 : 1);
C.locGood = s => (C.isGK(s) ? -1 : 1);
C.over = s => !!(s.win || s.lose || s.gkEnd || s.split);
/* 隐藏势力：地点只在满足条件、且属于当前阵营时出现在地图上 */
C.visible = (s, l) => (!l.side || l.side === s.side) && (!l.show || !!l.show(s));
C.locs = s => D.LOCS.filter(l => C.visible(s, l));
C.SPLIT = 100;      // 离心倾向到 100：各共和国各奔东西，两边都输
C.JUNTA_WIN = 60;   // 委员会获胜时强硬派 ≥ 60：结局变成“军政府”
C.JUNTA = 100;      // 强硬派到 100：立即“军政府”
/* 委员会撑到8月26日、让最高苏维埃批准紧急状态的条件 */
C.sovietReady = s => !!(s.dec.gSoviet && s.f.lukyanov && s.f.soyuz && !s.f.assaultBlood && !s.f.blood && s.res >= 50);

/* ---------- 难度 ----------
   所有参数都按“对玩家有利”的方向定义，两个阵营通用：
   orders 每回合指令；ai 对手每回合多/少行动几次（可以是小数：-0.5 = 隔一回合少一次）；
   luck 强攻时运气偏向玩家的点数（±35 的骰子上加减）；
   drift 委员会决心每回合朝对玩家有利的方向漂移多少；start 开局局势偏向玩家的程度。 */
C.DIFFS = {
  easy:   { n: '简单', d: '对手更消极，运气站在你这边。', orders: 3, ai: -0.5, luck: 7, drift: 1.0, start: 1 },
  normal: { n: '普通', d: '本来的平衡。', orders: 3, ai: 0, luck: 0, drift: 0, start: 0 },
  hard:   { n: '困难', d: '对手更强硬，运气不站在你这边。', orders: 3, ai: 0, luck: -10, drift: -1.0, start: -1 },
};
const hasDiff = d => Object.prototype.hasOwnProperty.call(C.DIFFS, d);
C.dif = s => (s && hasDiff(s.diff) ? C.DIFFS[s.diff] : C.DIFFS.normal);

C.newState = function (side, diff) {
  const s = {
    diff: hasDiff(diff) ? diff : 'normal',
    side: side === 'gk' ? 'gk' : 'wh',
    turn: 0, orders: D.ORDERS,
    leg: 50, crowd: 0, def: 6, tanks: 0, voice: 10, army: 20, res: 80, storm: 10, sep: 10, hard: 0,
    loc: {}, f: {}, dec: {}, used: {}, cd: {}, seen: {},
    log: [], queue: [], peak: 0, prev: null, win: null, lose: null, winTurn: null,
  };
  D.LOCS.forEach(l => { s.loc[l.id] = l.fixed != null ? l.fixed : (l.loy || 0); });
  const st = C.dif(s).start, pg = s.side === 'gk' ? -1 : 1; // pg：白宫一方为 1
  if (st) { s.res -= 8 * st * pg; s.leg += 4 * st * pg; s.storm -= 4 * st * pg; }
  s.orders = C.dif(s).orders;
  C.norm(s);
  return s;
};

C.norm = function (s) {
  s.leg = clamp(Math.round(s.leg), 0, 100);
  s.def = clamp(Math.round(s.def), 0, 100);
  s.voice = clamp(Math.round(s.voice), 0, 100);
  s.army = clamp(Math.round(s.army), 0, 100);
  s.res = clamp(Math.round(s.res), 0, 100);
  s.storm = clamp(Math.round(s.storm), 0, 100);
  s.tanks = clamp(Math.round(s.tanks), 0, 30);
  s.sep = clamp(Math.round(s.sep || 0), 0, 100);
  s.hard = clamp(Math.round(s.hard || 0), 0, 100);
  s.crowd = clamp(Math.round(s.crowd / 10) * 10, 0, 250000);
  s.orders = Math.max(0, s.orders);
  if (s.crowd > s.peak) s.peak = s.crowd;
  if (s.tanks > (s.peakTanks || 0)) s.peakTanks = s.tanks;
};

const resolve = (s, e) => (typeof e === 'function' ? e(s) : e) || {};

/* 应用效果，返回实际变化（用于日志） */
C.apply = function (s, e0) {
  const e = resolve(s, e0); const out = [];
  for (const k in e) {
    const v = e[k];
    if (k in D.STATS) {
      const before = s[k]; s[k] += v; C.norm(s);
      out.push({ k, v: s[k] - before });
    } else if (k === 'crowdPct') {
      const before = s.crowd; s.crowd += s.crowd * v / 100; C.norm(s);
      out.push({ k: 'crowd', v: s.crowd - before });
    } else if (k === 'loc') {
      for (const id in v) {
        if (C.loc(id).fixed != null) continue;
        const before = s.loc[id]; s.loc[id] = clamp(s.loc[id] + v[id], -100, 100);
        out.push({ loc: id, v: s.loc[id] - before });
      }
    } else if (k === 'flag') [].concat(v).forEach(f => { s.f[f] = true; });
    else if (k === 'unflag') [].concat(v).forEach(f => { delete s.f[f]; });
    else if (k === 'win') { s.win = v; s.winTurn = s.turn; }
    else if (k === 'lose') s.lose = v;
    else if (k === 'assault') { if (v && !s.assaultDone) s.pendingAssault = true; }
    else if (k === 'end') { s.gkEnd = v; s.winTurn = s.turn; }
    else if (k === 'ep' && s.ep) {
      for (const m in v) {
        const before = s.ep.v[m] || 0; s.ep.v[m] = clamp(Math.round(before + v[m]), 0, 100);
        out.push({ ep: m, v: s.ep.v[m] - before });
      }
    }
  }
  C.norm(s);
  return out;
};

const fmtN = n => { const a = Math.abs(n); return (n < 0 ? '-' : '') + (a >= 10000 ? (a / 10000).toFixed(1).replace(/\.0$/, '') + '万' : '' + a); };
C.fmtN = fmtN;
const sgn = (v, k) => (v > 0 ? '+' : '-') + (k === 'crowd' ? fmtN(Math.abs(v)) : Math.abs(v));
/* 数值在界面上的名字：委员会一方看的是白宫的数值，名字前加“白宫” */
const GK_NAMES = { leg: '白宫合法性', crowd: '白宫前群众', def: '白宫工事', voice: '白宫舆论' };
C.statName = (s, k) => (C.isGK(s) && GK_NAMES[k]) || (D.STATS[k] ? D.STATS[k].n : k);

/* 效果预览标签：c = g(好) / b(坏) / n(中性) / w(胜利) */
C.chips = function (s, e0) {
  const e = resolve(s, e0); const out = [];
  const gc = (v, g) => (v * g > 0 ? 'g' : 'b');
  for (const k in e) {
    const v = e[k];
    if (k in D.STATS) { if (v) out.push({ t: C.statName(s, k) + ' ' + sgn(v, k), c: gc(v, C.good(s, k)) }); }
    else if (k === 'crowdPct') out.push({ t: C.statName(s, 'crowd') + ' ' + (v > 0 ? '+' : '-') + Math.abs(v) + '%', c: gc(v, C.good(s, 'crowd')) });
    else if (k === 'loc') for (const id in v) out.push({ t: C.loc(id).n + ' ' + sgn(v[id]), c: gc(v[id], C.locGood(s)) });
    else if (k === 'flag') [].concat(v).forEach(f => { if (D.FLAGS[f]) out.push({ t: D.FLAGS[f], c: 'n' }); });
    else if (k === 'unflag') [].concat(v).forEach(f => { if (f === 'echoOff') out.push({ t: '电台恢复', c: C.isGK(s) ? 'b' : 'g' }); });
    else if (k === 'win') out.push({ t: '结束政变', c: C.isGK(s) ? 'b' : 'w' });
    else if (k === 'assault') out.push({ t: '下令强攻：下一回合开始时执行', c: 'w' });
    else if (k === 'end') out.push({ t: '结束游戏', c: 'w' });
    else if (k === 'ep') { const M = C.epiMeters(s); for (const m in v) if (v[m] && M[m]) out.push({ t: M[m].n + ' ' + sgn(v[m]), c: gc(v[m], M[m].good) }); }
  }
  return out;
};
C.changeChips = function (ch, s) {
  const M = C.epiMeters(s);
  return ch.filter(x => x.v && (!x.ep || M[x.ep])).map(x => x.loc
    ? { t: C.loc(x.loc).n + ' ' + sgn(x.v), c: x.v * C.locGood(s) > 0 ? 'g' : 'b' }
    : x.ep ? { t: M[x.ep].n + ' ' + sgn(x.v), c: x.v * M[x.ep].good > 0 ? 'g' : 'b' }
    : { t: C.statName(s, x.k) + ' ' + sgn(x.v, x.k), c: x.v * C.good(s, x.k) > 0 ? 'g' : 'b' });
};

C.log = function (s, t, c) { s.log.push({ turn: s.turn, t, c: c || '' }); if (s.log.length > 80) s.log.shift(); };

/* ---------- 行动 ---------- */
C.actKey = (l, a) => l.id + '.' + a.id;
C.actStatus = function (s, l, a) {
  const k = C.actKey(l, a);
  if (a.once && s.used[k]) return { ok: false, why: '已完成', done: true };
  if (s.cd[k] != null && s.cd[k] > s.turn) {
    const n = s.cd[k] - s.turn;
    return { ok: false, why: n === 1 && !a.cd ? '本回合已执行' : '冷却中 · 还需 ' + n + ' 回合', cool: true };
  }
  if (a.req && !a.req(s)) return { ok: false, why: (typeof a.rq === 'function' ? a.rq(s) : a.rq) || '条件不足' };
  if (s.orders <= 0) return { ok: false, why: '本回合没有指令了', noorders: true };
  return { ok: true };
};
C.prob = (s, a) => clamp(a.chance(s), 0.05, 0.95);
C.runAct = function (s, a, key, label) {
  s.orders -= 1;
  s.acted = true;
  if (a.once) s.used[key] = true;
  s.cd[key] = s.turn + 1 + (a.cd || 0);
  let r;
  if (a.chance) {
    const ok = C.rand() < C.prob(s, a);
    const ch = C.apply(s, ok ? a.ok : a.fail);
    r = { ok, text: ok ? a.rOk : a.rFail, ch };
  } else {
    const ch = C.apply(s, a.eff);
    r = { ok: true, text: a.r, ch };
  }
  if (typeof r.text === 'function') r.text = r.text(s);
  C.log(s, label + (a.chance ? (r.ok ? '（成功）' : '（失败）') : ''), r.ok ? '' : 'bad');
  return r;
};
C.doAct = (s, l, a) => C.runAct(s, a, C.actKey(l, a), l.n + '：' + a.n);

C.decStatus = function (s, d) {
  if (s.dec[d.id]) return { ok: false, why: '已签署', done: true };
  if (d.req && !d.req(s)) return { ok: false, why: typeof d.rq === 'function' ? d.rq(s) : d.rq };
  if (s.orders <= 0) return { ok: false, why: '本回合没有指令了', noorders: true };
  return { ok: true };
};
C.doDecree = function (s, d) {
  s.dec[d.id] = true;
  return C.runAct(s, d, 'dec.' + d.id, '签署' + d.n);
};

/* ---------- 收场（白宫一方） ----------
   8月20日夜里起，委员会的决心一旦归零，对局不立即结束：凌晨三点什么也不会发生，
   然后是撤军、非常会议、飞往福罗斯——历史上的收场一步步走完。
   这几个回合里委员会不再行动，白宫也不会再输；到 21 日傍晚还没有结束，就直接算瓦解。 */
C.FINALE_FROM = 13; // 新回合的序号：13 = 8月21日 00:00
C.FINALE_TO = 16;   // 16 = 8月21日 12:00（非常会议、飞往福罗斯）
C.finale = s => !!(s && s.f && s.f.finale);

/* ---------- 乌拉尔的备用政府算不算数 ----------
   指挥所要提前启用（接通各州的线路需要时间），外省也得还认俄罗斯政府。 */
C.URAL_AGE = 3;  // 启用之后至少过了几个回合
C.URAL_LEG = 35; // 白宫失守时的合法性
C.reserveAge = s => (s.f.reserve && s.cd && s.cd['ural.bunker'] != null ? s.turn - (s.cd['ural.bunker'] - 1) : -1);
C.uralReady = s => !!s.f.reserve && C.reserveAge(s) >= C.URAL_AGE && s.leg >= C.URAL_LEG;

/* ---------- 力量对比 ---------- */
C.atk = function (s) {
  // 街垒越坚固，执行者越清楚会死多少人
  let a = 23 + s.storm * 0.3 + s.res * 0.15 - s.army * 0.15 - s.def * 0.05;
  if (s.loc.lubyanka > 20) a -= 10; // “阿尔法”是执行者
  if (s.f.gromov) a -= 2;
  if (s.f.grachev) a -= 2;
  if (s.f.shapo) a -= 1;
  return Math.max(0, Math.round(a));
};
C.dfn = function (s) {
  return Math.round(s.def * 0.3 + Math.min(s.crowd, 150000) / 6000 + s.tanks * 0.6 + (s.f.kobets ? 8 : 0));
};
C.REFUSE = 20;
C.IDLE_RES = 3; // 委员会一方整个回合不下指令：决心 -3
/* 假如 eff 生效之后的局面（不改动 s）；atkAfter：那时的进攻力量 */
C.after = (s, eff) => { const c = JSON.parse(JSON.stringify(s)); C.apply(c, eff); return c; };
C.atkAfter = (s, eff) => C.atk(C.after(s, eff));
/* 难度带来的“防守方运气”：白宫一方时偏向防守，委员会一方时偏向进攻 */
C.defLuck = s => C.dif(s).luck * (C.isGK(s) ? -1 : 1);

/* ---------- 回合开始：组织事件队列 ---------- */
C.startTurn = function (s) {
  s.prev = { leg: s.leg, crowd: s.crowd, def: s.def, tanks: s.tanks, voice: s.voice, army: s.army, res: s.res, storm: s.storm };
  s.orders = C.dif(s).orders;
  s.acted = false;
  s.needStart = false;
  delete s.f.noThunder; delete s.f.goThunder;
  const q = [];
  // recheck 的事件在显示时才判断条件（同回合前面的事件可能改变局势）
  C.events(s).filter(e => e.turn === s.turn && !s.seen[e.id] && (!e.cond || e.recheck || e.cond(s))).forEach(e => q.push(e.id));
  // “雷霆”排在本回合历史事件之后，显示时才结算
  if (s.pendingAssault || (s.turn === 14 && !s.assaultDone)) {
    s.thForced = !!s.pendingAssault; s.assaultDone = true; s.pendingAssault = false;
    q.push('th_pending');
  }
  if (s.turn >= 2 && s.turn < D.TURNS.length && q.length < 3 && !s.f.finale && C.rand() < 0.5) {
    const pool = C.events(s).filter(e => e.rnd && !s.seen[e.id] && (!e.cond || e.cond(s)));
    let tot = pool.reduce((a, e) => a + (e.w || 1), 0), r = C.rand() * tot;
    for (const e of pool) { r -= e.w || 1; if (r <= 0) { q.push(e.id); break; } }
  }
  s.queue = q;
};

/* 事件出现时：应用 pre 效果 */
C.openEvent = function (s, id) {
  const e = C.ev(id);
  if (!e || (s.seen[id] && !C.isSpecial(id))) return [];
  s.seen[id] = true;
  return e.pre ? C.apply(s, e.pre) : [];
};
C.choose = function (s, id, i) {
  const e = C.ev(id), ch = e.choices[i];
  let r;
  if (ch.chance) {
    const ok = C.rand() < clamp(ch.chance(s), 0.05, 0.95);
    r = { ok, text: ok ? ch.rOk : ch.rFail, ch: C.apply(s, ok ? ch.ok : ch.fail) };
  } else r = { ok: true, text: ch.r, ch: C.apply(s, ch.eff) };
  if (typeof r.text === 'function') r.text = r.text(s);
  C.log(s, e.title + '：' + ch.t, r.ok ? 'ev' : 'bad');
  return r;
};

/* ---------- “雷霆” ---------- */
/* 取出下一个要显示的事件 id（结算延后的强攻、跳过条件已不满足的 recheck 事件） */
C.nextEvent = function (s) {
  while (s.queue && s.queue.length) {
    const id = s.queue.shift();
    if (id === 'th_pending') return C.thunder(s);
    const e = C.ev(id);
    if (!e) continue;
    if (e.recheck && e.cond && !e.cond(s)) continue;
    return id;
  }
  return null;
};
/* 强攻成功率（运气 ±35 均匀分布） */
C.holdChance = function (s) {
  const a = C.atk(s), d = C.dfn(s);
  if (a < C.REFUSE) return 1;
  return C.clamp((d + C.defLuck(s) - a + 36) / 71, 0, 1);
};
C.thunder = function (s) {
  const forced = !!(s.thForced || s.pendingAssault);
  s.assaultDone = true; s.pendingAssault = false; s.thForced = false;
  s.thTurn = s.turn;
  const a = C.atk(s), d = C.dfn(s), roll = d + C.defLuck(s) + Math.floor(C.rand() * 71) - 35; // 巷战的运气：±35，难度会让它偏向玩家
  s.th = { a, d };
  // 委员会一方可以在 03:00 亲自决定：取消（noThunder）或不论准备如何都执行（goThunder）
  // 白宫一方：委员会已经垮了（收场），凌晨三点也什么都不会发生
  const quiet = s.f.noThunder || s.f.finale || (!forced && !s.f.goThunder && s.storm < 50);
  const id = quiet ? 'th_quiet' : a < C.REFUSE ? 'th_refused' : roll >= a ? 'th_repelled' : 'th_fallen';
  delete s.f.noThunder; delete s.f.goThunder;
  s.lastTh = id;
  if (C.isGK(s) && GKS() && GKS().special && GKS().special['g_' + id]) return 'g_' + id;
  return id;
};
/* 强攻不一定发生在凌晨三点：夜里强攻准备满了会提前，最后一回合之后还可能再来一次 */
C.thClock = s => (s.thTurn == null || s.thTurn === 14 ? '03:00' : s.thTurn >= D.TURNS.length ? '深夜' : D.TURNS[s.thTurn].h);
C.thWhen = function (s) {
  const t = s.thTurn;
  if (t == null || t === 14) return '8月21日凌晨三点';
  if (t >= D.TURNS.length) return '8月21日深夜';
  const T = D.TURNS[t];
  return '8月' + T.d + '日' + ({ '00:00': '午夜', '03:00': '凌晨三点', '06:00': '清晨', '21:00': '夜里' }[T.h] || ' ' + T.h);
};
const thNote = '原定于8月21日凌晨3时的强攻没有发生。“阿尔法”的军官们要求书面命令，卡尔普欣只有口头命令；军官们认为强攻必然造成大规模流血，拒绝参加，“信号旗”也拒绝了。据检察官的调查，隧道里死了人之后，亚佐夫命令阿恰洛夫：停止。至于正式的强攻命令是否下达过，至今仍有争议。';
C.SPECIAL = {
  th_quiet: { id: 'th_quiet', scene: { n: 'wh', crowd: 3, fires: 1, barricade: 1, rain: 1 }, place: ['白宫', '03:00'],
    title: '三点钟', sub: '什么也没有发生',
    text: ['雨还在下。三点钟到了，又过去了。', '街垒后面，人们互相看着，不敢相信。'],
    pre: { res: -10, storm: -30 },
    choices: [{ t: '天快亮了', eff: { leg: 2 }, r: '东边的天空开始发白。' }], note: thNote },
  th_refused: { id: 'th_refused', scene: { n: 'lubyanka', tod: 'night' }, place: ['卢比扬卡', '03:00'],
    title: '没有人执行的命令', sub: '“雷霆”取消了',
    text: s => ['“阿尔法”的军官们开了一个会，结论只有一个字：不。“信号旗”的指挥员也拒绝了。',
      '克留奇科夫一遍遍地打电话，电话那头只有沉默。', '（进攻力量 ' + s.th.a + '，低于执行门槛 ' + C.REFUSE + '）'],
    pre: { res: -20, storm: -60 },
    choices: [{ t: '天亮了', eff: { leg: 4 }, r: '白宫的灯一夜没关。' }], note: thNote },
  th_repelled: { id: 'th_repelled', scene: { n: 'wh', crowd: 3, fires: 2, barricade: 1, tanks: 2, search: 1, rain: 1 }, place: ['白宫', '03:00'],
    title: '街垒', sub: '强攻被挡住了',
    text: s => ['装甲车冲向街垒。燃烧瓶、无轨电车、手拉手的人墙，还有调转了炮口的坦克。',
      '进攻在第一道防线前停了下来。代价是鲜血。', '（进攻力量 ' + s.th.a + '，防御力量 ' + s.th.d + ' + 运气）'],
    pre: { res: -25, storm: -70, leg: 8, flag: 'assaultBlood', sep: 15 },
    choices: [{ t: '天亮了', eff: {}, r: '委员会再也找不到第二支愿意开枪的部队了。' }],
    note: '在真实的历史上，强攻没有发生。在这个版本里，有人执行了命令。' },
  th_fallen: { id: 'th_fallen', scene: { n: 'wh', crowd: 1, fires: 2, tanks: 3, search: 1, rain: 1, flag: 'ussr' }, place: ['白宫', '03:00'],
    title: '雷霆', sub: '强攻开始了',
    pre: { flag: 'assaultBlood' },
    text: s => ['坦克和工程车推开了街垒，特警在人群中楔开通道，“阿尔法”冲进了大楼。',
      '防线一道接一道被突破。', '（进攻力量 ' + s.th.a + '，防御力量 ' + s.th.d + ' + 运气）'],
    choices: [{ t: '……', eff: { lose: 'lose_storm' }, r: '天亮之前，一切都结束了。' }],
    note: '在真实的历史上，强攻没有发生。在这个版本里，有人执行了命令。' },
};

/* ---------- 回合结束 ---------- */
C.endTurn = function (s) {
  const T = C.T(s), night = !!T.night, rain = !!T.rain;
  const out = [];
  const L = id => s.loc[id];

  // 对手行动：玩家是白宫时由委员会行动，玩家是委员会时由白宫行动
  const gk = C.isGK(s);
  const finale = !gk && !!s.f.finale; // 收场：委员会已经垮了
  const AI = gk ? GKS().ai : D.GK;
  // 难度修正可以是小数：-0.5 = 单数回合少行动一次
  const adj = C.dif(s).ai, whole = Math.trunc(adj), part = adj !== whole && s.turn % 2 === 1 ? Math.sign(adj) : 0;
  const n = finale ? 0 : Math.max(1, (gk ? (GKS().aiPerTurn ? GKS().aiPerTurn(s) : 2) : (s.res >= 50 ? 2 : 1)) + whole + part);
  for (let i = 0; i < n; i++) {
    const pool = AI.map(g => ({ g, w: g.w(s) })).filter(x => x.w > 0);
    if (!pool.length) break;
    let tot = pool.reduce((a, x) => a + x.w, 0), r = C.rand() * tot, pick = pool[0].g;
    for (const x of pool) { r -= x.w; if (r <= 0) { pick = x.g; break; } }
    const m = pick.run(s);
    const ch = C.apply(s, m.eff);
    out.push({ t: m.t, c: 'bad', ch, ai: 1 });
  }

  // 委员会一方：一整个回合没有下达任何指令——议而不决，决心自己就在流失
  if (gk && !s.acted && C.IDLE_RES) {
    const ch = C.apply(s, { res: -C.IDLE_RES });
    out.push({ t: '委员会这一回合没有作出任何决定。', c: 'bad', ch });
  }

  // 舆论
  let dv = -1 - s.voice / 12;
  if (L('echo') > 0 && !s.f.echoOff) dv += 2;
  if (s.f.radioWH) dv += 3;
  if (L('ostankino') > 30) dv += 3;
  s.voice += dv;

  // 人群
  if (s.turn >= 1) {
    let inflow = s.voice * 130 + Math.max(0, s.leg - 45) * 60 + (L('mossovet') > 0 ? 1200 : 0) + (s.f.strike ? 1200 : 0);
    // 夜里来的人少；但强攻的风声越紧，赶来守夜的人越多
    inflow *= night ? 0.3 + s.storm / 200 : (T.tod === 'dusk' ? 0.8 : 1);
    inflow *= 0.75 + C.rand() * 0.5;
    let outR = night ? 0.36 : 0.06;
    if (night) {
      if (s.f.curfew && !s.f.defyCurfew) outR += 0.10;
      if (rain) outR += 0.05;
    }
    // 食物、雨衣、“留下来”：夜里作用最大，白天也能留住一部分人（此前白天完全无效）
    if (s.f.food) outR -= night ? 0.08 : 0.03;
    if (s.f.stay) outR -= night ? 0.08 : 0.03;
    const before = s.crowd;
    s.crowd += inflow - s.crowd * Math.max(0.02, outR);
    C.norm(s);
    const dc = s.crowd - before;
    out.push({ t: dc >= 0 ? '白宫前的人群增加了 ' + fmtN(dc) + '。' : '一部分人回家了（' + fmtN(dc) + '）。', c: (dc >= 0) === gk ? 'bad' : '' });
  }
  s.f.food = false; s.f.stay = false;

  // 工事、军心（军心高了会回落：动摇需要持续推动）
  s.def += Math.min(2, s.crowd / 30000) - s.def * 0.04; // 雨水、疲惫：街垒需要不断加固
  s.army += (s.voice - 40) / 20 + (s.tanks > 0 ? 1 : 0) + (L('mod') > 30 ? 2 : 0) - Math.max(0, s.army - 40) / 8;

  // 地点被动效果
  if (L('garden') > 40 && C.rand() < 0.35) { s.tanks += 1; out.push({ t: '又一辆坦克开到了白宫这边。', c: gk ? 'bad' : 'good' }); }
  if (L('leningrad') > 30) { s.leg += 1; s.res -= 1; }
  if (L('world') > 30) s.leg += 1;
  if (s.f.repShown) {
    if (L('republics') > 30) { s.leg += 1; s.res -= 1; }
    else if (L('republics') < -30) s.leg -= 1;
    // 莫斯科的对峙拖得越久，各共和国越不愿意等
    s.sep += (s.turn >= 4 ? 1 : 0) + (s.turn >= 9 && s.res >= 45 ? 1.5 : 0) + (L('republics') < -30 ? 1 : 0);
  }
  s.leg += Math.min(1, (s.voice - 30) / 10) - Math.max(0, s.leg - 55) / 8; // 没有声音，外省只能相信电视；声望需要不断维持

  // 委员会决心
  const flipped = ['lubyanka', 'mvd', 'mod', 'ostankino', 'garden'].filter(id => L(id) > 20).length;
  let dr = -s.crowd / 120000 - s.voice / 100 - Math.max(0, s.army - 50) / 40 - Math.max(0, s.leg - 60) / 40 - flipped * 0.3;
  // 强硬派还在施压：越接近崩溃，反扑越强——但委员会一旦开始瓦解（决心 < 30），就越来越拉不回来了
  // 与福罗斯取得联系后，“总统病了”的说法不攻自破，强硬派的反扑也弱了
  if (s.res < 55 && s.turn < 13) dr += Math.min(8, (55 - s.res) * 0.3) * clamp(s.res / 30, 0.25, 1) * (s.f.gorbyContact ? 0.7 : 1);
  s.res += dr + C.dif(s).drift * (gk ? 1 : -1);
  if (finale) s.res = 0; // 垮了就是垮了

  // 强攻准备（8月20日下午起，“雷霆”计划进入准备阶段）
  let ds = 1 + (s.res - 50) / 25 - s.army / 80 - s.def / 80;
  if (L('lubyanka') > 20) ds -= 1;
  if (L('mvd') > 20) ds -= 0.5;
  if (s.turn >= 9) ds += 9;
  if (night && s.crowd < 12000) ds += 4; // 夜里街垒后的人太少，对方就敢动手
  if (finale) ds = -15;                  // 没有人再准备强攻了
  s.storm += ds;
  C.norm(s);

  // 判定
  const wasNight = night;
  s.turn += 1;
  if (s.res <= 0 && !s.win) {
    // 第二夜以后：不立即结束，走收场（见 C.finale）；这个分支里白宫不会再输
    if (!gk && s.turn >= C.FINALE_FROM && s.turn <= C.FINALE_TO) {
      if (!s.f.finale) { s.f.finale = true; out.push({ t: '克里姆林宫的电话一部接一部地没有人接了。委员会垮了——剩下的是收场，白宫不会再有危险。', c: 'good' }); }
    } else { s.win = 'collapse'; s.winTurn = s.turn; }
  }
  else if (s.leg <= 10) s.lose = 'lose_leg';
  else if (s.turn >= 5 && s.crowd < (s.turn >= 13 && !s.assaultDone ? 10000 : 6000)) s.lose = 'lose_crowd'; // 第二夜，强攻到来之前，守住街垒需要更多的人
  if (!C.over(s) && s.sep >= C.SPLIT && !s.f.finale) { s.split = true; s.winTurn = s.turn; }
  if (!C.over(s) && gk && s.hard >= C.JUNTA) { s.gkEnd = 'junta'; s.winTurn = s.turn; }
  if (!C.over(s)) {
    if (s.storm >= 100 && wasNight && s.turn < 14 && !s.assaultDone && !s.f.finale) s.pendingAssault = true;
    if (s.turn >= D.TURNS.length) {
      if (gk && C.sovietReady(s)) { s.gkEnd = 'soviet'; s.winTurn = s.turn; }
      else if (s.res <= 60) { s.win = 'held'; s.winTurn = s.turn; } else s.pendingAssault = true;
    }
  }
  out.forEach(o => C.log(s, o.t, o.c));
  s.needStart = !C.over(s);
  return out;
};
/* 读档之后：存档如果停在“回合已经结束、新回合还没开始”，把新回合补上（否则这一回合的事件和强攻会被跳过） */
C.resume = function (s) { if (s.needStart && !C.over(s) && !(s.ep && !s.ep.end)) C.startTurn(s); };

/* 胜利原因：强攻结果也会带来胜利 */
C.afterQueue = function (s) {
  if (C.over(s)) return;
  if (s.turn >= D.TURNS.length) {
    s.win = s.lastTh === 'th_refused' ? 'refused' : s.lastTh === 'th_repelled' ? 'repelled' : 'held';
    s.winTurn = s.turn;
  }
};

C.baseEndingId = function (s) {
  if (s.split) return 'split';
  if (C.isGK(s)) {
    const id = s.gkEnd || (s.lose ? ({ lose_storm: 'storm', lose_crowd: 'crowd', lose_leg: 'leg' })[s.lose] : 'lose');
    if (id !== 'lose' && s.hard >= C.JUNTA_WIN) return 'junta'; // 赢了，可是赢的不是你们
    return id;
  }
  if (s.lose) return C.uralReady(s) && (s.lose === 'lose_storm' || s.lose === 'lose_crowd') ? 'ural' : s.lose;
  if (s.f.treaty && !s.f.blood && !s.f.assaultBlood && s.sep < 40) return 'union';
  if (s.f.noblood && !s.f.assaultBlood) return 'noblood';
  return 'win';
};
/* 每个阵营的隐藏结局（用于复盘里的“已发现”） */
C.HIDDEN = { wh: ['union', 'noblood', 'ural', 'split'], gk: ['soviet', 'junta', 'split'] };
/* 尾声的结局 id：ep_<尾声>_<结局>，例如 ep_ural_hold */
C.endingId = s => (s.ep && s.ep.end ? 'ep_' + s.ep.id + '_' + s.ep.end : C.baseEndingId(s));
C.baseEnding = s => (C.isGK(s) ? GKS().endings[C.baseEndingId(s)] : D.ENDINGS[C.baseEndingId(s)]);
C.ending = s => (s.ep && s.ep.end ? C.epiDef(s).endings[s.ep.end] : C.baseEnding(s));

/* ---------- 尾声：隐藏势力夺权之后（内容在 data_epi.js） ----------
   乌拉尔的备用政府、老广场上的强硬派、各加盟共和国——它们“赢”了以后，故事还可以接着走几步。
   尾声是一串依次出现的事件（cond 不满足的跳过），有两项自己的数值（ep: { a, b }），
   开局时由正式游戏的局势换算出来；最后由 pick(s) 选出尾声的结局。 */
const EPI = () => D.EPI || {};
C.epiDef = (s, id) => ((EPI()[s.side] || {})[id || (s.ep && s.ep.id)]) || null;
C.epiMeters = s => { const E = s && s.ep && C.epiDef(s); return (E && E.meters) || {}; };
C.epiEv = function (id) {
  if (!/^ep_/.test(id)) return null;
  for (const side in EPI()) for (const k in EPI()[side]) {
    const e = EPI()[side][k].events.find(x => x.id === id);
    if (e) return e;
  }
  return null;
};
/* 刚刚到达的结局后面有没有尾声 */
C.epiAvail = s => !!s && !s.ep && C.over(s) && !!C.epiDef(s, C.baseEndingId(s));
C.epiStart = function (s) {
  const id = C.baseEndingId(s), E = C.epiDef(s, id);
  const v0 = E.init(s), v = {};
  for (const m in E.meters) v[m] = clamp(Math.round(v0[m] || 0), 0, 100);
  s.ep = { id, i: 0, v, end: null, d0: D.TURNS[Math.min(s.turn, D.TURNS.length - 1)].d };
  s.queue = []; s.curEv = null; s.curPre = null;
  C.log(s, E.name, 'ev');
};
/* 下一个尾声事件的 id；没有了就返回 null */
C.epiNext = function (s) {
  const E = C.epiDef(s);
  while (s.ep.i < E.events.length) {
    const e = E.events[s.ep.i++];
    if (!e.cond || e.cond(s)) return e.id;
  }
  return null;
};
C.epiFinish = s => { if (!s.ep.end) s.ep.end = C.epiDef(s).pick(s); };

C.tags = function (s) {
  const t = [];
  if (C.isGK(s)) {
    const won = !!((s.gkEnd && s.gkEnd !== 'junta') || s.lose); // 强硬派自己动手的政变不算“得手”
    if (s.gkEnd === 'arrest') t.push(s.turn <= 1 ? ['别墅', '叶利钦没能离开阿尔汉格尔斯科耶。'] : ['逮捕', '“阿尔法”把叶利钦从白宫带走了。']);
    if (won && !s.f.blood && !s.f.assaultBlood && s.lastTh !== 'th_fallen') t.push(['没有开枪', '政变得手，街上没有流血。']);
    if (s.f.blood) t.push(['隧道里的三个人', '科马尔、乌索夫、克里切夫斯基。']);
    if (s.lastTh === 'th_fallen') t.push(['雷霆', '白宫是被强攻拿下的。']);
    if (s.lastTh === 'th_refused') t.push(['没有人执行的命令', '“阿尔法”拒绝了你。']);
    if (won && s.peak < 40000) t.push(['空旷的广场', '白宫前的人群从未超过四万。']);
    if (!s.peakTanks && s.tanks === 0) t.push(['坦克都在', '没有一辆坦克倒向白宫。']);
    if (s.f.wire) t.push(['密电', '书记处让全国的党委动了起来。']);
    if (s.f.soyuz) t.push(['“联盟”', '强硬派议员站在了你们一边。']);
    return t;
  }
  if (s.win) {
    if (s.f.noblood && !s.f.assaultBlood) t.push(['无人牺牲', '隧道里没有人死去，强攻也没有发生。']);
    if (s.f.blood) t.push(['隧道里的三个人', '科马尔、乌索夫、克里切夫斯基。']);
    if (s.f.assaultBlood) t.push(['街垒之战', '强攻发生了，并被击退。']);
    if (s.winTurn != null && s.winTurn <= 12) t.push(['提前瓦解', '委员会没能撑到第三天。']);
  }
  if (s.f.tankSpeech) t.push(['一一〇号坦克', '叶利钦站上了那辆坦克。']);
  if (s.tanks >= 8) t.push(['调转的炮口', '至少八辆坦克站在了白宫一边。']);
  if (s.loc.leningrad > 30) t.push(['两座城市', '列宁格勒也站了起来。']);
  if (s.peak >= 100000) t.push(['十万人', '白宫前的人群超过了十万。']);
  if (s.seen.eve && !s.f.embassy) t.push(['我哪儿也不去', '叶利钦没有离开白宫。']);
  if (s.f.gromov && s.f.grachev && s.f.shapo) t.push(['将军们', '格罗莫夫、格拉乔夫、沙波什尼科夫都没有站到委员会一边。']);
  if (s.f.reserve) t.push(['备用政府', '洛博夫一组在乌拉尔的掩体里待命。']);
  if (s.f.kozyrev) t.push(['巴黎', '科济列夫在国外。']);
  if (s.used['birzha.march']) t.push(['一百二十米', '经纪人扛着三色旗走到了白宫。']);
  if (s.loc.republics > 30) t.push(['十五个共和国', '各共和国站到了白宫一边。']);
  return t;
};

root.C = C;
})(typeof window !== 'undefined' ? window : globalThis);
