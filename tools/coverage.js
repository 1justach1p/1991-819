// 覆盖率检查：哪些事件从未出现、哪些行动/总统令从未可用、哪些结局从未达成
// 用法：node tools/coverage.js [N=1000] [--side=wh|gk]
const sim = require('./sim.js'); // sim.js 自己读取 --side
const D = globalThis.D, C = globalThis.C;
const N = +(process.argv.slice(2).find(a => !a.startsWith('--')) || 1000);
const GK = sim.SIDE === 'gk';
const evSeen = {}, avail = {}, endings = {}, used = {};
for (const st of ['random', 'greedy', 'lazy']) {
  for (let i = 0; i < N; i++) {
    // 包一层 actStatus / decStatus 记录可用性
    const a0 = C.actStatus, d0 = C.decStatus;
    C.actStatus = (s, l, a) => { const r = a0(s, l, a); if (r.ok) avail[l.id + '.' + a.id] = (avail[l.id + '.' + a.id] || 0) + 1; return r; };
    C.decStatus = (s, d) => { const r = d0(s, d); if (r.ok) avail['dec.' + d.id] = (avail['dec.' + d.id] || 0) + 1; return r; };
    let g;
    try { g = sim.playGame(st); } finally { C.actStatus = a0; C.decStatus = d0; }
    for (const id in g.s.seen) evSeen[id] = (evSeen[id] || 0) + 1;
    for (const k in g.acts) used[k] = (used[k] || 0) + 1;
    // 委员会一方：委员会赢 = s.lose / s.gkEnd（结局 id），委员会输 = s.win
    // 分道扬镳两边都输；军政府（强硬派接管）对委员会一方也不算赢
    const id = C.endingId(g.s);
    const e = g.s.split ? 'split' : GK ? (g.s.win ? 'lose:' + g.s.win : g.s.lose || g.s.gkEnd ? (id === 'junta' ? 'junta' : 'win:' + id) : 'none')
      : g.s.win ? 'win:' + g.s.win : g.s.lose || 'none';
    endings[e] = (endings[e] || 0) + 1;
  }
}
const st0 = C.newState(sim.SIDE);
const allEv = GK ? D.GKS.events.map(e => e.id).concat(Object.keys(D.GKS.special || {}))
  : D.EVENTS.map(e => e.id).concat(Object.keys(C.SPECIAL));
console.log('events never seen:', allEv.filter(id => !evSeen[id]).join(', ') || 'none');
console.log('events seen in <1% of games:', allEv.filter(id => evSeen[id] && evSeen[id] < 0.01 * 3 * N).map(id => id + '(' + evSeen[id] + ')').join(', ') || 'none');
const allAct = []; D.LOCS.forEach(l => C.acts(st0, l).forEach(a => allAct.push(l.id + '.' + a.id))); C.decrees(st0).forEach(d => allAct.push('dec.' + d.id));
console.log('actions never available:', allAct.filter(k => !avail[k]).join(', ') || 'none');
console.log('actions never used by any strategy:', allAct.filter(k => !used[k]).join(', ') || 'none');
console.log('endings reached (all strategies):', Object.entries(endings).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
if (GK) {
  const wins = Object.keys(D.GKS.endings).filter(k => !['lose', 'junta', 'split'].includes(k)), losses = ['collapse', 'held', 'refused', 'repelled'];
  console.log('hidden non-wins reached: junta ' + (endings.junta || 0) + ', split ' + (endings.split || 0));
  console.log('committee wins never reached:', wins.filter(w => !endings['win:' + w]).join(', ') || 'none');
  console.log('committee losses never reached:', losses.filter(w => !endings['lose:' + w]).join(', ') || 'none');
} else {
  const wins = ['collapse', 'foros', 'held', 'refused', 'repelled'];
  console.log('win reasons never reached:', wins.filter(w => !endings['win:' + w]).join(', ') || 'none');
}
