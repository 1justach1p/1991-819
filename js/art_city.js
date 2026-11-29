/* 1991 · 八一九 —— 城市场景
   street（库图佐夫大街，坦克/步战车纵队；leaving=撤离）
   kremlin（克里姆林宫红墙、斯帕斯塔、元老院穹顶与苏联国旗）
   lubyanka（卢比扬卡广场、克格勃大楼、捷尔任斯基像；crane=吊车拆除雕像）
   leningrad（冬宫广场、亚历山大柱、人群与三色旗；empty=空旷广场与军车）
   tunnel（花园环路地下通道，雨夜，横在路上的无轨电车与起火的步战车）
   sverdlovsk（斯维尔德洛夫斯克的 1905 年广场，列宁像、老房子、电车）
   mines（库兹巴斯矿区：井架、矸石山，坐在广场上的罢工矿工） */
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
  else if (kind === 'woman') { f.skirt = 1; f.legs = tint('#8a7a6a', tod, b); if (r() < 0.12) f.scarf = tint(pick(SCARF), tod, b); }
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

/* ---------------- 车辆侧视图（照 1991 年 8 月莫斯科街头的录像画） ----------------
   坐标：u = 从车尾算起的米数，v = 离地的米数；q = 每米多少像素（s = 1.6 时约 6.2） */
function vehXY(x, yB, dir, q, Lm) {
  const L = Math.round(Lm * q), x0 = Math.round(x - L / 2);
  const X = u => (dir > 0 ? x0 + u * q : x0 + L - u * q), Y = v => yB - v * q;
  return {
    L, x0, q, dir, X, Y,
    box(c, u0, u1, v0, v1, col) {
      const xa = X(u0), xb = X(u1), l = Math.round(Math.min(xa, xb)), r2 = Math.round(Math.max(xa, xb)), t = Math.round(Y(v1)), b = Math.round(Y(v0));
      R(c, l, t, Math.max(1, r2 - l), Math.max(1, b - t), col);
    },
    pg(c, pts, col) { poly(c, pts.map(p => [X(p[0]), Y(p[1])]), col); },
    ln(c, u0, v0, u1, v1, col) { line(c, X(u0) - (dir > 0 ? 0 : 1), Y(v0), X(u1) - (dir > 0 ? 0 : 1), Y(v1), col); },
    dot(c, u, v, col) { P(c, Math.round(X(u)) - (dir > 0 ? 0 : 1), Math.round(Y(v)), col); },
    wheel(c, u, v, rr, col, hub) { const cx = Math.round(X(u)), cy = Math.round(Y(v)), r2 = Math.max(1, Math.round(rr * q)); fillEllipse(c, cx, cy, r2, r2, col); if (hub && r2 > 1) P(c, cx, cy, hub); },
  };
}
/* T-72：塔曼师的坦克，素绿色，炮塔侧面白色的三位数编号。x 中心，yB 履带底。
   车长 6.9 米（不算炮管），炮管伸出车头约 2.7 米；六对负重轮，裙板；车尾两个油桶 */
function sprT72(c, x, yB, dir, s, col, o) {
  o = o || {};
  const q = 3.9 * s, G = vehXY(x, yB, dir, q, 6.9);
  const dk = shade(col, 0.56), md = shade(col, 0.8), lt = shade(col, 1.28), tr = shade(col, 0.3), wh = shade(col, 0.7);
  G.pg(c, [[0.15, 0.6], [0.5, 0.0], [6.25, 0.0], [6.82, 0.62], [6.6, 1.0], [0.3, 1.0]], tr);                 // 履带
  for (let i = 0; i < 6; i++) G.wheel(c, 0.98 + i * 0.97, 0.48, 0.36, wh, tr);                              // 负重轮
  G.wheel(c, 0.36, 0.66, 0.3, wh, tr); G.wheel(c, 6.5, 0.66, 0.28, wh, tr);                                // 主动轮（后）、诱导轮（前）
  G.box(c, 0.45, 6.45, 0.76, 1.06, md);                                                                    // 裙板
  for (let u = 1.25; u < 6.3; u += 0.86) G.box(c, u, u + 0.14, 0.76, 1.02, dk);
  G.pg(c, [[0, 1.0], [0, 1.36], [5.15, 1.36], [6.9, 1.02], [6.86, 0.9]], col);                             // 车体，前上装甲是斜的
  G.ln(c, 0.1, 1.36, 5.1, 1.36, lt); G.ln(c, 5.15, 1.36, 6.85, 1.04, lt);
  G.wheel(c, 0.1, 1.66, 0.3, md, dk); G.wheel(c, 0.74, 1.66, 0.3, md, dk);                                 // 车尾的两个油桶
  G.box(c, -0.12, 0.2, 1.08, 1.3, shade('#6a5a3c', 0.9));                                                  // 自救圆木
  const tp = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; tp.push([3.72 - Math.cos(a) * 1.5, 1.36 + Math.sin(a) * 0.92]); }
  G.pg(c, tp, col);                                                                                        // 炮塔：扁圆的铸造炮塔
  for (let i = 4; i <= 10; i++) { const a = Math.PI * i / 14; G.dot(c, 3.72 - Math.cos(a) * 1.5, 1.36 + Math.sin(a) * 0.92 - 0.06, lt); }
  G.box(c, 2.4, 5.1, 1.36, 1.5, md);
  G.box(c, 4.85, 5.35, 1.6, 2.02, md);                                                                     // 炮盾
  G.box(c, 5.3, 9.55, 1.74, 1.9, dk); G.box(c, 7.25, 8.1, 1.66, 1.98, md);                                 // 125 毫米炮和抽烟装置
  G.box(c, 4.5, 4.85, 1.98, 2.24, dk); G.dot(c, 4.82, 2.1, '#8a8a7a');                                     // 炮右边的红外大灯
  G.box(c, 2.75, 3.35, 2.26, 2.46, dk); G.box(c, 2.1, 2.8, 2.34, 2.44, dk);                                // 指挥塔上的高射机枪
  G.wheel(c, 2.18, 1.78, 0.15, md, dk);                                                                    // 炮塔后面横放的潜渡筒
  G.dot(c, 6.2, 1.22, '#b8b8a0');                                                                          // 车灯
  if (o.num && s >= 1.4) { const nx = Math.round(Math.min(G.X(2.75), G.X(2.75 + 11 / q))); Hh.digits(c, nx, Math.round(G.Y(2.08)), o.num, o.numCol || '#d8d8cc', 1); }
  const top = Math.round(G.Y(2.28));
  if (o.flag) { const px = Math.round(G.X(3.3)); R(c, px, top - Math.round(9 * s), 1, Math.round(9 * s), '#777'); Hh.flag(c, px + 1, top - Math.round(9 * s), o.flag, o.t == null ? null : o.t, Math.round(5 * s) + 1, Math.max(3, Math.round(3 * s))); }
  return { top, tx: G.X(3.4), x0: G.x0, L: G.L, front: G.X(6.9), rear: G.X(0), G };
}
/* БМП-2：车头又尖又低，前上装甲带散热肋；主动轮在前；双人炮塔，细长的 30 毫米炮 */
function sprBMP2(c, x, yB, dir, s, col) {
  const q = 3.9 * s, G = vehXY(x, yB, dir, q, 6.72);
  const dk = shade(col, 0.56), md = shade(col, 0.8), lt = shade(col, 1.28), tr = shade(col, 0.3), wh = shade(col, 0.7);
  G.pg(c, [[0.1, 0.55], [0.5, 0.0], [5.6, 0.0], [6.45, 0.62], [6.2, 0.92], [0.25, 0.92]], tr);
  for (let i = 0; i < 6; i++) G.wheel(c, 0.72 + i * 0.93, 0.48, 0.31, wh, tr);
  G.wheel(c, 6.05, 0.66, 0.28, wh, tr); G.wheel(c, 0.4, 0.64, 0.26, wh, tr);
  G.pg(c, [[0, 0.9], [0, 1.64], [4.3, 1.64], [6.72, 0.96], [6.4, 0.72], [6.2, 0.9]], col);                  // 车体
  G.box(c, 0.05, 6.25, 0.9, 1.02, md);                                                                    // 挡泥板
  G.ln(c, 0.05, 1.64, 4.25, 1.64, lt); G.ln(c, 4.3, 1.64, 6.7, 0.98, lt);
  G.pg(c, [[0, 1.28], [0, 1.64], [4.3, 1.64], [5.5, 1.3]], shade(col, 1.08));                               // 上半截侧甲向里斜，受光亮一些
  for (let i = 0; i < 4; i++) { G.dot(c, 0.95 + i * 0.78, 1.42, dk); G.dot(c, 0.95 + i * 0.78, 1.7, md); } // 射击孔和上面的潜望镜
  for (let i = 0; i < 3; i++) G.ln(c, 4.7 + i * 0.45, 1.44 - i * 0.13, 5.1 + i * 0.45, 1.33 - i * 0.13, dk); // 前上装甲的肋
  G.box(c, 0, 0.12, 0.95, 1.6, dk);                                                                       // 车尾的门
  G.pg(c, [[2.55, 1.64], [2.95, 2.12], [4.1, 2.12], [4.5, 1.64]], col); G.ln(c, 2.98, 2.12, 4.05, 2.12, lt); // 炮塔
  G.box(c, 4.3, 6.95, 1.86, 1.98, dk); G.box(c, 6.75, 7.0, 1.82, 2.02, dk);                                // 30 毫米炮和炮口制退器
  G.box(c, 3.0, 3.6, 2.12, 2.3, dk);                                                                      // 炮塔顶上的导弹发射架
  G.dot(c, 4.35, 2.05, '#8a8a7a'); G.dot(c, 6.0, 1.22, '#b8b8a0');
  return { top: Math.round(G.Y(2.14)), tx: G.X(3.5), x0: G.x0, L: G.L, front: G.X(6.72), rear: G.X(0), G };
}
/* БТР-80：八个大轮子，船形的车体，车头尖；小炮塔在第二根轴上方，装 14.5 毫米机枪。
   录像里有的是素绿色，有的是沙黄加绿的迷彩（camo） */
function sprBTR80(c, x, yB, dir, s, col, o) {
  o = o || {};
  const q = 3.9 * s, G = vehXY(x, yB, dir, q, 7.65);
  const dk = shade(col, 0.56), md = shade(col, 0.8), lt = shade(col, 1.28), ty = '#15160f', hub = shade(col, 0.72);
  G.pg(c, [[0.5, 0.5], [0.0, 1.3], [0.25, 1.92], [5.95, 1.95], [6.9, 1.46], [7.65, 1.02], [7.05, 0.5]], md); // 车体下半截
  G.pg(c, [[0.02, 1.22], [0.25, 1.92], [5.95, 1.95], [6.9, 1.46], [7.4, 1.18]], col);                        // 上半截侧甲向里斜
  if (o.camo) { const sd = o.camo; [[0.6, 1.3], [2.3, 1.1], [3.9, 1.4], [5.3, 0.9]].forEach(([u, ww], i) => G.pg(c, [[u, 1.24 + (i & 1) * 0.1], [u + 0.3, 1.9], [u + ww, 1.9], [u + ww - 0.25, 1.24 + ((i + 1) & 1) * 0.12]], sd)); [[1.3, 0.8], [3.2, 0.9], [5.9, 0.8]].forEach(([u, ww]) => G.box(c, u, u + ww, 0.75, 1.15, sd)); }
  G.ln(c, 0.3, 1.93, 5.9, 1.95, lt); G.ln(c, 5.95, 1.95, 6.9, 1.46, lt); G.ln(c, 6.9, 1.46, 7.6, 1.04, lt);
  G.ln(c, 0.05, 1.22, 7.35, 1.2, dk);                                                                        // 侧面的折线
  [2.15, 3.5, 5.2, 6.55].forEach(u => { G.wheel(c, u, 0.64, 0.56, ty); G.wheel(c, u, 0.64, 0.28, hub, ty); }); // 四根轴，二三轴之间隔得开一些
  G.box(c, 4.05, 4.65, 0.72, 1.18, dk); G.box(c, 4.12, 4.58, 0.78, 1.12, md);                                 // 二三轴之间的侧门
  for (let i = 0; i < 3; i++) G.dot(c, 2.6 + i * 0.85, 1.56, dk);                                             // 射击孔
  G.box(c, 0.45, 1.7, 1.74, 1.9, dk);                                                                         // 车尾上方的消音器
  G.pg(c, [[4.4, 1.95], [4.62, 2.38], [5.3, 2.38], [5.52, 1.95]], col); G.ln(c, 4.65, 2.38, 5.25, 2.38, lt);   // 炮塔
  G.box(c, 5.4, 6.8, 2.1, 2.22, dk); G.box(c, 5.4, 6.0, 2.06, 2.26, dk);                                      // 大口径机枪
  G.dot(c, 4.5, 2.3, '#8a8a7a'); G.dot(c, 7.05, 1.3, '#b8b8a0');
  G.ln(c, 7.0, 1.4, 7.55, 1.08, dk);                                                                          // 车头上放平的防浪板
  return { top: Math.round(G.Y(2.4)), tx: G.X(4.95), x0: G.x0, L: G.L, front: G.X(7.65), rear: G.X(0), G };
}
/* 小轿车（“日古利”）：三厢，长 4.1 米 */
function sprCar(c, x, yB, dir, s, body, tod) {
  const q = 3.9 * s, G = vehXY(x, yB, dir, q, 4.07);
  const dk = shade(body, 0.62), lt = shade(body, 1.2), gl = GLASS[tod] || GLASS.day;
  G.box(c, 0.0, 4.07, 0.22, 0.86, body); G.box(c, 0.0, 4.07, 0.22, 0.36, dk);
  G.pg(c, [[0.75, 0.86], [1.2, 1.4], [2.7, 1.4], [3.3, 0.86]], body); G.ln(c, 1.22, 1.4, 2.68, 1.4, lt);
  G.pg(c, [[0.98, 0.9], [1.3, 1.3], [1.9, 1.3], [1.9, 0.9]], gl); G.pg(c, [[2.02, 0.9], [2.02, 1.3], [2.62, 1.3], [3.08, 0.9]], gl);
  G.wheel(c, 0.78, 0.3, 0.3, '#121210', '#8a8a80'); G.wheel(c, 3.2, 0.3, 0.3, '#121210', '#8a8a80');
  G.dot(c, 4.0, 0.62, tod === 'day' ? '#e8e8d8' : '#fff0b0'); G.dot(c, 0.02, 0.62, '#c03020');
  return { x0: G.x0, L: G.L };
}
Hh.veh = { t72: sprT72, bmp2: sprBMP2, btr80: sprBTR80, car: sprCar }; // 别的场景也用
/* 坐在车顶上的兵：钢盔、军装 */
function rider(c, x, yT, tod, cap) {
  const u = tint('#6a6a48', tod, 0.3), sk = tint('#b08a68', tod, 0.3), hm = tint(cap ? '#2a2a26' : '#4a5238', tod, 0.3);
  R(c, x - 1, yT - 4, 3, 4, u); P(c, x, yT - 5, sk); R(c, x - 1, yT - 6, 3, 1, hm); P(c, x, yT - 7, hm);
}

/* ================================================================
   1. STREET —— 库图佐夫大街上的装甲纵队
   照 1991 年 8 月 19 日的新闻录像：奶油色的斯大林式住宅楼、无轨电车的架空线、
   远处“乌克兰”饭店的尖顶；纵队里是塔曼师的 T-72、БМП-2 和 БТР-80，兵坐在车顶上，旁边照常跑着小轿车。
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
  const babs = [Math.round(w * 0.72)]; // 只留一位提着网兜的老太太
  for (let x = 3 + r() * 4; x < w - 2; x += 5 + r() * 9) {
    if (!leaving && r() < 0.22) { x += 8; continue; }
    const kind = r() < 0.05 ? 'bab' : r() < 0.38 ? 'woman' : 'man';
    const f = people(r, tod, kind, 0.25);
    f.x = x; f.y = L.yN + 9 + Math.floor(r() * (h - L.yN - 10)); f.h = 12 + Math.floor(r() * 3) + Math.round((f.y - L.yN - 9) / 6);
    if (kind === 'bab') f.h -= 2;
    if (leaving && kind !== 'bab' && r() < 0.45) { f.wave = 1; f.noR = 1; f.ph = r() * 6; if (r() < 0.35) { r(); f.flag = 'tri'; } }
    list.push(f);
  }
  babs.forEach((bx, i) => { const f = people(r, tod, 'bab', 0.25); f.x = bx; f.y = h - 4 - i * 3; f.h = 13; f.bag = 1; if (leaving) { f.wave = 1; f.noR = 1; f.ph = 1; } list.push(f); });
  list.sort((a, b) => a.y - b.y);
  return list;
}
Art.scene('street', {
  base(c, w, h, o) {
    const tod = o.tod || 'day', r = rng(819), L = streetLayout(w, h);
    skyBand(c, w, L.yF, tod, 11);
    // plain：外地的普通街道（斯维尔德洛夫斯克、矿区小城）——没有莫斯科的高楼，也没有装甲纵队
    if (!o.plain) farTower(c, Math.round(w * 0.8), L.yF, tod);
    const cols = ['#cdc198', '#c2baa2', '#d0be8c', '#bbb4a0', '#c7b68a', '#c0b696'];
    let x = -6 - Math.floor(r() * 10), idx = 0;
    while (x < w + 6) {
      const bw = 62 + Math.floor(r() * 46), top = Math.round(h * 0.17) + Math.floor(r() * 18);
      // 背后更远的楼（缝隙里可见）
      R(c, x - 4, top + 6, bw + 8, L.yF - top - 6, tint('#4a4844', tod));
      stalinBlock(c, x, bw, top, L.yF, tod, r, cols[idx % cols.length]);
      x += bw + (r() < 0.5 ? 0 : 3 + Math.floor(r() * 5)); idx++;
    }
    // 远侧人行道
    const sw = tint('#6a6660', tod), swd = shade(sw, 0.8);
    R(c, 0, L.yF, w, L.yR - L.yF, sw); R(c, 0, L.yF, w, 1, swd); R(c, 0, L.yR - 1, w, 1, shade(sw, 1.2));
    for (let tx = 14; tx < w; tx += 46) tree(c, tx + Math.floor(r() * 8), L.yR - 2, 1, tod, r);
    Hh.crowd(c, 0, w, L.yR - 2, 0.1, 5, tod, { rows: 1 });
    for (let lx = 30; lx < w; lx += 70) lampPost(c, lx, L.yR - 1, 34, tod, 1);
    // 无轨电车的架空线（两根接触线，隔一段有横拉线）
    c.globalAlpha = 0.55; R(c, 0, L.yR - 30, w, 1, tint('#22242a', tod, 0.1)); R(c, 0, L.yR - 28, w, 1, tint('#22242a', tod, 0.1)); c.globalAlpha = 1;
    for (let lx = 30; lx < w; lx += 70) { c.globalAlpha = 0.4; line(c, lx, L.yR - 33, lx + 9, L.yR - 29, tint('#22242a', tod, 0.1)); c.globalAlpha = 1; }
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
    // 远车道上照常跑着的小轿车（录像里纵队旁边一直有车）
    const CARS = [['#d8d4c8', 31, 0, 1], ['#a8342a', 24, 0.55, -1], ['#3c5c96', 27, 0.3, 1]];
    for (let i = 0; i < (o.plain ? 1 : tod === 'night' ? 1 : w > 200 ? 3 : 2); i++) {
      const [body, v, off, cd] = CARS[i], sp2 = w + 80, p2 = ((t * v + off * sp2) % sp2 + sp2) % sp2, cx2 = Math.round(cd > 0 ? p2 - 40 : w + 40 - p2);
      R(c, cx2 - 11, L.yR + 9 + i * 2, 22, 1, 'rgba(0,0,0,0.3)');
      sprCar(c, cx2, L.yR + 9 + i * 2, cd, 1.3, tint(body, tod, 0.3), tod);
      if (tod !== 'day') { c.globalAlpha = 0.18; R(c, cd > 0 ? cx2 + 11 : cx2 - 21, L.yR + 5 + i * 2, 10, 2, '#f4e0a0'); c.globalAlpha = 1; }
    }
    const NUMS = ['153', '110', '125', '061', '142'];
    for (let i = 0; i < (o.plain ? 0 : n); i++) {
      const p = ((t * sp + i * gap) % span + span) % span;
      const x = Math.round(dir > 0 ? p - margin : w + margin - p);
      const kind = ['tank', 'bmp', 'btr'][i % 3], s = 1.6;
      const col = tint(kind === 'tank' ? '#4a5638' : kind === 'bmp' ? '#525e3c' : '#4e5a3a', tod, 0.35);
      R(c, x - 22, L.yV, 44, 1, 'rgba(0,0,0,0.35)');
      let info;
      if (kind === 'tank') info = sprT72(c, x, L.yV, dir, s, col, { num: NUMS[i % NUMS.length], numCol: tint('#d8d8cc', tod, 0.35), flag: o.leaving && i === 0 ? 'tri' : null, t });
      else if (kind === 'bmp') info = sprBMP2(c, x, L.yV, dir, s, col);
      else info = sprBTR80(c, x, L.yV, dir, s, col, { camo: i % 2 ? tint('#a2946a', tod, 0.35) : null });
      const x0 = info.x0, Ln = info.L;
      // 履带滚动
      if (kind !== 'btr') {
        const ph = ((Math.floor(t * sp) * dir) % 3 + 3) % 3;
        c.fillStyle = '#34362a';
        for (let k = ph + 4; k < Ln - 5; k += 3) c.fillRect(x0 + 1 + k, L.yV - 1, 1, 1);
      }
      // 车长探出舱口；步战车和装甲车顶上坐着兵
      if (kind === 'tank') { if (i % 2 === 0) { R(c, Math.round(info.tx) - 1, info.top - 3, 3, 3, tint('#2a2a24', tod, 0.3)); P(c, Math.round(info.tx), info.top - 1, tint('#8a6a50', tod, 0.3)); } }
      else { rider(c, Math.round(info.tx) - dir * 5, info.top + (kind === 'btr' ? 3 : 0), tod, kind === 'bmp'); if (i % 2 === 0) rider(c, Math.round(info.tx) - dir * 11, info.top + 3, tod); }
      // 尾气
      const rear = dir > 0 ? x0 - 1 : x0 + Ln + 1;
      c.globalAlpha = o.halt ? 0 : tod === 'night' ? 0.15 : 0.3;
      for (let k = 0; k < 3; k++) { const d = ((t * 7 + k * 3) % 9); R(c, rear - dir * d, L.yV - 6 - d * 0.6, 2 + (d > 4 ? 1 : 0), 2, '#6a6a66'); }
      c.globalAlpha = 1;
      if (lights) { const fx = dir > 0 ? x0 + Ln - 4 : x0 + 3; R(c, fx, L.yV - 8, 1, 1, '#f4e0a0'); c.globalAlpha = 0.16; R(c, dir > 0 ? fx + 1 : fx - 12, L.yV - 8, 12, 3, '#f4e0a0'); c.globalAlpha = 1; }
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
   2. KREMLIN —— 从圣瓦西里大教堂一侧朝西北看红场边上的宫墙
   画面照这几张照片来：
   · 构图：苏联时期从大教堂门廊上拍的那一张——斯帕斯塔在左，塔前是门楼，宫墙向右后方退去，
     墙后是十四号楼（1991 年还在，2016 年拆除）和元老院的穹顶，穹顶上是苏联国旗；
   · 斯帕斯塔各层的比例：离得远的全身照片（星 / 尖顶 / 钟楼 / 钟 / 白石花边 / 塔身 / 门楼）；
     门洞上方原来放圣像的地方，苏联时期是一块抹平的白灰（圣像 2010 年才重新露出来）；
   · 穹顶和旗：1991 年俄新社的照片——浅灰绿色的金属穹顶，顶上一个带栏杆的白色顶座，旗杆立在上面；
   · 远处（宽画面）：从大教堂高处拍的红场——元老院塔、观礼台、列宁墓、尼古拉塔、军械库角塔、历史博物馆、国营百货商店的一角；
   · 夜景：1991 年 12 月 25 日降旗的电视画面——塔和旗被泛光灯照亮，穹顶是暗的。
   透视：相机高约 10 米，地平线在 yH；与宫墙平行的线都汇到 (vx, yH)。
   ================================================================ */
const KF = 195, KHC = 9.7; // 焦距（像素）、相机高度（米）
function kremLayout(w, h) {
  const wide = w > 200, ax = wide ? 66 : 32, yG = h - 29, yH = yG - 20;
  return { wide, ax, yG, yH, vx: ax + 215 };
}
/* 宫墙右段（门楼右边）在 x 处的透视比例：门楼右端 = 1，汇聚点 = 0 */
const kremK = (L, x) => Math.max(0, 1 - (x - (L.ax + 36)) / 179.5);
const kremWT = (L, x) => L.yH - 10.4 * kremK(L, x);   // 墙顶
const kremWB = (L, x) => L.yH + 19.4 * kremK(L, x);   // 墙脚
const kremY = (L, hgt, d) => L.yH - KF / d * (hgt - KHC); // 距离 d 米、高 hgt 米的一点在画面上的 y

/* 蓝云杉：窄圆锥，分层 */
function spruce(c, x, yB, hgt, hw, col) {
  hgt = Math.max(3, Math.round(hgt)); x = Math.round(x); yB = Math.round(yB);
  const cd = shade(col, 0.66), cl = shade(col, 1.3);
  for (let i = 0; i < hgt; i++) {
    const f = (i + 1) / hgt, ww = Math.max(0, Math.round(hw * f + (hgt > 8 && i % 4 === 3 ? 0.8 : 0) - 0.3));
    R(c, x - ww, yB - hgt + i, ww * 2 + 1, 1, hgt > 8 && i % 4 === 0 ? cd : col);
    if (ww > 0) P(c, x - ww, yB - hgt + i, cl);
    if (ww > 1) P(c, x + ww, yB - hgt + i, cd);
  }
  if (hgt > 10) P(c, x, yB, '#1a1410');
}
/* 燕尾形垛口：mw 垛口宽，gap 间距，mh 高 */
function merlons(c, x0, x1, yTop, mw, gap, mh, col, hi, sh) {
  for (let x = Math.round(x0); x + mw <= x1 + 0.5; x += mw + gap) {
    R(c, x, yTop - mh, mw, mh, col);
    if (mw >= 3) { P(c, x + (mw >> 1), yTop - mh, sh); P(c, x, yTop - mh, hi); }
    else if (hi) P(c, x, yTop - mh, hi);
  }
}

/* 斯帕斯塔（从东南方看，四分之三侧面：左边是朝南的一面，右边是朝红场的一面）。ax 中轴线，yG 门前的地面。
   从星尖往下：星 0–6、尖顶 6–35、钟楼 35–49、颈 49–56、钟 56–71、白石花边 71–84、塔身 84 以下，门楼的顶在 108。 */
function spasskaya(c, ax, yG, tod) {
  const night = isDark(tod), lit = night ? 0.55 : 0.04; // 夜里塔被泛光灯照亮
  const B = tint('#a4422f', tod, lit), Bs = tint('#813226', tod, lit * 0.85), Bd = tint('#5a221a', tod, lit * 0.6); // 砖：受光面 / 背光面 / 暗部
  const Bl = shade(B, 1.13);
  const Wt = tint('#dfd8c8', tod, lit), Ws = tint('#aaa293', tod, lit * 0.85);                                     // 白石
  const Au = tint('#d2aa42', tod, night ? 0.75 : 0.15);
  const Gr = tint('#34513f', tod, night ? 0.38 : 0), Grl = tint('#5e826a', tod, night ? 0.42 : 0), Grd = tint('#22362a', tod, night ? 0.3 : 0);
  const DK = tint('#170d0a', tod, 0.1), DIAL = tint('#14161c', tod, night ? 0.5 : 0);
  const T = yG - 146, cx = ax + 2;
  const xL = ax - 23, xR = ax + 21;

  // ---- 塔身 ----
  const yb = T + 84;
  R(c, xL, yb, cx - xL, yG - yb, B); R(c, cx, yb, xR - cx + 1, yG - yb, Bs);
  R(c, xL, yb, 1, yG - yb, Bl); R(c, cx, yb, 1, yG - yb, Bd); R(c, xR, yb, 1, yG - yb, Bd);
  for (let y = yb + 3; y < yG - 1; y += 3) for (let x = xL + 2 + ((y / 3) & 1) * 3; x < xR - 1; x += 7) P(c, x, y, x < cx ? shade(B, 0.88) : shade(Bs, 0.86)); // 砖缝
  R(c, xL - 1, yb + 3, cx - xL + 1, 1, Wt); R(c, cx, yb + 3, xR - cx + 2, 1, Ws); R(c, xL, yb + 4, xR - xL + 1, 1, Bd);                   // 花边下面的线脚
  R(c, xL - 1, yb + 19, cx - xL + 1, 1, Wt); R(c, cx, yb + 19, xR - cx + 2, 1, Ws);                                                       // 塔身中部的腰线
  [[xL + 6, 0], [xL + 17, 0], [cx + 5, 1], [cx + 13, 1]].forEach(([x, s]) => { R(c, x, yb + 8, 2, 6, DK); R(c, x, yb + 7, 2, 1, s ? Ws : Wt); R(c, x, yb + 14, 2, 1, s ? Ws : Wt); }); // 上排长窗
  [[xL + 6, 0], [xL + 17, 0]].forEach(([x]) => { R(c, x, yb + 24, 2, 5, DK); R(c, x, yb + 23, 2, 1, Wt); });                              // 下排窗（朝红场那一面被门楼挡住）
  R(c, xL + 11, yb + 36, 3, 6, DK); R(c, xL + 10, yb + 35, 5, 1, Wt);

  // ---- 白石花边：一圈连拱，上面是小尖塔；四角是带金顶的角塔 ----
  const yl = T + 71;
  R(c, xL - 1, yl + 5, cx - xL + 1, 8, Wt); R(c, cx, yl + 5, xR - cx + 2, 8, Ws);
  for (let x = xL; x < xR; x += 3) { if (Math.abs(x - cx) < 2) continue; R(c, x + 1, yl + 7, 2, 5, x < cx ? Bs : Bd); P(c, x + 1, yl + 7, x < cx ? Wt : Ws); } // 拱里露出后面的砖
  for (let x = xL + 3; x < xR - 2; x += 6) { const col = x < cx ? Wt : Ws; R(c, x, yl + 2, 1, 3, col); P(c, x, yl + 1, Au); }                                  // 小尖塔
  R(c, xL - 1, yl + 12, xR - xL + 3, 1, Ws); R(c, xL - 1, yl + 13, xR - xL + 3, 1, Bd);
  [[xL - 1, Wt], [cx - 1, Wt], [xR - 1, Ws]].forEach(([x, col]) => {                                                                                             // 角塔
    R(c, x, yl + 1, 3, 12, col); R(c, x + 2, yl + 1, 1, 12, Ws); P(c, x + 1, yl + 5, DK); P(c, x + 1, yl + 8, DK);
    R(c, x, yl - 1, 3, 2, col); R(c, x + 1, yl - 5, 1, 4, col); P(c, x + 1, yl - 6, Au); P(c, x, yl, Ws);
  });

  // ---- 钟：两面都看得见（黑底、金边、金字） ----
  const yc = T + 56, cl0 = ax - 13, cr0 = ax + 12;
  R(c, cl0, yc, cx - cl0, 15, B); R(c, cx, yc, cr0 - cx + 1, 15, Bs);
  R(c, cl0, yc, 1, 15, Wt); R(c, cx, yc, 1, 15, Ws); R(c, cr0, yc, 1, 15, Ws);
  R(c, cl0 - 1, yc, cx - cl0 + 1, 1, Wt); R(c, cx, yc, cr0 - cx + 2, 1, Ws); R(c, cl0, yc + 1, cr0 - cl0 + 1, 1, Bd);
  const hand = tod === 'day' ? [1, -2] : tod === 'night' ? [3, 0] : [0, 3]; // 时针：白天指一点，夜里指三点，清晨和傍晚指六点
  [[ax - 6, 5, 0], [ax + 7, 4, 1]].forEach(([mx, rx, s]) => {
    const my = yc + 8;
    fillEllipse(c, mx, my, rx, 6, Au); fillEllipse(c, mx, my, rx - 1, 5, DIAL);
    P(c, mx, my - 4, Au); P(c, mx, my + 4, Au); P(c, mx - rx + 2, my, Au); P(c, mx + rx - 2, my, Au);
    line(c, mx, my, mx, my - 4, Au); line(c, mx, my, mx + Math.round(hand[0] * (s ? 0.7 : 1)), my + hand[1], Au);
    if (night) { c.globalAlpha = 0.1; fillEllipse(c, mx, my, rx, 6, '#ffe0a0'); c.globalAlpha = 1; }
  });

  // ---- 颈：钟楼下面一圈白石花饰 ----
  const yn = T + 49;
  R(c, ax - 10, yn, 21, 7, B); R(c, cx, yn, ax + 10 - cx + 1, 7, Bs);
  for (let x = ax - 10; x <= ax + 10; x += 2) R(c, x, yn + 2, 1, 4, x < cx ? Wt : Ws);
  R(c, ax - 11, yn + 1, 23, 1, Wt); R(c, cx, yn + 1, ax + 12 - cx, 1, Ws);
  for (let x = ax - 10; x <= ax + 10; x += 4) { R(c, x, yn - 2, 1, 3, x < cx ? Wt : Ws); }   // 小尖塔

  // ---- 钟楼：八角，四面敞开的拱 ----
  const ybf = T + 35;
  [[ax - 9, 5, B], [ax - 4, 5, shade(B, 0.94)], [ax + 1, 5, Bs], [ax + 6, 4, Bd]].forEach(([x, ww, col], i) => {
    R(c, x, ybf, ww, 14, col);
    R(c, x + 1, ybf + 4, ww - 2, 8, DK); P(c, x + 1 + ((ww - 2) >> 1), ybf + 3, DK);
    P(c, x + 1 + ((ww - 2) >> 1), ybf + 7, Au);                                    // 钟
    R(c, x, ybf, 1, 14, i < 2 ? Wt : Ws);
  });
  R(c, ax + 9, ybf, 1, 14, Ws);
  R(c, ax - 10, ybf + 13, 21, 1, Ws); R(c, ax - 10, ybf, 21, 1, Wt); R(c, cx, ybf, ax + 10 - cx + 1, 1, Ws);
  for (let x = ax - 9; x <= ax + 9; x += 3) { P(c, x, ybf - 1, x < cx ? Wt : Ws); if ((x - ax + 9) % 6 === 0) P(c, x, ybf - 2, x < cx ? Wt : Ws); } // 尖顶根部的一圈小山花

  // ---- 尖顶：绿瓦，棱上包着白石 ----
  const yt = T + 7;
  for (let y = yt; y < ybf - 1; y++) {
    const hw = Math.round(6 * (y - yt) / (ybf - 2 - yt));
    for (let x = -hw; x <= hw; x++) P(c, ax + x, y, x < -hw * 0.3 ? Gr : x < hw * 0.35 ? shade(Gr, 0.86) : Grd);
    P(c, ax - hw, y, Grl); if (hw > 1) P(c, ax - Math.round(hw * 0.3), y, Grl); if (hw > 2) P(c, ax + Math.round(hw * 0.4), y, shade(Grl, 0.7));
  }
  [[-2, 12], [1, 12], [-3, 20], [0, 20], [3, 20]].forEach(([dx, dy]) => { P(c, ax + dx, yt + dy, Au); P(c, ax + dx, yt + dy + 1, DK); }); // 老虎窗
  R(c, ax - 1, yt + 4, 3, 1, Au);
  R(c, ax, T + 5, 1, 3, Au);
  return { sx: ax, sy: T };
}
/* 塔前的门楼（отводная стрельница）和门口的警卫室 */
function spasBarbican(c, ax, yG, tod) {
  const night = isDark(tod), lit = night ? 0.55 : 0.04;
  const B = tint('#a4422f', tod, lit), Bs = tint('#813226', tod, lit * 0.85), Bd = tint('#5a221a', tod, lit * 0.6), Bl = shade(B, 1.13);
  const Wt = tint('#dfd8c8', tod, lit), Ws = tint('#aaa293', tod, lit * 0.85);
  const DK = tint('#120a08', tod, 0.05);
  const T = yG - 146, yt = T + 108, x0 = ax + 3, xc = ax + 20, x1 = ax + 36;
  R(c, x0, yt, xc - x0, yG - yt, B); R(c, xc, yt, x1 - xc + 1, yG - yt, Bs);
  R(c, x0, yt, 1, yG - yt, Bl); R(c, xc, yt, 1, yG - yt, Bd); R(c, x1, yt, 1, yG - yt, Bd);
  for (let y = yt + 9; y < yG - 1; y += 3) for (let x = x0 + 2 + ((y / 3) & 1) * 3; x < x1 - 1; x += 7) P(c, x, y, x < xc ? shade(B, 0.88) : shade(Bs, 0.86));
  // 垛口（顶上压着白石）和下面的线脚
  for (let x = x0; x + 2 <= x1; x += 3) { const s = x >= xc; R(c, x, yt - 5, 2, 5, s ? Bs : B); R(c, x, yt - 6, 2, 1, s ? Ws : Wt); }
  R(c, x0 - 1, yt, xc - x0 + 1, 1, Wt); R(c, xc, yt, x1 - xc + 2, 1, Ws); R(c, x0, yt + 1, x1 - x0 + 1, 1, Bd);
  for (let x = x0 + 1; x < x1; x += 2) P(c, x, yt + 3, x < xc ? Wt : Ws);     // 一排小齿
  R(c, x0, yt + 6, xc - x0, 1, Wt); R(c, xc, yt + 6, x1 - xc + 1, 1, Ws);
  // 朝红场的一面：白灰抹平的圣像龛、白石门框、门洞
  const gx = ax + 23;
  R(c, gx + 1, yt + 10, 4, 6, Ws); R(c, gx + 1, yt + 10, 4, 1, Wt); R(c, gx + 2, yt + 11, 2, 4, tint('#c9c2b2', tod, lit));
  R(c, xc + 1, yt + 19, x1 - xc - 1, 1, Ws);
  R(c, gx - 1, yt + 21, 8, yG - yt - 21, Ws); R(c, gx, yt + 20, 6, 1, Ws);
  R(c, gx, yt + 22, 6, yG - yt - 22, DK); P(c, gx, yt + 22, Ws); P(c, gx + 5, yt + 22, Ws);
  R(c, gx + 2, yG - 9, 2, 9, tint('#3a2c22', tod, night ? 0.5 : 0.2));        // 门洞尽头透进来的一点光
  R(c, xc + 1, yG - 10, 2, 10, Wt); R(c, gx + 7, yG - 10, 3, 10, Ws); R(c, xc + 1, yG - 11, 3, 1, Wt); R(c, gx + 7, yG - 11, 4, 1, Ws); // 两侧的白石座
  P(c, xc + 3, yt + 14, DK); P(c, x1 - 3, yt + 14, DK);
  if (night) { P(c, gx - 2, yt + 25, '#ffd890'); P(c, gx + 8, yt + 25, '#ffd890'); }
  // 朝南的一面前头：警卫室（矮的砖房，白窗框）
  const hy = yG - 13;
  R(c, x0 - 1, hy, xc - x0 + 1, 13, shade(B, 0.95)); R(c, x0 - 2, hy - 1, xc - x0 + 3, 1, Wt); R(c, x0 - 1, hy, xc - x0 + 1, 1, Bd);
  for (let x = x0 + 2; x < xc - 3; x += 5) { R(c, x, hy + 4, 3, 5, Wt); R(c, x + 1, hy + 5, 1, 3, night ? '#d8a850' : GLASS[tod]); }
  P(c, x0 + 6, yt + 13, DK); P(c, x0 + 11, yt + 13, DK);
}
/* 沙皇塔：坐在宫墙上的小塔，四根瓶形的白柱托着一个八角尖顶（只在宽画面的左边露出一点） */
function tsarskaya(c, x, yW, k, tod) {
  const night = isDark(tod), lit = night ? 0.5 : 0.04;
  const B = tint('#a4422f', tod, lit), Wt = tint('#dfd8c8', tod, lit), Ws = tint('#aaa293', tod, lit * 0.85), Au = tint('#d2aa42', tod, night ? 0.7 : 0.15);
  const Gr = tint('#34513f', tod, night ? 0.38 : 0), Grl = tint('#5e826a', tod, night ? 0.42 : 0);
  const S = v => Math.round(v * k);
  R(c, x - S(7), yW - S(6), S(14), S(6), B); R(c, x - S(8), yW - S(7), S(16), 1, Wt);
  [-6, -2, 2, 6].forEach(dx => { R(c, x + S(dx) - 1, yW - S(19), 2, S(12), dx > 0 ? Ws : Wt); P(c, x + S(dx) - 1, yW - S(13), Ws); });
  R(c, x - S(8), yW - S(21), S(16), 2, Wt); R(c, x - S(7), yW - S(19), S(14), 1, Ws);
  for (let dx = -6; dx <= 6; dx += 4) P(c, x + S(dx), yW - S(22) - 1, Wt);
  const yt = yW - S(40), yb = yW - S(21);
  for (let y = yt; y < yb; y++) { const hw = Math.round(S(7) * (y - yt) / (yb - yt)); R(c, x - hw, y, hw * 2 + 1, 1, Gr); P(c, x - hw, y, Grl); }
  P(c, x, yt - 1, Au); P(c, x, yt - 2, Au); P(c, x + 1, yt - 2, Au);
}

Art.scene('kremlin', {
  base(c, w, h, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = kremLayout(w, h), ax = L.ax, r = rng(5);
    skyBand(c, w, L.yH + 4, tod, 21);
    const lit = night ? 0.5 : 0.04;
    const B = tint('#a4422f', tod, lit), Bs = tint('#7a2f24', tod, night ? 0.42 : 0.03), Bd = shade(Bs, 0.72);
    const Wt = tint('#dfd8c8', tod, night ? 0.35 : 0), Ws = shade(Wt, 0.8);
    const Au = tint('#d2aa42', tod, night ? 0.6 : 0.15);
    const far = (col, f) => mix(tint(col, tod, night ? 0.06 : 0), skyAt(SKY[tod] || SKY.day, 1), night ? f * 0.6 : f); // 远处的东西蒙一层天色；夜里没有灯照着

    /* ---------- 墙后面：十四号楼、元老院、穹顶 ---------- */
    const Y = tint('#d7b65f', tod, night ? 0.3 : 0), Yd = shade(Y, 0.8), Yw = tint('#ece6d2', tod, night ? 0.3 : 0);
    const roofY = x => L.yH - 24 * (1 - (x - (ax + 21)) / 210);
    const bx1 = Math.min(w, ax + 119);
    for (let x = ax + 22; x < bx1; x++) {
      const yt = Math.round(roofY(x)), yb = Math.round(kremWT(L, Math.max(x, ax + 36))) + 1, i = x - ax - 22;
      const far2 = x > ax + 80; // 过了穹顶以后是元老院自己的立面，更远，柱子更密
      R(c, x, yt, 1, yb - yt, i % (far2 ? 2 : 3) === 0 ? Yw : Y);
      P(c, x, yt, Yw); P(c, x, yt - 1, tint('#6a7466', tod, night ? 0.2 : 0));              // 檐口、屋面
      if (i % (far2 ? 2 : 3) !== 0) {
        const hh = yb - yt, lw = night && r() < 0.16;
        if (hh > 6) P(c, x, yt + 3, lw ? '#e8c070' : GLASS[tod]);
        if (hh > 9) P(c, x, yt + 7, night && r() < 0.12 ? '#e8c070' : GLASS[tod]);
        if (hh > 12) P(c, x, yt + 10, GLASS[tod]);
      }
    }
    // 穹顶：浅灰绿色的金属皮，下面是白色的鼓座
    const dx = ax + 89, dTop = L.yH - 29, dB = dTop + 9;
    const D = tint('#8fb0a4', tod, night ? 0.1 : 0), Dl = tint('#bcd4c8', tod, night ? 0.12 : 0), Dd = tint('#67877d', tod, night ? 0.08 : 0);
    if (dx - 14 < w) {
      R(c, dx - 12, dB, 25, 6, Yw); R(c, dx - 13, dB, 27, 1, Wt); R(c, dx - 13, dB + 5, 27, 1, Ws);
      for (let x = dx - 11; x <= dx + 11; x += 2) R(c, x, dB + 1, 1, 4, x > dx + 4 ? Ws : tint('#cfc8b4', tod, night ? 0.3 : 0));
      for (let x = dx - 10; x <= dx + 10; x += 4) P(c, x, dB + 3, GLASS[tod]);
      for (let j = 0; j <= 9; j++) {
        const hw = Math.round(12 * Math.sqrt(1 - (j / 9.6) * (j / 9.6)));
        for (let x = -hw; x <= hw; x++) P(c, dx + x, dB - 1 - j, x < -hw * 0.45 ? Dl : x < hw * 0.5 ? D : Dd);
      }
      [-7, -2, 3, 8].forEach(rx => { for (let j = 0; j <= 7; j++) P(c, dx + Math.round(rx * Math.sqrt(1 - (j / 9.6) * (j / 9.6))), dB - 1 - j, shade(D, 0.84)); }); // 肋
      R(c, dx - 2, dTop - 2, 5, 2, Wt); R(c, dx - 3, dTop - 3, 7, 1, tint('#8a8a84', tod, 0.4)); R(c, dx + 1, dTop - 2, 2, 2, Ws);                                  // 顶座和栏杆
      R(c, dx, dTop - 13, 1, 10, tint('#a8a8a0', tod, 0.55)); P(c, dx, dTop - 14, Au);                                                                              // 旗杆
    }

    /* ---------- 宽画面：广场北头 ---------- */
    if (L.wide) {
      // 国际旅行社饭店的板楼（1970 年建成，2002 年拆除），在博物馆后面露出一截
      const hz = far('#7a828c', 0.5);
      R(c, ax + 180, L.yH - 28, 6, 22, hz); for (let y = L.yH - 26; y < L.yH - 8; y += 2) R(c, ax + 180, y, 6, 1, shade(hz, 0.88));
      for (let x = ax + 124; x < ax + 149; x++) { // 军械库：墙后面一长条黄色的楼，灰绿色的屋顶
        const yt = Math.round(L.yH - 9 + (x - ax - 124) * 0.07);
        R(c, x, yt, 1, 8, far(x % 3 === 0 ? '#e6dfca' : '#d2b25e', 0.3)); P(c, x, yt - 1, far('#6a7466', 0.3)); if (x % 3 === 1) P(c, x, yt + 2, far('#3a3e44', 0.3));
      }
      for (let x = ax + 164; x < ax + 176; x += 6) R(c, x, L.yH - 6, 5, 8, far('#8a8478', 0.5)); // 更远的房子
      // 尼古拉塔：下半截砖，上半截白石的哥特式八角楼，细长的尖顶，顶上是红星
      const nx = ax + 151, NB = far('#9a3e2e', 0.22), NW = far('#d8d0c0', 0.2), NG = far('#3a5646', 0.25);
      R(c, nx - 3, L.yH - 12, 7, 14, NB); R(c, nx + 2, L.yH - 12, 2, 14, shade(NB, 0.8)); R(c, nx - 4, L.yH - 13, 9, 1, NW);
      R(c, nx - 2, L.yH - 19, 5, 6, NW); R(c, nx + 1, L.yH - 19, 2, 6, shade(NW, 0.8)); P(c, nx - 1, L.yH - 17, NB); P(c, nx, L.yH - 16, NB);
      [-3, 3].forEach(d => { R(c, nx + d, L.yH - 16, 1, 3, NW); P(c, nx + d, L.yH - 17, NW); });
      for (let y = L.yH - 31; y < L.yH - 19; y++) { const hw = (y - (L.yH - 31)) / 12 * 2.2; R(c, Math.round(nx - hw), y, Math.round(hw * 2) + 1, 1, NG); if (hw > 1) P(c, Math.round(nx - hw), y, NW); }
      P(c, nx, L.yH - 33, '#d83020'); R(c, nx - 1, L.yH - 32, 3, 1, '#c82818'); // 顶上的红星
      // 军械库角塔：圆塔，绿色尖顶
      const qx = ax + 161;
      R(c, qx - 3, L.yH - 9, 7, 12, far('#903a2c', 0.28)); R(c, qx + 2, L.yH - 9, 2, 12, far('#6c2a20', 0.28)); R(c, qx - 4, L.yH - 10, 9, 1, far('#c8c0b0', 0.25));
      for (let y = L.yH - 22; y < L.yH - 10; y++) { const hw = (y - (L.yH - 22)) / 12 * 3.4; R(c, Math.round(qx - hw), y, Math.round(hw * 2) + 1, 1, far('#3a5646', 0.3)); }
      P(c, qx, L.yH - 23, Au);
      // 历史博物馆：暗红色的砖楼，白铁皮的尖顶
      const mx0 = ax + 177, MB = far('#7c2f25', 0.22), MBd = far('#5c2018', 0.22), MR = far('#c9c9c0', 0.15), MRd = far('#9a9a94', 0.15);
      R(c, mx0, L.yH - 9, 28, 14, MB); R(c, mx0 + 20, L.yH - 9, 8, 14, MBd);
      R(c, mx0 + 8, L.yH - 13, 12, 5, MB); R(c, mx0 + 8, L.yH - 14, 12, 1, MR);
      for (let x = mx0 + 2; x < mx0 + 27; x += 3) { P(c, x, L.yH - 5, MBd); P(c, x, L.yH - 1, MBd); P(c, x, L.yH - 7, far('#d0c8b8', 0.3)); }
      [[6, 26, 3], [20, 26, 3], [1, 17, 2], [26, 17, 2], [13, 20, 2]].forEach(([dx2, tip, bw]) => {
        const tx = mx0 + dx2, base = L.yH - (tip > 20 ? 12 : 9);
        R(c, tx - bw, base, bw * 2 + 1, L.yH - 9 - base + 1, MB); R(c, tx + 1, base, bw, L.yH - 9 - base + 1, MBd);
        for (let y = L.yH - tip; y < base; y++) { const hw = (y - (L.yH - tip)) / (base - (L.yH - tip)) * bw; R(c, Math.round(tx - hw), y, Math.round(hw * 2) + 1, 1, MR); if (hw > 0.8) P(c, Math.round(tx + hw), y, MRd); }
        P(c, tx, L.yH - tip - 1, MRd);
      });
      // 博物馆右边：原市杜马（当时的列宁博物馆）的一角、尼古拉街口，画面最右是国营百货商店的北端
      R(c, ax + 207, L.yH - 6, 10, 11, far('#84342a', 0.3)); R(c, ax + 207, L.yH - 7, 10, 1, far('#b0a898', 0.3));
      R(c, ax + 219, L.yH - 8, 14, 13, far('#b8b0a0', 0.35)); for (let x = ax + 220; x < ax + 232; x += 2) R(c, x, L.yH - 6, 1, 8, far('#7a7468', 0.4));
      const G0 = ax + 233, GC = far('#c9c0aa', 0.22), GCd = far('#9a927e', 0.22), GR = far('#7a8478', 0.25);
      for (let x = G0; x < w; x++) {
        const z = KF * 30 / (x - L.vx), yt = Math.round(L.yH - KF / z * 14.3), yb = Math.round(L.yH + KF / z * KHC);
        R(c, x, yt, 1, yb - yt + 1, (x - G0) % 4 === 0 ? GCd : GC); P(c, x, yt - 1, GR); P(c, x, yt - 2, GR);
        if ((x - G0) % 4 === 2) for (let y = yt + 3; y < yb - 2; y += Math.max(3, Math.round((yb - yt) / 4))) R(c, x, y, 1, 2, far('#5a544a', 0.3));
      }
      for (let x = G0 + 10; x < w; x += 18) { const z = KF * 30 / (x - L.vx), yt = Math.round(L.yH - KF / z * 14.3); R(c, x - 1, yt - 5, 3, 4, GC); P(c, x, yt - 7, GR); P(c, x, yt - 6, GR); } // 屋顶上的小塔
    }

    /* ---------- 宫墙（门楼右边，向右后方退去） ---------- */
    const wx1 = L.wide ? ax + 158 : w;
    for (let x = ax + 37; x < wx1; x++) {
      const yt = Math.round(kremWT(L, x)), yb = Math.round(kremWB(L, x));
      R(c, x, yt, 1, yb - yt + 1, Bs);
      P(c, x, yt, Bd); if (yb - yt > 12) P(c, x, yt + 3, shade(Bs, 0.86));
    }
    for (let x = ax + 37; x < wx1;) { // 垛口：近处两像素宽，远处一像素
      const k = kremK(L, x), mw = k > 0.62 ? 2 : 1, mh = k > 0.8 ? 3 : k > 0.5 ? 2 : 1, yt = Math.round(kremWT(L, x));
      R(c, x, yt - mh, mw, mh, Bs); P(c, x, yt - mh, shade(Bs, 1.15));
      x += mw + 1;
    }
    for (let i = 0; i < (wx1 - ax - 37) * 5; i++) { const x = ax + 37 + Math.floor(r() * (wx1 - ax - 37)), yt = kremWT(L, x), yb = kremWB(L, x); P(c, x, yt + 4 + r() * Math.max(1, yb - yt - 5), shade(Bs, r() < 0.5 ? 0.88 : 1.08)); }
    // 元老院塔：墙上的方塔，绿色尖顶，顶上是镀金的风向标（没有红星）
    const sx = ax + 122;
    if (sx + 5 < w + 6) {
      const sT = Math.round(kremY(L, 21.5, 190)), sTip = Math.round(kremY(L, 33, 190)), sB = Math.round(kremWB(L, sx));
      const SB = tint('#9a3e2e', tod, night ? 0.5 : 0.04), SBs = tint('#74291f', tod, night ? 0.42 : 0.03);
      R(c, sx - 4, sT, 5, sB - sT, SB); R(c, sx + 1, sT, 4, sB - sT, SBs);
      R(c, sx - 5, sT, 11, 1, Wt); R(c, sx - 4, sT + 5, 9, 1, Ws);
      P(c, sx - 2, sT + 2, '#140a08'); P(c, sx + 2, sT + 2, '#140a08'); P(c, sx - 2, sT + 3, '#140a08'); P(c, sx + 2, sT + 3, '#140a08');
      const SG = tint('#34513f', tod, night ? 0.35 : 0);
      for (let y = sTip; y < sT; y++) { const hw = (y - sTip) / (sT - sTip) * 4.4; R(c, Math.round(sx - hw), y, Math.round(hw * 2) + 1, 1, SG); if (hw > 1) P(c, Math.round(sx - hw), y, shade(SG, 1.45)); }
      P(c, sx, sTip - 1, Au); P(c, sx + 1, sTip - 1, Au);
    }

    /* ---------- 地面 ---------- */
    const gr = tint('#5d5c60', tod, night ? 0.14 : 0), gl = shade(gr, 1.12), gd = shade(gr, 0.84);
    for (let x = 0; x < w; x++) {
      let y0;
      if (x < ax - 23) y0 = L.yG + 2; else if (x <= ax + 36) y0 = L.yG; else if (x < wx1) y0 = Math.round(kremWB(L, x)) + 1; else y0 = L.yH + 5;
      R(c, x, y0, 1, h - y0, gr);
    }
    for (let y = L.yH + 6, k = 0; y < h; y += 2 + (k >> 1), k++) { c.globalAlpha = 0.5; R(c, 0, y, w, 1, gd); c.globalAlpha = 1; for (let x = (k * 7) % 11; x < w; x += 7 + k * 2) P(c, x, y - 1, gl); } // 石块路面
    [[-60, h], [40, h], [150, h]].forEach(([bx, by]) => { c.globalAlpha = 0.1; line(c, L.vx, L.yH + 5, ax + bx, by, tint('#d8d4c8', tod, 0.2)); c.globalAlpha = 1; });                             // 阅兵用的白线，朝汇聚点
    // 墙脚的草地
    const lawn = tint('#3c5236', tod, night ? 0.12 : 0);
    for (let x = ax + 37; x < Math.min(wx1, ax + 110); x++) { const yb = Math.round(kremWB(L, x)); R(c, x, yb - 1, 1, Math.max(1, Math.round(3 * kremK(L, x))), lawn); }

    /* ---------- 墙前：蓝云杉、观礼台、列宁墓 ---------- */
    const SP = tint('#2c4a44', tod, night ? 0.2 : 0);
    if (L.wide) {
      const mxc = ax + 151, mT = Math.round(kremY(L, 12, 186)), mB = Math.round(L.yH + KF / 186 * KHC);
      const TR = tint('#8c8c8a', tod, night ? 0.25 : 0);
      R(c, ax + 96, mB - 3, 38, 3, TR); R(c, ax + 96, mB - 3, 38, 1, shade(TR, 1.2)); for (let x = ax + 98; x < ax + 134; x += 4) P(c, x, mB - 2, shade(TR, 0.75));   // 观礼台
      R(c, mxc + 16, mB - 2, 18, 2, TR); R(c, mxc + 16, mB - 2, 18, 1, shade(TR, 1.2));
      for (let x = ax + 92; x < ax + 136; x += 5) spruce(c, x, mB - 3, 9 - (x - ax - 92) / 14, 1.6, SP);
      for (let x = mxc + 17; x < mxc + 34; x += 5) spruce(c, x, mB - 2, 6, 1.3, SP);
      const MA = tint('#74302a', tod, night ? 0.35 : 0), MAd = shade(MA, 0.72), MK = tint('#231f27', tod, night ? 0.3 : 0);
      R(c, mxc - 12, mB - 4, 25, 4, MA); R(c, mxc - 12, mB - 4, 25, 1, shade(MA, 1.2)); R(c, mxc + 5, mB - 4, 8, 4, MAd); R(c, mxc - 12, mB - 2, 25, 1, MK);
      R(c, mxc - 9, mB - 8, 19, 4, MA); R(c, mxc + 4, mB - 8, 6, 4, MAd); R(c, mxc - 9, mB - 6, 19, 1, MK);
      R(c, mxc - 6, mB - 11, 13, 3, MA); R(c, mxc + 3, mB - 11, 4, 3, MAd);
      R(c, mxc - 4, mT, 9, mB - 11 - mT, MK); R(c, mxc - 5, mT - 1, 11, 1, MA); for (let x = mxc - 4; x <= mxc + 4; x += 2) P(c, x, mT + 1, MA);
      R(c, mxc - 1, mB - 3, 2, 3, '#060404');
      spruce(c, mxc - 15, mB, 8, 1.6, SP); spruce(c, mxc + 15, mB, 8, 1.6, SP);
    }
    for (let x = ax + 44; x < Math.min(w + 4, ax + (L.wide ? 92 : 140));) {
      const k = kremK(L, x);
      spruce(c, x, kremWB(L, x) + 1, 25 * k, 4.4 * k, SP);
      x += Math.max(3, Math.round(9.5 * k));
    }
    // 路灯（高杆，弯臂）
    const lpx = ax + 60, lpc = tint('#5a5c5e', tod, 0.4), lpB = Math.round(kremWB(L, lpx)) + 2;
    R(c, lpx, lpB - 27, 1, 27, lpc); line(c, lpx, lpB - 27, lpx - 5, lpB - 30, lpc); R(c, lpx - 8, lpB - 30, 3, 1, tod === 'day' ? '#b8b8b0' : '#ffe6a8');

    /* ---------- 宫墙左段（比塔离得近）、斯帕斯塔、门楼 ---------- */
    const lx1 = ax - 23;
    for (let x = 0; x < lx1; x++) {
      const dd = lx1 - x, yt = Math.round(L.yH - 11 - dd * 0.075), yb = L.yG + 2 + Math.round(dd * 0.14);
      R(c, x, yt, 1, yb - yt, B); P(c, x, yt, shade(B, 0.8)); P(c, x, yt + 4, shade(B, 0.9));
    }
    for (let x = lx1 - 4; x > -4; x -= 5) { const dd = lx1 - x, yt = Math.round(L.yH - 11 - dd * 0.075); R(c, x, yt - 4, 3, 4, B); P(c, x + 1, yt - 4, '#1a0e0b'); P(c, x, yt - 4, shade(B, 1.15)); }
    for (let i = 0; i < lx1 * 4; i++) P(c, r() * lx1, L.yH - 6 + r() * 24, shade(B, r() < 0.5 ? 0.87 : 1.08));
    if (L.wide) {
      tsarskaya(c, 5, Math.round(L.yH - 11 - (lx1 - 5) * 0.075) - 1, 1.15, tod);
      const lw2 = tint('#3c5236', tod, night ? 0.12 : 0);
      for (let x = 0; x < lx1; x++) R(c, x, L.yG + 2 + Math.round((lx1 - x) * 0.14) - 2, 1, 3, lw2);
      spruce(c, 26, L.yG + 6, 30, 5, SP);
    }
    spasskaya(c, ax, L.yG, tod);
    spasBarbican(c, ax, L.yG, tod);
    spruce(c, ax + 50, L.yG + 10, 31, 5.4, tint('#274440', tod, night ? 0.16 : 0)); // 门右边离相机最近的那一棵

    /* ---------- 夜间泛光 ---------- */
    if (night) {
      glow(c, ax, L.yG + 2, 34, 9, '#f0a070', 0.06);
      for (let x = ax + 44; x < wx1; x += 22) glow(c, x, kremWB(L, x), 12 * kremK(L, x) + 4, 5, '#f0a070', 0.04);
      glow(c, lpx - 7, lpB - 28, 9, 7, '#ffe0a0', 0.1);
    }
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = kremLayout(w, h);
    // 红星（红宝石玻璃，里面的灯昼夜都亮）
    const sx = L.ax, sy = L.yG - 146 - 2;
    const k = 0.5 + 0.5 * Math.sin(t * 1.7);
    c.globalAlpha = (night ? 0.06 : 0.03) + k * (night ? 0.06 : 0.02); fillEllipse(c, sx, sy + 3, 8 + k, 7 + k, '#ff3018');
    c.globalAlpha = (night ? 0.12 : 0.05) + k * 0.08; fillEllipse(c, sx, sy + 3, 5, 5, '#ff5028');
    c.globalAlpha = 1;
    star5(c, sx - 3, sy, mix('#c01c10', '#ff5030', k), mix('#ff6040', '#ffb080', k));
    // 穹顶上的国旗（比例 1:2；夜里有灯照着）
    const dx = L.ax + 89, dTop = L.yH - 29;
    if (dx < w) {
      if (night) { c.globalAlpha = 0.1; fillEllipse(c, dx + 4, dTop - 11, 8, 5, '#ffb090'); c.globalAlpha = 1; }
      Hh.flag(c, dx + 1, dTop - 13, 'ussr', t, 8, 4);
    }
  },
});

/* ================================================================
   3. LUBYANKA —— 克格勃大楼与“铁人费利克斯”
   照片依据：
   · 大楼正立面：1978 年的彩色照片和两半合成一体（1983 年）以后的正面照片——底下两层是深灰色的花岗岩，
     上面是黄色的墙面、粉红色的线脚；三层是一排拱窗；正中是两层高的柱廊，下面是深色石头的门套、金色的门，
     门楣上有苏联国徽；屋顶正中是带钟的小山花；两端各有一个略微凸出、顶上带小山花的角楼。立面的宽约是高的两倍半。
   · 纪念像：铜像立在圆柱形的深灰色花岗岩基座上，基座正面有一枚铜盾徽，底下是圆形的台基，四周是草地。
   · crane：1991 年 8 月 22 日深夜的照片——两台黄色的汽车吊从左右两边架起吊臂，钢索套在铜像身上；
     左边还有一台带工作斗的升降车，工人站在斗里；圆基座的下半截被泼了红漆、写了字；四周是橙黄色的路灯。
   ================================================================ */
function lubLayout(w, h) {
  return { yT: Math.round(h * 0.2), yB: Math.round(h * 0.63), cx: Math.round(w / 2), yP: Math.round(h * 0.86), pTop: Math.round(h * 0.64), fw: 195 };
}
/* 大楼正立面：39 个开间，每个开间 5 像素。x0 = 立面左端 */
function kgbFacade(c, x0, L, tod, r, bright) {
  const night = isDark(tod), b = night ? bright : 0;
  const Y = tint('#d6bb78', tod, b), Yl = shade(Y, 1.08), Yd = shade(Y, 0.8), Ydd = shade(Y, 0.62);
  const Pk = tint('#bf8566', tod, b), Wh = tint('#e9e1cc', tod, b);
  const G = tint('#585c64', tod, night ? b * 0.8 : 0), Gd = shade(G, 0.7), Gl = shade(G, 1.25);
  const yT = L.yT, yB = L.yB, FW = L.fw, mx = x0 + 97, gl = GLASS[tod], litP = night ? 0.07 : LITP[tod] * 0.5;
  const sect = i => (i < 3 || i > 35 ? 1 : i >= 16 && i <= 22 ? 2 : 0); // 1 = 角楼，2 = 正中，0 = 两翼
  // 屋顶上钟后面的顶楼
  R(c, x0 + 80, yT - 5, 35, 5, Yd); R(c, x0 + 80, yT - 5, 35, 1, Y);
  // 墙面
  R(c, x0, yT, FW, 58, Y);
  for (let i = 0; i < 39; i++) if (sect(i)) R(c, x0 + i * 5, yT, 5, 58, Yl);
  [3, 16, 23, 36].forEach(i => R(c, x0 + i * 5 - 1, yT + 3, 1, 55, i === 3 || i === 23 ? Yd : Wh)); // 凸出部分的边
  // 檐口、线脚
  R(c, x0 - 1, yT, FW + 2, 1, Wh); R(c, x0, yT + 1, FW, 2, Y);
  R(c, x0 - 1, yT + 3, FW + 2, 1, Wh); R(c, x0 - 1, yT + 4, FW + 2, 1, Pk); R(c, x0, yT + 5, FW, 1, Ydd);
  R(c, x0, yT + 14, FW, 1, Wh); R(c, x0, yT + 15, FW, 1, Pk);
  R(c, x0, yT + 56, FW, 1, Pk); R(c, x0, yT + 57, FW, 1, Wh);
  // 窗
  const rows = [[8, 4, 0], [18, 5, 0], [27, 5, 0], [37, 6, 1], [48, 6, 2]]; // [离屋顶的距离, 高, 样式]：1 = 窗上有小山花，2 = 拱窗
  for (let i = 0; i < 39; i++) {
    const bx = x0 + i * 5;
    if (i >= 18 && i <= 20) continue; // 正中三个开间留给柱廊
    rows.forEach(([dy, hh, st], k) => {
      const lit = r() < litP;
      R(c, bx + 1, yT + dy, 2, hh, lit ? WARM[Math.floor(r() * WARM.length)] : gl);
      if (!lit && !night) P(c, bx + 1, yT + dy, shade(gl, 1.5));
      R(c, bx + 1, yT + dy + hh, 2, 1, Wh);
      if (st === 1) R(c, bx, yT + dy - 2, 4, 1, Pk);
      if (st === 2) { R(c, bx, yT + dy - 1, 4, 1, Wh); P(c, bx, yT + dy, Wh); P(c, bx + 3, yT + dy, Wh); }
      if (k >= 1 && k <= 3) P(c, bx + 4, yT + dy + 2, Yd);
    });
    if (sect(i) === 0) R(c, bx + 4, yT + 17, 1, 28, Yl); // 两翼开间之间的壁柱
  }
  // 角楼顶上的小山花
  [x0 + 7, x0 + 187].forEach(px => { for (let j = 0; j < 4; j++) R(c, px - 7 + j * 2, yT - 1 - j, 15 - j * 4, 1, j === 3 ? Wh : Y); R(c, px - 8, yT - 1, 17, 1, Wh); P(c, px, yT - 2, gl); });
  // 正中：带钟的山花
  R(c, mx - 11, yT - 9, 23, 9, Yl); R(c, mx - 12, yT - 10, 25, 1, Wh); R(c, mx + 10, yT - 9, 1, 9, Yd);
  for (let j = 0; j < 4; j++) R(c, mx - 9 + j * 3, yT - 11 - j, 19 - j * 6, 1, j === 3 ? Wh : Yl);
  fillEllipse(c, mx, yT - 5, 3, 3, Ydd); fillEllipse(c, mx, yT - 5, 2, 2, night ? '#d8ccaa' : '#dcd8cc');
  P(c, mx, yT - 6, '#1a1a1a'); P(c, mx, yT - 5, '#1a1a1a'); P(c, mx + 1, yT - 5, '#1a1a1a');
  R(c, mx - 1, yT + 8, 3, 3, tint('#b03a2a', tod, b)); P(c, mx, yT + 9, tint('#e0b040', tod, b)); // 钟下面的徽
  // 正中两层高的柱廊
  R(c, mx - 8, yT + 35, 17, 21, Ydd); R(c, mx - 8, yT + 46, 17, 1, Yd);
  for (let k = 0; k < 3; k++) { R(c, mx - 6 + k * 5, yT + 37, 2, 7, r() < litP * 2 ? WARM[0] : gl); R(c, mx - 6 + k * 5, yT + 48, 2, 6, gl); }
  [-8, -3, 2, 7].forEach(dx => R(c, mx + dx, yT + 35, 2, 21, Wh));
  R(c, mx - 9, yT + 34, 19, 1, Wh); R(c, mx - 9, yT + 55, 19, 1, Wh);
  // 花岗岩的底下两层
  R(c, x0, yT + 58, FW, yB - yT - 58, G);
  for (let y = yT + 60; y < yB; y += 3) R(c, x0, y, FW, 1, Gd);
  for (let i = 0; i < 39; i++) {
    const bx = x0 + i * 5;
    if (i >= 18 && i <= 20) continue;
    R(c, bx + 1, yT + 60, 2, 5, night && r() < 0.05 ? '#8a6438' : gl); P(c, bx + 1, yT + 59, Gl); P(c, bx + 2, yT + 59, Gl);
    if (i % 2 === 0) { R(c, bx + 1, yT + 68, 3, yB - yT - 69, night && r() < 0.05 ? '#8a6438' : gl); P(c, bx + 1, yT + 68, G); P(c, bx + 3, yT + 68, G); }
  }
  // 正门：深色石头的门套，金色的门，门楣上的国徽
  R(c, mx - 6, yT + 59, 13, yB - yT - 59, Gd); R(c, mx - 6, yT + 59, 13, 1, Gl); R(c, mx - 6, yT + 59, 1, yB - yT - 59, Gl); R(c, mx + 6, yT + 59, 1, yB - yT - 59, shade(G, 0.5));
  R(c, mx - 3, yT + 66, 7, yB - yT - 66, '#0c0a08'); R(c, mx - 2, yT + 67, 5, yB - yT - 67, tint('#b08a3a', tod, night ? 0.45 : 0.1)); R(c, mx, yT + 67, 1, yB - yT - 67, '#3a2c14');
  R(c, mx - 1, yT + 61, 3, 3, tint('#8a6a3a', tod, night ? 0.5 : 0.1)); P(c, mx, yT + 62, tint('#d8b050', tod, night ? 0.5 : 0.1));
}
function felix(c, cx, yF, tod) {
  const night = isDark(tod);
  const B = tint('#2e3230', tod, night ? 0.5 : 0.1), Bl = shade(B, 1.7), Bd = shade(B, 0.55);
  R(c, cx - 4, yF - 1, 9, 1, Bd);
  for (let i = 0; i < 19; i++) {
    const y = yF - 20 + i, hw = 3 + Math.floor(i * 2.2 / 18);
    R(c, cx - hw, y, hw * 2 + 1, 1, B); P(c, cx - hw, y, Bl); P(c, cx + hw, y, Bd);
  }
  R(c, cx + 1, yF - 15, 1, 14, Bd); R(c, cx - 2, yF - 19, 1, 9, Bd);  // 敞开的大衣前襟
  R(c, cx - 3, yF - 20, 7, 1, Bl);
  R(c, cx - 1, yF - 24, 3, 4, B); P(c, cx - 1, yF - 24, Bl); P(c, cx - 1, yF - 23, Bl); P(c, cx, yF - 20, Bd);
}
/* 圆柱形的花岗岩基座 */
function pedestal(c, cx, top, bot, tod, graffiti) {
  const night = isDark(tod);
  const S = tint('#5c5e64', tod, night ? 0.45 : 0), Sl = shade(S, 1.35), Sd = shade(S, 0.72), Sdd = shade(S, 0.5);
  R(c, cx - 15, bot - 3, 31, 3, Sd); R(c, cx - 15, bot - 3, 31, 1, S); R(c, cx - 14, bot - 1, 29, 1, Sdd);
  R(c, cx - 11, bot - 6, 23, 3, S); R(c, cx - 11, bot - 6, 23, 1, Sl);
  for (let dx = -7; dx <= 7; dx++) R(c, cx + dx, top + 2, 1, bot - 8 - top, dx < -5 ? Sd : dx < -2 ? Sl : dx < 2 ? S : dx < 5 ? Sd : Sdd);
  R(c, cx - 8, top, 17, 2, S); R(c, cx - 8, top, 17, 1, Sl); R(c, cx - 8, bot - 8, 17, 2, S); R(c, cx - 8, bot - 8, 17, 1, Sl);
  const Br = tint('#6a5a34', tod, night ? 0.5 : 0.1);
  R(c, cx - 2, top + 8, 5, 5, Br); R(c, cx - 1, top + 13, 3, 1, Br); P(c, cx, top + 10, shade(Br, 1.7)); P(c, cx, top + 7, Br);
  if (graffiti) {
    const r = rng(17), mid = top + Math.round((bot - 8 - top) * 0.45);
    for (let i = 0; i < 22; i++) { const gx = cx - 6 + Math.floor(r() * 12), gy = mid + Math.floor(r() * (bot - 10 - mid)); R(c, gx, gy, 1 + Math.floor(r() * 3), 1 + Math.floor(r() * 2), r() < 0.8 ? '#b02a22' : '#d8d8d0'); }
    for (let i = 0; i < 6; i++) { const gx = cx - 5 + Math.floor(r() * 9), gy = top + 4 + Math.floor(r() * (mid - top - 5)); R(c, gx, gy, 2 + Math.floor(r() * 2), 1, '#d0d0c8'); }
  }
}
/* 黄色的汽车吊：(bx, by) 底盘中间的地面，吊臂从转台伸到 (tipX, tipY)；dir = 驾驶室朝哪边 */
function crane(c, bx, by, tipX, tipY, dir, tod, dull) {
  const night = isDark(tod);
  const Y = tint(dull ? '#b8862a' : '#dba422', tod, night ? 0.6 : 0), Yd = shade(Y, 0.62), Yl = shade(Y, 1.2), K = tint('#2a2c2e', tod, 0.25);
  const x0 = bx - 17;
  [3, 9, 24, 30].forEach(lx => { fillEllipse(c, x0 + lx, by - 3, 3, 3, '#0e0e0c'); P(c, x0 + lx, by - 3, '#5a5a50'); });
  R(c, x0 - 1, by - 8, 36, 3, K);
  const cabX = dir > 0 ? x0 + 26 : x0 - 1;
  R(c, cabX, by - 16, 9, 8, Y); R(c, cabX, by - 16, 9, 1, Yl); R(c, cabX + (dir > 0 ? 5 : 1), by - 14, 3, 3, night ? '#d0a060' : GLASS[tod]);
  const px = dir > 0 ? x0 + 10 : x0 + 24, py = by - 12;
  R(c, px - 6, by - 14, 13, 6, Y); R(c, px - 6, by - 14, 13, 1, Yl); R(c, px - 6, by - 9, 13, 1, Yd);                    // 转台和配重
  R(c, x0 - 3, by - 6, 3, 1, Yd); R(c, x0 - 3, by - 6, 1, 6, Yd); R(c, x0 + 35, by - 6, 3, 1, Yd); R(c, x0 + 37, by - 6, 1, 6, Yd); // 支腿
  const m1x = px + (tipX - px) * 0.4, m1y = py + (tipY - py) * 0.4, m2x = px + (tipX - px) * 0.72, m2y = py + (tipY - py) * 0.72;
  line(c, px, py, m1x, m1y, Yd, 3); line(c, px, py - 1, m1x, m1y - 1, Y, 2);                                              // 吊臂：三节，越往上越细
  line(c, m1x, m1y, m2x, m2y, Yd, 2); line(c, m1x, m1y - 1, m2x, m2y - 1, Yl, 1);
  line(c, m2x, m2y, tipX, tipY, dull ? Yd : Y, 1); line(c, m2x, m2y + 1, tipX, tipY + 1, Yd, 1);
  line(c, px + (dir > 0 ? 5 : -5), by - 13, px + (tipX - px) * 0.22, py + (tipY - py) * 0.22 + 2, K, 1);                  // 变幅油缸
  R(c, Math.round(tipX) - 1, Math.round(tipY) - 1, 3, 3, K);
  if (night) P(c, cabX + 4, by - 17, '#ff8030');
}
/* 带工作斗的升降车：白色的折臂，斗里站着两个工人 */
function picker(c, bx, by, ex, ey, kx, ky, tod) {
  const night = isDark(tod), Wc = tint('#d8d4c6', tod, night ? 0.55 : 0), Wd = shade(Wc, 0.7), K = tint('#2a2c2e', tod, 0.25);
  [3, 14, 20].forEach(lx => { fillEllipse(c, bx - 12 + lx, by - 3, 3, 3, '#0e0e0c'); });
  R(c, bx - 13, by - 8, 27, 3, K); R(c, bx - 13, by - 15, 8, 7, Wc); R(c, bx - 12, by - 13, 3, 3, night ? '#d0a060' : GLASS[tod]); R(c, bx - 4, by - 11, 17, 3, Wd);
  line(c, bx + 4, by - 11, ex, ey, Wd, 2); line(c, bx + 4, by - 12, ex, ey - 1, Wc, 1);         // 下臂
  line(c, ex, ey, kx - 3, ky, Wd, 2); line(c, ex, ey - 1, kx - 3, ky - 1, Wc, 1);               // 上臂
  R(c, ex - 1, ey - 2, 3, 3, K);
  R(c, kx - 3, ky - 5, 7, 5, Wc); R(c, kx - 3, ky - 5, 7, 1, tint('#f0ece0', tod, night ? 0.6 : 0)); R(c, kx - 2, ky - 3, 5, 2, Wd);  // 工作斗
  [kx - 2, kx + 1].forEach((wx, i) => { R(c, wx, ky - 9, 2, 4, tint(i ? '#3a4a6a' : '#5a5040', tod, 0.45)); P(c, wx, ky - 10, tint('#c09a78', tod, 0.5)); P(c, wx, ky - 11, tint(i ? '#d0a030' : '#c8c8c0', tod, 0.5)); }); // 两个工人，戴安全帽
}
function lubFlags(w, h) {
  const r = rng(822), list = [];
  for (let x = 6 + r() * 10; x < w - 6; x += 14 + r() * 22) {
    const y = h - 22 + Math.floor(r() * 10), big = r() < 0.35;
    list.push({ x: Math.round(x), y: y - (big ? 16 : 12), len: big ? 16 : 12, fw: big ? 10 : 7, fh: big ? 6 : 4, kind: (r(), 'tri'), ph: r() * 6 });
  }
  return list;
}
/* 吊装现场各个点的位置（base 和 anim 共用） */
function lubRig(L) {
  const cx = L.cx;
  return { tipL: [cx - 3, L.pTop - 49], tipR: [cx + 4, L.pTop - 51], baseL: [cx - 44, L.yP + 2], baseR: [cx + 50, L.yP + 4], pick: [cx - 64, L.yP], elbow: [cx - 58, L.pTop - 20], basket: [cx - 15, L.pTop - 24] };
}
Art.scene('lubyanka', {
  base(c, w, h, o) {
    const tod = o.tod || 'night', night = isDark(tod), L = lubLayout(w, h), r = rng(1958);
    skyBand(c, w, L.yB, tod, 31);
    const cx = L.cx, x0 = cx - 97;
    // 宽画面：大楼两边隔着街的房子
    if (w > 200) {
      const N1 = tint('#9c9484', tod, night ? 0.1 : 0), N2 = tint('#a8987c', tod, night ? 0.1 : 0);
      [[0, x0 - 7, L.yT + 14, N1], [x0 + L.fw + 7, w, L.yT + 9, N2]].forEach(([a, b2, top, col]) => {
        R(c, a, top, b2 - a, L.yB - top, col); R(c, a, top, b2 - a, 1, shade(col, 1.2)); R(c, a, top + 1, b2 - a, 1, shade(col, 0.7));
        for (let y = top + 5; y < L.yB - 16; y += 8) for (let x = a + 2; x < b2 - 3; x += 5) win(c, x, y, 2, 4, tod, r, night ? 0.08 : LITP[tod] * 0.5);
        R(c, a, L.yB - 14, b2 - a, 14, shade(col, 0.6)); for (let x = a + 3; x < b2 - 5; x += 8) R(c, x, L.yB - 11, 4, 9, GLASS[tod]);
      });
    }
    kgbFacade(c, x0, L, tod, r, o.crane ? 0.36 : 0.27);
    // 广场
    const gr = GROUND[tod] || GROUND.night;
    grad(c, 0, L.yB, w, h - L.yB, [shade(gr, 0.8), gr, shade(gr, 1.25)]);
    R(c, 0, L.yB, w, 4, tint('#5a5856', tod, 0.1)); R(c, 0, L.yB + 4, w, 1, tint('#7a7670', tod, 0.15));
    const rxL = Math.round(Math.min(w * 0.34, 62)), lawn = tint('#2e3e2a', tod, night ? 0.12 : 0);
    fillEllipse(c, cx, L.yP - 2, rxL, 12, tint('#6a6660', tod, 0.12));
    fillEllipse(c, cx, L.yP - 2, rxL - 2, 11, lawn);
    for (let i = 0; i < rxL * 6; i++) { const a = r() * 6.283, d = Math.sqrt(r()); P(c, cx + Math.cos(a) * d * (rxL - 3), L.yP - 2 + Math.sin(a) * d * 10, shade(lawn, r() < 0.5 ? 0.75 : 1.2)); }
    fillEllipse(c, cx, L.yP - 2, Math.round(rxL * 0.45), 6, tint('#5a5856', tod, 0.15));
    // 环岛车道线与斑马线
    const lm = tint('#6a6a66', tod, 0.12);
    for (let i = 0; i < 120; i++) { if (i % 4 > 1) continue; const a = i / 120 * 6.283; P(c, cx + Math.cos(a) * (rxL + 16), L.yP - 2 + Math.sin(a) * 19, lm); }
    for (let x = Math.round(w * 0.06); x < Math.round(w * 0.06) + 34; x += 5) R(c, x, h - 9, 3, 7, lm);
    for (let x = Math.round(w * 0.94) - 34; x < Math.round(w * 0.94); x += 5) R(c, x, h - 9, 3, 7, lm);
    // 路灯：钠灯，橙黄色
    const lampXs = [Math.round(w * 0.08), Math.round(w * 0.92)];
    if (w > 200) lampXs.push(Math.round(w * 0.28), Math.round(w * 0.72));
    lampXs.forEach((lx, i) => {
      const pc = tint('#4a4c50', tod, 0.4), yF = L.yB + 10 + (i % 2) * 2, on = tod !== 'day';
      R(c, lx, yF - 30, 1, 30, pc); R(c, lx - 1, yF - 3, 3, 3, pc); R(c, lx - 3, yF - 31, 7, 1, pc);
      R(c, lx - 3, yF - 30, 2, 2, on ? '#ffd080' : '#888'); R(c, lx + 2, yF - 30, 2, 2, on ? '#ffd080' : '#888');
      if (on) { glow(c, lx, yF - 28, 9, 6, '#f8b050', 0.09); glow(c, lx, yF, 10, 2, '#f0b060', 0.05); }
    });
    // 黑色伏尔加
    const vx = Math.round(w * 0.16), vy = L.yB + 9, vc = tint('#1a1c20', tod, 0.3);
    R(c, vx, vy - 4, 18, 3, vc); R(c, vx + 4, vy - 7, 9, 3, vc); R(c, vx + 5, vy - 6, 3, 2, '#0a0c10'); R(c, vx + 9, vy - 6, 3, 2, '#0a0c10');
    R(c, vx, vy - 4, 18, 1, shade(vc, 1.6)); fillEllipse(c, vx + 4, vy - 1, 1.5, 1.5, '#050505'); fillEllipse(c, vx + 14, vy - 1, 1.5, 1.5, '#050505');
    if (tod !== 'day') P(c, vx, vy - 3, '#c03020');
    // 基座 + 铜像
    if (!o.crane) {
      pedestal(c, cx, L.pTop, L.yP, tod, false);
      if (night) glow(c, cx, L.pTop - 10, 12, 16, '#c8c0a0', 0.05);
      felix(c, cx, L.pTop, tod);
    } else {
      const G = lubRig(L);
      picker(c, G.pick[0], G.pick[1], G.elbow[0], G.elbow[1], G.basket[0], G.basket[1], tod);
      crane(c, G.baseR[0], G.baseR[1], G.tipR[0], G.tipR[1], 1, tod, true);
      pedestal(c, cx, L.pTop, L.yP, tod, true);
      // 广场上的人群（基座周围）
      Hh.crowd(c, cx - rxL + 4, cx + rxL - 4, L.yP - 6, 0.5, 9, tod, { rows: 2 });
      crane(c, G.baseL[0], G.baseL[1], G.tipL[0], G.tipL[1], -1, tod, false);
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
      const k = Math.floor(t / 3.2) % 4, x0 = L.cx - 97;
      const bay = [5, 11, 27, 33][k], row = [18, 27, 37, 27][k];
      if (k % 2 === 0) R(c, x0 + bay * 5 + 1, L.yT + row, 2, 5, '#f2c060');
      return;
    }
    const cx = L.cx, G = lubRig(L);
    // 电视台的灯
    c.globalAlpha = 0.09;
    const fl = [[Math.round(w * 0.05), h - 33], [Math.round(w * 0.95), h - 33]];
    fl.forEach(([fx, fy], i) => {
      const sw = Math.sin(t * 0.6 + i * 2) * 6;
      poly(c, [[fx - 1, fy], [fx + 1, fy], [cx + 10 + sw, L.pTop - 40], [cx - 10 + sw, L.pTop - 40]], '#f4ecc8');
    });
    c.globalAlpha = 1;
    // 被吊起的铜像：两根钢索从两台吊车的臂端下来，套在铜像身上
    const lift = 11 + Math.sin(t * 0.45) * 2, sway = Math.round(Math.sin(t * 0.9) * 1.2);
    const yF = Math.round(L.pTop - lift), sx = cx + sway;
    line(c, G.tipL[0], G.tipL[1] + 2, sx - 1, yF - 26, '#a8a494'); line(c, G.tipR[0], G.tipR[1] + 2, sx + 1, yF - 26, '#a8a494');
    R(c, sx - 1, yF - 27, 3, 2, '#3a3a36');
    line(c, sx, yF - 25, sx - 2, yF - 20, '#a8a494'); line(c, sx, yF - 25, sx + 2, yF - 20, '#a8a494');
    felix(c, sx, yF, tod);
    P(c, sx - 2, yF - 20, '#a8a494'); P(c, sx + 2, yF - 20, '#a8a494'); R(c, sx - 1, yF - 19, 3, 1, '#a8a494'); // 套在脖子上的钢索
    // 人群里的旗
    memo('lubF|' + w + 'x' + h, () => lubFlags(w, h)).forEach(f => {
      R(c, f.x, f.y, 1, f.len, '#5a5a56');
      Hh.flag(c, f.x + 1, f.y, f.kind, t + f.ph, f.fw, f.fh);
    });
  },
});

/* ================================================================
   4. LENINGRAD —— 冬宫广场
   照 1991 年 8 月 20 日集会的照片：广场上站满了人，亚历山大柱的柱基上也站着人；
   人群里的旗并不多——近处一面长杆的大三色旗、远处零星几面，更多的是手写的白布横幅和标语牌。
   冬宫：海绿色的墙、白色的柱子和窗套、赭黄色的柱头和花饰，屋顶栏杆上是深色的雕像和花瓶。
   ================================================================ */
function lenLayout(w, h) {
  return { yTop: Math.round(h * 0.26), yBot: Math.round(h * 0.64), cx: Math.round(w / 2), yCol: Math.round(h * 0.15), yBase: Math.round(h * 0.84) };
}
function winterPalace(c, w, yTop, yBot, tod, r) {
  const night = isDark(tod);
  const G = tint('#6e9c88', tod, night ? 0.08 : 0), Gl = shade(G, 1.1), Gd = shade(G, 0.78);
  const Wh = tint('#e2e0d4', tod, night ? 0.12 : 0), Whd = shade(Wh, 0.74);
  const Oc = tint('#b08c3c', tod, night ? 0.12 : 0);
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
    // 柱头（赭黄色）和窗楣上的花饰
    R(c, bx - 1, yU, 3, 1, Wh); R(c, bx, yU + 1, 2, 1, Oc); P(c, wx + 1, yU + 4, Oc); P(c, wx + 1, yU + 16, Oc);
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
  for (let i = 0; i < Math.round(w / 45); i++) {
    const x = Math.round(r() * w), yb = L.yBot + 8 + Math.floor(r() * (h - L.yBot - 30));
    const d = (yb - L.yBot) / (h - L.yBot);
    const len = Math.round(8 + d * 12), fw = Math.round(5 + d * 8), fh = Math.round(3 + d * 5), y = yb - Math.round(6 + d * 14) - len;
    if (x + fw >= L.cx - 14 && x <= L.cx + 14 && y < L.yBase - 2) continue; // 不挡住柱基
    list.push({ x, y, len, fw, fh, kind: (r(), 'tri'), ph: r() * 6, d });
  }
  // 近处那面长杆的大旗
  list.push({ x: Math.round(w * (w > 200 ? 0.2 : 0.14)), y: h - 62, len: 60, fw: 22, fh: 12, kind: 'tri', ph: 1.3, d: 1 });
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
      // 柱基的台阶上也站着人
      [-9, -5, 6, 10].forEach((dx, i) => { const f = people(r, tod, 'man', 0.2); f.x = L.cx + dx; f.y = L.yBase - 3; f.h = 9; f.shadow = null; fig(c, f); });
      lenFigBand(c, w, L.yBase - 3, h - 2, 10, 16, 5, 64, tod, (x, y) => y < L.yBase + 9 && Math.abs(x - L.cx) < 17 - (y - L.yBase) * 0.6);
      // 手写的白布横幅和标语牌
      const bw = tint('#e4e0d2', tod, 0.2), bk = tint('#2a2a30', tod, 0.2), rd = tint('#a8322a', tod, 0.2), st = tint('#6a6456', tod, 0.2);
      const banner = (x, y, ww, hh, red) => { R(c, x, y, 1, hh + 9, st); R(c, x + ww - 1, y, 1, hh + 9, st); R(c, x, y, ww, hh, bw); R(c, x, y + hh - 1, ww, 1, shade(bw, 0.8)); for (let j = 2; j < hh - 1; j += 3) for (let i = 2; i < ww - 2; i += 3) R(c, x + i, y + j, 2, 1, red && j === 2 ? rd : bk); };
      const plac = (x, y, ww, hh) => { R(c, x + (ww >> 1), y, 1, hh + 7, st); R(c, x, y, ww, hh, bw); R(c, x + 1, y + 1, ww - 2, 1, bk); if (hh > 3) R(c, x + 1, y + 3, ww - 3, 1, bk); };
      banner(L.cx + 20, h - 46, 30, 8, 1);
      banner(Math.round(w * 0.22), L.yBot + 24, 16, 5, 0);
      [[0.08, 30, 6, 4], [0.36, 20, 5, 4], [0.7, 26, 6, 5], [0.86, 36, 7, 5], [0.48, 44, 7, 5]].forEach(([fx, dy, ww, hh]) => { if (w < 200 && fx > 0.84) return; plac(Math.round(w * fx), L.yBot + dy, ww, hh); });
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
    // 隧道口内部：两排钠灯把洞里照成一片橙色（照 1991 年 8 月 21 日凌晨美联社的录像）
    grad(c, L.mx0, L.yD1, L.mx1 - L.mx0, L.yM - L.yD1, ['#2e1a0c', '#3a2210', '#24140a']);
    const iw = '#4c2c14';
    poly(c, [[L.mx0, L.yD1], [L.vx - 22, L.vy - 6], [L.vx - 22, L.vy + 10], [L.mx0, L.yM]], iw);
    poly(c, [[L.mx1, L.yD1], [L.vx + 22, L.vy - 6], [L.vx + 22, L.vy + 10], [L.mx1, L.yM]], shade(iw, 0.8));
    poly(c, [[L.mx0, L.yD1], [L.mx1, L.yD1], [L.vx + 22, L.vy - 6], [L.vx - 22, L.vy - 6]], shade(iw, 0.6));
    R(c, L.vx - 22, L.vy - 6, 44, 16, '#5a3414'); R(c, L.vx - 20, L.vy + 5, 40, 1, '#8a5420'); R(c, L.vx - 14, L.vy + 4, 28, 1, '#6a3e18'); glow(c, L.vx, L.vy + 3, 20, 7, '#e09038', 0.12);
    // 隧道灯
    for (let k = 0; k < 9; k++) {
      const f = Math.pow(k / 9, 0.7), lx = L.mx0 + 6 + (L.vx - 22 - L.mx0 - 6) * f, ly = L.yD1 + 3 + (L.vy - 6 - L.yD1 - 3) * f, rx = w - lx;
      const sz = k < 3 ? 2 : 1;
      R(c, lx, ly, sz, 1, '#e8a048'); R(c, rx - sz, ly, sz, 1, '#e8a048');
      glow(c, lx, ly + 1, 4 - f * 2, 2, '#e09040', 0.12); glow(c, rx, ly + 1, 4 - f * 2, 2, '#e09040', 0.12);
    }
    glow(c, L.vx, Math.round((L.yD1 + L.yM) / 2) + 2, (L.mx1 - L.mx0) * 0.46, (L.yM - L.yD1) * 0.5, '#d07a28', 0.05);   // 洞里的橙色雾气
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

/* ================================================================
   6. SVERDLOVSK —— 斯维尔德洛夫斯克的 1905 年广场
   照苏联时期的彩色照片：广场中央是列宁像——深色的铜像右手向前伸出，立在高高的灰色花岗岩基座上，底下是一圈宽大的观礼台；
   像后面是一排十九世纪留下来的两三层老房子（浅蓝绿、米黄、粉色的墙，白色的线脚），当中夹着一栋白色的现代办公楼；
   广场上跑着红白两色的“塔特拉”电车，头顶上是一张电车线的网。
   ================================================================ */
function sverdLayout(w, h) { return { yF: Math.round(h * 0.63), mx: Math.round(w * (w > 200 ? 0.46 : 0.5)), yN: Math.round(h * 0.83) }; }
function tram(c, x0, yB, dir, tod) {
  const Rd = tint('#b23a2c', tod, 0.2), Cr = tint('#e6ddc0', tod, 0.2), g = GLASS[tod], dk = tint('#2a2a2c', tod, 0.2), L = 38;
  R(c, x0, yB - 17, L, 15, Cr); R(c, x0, yB - 9, L, 7, Rd); R(c, x0 + 1, yB - 18, L - 2, 1, tint('#c8c0a8', tod, 0.2));
  R(c, x0 + 2, yB - 16, L - 4, 6, g); for (let x = x0 + 8; x < x0 + L - 3; x += 7) R(c, x, yB - 16, 1, 6, Cr);
  R(c, x0, yB - 10, L, 1, tint('#f4ecd0', tod, 0.2)); R(c, x0, yB - 3, L, 1, shade(Rd, 0.7));
  [12, 26].forEach(dx => { R(c, x0 + dx, yB - 15, 4, 12, shade(g, 1.25)); R(c, x0 + dx + 2, yB - 15, 1, 12, Cr); });
  R(c, x0 + 3, yB - 2, 8, 2, dk); R(c, x0 + L - 11, yB - 2, 8, 2, dk);
  P(c, dir > 0 ? x0 + L - 1 : x0, yB - 6, tod === 'day' ? '#f0f0e0' : '#fff0b0');
  const px = x0 + Math.round(L / 2); line(c, px - 4, yB - 18, px, yB - 26, dk); line(c, px + 4, yB - 18, px, yB - 26, dk); R(c, px - 3, yB - 27, 7, 1, dk); // 受电弓
  return yB - 27;
}
Art.scene('sverdlovsk', {
  base(c, w, h, o) {
    const tod = o.tod || 'day', night = isDark(tod), L = sverdLayout(w, h), r = rng(1905), mx = L.mx;
    skyBand(c, w, L.yF, tod, 61);
    // 老房子和白色的办公楼
    const old = (x0, bw, top, col, ped) => {
      const W = tint(col, tod, night ? 0.1 : 0), Wh = tint('#ece6d6', tod, night ? 0.1 : 0), Wd = shade(W, 0.78);
      R(c, x0, top, bw, L.yF - top, W); R(c, x0 - 1, top, bw + 2, 1, Wh); R(c, x0, top + 1, bw, 1, Wd); R(c, x0 + bw - 1, top, 1, L.yF - top, Wd);
      R(c, x0, top - 2, bw, 2, tint('#6a5a52', tod, 0.05));
      if (ped) for (let j = 0; j < 4; j++) R(c, x0 + (bw >> 1) - 8 + j * 2, top - 3 - j, 17 - j * 4, 1, j === 3 ? Wh : W);
      const fl = Math.max(2, Math.floor((L.yF - top - 3) / 11));
      for (let f = 0; f < fl; f++) for (let x = x0 + 3; x < x0 + bw - 3; x += 6) { const y = top + 4 + f * 11; win(c, x, y, 3, 6, tod, r, night ? 0.1 : LITP[tod] * 0.5); R(c, x - 1, y - 1, 5, 1, Wh); R(c, x - 1, y + 6, 5, 1, Wh); }
      R(c, x0, top + 2 + (fl > 1 ? 11 : 0) - 2, bw, 1, Wh);
    };
    const mod = (x0, bw, top) => { // 白色的现代办公楼：一道道横向的长窗，顶上一圈深色的檐板
      const W = tint('#dcdcd4', tod, night ? 0.1 : 0);
      R(c, x0, top, bw, L.yF - top, W); R(c, x0, top, bw, 5, tint('#5a5e62', tod, 0.05)); R(c, x0 + bw - 2, top, 2, L.yF - top, shade(W, 0.8));
      for (let y = top + 8; y < L.yF - 6; y += 7) { R(c, x0 + 2, y, bw - 5, 3, GLASS[tod]); if (night) for (let x = x0 + 3; x < x0 + bw - 4; x += 4) if (r() < 0.12) R(c, x, y, 2, 3, '#e0b060'); }
    };
    const shift = w > 200 ? 0 : -34;
    if (w > 200) { old(-4, 40, L.yF - 34, '#d8c8a0', 0); old(w - 44, 48, L.yF - 30, '#c8b8a4', 0); }
    old(40 + shift, 46, L.yF - 36, '#9ebcb2', 1);
    mod(mx + 14, 46, L.yF - 56);
    old(mx + 62, 44, L.yF - 28, '#dcb4a4', 0);
    old(88 + shift, 28, L.yF - 26, '#e0d2a8', 0);
    for (let tx = 8; tx < w; tx += 30) { if (Math.abs(tx - mx) < 24) continue; tree(c, tx + Math.floor(r() * 10), L.yF + 1, 1, tod, r); tree(c, tx + 9, L.yF + 2, 1, tod, r); }
    // 广场
    const g = GROUND[tod] || GROUND.day;
    grad(c, 0, L.yF, w, h - L.yF, [shade(g, 0.9), g, shade(g, 1.14)]);
    for (let y = L.yF + 4, k = 0; y < h; y += 3 + (k >> 1), k++) { c.globalAlpha = 0.4; R(c, 0, y, w, 1, shade(g, 0.82)); c.globalAlpha = 1; }
    // 电车轨道
    const rail = tint('#8a8a88', tod, 0.2); R(c, 0, L.yN - 18, w, 1, rail); R(c, 0, L.yN - 14, w, 1, rail);
    // 列宁像：观礼台、基座、铜像
    const S = tint('#8a8c90', tod, night ? 0.3 : 0), Sl = shade(S, 1.2), Sd = shade(S, 0.72);
    R(c, mx - 24, L.yF - 5, 49, 8, S); R(c, mx - 24, L.yF - 5, 49, 1, Sl); R(c, mx - 26, L.yF + 1, 53, 3, Sd); R(c, mx - 26, L.yF + 1, 53, 1, S);
    for (let x = mx - 22; x < mx + 24; x += 6) R(c, x, L.yF - 3, 1, 4, Sd);
    R(c, mx - 5, L.yF - 36, 11, 31, S); R(c, mx - 5, L.yF - 36, 2, 31, Sl); R(c, mx + 4, L.yF - 36, 2, 31, Sd); R(c, mx - 7, L.yF - 8, 15, 3, S); R(c, mx - 6, L.yF - 37, 13, 2, Sl);
    const B = tint('#30332f', tod, night ? 0.4 : 0.08), Bl = shade(B, 1.6);
    R(c, mx - 3, L.yF - 51, 6, 14, B); R(c, mx - 4, L.yF - 44, 8, 7, B); R(c, mx - 1, L.yF - 55, 3, 4, B); P(c, mx - 1, L.yF - 55, Bl); P(c, mx - 3, L.yF - 50, Bl);
    line(c, mx + 2, L.yF - 50, mx + 8, L.yF - 53, B); P(c, mx + 9, L.yF - 53, B);                    // 向前伸出的右臂
    R(c, mx - 4, L.yF - 38, 8, 1, shade(B, 0.6));
    // 聚到像前的人
    Hh.crowd(c, mx - 46, mx + 46, L.yF + 9, 0.8, 71, tod, { rows: 3 });
    Hh.crowd(c, 0, w, L.yF + 14, 0.45, 72, tod, { rows: 2 });
    // 电车线
    const wc = tint('#2a2c30', tod, 0.1);
    c.globalAlpha = 0.6;
    line(c, 0, L.yF - 62, w, L.yF - 52, wc); line(c, 0, L.yF - 40, w, L.yF - 47, wc); line(c, 0, L.yF - 74, w, L.yF - 80, wc);
    line(c, Math.round(w * 0.3), 0, Math.round(w * 0.36), L.yF - 44, wc); line(c, Math.round(w * 0.82), 0, Math.round(w * 0.7), L.yF - 50, wc);
    c.globalAlpha = 1;
    // 近处的人（背影）
    const fr = rng(66);
    for (let x = 4 + fr() * 5; x < w - 2; x += 6 + fr() * 9) {
      const kind = fr() < 0.06 ? 'bab' : fr() < 0.4 ? 'woman' : 'man', f = people(fr, tod, kind, 0.25);
      f.x = x; f.y = L.yN + 10 + Math.floor(fr() * (h - L.yN - 11)); f.h = 12 + Math.floor(fr() * 3) + Math.round((f.y - L.yN - 10) / 6);
      fig(c, f);
    }
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'day', L = sverdLayout(w, h);
    const span = w + 90, p = ((t * 9) % span + span) % span, x = Math.round(w + 40 - p);
    R(c, x, L.yN - 13, 38, 1, 'rgba(0,0,0,0.3)');
    tram(c, x, L.yN - 13, -1, tod);
    const cx2 = Math.round(((t * 21) % (w + 80)) - 40);
    sprCar(c, cx2, L.yN - 4, 1, 1.4, tint('#d8d4c8', tod, 0.3), tod);
  },
});

/* ================================================================
   7. MINES —— 库兹巴斯的矿区
   照 1989 年矿工罢工的照片：矿工们戴着白的、橙的矿帽，成片地坐在广场上；台子上拉着手写的白布横幅
   （“矿工们！坚持到底！”），杆子上绑着一对喇叭。背后是矿井的井架和矸石山。
   ================================================================ */
Art.scene('mines', {
  base(c, w, h, o) {
    const tod = o.tod || 'dawn', night = isDark(tod), r = rng(1989), yF = Math.round(h * 0.6);
    skyBand(c, w, yF, tod, 71);
    const hz = skyAt(SKY[tod] || SKY.day, 1), far = col => mix(tint(col, tod, 0.05), hz, 0.25);
    // 矸石山
    const tk = far('#3a3632'), tkL = far('#56504a');
    [[Math.round(w * 0.2), 62, 46], [Math.round(w * 0.42), 34, 26]].forEach(([tx, tw, th]) => {
      for (let j = 0; j < th; j++) { const hw = Math.round(tw * j / th); R(c, tx - hw, yF - th + j, hw * 2 + 1, 1, tk); if (hw > 2) R(c, tx - hw, yF - th + j, Math.max(1, Math.round(hw * 0.35)), 1, tkL); }
    });
    // 厂房、栈桥、井架
    const bd = far('#5a5650'), bdD = shade(bd, 0.75), st = far('#3c3e42');
    const hx = Math.round(w * (w > 200 ? 0.7 : 0.72));
    R(c, hx - 34, yF - 22, 30, 22, bd); R(c, hx - 34, yF - 22, 30, 1, shade(bd, 1.2)); for (let x = hx - 31; x < hx - 6; x += 6) R(c, x, yF - 17, 3, 5, GLASS[tod]);
    R(c, hx + 16, yF - 30, 26, 30, bdD); for (let y = yF - 26; y < yF - 4; y += 7) R(c, hx + 19, y, 20, 2, GLASS[tod]);
    poly(c, [[hx - 34, yF - 22], [hx - 60, yF - 6], [hx - 60, yF - 1], [hx - 34, yF - 15]], bdD);                      // 斜着的皮带栈桥
    line(c, hx - 9, yF, hx - 2, yF - 62, st, 2); line(c, hx + 9, yF, hx + 2, yF - 62, st, 2); line(c, hx + 26, yF, hx + 3, yF - 56, st, 2); // 井架的腿和斜撑
    for (let y = yF - 8; y > yF - 58; y -= 9) { const hw = Math.round(9 * (y - (yF - 62)) / 62) + 1; line(c, hx - hw, y, hx + hw, y - 5, st); line(c, hx + hw, y, hx - hw, y - 5, st); }
    R(c, hx - 7, yF - 66, 15, 4, st); fillEllipse(c, hx - 4, yF - 68, 4, 4, st); fillEllipse(c, hx + 5, yF - 68, 4, 4, st); P(c, hx - 4, yF - 68, hz); P(c, hx + 5, yF - 68, hz); // 天轮
    P(c, hx, yF - 74, night ? '#3a1010' : '#7a2a22'); R(c, hx, yF - 73, 1, 3, st);                                      // 井架顶上的红星：停产了，没有亮
    // 地面
    const g = GROUND[tod] || GROUND.day;
    grad(c, 0, yF, w, h - yF, [shade(g, 0.9), g, shade(g, 1.12)]);
    // 台子、横幅、喇叭
    const bx = Math.round(w * 0.5) - 47, by = yF + 2, cloth = tint('#e4e0d2', tod, 0.25), ink = tint('#22222a', tod, 0.2), wood2 = tint('#5a4a3a', tod, 0.15);
    R(c, bx - 4, by + 12, 102, 10, wood2); R(c, bx - 4, by + 12, 102, 1, shade(wood2, 1.3));
    R(c, bx, by - 6, 1, 19, wood2); R(c, bx + 93, by - 6, 1, 19, wood2);
    R(c, bx, by - 5, 94, 11, cloth); R(c, bx, by + 5, 94, 1, shade(cloth, 0.8));
    // 横幅上的字：ШАХТЁРЫ! СТОИМ ДО КОНЦА!（一个字母占 3×5，照字形点出来）
    const GL = { 'Ш': '101101101101111', 'А': '010101111101101', 'Х': '101101010101101', 'Т': '111010010010010', 'Ё': '111100110100111', 'Р': '110101110100100', 'Ы': '101101111101111', 'С': '011100100100011', 'О': '010101101101010', 'И': '101101111111101', 'М': '101111111101101', 'Д': '011011011111101', 'К': '101110100110101', 'Н': '101101111101101', 'Ц': '101101101111001', '!': '010010010000010' };
    let tx2 = bx + 3;
    'ШАХТЁРЫ! СТОИМ ДО КОНЦА!'.split('').forEach(ch => { const m = GL[ch]; if (m) for (let k = 0; k < 15; k++) if (m[k] === '1') P(c, tx2 + (k % 3), by - 2 + Math.floor(k / 3), ch === '!' ? tint('#a02a22', tod, 0.2) : ink); tx2 += ch === ' ' ? 2 : ch === '!' ? 3 : 4; });
    R(c, bx + 102, by - 16, 1, 28, wood2); R(c, bx + 99, by - 18, 4, 3, tint('#8a8c90', tod, 0.2)); R(c, bx + 103, by - 18, 4, 3, tint('#8a8c90', tod, 0.2)); P(c, bx + 98, by - 17, '#1a1a1a'); P(c, bx + 107, by - 17, '#1a1a1a');
    // 台上讲话的人
    const sp = people(r, tod, 'man', 0.3); sp.x = bx - 9; sp.y = by + 12; sp.h = 13; sp.shadow = null; sp.noR = 1; fig(c, sp); R(c, bx - 6, by + 1, 3, 2, tint('#8a8c90', tod, 0.3)); P(c, bx - 6, by + 3, tint('#b08a68', tod, 0.3)); // 拿着扩音喇叭
    // 坐在地上的矿工：一排排矿帽
    const HEL = ['#e8e6dc', '#e8e6dc', '#d88a30', '#e8e6dc', '#d8c040', '#c8c4b8'];
    for (let y = yF + 30, row = 0; y < h + 8; y += 8 + row, row++) {
      const sc = 1 + row * 0.22;
      for (let x = (row * 5) % 7 - 4; x < w + 6; x += Math.round(10 * sc)) {
        const xx = x + Math.floor(r() * 3), hw = Math.round(2 * sc), jk = tint(['#3a3832', '#2e3238', '#44403a', '#33302c'][Math.floor(r() * 4)], tod, 0.2);
        R(c, xx - hw - 2, y, hw * 2 + 5, Math.round(7 * sc), jk); R(c, xx - hw - 2, y, 1, Math.round(7 * sc), shade(jk, 1.3));          // 工作服的肩背
        R(c, xx - hw + 1, y - Math.round(2 * sc), hw * 2 - 1, Math.round(2 * sc), tint('#6a5040', tod, 0.2));                                // 后颈
        const hc = tint(HEL[Math.floor(r() * HEL.length)], tod, 0.3);
        R(c, xx - hw, y - Math.round(4 * sc) - 1, hw * 2 + 1, Math.round(2 * sc) + 1, hc); R(c, xx - hw - 1, y - Math.round(2 * sc) - 1, hw * 2 + 3, 1, shade(hc, 0.78)); // 矿帽和帽檐
        P(c, xx, y - Math.round(4 * sc) - 1, shade(hc, 1.15));
      }
    }
  },
});
})();
