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

let S = null, screen = null; // 注意：这个 screen 是当前画面的 id，浏览器的屏幕对象要写 window.screen

/* ---------- 缩放 ---------- */
const COARSE = matchMedia('(pointer: coarse)').matches;      // 主要指针是手指（手机、平板）
const TOUCH = COARSE || 'ontouchstart' in window;            // 有触摸屏（含带触摸屏的笔记本）：只用来换提示文字
// 安全区（刘海、圆角、底部的 Home 条）：index.html 里的 #safe-probe 把 env(safe-area-inset-*) 变成可以读的 padding
function safeInsets() {
  const p = $('safe-probe');
  if (!p) return { t: 0, r: 0, b: 0, l: 0 };
  const cs = getComputedStyle(p), n = v => parseFloat(v) || 0;
  return { t: n(cs.paddingTop), r: n(cs.paddingRight), b: n(cs.paddingBottom), l: n(cs.paddingLeft) };
}
// 大字版面（css/style.css 里的 body.big）：'auto' = 触屏而且舞台缩到不足四分之三时启用，'on' / 'off' = 手动；
// 网址里加 ?big=1 或 ?big=0 可以临时指定（调试用）
let bigPref = (() => {
  try {
    const q = new URLSearchParams(location.search).get('big');
    if (q === '1') return 'on'; if (q === '0') return 'off';
    const v = localStorage.getItem('819_big'); return v === 'on' || v === 'off' ? v : 'auto';
  } catch (e) { return 'auto'; }
})();
let BIG = false;
function fit() {
  const vv = window.visualViewport;
  // 双指放大页面时 visualViewport 会跟着变小：乘回缩放倍数，舞台的大小就不随放大而变（否则越放大舞台越小，等于没放大）
  const z = vv && vv.scale > 0 ? vv.scale : 1;
  const vw = vv ? vv.width * z : innerWidth, vh = vv ? vv.height * z : innerHeight;
  const si = safeInsets();
  const aw = Math.max(80, vw - si.l - si.r), ah = Math.max(80, vh - si.t - si.b);
  const portrait = COARSE && ah > aw * 1.05; // 带触摸屏的电脑窗口竖长时不旋转
  const k = portrait ? Math.min(ah / 1280, aw / 720) : Math.min(aw / 1280, ah / 720);
  $('stage').style.transform = 'translate(' + (si.l - si.r) / 2 + 'px,' + (si.t - si.b) / 2 + 'px) ' + (portrait ? 'rotate(90deg) ' : '') + 'scale(' + k + ')';
  document.body.classList.toggle('portrait', portrait);
  const big = bigPref === 'on' || (bigPref === 'auto' && COARSE && k < 0.75);
  if (big !== BIG) { BIG = big; document.body.classList.toggle('big', big); relayout(); }
}
// 版面切换以后，把当前画面按新的版面重排一遍
function relayout() {
  if (!S) return;
  if (screen === 's-map') renderMap();
  else if (screen === 's-event') { if (S.curRes) fitResult(); else planEvent(); }
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120));
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();
if (TOUCH) document.body.classList.add('touch');
/* 换画面、开弹窗之后的一小段时间里不接受点击：双击的第二下不会落到新出现的按钮或选项上 */
let lockUntil = 0;
const lockInput = ms => { lockUntil = performance.now() + (ms || 280); };
document.addEventListener('click', e => { if (performance.now() < lockUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
function show(id) { document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === id)); screen = id; lockInput(); }

/* ---------- 存档 / 纪年 ---------- */
let detached = false; // 另一个标签页开了别的对局：这个标签页不再写存档，免得互相覆盖
const save = () => { if (S && !detached) try { localStorage.setItem('819_save', JSON.stringify(S)); } catch (e) {} };
const validSave = s => !!s && typeof s === 'object' && !Array.isArray(s) && Number.isFinite(s.turn) && !!s.loc && typeof s.loc === 'object' && !!s.f && typeof s.f === 'object';
const load = () => { try { const j = localStorage.getItem('819_save'); const s = j ? JSON.parse(j) : null; return validSave(s) ? s : null; } catch (e) { return null; } };
const clearSave = () => { if (!detached) try { localStorage.removeItem('819_save'); } catch (e) {} };
const getChrono = () => { try { const a = JSON.parse(localStorage.getItem('819_chrono') || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch (e) { return []; } };
/* 旧版本或被改动过的存档：补齐后来新增的地点和字段，数值不是数字的归零 */
function migrate(s) {
  if (s.side !== 'gk') s.side = 'wh';
  if (!Object.prototype.hasOwnProperty.call(C.DIFFS, s.diff)) s.diff = 'normal';
  ['dec', 'used', 'cd', 'seen'].forEach(k => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
  if (!Array.isArray(s.log)) s.log = [];
  if (!Array.isArray(s.queue)) s.queue = [];
  D.LOCS.forEach(l => { if (!Number.isFinite(s.loc[l.id])) s.loc[l.id] = l.fixed != null ? l.fixed : (l.loy || 0); });
  ['leg', 'crowd', 'def', 'tanks', 'voice', 'army', 'res', 'storm', 'sep', 'hard', 'orders', 'peak'].forEach(k => { s[k] = Number.isFinite(+s[k]) ? +s[k] : 0; });
  C.norm(s);
  return s;
}
addEventListener('storage', ev => {
  if (ev.key !== '819_save' || !ev.newValue || !S || detached || screen === 's-title' || screen === 's-film') return;
  try {
    const o = JSON.parse(ev.newValue);
    if (o && o.gid && S.gid && o.gid !== S.gid) { detached = true; if (screen === 's-map') toast('另一个标签页开始了别的对局', '这个标签页里的进度不会再保存。想接着玩这一局，请关掉另一个标签页里的游戏。', null, false); }
  } catch (e) {}
});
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
  clearTimeout(endTimer); endTimer = null;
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
  Promise.resolve(req.call(el)).then(() => { try { const o = window.screen.orientation; o && o.lock && o.lock('landscape').catch(() => {}); } catch (e) {} setTimeout(fit, 200); }).catch(() => {});
};
if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) $('t-full').style.display = 'none';
if (TOUCH) document.querySelector('.title-foot .hint').textContent = '点击选择 · 竖屏会自动转成横屏显示';
function setCrt(on) { document.body.classList.toggle('nocrt', !on); $('t-crt').textContent = '扫描线：' + (on ? '开' : '关'); try { localStorage.setItem('819_crt', on ? '1' : '0'); } catch (e) {} }
$('t-crt').onclick = () => { setCrt(document.body.classList.contains('nocrt')); Snd.click(); };
const setBigLabel = () => { $('t-big').textContent = '大字：' + ({ auto: '自动', on: '开', off: '关' })[bigPref]; };
$('t-big').onclick = () => {
  bigPref = bigPref === 'auto' ? 'on' : bigPref === 'on' ? 'off' : 'auto';
  try { localStorage.setItem('819_big', bigPref); } catch (e) {}
  setBigLabel(); fit(); Snd.click();
};
setBigLabel();

/* ================= 序章影片（可跳过） ================= */
// 第一次打开时先给出“播放 / 跳过”的入口（浏览器要求有一次点击或按键才能带声音播放）；
// 看过或跳过一次之后直接进入标题，标题菜单里的“序章影片”可以重看。
const FILM_SRC = 'intro/intro.mp4?v=14', FILM_POSTER = 'intro/poster.jpg?v=14'; // 重新导出影片后把版本号加一，避免玩家读到缓存里的旧视频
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
  // 文件约 21 MiB：入口画面只取元数据，点播放后边下边播（mp4 已 faststart）。封面也在这时才取，不进序章就不下载
  if (!v.getAttribute('poster')) v.poster = FILM_POSTER;
  if (v.error || !v.getAttribute('src')) { v.preload = 'metadata'; v.src = FILM_SRC; try { v.load(); } catch (e) {} } // 上次加载失败的话，这次重新取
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
const filmToggle = () => { const v = $('film'); if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause(); };
$('film').onclick = () => { if (!filmGate()) filmToggle(); };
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
    (load() ? '<div class="hint-on warn">已有一局存档：新的一局开始以后，它会被覆盖。</div>' : '') +
    '<div class="mfoot"><div class="btn" data-esc="1" id="sd-cancel">返回</div></div>');
  document.querySelectorAll('.diffs .dbtn').forEach(b => b.onclick = () => {
    pickDiff = b.dataset.d; try { localStorage.setItem('819_diff', pickDiff); } catch (e) {}
    document.querySelectorAll('.diffs .dbtn').forEach(x => x.classList.toggle('on', x === b));
    $('sd-dd').textContent = C.DIFFS[pickDiff].d; Snd.click();
  });
  $('sd-wh').onclick = () => { Snd.select(); closeModal(); newGame('wh'); };
  if (gkReady()) $('sd-gk').onclick = () => { Snd.select(); closeModal(); newGame('gk'); };
  $('sd-cancel').onclick = () => closeModal();
}
let pickDiff = (() => { try { const d = localStorage.getItem('819_diff'); return Object.prototype.hasOwnProperty.call(C.DIFFS, d) ? d : 'normal'; } catch (e) { return 'normal'; } })();
// 旧存档留到新的一局第一次存档时才被覆盖：在开场阶段关掉页面，旧的一局还在
function newGame(side, diff) {
  clearTimeout(endTimer); endTimer = null; detached = false;
  S = C.newState(side || 'wh', diff || pickDiff);
  S.gid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  selLoc = hqOf(S.side); startIntro();
}
function continueGame() {
  const s = load(); if (!s) return;
  if (s.side === 'gk' && !gkReady()) return;
  clearTimeout(endTimer); endTimer = null; detached = false;
  S = migrate(s);
  if (!S.gid) S.gid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  selLoc = hqOf(S.side);
  C.resume(S); // 存档停在“回合已经结束、新回合还没开始”时，把新回合补上
  if (S.curEv && C.ev(S.curEv)) showEvent(S.curEv, false); else { S.curEv = null; S.curRes = null; runQueue(); }
}

/* ================= 开场 ================= */
let introI = 0, typing = null;
function startIntro() { show('s-intro'); introI = 0; $('intro-place').textContent = C.isGK(S) ? '克里姆林宫 · 1991' : '莫斯科 · 1991'; Snd.music('game'); introSlide(); }
const EPI = () => (S && S.ep ? C.epiDef(S) : null);
const INTRO = () => (EPI() ? EPI().intro : C.isGK(S) ? D.GKS.intro : D.INTRO);
function introSlide() {
  const sl = INTRO()[introI];
  A().mount($('intro-cv'), sl.scene);
  $('intro-hint').textContent = (introI + 1) + ' / ' + INTRO().length + (TOUCH ? ' · 点击画面：继续' : ' · 回车或点击：继续 · Esc：跳过');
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
$('intro-skip').onclick = ev => { ev.stopPropagation(); Snd.click(); beginGame(); };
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
function miniStats(blk) { // blk：大字版面里画面下面的三格
  const it = (n, v) => (blk ? '<div>' + n + '<b>' + v + '</b></div>' : n + '<b>' + v + '</b>');
  if (EPI()) { const M = EPI().meters; return Object.keys(M).map(k => it(M[k].n, S.ep.v[k])).join(''); }
  if (C.isGK(S)) return it('委员会决心', S.res) + it('强攻准备', S.storm) + it('白宫前群众', num(S.crowd));
  return it('合法性', S.leg) + it('群众', num(S.crowd)) + it('委员会决心', S.res);
}
const setMini = () => { $('ev-mini').innerHTML = miniStats(); $('ev-mini2').innerHTML = miniStats(true); };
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
  const pl = typeof e.place === 'function' ? e.place(S) : e.place;
  $('ev-place1').textContent = pl ? pl[0] : '';
  // 强攻不一定发生在凌晨三点（可能提前，也可能在最后一回合之后）：地点栏写实际的时刻
  $('ev-place2').textContent = pl ? (pl[1] === '03:00' && C.isSpecial(id) ? C.thClock(S) : pl[1]) : '';
  $('ev-phase').textContent = EPI() ? EPI().name : (D.DAYNAME[t.d] || '');
  setMini();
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
    d.dataset.i = i;
    d.onclick = () => pickChoice(i);
    d.onmouseenter = () => Snd.hover();
    box.appendChild(d);
  });
  const r = $('ev-result'); r.className = 'ev-result'; r.innerHTML = '';
  evLocked = false;
  Snd.page();
  if (/th_(fallen|repelled)$/.test(id)) Snd.alarm();
  planEvent();
  if (S.curRes) { evLocked = true; showResult(); } // 读档时停在结果页：把结果和史实注释重新显示出来
}
// 文字过长时收紧字号和行距。evK 是收紧的级数（0 = 不收紧）
let evK = 0;
function tighten(k) {
  const fs = k ? 19 - Math.min(k, 4) : 0, lh = 31 - k * 2;
  $('ev-text').style.fontSize = k ? fs + 'px' : ''; $('ev-text').style.lineHeight = k ? lh + 'px' : '';
  document.querySelectorAll('.choice .tx, .ev-result .rt').forEach(x => { x.style.fontSize = k ? fs + 'px' : ''; x.style.lineHeight = k ? (lh - 4) + 'px' : ''; });
  document.querySelectorAll('.ev-result .note').forEach(x => { const on = k >= 3; x.style.fontSize = on ? '14px' : ''; x.style.lineHeight = on ? (24 - k) + 'px' : ''; x.style.padding = on ? '6px 10px' : ''; });
}
function fitEvent(from) {
  const p = document.querySelector('.ev-right');
  let k = from || 0; tighten(k);
  while (p.scrollHeight > p.clientHeight + 2 && k < 6) tighten(++k);
  return k;
}
// 选完选项以后多出结果和史实注释：正文的字号不动，先收紧注释，再放不下就让注释在框里滚动；
// 实在放不下（注释框已经太矮）才收紧正文
// 大字版面：字号不收紧，右栏放不下就滚动；底下标出“下面还有”
function evMore() { const p = document.querySelector('.ev-right'); $('ev-more').classList.toggle('hidden', !BIG || p.scrollHeight - p.scrollTop - p.clientHeight < 10); }
document.querySelector('.ev-right').addEventListener('scroll', evMore, { passive: true });
function planEvent() {
  if (BIG) { evK = 0; tighten(0); document.querySelector('.ev-right').scrollTop = 0; evMore(); return; }
  evK = fitEvent(0); evMore();
}
function fitResult() {
  const p = document.querySelector('.ev-right'), note = document.querySelector('.ev-result .note');
  if (BIG) { // 选完以后把选中的那一项滚到顶上，结果紧跟在下面；“继续”钉在底部
    tighten(0);
    if (note) { note.classList.remove('tight', 'scroll'); note.style.maxHeight = ''; }
    p.scrollTop = Math.max(0, $('ev-choices').offsetTop - 12); evMore(); return;
  }
  tighten(evK);
  const over = () => p.scrollHeight - p.clientHeight;
  if (over() <= 2) return;
  if (note) {
    note.classList.add('tight');
    if (over() <= 2) return;
    const room = note.offsetHeight - over();
    if (room >= 64) { note.style.maxHeight = room + 'px'; note.classList.add('scroll'); return; }
    note.classList.remove('tight');
  }
  fitEvent(evK);
}
function pickChoice(i) {
  if (evLocked || S.curRes) return;
  const id = S.curEv, e = C.ev(id);
  if (!e || !e.choices[i]) return;
  evLocked = true;
  const r = C.choose(S, id, i);
  // 事件留在存档里，直到点“继续”：在结果页刷新，结果和史实注释还在
  S.curPre = null; S.curRes = { i, ok: r.ok, text: r.text || '', ch: r.ch };
  save();
  r.ok ? Snd.good() : Snd.bad();
  showResult();
}
function showResult() {
  const e = C.ev(S.curEv), R = S.curRes;
  [...$('ev-choices').children].forEach(d => { if (+d.dataset.i !== R.i) d.remove(); else { d.classList.add('sel'); d.onclick = null; } });
  $('ev-pre').innerHTML = '';
  const res = $('ev-result');
  const ch = C.changeChips(R.ch || [], S);
  res.innerHTML = '<div class="rt' + (R.ok ? '' : ' fail') + '">' + esc(R.text) + '</div>' +
    (ch.length ? '<div class="chips">' + chipsHTML(ch) + '</div>' : '') +
    (e.note ? '<div class="note"><b>史实</b>' + esc(e.note) + '</div>' : '') +
    '<div class="btn primary" id="ev-next">继续 ▸</div>';
  res.className = 'ev-result on';
  $('ev-next').onclick = () => { Snd.click(); S.curEv = null; S.curRes = null; runQueue(); };
  setMini();
  fitResult();
}

/* ================= 地图 ================= */
let selLoc = 'wh', mapDrawn = false;
// 标签放在标记的哪一边：l / r / t / b；NUDGE 是再挪几个像素（市中心几个点挨得很近）
const LABEL = { wh: 'l', mossovet: 't', kremlin: 'b', lubyanka: 'r', mod: 'b', mvd: 'r', ostankino: 'l', echo: 'l', garden: 'b', birzha: 'r', oldsq: 'r' };
const NUDGE = { kremlin: [22, 0], mod: [-30, 0], echo: [-22, -8] };
const INSET = { tl: [12, 12], tl2: [12, 84], tr: [556, 12], bl: [12, 448], br: [556, 448] };
// 大字版面：标签的字大了、框宽了，市中心几个点的标签另外错开；远处的地点不放在地图里，排在地图下面一行
const LABEL_BIG = Object.assign({}, LABEL, { lubyanka: 't', echo: 'l', birzha: 'r', oldsq: 'r' });
const NUDGE_BIG = { kremlin: [34, 6], mod: [-44, 2], echo: [-30, -4], lubyanka: [36, -2], mossovet: [-34, 0], birzha: [0, 14], oldsq: [0, 14] };

function sideOf(l) {
  if (l.special === 'foros') return S.f.gorbyContact ? 'neu' : 'iso';
  if (l.special === 'party') return 'theirs';
  const v = S.loc[l.id];
  return v >= 10 ? 'ours' : v <= -10 ? 'theirs' : 'neu';
}
function loyText(l) {
  if (l.id === 'wh') return C.isGK(S) ? '白宫 · 对方总部' : '我方总部';
  if (l.id === 'kremlin') return C.isGK(S) ? '我方总部' : '委员会总部';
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
  } else if (!S.tip1) {
    // 第一次进地图：说一遍怎么玩，并选中一个眼下有事可做的地点
    S.tip1 = 1;
    const l0 = C.loc(selLoc), l1 = l0 && anyAct(l0) ? l0 : C.locs(S).find(anyAct);
    if (l1 && l1.id !== selLoc) { selLoc = l1.id; renderPts(); renderSide(); }
    toast('怎么玩', '点地图上的地点，用指令采取行动；带黄点的地点现在有事可做。指令用完后“结束回合”。' + (TOUCH ? '长按一个行动可以看它的说明。' : '把鼠标停在行动上可以看它的说明。'), null, true);
  }
}
function renderMap() { renderTop(); renderTimeline(); renderPts(); renderUnits(); renderSide(); renderLog(); renderBottom(); }

function renderTop() {
  const t = T();
  $('m-date').innerHTML = '8月' + t.d + '日 ' + t.wd + '<span class="dif">' + esc(C.dif(S).n) + '</span>';
  $('m-when').textContent = t.h + ' · ' + D.DAYNAME[t.d];
  const P = S.prev || {};
  // 名字和效果预览里用的一致（C.statName）
  const N = k => C.statName(S, k);
  const rows = C.isGK(S) ? [
    ['res', N('res'), S.res, S.res < 30],
    ['storm', N('storm'), S.storm, false],
    ['crowd', N('crowd'), S.crowd, S.crowd > 60000],
    ['leg', N('leg'), S.leg, S.leg > 75],
    ['army', N('army'), S.army, S.army > 60],
    ['orders', '剩余指令', S.orders, false],
  ] : [
    ['leg', N('leg'), S.leg, S.leg < 25],
    ['crowd', N('crowd'), S.crowd, S.turn >= 3 && S.crowd < 10000],
    ['def', N('def'), S.def, false],
    ['tanks', N('tanks'), S.tanks, false],
    ['voice', N('voice'), S.voice, S.voice < 10],
    ['orders', '剩余指令', S.orders, false],
  ];
  if (BIG) { // 右栏整列让给了行动，“力量对比”的三项并到这一排里（插在“剩余指令”前面）
    const ex = C.isGK(S) ? [['def', N('def'), S.def, false], ['voice', N('voice'), S.voice, false], ['tanks', N('tanks'), S.tanks, false]]
      : [['army', N('army'), S.army, false], ['res', N('res'), S.res, S.res <= 0], ['storm', N('storm'), S.storm, S.storm >= 70]];
    rows.splice(rows.length - 1, 0, ...ex);
  }
  const SHORT = { leg: '合法性', crowd: '群众', def: '工事', tanks: '坦克', voice: '舆论', army: '军队', res: '决心', storm: '强攻', orders: '指令' };
  $('m-stats').innerHTML = rows.map(([k, n, v, warn]) => {
    let dl = '';
    if (k !== 'orders' && P[k] != null && v !== P[k]) {
      const d = v - P[k];
      // 大字版面的格子窄：十万以上的人数变化只写到“万”
      const dn = k !== 'crowd' ? Math.abs(d) : BIG && Math.abs(d) >= 100000 ? Math.round(Math.abs(d) / 10000) + '万' : C.fmtN(Math.abs(d));
      dl = '<span class="dl ' + (d * C.good(S, k) > 0 ? 'g' : 'b') + '">' + (d > 0 ? '+' : '-') + dn + '</span>';
    }
    if (BIG) return '<div class="stat' + (warn ? ' warn' : '') + '" title="' + n + '"><div class="k"><span>' + SHORT[k] + '</span>' + dl + '</div><div class="v">' + (k === 'crowd' ? C.fmtN(v) : k === 'orders' ? v + '/' + D.ORDERS : v) + '</div></div>';
    const val = k === 'crowd' ? num(v) : k === 'orders' ? v + '/' + D.ORDERS : v;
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
    if (i === 14 && (S.f.intel || S.turn >= 10 || C.isGK(S)) && !S.assaultDone && !S.f.finale) cls.push('risk');
    if (S.pendingAssault && i === S.turn + 1) cls.push('risk');
    if (lastD !== null && t.d !== lastD) cls.push('dayb');
    lastD = t.d;
    html += '<div class="' + cls.join(' ') + '" title="8月' + t.d + '日 ' + t.h + '">' + t.d + '·' + t.h.slice(0, 2) + '</div>';
  });
  $('m-timeline').innerHTML = html;
}
function renderPts() {
  const box = $('map-pts'), far = $('m-far'); box.innerHTML = ''; far.innerHTML = '';
  const LB = BIG ? LABEL_BIG : LABEL, NG = BIG ? NUDGE_BIG : NUDGE;
  C.locs(S).forEach(l => {
    const side = sideOf(l), sel = l.id === selLoc ? ' sel' : '';
    const bar = '<div class="bar"><i style="width:' + loyPct(l) + '%"></i><u></u></div>';
    let el;
    if (l.inset && BIG) {
      el = h('div', 'fc ' + side + sel, '<div class="mk"></div><span>' + esc(l.n) + '</span>');
      if (anyAct(l)) el.appendChild(h('div', 'act-dot'));
    } else if (l.inset) {
      const [x, y] = INSET[l.inset];
      el = h('div', 'inset ' + side + sel,
        '<div class="mk"></div><div class="bx"><div class="nm">' + esc(l.n) + ' <span class="ru">' + esc(l.ru) + '</span></div>' +
        '<div class="st">' + esc(D.PEOPLE[C.who(S, l)].n.split('·').pop()) + ' · ' + loyText(l) + '</div>' + (l.special ? '' : bar) + '</div>');
      el.style.left = x + 'px'; el.style.top = y + 'px';
      if (anyAct(l)) el.appendChild(h('div', 'act-dot'));
      el.querySelector('.act-dot') && Object.assign(el.querySelector('.act-dot').style, { position: 'absolute', right: '4px', top: '4px', width: '6px', height: '6px', background: 'var(--accent)' });
    } else {
      el = h('div', 'pt a-' + (LB[l.id] || 'r') + ' ' + side + sel + (l.fixed != null ? ' hq' : ''),
        '<div class="mk"></div><div class="lb"><div class="nm">' + esc(l.n) + '</div><div class="ru">' + esc(l.ru) + '</div>' + (l.special ? '' : bar) + '</div>');
      el.style.left = (l.x * 2) + 'px'; el.style.top = (l.y * 2) + 'px';
      const ng = NG[l.id];
      if (ng) { const an = LB[l.id] || 'r'; el.querySelector('.lb').style.transform = (an === 't' || an === 'b' ? 'translateX(-50%) ' : '') + 'translate(' + ng[0] + 'px,' + ng[1] + 'px)'; }
      if (anyAct(l)) el.querySelector('.mk').appendChild(h('div', 'act-dot'));
    }
    el.onclick = () => { if (selLoc !== l.id) { selLoc = l.id; Snd.click(); renderPts(); renderSide(); } };
    el.onmouseenter = () => Snd.hover();
    (l.inset && BIG ? far : box).appendChild(el);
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
  if (S.f.intel && S.turn >= 10 && !S.assaultDone && !S.f.finale) {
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
    $('m-forces').innerHTML = '<h4><span>力量对比</span><span>' + (S.f.finale ? '委员会垮了 · 收场' : '委员会决心归零 = 政变瓦解') + '</span></h4>' +
      meter('army', '军队动摇', S.army) + meter('res', '委员会决心', S.res) + meter('storm' + (S.storm >= 70 ? ' hot' : ''), '强攻准备', S.storm);
  }

  let intel, ib; // ib：大字版面里的两行
  const il = (a, b) => '<div class="il1">' + a + '</div><div class="il2">' + b + '</div>';
  if (S.f.finale) {
    intel = '<h4><span>“雷霆”</span></h4><div class="n">委员会已经垮了，不会再有强攻。接下来是撤军、非常会议和飞往福罗斯。</div>';
    ib = il('<span class="it">“雷霆”</span>委员会垮了 · 收场', '<span class="n">不会再有强攻。接下来是撤军、非常会议和飞往福罗斯。</span>');
  } else if (C.isGK(S) && !S.assaultDone) {
    // 没有书面命令就下令，执行者会犹豫：按“下令之后”的局面估算（已经下了令的不再重复扣）
    const pen = !S.f.written && !S.pendingAssault && D.GKS && D.GKS.nowrit;
    const c = pen ? C.after(S, pen) : S;
    const a = C.atk(c), d = C.dfn(c), p = Math.round((1 - C.holdChance(c)) * 100);
    intel = '<h4><span>雷霆评估 · 预定 8月21日 03:00</span><span>' + (S.pendingAssault ? '已下令：下一回合执行' : pen ? '按没有书面命令估算' : '') + '</span></h4>' +
      '<div class="vs">进攻 <b class="g">' + a + '</b> 防御 <b class="b">' + d + '</b> 执行门槛 <b class="n">' + C.REFUSE + '</b></div><div class="verdict">' +
      (a < C.REFUSE ? '<span class="b">进攻力量低于门槛：“阿尔法”会拒绝执行。</span>'
        : '若强攻：拿下白宫的把握约 <span class="' + (p >= 70 ? 'g' : p >= 40 ? 'w' : 'b') + '">' + p + '%</span>（巷战运气正负 35）') + '</div>';
    ib = il('<span class="it">雷霆评估</span>进攻<b class="g">' + a + '</b>防御<b class="b">' + d + '</b>门槛<b class="n">' + C.REFUSE + '</b><span class="n">' + (S.pendingAssault ? '已下令，下一回合执行' : pen ? '按没有书面命令估算' : '预定 21日 03:00') + '</span>',
      a < C.REFUSE ? '<span class="b">进攻力量低于门槛：“阿尔法”会拒绝执行。</span>'
        : '若强攻：拿下白宫的把握约 <span class="' + (p >= 70 ? 'g' : p >= 40 ? 'w' : 'b') + '">' + p + '%</span>（巷战运气正负 35）');
  } else if (S.assaultDone) {
    const tx = S.pendingAssault ? '部队又在白宫周围集结。' : S.thTurn != null && S.thTurn !== 14 ? '强攻已经发生过了。' : '凌晨三点已经过去。';
    intel = '<h4><span>“雷霆”</span></h4><div class="n">' + tx + '</div>';
    ib = il('<span class="it">“雷霆”</span>' + (C.isGK(S) ? '白宫失守 / 人群散去 = 政变得手' : '委员会决心归零 = 政变瓦解'), '<span class="n">' + tx + '</span>');
  } else if (S.f.intel) {
    const a = C.atk(S), d = C.dfn(S), p = Math.round(C.holdChance(S) * 100);
    const v = (S.storm < 50 && !S.pendingAssault ? '<span class="g">强攻准备不足 50，委员会可能不敢动手。</span>' : '') +
      (a < C.REFUSE ? '<span class="g">进攻力量低于门槛：特种部队会拒绝执行。</span>'
        : '若强攻：守住防线的把握约 <span class="' + (p >= 70 ? 'g' : p >= 40 ? 'w' : 'b') + '">' + p + '%</span>（巷战运气正负 35）');
    intel = '<h4><span>雷霆评估 · 预定 8月21日 03:00</span></h4><div class="vs">进攻 <b class="b">' + a + '</b> 防御 <b class="g">' + d + '</b> 执行门槛 <b class="n">' + C.REFUSE + '</b></div><div class="verdict">' + v + '</div>';
    ib = il('<span class="it">雷霆评估</span>进攻<b class="b">' + a + '</b>防御<b class="g">' + d + '</b>门槛<b class="n">' + C.REFUSE + '</b><span class="n">预定 21日 03:00</span>', v);
  } else {
    const st = S.storm;
    const rumor = st < 30 ? '城里还算平静。' : st < 60 ? '有调兵的传言。' : st < 85 ? '强攻似乎迫在眉睫。' : '随时可能动手。';
    intel = '<h4><span>雷霆评估</span><span>情报不足</span></h4><div>' + rumor + ' <span class="n">卢比扬卡的内线也许能弄到计划。</span></div>';
    ib = il('<span class="it">雷霆评估</span>情报不足<span class="n">　委员会决心归零 = 政变瓦解</span>', rumor + ' <span class="n">卢比扬卡的内线也许能弄到计划。</span>');
  }
  $('m-intel').innerHTML = BIG ? ib : intel;

  const l = C.loc(selLoc), p = D.PEOPLE[C.who(S, l)];
  const card = $('m-card'); card.innerHTML = '';
  const hd = h('div', 'hd');
  const cv = h('canvas'); cv.width = 24; cv.height = 24; A().face(cv, p.face);
  hd.appendChild(cv);
  hd.appendChild(h('div', '', '<div class="t1">' + esc(l.n) + '<small>' + esc(l.ru) + '</small></div><div class="t2">' + esc(p.n) + ' · ' + esc(p.t) + '</div>' +
    // 颜色按“对当前玩家是好是坏”：委员会一方，效忠委员会的地点是绿的
    '<div class="t3 ' + ({ ours: C.isGK(S) ? 'b' : 'g', theirs: C.isGK(S) ? 'g' : 'b', neu: 'w', iso: 'n' })[sideOf(l)] + '">' + loyText(l) + (l.fixed == null && !l.special ? '（' + (S.loc[l.id] > 0 ? '+' : '') + S.loc[l.id] + '）' : '') + '</div>'));
  card.appendChild(hd);
  if (l.fixed == null && !l.special) card.appendChild(h('div', '', '<div class="lbar"><i style="width:' + loyPct(l) + '%"></i><u></u></div><div class="lbl2"><span>效忠委员会</span><span>支持白宫</span></div>'));
  if (l.id === 'republics') card.appendChild(h('div', 'xmeter', meter('storm' + (S.sep >= 70 ? ' hot' : ''), '离心倾向', S.sep) ));
  if (l.special === 'party') card.appendChild(h('div', 'xmeter', meter('storm' + (S.hard >= 50 ? ' hot' : ''), '强硬派', S.hard)));
  const ldesc = C.locDesc(S, l);
  const ds = h('div', 'desc' + (descOpen === l.id ? ' open' : ''), esc(ldesc)); ds.title = ldesc; card.appendChild(ds);
  // 说明只显示两行；点一下展开全文（触屏上没有悬停提示）
  ds.onclick = () => { descOpen = descOpen === l.id ? null : l.id; ds.classList.toggle('open'); card.querySelector('.acts-more').classList.toggle('on', (a => a.scrollHeight - a.scrollTop - a.clientHeight > 6)(card.querySelector('.acts'))); };
  const acts = h('div', 'acts');
  C.acts(S, l).forEach((a, i) => {
    const st = C.actStatus(S, l, a);
    const chips = a.chance ? [{ t: '成功率 ' + Math.round(C.prob(S, a) * 100) + '%', c: 'w' }].concat(C.chips(S, a.ok)) : C.chips(S, a.eff);
    const d = h('div', 'act' + (st.ok ? '' : ' off') + (st.done ? ' done' : ''),
      '<div class="num">' + (i + 1) + '</div><div><div class="nm">' + esc(a.n) + (a.who ? '<small>' + esc(a.who) + '</small>' : '') + '</div>' +
      (chips.length ? '<div class="chips">' + chipsHTML(chips) + '</div>' : '') +
      (st.ok ? '' : '<div class="why">' + esc(st.why) + '</div>') + '</div>');
    d.title = a.d;
    // 长按：在提示条里显示这条行动的说明（触屏上没有悬停提示）；长按之后的那一下点击不算执行
    let lp = null, held = false;
    d.addEventListener('pointerdown', () => { held = false; clearTimeout(lp); lp = setTimeout(() => { held = true; toast(l.n + ' · ' + a.n, a.d + (st.ok ? '' : '（' + st.why + '）'), null, true); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => d.addEventListener(ev, () => clearTimeout(lp)));
    d.addEventListener('contextmenu', ev => ev.preventDefault());
    if (st.ok) { d.onclick = () => { if (held) { held = false; return; } doAct(l, a); }; d.onmouseenter = () => Snd.hover(); }
    acts.appendChild(d);
  });
  card.appendChild(acts);
  // 行动多的地点一屏放不下：记住滚动位置，底部标出“下面还有”
  const more = h('div', 'acts-more', '▾ 下面还有行动'); card.appendChild(more);
  const moreMark = () => more.classList.toggle('on', acts.scrollHeight - acts.scrollTop - acts.clientHeight > 6);
  acts.scrollTop = actsScroll.id === l.id ? actsScroll.y : 0;
  acts.onscroll = () => { actsScroll = { id: l.id, y: acts.scrollTop }; moreMark(); };
  moreMark();
}
let descOpen = null, actsScroll = { id: null, y: 0 };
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
  $('b-dec-n').textContent = n ? '可签署 ' + n + ' 份' + (BIG ? '' : ' · D') : BIG ? '没有可签的' : 'D';
  $('b-end').classList.remove('confirm');
  $('b-end-n').textContent = '指令 ' + S.orders + '/' + D.ORDERS + (TOUCH ? '' : ' · Enter');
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

// 行动直接结束了对局（扣押叶利钦、飞往福罗斯）：先让玩家看一眼结果，再进结局页。这段时间里不再接受别的操作
let endTimer = null;
function doAct(l, a) {
  if (endTimer || C.over(S)) return;
  const r = C.doAct(S, l, a);
  r.ok ? Snd.good() : Snd.bad();
  toast(l.n + ' · ' + a.n, r.text, r.ch, r.ok);
  endConfirm = false;
  save();
  if (C.over(S)) { endTimer = setTimeout(() => { endTimer = null; showEnding(); }, 1800); renderMap(); return; }
  renderMap();
}

/* ---------- 结束回合 ---------- */
let endConfirm = false;
function endTurnClick() {
  if (!S || screen !== 's-map' || endTimer || C.over(S)) return;
  if (S.orders > 0 && !endConfirm) {
    endConfirm = true; $('b-end').classList.add('confirm');
    $('b-end-n').textContent = '还有 ' + S.orders + ' 条指令 · 再按一次';
    lockInput(350); // 双击的第二下不算“再按一次”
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
    return '<div>' + C.statName(S, k) + ' <span class="' + (good ? 'g' : 'b') + '">' + (d > 0 ? '+' : '-') + (k === 'crowd' ? C.fmtN(Math.abs(d)) : Math.abs(d)) + '</span></div>';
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
function modal(html) { $('mbox').innerHTML = html; $('modal').classList.remove('hidden'); lockInput(); return $('mbox'); }
function closeModal() { $('modal').classList.add('hidden'); $('mbox').innerHTML = ''; }
const modalOpen = () => !$('modal').classList.contains('hidden');
$('modal').onclick = e => { if (e.target.id === 'modal' && !$('rep-next')) closeModal(); };

function openDecrees() {
  if (endTimer) return;
  const gk = C.isGK(S);
  const b = modal('<h2>' + (gk ? '委员会决定' : '总统令') + '</h2><div class="msub">' + (gk ? '国家紧急状态委员会的决定与命令' : '俄罗斯联邦总统令与文告') + ' · 每份消耗 1 条指令 · 本回合剩余 ' + S.orders + ' 条' + (TOUCH ? '' : ' · 数字键签署') + '</div><div class="mbody" id="dec-body"></div><div class="mfoot"><div class="btn" data-def="1" id="dec-close">关闭</div></div>');
  const body = $('dec-body');
  C.decrees(S).forEach((d, i) => {
    const st = C.decStatus(S, d);
    const row = h('div', 'dec' + (st.done ? ' signed' : ''),
      '<div class="seal">' + (st.done ? '已签署' : gk ? 'ГКЧП' : 'УКАЗ') + '</div><div class="bx"><div class="n1"><span class="kn">' + (i + 1) + '</span>' + esc(d.n) + '<small>' + esc(d.t) + '</small></div>' +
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
    '<p>你可以选择两个阵营之一。白宫一方：每回合（三小时；深夜和最后一天是六小时）有 3 条指令，在地图上选择地点采取行动或签署总统令，坚持到委员会的决心瓦解，别让人群散去、别失去合法性，并且挺过8月21日凌晨三点。</p>' +
    '<p>委员会一方：同一张地图、同样的三天，目标相反——压住电视和人群、稳住将军们的决心，决定何时下令“雷霆”。这是一条假如历史改写的路线。</p>' +
    '<p>操作：鼠标点击；数字键选择选项/行动；回车结束回合；Tab 切换地点；D 总统令（弹窗里按数字键签署）；C 历史纪年；H 提示（第一次失败后解锁）；Esc 菜单。触屏上长按一个行动可以看它的说明。手机上自动换成大字版面，标题画面右上角的“大字”可以开关。</p>' +
    '<p>本作是一部原创的历史题材同人作品：玩法类型与画面风格参考了同类回合制像素策略游戏，游戏本体的代码、像素画和文字均为原创；标题曲是柴可夫斯基《天鹅湖》组曲第1首 Scène 的芯片音乐编配，音符依据尤尔根松1900年首版总谱（已属公有领域）；序章影片用到的历史录像、照片和录音，来源见 intro/CREDITS.md。事件以史实为基础，但游戏中的数值与分支是虚构的。</p>' +
    '<p>史实注释的主要依据：J. B. Dunlop《The Rise of Russia and the Fall of the Soviet Empire》（1993）；S. Plokhy《The Last Empire》（2014）；В. 斯捷潘科夫、Е. 利索夫《克里姆林宫阴谋》（1992，经国际文传电讯社重刊的节选）；紧急委员会案起诉书节选；叶利钦总统令与紧急委员会文件原文（克里姆林宫网站、戈尔巴乔夫基金会、叶利钦中心）；1991年8月俄新社、Postfactum、国际文传电讯社的电讯和《俄罗斯报》《消息报》《生意人报》的报道。各来源说法不一时，注释中会注明。延伸阅读（核查时没能直接查阅）：Р. 皮霍亚《苏联：权力史，1945—1991》；V. Zubok《Collapse》（2021）。</p>' +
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
  if (endTimer) return;
  modal('<h2>菜单</h2><div class="mbody mmenu">' +
    '<div id="mm-back" data-def="1">继续游戏</div><div id="mm-log">记录</div><div id="mm-chrono">历史纪年</div><div id="mm-music">音乐：' + onOff(Snd.musicOn) + '</div><div id="mm-sfx">音效：' + onOff(Snd.sfxOn) + '</div>' +
    '<div id="mm-restart">重新开始</div><div id="mm-title">保存并回到标题</div></div>');
  $('mm-back').onclick = () => closeModal();
  $('mm-log').onclick = () => openLog();
  $('mm-chrono').onclick = () => openChrono();
  $('mm-music').onclick = toggleMusic;
  $('mm-sfx').onclick = toggleSfx;
  $('mm-restart').onclick = () => {
    modal('<h2>重新开始？</h2><div class="msub">这一局的进度会丢失，从8月19日清晨重新开始。</div>' +
      '<div class="mfoot"><div class="btn" data-def="1" id="rs-no">取消</div><div class="btn primary" id="rs-yes">重新开始</div></div>');
    $('rs-no').onclick = () => { closeModal(); Snd.click(); };
    $('rs-yes').onclick = () => { closeModal(); newGame(S && S.side, S && S.diff); };
  };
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
  if (!S || !C.over(S)) return; // 结局的定时器到点时，玩家可能已经开了新的一局
  clearTimeout(endTimer); endTimer = null;
  const id = C.endingId(S), E = C.ending(S), gk = C.isGK(S), ep = !!(S.ep && S.ep.end);
  unlockChrono('end_' + (gk ? 'gk_' : '') + id);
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
  const fresh = !ep && !S.counted; // 这一局第一次到结局页（回到标题再“继续”回来的不重复计数）
  if (!ep) S.counted = 1;
  // 后面还有尾声的结局留着存档：刷新页面或回到标题以后，“继续”还能回到这里
  if (more) save(); else clearSave();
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
    [C.statName(S, 'leg'), S.leg], [gk ? '白宫前群众峰值' : '群众峰值', num(S.peak)], [C.statName(S, 'tanks'), S.tanks], ['委员会决心', S.res],
    ['遇难', S.f.assaultBlood || S.lastTh === 'th_fallen' ? (dead ? dead + ' 人以上' : '多人') : dead + ' 人'],
  ];
  $('end-stats').innerHTML = st.map(([a, b]) => '<div>' + a + '<b>' + b + '</b></div>').join('');
  $('end-tags').innerHTML = C.tags(S).map(([a, b]) => '<div title="' + esc(b) + '">' + esc(a) + '</div>').join('');
  if (fresh) try { // 尾声、重新回到结局页都不重复计一局
    const o = JSON.parse(localStorage.getItem('819_stats') || '{}');
    const rec = { games: (+o.games || 0) + 1, wins: (+o.wins || 0) + (E.good ? 1 : 0) };
    localStorage.setItem('819_stats', JSON.stringify(rec));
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
  // 按住不放的连发只对方向键有用；回车、数字键连发会一路跳过确认和报告
  if (e.repeat && !/^(Arrow|Page)/.test(k)) return;
  if (modalOpen()) {
    if ($('sd-wh') && (k === '1' || k === '2')) { const b = $(k === '1' ? 'sd-wh' : 'sd-gk'); if (b && b.onclick) b.onclick(); return; }
    // 长弹窗（纪年、总统令、记录）用方向键和翻页键滚动
    const body = $('mbox').querySelector('.mbody');
    const step = { ArrowDown: 60, ArrowUp: -60, PageDown: 320, PageUp: -320, Home: -1e6, End: 1e6 }[k];
    if (body && step) { e.preventDefault(); body.scrollTop += step; return; }
    // 总统令：数字键签署第几份
    if ($('dec-body') && /^[1-9]$/.test(k)) { const row = $('dec-body').children[+k - 1], bt = row && row.querySelector('.btn'); if (bt) bt.click(); return; }
    if (k === 'Escape') { const b = $('mbox').querySelector('[data-esc], [data-def]'); b ? b.click() : closeModal(); }
    else if (k === 'Enter' || k === ' ') { const b = $('mbox').querySelector('[data-def]'); if (b) b.click(); else if (!$('mbox').querySelector('[data-esc]')) closeModal(); }
    return;
  }
  if (screen === 's-film') {
    if (filmGate()) {
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') { filmSel = 1 - filmSel; markFilmSel(); Snd.hover(); }
      else if (k === 'Enter' || k === ' ') { if (filmSel === 0) $('film-play').click(); else $('film-skip0').click(); }
      else if (k === 'Escape') endFilm();
    } else if (k === 'Escape' || k === 'Enter') endFilm();
    else if (k === ' ') { e.preventDefault(); filmToggle(); }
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
    if (endTimer) return;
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
