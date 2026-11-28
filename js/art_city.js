/* 1991 · 八一九 —— 城市场景
   street（库图佐夫大街，坦克/步战车纵队；leaving=撤离）
   kremlin（克里姆林宫红墙、斯帕斯塔、元老院穹顶与苏联国旗）
   lubyanka（卢比扬卡广场、克格勃大楼、捷尔任斯基像；crane=吊车拆除雕像）
   leningrad（冬宫广场、亚历山大柱、人群与三色旗；empty=空旷广场与军车）
   tunnel（花园环路地下通道，雨夜，横在路上的无轨电车与起火的步战车） */
(function () {
'use strict';
if (!window.Art) return;
const Hh = Art.H;
const { rng, mix, shade, R, P, grad, SKY, GROUND, line, fillEllipse, poly } = Hh;

/* ---------------- 本地工具 ---------------- */
const TINT = { day: [1, null, 0], dawn: [0.8, '#6a4a5a', 0.22], dusk: [0.6, '#4a2a2a', 0.3], night: [0.3, '#0a0e1c', 0.34] };
/* 按时段给固有色加光照；boost 0..1 = 被灯光照亮的程度 */
function tint(col, tod, boost) {
  const T = TINT[tod] || TINT.day, b = boost || 0, k = T[0] + (1 - T[0]) * b;
  let r = shade(col, k); if (T[1]) r = mix(r, T[1], T[2] * (1 - b)); return r;
}
const isDark = tod => tod === 'night' || tod === 'dusk';
const GLASS = { day: '#2b3038', dawn: '#2a2632', dusk: '#1c171b', night: '#08090e' };
const LITP = { day: 0.02, dawn: 0.14, dusk: 0.3, night: 0.2 };
const WARM = ['#f2c060', '#e0a850', '#f4d488', '#c88a40'];
const MEMO = new Map();
function memo(k, fn) { if (!MEMO.has(k)) { if (MEMO.size > 80) MEMO.clear(); MEMO.set(k, fn()); } return MEMO.get(k); }
const bay = Hh.bayer;

/* 稀疏抖动（只画命中的像素，透明处保留底色） */
function sdither(c, x0, y0, ww, hh, col, f) {
  x0 = Math.round(x0); y0 = Math.round(y0); c.fillStyle = col;
  for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) if (bay(x0 + x, y0 + y) < f) c.fillRect(x0 + x, y0 + y, 1, 1);
}
/* 云团：底平顶鼓，边缘抖动 */
function cloud(c, cx, cy, cw, ch, col, f, seed) {
  cx = Math.round(cx); cy = Math.round(cy); c.fillStyle = col; seed = seed || 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const dx = (x - cw / 2) / (cw / 2), bump = 1 + 0.35 * Math.sin(x * 0.21 + seed) + 0.2 * Math.sin(x * 0.57 + seed * 2.3);
    const dy = y < ch * 0.62 ? (ch * 0.62 - y) / (ch * 0.62 * Math.max(0.3, bump)) : (y - ch * 0.62) / (ch * 0.38);
    const v = f * (1 - dx * dx * dx * dx - dy * dy);
    if (v * 1.7 > bay(cx + x, cy + y)) c.fillRect(cx + x, cy + y, 1, 1);
  }
}
function skyAt(stops, f) { f = Math.max(0, Math.min(1, f)); const seg = f * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(seg)); return mix(stops[k], stops[k + 1], seg - k); }
function glow(c, cx, cy, rx, ry, col, a) {
  c.globalAlpha = a; fillEllipse(c, cx, cy, rx, ry, col);
  c.globalAlpha = a * 1.2; fillEllipse(c, cx, cy, rx * 0.6, ry * 0.6, col);
  c.globalAlpha = Math.min(1, a * 1.6); fillEllipse(c, cx, cy, rx * 0.3, ry * 0.3, col);
  c.globalAlpha = 1;
}
/* 天空：渐变 + 夜星 / 阴天云层 */
function skyBand(c, w, hh, tod, seed, stops) {
  const st = stops || SKY[tod] || SKY.day;
  grad(c, 0, 0, w, hh, st);
  const r = rng(seed || 7);
  if (tod === 'night') {
    for (let i = 0; i < w * hh / 170; i++) P(c, r() * w, r() * hh * 0.7, r() < 0.15 ? '#8a90aa' : r() < 0.5 ? '#343850' : '#22263a');
    for (let i = 0; i < 3; i++) { const cy = r() * hh * 0.6; cloud(c, r() * w - 40, cy, 70 + r() * 90, 5 + r() * 5, shade(skyAt(st, cy / hh), 0.7), 0.6, r() * 9); }
  } else {
    const warm = tod === 'day' ? '#a0a6ae' : tod === 'dawn' ? '#e09a70' : '#c0603a';
    const n = Math.round(w / 40);
    for (let i = 0; i < n; i++) {
      const cy = r() * hh * 0.75, cw = 50 + r() * 110, cx = r() * (w + 60) - 60, ch = 5 + Math.floor(r() * 8), sc = skyAt(st, (cy + ch / 2) / hh);
      cloud(c, cx, cy + 2, cw, ch, shade(sc, 0.82), 0.7, i * 1.7);
      cloud(c, cx + 4, cy, cw - 10, ch - 2, mix(sc, warm, 0.28), 0.6, i * 1.7);
    }
  }
}
function win(c, x, y, ww, wh, tod, r, litP) {
  if (r() < litP) { const col = WARM[Math.floor(r() * WARM.length)]; R(c, x, y, ww, wh, col); if (wh > 2) R(c, x, y + wh - 1, ww, 1, shade(col, 0.8)); return 1; }
  const g = GLASS[tod]; R(c, x, y, ww, wh, g);
  if (tod === 'day' || tod === 'dawn') R(c, x, y, ww, 1, shade(g, 1.45));
  return 0;
}
function star5(c, x, y, col, hi) { // 7×7 五角星，(x,y)=左上
  const m = ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '##...##'];
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (m[j][i] === '#') P(c, x + i, y + j, (hi && (j === 2 || i === 3) && j < 5) ? hi : col);
}

/* 前景人物（背影）：x 中心，y 脚底 */
function fig(c, f) {
  const x = Math.round(f.x), y = Math.round(f.y), h = f.h;
  const hd = h >= 12 ? 3 : 2, legH = Math.max(2, Math.round(h * 0.36));
  const top = y - h, bt = top + hd, bw = h >= 12 ? 5 : 3, bx = x - (bw >> 1);
  const cd = shade(f.coat, 0.75);
  if (f.shadow) R(c, bx - 1, y, bw + 2, 1, f.shadow);
  if (f.skirt) {
    R(c, bx, bt, bw, y - 2 - bt, f.coat);
    R(c, bx - 1, y - legH, bw + 2, legH - 1, f.coat);
    R(c, bx, y - 1, 1, 1, f.legs); R(c, bx + bw - 1, y - 1, 1, 1, f.legs);
  } else {
    R(c, bx, bt, bw, y - legH - bt + 1, f.coat);
    const lw = bw >= 5 ? 2 : 1;
    R(c, bx, y - legH + 1, lw, legH - 1, f.legs); R(c, bx + bw - lw, y - legH + 1, lw, legH - 1, f.legs);
  }
  const al = Math.round((h - hd) * 0.42);
  if (!f.noL) R(c, bx - 1, bt + 1, 1, al, cd);
  if (!f.noR) R(c, bx + bw, bt + 1, 1, al, cd);
  if (f.rim) R(c, bx + bw - 1, bt, 1, h - hd - 1, f.rim);
  R(c, x - 1, top, 3, hd, f.hair);
  if (f.scarf) { R(c, x - 2, top, 5, hd, f.scarf); P(c, x, top + hd, f.scarf); P(c, x - 1, top, shade(f.scarf, 1.3)); P(c, x + 1, top + 1, shade(f.scarf, 1.3)); }
  if (f.cap) { R(c, x - 2, top, 5, 1, f.cap); R(c, x - 1, top - 1, 3, 1, f.cap); }
  if (f.bag) { // 网兜（avoska）
    const gx = f.noR ? bx - 4 : bx + bw + 1, gy = bt + al - 1;
    P(c, gx + 1, gy, '#777068'); R(c, gx, gy + 1, 3, 3, '#5a5650');
    P(c, gx + 1, gy + 2, '#b07838'); P(c, gx, gy + 3, '#a86a30'); P(c, gx + 2, gy + 1, '#8a8a60');
  }
  return { arm: [bx + bw, bt + 1], armL: [bx - 1, bt + 1] };
}
const COATS = ['#4a4038', '#3a4250', '#5a4a3a', '#2e3440', '#6a5040', '#40463a', '#4a3434', '#3c3c40', '#5a5448'];
const HAIR = ['#2a2018', '#3a2a1e', '#1c1a18', '#5a4a3a', '#6a6460'];
const SCARF = ['#8a3a34', '#4a5a8a', '#7a6a3a', '#5a3a5a', '#8a5a3a'];
function people(r, tod, kind, boost) {
  const b = boost == null ? 0.2 : boost, pick = a => a[Math.floor(r() * a.length)];
  const f = { coat: tint(pick(COATS), tod, b), hair: tint(pick(HAIR), tod, b), legs: tint(r() < 0.5 ? '#2a2a2e' : '#3a3632', tod, b), shadow: 'rgba(0,0,0,0.3)' };
  if (kind === 'bab') { f.skirt = 1; f.scarf = tint(pick(SCARF), tod, b); f.coat = tint(r() < 0.5 ? '#5a4636' : '#4a4a58', tod, b); f.legs = tint('#7a6a5a', tod, b); f.bag = r() < 0.8; }
  else if (kind === 'woman') { f.skirt = 1; f.legs = tint('#8a7a6a', tod, b); if (r() < 0.4) f.scarf = tint(pick(SCARF), tod, b); }
  else if (r() < 0.3) f.cap = tint(r() < 0.5 ? '#2a2a2a' : '#4a4a40', tod, b);
  return f;
}

/* BMP 步兵战车侧视：x 中心，yB 履带底，dir 1=朝右 */
function bmp(c, x, yB, dir, s, col) {
  const L = Math.round(26 * s), TH = Math.max(2, Math.round(3 * s)), HH = Math.max(3, Math.round(5 * s));
  const x0 = Math.round(x - L / 2), X = lx => Math.round(dir > 0 ? x0 + lx : x0 + L - lx);
  const dk = shade(col, 0.58), lt = shade(col, 1.28);
  R(c, x0 + 1, yB - TH, L - 2, TH, '#18190f');
  for (let i = 0; i < 6; i++) R(c, x0 + 2 + Math.round(i * (L - 6) / 5), yB - TH + 1, Math.max(1, Math.round(2 * s)), Math.max(1, TH - 2), '#3e4234');
  const top = yB - TH - HH, bot = yB - TH, fl = L * 0.6;
  poly(c, [[X(0), bot], [X(0), top], [X(fl), top], [X(L), bot - Math.round(HH * 0.4)], [X(L), bot]], col);
  line(c, X(0), top, X(fl), top, lt); line(c, X(fl), top, X(L), bot - Math.round(HH * 0.4), lt);
  line(c, X(0), bot - 1, X(L), bot - 1, dk);
  for (let i = 0; i < 4; i++) P(c, X(L * 0.15 + i * L * 0.11), top + Math.round(HH * 0.45), dk); // 射击孔
  R(c, Math.min(X(1), X(2)), top + 1, 1, HH - 2, dk); // 尾门缝
  const tw = Math.round(6 * s), tt = Math.max(2, Math.round(2.5 * s)), tx = Math.round(dir > 0 ? x0 + L * 0.38 : x0 + L - L * 0.38 - tw);
  R(c, tx, top - tt, tw, tt, col); R(c, tx + 1, top - tt - 1, tw - 2, 1, lt);
  const gl = Math.round(12 * s);
  R(c, dir > 0 ? tx + tw : tx - gl, top - tt, gl, 1, dk);
  return { x0, L, top: top - tt - 1, tx: tx + tw / 2, TH, HH, rear: X(0), front: X(L) };
}
Hh.bmp = bmp; // 白宫场景里画空降兵的战车也用它
/* 军用卡车（ZIL-131 风格）侧视 */
function truck(c, x, yB, dir, tod, s) {
  s = s || 1;
  const O = tint('#4a5236', tod, 0.12), Od = shade(O, 0.7), Ol = shade(O, 1.2), Cv = tint('#5c5e46', tod, 0.12), Cvd = shade(Cv, 0.78);
  const L = Math.round(34 * s), x0 = Math.round(x - L / 2);
  const X = (lx, ww) => Math.round(dir > 0 ? x0 + lx * s : x0 + L - lx * s - (ww || 0) * s);
  const S = v => Math.round(v * s);
  R(c, x0 - 1, yB, L + 2, 1, 'rgba(0,0,0,0.35)');
  R(c, X(0, 21), yB - S(15), S(21), S(9), Cv); R(c, X(1, 19), yB - S(16), S(19), 1, Cv); R(c, X(1, 19), yB - S(16), S(19), 1, shade(Cv, 1.15));
  for (let i = 3; i < 21; i += 5) R(c, X(i, 1), yB - S(15), 1, S(9), Cvd);
  R(c, X(0, 21), yB - S(7), S(21), S(2), Od);
  R(c, X(22, 8), yB - S(14), S(8), S(8), O); R(c, X(22, 8), yB - S(14), S(8), 1, Ol);
  R(c, X(26, 3), yB - S(13), S(3), S(3), GLASS[tod]);
  R(c, X(30, 5), yB - S(10), S(5), S(4), O); R(c, X(30, 5), yB - S(10), S(5), 1, Ol);
  R(c, X(0, 35), yB - S(6), S(35), S(2), '#1a1a16');
  [5, 12, 29].forEach(lx => { const wx = X(lx); fillEllipse(c, wx, yB - S(3), S(3), S(3), '#121210'); P(c, wx, yB - S(3), '#5a5a50'); });
}

/* ================================================================
   1. STREET —— 库图佐夫大街上的装甲纵队
   ================================================================ */
function stalinBlock(c, x0, bw, top, base, tod, r, col) {
  const W = tint(col, tod), Wl = shade(W, 1.14), Wd = shade(W, 0.8), Wdd = shade(W, 0.62);
  const G = tint('#5c5650', tod), Gd = shade(G, 0.72), gf = 14;
  R(c, x0 + 2, top - 3, bw - 4, 3, W); R(c, x0 + 2, top - 3, bw - 4, 1, Wl);
  for (let x = x0 + 4; x < x0 + bw - 4; x += 3) P(c, x, top - 2, Wd);
  R(c, x0, top, bw, base - top, W);
  R(c, x0 + bw - 2, top, 2, base - top, Wd); R(c, x0, top, 1, base - top, Wl);
  R(c, x0 - 1, top, bw + 2, 2, Wl); R(c, x0 - 1, top + 2, bw + 2, 1, Wdd);
  for (let x = x0; x < x0 + bw; x += 2) P(c, x, top + 3, Wd);
  const sx = 5, nx = Math.floor((bw - 6) / sx), xs = x0 + Math.floor((bw - nx * sx) / 2) + 1;
  const y0 = top + 6, sy = 7, ny = Math.floor((base - gf - 3 - y0) / sy);
  for (let i = 0; i <= nx; i += 4) R(c, xs + i * sx - 2, y0 - 1, 1, ny * sy, Wl);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = xs + i * sx, y = y0 + j * sy;
    win(c, x, y, 2, 4, tod, r, LITP[tod] * (j === 0 ? 0.5 : 1));
    R(c, x, y + 4, 2, 1, Wl);
    if (j === 1 || j === ny - 1) R(c, x - 1, y - 1, 4, 1, Wd);
  }
  R(c, x0, base - gf - 2, bw, 2, Wl); R(c, x0, base - gf, bw, 1, Wdd);
  R(c, x0, base - gf + 1, bw, gf - 1, G);
  for (let y = base - gf + 3; y < base; y += 3) R(c, x0, y, bw, 1, Gd);
  for (let x = x0 + 4; x < x0 + bw - 6; x += 9) {
    const lit = isDark(tod) && r() < 0.35;
    R(c, x, base - gf + 3, 5, gf - 3, lit ? '#b88a48' : GLASS[tod]);
    P(c, x, base - gf + 3, G); P(c, x + 4, base - gf + 3, G);
    if (lit) R(c, x, base - 2, 5, 2, '#8a6a3a');
  }
}
function stalinTower(c, cx, top, tod, r, col) {
  const W = tint(col, tod), Wl = shade(W, 1.14), Wd = shade(W, 0.78);
  R(c, cx - 10, top - 15, 20, 15, W); R(c, cx - 11, top - 16, 22, 2, Wl); R(c, cx + 8, top - 15, 2, 15, Wd);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) win(c, cx - 7 + i * 5, top - 12 + j * 6, 2, 4, tod, r, LITP[tod]);
  R(c, cx - 6, top - 25, 12, 9, W); R(c, cx - 7, top - 26, 14, 1, Wl); R(c, cx + 4, top - 25, 2, 9, Wd);
  for (let i = 0; i < 3; i++) R(c, cx - 4 + i * 3, top - 23, 1, 5, GLASS[tod]);
  R(c, cx - 3, top - 30, 6, 4, W); R(c, cx + 2, top - 30, 1, 4, Wd);
  const sp = tint('#b09040', tod, 0.2);
  R(c, cx - 1, top - 36, 2, 6, sp); R(c, cx, top - 44, 1, 8, sp);
  P(c, cx, top - 46, '#c83828'); R(c, cx - 1, top - 45, 3, 1, '#c83828'); P(c, cx, top - 44, '#a02820');
}
function farTower(c, cx, base, tod) {
  const hz = isDark(tod) ? '#0d0f18' : mix((SKY[tod] || SKY.day)[2], '#202028', 0.32), hd = shade(hz, 0.85);
  R(c, cx - 34, base - 72, 68, 72, hz);
  R(c, cx - 22, base - 84, 44, 12, hz);
  R(c, cx - 13, base - 96, 26, 12, hz);
  R(c, cx - 9, base - 104, 18, 8, hz);
  R(c, cx - 5, base - 110, 10, 6, hz);
  R(c, cx - 1, base - 120, 2, 10, hd); R(c, cx, base - 128, 1, 8, hd);
  for (let i = 0; i < 4; i++) R(c, cx - 11 + i * 7, base - 94, 1, 30, hd);
  if (isDark(tod)) { const r = rng(4); for (let i = 0; i < 18; i++) P(c, cx - 12 + r() * 24, base - 95 + r() * 30, r() < 0.6 ? '#5a4a30' : '#8a6a3a'); }
}
function lampPost(c, x, yF, hgt, tod, dir) {
  const pc = tint('#3a3c3e', tod, 0.25);
  R(c, x, yF - hgt, 1, hgt, pc); R(c, x - 1, yF - 3, 3, 3, pc);
  R(c, dir > 0 ? x : x - 5, yF - hgt, 6, 1, pc);
  const lx = x + dir * 5;
  const lit = tod !== 'day';
  R(c, lx - 1, yF - hgt + 1, 3, 1, lit ? '#f4dca0' : '#7a7a74');
  if (lit) glow(c, lx, yF - hgt + 3, 7, 5, '#f0c070', tod === 'dawn' ? 0.08 : 0.12);
}
function tree(c, x, yF, s, tod, r) {
  const g = tint('#3a4a2c', tod, 0.1), gd = shade(g, 0.7), gl = shade(g, 1.25), tr = tint('#2a241e', tod, 0.1);
  R(c, x, yF - 6 * s, 1, 6 * s, tr);
  fillEllipse(c, x, yF - 10 * s, 5 * s, 5 * s, g);
  sdither(c, x - 5 * s, yF - 10 * s, 10 * s + 1, 5 * s + 1, gd, 0.5);
  sdither(c, x - 4 * s, yF - 15 * s, 6 * s, 4 * s, gl, 0.3);
}
function streetLayout(w, h) {
  const yF = Math.round(h * 0.64), yR = yF + 7, yN = Math.round(h * 0.875);
  return { yF, yR, yN, yV: yN - 9 };
}
function streetFigs(w, h, leaving, tod) {
  const L = streetLayout(w, h), r = rng(leaving ? 77 : 66), list = [];
  const babs = [Math.round(w * 0.2), Math.round(w * 0.72)];
  for (let x = 3 + r() * 4; x < w - 2; x += 5 + r() * 9) {
    if (!leaving && r() < 0.22) { x += 8; continue; }
    const kind = r() < 0.12 ? 'bab' : r() < 0.38 ? 'woman' : 'man';
    const f = people(r, tod, kind, 0.25);
    f.x = x; f.y = L.yN + 9 + Math.floor(r() * (h - L.yN - 10)); f.h = 12 + Math.floor(r() * 3) + Math.round((f.y - L.yN - 9) / 6);
    if (kind === 'bab') f.h -= 2;
    if (leaving && kind !== 'bab' && r() < 0.45) { f.wave = 1; f.noR = 1; f.ph = r() * 6; if (r() < 0.35) f.flag = r() < 0.85 ? 'tri' : 'rsfsr'; }
    list.push(f);
  }
  babs.forEach((bx, i) => { const f = people(r, tod, 'bab', 0.25); f.x = bx; f.y = h - 4 - i * 3; f.h = 13; f.bag = 1; if (leaving && i === 1) { f.wave = 1; f.noR = 1; f.ph = 1; } list.push(f); });
  list.sort((a, b) => a.y - b.y);
  return list;
}
Art.scene('street', {
  base(c, w, h, o) {
    const tod = o.tod || 'day', r = rng(819), L = streetLayout(w, h);
    skyBand(c, w, L.yF, tod, 11);
    // plain：外地的普通街道（斯维尔德洛夫斯克、矿区小城）——没有莫斯科的高楼，也没有装甲纵队
    if (!o.plain) farTower(c, Math.round(w * 0.8), L.yF, tod);
    const cols = ['#b49a6a', '#a89880', '#bca070', '#9c9488', '#b08c62', '#a49070'];
    let x = -6 - Math.floor(r() * 10), idx = 0;
    while (x < w + 6) {
      const bw = 62 + Math.floor(r() * 46), top = Math.round(h * 0.17) + Math.floor(r() * 18);
      // 背后更远的楼（缝隙里可见）
      R(c, x - 4, top + 6, bw + 8, L.yF - top - 6, tint('#4a4844', tod));
      stalinBlock(c, x, bw, top, L.yF, tod, r, cols[idx % cols.length]);
      if (!o.plain && (idx === 1 || (idx === 4 && w > 260))) stalinTower(c, x + Math.round(bw / 2), top - 3, tod, r, cols[idx % cols.length]);
      x += bw + (r() < 0.5 ? 0 : 3 + Math.floor(r() * 5)); idx++;
    }
    // 远侧人行道
    const sw = tint('#6a6660', tod), swd = shade(sw, 0.8);
    R(c, 0, L.yF, w, L.yR - L.yF, sw); R(c, 0, L.yF, w, 1, swd); R(c, 0, L.yR - 1, w, 1, shade(sw, 1.2));
    for (let tx = 14; tx < w; tx += 46) tree(c, tx + Math.floor(r() * 8), L.yR - 2, 1, tod, r);
    Hh.crowd(c, 0, w, L.yR - 2, 0.1, 5, tod, { rows: 1 });
    for (let lx = 30; lx < w; lx += 70) lampPost(c, lx, L.yR - 1, 34, tod, 1);
    // 路面
    const g = GROUND[tod] || GROUND.day;
    grad(c, 0, L.yR, w, L.yN - L.yR, [shade(g, 0.85), g, shade(g, 1.12)]);
    const mk = tod === 'day' ? '#8a8a86' : tint('#9a9a94', tod, 0.15);
    for (let xx = 0; xx < w; xx += 14) { R(c, xx, L.yR + 9, 7, 1, mk); }
    R(c, 0, L.yN - 21, w, 1, shade(mk, 0.9)); R(c, 0, L.yN - 19, w, 1, shade(mk, 0.9));
    if (!o.plain) for (let i = 0; i < 4; i++) sdither(c, 0, L.yV - 3 + i * 3, w, 1, shade(g, 0.72), 0.5); // 履带印
    // 近侧路缘与人行道
    const cb = tint('#7a7670', tod, 0.1);
    R(c, 0, L.yN, w, 2, cb); R(c, 0, L.yN + 2, w, 1, shade(cb, 0.6));
    const ns = tint('#4e4c4a', tod, 0.1);
    grad(c, 0, L.yN + 3, w, h - L.yN - 3, [ns, shade(ns, 1.08)]);
    for (let xx = 6; xx < w; xx += 18) R(c, xx, L.yN + 3, 1, h - L.yN - 3, shade(ns, 0.85));
    // 近景人群
    streetFigs(w, h, !!o.leaving, tod).forEach(f => fig(c, f));
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'day', L = streetLayout(w, h), dir = o.leaving ? -1 : 1;
    // halt：车队停着不动（没油了）
    const margin = 64, span = w + margin * 2, n = Math.max(3, Math.round(span / 90)), gap = span / n, sp = o.halt ? 0 : 17;
    const lights = tod !== 'day' && !o.halt;
    for (let i = 0; i < (o.plain ? 0 : n); i++) {
      const p = ((t * sp + i * gap) % span + span) % span;
      const x = Math.round(dir > 0 ? p - margin : w + margin - p);
      const kind = i % 3 === 1 ? 'bmp' : 'tank', s = 1.6;
      const col = tint(kind === 'tank' ? '#4a5638' : '#525e3c', tod, 0.35);
      R(c, x - 22, L.yV, 44, 1, 'rgba(0,0,0,0.35)');
      let info;
      if (kind === 'tank') info = Hh.tank(c, x, L.yV, dir, s, col, o.leaving && i % 3 === 0 ? { flag: i === 0 ? 'tri' : null, t } : null);
      else info = bmp(c, x, L.yV, dir, s, col);
      const x0 = info.x0, Ln = info.L;
      // 履带滚动
      const ph = ((Math.floor(t * sp) * dir) % 3 + 3) % 3;
      c.fillStyle = '#2c2e24';
      for (let k = ph; k < Ln - 2; k += 3) c.fillRect(x0 + 1 + k, L.yV - 1, 1, 1);
      // 车长探出舱口
      if (i % 2 === 0) { R(c, Math.round(info.tx) - 1, info.top - 3, 3, 3, tint('#2a2a24', tod, 0.3)); P(c, Math.round(info.tx), info.top - 1, tint('#8a6a50', tod, 0.3)); }
      // 尾气
      const rear = dir > 0 ? x0 - 1 : x0 + Ln + 1;
      c.globalAlpha = o.halt ? 0 : tod === 'night' ? 0.15 : 0.3;
      for (let k = 0; k < 3; k++) { const d = ((t * 7 + k * 3) % 9); R(c, rear - dir * d, L.yV - 6 - d * 0.6, 2 + (d > 4 ? 1 : 0), 2, '#6a6a66'); }
      c.globalAlpha = 1;
      if (lights) { const fx = dir > 0 ? x0 + Ln - 1 : x0; R(c, fx, L.yV - 8, 1, 1, '#f4e0a0'); c.globalAlpha = 0.16; R(c, dir > 0 ? fx + 1 : fx - 12, L.yV - 8, 12, 3, '#f4e0a0'); c.globalAlpha = 1; }
    }
    if (o.leaving) {
      const figs = memo('streetF|' + w + 'x' + h + '|' + tod + '|1', () => streetFigs(w, h, true, tod));
      figs.forEach(f => {
        if (!f.wave) return;
        const hd = f.h >= 12 ? 3 : 2, bw = f.h >= 12 ? 5 : 3, bx = Math.round(f.x) - (bw >> 1), sx = bx + bw, sy = Math.round(f.y) - f.h + hd + 1;
        const ac = shade(f.coat, 0.85);
        if (f.flag) {
          R(c, sx, sy - 9, 1, 12, '#7a7a74'); R(c, sx, sy - 9, 1, 1, '#aaa');
          Hh.flag(c, sx + 1, sy - 9, f.flag, t + f.ph, 8, 6);
        } else {
          const up = Math.sin(t * 6 + f.ph) > 0;
          if (up) { R(c, sx, sy - 5, 1, 6, ac); P(c, sx, sy - 6, '#9c7c64'); }
          else { line(c, sx, sy, sx + 2, sy - 4, ac); P(c, sx + 3, sy - 5, '#9c7c64'); }
        }
      });
    }
  },
});

/* ================================================================
   2. KREMLIN —— 红墙、斯帕斯塔、元老院穹顶
   从红场面向宫墙（朝西南）看：左边是圣瓦西里大教堂和斯帕斯塔，
   列宁墓在元老院塔的轴线上，元老院大楼的穹顶就在塔的正后方。
   宫墙上只有五座塔有红星（红场这一侧是斯帕斯塔和尼古拉塔），元老院塔和其余小塔顶上是镀金的风向标。
   ================================================================ */
function kremLayout(w, h) {
  return { yW: Math.round(h * 0.6), yG: Math.round(h * 0.83), tx: Math.round(w * (w > 200 ? 0.35 : 0.3)), dx: Math.round(w * (w > 200 ? 0.64 : 0.7)) };
}
function merlons(c, x0, x1, yW, col, hi, sh) {
  for (let x = x0; x < x1; x += 8) {
    R(c, x, yW - 5, 5, 5, col); P(c, x, yW - 6, col); P(c, x + 4, yW - 6, col); P(c, x + 1, yW - 6, col); P(c, x + 3, yW - 6, col);
    P(c, x, yW - 6, hi); P(c, x + 4, yW - 6, hi);
    R(c, x + 2, yW - 3, 1, 2, sh);
    R(c, x + 4, yW - 5, 1, 5, shade(col, 0.82));
  }
}
function smallTower(c, cx, yW, yG, hgt, tod, night, wd) {
  wd = wd || 14;
  const B = tint('#9a3e2e', tod, night ? 0.42 : 0.05), Bd = shade(B, 0.72), Bl = shade(B, 1.15);
  const top = yW - hgt;
  R(c, cx - wd / 2, top, wd, yG - top, B); R(c, cx + wd / 2 - 2, top, 2, yG - top, Bd); R(c, cx - wd / 2, top, 1, yG - top, Bl);
  merlons(c, cx - wd / 2, cx + wd / 2 - 3, top, B, Bl, '#1a0c0a');
  const Gr = tint('#355a46', tod, night ? 0.35 : 0), ap = top - 18;
  for (let y = ap; y < top - 4; y++) { const hw = Math.round((wd / 2 - 2) * (y - ap) / (top - 4 - ap)); R(c, cx - hw, y, hw * 2 + 1, 1, Gr); P(c, cx - hw, y, shade(Gr, 1.3)); }
  R(c, cx - wd / 2 + 2, top - 4, wd - 4, 4, B);
  R(c, cx - 1, top - 3, 2, 3, '#100806');
  const Au = tint('#c8a040', tod, night ? 0.6 : 0.1); // 镀金的风向标（小塔上没有红星）
  P(c, cx, ap - 1, Au); P(c, cx, ap - 2, Au); P(c, cx + 1, ap - 2, Au);
}
function spasskaya(c, cx, yG, yW, tod) {
  const night = isDark(tod);
  const B = tint('#9a3e2e', tod, night ? 0.5 : 0.05), Bl = shade(B, 1.18), Bd = shade(B, 0.72);
  const Wt = tint('#d8d0c0', tod, night ? 0.5 : 0), Wtd = shade(Wt, 0.78);
  const Au = tint('#c8a040', tod, night ? 0.6 : 0.1);
  const Gr = tint('#355a46', tod, night ? 0.4 : 0), Grl = shade(Gr, 1.35);
  const DK = '#0c0605';
  const t1 = yW - 20, t2 = t1 - 20, t3 = t2 - 12, t4 = t3 - 6, ap = t4 - 28;
  // T1 底座 + 门洞
  R(c, cx - 15, t1, 30, yG - t1, B); R(c, cx - 15, t1, 2, yG - t1, Bl); R(c, cx + 12, t1, 3, yG - t1, Bd);
  for (let y = t1 + 4; y < yG; y += 4) for (let x = cx - 13 + ((y >> 2) & 1) * 3; x < cx + 12; x += 6) P(c, x, y, Bd);
  R(c, cx - 5, yG - 17, 10, 17, DK); R(c, cx - 4, yG - 18, 8, 1, DK); R(c, cx - 2, yG - 19, 4, 1, DK);
  R(c, cx - 6, yG - 17, 1, 17, Wtd); R(c, cx + 5, yG - 17, 1, 17, Wtd); R(c, cx - 5, yG - 19, 1, 2, Wtd); R(c, cx + 4, yG - 19, 1, 2, Wtd); R(c, cx - 3, yG - 20, 6, 1, Wtd);
  R(c, cx - 2, yG - 26, 4, 5, Au); R(c, cx - 1, yG - 25, 2, 3, tint('#3a2a20', tod, 0.3));
  R(c, cx - 11, t1 + 8, 2, 4, DK); R(c, cx + 9, t1 + 8, 2, 4, DK);
  R(c, cx - 16, t1, 32, 2, Wt); R(c, cx - 16, t1 + 2, 32, 1, Bd);
  // T1 顶部尖塔小楼
  [[cx - 15, 3], [cx + 12, 3], [cx - 8, 2], [cx + 6, 2]].forEach(([px, pw]) => { R(c, px, t1 - 7, pw, 7, Wt); R(c, px + pw - 1, t1 - 7, 1, 7, Wtd); P(c, px + (pw >> 1), t1 - 9, Au); R(c, px, t1 - 8, pw, 1, Au); });
  // T2 钟层
  R(c, cx - 11, t2, 22, 20, B); R(c, cx - 11, t2, 1, 20, Bl); R(c, cx + 9, t2, 2, 20, Bd);
  R(c, cx - 12, t2, 24, 2, Wt); R(c, cx - 11, t2 + 2, 22, 1, Bd);
  R(c, cx - 11, t2 + 3, 1, 17, Wt); R(c, cx + 10, t2 + 3, 1, 17, Wtd);
  const ccy = t2 + 11;
  fillEllipse(c, cx, ccy, 7, 7, Au); fillEllipse(c, cx, ccy, 6, 6, tint('#18202e', tod, night ? 0.3 : 0));
  [[0, -5], [5, 0], [0, 5], [-5, 0]].forEach(([a, b]) => P(c, cx + a, ccy + b, Au));
  [[3, -3], [3, 3], [-3, 3], [-3, -3]].forEach(([a, b]) => P(c, cx + a + (a > 0 ? 1 : -1), ccy + b + (b > 0 ? 1 : -1), shade(Au, 0.8)));
  line(c, cx, ccy, cx, ccy - 4, Au); line(c, cx, ccy, cx + 2, ccy + 2, Au);
  [[cx - 11, 2], [cx + 9, 2]].forEach(([px, pw]) => { R(c, px, t2 - 6, pw, 6, Wt); P(c, px + (pw >> 1) - 1, t2 - 8, Au); R(c, px, t2 - 7, pw, 1, Au); });
  // T3 钟楼拱
  R(c, cx - 8, t3, 16, 12, Wt); R(c, cx + 6, t3, 2, 12, Wtd);
  for (let k = 0; k < 3; k++) { const ax = cx - 6 + k * 5; R(c, ax, t3 + 3, 3, 8, DK); P(c, ax + 1, t3 + 2, DK); }
  R(c, cx - 9, t3, 18, 1, Au); R(c, cx - 8, t3 + 11, 16, 1, Wtd);
  // T4 八角层
  R(c, cx - 6, t4, 12, 6, B); R(c, cx + 4, t4, 2, 6, Bd); R(c, cx - 7, t4, 14, 1, Wt);
  P(c, cx - 3, t4 + 3, DK); P(c, cx + 2, t4 + 3, DK);
  // 帐篷尖顶
  for (let y = ap; y < t4; y++) {
    const hw = Math.round(6 * (y - ap) / (t4 - ap));
    R(c, cx - hw, y, hw * 2 + 1, 1, Gr); P(c, cx - hw, y, Grl);
    if (hw > 2) { P(c, cx - Math.round(hw / 2), y, shade(Gr, 1.15)); P(c, cx + Math.round(hw / 2), y, shade(Gr, 0.8)); }
    if ((y - ap) % 9 === 8) R(c, cx - hw, y, hw * 2 + 1, 1, Au);
  }
  R(c, cx, ap - 2, 1, 2, Au);
  return { sx: cx, sy: ap - 6 };
}
function mausoleum(c, cx, yG, tod, night) {
  const A = tint('#6a2e28', tod, night ? 0.35 : 0), Ad = shade(A, 0.7), Bk = tint('#24202a', tod, night ? 0.3 : 0);
  R(c, cx - 20, yG - 6, 40, 6, A); R(c, cx - 20, yG - 6, 40, 1, shade(A, 1.2)); R(c, cx - 20, yG - 3, 40, 1, Bk);
  R(c, cx - 15, yG - 10, 30, 4, Ad); R(c, cx - 15, yG - 10, 30, 1, A);
  R(c, cx - 11, yG - 13, 22, 3, A); R(c, cx - 8, yG - 15, 16, 2, Bk);
  R(c, cx - 6, yG - 18, 12, 3, A); for (let i = 0; i < 6; i++) P(c, cx - 5 + i * 2, yG - 17, Bk);
  R(c, cx - 7, yG - 19, 14, 1, Ad);
  R(c, cx - 2, yG - 6, 4, 6, '#060404'); R(c, cx - 4, yG - 9, 8, 1, shade(Bk, 0.6));
}
function fir(c, x, yB, hgt, col) {
  const cd = shade(col, 0.65), cl = shade(col, 1.3);
  for (let i = 0; i < hgt; i++) {
    const hw = Math.round(i * 0.32) + (i % 4 === 3 ? 1 : 0);
    R(c, x - hw, yB - hgt + i, hw * 2 + 1, 1, i % 4 === 0 ? cd : col);
    if (hw > 1) P(c, x - hw, yB - hgt + i, cl);
  }
  R(c, x, yB - 1, 1, 1, '#1a1410');
}
function onion(c, x, y, col, col2, au) {
  R(c, x - 2, y, 5, 7, shade(col2, 0.85)); R(c, x - 1, y + 2, 1, 3, '#100c0a'); R(c, x + 1, y + 2, 1, 3, '#100c0a');
  fillEllipse(c, x, y - 3, 3, 3, col);
  for (let j = -6; j <= 0; j += 2) R(c, x - 3, y + j - 1, 7, 1, col2);
  R(c, x - 1, y - 7, 3, 1, col); P(c, x, y - 8, col); P(c, x, y - 9, au); P(c, x, y - 10, au);
}
function stBasil(c, cx, yG, tod, night) {
  const B = tint('#8e3a2c', tod, night ? 0.45 : 0.05), Wt = tint('#d0c8b8', tod, night ? 0.45 : 0), au = tint('#c8a040', tod, 0.5);
  R(c, cx - 22, yG - 22, 44, 22, B); R(c, cx - 22, yG - 22, 44, 1, Wt);
  for (let x = cx - 20; x < cx + 20; x += 5) { R(c, x, yG - 12, 3, 8, '#120806'); P(c, x + 1, yG - 13, '#120806'); }
  R(c, cx - 22, yG - 15, 44, 1, Wt);
  // 中央帐篷
  R(c, cx - 4, yG - 36, 8, 14, B); R(c, cx - 4, yG - 36, 8, 1, Wt);
  for (let y = yG - 56; y < yG - 36; y++) { const hw = Math.round(4 * (y - (yG - 56)) / 20); R(c, cx - hw, y, hw * 2 + 1, 1, tint('#a89060', tod, night ? 0.4 : 0)); if ((y & 3) === 0) R(c, cx - hw, y, hw * 2 + 1, 1, tint('#5a6a40', tod, night ? 0.4 : 0)); }
  P(c, cx, yG - 59, au); P(c, cx, yG - 58, au); R(c, cx - 1, yG - 57, 3, 1, au);
  onion(c, cx - 14, yG - 32, tint('#3a7a50', tod, night ? 0.4 : 0), tint('#d8c050', tod, night ? 0.4 : 0), au);
  onion(c, cx + 13, yG - 30, tint('#b03a2a', tod, night ? 0.4 : 0), tint('#e0dccc', tod, night ? 0.4 : 0), au);
  onion(c, cx - 8, yG - 40, tint('#d0a040', tod, night ? 0.4 : 0), tint('#3a6a8a', tod, night ? 0.4 : 0), au);
  onion(c, cx + 8, yG - 42, tint('#3a6a8a', tod, night ? 0.4 : 0), tint('#c8c0a8', tod, night ? 0.4 : 0), au);
}
Art.scene('kremlin', {
  base(c, w, h, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = kremLayout(w, h);
    skyBand(c, w, L.yW, tod, 21);
    grad(c, 0, L.yW, w, L.yG - L.yW, [tint('#86362a', tod, night ? 0.2 : 0), tint('#9a4232', tod, night ? 0.5 : 0.05)]);
    const gr = tint('#4a4646', tod, night ? 0.12 : 0);
    grad(c, 0, L.yG, w, h - L.yG, [shade(gr, 0.85), gr, shade(gr, 1.1)]);
    // 元老院大楼（墙后）
    const Y = tint('#c8b070', tod, night ? 0.35 : 0), Yd = shade(Y, 0.78), Wc = tint('#e0dccc', tod, night ? 0.35 : 0);
    const sx0 = L.dx - 60, sx1 = L.dx + 56;
    R(c, sx0, L.yW - 12, sx1 - sx0, 12, Y); R(c, sx0, L.yW - 12, sx1 - sx0, 1, Wc); R(c, sx0, L.yW - 11, sx1 - sx0, 1, Yd);
    for (let x = sx0 + 3; x < sx1 - 2; x += 5) R(c, x, L.yW - 9, 2, 3, GLASS[tod]);
    // 穹顶与鼓座
    const D = tint('#3e6a52', tod, night ? 0.35 : 0), Dl = shade(D, 1.3), Dd = shade(D, 0.72);
    const dy = L.yW - 24;
    R(c, L.dx - 13, dy, 26, 12, Y); R(c, L.dx - 13, dy, 26, 1, Wc);
    for (let x = L.dx - 12; x < L.dx + 12; x += 3) { R(c, x, dy + 2, 1, 9, Wc); P(c, x + 1, dy + 5, GLASS[tod]); P(c, x + 1, dy + 6, GLASS[tod]); }
    R(c, L.dx - 14, dy + 11, 28, 1, Yd);
    for (let j = 0; j <= 10; j++) {
      const hw = Math.round(14 * Math.sqrt(1 - (j / 10.5) * (j / 10.5)));
      R(c, L.dx - hw, dy - j, hw * 2 + 1, 1, D);
      P(c, L.dx - hw + 2, dy - j, Dl); P(c, L.dx + hw - 1, dy - j, Dd); P(c, L.dx + hw, dy - j, Dd);
      if (j % 3 === 1) for (let k = -hw + 4; k < hw - 1; k += 5) P(c, L.dx + k, dy - j, Dd);
    }
    R(c, L.dx - 2, dy - 15, 5, 4, Wc); R(c, L.dx - 3, dy - 16, 7, 1, D); R(c, L.dx - 1, dy - 18, 3, 2, D);
    const pole = tint('#9a9a90', tod, 0.5);
    R(c, L.dx, dy - 38, 1, 20, pole); P(c, L.dx, dy - 39, tint('#c8a040', tod, 0.6));
    // 城墙垛口与墙身细节
    const B = tint('#8e3a2c', tod, night ? 0.32 : 0.02), Bl = shade(B, 1.2);
    merlons(c, -3, w + 8, L.yW, B, Bl, '#160a08');
    R(c, 0, L.yW, w, 1, shade(B, 0.7)); R(c, 0, L.yW + 3, w, 1, shade(B, 0.85));
    const r = rng(5);
    for (let i = 0; i < w * 3; i++) P(c, r() * w, L.yW + 4 + r() * (L.yG - L.yW - 5), r() < 0.5 ? shade(B, 0.85) : shade(B, 1.08));
    for (let x = 22; x < w; x += 56) R(c, x, L.yW + 1, 3, L.yG - L.yW - 1, shade(B, 1.08));
    R(c, 0, L.yG - 2, w, 2, shade(B, 0.7));
    // 远端小塔
    const mx = L.dx; // 列宁墓、元老院塔、穹顶在同一条轴线上
    smallTower(c, Math.round(w * 0.95), L.yW, L.yG, 14, tod, night, 12);
    smallTower(c, mx, L.yW, L.yG, 12, tod, night, 12); // 元老院塔
    if (w > 260) smallTower(c, Math.round(w * 0.2), L.yW, L.yG, 13, tod, night, 12);
    // 斯帕斯塔
    spasskaya(c, L.tx, L.yG, L.yW, tod);
    // 夜间泛光
    if (night) for (let x = 10; x < w; x += 34) glow(c, x, L.yG - 3, 18, 12, '#f0a070', 0.03);
    // 蓝杉、陵墓
    const fc = tint('#2c4038', tod, night ? 0.25 : 0);
    [mx - 30, mx - 25, mx + 25, mx + 30, Math.round(w * 0.84), Math.round(w * 0.88)].forEach((fx, i) => fir(c, fx, L.yG, 14 + (i % 2) * 3, fc));
    mausoleum(c, mx, L.yG, tod, night);
    if (w >= 280) stBasil(c, 18, L.yG + 2, tod, night); // 广场的南端，在斯帕斯塔左边
    // 红场石板
    const cs = shade(gr, 0.72);
    for (let y = L.yG + 3, k = 0; y < h; y += 3 + (k >> 1), k++) { R(c, 0, y, w, 1, cs); for (let x = (k * 5) % 9; x < w; x += 9 + k) P(c, x, y - 1, cs); }
    if (night) glow(c, L.tx, L.yG + 6, 40, 8, '#f0a070', 0.05);
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = kremLayout(w, h);
    const sx = L.tx, sy = L.yW - 94; // 与 spasskaya() 中的塔顶 ap = yW-86 对应
    const k = 0.5 + 0.5 * Math.sin(t * 1.7);
    c.globalAlpha = (night ? 0.06 : 0.03) + k * (night ? 0.06 : 0.02); fillEllipse(c, sx, sy + 3, 8 + k, 7 + k, '#ff3018');
    c.globalAlpha = (night ? 0.12 : 0.05) + k * 0.08; fillEllipse(c, sx, sy + 3, 5, 5, '#ff5028');
    c.globalAlpha = 1;
    star5(c, sx - 3, sy, mix('#c01c10', '#ff5030', k), mix('#ff6040', '#ffb080', k));
    const dy = L.yW - 24;
    Hh.flag(c, L.dx + 1, dy - 38, 'ussr', t, 16, 8); // 苏联国旗的比例是 1:2
  },
});

/* ================================================================
   3. LUBYANKA —— 克格勃大楼与“铁人费利克斯”
   ================================================================ */
function lubLayout(w, h) {
  return { yT: Math.round(h * 0.2), yB: Math.round(h * 0.63), cx: Math.round(w / 2), yP: Math.round(h * 0.86), pTop: Math.round(h * 0.64) };
}
function felix(c, cx, yF, tod) {
  const night = isDark(tod);
  const B = tint('#2e3230', tod, night ? 0.5 : 0.1), Bl = shade(B, 1.7), Bd = shade(B, 0.55);
  R(c, cx - 4, yF - 1, 9, 1, Bd);
  for (let i = 0; i < 19; i++) {
    const y = yF - 20 + i, hw = 3 + Math.floor(i * 2.2 / 18);
    R(c, cx - hw, y, hw * 2 + 1, 1, B); P(c, cx - hw, y, Bl); P(c, cx + hw, y, Bd);
  }
  R(c, cx + 1, yF - 15, 1, 14, Bd); R(c, cx - 2, yF - 19, 1, 9, Bd);
  R(c, cx - 3, yF - 20, 7, 1, Bl);
  R(c, cx - 1, yF - 24, 3, 4, B); P(c, cx - 1, yF - 24, Bl); P(c, cx - 1, yF - 23, Bl); P(c, cx, yF - 20, Bd);
}
function pedestal(c, cx, top, bot, tod, graffiti) {
  const night = isDark(tod);
  const S = tint('#6a6c70', tod, night ? 0.42 : 0), Sl = shade(S, 1.25), Sd = shade(S, 0.72), Sdd = shade(S, 0.52);
  R(c, cx - 14, bot - 3, 28, 3, Sd); R(c, cx - 14, bot - 3, 28, 1, S);
  R(c, cx - 11, bot - 6, 22, 3, S); R(c, cx - 11, bot - 6, 22, 1, Sl);
  for (let dx = -7; dx <= 7; dx++) R(c, cx + dx, top + 3, 1, bot - 9 - top, dx < -4 ? Sl : dx < 2 ? S : dx < 5 ? Sd : Sdd);
  R(c, cx - 8, bot - 10, 17, 3, S); R(c, cx - 8, bot - 10, 17, 1, Sl);
  R(c, cx - 9, top, 19, 3, S); R(c, cx - 9, top, 19, 1, Sl); R(c, cx - 9, top + 2, 19, 1, Sdd);
  if (graffiti) {
    const r = rng(17);
    for (let i = 0; i < 14; i++) { const gx = cx - 6 + Math.floor(r() * 12), gy = top + 6 + Math.floor(r() * (bot - top - 18)); R(c, gx, gy, 1 + Math.floor(r() * 3), 1, r() < 0.7 ? '#d8d8d0' : '#c03028'); }
  }
}
function crane(c, x, yB, tipX, tipY, tod) {
  const night = isDark(tod);
  const Y = tint('#c89428', tod, night ? 0.5 : 0), Yd = shade(Y, 0.65), Yl = shade(Y, 1.2), K = tint('#2a2c2e', tod, 0.25);
  const Lt = 44, x0 = x - 22;
  [5, 11, 31, 37].forEach(lx => { fillEllipse(c, x0 + lx, yB - 3, 3, 3, '#0e0e0c'); P(c, x0 + lx, yB - 3, '#5a5a50'); });
  R(c, x0, yB - 8, Lt, 3, K);
  R(c, x0 + Lt - 9, yB - 17, 9, 9, Y); R(c, x0 + Lt - 4, yB - 15, 3, 3, night ? '#d0a060' : GLASS[tod]); R(c, x0 + Lt - 9, yB - 17, 9, 1, Yl);
  R(c, x0 + 6, yB - 15, 20, 7, Y); R(c, x0 + 6, yB - 15, 20, 1, Yl); R(c, x0 + 6, yB - 9, 20, 1, Yd);
  for (let i = 0; i < 5; i++) P(c, x0 + 8 + i * 4, yB - 12, Yd);
  R(c, x0 - 3, yB - 7, 4, 1, Yd); R(c, x0 - 3, yB - 7, 1, 7, Yd); R(c, x0 + Lt - 1, yB - 7, 4, 1, Yd); R(c, x0 + Lt + 2, yB - 7, 1, 7, Yd);
  const px = x0 + 12, py = yB - 16;
  line(c, px, py, tipX, tipY, Yd, 3);
  line(c, px, py - 1, tipX, tipY - 1, Yl, 1);
  const mx = Math.round(px + (tipX - px) * 0.55), my = Math.round(py + (tipY - py) * 0.55);
  line(c, px, py + 1, mx, my + 1, shade(Y, 0.5), 1);
  R(c, mx - 1, my - 1, 3, 3, Yd);
  line(c, x0 + 20, yB - 15, mx, my + 2, K, 1); // 液压缸
  R(c, tipX - 1, tipY - 1, 3, 3, K);
  if (night) { R(c, x0 + Lt - 1, yB - 18, 1, 1, '#ff8030'); }
}
function lubFlags(w, h) {
  const L = lubLayout(w, h), r = rng(822), list = [];
  for (let x = 6 + r() * 10; x < w - 6; x += 14 + r() * 22) {
    const y = h - 22 + Math.floor(r() * 10), big = r() < 0.35;
    list.push({ x: Math.round(x), y: y - (big ? 16 : 12), len: big ? 16 : 12, fw: big ? 10 : 7, fh: big ? 6 : 4, kind: r() < 0.88 ? 'tri' : 'rsfsr', ph: r() * 6 });
  }
  return list;
}
Art.scene('lubyanka', {
  base(c, w, h, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = lubLayout(w, h), r = rng(1958);
    skyBand(c, w, L.yB, tod, 31);
    const W = tint('#b8924e', tod, night ? 0.12 : 0), Wl = shade(W, 1.14), Wd = shade(W, 0.78), Wdd = shade(W, 0.6);
    const G = tint('#4a4648', tod, night ? 0.12 : 0), Gd = shade(G, 0.7);
    const cx = L.cx, rx0 = cx - 30, rx1 = cx + 30;
    // 主体
    R(c, 0, L.yT, w, L.yB - L.yT, W);
    // 两端角楼略高
    const eW = Math.round(w * 0.13);
    R(c, 0, L.yT - 5, eW, 5, W); R(c, w - eW, L.yT - 5, eW, 5, W);
    R(c, 0, L.yT - 6, eW + 1, 2, Wl); R(c, w - eW - 1, L.yT - 6, eW + 1, 2, Wl);
    R(c, eW, L.yT - 5, 1, L.yB - L.yT + 5, Wd); R(c, w - eW - 1, L.yT - 5, 1, L.yB - L.yT + 5, Wl);
    // 中央凸出体与阁楼
    R(c, rx0, L.yT - 8, rx1 - rx0, L.yB - L.yT + 8, shade(W, 1.05));
    R(c, rx0 - 1, L.yT - 9, rx1 - rx0 + 2, 2, Wl); R(c, rx1 - 2, L.yT - 8, 2, L.yB - L.yT + 8, Wd);
    R(c, cx - 14, L.yT - 20, 28, 12, shade(W, 1.05)); R(c, cx - 15, L.yT - 21, 30, 2, Wl); R(c, cx + 12, L.yT - 20, 2, 12, Wd);
    R(c, cx - 5, L.yT - 25, 10, 5, shade(W, 1.05)); R(c, cx - 6, L.yT - 26, 12, 1, Wl);
    // 钟
    const cy = L.yT - 14;
    fillEllipse(c, cx, cy, 5, 5, Wdd); fillEllipse(c, cx, cy, 4, 4, night ? '#d8ccaa' : '#d8d4c8');
    if (night) glow(c, cx, cy, 8, 8, '#f0e0a0', 0.08);
    line(c, cx, cy, cx, cy - 3, '#1a1a1a'); line(c, cx, cy, cx + 2, cy, '#1a1a1a');
    P(c, cx, cy - 4, Wd); P(c, cx + 4, cy, Wd); P(c, cx, cy + 4, Wd); P(c, cx - 4, cy, Wd);
    // 主檐
    R(c, -1, L.yT, w + 2, 2, Wl); R(c, 0, L.yT + 2, w, 1, Wdd);
    for (let x = 0; x < w; x += 2) P(c, x, L.yT + 3, Wd);
    // 窗
    const gf = 18, y0 = L.yT + 6, sy = 7, ny = Math.floor((L.yB - gf - 2 - y0) / sy);
    for (let j = 0; j < ny; j++) for (let x = 3; x < w - 3; x += 5) {
      const y = y0 + j * sy;
      if (x >= rx0 - 2 && x <= rx0 + 1 || x >= rx1 - 3 && x <= rx1) continue;
      win(c, x, y, 2, 4, tod, r, night ? 0.06 : LITP[tod] * 0.5);
      R(c, x, y + 4, 2, 1, Wl);
      if (j === 0 || j === 3) R(c, x - 1, y - 1, 4, 1, Wd);
    }
    for (let x = rx0 + 4; x < rx1 - 3; x += 9) R(c, x, y0 + sy, 1, sy * (ny - 2), Wl);
    R(c, 0, L.yB - gf - 2, w, 2, Wl); R(c, 0, L.yB - gf, w, 1, Wdd);
    // 花岗岩底层
    R(c, 0, L.yB - gf + 1, w, gf - 1, G);
    for (let y = L.yB - gf + 4; y < L.yB; y += 3) R(c, 0, y, w, 1, Gd);
    for (let x = 5; x < w - 5; x += 10) {
      if (Math.abs(x - cx) < 6) continue;
      R(c, x, L.yB - gf + 4, 4, 9, night && r() < 0.07 ? '#8a6438' : GLASS[tod]); P(c, x, L.yB - gf + 4, G); P(c, x + 3, L.yB - gf + 4, G);
    }
    R(c, cx - 5, L.yB - 13, 10, 13, '#0a0808'); R(c, cx - 6, L.yB - 14, 12, 1, shade(G, 1.3)); // 正门
    // 铜像被吊走以后正门露出来：画出门扇和亮着的门楣，免得像是基座上还立着一块黑东西
    if (o.crane) { R(c, cx - 4, L.yB - 12, 8, 3, '#8a6438'); R(c, cx - 4, L.yB - 9, 8, 9, '#1c1612'); R(c, cx, L.yB - 9, 1, 9, '#0a0808'); }
    // 广场
    const gr = GROUND[tod] || GROUND.night;
    grad(c, 0, L.yB, w, h - L.yB, [shade(gr, 0.8), gr, shade(gr, 1.25)]);
    R(c, 0, L.yB, w, 4, tint('#5a5856', tod, 0.1)); R(c, 0, L.yB + 4, w, 1, tint('#7a7670', tod, 0.15));
    const rxL = Math.round(w * 0.34), lawn = tint('#2e3e2a', tod, night ? 0.12 : 0);
    fillEllipse(c, cx, L.yP - 2, rxL, 12, tint('#6a6660', tod, 0.12));
    fillEllipse(c, cx, L.yP - 2, rxL - 2, 11, lawn);
    for (let i = 0; i < rxL * 6; i++) { const a = r() * 6.283, d = Math.sqrt(r()); P(c, cx + Math.cos(a) * d * (rxL - 3), L.yP - 2 + Math.sin(a) * d * 10, shade(lawn, r() < 0.5 ? 0.75 : 1.2)); }
    fillEllipse(c, cx, L.yP - 2, Math.round(rxL * 0.45), 6, tint('#5a5856', tod, 0.15));
    // 环岛车道线与斑马线
    const lm = tint('#6a6a66', tod, 0.12);
    for (let i = 0; i < 120; i++) { if (i % 4 > 1) continue; const a = i / 120 * 6.283; P(c, cx + Math.cos(a) * (rxL + 16), L.yP - 2 + Math.sin(a) * 19, lm); }
    for (let x = Math.round(w * 0.06); x < Math.round(w * 0.06) + 34; x += 5) R(c, x, h - 9, 3, 7, lm);
    for (let x = Math.round(w * 0.94) - 34; x < Math.round(w * 0.94); x += 5) R(c, x, h - 9, 3, 7, lm);
    // 路灯
    const lampXs = [Math.round(w * 0.08), Math.round(w * 0.92)];
    if (w > 200) lampXs.push(Math.round(w * 0.28), Math.round(w * 0.72));
    lampXs.forEach((lx, i) => {
      const pc = tint('#4a4c50', tod, 0.4), yF = L.yB + 10 + (i % 2) * 2, on = tod !== 'day';
      R(c, lx, yF - 30, 1, 30, pc); R(c, lx - 1, yF - 3, 3, 3, pc); R(c, lx - 3, yF - 31, 7, 1, pc);
      R(c, lx - 3, yF - 30, 2, 2, on ? '#f4dca0' : '#888'); R(c, lx + 2, yF - 30, 2, 2, on ? '#f4dca0' : '#888');
      if (on) { glow(c, lx, yF - 28, 8, 5, '#f0c070', 0.07); glow(c, lx, yF, 9, 2, '#f0c070', 0.04); }
    });
    // 黑色伏尔加
    const vx = Math.round(w * 0.16), vy = L.yB + 9, vc = tint('#1a1c20', tod, 0.3);
    R(c, vx, vy - 4, 18, 3, vc); R(c, vx + 4, vy - 7, 9, 3, vc); R(c, vx + 5, vy - 6, 3, 2, '#0a0c10'); R(c, vx + 9, vy - 6, 3, 2, '#0a0c10');
    R(c, vx, vy - 4, 18, 1, shade(vc, 1.6)); fillEllipse(c, vx + 4, vy - 1, 1.5, 1.5, '#050505'); fillEllipse(c, vx + 14, vy - 1, 1.5, 1.5, '#050505');
    if (tod !== 'day') P(c, vx, vy - 3, '#c03020');
    // 底座 + 雕像
    pedestal(c, cx, L.pTop, L.yP, tod, !!o.crane);
    if (!o.crane) {
      if (night) glow(c, cx, L.pTop - 10, 12, 16, '#c8c0a0', 0.05);
      felix(c, cx, L.pTop, tod);
    } else {
      const tipX = cx + 2, tipY = L.pTop - 56;
      crane(c, Math.round(w * (w > 200 ? 0.78 : 0.8)), Math.round(h * 0.84), tipX, tipY, tod);
      // 广场上的人群（底座周围）
      Hh.crowd(c, cx - rxL + 4, cx + rxL - 4, L.yP - 6, 0.5, 9, tod, { rows: 2 });
      const fl = [Math.round(w * 0.05), Math.round(w * 0.95)];
      fl.forEach(fx => { R(c, fx - 2, h - 34, 5, 3, '#2a2a2a'); R(c, fx - 1, h - 33, 3, 1, '#f8f0d0'); R(c, fx, h - 31, 1, 12, '#3a3a3a'); });
      // 前景人群
      Hh.crowd(c, -4, w + 4, h - 2, 1.0, 12, tod, { rows: 4 });
      Hh.crowd(c, -4, w + 4, h - 10, 0.7, 13, tod, { rows: 2 });
    }
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'night', L = lubLayout(w, h);
    if (!o.crane) {
      // 某扇窗的灯忽明忽灭
      const k = Math.floor(t / 3.2) % 4;
      const x = 3 + 5 * ((7 + k * 11) % Math.floor((w - 6) / 5)), y = L.yT + 6 + 7 * (1 + (k % 3));
      if (k % 2 === 0) R(c, x, y, 2, 4, '#f2c060');
      return;
    }
    const cx = L.cx, tipX = cx + 2, tipY = L.pTop - 56;
    // 探照灯光束
    c.globalAlpha = 0.09;
    const fl = [[Math.round(w * 0.05), h - 33], [Math.round(w * 0.95), h - 33]];
    fl.forEach(([fx, fy], i) => {
      const sw = Math.sin(t * 0.6 + i * 2) * 6;
      poly(c, [[fx - 1, fy], [fx + 1, fy], [cx + 10 + sw, L.pTop - 40], [cx - 10 + sw, L.pTop - 40]], '#f4ecc8');
    });
    c.globalAlpha = 1;
    // 被吊起的雕像
    const lift = 12 + Math.sin(t * 0.45) * 2, sway = Math.round(Math.sin(t * 0.9) * 1.2);
    const yF = Math.round(L.pTop - lift), sx = cx + sway;
    line(c, tipX, tipY + 2, sx, yF - 21, '#a8a494');
    R(c, tipX - 1, tipY + 2, 3, 2, '#3a3a36');
    felix(c, sx, yF, tod);
    // 绳圈
    P(c, sx - 2, yF - 21, '#a8a494'); P(c, sx + 2, yF - 21, '#a8a494'); R(c, sx - 1, yF - 20, 3, 1, '#a8a494');
    // 人群里的旗
    memo('lubF|' + w + 'x' + h, () => lubFlags(w, h)).forEach(f => {
      R(c, f.x, f.y, 1, f.len, '#5a5a56');
      Hh.flag(c, f.x + 1, f.y, f.kind, t + f.ph, f.fw, f.fh);
    });
  },
});

/* ================================================================
   4. LENINGRAD —— 冬宫广场
   ================================================================ */
function lenLayout(w, h) {
  return { yTop: Math.round(h * 0.26), yBot: Math.round(h * 0.64), cx: Math.round(w / 2), yCol: Math.round(h * 0.15), yBase: Math.round(h * 0.84) };
}
function winterPalace(c, w, yTop, yBot, tod, r) {
  const night = isDark(tod);
  const G = tint('#6e9c88', tod, night ? 0.08 : 0), Gl = shade(G, 1.1), Gd = shade(G, 0.78);
  const Wh = tint('#e2e0d4', tod, night ? 0.12 : 0), Whd = shade(Wh, 0.74);
  const glass = GLASS[tod];
  const yC = yTop + 4, yU = yC + 3, yE = yBot - 20;
  const ris = [[-4, Math.round(w * 0.1)], [Math.round(w / 2) - 30, Math.round(w / 2) + 30], [w - Math.round(w * 0.1), w + 4]];
  const inRis = x => ris.some(([a, b]) => x >= a && x < b);
  // 屋顶
  R(c, 0, yTop - 3, w, 3, tint('#4a5250', tod, 0.05));
  R(c, 0, yTop, w, yBot - yTop, G);
  ris.forEach(([a, b]) => { R(c, a, yTop - 3, b - a, yBot - yTop + 3, Gl); R(c, b - 1, yTop - 3, 1, yBot - yTop + 3, Gd); R(c, a, yTop - 3, 1, yBot - yTop + 3, shade(Gl, 1.1)); });
  // 女儿墙 + 檐口
  R(c, 0, yTop, w, 1, Wh); ris.forEach(([a, b]) => R(c, a, yTop - 3, b - a, 1, Wh));
  R(c, 0, yC, w, 2, Wh); R(c, 0, yC + 2, w, 1, Whd);
  // 列柱与窗
  const bayW = 9;
  for (let bx = 1; bx < w; bx += bayW) {
    const ri = inRis(bx);
    R(c, bx, yU, 1, yE - yU, Wh); R(c, bx + 1, yU, 1, yE - yU, Whd);
    if (ri) { R(c, bx + 3, yU, 1, yE - yU, Wh); }
    const wx = bx + (ri ? 5 : 4);
    // 二层窗
    R(c, wx - 1, yU + 4, 5, 1, Wh); P(c, wx + 1, yU + 3, Wh);
    win(c, wx, yU + 5, 3, 7, tod, r, LITP[tod] * 0.7); R(c, wx - 1, yU + 12, 5, 1, Wh);
    // 三层窗
    win(c, wx, yU + 17, 3, 6, tod, r, LITP[tod] * 0.7); R(c, wx - 1, yU + 16, 5, 1, Whd); R(c, wx - 1, yU + 23, 5, 1, Wh);
    // 夹层小窗
    if (yE - yU > 30) R(c, wx, yU + 27, 3, 2, glass);
    // 柱头
    R(c, bx - 1, yU, 3, 1, Wh);
    // 底层拱窗
    R(c, bx, yE + 3, 1, yBot - yE - 5, Wh);
    win(c, wx, yE + 7, 3, 9, tod, r, LITP[tod] * 0.5); P(c, wx, yE + 7, G); P(c, wx + 2, yE + 7, G);
    R(c, wx - 1, yE + 6, 5, 1, Wh);
  }
  // 中央三拱门洞
  const cx = Math.round(w / 2);
  for (let k = -1; k <= 1; k++) { const ax = cx + k * 9 - 3; R(c, ax, yE + 5, 7, yBot - yE - 5, '#0e1210'); R(c, ax + 1, yE + 4, 5, 1, '#0e1210'); R(c, ax - 1, yE + 4, 1, yBot - yE - 4, Wh); }
  // 楼层分隔带
  R(c, 0, yE, w, 2, Wh); R(c, 0, yE + 2, w, 1, Whd);
  R(c, 0, yBot - 2, w, 2, shade(G, 0.6));
  // 屋顶雕像与花瓶
  const S = tint('#2e3432', tod, 0.08);
  for (let x = 3, i = 0; x < w - 2; x += bayW, i++) {
    const yy = inRis(x) ? yTop - 3 : yTop;
    if (i % 2 === 0) { R(c, x, yy - 5, 2, 5, S); P(c, x, yy - 6, S); P(c, x + 2, yy - 4, S); }
    else { R(c, x, yy - 2, 2, 2, S); R(c, x - 1, yy - 3, 4, 1, S); P(c, x, yy - 4, S); }
  }
  // 中央三角山花
  for (let j = 0; j < 6; j++) R(c, cx - 18 + j * 3, yTop - 4 - j, 36 - j * 6, 1, Wh);
}
function alexColumn(c, cx, yTop, yBase, tod) {
  const night = isDark(tod);
  const S = tint('#a06254', tod, night ? 0.2 : 0), Sl = shade(S, 1.22), Sd = shade(S, 0.7);
  const Br = tint('#3a3428', tod, night ? 0.25 : 0.05), Brl = shade(Br, 1.6);
  const Gr = tint('#9a6658', tod, night ? 0.2 : 0), Grl = shade(Gr, 1.2), Grd = shade(Gr, 0.7);
  const pTop = yBase - 20;
  yTop = Math.round(yTop + (pTop - yTop) * 0.2); // 柱身高 25.6 米、底径 3.66 米，约 7:1——原来画得又细又高
  for (let y = yTop; y < pTop - 2; y++) {
    const f = (y - yTop) / (pTop - yTop), wd = f < 0.35 ? 8 : f < 0.7 ? 9 : 10, x0 = cx - (wd >> 1);
    R(c, x0, y, wd, 1, S); P(c, x0, y, Sl); P(c, x0 + 1, y, Sl); P(c, x0 + 2, y, Sl); P(c, x0 + wd - 1, y, Sd); P(c, x0 + wd - 2, y, Sd); P(c, x0 + wd - 3, y, Sd);
  }
  R(c, cx - 6, pTop - 3, 13, 2, Br); R(c, cx - 7, pTop - 1, 15, 1, Br);
  R(c, cx - 6, yTop - 2, 13, 2, Br); R(c, cx - 5, yTop, 11, 1, Brl); R(c, cx - 7, yTop - 3, 15, 1, Br);
  R(c, cx - 2, yTop - 8, 5, 5, Br); R(c, cx - 1, yTop - 9, 3, 1, Br); P(c, cx - 2, yTop - 7, Brl);
  // 天使
  R(c, cx - 1, yTop - 15, 2, 6, Br); R(c, cx - 1, yTop - 17, 2, 2, Br);
  P(c, cx - 2, yTop - 14, Br); P(c, cx - 3, yTop - 15, Br); P(c, cx - 3, yTop - 16, Br); P(c, cx - 4, yTop - 17, Br);
  P(c, cx + 1, yTop - 13, Br); P(c, cx + 2, yTop - 14, Br);
  R(c, cx + 3, yTop - 22, 1, 12, Br); R(c, cx + 2, yTop - 20, 3, 1, Br);
  // 基座
  R(c, cx - 9, pTop, 18, 14, Gr); R(c, cx - 10, pTop, 20, 2, Grl); R(c, cx + 7, pTop + 2, 2, 12, Grd); R(c, cx - 9, pTop + 2, 1, 12, Grl);
  R(c, cx - 6, pTop + 4, 12, 7, Br); sdither(c, cx - 6, pTop + 4, 12, 7, Brl, 0.3); R(c, cx - 6, pTop + 4, 12, 1, Brl);
  R(c, cx - 11, pTop + 14, 22, 3, Grd); R(c, cx - 11, pTop + 14, 22, 1, Gr);
  R(c, cx - 13, pTop + 17, 26, 3, shade(Gr, 0.6)); R(c, cx - 13, pTop + 17, 26, 1, Grd);
}
function lenFigBand(c, w, y0, y1, hMin, hMax, step, seed, tod, skip) {
  const r = rng(seed), out = [];
  for (let y = y0; y <= y1; y += 3) for (let x = r() * step; x < w + 2; x += step * (0.6 + r() * 0.8)) {
    if (skip && skip(x, y)) continue;
    const f = people(r, tod, r() < 0.3 ? 'woman' : 'man', 0.15);
    f.x = x; f.y = y + Math.floor(r() * 2); f.h = Math.round(hMin + (hMax - hMin) * (y - y0) / Math.max(1, y1 - y0)) + Math.floor(r() * 2); f.shadow = null;
    out.push(f);
  }
  out.sort((a, b) => a.y - b.y).forEach(f => fig(c, f));
}
function lenFlags(w, h) {
  const L = lenLayout(w, h), r = rng(820), list = [];
  for (let i = 0; i < Math.round(w / 7); i++) {
    const x = Math.round(r() * w), yb = L.yBot + 8 + Math.floor(r() * (h - L.yBot - 8));
    const d = (yb - L.yBot) / (h - L.yBot);
    const len = Math.round(8 + d * 12), fw = Math.round(5 + d * 8), fh = Math.round(3 + d * 5), y = yb - Math.round(6 + d * 14) - len;
    if (x + fw >= L.cx - 14 && x <= L.cx + 14 && y < L.yBase - 2) continue; // 不挡住柱基
    list.push({ x, y, len, fw, fh, kind: r() < 0.86 ? 'tri' : 'rsfsr', ph: r() * 6, d });
  }
  return list.sort((a, b) => a.d - b.d);
}
Art.scene('leningrad', {
  base(c, w, h, o) {
    let tod = o.tod || 'day'; const night = isDark(tod), L = lenLayout(w, h), r = rng(1764);
    const overcast = o.empty && !night ? ['#30343a', '#454a50', '#5c6066', '#70747a'] : null;
    skyBand(c, w, L.yTop, tod, 51, overcast);
    winterPalace(c, w, L.yTop, L.yBot, tod, r);
    const gr = tint('#5a5a5a', tod, night ? 0.1 : 0);
    grad(c, 0, L.yBot, w, h - L.yBot, [shade(gr, 0.85), gr, shade(gr, 1.1)]);
    // 石板纹
    const gd = shade(gr, 0.8);
    for (let y = L.yBot + 3, k = 0; y < h; y += 2 + (k >> 1), k++) R(c, 0, y, w, 1, gd);
    for (let k = -12; k <= 12; k++) line(c, L.cx + k * 6, L.yBot, L.cx + k * 26, h, gd);
    if (!o.empty) {
      // 人群（柱后）
      Hh.crowd(c, -2, w + 2, L.yBot + 6, 0.9, 61, tod, { rows: 2 });
      Hh.crowd(c, -2, w + 2, L.yBot + 13, 1.1, 62, tod, { rows: 3 });
      lenFigBand(c, w, L.yBot + 16, L.yBase - 6, 8, 10, 4, 63, tod);
      alexColumn(c, L.cx, L.yCol, L.yBase, tod);
      lenFigBand(c, w, L.yBase - 3, h - 2, 10, 16, 5, 64, tod, (x, y) => y < L.yBase + 9 && Math.abs(x - L.cx) < 17 - (y - L.yBase) * 0.6);
    } else {
      alexColumn(c, L.cx, L.yCol, L.yBase, tod);
      // 水洼
      const pd = tint('#6a7078', tod, 0.1);
      [[0.18, 0.88], [0.64, 0.95], [0.86, 0.8]].forEach(([fx, fy]) => { fillEllipse(c, w * fx, h * fy, 10, 2, shade(gr, 0.8)); fillEllipse(c, w * fx, h * fy, 7, 1, pd); });
      truck(c, Math.round(w * 0.24), Math.round(h * 0.86), 1, tod, 1.1);
      truck(c, Math.round(w * 0.8), Math.round(h * 0.93), -1, tod, 1.2);
      const pr = rng(8);
      [[0.12, 0.8, 0], [0.36, 0.86, 1], [0.38, 0.87, 1], [0.62, 0.78, 0], [0.7, 0.98, 0], [0.92, 0.84, 1]].forEach(([fx, fy, sol]) => {
        if (fx > 0.88 && w < 200) return;
        const f = people(pr, tod, pr() < 0.3 ? 'woman' : 'man', 0.15);
        if (sol) { f.coat = tint('#4e5236', tod, 0.15); f.cap = tint('#3e4230', tod, 0.15); f.skirt = 0; f.scarf = null; }
        f.x = Math.round(w * fx); f.y = Math.round(h * fy); f.h = 10 + Math.round((fy - 0.75) * 30);
        fig(c, f);
      });
    }
  },
  anim(c, w, h, t, o) {
    if (o.empty) {
      // 鸽子
      const L = lenLayout(w, h);
      for (let i = 0; i < 4; i++) {
        const bx = Math.round(w * (0.45 + i * 0.05)), by = L.yBase + 6 + (i % 2) * 3, hop = Math.sin(t * 3 + i * 2) > 0.85 ? 1 : 0;
        R(c, bx, by - 1 - hop, 2, 1, '#6a6c70'); P(c, bx + (i % 2 ? 2 : -1), by - 2 - hop, '#5a5c60');
      }
      return;
    }
    memo('lenF|' + w + 'x' + h, () => lenFlags(w, h)).forEach(f => {
      R(c, f.x, f.y, 1, f.len, f.d > 0.5 ? '#7a7a74' : '#5a5a56');
      Hh.flag(c, f.x + 1, f.y, f.kind, t + f.ph, f.fw, f.fh);
    });
  },
});

/* ================================================================
   5. TUNNEL —— 花园环路地下通道（8月21日凌晨）
   ================================================================ */
function tunLayout(w, h) {
  const yS = Math.round(h * 0.15), yD1 = Math.round(h * 0.26), yM = Math.round(h * 0.56);
  const mx0 = Math.round(w * 0.1), mx1 = w - mx0;
  const tbx = Math.round(w * 0.42), tbL = 100, tbY = Math.round(h * 0.74);
  const bmx = Math.round(w * 0.8), bmy = Math.round(h * 0.85);
  return { yS, yD1, yM, mx0, mx1, vx: Math.round(w / 2), vy: Math.round(h * 0.42), tbx, tbL, tbY, bmx, bmy, s: 1.5 };
}
function trolleybus(c, x0, yB, L, tod) {
  const night = isDark(tod);
  const Wb = tint('#c8ccc8', tod, night ? 0.22 : 0), Wbd = shade(Wb, 0.75), Wbl = shade(Wb, 1.1);
  const Bl = tint('#2a4a98', tod, night ? 0.25 : 0), Rd = tint('#a83028', tod, night ? 0.2 : 0);
  const top = yB - 34, g = GLASS[tod];
  // 车身（朝左）
  R(c, x0, top + 2, L, 28, Wb); R(c, x0 + 2, top, L - 4, 2, Wbl); R(c, x0 + 1, top + 1, L - 2, 1, Wbl);
  R(c, x0, top + 2, 2, 28, Wbl);
  // 车窗带
  R(c, x0 + 2, top + 6, L - 4, 10, g);
  for (let x = x0 + 12; x < x0 + L - 3; x += 9) R(c, x, top + 6, 1, 10, Wbd);
  R(c, x0 + 1, top + 4, 8, 13, g); R(c, x0 + 1, top + 4, 8, 1, Wbd);
  // 碎玻璃
  P(c, x0 + 40, top + 8, Wbd); P(c, x0 + 41, top + 9, Wbd); P(c, x0 + 39, top + 10, Wbd); P(c, x0 + 42, top + 11, Wbd);
  // 线路牌
  R(c, x0 + 1, top + 3, 9, 7, '#101010'); Hh.digits(c, x0 + 2, top + 4, '10', tint('#e0d080', tod, 0.4), 1);
  R(c, x0 + 2, top + 17, L - 4, 4, Bl); // 蓝白相间
  // 门
  [14, 46, 78].forEach(dx => { if (dx + 8 > L - 2) return; R(c, x0 + dx, top + 6, 8, 24, shade(g, 1.2)); R(c, x0 + dx + 4, top + 6, 1, 24, Wbd); R(c, x0 + dx, top + 6, 8, 1, Wbd); });
  R(c, x0, top + 28, L, 2, Wbd);
  // 车轮
  [16, L - 20].forEach(dx => { fillEllipse(c, x0 + dx, yB - 4, 5, 3.5, '#0c0c0e'); fillEllipse(c, x0 + dx, yB - 4, 4, 3, '#121214'); R(c, x0 + dx - 1, yB - 5, 2, 2, '#4a4a4a'); R(c, x0 + dx - 6, top + 25, 12, 1, '#0a0a0a'); });
  // 放下的集电杆
  const pc = tint('#3a3c40', tod, 0.3);
  R(c, x0 + 28, top - 2, 6, 2, pc);
  line(c, x0 + 30, top - 2, x0 + L + 6, top - 6, pc); line(c, x0 + 32, top - 3, x0 + L + 8, top - 8, pc);
  // 前灯
  R(c, x0, yB - 9, 2, 2, tint('#d8d0b0', tod, 0.2));
}
function tunFigs(w, h, tod) {
  const L = tunLayout(w, h), r = rng(921), list = [];
  const xs = [0.04, 0.09, 0.13, 0.2, 0.26, 0.95];
  xs.forEach((fx, i) => {
    if (fx > 0.9 && w < 200) return;
    const f = people(r, tod, r() < 0.3 ? 'woman' : 'man', 0.3);
    f.x = Math.round(w * fx); f.y = Math.round(h * (0.88 + (i % 3) * 0.04)); f.h = 15 + (i % 3) * 2; f.rim = fx > 0.5 ? '#7a4a28' : '#3e4a62';
    f.umb = i % 2 === 0; f.flag = i === 3;
    list.push(f);
  });
  // 电车旁的人
  [0.62, 0.66, 0.3].forEach((fx, i) => { const f = people(r, tod, 'man', 0.3); f.rim = '#5a4030'; f.x = Math.round(w * fx); f.y = L.tbY + 4 + i; f.h = 11; list.push(f); });
  return list.sort((a, b) => a.y - b.y);
}
Art.scene('tunnel', {
  base(c, w, h, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = tunLayout(w, h), r = rng(2108);
    skyBand(c, w, L.yS, tod, 41);
    // 新阿尔巴特高楼
    const tb = tint('#2a2c34', tod, 0.05);
    [[0.08, 26], [0.36, 32], [0.66, 30], [0.92, 24]].forEach(([fx, ww]) => {
      const bx = Math.round(w * fx - ww / 2); R(c, bx, 1, ww, L.yS, tb);
      for (let y = 4; y < L.yS - 1; y += 3) for (let x = bx + 2; x < bx + ww - 2; x += 3) if (r() < (night ? 0.18 : 0.05)) R(c, x, y, 2, 1, WARM[Math.floor(r() * 4)]);
    });
    // 路面
    const rd = tint('#2a2a2e', tod, 0.1);
    grad(c, 0, L.yM, w, h - L.yM, [shade(rd, 0.7), rd, shade(rd, 1.15)]);
    // 隧道口内部
    grad(c, L.mx0, L.yD1, L.mx1 - L.mx0, L.yM - L.yD1, ['#08080a', '#040405', '#0a0a0c']);
    const iw = tint('#1e1e22', tod, 0.08);
    poly(c, [[L.mx0, L.yD1], [L.vx - 22, L.vy - 6], [L.vx - 22, L.vy + 10], [L.mx0, L.yM]], iw);
    poly(c, [[L.mx1, L.yD1], [L.vx + 22, L.vy - 6], [L.vx + 22, L.vy + 10], [L.mx1, L.yM]], shade(iw, 0.8));
    poly(c, [[L.mx0, L.yD1], [L.mx1, L.yD1], [L.vx + 22, L.vy - 6], [L.vx - 22, L.vy - 6]], shade(iw, 0.6));
    R(c, L.vx - 22, L.vy - 6, 44, 16, '#0c0a08'); R(c, L.vx - 20, L.vy + 5, 40, 1, '#3a2814'); R(c, L.vx - 14, L.vy + 4, 28, 1, '#2a1e10'); glow(c, L.vx, L.vy + 5, 18, 2, '#a06830', 0.06);
    // 隧道灯
    for (let k = 0; k < 9; k++) {
      const f = Math.pow(k / 9, 0.7), lx = L.mx0 + 6 + (L.vx - 22 - L.mx0 - 6) * f, ly = L.yD1 + 3 + (L.vy - 6 - L.yD1 - 3) * f, rx = w - lx;
      const sz = k < 3 ? 2 : 1;
      R(c, lx, ly, sz, 1, '#e8a048'); R(c, rx - sz, ly, sz, 1, '#e8a048');
      glow(c, lx, ly + 1, 4 - f * 2, 2, '#e09040', 0.12); glow(c, rx, ly + 1, 4 - f * 2, 2, '#e09040', 0.12);
    }
    // 挡土墙
    const cw = tint('#4a4c50', tod, night ? 0.25 : 0), cwd = shade(cw, 0.7), cwl = shade(cw, 1.15);
    poly(c, [[-1, L.yD1], [L.mx0, L.yD1], [L.mx0, L.yM], [-1, L.yM + 34]], cw);
    poly(c, [[w + 1, L.yD1], [L.mx1, L.yD1], [L.mx1, L.yM], [w + 1, L.yM + 34]], shade(cw, 0.85));
    for (let k = 1; k < 4; k++) { const x = Math.round(L.mx0 * k / 4); line(c, x, L.yD1, x, L.yM + Math.round(34 * (1 - k / 4)), cwd); line(c, w - x, L.yD1, w - x, L.yM + Math.round(34 * (1 - k / 4)), cwd); }
    line(c, 0, L.yM + 34, L.mx0, L.yM, cwl); line(c, w, L.yM + 34, L.mx1, L.yM, cwl);
    sdither(c, 0, L.yD1 + 4, L.mx0, L.yM - L.yD1, cwd, 0.12);
    sdither(c, L.mx1, L.yD1 + 4, w - L.mx1, L.yM - L.yD1, cwd, 0.12);
    // 跨线桥桥面
    const dk = tint('#4e5056', tod, night ? 0.3 : 0), dkl = shade(dk, 1.2), dkd = shade(dk, 0.65);
    R(c, 0, L.yS, w, L.yD1 - L.yS - 3, dk); R(c, 0, L.yS, w, 1, dkl); R(c, 0, L.yD1 - 5, w, 1, dkd);
    sdither(c, 0, L.yS + 2, w, L.yD1 - L.yS - 6, dkd, 0.08);
    for (let x = 4; x < w; x += 23) sdither(c, x, L.yS + 4, 2, L.yD1 - L.yS - 8, dkd, 0.35); // 水渍
    R(c, 0, L.yD1 - 3, w, 3, '#0a0a0c');
    // 栏杆
    const rl = tint('#3a3c40', tod, 0.3);
    R(c, 0, L.yS - 5, w, 1, rl); for (let x = 1; x < w; x += 4) R(c, x, L.yS - 5, 1, 5, rl);
    // 桥上的人影
    Hh.crowd(c, Math.round(w * 0.2), Math.round(w * 0.75), L.yS - 1, 0.25, 44, tod, { rows: 1, umb: 0.5 });
    // 横幅
    const bw = Math.min(46, Math.round(w * 0.3)), bxx = Math.round(w * 0.58 - bw / 2), bc = tint('#d8d4c8', tod, 0.3);
    R(c, bxx, L.yS + 1, bw, 7, bc); R(c, bxx, L.yS + 7, bw, 1, shade(bc, 0.7));
    for (let x = bxx + 3; x < bxx + bw - 3; x += 4) { R(c, x, L.yS + 3, 2, 3, tint('#b02a24', tod, 0.3)); if (r() < 0.3) x += 2; }
    // 路面标线（透视）
    const mk = tint('#8a8a84', tod, 0.15);
    [-0.33, 0, 0.33].forEach(k => {
      const xb = L.vx + k * w * 1.1;
      for (let s = 0; s < 1; s += 0.12) {
        const s2 = s + 0.06, y0 = L.yM + (h - L.yM) * s * s, y1 = L.yM + (h - L.yM) * s2 * s2;
        const xa = L.vx + (xb - L.vx) * ((y0 - L.vy) / (h - L.vy)), xc = L.vx + (xb - L.vx) * ((y1 - L.vy) / (h - L.vy));
        line(c, xa, y0, xc, y1, mk);
      }
    });
    // 湿路反光：灯光拉长的倒影
    sdither(c, L.mx0 + 2, L.yM + 1, L.mx1 - L.mx0 - 4, 3, '#2a2016', 0.3);
    // 无轨电车
    const tx0 = L.tbx - L.tbL / 2;
    sdither(c, tx0, L.tbY + 1, L.tbL, 7, tint('#6a6e70', tod, 0.1), 0.18);
    trolleybus(c, tx0, L.tbY, L.tbL, tod);
    // 人
    tunFigs(w, h, tod).forEach(f => {
      if (f.y > L.tbY + 8) return;
      fig(c, f);
    });
    // BMP（朝左，盖着帆布）
    const col = tint('#56603e', tod, 0.55);
    R(c, L.bmx - 22, L.bmy, 44, 1, 'rgba(0,0,0,0.4)');
    const b = bmp(c, L.bmx, L.bmy, -1, L.s, col);
    const tc = tint('#5a5a46', tod, 0.45), tcd = shade(tc, 0.7);
    poly(c, [[b.x0 - 1, b.top + 2], [b.x0 + 14, b.top - 1], [b.x0 + 22, b.top + 3], [b.x0 + 20, L.bmy - 6], [b.x0 + 2, L.bmy - 4], [b.x0 - 1, L.bmy - 7]], tc);
    line(c, b.x0 + 6, b.top + 1, b.x0 + 8, L.bmy - 5, tcd); line(c, b.x0 + 14, b.top, b.x0 + 15, L.bmy - 6, tcd);
    // 火光勾边
    line(c, b.x0 + 24, b.top + 3, b.x0 + b.L - 1, b.top + 3, '#a8683a'); R(c, b.x0 + b.L - 1, b.top + 3, 1, L.bmy - b.top - 6, '#8a5030');
    // 前景人
    tunFigs(w, h, tod).forEach(f => {
      if (f.y <= L.tbY + 8) return;
      fig(c, f);
      const hd = 3, bw = 5, bx = f.x - 2, top = f.y - f.h;
      if (f.umb) { const uc = ['#1c2438', '#3a1c1c', '#1a1a1e'][f.x % 3]; R(c, f.x - 5, top - 3, 11, 1, uc); R(c, f.x - 4, top - 4, 9, 1, uc); R(c, f.x - 2, top - 5, 5, 1, uc); R(c, bx + bw, top - 2, 1, 6, '#2a2a2a'); }
      if (f.flag) { R(c, bx + bw, top - 8, 1, 14, '#5a5a56'); Hh.flag(c, bx + bw + 1, top - 8, 'tri', null, 8, 5); }
    });
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'night', L = tunLayout(w, h);
    const b = memo('tunB|' + w + 'x' + h, () => { const L2 = tunLayout(w, h), Ln = Math.round(26 * L2.s), x0 = Math.round(L2.bmx - Ln / 2); return { x0, L: Ln, top: L2.bmy - Math.max(2, Math.round(3 * L2.s)) - Math.max(3, Math.round(5 * L2.s)) }; });
    const fx = b.x0 + b.L - 6, fy = b.top + 1;
    const k = 0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 3.7);
    // 火光照在电车、路面
    c.globalAlpha = 0.025 + 0.02 * k; fillEllipse(c, fx - 8, fy + 10, 44, 22, '#f08030'); fillEllipse(c, fx - 4, fy + 8, 26, 14, '#f08030');
    c.globalAlpha = 0.05 + 0.04 * k; fillEllipse(c, fx, fy + 2, 13, 8, '#f09040');
    c.globalAlpha = 0.1 + 0.08 * k;
    for (let y = L.bmy + 2; y < Math.min(h, L.bmy + 24); y += 1) {
      if ((y + Math.floor(t * 14)) % 4 === 0) continue;
      const wv = Math.round(Math.sin(y * 0.7 + t * 6) * 1.2);
      R(c, fx - 1 + wv, y, 2, 1, y % 3 ? '#e08030' : '#f0b050');
    }
    c.globalAlpha = 1;
    // 烟
    c.globalAlpha = 0.22;
    for (let i = 0; i < 5; i++) { const p = (t * 0.5 + i / 5) % 1; R(c, fx - 1 + Math.round(Math.sin(p * 6 + i) * 2 - p * 8), fy - 6 - p * 30, 3 + p * 4, 2 + p * 2, '#3a3634'); }
    c.globalAlpha = 1;
    Hh.fire(c, fx, fy, t, 7); Hh.fire(c, fx - 6, fy + 1, t + 1.3, 4);
    // 雨
    Hh.rain(c, w, h, t, Math.round(w * h / 160), 'rgba(150,170,205,0.32)');
    // 溅起的水花
    const fr = Math.floor(t * 12);
    c.fillStyle = 'rgba(170,185,210,0.5)';
    for (let i = 0; i < 14; i++) {
      const hsh = Math.imul(fr * 31 + i * 977, 2654435761) >>> 0;
      const sx = hsh % w, sy = L.yM + 6 + ((hsh >>> 12) % (h - L.yM - 6));
      c.fillRect(sx - 1, sy, 1, 1); c.fillRect(sx + 1, sy, 1, 1); c.fillRect(sx, sy - 1, 1, 1);
    }
  },
});
})();
