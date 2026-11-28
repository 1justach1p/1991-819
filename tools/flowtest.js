// 回归测试：最后一回合 / 强制强攻 / afterQueue 的流程
// 用法：node tools/flowtest.js
const path = require('path');
['data.js', 'data_gk.js', 'data_epi.js', 'core.js'].forEach(n => require(path.join(__dirname, '..', 'js', n)));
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
  ok(s.queue.includes('tunnel') && s.queue.indexOf('tunnel') < s.queue.indexOf('th_pending'), 'tunnel comes before the early assault');
  for (let id; (id = C.nextEvent(s)); ) { C.openEvent(s, id); C.choose(s, id, 0); if (s.lose) break; }
  ok(!s.lose, 'early assault survived (' + s.lastTh + ')'); s.turn = 14; C.startTurn(s); ok(!s.queue.some(id => id.startsWith('th_')), 'no second assault at 14'); }

// 4) 第14回合的计划强攻：强攻准备低 → th_quiet
{ const s = C.newState(); s.turn = 14; s.storm = 10; C.rand = seq([0.9]); C.startTurn(s); let q14; for (let id; (id = C.nextEvent(s)); ) if (/^th_/.test(id)) q14 = id; ok(q14 === 'th_quiet', 'turn 14, low storm → th_quiet'); }

// 5) 特殊事件可以重复出现（第13回合和第18回合都可能是 th_refused），pre 每次都生效
{ const s = C.newState(); s.res = 80; C.openEvent(s, 'th_refused'); const r1 = s.res; C.openEvent(s, 'th_refused'); ok(s.res < r1, 'special event pre re-applies on recurrence (note: UI must call openEvent once per occurrence)'); }

// 6) 所有行动/总统令的效果函数在任意回合（含第18回合）都不抛异常
{ let bad = 0; for (let t = 0; t <= 18; t++) { const s = C.newState(); s.turn = t; s.f.tankSpeech = 1;
    D.LOCS.forEach(l => l.acts.forEach(a => { try { C.chips(s, a.chance ? a.ok : a.eff); if (a.chance) C.chips(s, a.fail); } catch (e) { bad++; console.log('  throws:', l.id + '.' + a.id, 't=' + t, e.message); } }));
    // 委员会一方的行动与决定
    const g = C.newState('gk'); g.turn = t;
    D.LOCS.forEach(l => C.acts(g, l).forEach(a => { try { C.chips(g, a.chance ? a.ok : a.eff); if (a.chance) C.chips(g, a.fail); C.actStatus(g, l, a); } catch (e) { bad++; console.log('  throws (gk):', l.id + '.' + a.id, 't=' + t, e.message); } }));
    C.decrees(g).forEach(d => { try { C.chips(g, d.eff); C.decStatus(g, d); } catch (e) { bad++; console.log('  throws (gk dec):', d.id, e.message); } }); }
  ok(bad === 0, 'all action effect previews evaluate at turns 0..18 (both sides)'); }

// 7) 委员会一方提前强攻以后：凌晨三点的“下令/取消”事件不再出现，最后一回合的强攻不会被过期的标记取消
{ const s = C.newState('gk'); s.turn = 12; s.crowd = 60000; s.leg = 60; s.storm = 80; s.res = 90; s.def = 100; s.tanks = 30; s.army = 0;
  const mod = C.loc('mod'), early = C.acts(s, mod).find(a => a.id === 'early');
  ok(C.actStatus(s, mod, early).ok, 'gk: early assault available at turn 12 with storm 80');
  C.rand = seq([0.99]); C.doAct(s, mod, early); C.endTurn(s); C.startTurn(s);
  ok(s.queue.includes('th_pending'), 'gk: early assault queued at 13');
  for (let id; (id = C.nextEvent(s)); ) { C.openEvent(s, id); C.choose(s, id, 0); if (C.over(s)) break; }
  ok(!C.over(s) && s.thTurn === 13 && C.thClock(s) === '00:00', 'gk: early assault resolved at turn 13 (thClock ' + C.thClock(s) + ', ' + C.thWhen(s) + ')');
  s.crowd = 60000; s.leg = 60; s.res = 90; C.endTurn(s); C.startTurn(s);
  ok(!s.queue.includes('g_thunder_hour') && !s.queue.includes('th_pending'), 'gk: no 03:00 decision after an early assault: ' + (s.queue.join(',') || '(empty)'));
  s.f.noThunder = true; // 就算留下了过期的标记
  s.turn = 17; s.crowd = 60000; s.leg = 60; s.res = 95; s.storm = 100; s.def = 0; s.tanks = 0; s.army = 0; s.loc.lubyanka = -100;
  C.endTurn(s); C.rand = seq([0.5]); C.startTurn(s);
  const id = C.nextEvent(s);
  ok(/th_(fallen|repelled)$/.test(id), 'gk: final assault is not silenced by a stale noThunder flag: ' + id); }

// 8) 存档点：回合结束后存档、读档，C.resume 补上新回合（否则第 14 回合的强攻会被跳过）
{ const s0 = C.newState('wh'); s0.turn = 13; s0.crowd = 60000; s0.leg = 60; s0.res = 90; s0.storm = 89; C.rand = seq([0.99]);
  C.endTurn(s0);
  const s = JSON.parse(JSON.stringify(s0));
  ok(s.needStart === true, 'endTurn marks the save as needing startTurn');
  C.resume(s);
  ok(s.needStart === false && s.queue.includes('th_pending'), 'resume() starts turn 14 and queues the assault: ' + s.queue.join(','));
  const q = s.queue.slice(); C.resume(s); ok(JSON.stringify(q) === JSON.stringify(s.queue), 'resume() is idempotent'); }
{ const s0 = C.newState('wh'); s0.turn = 17; s0.crowd = 60000; s0.leg = 60; s0.res = 95; s0.storm = 100; s0.def = 0; s0.assaultDone = true; C.rand = seq([0.99]);
  C.endTurn(s0);
  const s = JSON.parse(JSON.stringify(s0)); C.resume(s);
  ok(s.queue.includes('th_pending'), 'resume() after the last turn queues the final assault instead of ending as "held"'); }

// 9) 老广场的密电：事件里发过以后，行动不能再发一次
{ const s = C.newState('gk'); s.turn = 1; C.openEvent(s, 'g_secretariat'); C.choose(s, 'g_secretariat', 0);
  const l = C.loc('oldsq'), a = C.acts(s, l).find(x => x.id === 'wire'), st = C.actStatus(s, l, a);
  ok(!st.ok && typeof st.why === 'string', 'gk: wire cannot be sent twice (' + st.why + ')'); }

// 10) 人数的写法
ok(C.fmtN(4500) === '4500' && C.fmtN(12000) === '1.2万' && C.fmtN(-6300) === '-6300' && C.fmtN(250000) === '25万', 'fmtN: ' + [4500, 12000, -6300, 250000].map(C.fmtN).join(' '));

C.rand = Math.random;
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exitCode = fails ? 1 : 0;
