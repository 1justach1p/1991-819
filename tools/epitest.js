// 尾声回归测试：每个尾声随机走很多遍，检查文字、日期、效果预览都能求值，每个结局都能到达
// 用法：node tools/epitest.js            （加 -v 打印结局分布）
const path = require('path');
['data.js', 'data_gk.js', 'data_epi.js', 'core.js', 'hints.js'].forEach(f => require(path.join(__dirname, '..', 'js', f)));
const D = globalThis.D, C = globalThis.C;
const verbose = process.argv.includes('-v');
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else if (verbose) console.log('ok  ', msg); };
const R = () => Math.random();
const pickOf = a => a[Math.floor(R() * a.length)];
const str = x => typeof x === 'string' && x.length > 0;

/* 造一个刚刚到达某个夺权结局的局面，主游戏的数值随机 */
function base(side, id) {
  const s = C.newState(side, pickOf(['easy', 'normal', 'hard']));
  s.turn = 5 + Math.floor(R() * 14);
  s.leg = 10 + Math.floor(R() * 80); s.res = Math.floor(R() * 100); s.storm = Math.floor(R() * 100);
  s.hard = Math.floor(R() * 100); s.sep = Math.floor(R() * 100); s.crowd = Math.floor(R() * 120000); s.peak = s.crowd;
  for (const l of D.LOCS) if (l.fixed == null) s.loc[l.id] = Math.floor(R() * 200) - 100;
  ['strike', 'd62'].forEach(k => { if (R() < 0.5) s.dec[k] = true; });
  ['kozyrev', 'treaty', 'blood', 'assaultBlood', 'lukyanov', 'written', 'wire', 'repShown', 'soyuz'].forEach(k => { if (R() < 0.4) s.f[k] = true; });
  if (R() < 0.3) s.used['republics.promise'] = true;
  if (R() < 0.3) s.used['republics.nazarbayev'] = true;
  s.lastTh = pickOf([undefined, 'th_quiet', 'th_refused', 'th_repelled']);
  if (id === 'ural') { // 备用指挥所至少提前 C.URAL_AGE 个回合启用，合法性不低于 C.URAL_LEG
    s.dec.d62 = s.f.lobov = s.f.reserve = true; s.lose = pickOf(['lose_storm', 'lose_crowd']); s.leg = Math.max(C.URAL_LEG, s.leg);
    s.cd['ural.bunker'] = s.turn - C.URAL_AGE - Math.floor(R() * 4) + 1;
  }
  if (id === 'split') { s.split = true; s.sep = 100; }
  if (id === 'junta') { if (R() < 0.34) { s.gkEnd = 'junta'; s.hard = 100; } else if (R() < 0.5) { s.gkEnd = pickOf(['arrest', 'sign']); s.hard = 60 + Math.floor(R() * 40); } else { s.lose = pickOf(['lose_storm', 'lose_crowd', 'lose_leg']); s.hard = 60 + Math.floor(R() * 40); } } // 强攻、人群、合法性这三种赢法设的是 s.lose，不是 gkEnd
  C.norm(s);
  return s;
}

/* 把一个事件在当前局面下“画”一遍：文字、日期、选项预览都要能求值 */
function render(s, e) {
  const tx = typeof e.text === 'function' ? e.text(s) : e.text;
  if (!Array.isArray(tx) || !tx.every(str)) throw new Error('text ' + e.id);
  const dt = typeof e.date === 'function' ? e.date(s) : e.date;
  if (!str(dt) || /NaN|undefined/.test(dt)) throw new Error('date ' + e.id + ': ' + dt);
  if (!str(e.title) || !e.place || !e.scene) throw new Error('header ' + e.id);
  e.choices.forEach(c => {
    if (c.chance) { const p = c.chance(s); if (!(p >= 0 && p <= 1.5)) throw new Error('chance ' + e.id + ' ' + p); C.chips(s, c.ok); C.chips(s, c.fail); }
    else C.chips(s, c.eff);
  });
}

const RUNS = 3000;
for (const side of ['wh', 'gk']) {
  for (const id of Object.keys(D.EPI[side])) {
    const E = D.EPI[side][id], seen = {};
    let errs = 0, steps = 0;
    for (let n = 0; n < RUNS; n++) {
      const s = base(side, id);
      try {
        if (C.baseEndingId(s) !== id) throw new Error('base ending is ' + C.baseEndingId(s));
        if (!C.epiAvail(s)) throw new Error('epiAvail false');
        C.epiStart(s);
        if (C.epiAvail(s)) throw new Error('epiAvail still true after start');
        for (const m in E.meters) if (!(s.ep.v[m] >= 0 && s.ep.v[m] <= 100)) throw new Error('init ' + m + '=' + s.ep.v[m]);
        E.intro.forEach(sl => { if (!str(sl.t) || !sl.scene) throw new Error('intro'); });
        for (let evId; (evId = C.epiNext(s)); ) {
          const e = C.ev(evId);
          if (!e) throw new Error('C.ev missing ' + evId);
          C.openEvent(s, evId); render(s, e);
          const r = C.choose(s, evId, Math.floor(R() * e.choices.length));
          if (!str(r.text)) throw new Error('result text ' + evId);
          C.changeChips(r.ch, s).forEach(c => { if (!str(c.t) || /undefined/.test(c.t)) throw new Error('chip ' + evId); });
          steps++;
        }
        C.epiFinish(s);
        const end = C.endingId(s), EN = C.ending(s);
        if (!EN || !str(EN.title) || !EN.text(s).every(str)) throw new Error('ending ' + end);
        if (!C.over(s)) throw new Error('not over');
        if (C.epiAvail(s)) throw new Error('epiAvail after finish');
        const rv = C.review(s, end, []);
        if (!rv.length || !rv.every(str)) throw new Error('review');
        C.tags(s);
        seen[s.ep.end] = (seen[s.ep.end] || 0) + 1;
        // 存档往返：JSON 序列化后还能继续
        const s2 = JSON.parse(JSON.stringify(s));
        if (C.endingId(s2) !== end) throw new Error('save roundtrip');
      } catch (err) { errs++; if (errs <= 3) console.log('  ', side, id, err.message); }
    }
    ok(errs === 0, side + '.' + id + ': ' + RUNS + ' random runs without errors (' + (steps / RUNS).toFixed(1) + ' events/run)');
    const all = Object.keys(E.endings);
    ok(all.every(x => seen[x]), side + '.' + id + ': every ending reachable — ' + all.map(x => x + ' ' + Math.round((seen[x] || 0) / RUNS * 100) + '%').join(', '));
    if (!verbose) console.log('   ', side + '.' + id, all.map(x => x + ' ' + Math.round((seen[x] || 0) / RUNS * 100) + '%').join(', '));
  }
}

// 没有尾声的结局不应该出现“尾声”按钮
{ const s = C.newState('wh'); s.win = 'collapse'; ok(!C.epiAvail(s), 'no epilogue after an ordinary win'); }
{ const s = C.newState('gk'); s.gkEnd = 'storm'; s.hard = 10; ok(!C.epiAvail(s), 'no epilogue after an ordinary committee win'); }
{ const s = C.newState('wh'); ok(!C.epiAvail(s), 'no epilogue while the game is running'); }
// 事件 id 不重复
{ const ids = []; for (const sd in D.EPI) for (const k in D.EPI[sd]) D.EPI[sd][k].events.forEach(e => ids.push(e.id));
  ok(new Set(ids).size === ids.length && ids.every(x => /^ep_/.test(x)), 'epilogue event ids are unique and start with ep_'); }

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exitCode = fails ? 1 : 0;
