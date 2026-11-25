// 回归测试：最后一回合 / 强制强攻 / afterQueue 的流程
// 用法：node tools/flowtest.js
const path = require('path');
require(path.join(__dirname, '..', 'js', 'data.js')); require(path.join(__dirname, '..', 'js', 'core.js'));
const D = globalThis.D, C = globalThis.C;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
function seq(vals) { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; }

// 1) turn 17 结束，委员会决心 > 60 → 强制最后强攻；被拒绝 → 'refused'
for (const [label, setup, expectWin, expectLose] of [
  ['final assault refused', s => { s.storm = 0; s.res = 70; s.army = 100; s.def = 100; s.loc.lubyanka = 50; s.f.gromov = s.f.grachev = s.f.shapo = 1; }, 'refused', null],
  ['final assault repelled', s => { s.storm = 90; s.res = 90; s.army = 0; s.def = 100; s.crowd = 150000; s.tanks = 30; s.f.kobets = 1; }, 'repelled', null],
  ['final assault fallen', s => { s.storm = 100; s.res = 100; s.army = 0; s.def = 0; s.crowd = 20000; s.tanks = 0; }, null, 'lose_storm'],
]) {
  const s = C.newState();
  s.turn = 17; s.crowd = 60000; s.leg = 60; s.voice = 40; s.assaultDone = true;
  C.rand = seq([0.99]); // GK / 人群随机数
  C.endTurn(s);
  ok(s.turn === 18 && s.pendingAssault && !s.win && !s.lose, label + ': endTurn(17) with res>60 sets pendingAssault (res=' + s.res + ')');
  setup(s);
  C.rand = seq([0.5]);
  C.startTurn(s);
  const ids = []; for (let id; (id = C.nextEvent(s)); ) { ids.push(id); C.openEvent(s, id); C.choose(s, id, 0); }
  ok(ids.length === 1 && /^th_/.test(ids[0]) && ids[0] !== 'th_quiet', label + ': startTurn(18) queues one forced assault: ' + ids.join(','));
  ok(C.T(s) === D.TURNS[D.TURNS.length - 1], label + ': C.T clamps at turn 18');
  if (!s.win && !s.lose) C.afterQueue(s);
  ok(s.win === expectWin && s.lose === expectLose, label + ': result win=' + s.win + ' lose=' + s.lose + ' (th ' + JSON.stringify(s.th) + ')');
}

// 2) turn 17 结束，决心 ≤ 60 → 'held'
{ const s = C.newState(); s.turn = 17; s.crowd = 60000; s.leg = 60; s.res = 30; s.assaultDone = true; C.rand = seq([0.5]);
  C.endTurn(s); ok(s.win === 'held' && s.winTurn === 18, 'endTurn(17) with res<=60 → held'); }

// 3) 夜里强攻准备满 → 提前强攻，且第14回合不再重复
{ const s = C.newState(); s.turn = 12; s.crowd = 60000; s.leg = 60; s.storm = 100; s.res = 80; C.rand = seq([0.5]);
  C.endTurn(s); ok(s.pendingAssault && s.turn === 13, 'storm 100 after night turn 12 → pending assault at 13');
  s.loc.lubyanka = 50; s.army = 100; s.res = 0; s.storm = 30; s.f.gromov = s.f.grachev = s.f.shapo = 1; // 让这次强攻被拒绝
  C.startTurn(s); ok(s.queue.includes('th_pending') && s.assaultDone, 'assault queued at 13: ' + s.queue.join(','));
  ok(s.queue.indexOf('tunnel') < s.queue.indexOf('th_pending'), 'tunnel comes before the early assault');
  for (let id; (id = C.nextEvent(s)); ) { C.openEvent(s, id); C.choose(s, id, 0); if (s.lose) break; }
  ok(!s.lose, 'early assault survived (' + s.lastTh + ')'); s.turn = 14; C.startTurn(s); ok(!s.queue.some(id => id.startsWith('th_')), 'no second assault at 14'); }

// 4) 第14回合的计划强攻：强攻准备低 → th_quiet
{ const s = C.newState(); s.turn = 14; s.storm = 10; C.rand = seq([0.9]); C.startTurn(s); let q14; for (let id; (id = C.nextEvent(s)); ) if (/^th_/.test(id)) q14 = id; ok(q14 === 'th_quiet', 'turn 14, low storm → th_quiet'); }

// 5) 特殊事件可以重复出现（第13回合和第18回合都可能是 th_refused），pre 每次都生效
{ const s = C.newState(); s.res = 80; C.openEvent(s, 'th_refused'); const r1 = s.res; C.openEvent(s, 'th_refused'); ok(s.res < r1, 'special event pre re-applies on recurrence (note: UI must call openEvent once per occurrence)'); }

// 6) 所有行动/总统令的效果函数在任意回合（含第18回合）都不抛异常
{ let bad = 0; for (let t = 0; t <= 18; t++) { const s = C.newState(); s.turn = t; s.f.tankSpeech = 1;
    D.LOCS.forEach(l => l.acts.forEach(a => { try { C.chips(s, a.chance ? a.ok : a.eff); if (a.chance) C.chips(s, a.fail); } catch (e) { bad++; console.log('  throws:', l.id + '.' + a.id, 't=' + t, e.message); } })); }
  ok(bad === 0, 'all action effect previews evaluate at turns 0..18'); }

C.rand = Math.random;
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exitCode = fails ? 1 : 0;
