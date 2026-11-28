/* 1991 · 八一九 —— 界面 */
(function () {
'use strict';
const D = window.D, C = window.C;
const NOOP = () => {};
const ART_STUB = { mount: NOOP, unmount: NOOP, face: NOOP, map: NOOP };
const A = () => window.Art || ART_STUB;
const Snd = window.Snd || { musicOn: false, sfxOn: false, toggleMusic() { return false; }, toggleSfx() { return false; }, hold: NOOP, unlock: NOOP, click: NOOP, hover: NOOP, select: NOOP, tick: NOOP, page: NOOP, good: NOOP, bad: NOOP, endTurn: NOOP, alarm: NOOP, music: NOOP, stopMusic: NOOP };

const $ = id => document.getElementById(id);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = n => Math.round(n).toLocaleString('en-US');
const chipsHTML = arr => arr.map(c => '<span class="' + (c.c === 'w' ? 'pct' : c.c) + '">' + esc(c.t) + '</span>').join('');

let S = null, screen = null;

/* ---------- 缩放 ---------- */
const TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
function fit() {
  const vv = window.visualViewport;
  const vw = vv ? vv.width : innerWidth, vh = vv ? vv.height : innerHeight;
  const portrait = TOUCH && vh > vw * 1.05;
  const k = portrait ? Math.min(vh / 1280, vw / 720) : Math.min(vw / 1280, vh / 720);
  $('stage').style.transform = (portrait ? 'rotate(90deg) ' : '') + 'scale(' + k + ')';
  document.body.classList.toggle('portrait', portrait);
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120));
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();
if (TOUCH) document.body.classList.add('touch');
function show(id) { document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === id)); screen = id; }

/* ---------- 存档 / 纪年 ---------- */
const save = () => { if (S) try { localStorage.setItem('819_save', JSON.stringify(S)); } catch (e) {} };
const load = () => { try { const j = localStorage.getItem('819_save'); return j ? JSON.parse(j) : null; } catch (e) { return null; } };
const clearSave = () => { try { localStorage.removeItem('819_save'); } catch (e) {} };
const getChrono = () => { try { return JSON.parse(localStorage.getItem('819_chrono') || '[]'); } catch (e) { return []; } };
const unlockChrono = id => { const a = getChrono(); if (!a.includes(id)) { a.push(id); try { localStorage.setItem('819_chrono', JSON.stringify(a)); } catch (e) {} } };

/* ---------- 时间 ---------- */
const T = () => C.T(S);
const dateLong = () => S.turn >= D.TURNS.length ? '1991年8月21日 · 周三 · 深夜' : '1991年8月' + T().d + '日 · ' + T().wd + ' · ' + T().h;

/* ================= 标题 ================= */
const MENU = [
  { t: '新的游戏', f: () => chooseSide() },
  { t: '继续', f: () => continueGame(), off: () => !load() },
  { t: '历史纪年', f: () => openChrono() },
  { t: '序章影片', f: () => showFilm() },
  { t: '关于这个游戏', f: () => openAbout() },
];
let msel = 0;
function showTitle() {
  show('s-title');
  A().mount($('title-cv'), { n: 'title', tod: 'night' });
  Snd.music('title');
  msel = load() ? 1 : 0;
  buildMenu();
}
function buildMenu() {
  const m = $('title-menu'); m.innerHTML = '';
  MENU.forEach((it, i) => {
    const d = h('div', '', esc(it.t));
    d.onmouseenter = () => { if (!(it.off && it.off()) && msel !== i) { msel = i; markMenu(); Snd.hover(); } };
    d.onclick = () => { if (it.off && it.off()) return; Snd.select(); it.f(); };
    m.appendChild(d);
  });
  markMenu();
}
function markMenu() {
  [...$('title-menu').children].forEach((d, i) => { d.classList.toggle('sel', i === msel); d.classList.toggle('off', !!(MENU[i].off && MENU[i].off())); });
}
function menuMove(dir) {
  for (let k = 0; k < MENU.length; k++) { msel = (msel + dir + MENU.length) % MENU.length; if (!(MENU[msel].off && MENU[msel].off())) break; }
  markMenu(); Snd.hover();
}
const onOff = on => (on ? '开' : '关');
function setSoundLabel() {
  [['t-music', 'mm-music'], ['t-sfx', 'mm-sfx']].forEach(([a, b], i) => {
    const txt = (i ? '音效：' : '音乐：') + onOff(i ? Snd.sfxOn : Snd.musicOn);
    [a, b].forEach(id => { if ($(id)) $(id).textContent = txt; });
  });
}
function toggleMusic() { Snd.unlock(); Snd.toggleMusic(); setSoundLabel(); Snd.click(); }
function toggleSfx() { Snd.unlock(); Snd.toggleSfx(); setSoundLabel(); Snd.click(); }
$('t-music').onclick = toggleMusic;
$('t-sfx').onclick = toggleSfx;
$('t-full').onclick = () => {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement) { d.exitFullscreen(); return; }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  Promise.resolve(req.call(el)).then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} setTimeout(fit, 200); }).catch(() => {});
};
if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) $('t-full').style.display = 'none';
if (TOUCH) document.querySelector('.title-foot .hint').textContent = '点击选择 · 竖屏会自动转成横屏显示';
function setCrt(on) { document.body.classList.toggle('nocrt', !on); $('t-crt').textContent = '扫描线：' + (on ? '开' : '关'); try { localStorage.setItem('819_crt', on ? '1' : '0'); } catch (e) {} }
$('t-crt').onclick = () => { setCrt(document.body.classList.contains('nocrt')); Snd.click(); };

/* ================= 序章影片（可跳过） ================= */
// 第一次打开时先给出“播放 / 跳过”的入口（浏览器要求有一次点击或按键才能带声音播放）；
// 看过或跳过一次之后直接进入标题，标题菜单里的“序章影片”可以重看。
const FILM_SRC = 'intro/intro.mp4?v=10'; // 重新导出影片后把版本号加一，避免玩家读到缓存里的旧视频
const filmSeen = () => { try { return localStorage.getItem('819_film') === '1'; } catch (e) { return false; } };
const filmGate = () => !$('film-gate').classList.contains('hidden');
let filmSel = 0;
function markFilmSel() { ['film-play', 'film-skip0'].forEach((id, i) => $(id).classList.toggle('sel', i === filmSel)); }
function showFilm() {
  const v = $('film');
  show('s-film');
  $('film-gate').classList.remove('hidden');
  $('film-skip').classList.add('hidden');
  $('film-hint').textContent = TOUCH ? '点击“播放序章”开始' : '←→ 选择，回车确认，Esc 跳过';
  filmSel = 0; markFilmSel();
  // 文件约 30MB：入口画面只取元数据，点播放后边下边播（mp4 已 faststart）
  if (!v.getAttribute('src')) { v.preload = 'metadata'; v.src = FILM_SRC; }
}
function playFilm() {
  const v = $('film');
  Snd.stopMusic();
  Snd.hold(true);
  $('film-gate').classList.add('hidden');
  $('film-skip').classList.remove('hidden');
  try { v.currentTime = 0; } catch (e) {}
  const p = v.play();
  if (p && p.catch) p.catch(() => endFilm(false));
}
function endFilm(seen) {
  if (screen !== 's-film') return;
  try { $('film').pause(); } catch (e) {}
  Snd.hold(false);
  if (seen !== false) try { localStorage.setItem('819_film', '1'); } catch (e) {}
  showTitle();
}
$('film').addEventListener('ended', () => endFilm());
$('film').addEventListener('error', () => endFilm(false)); // 视频缺失或无法解码：直接进入标题，下次仍会提供序章
$('film').onclick = () => { const v = $('film'); if (!filmGate()) { if (v.paused) v.play(); else v.pause(); } };
$('film-play').onclick = () => { Snd.select(); playFilm(); };
$('film-play').onmouseenter = () => { filmSel = 0; markFilmSel(); };
$('film-skip0').onclick = () => { Snd.click(); endFilm(); };
$('film-skip0').onmouseenter = () => { filmSel = 1; markFilmSel(); };
$('film-skip').onclick = e => { e.stopPropagation(); endFilm(); };

const hqOf = side => (side === 'gk' ? ((D.GKS && D.GKS.hq) || 'kremlin') : 'wh');
const gkReady = () => !!(D.GKS && D.GKS.events && D.GKS.endings);
function chooseSide() {
  modal('<h2>选择阵营</h2><div class="msub">1991年8月19日清晨，莫斯科。同一座城市，同样的三天。</div><div class="mbody sides">' +
    '<div class="side-card wh" id="sd-wh"><div class="sc-k">白宫</div><div class="sc-n">俄罗斯联邦 · 叶利钦</div>' +
    '<div class="sc-d">守住白宫，让政变失败。<br>召集人群、争取军队、撑过8月21日凌晨三点。</div><div class="sc-h">按 1</div></div>' +
    '<div class="side-card gk' + (gkReady() ? '' : ' off') + '" id="sd-gk"><div class="sc-k">克里姆林宫</div><div class="sc-n">国家紧急状态委员会</div>' +
    '<div class="sc-d">' + (gkReady() ? '在三天之内控制莫斯科。<br>压住电视和人群、稳住将军们，决定何时下令“雷霆”。' : '制作中……') + '</div><div class="sc-h">按 2</div></div>' +
    '</div><div class="diffs"><span class="dl">难度</span>' +
    Object.keys(C.DIFFS).map(k => '<span class="dbtn' + (k === pickDiff ? ' on' : '') + '" data-d="' + k + '">' + C.DIFFS[k].n + '</span>').join('') +
    '<span class="dd" id="sd-dd">' + esc(C.DIFFS[pickDiff].d) + '</span></div>' +
    (hintsOn() ? '<div class="hint-on">提示已解锁：在地图上按 H，或点底栏的“提示”，查看对眼下局势的建议。</div>' : '') +
    '<div class="mfoot"><div class="btn" data-def="1" id="sd-cancel">返回</div></div>');
  document.querySelectorAll('.diffs .dbtn').forEach(b => b.onclick = () => {
    pickDiff = b.dataset.d; try { localStorage.setItem('819_diff', pickDiff); } catch (e) {}
    document.querySelectorAll('.diffs .dbtn').forEach(x => x.classList.toggle('on', x === b));
    $('sd-dd').textContent = C.DIFFS[pickDiff].d; Snd.click();
  });
  $('sd-wh').onclick = () => { Snd.select(); closeModal(); newGame('wh'); };
  if (gkReady()) $('sd-gk').onclick = () => { Snd.select(); closeModal(); newGame('gk'); };
  $('sd-cancel').onclick = () => closeModal();
}
let pickDiff = (() => { try { const d = localStorage.getItem('819_diff'); return C.DIFFS[d] ? d : 'normal'; } catch (e) { return 'normal'; } })();
function newGame(side, diff) { clearSave(); S = C.newState(side || 'wh', diff || pickDiff); selLoc = hqOf(S.side); startIntro(); }
function continueGame() {
  S = load(); if (!S) return;
  if (!S.side) S.side = 'wh';
  if (S.side === 'gk' && !gkReady()) { S = null; return; }
  selLoc = hqOf(S.side);
  if (S.curEv) showEvent(S.curEv, false); else runQueue();
}

/* ================= 开场 ================= */
let introI = 0, typing = null;
function startIntro() { show('s-intro'); introI = 0; $('intro-place').textContent = C.isGK(S) ? '克里姆林宫 · 1991' : '莫斯科 · 1991'; Snd.music('game'); introSlide(); }
const EPI = () => (S && S.ep ? C.epiDef(S) : null);
const INTRO = () => (EPI() ? EPI().intro : C.isGK(S) ? D.GKS.intro : D.INTRO);
function introSlide() {
  const sl = INTRO()[introI];
  A().mount($('intro-cv'), sl.scene);
  $('intro-hint').textContent = (introI + 1) + ' / ' + INTRO().length + ' · 回车或点击：继续 · Esc：跳过';
  typeText($('intro-text'), sl.t);
}
function typeText(el, txt) {
  clearInterval(typing); el.textContent = ''; el.dataset.full = txt; let i = 0;
  typing = setInterval(() => {
    i++; el.textContent = txt.slice(0, i); if (i % 2 === 0) Snd.tick();
    if (i >= txt.length) { clearInterval(typing); typing = null; }
  }, 40);
}
function introNext() {
  const el = $('intro-text');
  if (typing) { clearInterval(typing); typing = null; el.textContent = el.dataset.full; return; }
  introI++;
  if (introI >= INTRO().length) beginGame(); else { Snd.page(); introSlide(); }
}
$('s-intro').onclick = () => introNext();
function beginGame() { clearInterval(typing); typing = null; if (!S.ep) C.startTurn(S); runQueue(); }

/* ================= 事件 ================= */
function runQueue() {
  if (S.ep && !S.ep.end) return runEpi();
  if (C.over(S)) return showEnding();
  const id = C.nextEvent(S);
  if (id) { S.curEv = id; showEvent(id, true); save(); return; }
  C.afterQueue(S);
  if (C.over(S)) return showEnding();
  save(); showMap();
}

/* ---------- 尾声 ---------- */
function startEpi() {
  if (!C.epiAvail(S)) return;
  C.epiStart(S); save();
  show('s-intro'); introI = 0; $('intro-place').textContent = EPI().place; Snd.music('game'); introSlide();
}
function runEpi() {
  const id = C.epiNext(S);
  if (id) { S.curEv = id; showEvent(id, true); save(); return; }
  C.epiFinish(S); showEnding();
}

let evLocked = false;
function miniStats() {
  if (EPI()) { const M = EPI().meters; return Object.keys(M).map(k => M[k].n + '<b>' + S.ep.v[k] + '</b>').join(''); }
  if (C.isGK(S)) return '委员会决心<b>' + S.res + '</b>强攻准备<b>' + S.storm + '</b>白宫前群众<b>' + num(S.crowd) + '</b>';
  return '合法性<b>' + S.leg + '</b>群众<b>' + num(S.crowd) + '</b>委员会决心<b>' + S.res + '</b>';
}
function showEvent(id, fresh) {
  const e = C.ev(id);
  if (!e) { S.curEv = null; return runQueue(); }
  const pre = fresh ? C.openEvent(S, id) : (S.curPre || []);
  S.curPre = pre;
  unlockChrono(id);
  show('s-event');
  const t = T();
  const sc = Object.assign({ tod: t.tod }, e.scene);
  if (t.rain && sc.n === 'wh' && sc.rain == null) sc.rain = 1;
  A().mount($('ev-cv'), sc);
  $('ev-place1').textContent = e.place ? e.place[0] : '';
  $('ev-place2').textContent = e.place ? e.place[1] : '';
  $('ev-phase').textContent = EPI() ? EPI().name : (D.DAYNAME[t.d] || '');
  $('ev-mini').innerHTML = miniStats();
  $('ev-date').textContent = e.date ? (typeof e.date === 'function' ? e.date(S) : e.date) : dateLong();
  $('ev-title').textContent = e.title;
  $('ev-sub').textContent = e.sub || '';
  const tx = typeof e.text === 'function' ? e.text(S) : e.text;
  $('ev-text').innerHTML = tx.map(p => '<p>' + esc(p) + '</p>').join('');
  $('ev-pre').innerHTML = pre.length ? '<span class="lbl">局势变化</span><span class="chips">' + chipsHTML(C.changeChips(pre, S)) + '</span>' : '';
  const box = $('ev-choices'); box.innerHTML = ''; box.style.display = '';
  e.choices.forEach((c, i) => {
    const chips = c.chance
      ? [{ t: '成功率 ' + Math.round(C.clamp(c.chance(S), 0.05, 0.95) * 100) + '%', c: 'w' }].concat(C.chips(S, c.ok))
      : C.chips(S, c.eff);
    const d = h('div', 'choice', '<div class="num">' + (i + 1) + '</div><div><div class="tx">' + esc(c.t) + '</div>' +
      (chips.length ? '<div class="chips">' + chipsHTML(chips) + '</div>' : '') + '</div>');
    d.onclick = () => pickChoice(i);
    d.onmouseenter = () => Snd.hover();
    box.appendChild(d);
  });
  const r = $('ev-result'); r.className = 'ev-result'; r.innerHTML = '';
  evLocked = false;
  Snd.page();
  if (/th_(fallen|repelled)$/.test(id)) Snd.alarm();
  fitEvent();
}
// 文字过长时收紧行距
function fitEvent() {
  const p = document.querySelector('.ev-right'); p.style.fontSize = '';
  ['ev-text', 'ev-result'].forEach(i => { $(i).style.fontSize = ''; $(i).style.lineHeight = ''; });
  let k = 0;
  while (p.scrollHeight > p.clientHeight + 2 && k < 6) {
    k++;
    const fs = 19 - Math.min(k, 4), lh = 31 - k * 2;
    $('ev-text').style.fontSize = fs + 'px'; $('ev-text').style.lineHeight = lh + 'px';
    document.querySelectorAll('.choice .tx, .ev-result .rt').forEach(x => { x.style.fontSize = fs + 'px'; x.style.lineHeight = (lh - 4) + 'px'; });
    if (k >= 3) document.querySelectorAll('.ev-result .note').forEach(x => { x.style.fontSize = '14px'; x.style.lineHeight = (24 - k) + 'px'; x.style.padding = '6px 10px'; });
  }
}
function pickChoice(i) {
  if (evLocked) return;
  const id = S.curEv, e = C.ev(id);
  if (!e || !e.choices[i]) return;
  evLocked = true;
  const r = C.choose(S, id, i);
  S.curEv = null; S.curPre = null;
  save();
  r.ok ? Snd.good() : Snd.bad();
  [...$('ev-choices').children].forEach((d, k) => { if (k !== i) d.remove(); else { d.classList.add('sel'); d.onclick = null; } });
  const res = $('ev-result');
  const ch = C.changeChips(r.ch, S);
  res.innerHTML = '<div class="rt' + (r.ok ? '' : ' fail') + '">' + esc(r.text || '') + '</div>' +
    (ch.length ? '<div class="chips">' + chipsHTML(ch) + '</div>' : '') +
    (e.note ? '<div class="note"><b>史实</b>' + esc(e.note) + '</div>' : '') +
    '<div class="btn primary" id="ev-next">继续 ▸</div>';
  res.className = 'ev-result on';
  $('ev-next').onclick = () => { Snd.click(); runQueue(); };
  $('ev-mini').innerHTML = miniStats();
  fitEvent();
}

/* ================= 地图 ================= */
let selLoc = 'wh', mapDrawn = false;
const LABEL = { wh: 'l', mossovet: 'l', kremlin: 't', lubyanka: 'r', mod: 'b', mvd: 'r', ostankino: 'l', echo: 't', garden: 'b', birzha: 'r', oldsq: 'r' };
const INSET = { tl: [12, 12], tl2: [12, 84], tr: [556, 12], bl: [12, 448], br: [556, 448] };

function sideOf(l) {
  if (l.special === 'foros') return S.f.gorbyContact ? 'neu' : 'iso';
  if (l.special === 'party') return 'theirs';
  const v = S.loc[l.id];
  return v >= 10 ? 'ours' : v <= -10 ? 'theirs' : 'neu';
}
function loyText(l) {
  if (l.id === 'wh') return '我方总部';
  if (l.id === 'kremlin') return '委员会总部';
  if (l.special === 'foros') return S.f.gorbyContact ? '已取得联系' : '与外界隔绝';
  if (l.special === 'party') return '强硬派 ' + S.hard;
  const v = S.loc[l.id];
  return v >= 40 ? '支持白宫' : v >= 10 ? '倾向白宫' : v > -10 ? '动摇' : v > -40 ? '倾向委员会' : '效忠委员会';
}
const loyPct = l => l.special === 'foros' ? 50 : (S.loc[l.id] + 100) / 2;
const anyAct = l => C.acts(S, l).some(a => C.actStatus(S, l, a).ok);

function showMap() {
  show('s-map');
  if (!mapDrawn) { A().map($('map-cv')); mapDrawn = !!window.Art; }
  Snd.music(S.turn >= 12 && S.turn <= 14 ? 'tense' : 'game');
  endConfirm = false;
  if (!C.loc(selLoc) || !C.visible(S, C.loc(selLoc))) selLoc = hqOf(S.side);
  const vis = C.locs(S).map(l => l.id);
  if (!S.known) S.known = vis.filter(id => !C.loc(id).show);
  const fresh = vis.filter(id => !S.known.includes(id));
  S.known = vis;
  $('b-hint').classList.toggle('hidden', !hintsOn());
  renderMap();
  if (fresh.length) {
    selLoc = fresh[0]; renderPts(); renderSide();
    toast('地图上出现了新的地点', fresh.map(id => C.loc(id).n).join('、') + '。', null, true);
  }
}
function renderMap() { renderTop(); renderTimeline(); renderPts(); renderUnits(); renderSide(); renderLog(); renderBottom(); }

function renderTop() {
  const t = T();
  $('m-date').innerHTML = '8月' + t.d + '日 ' + t.wd + '<span class="dif">' + esc(C.dif(S).n) + '</span>';
  $('m-when').textContent = t.h + ' · ' + D.DAYNAME[t.d];
  const P = S.prev || {};
  const rows = C.isGK(S) ? [
    ['res', '委员会决心', S.res, S.res < 30],
    ['storm', '强攻准备', S.storm, false],
    ['crowd', '白宫前群众', S.crowd, S.crowd > 60000],
    ['leg', '白宫合法性', S.leg, S.leg > 75],
    ['army', '军队动摇', S.army, S.army > 60],
    ['orders', '剩余指令', S.orders, false],
  ] : [
    ['leg', '合法性', S.leg, S.leg < 25],
    ['crowd', '白宫前群众', S.crowd, S.turn >= 3 && S.crowd < 10000],
    ['def', '防御工事', S.def, false],
    ['tanks', '倒戈坦克', S.tanks, false],
    ['voice', '舆论传播', S.voice, S.voice < 10],
    ['orders', '剩余指令', S.orders, false],
  ];
  $('m-stats').innerHTML = rows.map(([k, n, v, warn]) => {
    let dl = '';
    if (k !== 'orders' && P[k] != null && v !== P[k]) {
      const d = v - P[k];
      dl = '<span class="dl ' + (d * C.good(S, k) > 0 ? 'g' : 'b') + '">' + (d > 0 ? '+' : '−') + (k === 'crowd' ? C.fmtN(Math.abs(d)) : Math.abs(d)) + '</span>';
    }
    const val = k === 'crowd' ? num(v) : k === 'orders' ? v + ' / ' + D.ORDERS : v;
    return '<div class="stat' + (warn ? ' warn' : '') + '"><div class="k">' + n + '</div><div class="v">' + val + dl + '</div></div>';
  }).join('');
}
function renderTimeline() {
  let html = '<div class="lab">时间线</div>', lastD = null;
  D.TURNS.forEach((t, i) => {
    const cls = ['c'];
    if (i < S.turn) cls.push('past');
    if (i === S.turn) cls.push('now');
    if (t.night) cls.push('night');
    if (i === 14 && (S.f.intel || S.turn >= 10 || C.isGK(S)) && !S.assaultDone) cls.push('risk');
    if (S.pendingAssault && i === S.turn + 1) cls.push('risk');
    if (lastD !== null && t.d !== lastD) cls.push('dayb');
    lastD = t.d;
    html += '<div class="' + cls.join(' ') + '" title="8月' + t.d + '日 ' + t.h + '">' + t.d + '·' + t.h.slice(0, 2) + '</div>';
  });
  $('m-timeline').innerHTML = html;
}
function renderPts() {
  const box = $('map-pts'); box.innerHTML = '';
  C.locs(S).forEach(l => {
    const side = sideOf(l), sel = l.id === selLoc ? ' sel' : '';
    const bar = '<div class="bar"><i style="width:' + loyPct(l) + '%"></i><u></u></div>';
    let el;
    if (l.inset) {
      const [x, y] = INSET[l.inset];
      el = h('div', 'inset ' + side + sel,
        '<div class="mk"></div><div class="bx"><div class="nm">' + esc(l.n) + ' <span class="ru">' + esc(l.ru) + '</span></div>' +
        '<div class="st">' + esc(D.PEOPLE[C.who(S, l)].n.split('·').pop()) + ' · ' + loyText(l) + '</div>' + (l.special ? '' : bar) + '</div>');
      el.style.left = x + 'px'; el.style.top = y + 'px';
      if (anyAct(l)) el.appendChild(h('div', 'act-dot'));
      el.querySelector('.act-dot') && Object.assign(el.querySelector('.act-dot').style, { position: 'absolute', right: '4px', top: '4px', width: '6px', height: '6px', background: 'var(--accent)' });
    } else {
      el = h('div', 'pt ' + (LABEL[l.id] || 'r') + ' ' + side + sel + (l.fixed != null ? ' hq' : ''),
        '<div class="mk"></div><div class="lb"><div class="nm">' + esc(l.n) + '</div><div class="ru">' + esc(l.ru) + '</div>' + (l.special ? '' : bar) + '</div>');
      el.style.left = (l.x * 2) + 'px'; el.style.top = (l.y * 2) + 'px';
      if (anyAct(l)) el.querySelector('.mk').appendChild(h('div', 'act-dot'));
    }
    el.onclick = () => { if (selLoc !== l.id) { selLoc = l.id; Snd.click(); renderPts(); renderSide(); } };
    el.onmouseenter = () => Snd.hover();
    box.appendChild(el);
  });
}

/* 部队示意：红=委员会部队，蓝=倒戈坦克，浅点=人群 */
function renderUnits() {
  const cv = $('units-cv'), c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  const W = D.LOCS[0], wx = W.x, wy = W.y;
  let seed = 7 + S.turn * 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const unit = (x, y, col, dir) => {
    x = Math.round(x); y = Math.round(y);
    c.fillStyle = '#000'; c.fillRect(x - 1, y - 1, 6, 5);
    c.fillStyle = col; c.fillRect(x, y, 4, 3);
    c.fillStyle = '#000'; c.fillRect(x + (dir < 0 ? -2 : 4), y + 1, 2, 1);
  };
  // 人群
  const dots = Math.min(90, Math.round(S.crowd / 1500));
  c.fillStyle = 'rgba(220,210,187,.55)';
  for (let i = 0; i < dots; i++) { const a = rnd() * Math.PI * 2, r = 4 + rnd() * 13; c.fillRect(Math.round(wx + Math.cos(a) * r * 1.3), Math.round(wy + Math.sin(a) * r), 1, 1); }
  // 委员会部队
  if (!(S.f.withdrawn)) {
    const n = Math.min(14, 2 + Math.round(S.storm / 9));
    const R = Math.max(18, 52 - S.storm * 0.3);
    for (let i = 0; i < n; i++) {
      const a = -1.2 + (i / Math.max(1, n - 1)) * 2.6 + (rnd() - 0.5) * 0.2;
      unit(wx + Math.cos(a) * R * 1.4, wy + Math.sin(a) * R, '#c0392b', -1);
    }
  }
  // 环路上的车队
  if (S.loc.garden < 10) for (let i = 0; i < 3; i++) unit(158 + i * 2, 132 + i * 9, '#a0362c', -1);
  // 倒戈坦克
  const tk = Math.min(10, S.tanks);
  for (let i = 0; i < tk; i++) { const a = -0.9 + i * 0.32; unit(wx + Math.cos(a) * 11, wy + Math.sin(a) * 8, '#4f7fc0', 1); }
  // “雷霆”进攻路线
  if (S.f.intel && S.turn >= 10 && !S.assaultDone) {
    c.fillStyle = '#e0745a';
    [[250, 128], [156, 150], [130, 70]].forEach(([x0, y0]) => {
      const steps = 40;
      for (let k = 0; k < steps; k++) {
        if (k % 4 > 1) continue;
        const t = k / steps; c.fillRect(Math.round(x0 + (wx - x0) * t), Math.round(y0 + (wy - y0) * t), 2, 2);
      }
    });
  }
}

function meter(cls, k, v, shown) {
  let segs = '';
  for (let i = 0; i < 20; i++) segs += '<i' + (i < Math.round(v / 5) ? ' class="on"' : '') + '></i>';
  return '<div class="meter ' + cls + '"><div class="k">' + k + '</div><div class="segs">' + segs + '</div><div class="v">' + (shown != null ? shown : v) + '</div></div>';
}
function renderSide() {
  if (C.isGK(S)) {
    $('m-forces').innerHTML = '<h4><span>白宫的力量</span><span>白宫失守 / 人群散去 = 政变得手</span></h4>' +
      meter('army', '白宫工事', S.def) + meter('army', '白宫舆论', S.voice) + meter('army', '倒戈坦克', Math.min(100, S.tanks * 5), S.tanks);
  } else {
    $('m-forces').innerHTML = '<h4><span>力量对比</span><span>委员会决心归零 = 政变瓦解</span></h4>' +
      meter('army', '军队动摇', S.army) + meter('res', '委员会决心', S.res) + meter('storm' + (S.storm >= 70 ? ' hot' : ''), '强攻准备', S.storm);
  }

  let intel;
  if (C.isGK(S) && !S.assaultDone) {
    const a = C.atk(S), d = C.dfn(S), p = Math.round((1 - C.holdChance(S)) * 100);
    intel = '<h4><span>雷霆评估 · 预定 8月21日 03:00</span><span>' + (S.pendingAssault ? '已下令：下一回合执行' : '') + '</span></h4>' +
      '<div class="vs">进攻 <b class="g">' + a + '</b> 防御 <b class="b">' + d + '</b> 执行门槛 <b class="n">' + C.REFUSE + '</b></div><div class="verdict">' +
      (a < C.REFUSE ? '<span class="b">进攻力量低于门槛：阿尔法会拒绝执行。</span>'
        : '若强攻：拿下白宫的把握约 <span class="' + (p >= 70 ? 'g' : p >= 40 ? 'w' : 'b') + '">' + p + '%</span>（巷战运气 ±35）') + '</div>';
  } else if (S.assaultDone) intel = '<h4><span>“雷霆”</span></h4><div class="n">凌晨三点已经过去。</div>';
  else if (S.f.intel) {
    const a = C.atk(S), d = C.dfn(S), p = Math.round(C.holdChance(S) * 100);
    const v = (S.storm < 50 && !S.pendingAssault ? '<span class="g">强攻准备不足 50，委员会可能不敢动手。</span>' : '') +
      (a < C.REFUSE ? '<span class="g">进攻力量低于门槛：特种部队会拒绝执行。</span>'
        : '若强攻：守住防线的把握约 <span class="' + (p >= 70 ? 'g' : p >= 40 ? 'w' : 'b') + '">' + p + '%</span>（巷战运气 ±35）');
    intel = '<h4><span>雷霆评估 · 预定 8月21日 03:00</span></h4><div class="vs">进攻 <b class="b">' + a + '</b> 防御 <b class="g">' + d + '</b> 执行门槛 <b class="n">' + C.REFUSE + '</b></div><div class="verdict">' + v + '</div>';
  } else {
    const st = S.storm;
    const rumor = st < 30 ? '城里还算平静。' : st < 60 ? '有调兵的传言。' : st < 85 ? '强攻似乎迫在眉睫。' : '随时可能动手。';
    intel = '<h4><span>雷霆评估</span><span>情报不足</span></h4><div>' + rumor + ' <span class="n">卢比扬卡的内线也许能弄到计划。</span></div>';
  }
  $('m-intel').innerHTML = intel;

  const l = C.loc(selLoc), p = D.PEOPLE[C.who(S, l)];
  const card = $('m-card'); card.innerHTML = '';
  const hd = h('div', 'hd');
  const cv = h('canvas'); cv.width = 24; cv.height = 24; A().face(cv, p.face);
  hd.appendChild(cv);
  hd.appendChild(h('div', '', '<div class="t1">' + esc(l.n) + '<small>' + esc(l.ru) + '</small></div><div class="t2">' + esc(p.n) + ' · ' + esc(p.t) + '</div>' +
    '<div class="t3 ' + ({ ours: 'g', theirs: 'b', neu: 'w', iso: 'n' })[sideOf(l)] + '">' + loyText(l) + (l.fixed == null && !l.special ? '（' + (S.loc[l.id] > 0 ? '+' : '') + S.loc[l.id] + '）' : '') + '</div>'));
  card.appendChild(hd);
  if (l.fixed == null && !l.special) card.appendChild(h('div', '', '<div class="lbar"><i style="width:' + loyPct(l) + '%"></i><u></u></div><div class="lbl2"><span>效忠委员会</span><span>支持白宫</span></div>'));
  if (l.id === 'republics') card.appendChild(h('div', 'xmeter', meter('storm' + (S.sep >= 70 ? ' hot' : ''), '离心倾向', S.sep) ));
  if (l.special === 'party') card.appendChild(h('div', 'xmeter', meter('storm' + (S.hard >= 50 ? ' hot' : ''), '强硬派', S.hard)));
  const ldesc = C.locDesc(S, l);
  const ds = h('div', 'desc', esc(ldesc)); ds.title = ldesc; card.appendChild(ds);
  const acts = h('div', 'acts');
  C.acts(S, l).forEach((a, i) => {
    const st = C.actStatus(S, l, a);
    const chips = a.chance ? [{ t: '成功率 ' + Math.round(C.prob(S, a) * 100) + '%', c: 'w' }].concat(C.chips(S, a.ok)) : C.chips(S, a.eff);
    const d = h('div', 'act' + (st.ok ? '' : ' off') + (st.done ? ' done' : ''),
      '<div class="num">' + (i + 1) + '</div><div><div class="nm">' + esc(a.n) + (a.who ? '<small>' + esc(a.who) + '</small>' : '') + '</div>' +
      (chips.length ? '<div class="chips">' + chipsHTML(chips) + '</div>' : '') +
      (st.ok ? '' : '<div class="why">' + esc(st.why) + '</div>') + '</div>');
    d.title = a.d;
    if (st.ok) { d.onclick = () => doAct(l, a); d.onmouseenter = () => Snd.hover(); }
    acts.appendChild(d);
  });
  card.appendChild(acts);
}
function renderLog() {
  const L = S.log.slice(-3);
  $('m-log').innerHTML = L.length ? L.map(x => {
    const t = D.TURNS[Math.min(x.turn, D.TURNS.length - 1)];
    return '<div class="' + (x.c === 'bad' ? 'bad' : x.c === 'good' ? 'good' : '') + '"><span class="tm">' + t.d + '/' + t.h + '</span>' + esc(x.t) + '</div>';
  }).join('') : '<div>点击地图上的地点，用指令采取行动。指令用完后结束回合。</div>';
}
function renderBottom() {
  $('b-dec').firstChild.nodeValue = C.isGK(S) ? '委员会决定' : '总统令';
  const n = C.decrees(S).filter(d => C.decStatus(S, d).ok).length;
  $('b-dec').classList.toggle('has', n > 0);
  $('b-dec-n').textContent = n ? '可签署 ' + n + ' 份 · D' : 'D';
  $('b-end').classList.remove('confirm');
  $('b-end-n').textContent = '指令 ' + S.orders + '/' + D.ORDERS + ' · Enter';
}

let toastT = null;
function toast(title, text, ch, ok) {
  const t = $('toast');
  t.className = 'toast' + (ok === false ? ' fail' : '');
  const cc = ch ? C.changeChips(ch, S) : [];
  t.innerHTML = '<div class="tt">' + esc(title) + '</div><div class="tx">' + esc(text || '') + '</div>' + (cc.length ? '<div class="chips">' + chipsHTML(cc) + '</div>' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 4500);
}
$('toast').onclick = () => $('toast').classList.add('hidden');

function doAct(l, a) {
  const r = C.doAct(S, l, a);
  r.ok ? Snd.good() : Snd.bad();
  toast(l.n + ' · ' + a.n, r.text, r.ch, r.ok);
  endConfirm = false;
  save();
  if (C.over(S)) { setTimeout(showEnding, 1800); renderMap(); return; }
  renderMap();
}

/* ---------- 结束回合 ---------- */
let endConfirm = false;
function endTurnClick() {
  if (!S || screen !== 's-map') return;
  if (S.orders > 0 && !endConfirm) {
    endConfirm = true; $('b-end').classList.add('confirm');
    $('b-end-n').textContent = '还有 ' + S.orders + ' 条指令 · 再按一次';
    Snd.click(); return;
  }
  endConfirm = false;
  $('toast').classList.add('hidden');
  const t0 = T(), before = { leg: S.leg, crowd: S.crowd, def: S.def, tanks: S.tanks, voice: S.voice, army: S.army, res: S.res, storm: S.storm };
  if (S.f.repShown) before.sep = S.sep;
  if (S.f.party) before.hard = S.hard;
  Snd.endTurn();
  const out = C.endTurn(S);
  save();
  const t1 = S.turn < D.TURNS.length ? D.TURNS[S.turn] : null;
  const rows = out.map(o => {
    const cc = o.ch ? C.changeChips(o.ch, S) : [];
    return '<div class="rep ' + (o.c || '') + '"><div class="t">' + (o.ai && !C.isGK(S) ? '委员会：' : '') + esc(o.t) + '</div>' + (cc.length ? '<div class="chips">' + chipsHTML(cc) + '</div>' : '') + '</div>';
  }).join('');
  const deltas = Object.keys(before).map(k => {
    const d = S[k] - before[k]; if (!d) return '';
    const good = d * C.good(S, k) > 0;
    return '<div>' + D.STATS[k].n + ' <span class="' + (good ? 'g' : 'b') + '">' + (d > 0 ? '+' : '−') + (k === 'crowd' ? C.fmtN(Math.abs(d)) : Math.abs(d)) + '</span></div>';
  }).join('');
  let warn = '';
  if (S.pendingAssault) warn = C.isGK(S) ? '<div class="rep good"><div class="t">部队正在白宫周围集结，等待执行你的命令……</div></div>' : '<div class="rep bad"><div class="t">装甲车正在白宫周围集结……</div></div>';
  modal('<h2>' + t0.d + '日 ' + t0.h + ' → ' + (t1 ? t1.d + '日 ' + t1.h : '深夜') + '</h2><div class="msub">回合结束 · 这几个小时里发生的事</div>' +
    '<div class="mbody">' + rows + warn + '<div class="deltas">' + deltas + '</div></div>' +
    '<div class="mfoot"><div class="btn primary" data-def="1" id="rep-next">继续 ▸</div></div>');
  if (S.pendingAssault) Snd.alarm();
  $('rep-next').onclick = () => {
    closeModal(); Snd.click();
    if (C.over(S)) return showEnding();
    C.startTurn(S); runQueue();
  };
}

/* ================= 弹窗 ================= */
function modal(html) { $('mbox').innerHTML = html; $('modal').classList.remove('hidden'); return $('mbox'); }
function closeModal() { $('modal').classList.add('hidden'); $('mbox').innerHTML = ''; }
const modalOpen = () => !$('modal').classList.contains('hidden');
$('modal').onclick = e => { if (e.target.id === 'modal' && !$('rep-next')) closeModal(); };

function openDecrees() {
  const gk = C.isGK(S);
  const b = modal('<h2>' + (gk ? '委员会决定' : '总统令') + '</h2><div class="msub">' + (gk ? '国家紧急状态委员会的决定与命令' : '俄罗斯联邦总统令与文告') + ' · 每份消耗 1 条指令 · 本回合剩余 ' + S.orders + ' 条</div><div class="mbody" id="dec-body"></div><div class="mfoot"><div class="btn" data-def="1" id="dec-close">关闭</div></div>');
  const body = $('dec-body');
  C.decrees(S).forEach(d => {
    const st = C.decStatus(S, d);
    const row = h('div', 'dec' + (st.done ? ' signed' : ''),
      '<div class="seal">' + (st.done ? '已签署' : gk ? 'ГКЧП' : 'УКАЗ') + '</div><div class="bx"><div class="n1">' + esc(d.n) + '<small>' + esc(d.t) + '</small></div>' +
      '<div class="dd">' + esc(d.d) + '</div><div class="chips">' + chipsHTML(C.chips(S, d.eff)) + '</div>' +
      (st.ok ? '' : '<div class="why">' + esc(st.why) + '</div>') + '</div>');
    if (st.ok) {
      const bt = h('div', 'btn primary', '签署');
      bt.onclick = () => { const r = C.doDecree(S, d); Snd.good(); closeModal(); toast(d.n + ' · ' + d.t, r.text, r.ch, true); save(); renderMap(); };
      row.appendChild(bt);
    }
    body.appendChild(row);
  });
  $('dec-close').onclick = () => { closeModal(); Snd.click(); };
}

function chronoList() {
  const list = D.CHRONO_BASE.map(x => ({ id: null, title: x.title, note: x.note, when: '背景' }));
  D.EVENTS.filter(e => e.note).forEach(e => {
    const t = D.TURNS[e.turn];
    list.push({ id: e.id, title: e.title, note: e.note, when: t ? '8月' + t.d + '日 ' + t.h : '' });
  });
  ['th_refused', 'th_repelled'].forEach(id => list.push({ id, title: C.SPECIAL[id].title, note: C.SPECIAL[id].note, when: '8月21日 03:00' }));
  if (gkReady()) {
    (D.GKS.chrono || []).forEach(x => list.push({ id: null, title: x.title, note: x.note, when: '背景 · 委员会' }));
    D.GKS.events.filter(e => e.note).forEach(e => {
      const t = D.TURNS[e.turn];
      list.push({ id: e.id, title: e.title, note: e.note, when: (t ? '8月' + t.d + '日 ' + t.h + ' · ' : '') + '委员会视角' });
    });
  }
  for (const side in (D.EPI || {})) for (const k in D.EPI[side]) {
    const E = D.EPI[side][k];
    E.events.filter(e => e.note).forEach(e => list.push({ id: e.id, title: e.title, note: e.note, when: E.name + (side === 'gk' ? ' · 委员会视角' : '') }));
  }
  return list;
}
function openChrono() {
  const un = getChrono(), list = chronoList();
  const seen = list.filter(x => !x.id || un.includes(x.id)).length;
  modal('<h2>历史纪年</h2><div class="msub">经历过的事件会在这里留下史实注释 · 已解锁 ' + seen + ' / ' + list.length + '</div><div class="mbody">' +
    list.map(x => (!x.id || un.includes(x.id))
      ? '<div class="chr"><div class="ct">' + esc(x.title) + '<small>' + esc(x.when) + '</small></div><div class="cn">' + esc(x.note) + '</div></div>'
      : '<div class="chr lock"><div class="ct">？？？<small>' + esc(x.when) + '</small></div><div class="cn">尚未经历。</div></div>').join('') +
    '</div><div class="mfoot"><div class="btn" data-def="1" id="chr-close">关闭</div></div>');
  $('chr-close').onclick = () => { closeModal(); Snd.click(); };
}
function openAbout() {
  modal('<h2>关于这个游戏</h2><div class="msub">1991 · 八一九</div><div class="mbody about">' +
    '<p>1991年8月19日至21日，苏联“国家紧急状态委员会”试图以武力夺权。俄罗斯联邦总统叶利钦和成千上万的莫斯科市民聚集在俄罗斯议会大楼——“白宫”——周围，用三天三夜让政变失败。</p>' +
    '<p>你可以选择两个阵营之一。白宫一方：每回合（约三小时）有 3 条指令，在地图上选择地点采取行动或签署总统令，坚持到委员会的决心瓦解，别让人群散去、别失去合法性，并且挺过8月21日凌晨三点。</p>' +
    '<p>委员会一方：同一张地图、同样的三天，目标相反——压住电视和人群、稳住将军们的决心，决定何时下令“雷霆”。这是一条假如历史改写的路线。</p>' +
    '<p>操作：鼠标点击；数字键选择选项/行动；回车结束回合；Tab 切换地点；D 总统令；C 历史纪年；Esc 菜单。</p>' +
    '<p>本作是一部原创的历史题材同人作品：玩法类型与画面风格参考了同类回合制像素策略游戏，所有代码、像素画、文字与音乐均为原创；标题曲是柴可夫斯基《天鹅湖》组曲第1首 Scène 的芯片音乐编配，音符依据尤尔根松1900年首版总谱（已属公有领域）。事件以史实为基础，但游戏中的数值与分支是虚构的。</p>' +
    '<p>史实注释的主要依据：Р. 皮霍亚《苏联：权力史，1945—1991》；J. B. Dunlop《The Rise of Russia and the Fall of the Soviet Empire》（1993）；S. Plokhy《The Last Empire》（2014）；V. Zubok《Collapse》（2021）；В. 斯捷潘科夫、Е. 利索夫《克里姆林宫阴谋》（1992，经国际文传电讯社重刊的节选）；紧急委员会案起诉书节选；叶利钦总统令与紧急委员会文件原文（克里姆林宫网站、戈尔巴乔夫基金会、叶利钦中心）；1991年8月俄新社、Postfactum、国际文传电讯社的电讯和《俄罗斯报》《消息报》《生意人报》的报道。各来源说法不一时，注释中会注明。</p>' +
    '</div><div class="mfoot"><div class="btn" data-def="1" id="ab-close">关闭</div></div>');
  $('ab-close').onclick = () => { closeModal(); Snd.click(); };
}
function openLog() {
  modal('<h2>记录</h2><div class="mbody">' + S.log.slice().reverse().map(x => {
    const t = D.TURNS[Math.min(x.turn, D.TURNS.length - 1)];
    return '<div class="rep ' + (x.c === 'bad' ? 'bad' : x.c === 'good' ? 'good' : '') + '"><div class="t"><span class="n">' + t.d + '日 ' + t.h + '　</span>' + esc(x.t) + '</div></div>';
  }).join('') + '</div><div class="mfoot"><div class="btn" data-def="1" id="log-close">关闭</div></div>');
  $('log-close').onclick = () => closeModal();
}
function openMenu() {
  modal('<h2>菜单</h2><div class="mbody mmenu">' +
    '<div id="mm-back" data-def="1">继续游戏</div><div id="mm-chrono">历史纪年</div><div id="mm-music">音乐：' + onOff(Snd.musicOn) + '</div><div id="mm-sfx">音效：' + onOff(Snd.sfxOn) + '</div>' +
    '<div id="mm-restart">重新开始</div><div id="mm-title">保存并回到标题</div></div>');
  $('mm-back').onclick = () => closeModal();
  $('mm-chrono').onclick = () => openChrono();
  $('mm-music').onclick = toggleMusic;
  $('mm-sfx').onclick = toggleSfx;
  $('mm-restart').onclick = () => { closeModal(); newGame(S && S.side, S && S.diff); };
  $('mm-title').onclick = () => { save(); closeModal(); showTitle(); };
}
/* ---------- 提示：第一次失败之后解锁 ---------- */
const hintsOn = () => { try { return localStorage.getItem('819_hints') === '1'; } catch (e) { return false; } };
function openHints() {
  const adv = C.advice(S), rules = C.rules(S);
  modal('<h2>提示</h2><div class="msub">' + dateLong() + ' · 根据眼下的局势</div><div class="mbody hints">' +
    adv.map(x => '<div class="hint-row ' + x.c + '">' + esc(x.t) + '</div>').join('') +
    '<div class="hint-rules"><div class="lbl">规则要点</div>' + rules.map(r => '<p>' + esc(r) + '</p>').join('') + '</div>' +
    '</div><div class="mfoot"><div class="btn" data-def="1" id="hint-close">关闭</div></div>');
  $('hint-close').onclick = () => { closeModal(); Snd.click(); };
}
function openReview() {
  const gk = C.isGK(S), id = C.endingId(S), pre = gk ? 'end_gk_' : 'end_';
  const found = getChrono().filter(x => x.startsWith(pre) && (gk || !x.startsWith('end_gk_'))).map(x => x.slice(pre.length));
  modal('<h2>复盘</h2><div class="msub">' + esc(C.ending(S).title) + ' · ' + C.dif(S).n + '</div><div class="mbody hints">' +
    C.review(S, id, found).map(p => '<div class="hint-row">' + esc(p) + '</div>').join('') +
    '</div><div class="mfoot"><div class="btn" data-def="1" id="rv-close">关闭</div></div>');
  $('rv-close').onclick = () => { closeModal(); Snd.click(); };
}
$('b-hint').onclick = () => { Snd.click(); openHints(); };
$('e-review').onclick = () => { Snd.click(); openReview(); };
$('b-menu').onclick = () => { Snd.click(); openMenu(); };
$('b-dec').onclick = () => { Snd.click(); openDecrees(); };
$('b-chrono').onclick = () => { Snd.click(); openChrono(); };
$('b-end').onclick = () => endTurnClick();
$('m-log').onclick = () => openLog();

/* ================= 结局 ================= */
function showEnding() {
  const id = C.endingId(S), E = C.ending(S), gk = C.isGK(S), ep = !!(S.ep && S.ep.end);
  unlockChrono('end_' + (gk ? 'gk_' : '') + id);
  clearSave();
  closeModal();
  show('s-end');
  A().mount($('end-cv'), E.scene);
  Snd.music(ep ? (E.good ? 'win' : 'lose') : E.good && !gk ? 'win' : 'lose');
  const k = $('end-kind');
  const kind = E.kind || (gk ? (E.good ? '结局 · 政变得手' : '结局 · 政变失败') : (E.good ? '结局 · 政变失败' : '结局 · 白宫失守'));
  k.textContent = E.hidden ? kind.replace(/^结局/, '隐藏结局') : kind;
  k.className = 'end-kind' + (E.good ? '' : ' lose') + (E.hidden ? ' hidden-end' : '') + (ep ? ' epi-end' : '');
  // 隐藏势力夺权之后：可以继续“尾声”
  const more = C.epiAvail(S);
  $('end-epi').classList.toggle('hidden', !more);
  $('e-epi').classList.toggle('hidden', !more);
  if (more) $('end-epi').textContent = C.epiDef(S, C.baseEndingId(S)).teaser;
  if (!E.good) { try { localStorage.setItem('819_hints', '1'); } catch (e) {} }
  $('e-review').classList.toggle('hidden', !hintsOn());
  $('end-title').textContent = E.title;
  $('end-sub').textContent = E.sub;
  $('end-text').innerHTML = E.text(S).map(p => '<p>' + esc(p) + '</p>').join('');
  const t = T();
  const dead = (S.f.blood ? 3 : 0);
  const M = ep ? C.epiDef(S).meters : null;
  const st = ep ? [
    ['难度', C.dif(S).n], ['前情', C.baseEnding(S).title],
    ...Object.keys(M).map(m => [M[m].n, S.ep.v[m]]),
    ['群众峰值', num(S.peak)],
  ] : [
    ['难度', C.dif(S).n],
    ['结束于', S.turn >= D.TURNS.length ? '21日 深夜' : t.d + '日 ' + t.h],
    ['合法性', S.leg], ['群众峰值', num(S.peak)], ['倒戈坦克', S.tanks], ['委员会决心', S.res],
    ['遇难', S.f.assaultBlood ? (dead ? dead + ' 人以上' : '多人') : dead + ' 人'],
  ];
  $('end-stats').innerHTML = st.map(([a, b]) => '<div>' + a + '<b>' + b + '</b></div>').join('');
  $('end-tags').innerHTML = C.tags(S).map(([a, b]) => '<div title="' + esc(b) + '">' + esc(a) + '</div>').join('');
  if (!ep) try { // 尾声不重复计一局
    const rec = JSON.parse(localStorage.getItem('819_stats') || '{"games":0,"wins":0}');
    rec.games++; if (E.good) rec.wins++; localStorage.setItem('819_stats', JSON.stringify(rec));
  } catch (e) {}
}
$('e-epi').onclick = () => { Snd.select(); startEpi(); };
$('e-again').onclick = () => { Snd.select(); newGame(S && S.side, S && S.diff); };
$('e-chrono').onclick = () => { Snd.click(); openChrono(); };
$('e-title').onclick = () => { Snd.click(); showTitle(); };

/* ================= 键盘 ================= */
['pointerdown', 'touchend', 'click'].forEach(ev => document.addEventListener(ev, () => Snd.unlock(), { capture: true, passive: true }));
document.addEventListener('keydown', e => {
  Snd.unlock();
  const k = e.key;
  if (k === 'Tab') e.preventDefault();
  if (modalOpen()) {
    if ($('sd-wh') && (k === '1' || k === '2')) { const b = $(k === '1' ? 'sd-wh' : 'sd-gk'); if (b && b.onclick) b.onclick(); return; }
    if (k === 'Escape' || k === 'Enter' || k === ' ') { const b = $('mbox').querySelector('[data-def]'); b ? b.click() : closeModal(); }
    return;
  }
  if (screen === 's-film') {
    if (filmGate()) {
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') { filmSel = 1 - filmSel; markFilmSel(); Snd.hover(); }
      else if (k === 'Enter' || k === ' ') { if (filmSel === 0) $('film-play').click(); else $('film-skip0').click(); }
      else if (k === 'Escape') endFilm();
    } else if (k === 'Escape' || k === 'Enter') endFilm();
    else if (k === ' ') { e.preventDefault(); const v = $('film'); if (v.paused) v.play(); else v.pause(); }
    return;
  }
  if (screen === 's-title') {
    if (k === 'ArrowUp') menuMove(-1);
    else if (k === 'ArrowDown') menuMove(1);
    else if (k === 'Enter' || k === ' ') { const it = MENU[msel]; if (!(it.off && it.off())) { Snd.select(); it.f(); } }
  } else if (screen === 's-intro') {
    if (k === 'Escape') beginGame();
    else if (k === 'Enter' || k === ' ') introNext();
  } else if (screen === 's-event') {
    if (/^[1-9]$/.test(k)) pickChoice(+k - 1);
    else if (k === 'Enter' || k === ' ') { const n = $('ev-next'); if (n) n.click(); else if ($('ev-choices').children.length === 1) pickChoice(0); }
  } else if (screen === 's-map') {
    const l = C.loc(selLoc);
    if (/^[1-9]$/.test(k)) { const a = C.acts(S, l)[+k - 1]; if (a && C.actStatus(S, l, a).ok) doAct(l, a); }
    else if (k === 'Enter') endTurnClick();
    else if (k === 'Escape') openMenu();
    else if (k === 'd' || k === 'D') openDecrees();
    else if (k === 'c' || k === 'C') openChrono();
    else if ((k === 'h' || k === 'H') && hintsOn()) openHints();
    else if (k === 'Tab') {
      const V = C.locs(S), i = V.findIndex(x => x.id === selLoc);
      selLoc = V[(i + (e.shiftKey ? -1 : 1) + V.length) % V.length].id;
      Snd.click(); renderPts(); renderSide();
    }
  } else if (screen === 's-end') {
    if (k === 'Enter') $(!$('e-epi').classList.contains('hidden') ? 'e-epi' : 'e-again').click();
  }
});

/* ================= 启动 ================= */
try { setCrt(localStorage.getItem('819_crt') !== '0'); } catch (e) { setCrt(true); }
setSoundLabel();
if (filmSeen()) showTitle(); else showFilm();
window.__G = { get S() { return S; }, set S(v) { S = v; }, renderMap, showMap, showEvent, runQueue, showEnding, startEpi };
})();
