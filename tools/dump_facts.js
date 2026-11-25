// 导出游戏里所有带史实成分的文字，供核查用：node tools/dump_facts.js > tools/facts_to_verify.md
const vm = require('vm'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'js');
['data.js', 'data_gk.js', 'core.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const D = globalThis.D, C = globalThis.C;
const s = C.newState('wh'); s.th = { a: 40, d: 50 }; s.f = {}; s.win = 'collapse';
const txt = (t, st) => (typeof t === 'function' ? t(st || s) : t) || [];
const out = [];
const T = e => { const t = D.TURNS[e.turn]; return t ? `8月${t.d}日 ${t.h}` : (e.rnd ? '随机事件' : ''); };
function ev(side, e) {
  out.push(`### [${side}] ${e.id} — ${e.title}（${T(e)}）`);
  if (e.place) out.push(`地点：${e.place.join(' · ')}`);
  out.push(`正文：${txt(e.text).join(' ')}`);
  (e.choices || []).forEach((c, i) => {
    out.push(`- 选项${i + 1}：${c.t}`);
    ['r', 'rOk', 'rFail'].forEach(k => { if (c[k]) out.push(`  - 结果（${k}）：${c[k]}`); });
  });
  if (e.note) out.push(`**史实注释：** ${e.note}`);
  out.push('');
}
out.push('# 待核查的史实陈述\n');
out.push('说明：[白宫] = 叶利钦一方，[委员会] = 紧急委员会一方。随机事件和假设性选项不必逐字核查，但其中出现的真实人物、职务、时间、地点、数字仍需核对。\n');
out.push('## 人物与职务\n');
Object.entries(D.PEOPLE).forEach(([k, p]) => out.push(`- ${k}：${p.n} — ${p.t}`));
out.push('\n## 地点说明（白宫一方）\n');
D.LOCS.forEach(l => out.push(`- ${l.n}（${l.ru}）：${l.desc}`));
if (D.GKS) { out.push('\n## 地点说明（委员会一方）\n'); Object.entries(D.GKS.locDesc || {}).forEach(([k, v]) => out.push(`- ${k}：${v}`)); }
out.push('\n## 行动（白宫一方，只列文字）\n');
D.LOCS.forEach(l => l.acts.forEach(a => out.push(`- ${l.n}·${a.n}${a.who ? '（' + a.who + '）' : ''}：${a.d} ${a.r || ''} ${a.rOk || ''} ${a.rFail || ''}`)));
out.push('\n## 总统令\n');
D.DECREES.forEach(d => out.push(`- ${d.n}「${d.t}」：${d.d} ${d.r}`));
if (D.GKS) {
  out.push('\n## 行动（委员会一方）\n');
  Object.entries(D.GKS.acts).forEach(([id, arr]) => arr.forEach(a => out.push(`- ${id}·${a.n}${a.who ? '（' + a.who + '）' : ''}：${a.d} ${a.r || ''} ${a.rOk || ''} ${a.rFail || ''}`)));
  out.push('\n## 委员会决定\n');
  D.GKS.decrees.forEach(d => out.push(`- ${d.n}「${d.t}」：${d.d} ${d.r || ''}`));
}
out.push('\n## 开场\n');
D.INTRO.forEach(x => out.push(`- [白宫] ${x.t}`));
if (D.GKS) D.GKS.intro.forEach(x => out.push(`- [委员会] ${x.t}`));
out.push('\n## 背景条目\n');
D.CHRONO_BASE.concat(D.GKS ? D.GKS.chrono || [] : []).forEach(x => out.push(`- ${x.title}：${x.note}`));
out.push('\n## 事件\n');
D.EVENTS.forEach(e => ev('白宫', e));
Object.values(C.SPECIAL).forEach(e => ev('白宫', e));
if (D.GKS) { D.GKS.events.forEach(e => ev('委员会', e)); Object.values(D.GKS.special).forEach(e => ev('委员会', e)); }
out.push('\n## 结局\n');
const endTxt = (k, E, st) => out.push(`### ${k} — ${E.title}\n${txt(E.text, st).join(' ')}\n`);
['foros', 'refused', 'repelled', 'collapse'].forEach(w => { const st = Object.assign(C.newState('wh'), { win: w }); endTxt('白宫·win(' + w + ')', D.ENDINGS.win, st); });
['lose_storm', 'lose_crowd', 'lose_leg'].forEach(k => endTxt('白宫·' + k, D.ENDINGS[k], C.newState('wh')));
if (D.GKS) Object.entries(D.GKS.endings).forEach(([k, E]) => {
  if (k === 'lose') ['collapse', 'foros', 'held', 'refused', 'repelled'].forEach(w => endTxt('委员会·lose(' + w + ')', E, Object.assign(C.newState('gk'), { win: w })));
  else endTxt('委员会·' + k, E, C.newState('gk'));
});
process.stdout.write(out.join('\n'));
