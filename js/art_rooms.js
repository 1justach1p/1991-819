/* 1991 · 八一九 —— 室内与外景场景
   tv     苏式公寓·电视《天鹅湖》（o.news → 新闻演播室）
   press  紧急状态委员会记者会（中间人物双手颤抖、闪光灯）
   phone  夜间办公桌·绿色台灯·三部电话轮流响铃（o.wh → 白宫里叶利钦的办公室：蜂蜜色木墙板、金黄色的帘子、白色蘑菇罩台灯、几部米白色电话）
   radio  小型广播间·白色打孔吸音板·开盘录音机·“直播中”红灯
   hall   白宫会议厅·幕布上的国旗·讲台·主席团（1991 年 8 月 21 日的非常会议）
   studio 白宫广播室·沙发上的大提琴家和睡着的卫兵
   mod    国防部会议室·米白色织物墙面和胡桃木护墙板·铺绿呢的长桌上摊着地图·将军们·香烟烟雾
   dacha  阿尔汉格尔斯科耶的砖砌双拼别墅·门前的“海鸥”和面包车·晨雾（o.v:'forest' → 林中的政府别墅，照维斯库利画）
   foros  克里米亚福罗斯海岸·白色别墅·地平线上的军舰
   全部为整数像素绘制；柔光只用低透明度叠加。 */
(function () {
'use strict';
if (!window.Art) return;
const { rng, mix, shade, R, P, bayer, grad, SKY, line, ellipse, fillEllipse, poly, digits } = Art.H;

/* ---------------- 本地工具 ---------------- */
function hash(n) { let x = Math.imul((n | 0) ^ 0x2545f491, 0x9e3779b1); x ^= x >>> 15; x = Math.imul(x, 0x85ebca77); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae3d); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
function hash2(a, b) { return hash(Math.imul(a | 0, 73856093) ^ Math.imul((b | 0) + 7, 19349663)); }
function noise1(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash2(i, s) * (1 - u) + hash2(i + 1, s) * u; }
function noise2(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), o = s * 1013;
  const a = hash2(i + o, j), b = hash2(i + 1 + o, j), d = hash2(i + o, j + 1), e = hash2(i + 1 + o, j + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (d * (1 - ux) + e * ux) * uy;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function A(c, a, x, y, w, h, col) { c.globalAlpha = a; R(c, x, y, w, h, col); c.globalAlpha = 1; }
function blend(c, a, mode, fn) { const ga = c.globalAlpha, gm = c.globalCompositeOperation; c.globalAlpha = a; c.globalCompositeOperation = mode; fn(); c.globalAlpha = ga; c.globalCompositeOperation = gm; }
function glow(c, cx, cy, rx, ry, col, a, n, mode) {
  n = n || 4;
  const n2 = Math.max(n, Math.round(Math.max(rx, ry) / 5)), a2 = a * n / n2;
  blend(c, a2, mode || 'screen', () => { for (let i = 0; i < n2; i++) { const k = 1 - Math.pow(i / n2, 0.8); fillEllipse(c, cx, cy, Math.max(1, rx * k), Math.max(1, ry * k), col); } });
}
/* 抖动式柔光（只在 base 中用于大面积光池）：Bayer 量化成若干档透明度 */
function dglow(c, cx, cy, rx, ry, col, a, pw, mode) {
  const L = 8, buckets = [];
  for (let i = 0; i <= L; i++) buckets.push([]);
  pw = pw || 1.6;
  const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, d2 = dx * dx + dy * dy;
    if (d2 >= 1) continue;
    const f = Math.pow(1 - d2, pw), lv = Math.min(L, Math.floor(f * L + bayer(x, y)));
    if (lv > 0) buckets[lv].push(x, y);
  }
  blend(c, 1, mode || 'screen', () => {
    c.fillStyle = col;
    for (let lv = 1; lv <= L; lv++) { const b = buckets[lv]; if (!b.length) continue; c.globalAlpha = a * lv / L; for (let i = 0; i < b.length; i += 2) c.fillRect(b[i], b[i + 1], 1, 1); }
  });
}
function bmp(c, x, y, rows, pal) { for (let j = 0; j < rows.length; j++) { const r = rows[j]; for (let i = 0; i < r.length; i++) { const col = pal[r[i]]; if (col) P(c, x + i, y + j, col); } } }
function wood(c, x, y, w, h, col, seed, vert) {
  R(c, x, y, w, h, col);
  const r = rng(seed || 7), d = shade(col, 0.8), l = shade(col, 1.16);
  const n = Math.round((vert ? w : h) * 0.9) + 2;
  for (let i = 0; i < n; i++) {
    if (vert) { const xx = x + Math.floor(r() * w), y0 = y + Math.floor(r() * h), len = 3 + Math.floor(r() * h * 0.6); R(c, xx, y0, 1, Math.max(1, Math.min(len, y + h - y0)), r() < 0.65 ? d : l); }
    else { const yy = y + Math.floor(r() * h), x0 = x + Math.floor(r() * w), len = 4 + Math.floor(r() * w * 0.5); R(c, x0, yy, Math.max(1, Math.min(len, x + w - x0)), 1, r() < 0.65 ? d : l); }
  }
}
function vignette(c, w, h, s, n) {
  n = n || 22; c.fillStyle = '#000';
  for (let i = 0; i < n; i++) {
    c.globalAlpha = s * Math.pow(1 - i / n, 2) * 0.5;
    c.fillRect(i, 0, 1, h); c.fillRect(w - 1 - i, 0, 1, h); c.fillRect(0, i, w, 1); c.fillRect(0, h - 1 - i, w, 1);
  }
  c.globalAlpha = 1;
}
/* 一缕卷曲上升的烟（便宜：每帧 len 个像素） */
function wisp(c, x0, y0, t, len, col, a, seed) {
  c.fillStyle = col;
  for (let j = 0; j < len; j++) {
    const p = j / len;
    const x = x0 + Math.sin(j * 0.17 - t * 1.6 + seed) * (0.4 + p * 5) + Math.sin(j * 0.05 - t * 0.5 + seed * 2) * p * 7;
    if (p > 0.35 && noise1(j * 0.28 - t * 2.2, seed | 0) < (p - 0.3) * 1.1) continue;
    c.globalAlpha = a * (1 - p) * (p < 0.08 ? p / 0.08 : 1);
    c.fillRect(Math.round(x), Math.round(y0 - j), p > 0.45 ? 2 : 1, 1);
  }
  c.globalAlpha = 1;
}
const ROOMK = { dawn: 0.8, day: 1, dusk: 0.68, night: 0.5 };

/* ======================================================================
   1. TV —— 公寓清晨，电视里放《天鹅湖》
   ====================================================================== */
function tvLay(w, h) {
  const wide = w >= 240, fy = Math.round(h * 0.72);
  const tvW = 78, tvH = 56, tx = Math.round(w * (wide ? 0.6 : 0.62) - tvW / 2), ty = 58;
  return { wide, fy, tvW, tvH, tx, ty,
    win: { x: Math.round(w * 0.06), y: 18, w: wide ? 62 : 40, h: 80 },
    s: { x: tx + 6, y: ty + 7, w: 47, h: 37 } };
}
function wallpaper(c, x0, y0, w, h, cols) {
  R(c, x0, y0, w, h, cols[0]);
  for (let x = 0; x < w; x++) { const m = x % 16; if (m === 0 || m === 2) R(c, x0 + x, y0, 1, h, cols[2]); }
  const MA = ['..a..', '.aba.', 'ab.ba', '.aba.', '..a..', '..a..', '.a.a.'];
  const MB = ['.a.', 'a.a', '.a.'];
  for (let gy = 0, row = 0; gy < h + 12; gy += 11, row++) for (let gx = 0; gx < w + 16; gx += 16) {
    if (row % 2 === 0) bmp(c, x0 + gx + 7, y0 + gy, MA, { a: cols[1], b: cols[3] });
    else bmp(c, x0 + gx + 8, y0 + gy + 2, MB, { a: cols[1] });
  }
}
function aptWindow(c, W, tod, k, fy, seed) {
  const { x, y, w, h } = W, sk = SKY[tod] || SKY.dawn;
  grad(c, x, y, w, h, sk);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (tod === 'night') { const r = rng(seed + 3); for (let i = 0; i < w * h / 55; i++) P(c, x + r() * w, y + r() * h * 0.6, r() < 0.3 ? '#9a9eb8' : '#3a3e56'); }
  if (tod === 'dawn' || tod === 'dusk') glow(c, x + w * 0.7, y + h + 4, w * 0.8, h * 0.45, '#e09858', 0.16, 4);
  const r = rng(seed);
  const bcol = tod === 'day' ? '#5c5f66' : tod === 'night' ? '#0b0c12' : tod === 'dusk' ? '#1a141a' : '#262230';
  for (let pass = 0; pass < 2; pass++) {
    let bx = x - 6 - pass * 5;
    const col = pass ? bcol : mix(bcol, sk[sk.length - 2], 0.4), wcol = tod === 'day' ? shade(col, 0.82) : null;
    while (bx < x + w) {
      const bw = 7 + Math.floor(r() * 13), bh = (pass ? 6 : 16) + Math.floor(r() * (pass ? 16 : 22));
      R(c, bx, y + h - bh, bw, bh, col);
      for (let yy = y + h - bh + 2; yy < y + h - 1; yy += 3) for (let xx = bx + 1; xx < bx + bw - 1; xx += 2) {
        const q = r();
        if (wcol) { if (q < 0.4) P(c, xx, yy, wcol); }
        else if (q < (tod === 'night' ? 0.16 : 0.08)) P(c, xx, yy, q < 0.04 ? '#e8c070' : '#a07840');
      }
      bx += bw + 1 + Math.floor(r() * 4);
    }
  }
  c.restore();
  // 窗框（白漆木）
  const fc = shade('#b4b0a2', k * (tod === 'day' ? 0.95 : 0.72)), fd = shade(fc, 0.62), fl = shade(fc, 1.15);
  R(c, x - 3, y - 3, w + 6, 3, fc); R(c, x - 3, y + h, w + 6, 2, fc); R(c, x - 3, y, 3, h, fc); R(c, x + w, y, 3, h, fc);
  const mx = x + Math.floor(w / 2) - 1, ty = y + Math.round(h * 0.3);
  R(c, mx, y, 2, h, fc); R(c, x, ty, w, 2, fc); R(c, x + Math.floor(w / 4), y, 1, ty - y, fc);
  R(c, x, y, w, 1, fd); R(c, x, ty + 2, w, 1, fd); R(c, mx + 2, y, 1, h, fd); R(c, x, y, 1, h, fd);
  R(c, mx - 1, y + Math.round(h * 0.62), 1, 3, fl); R(c, mx + 2, y + Math.round(h * 0.62), 1, 3, fl);
  // 纱帘
  c.fillStyle = shade('#e8e4d8', Math.max(0.6, k));
  const tl = x + Math.round(w * 0.3), tr = x + Math.round(w * 0.64);
  c.globalAlpha = 0.22;
  for (let yy = y - 2; yy < y + h + 1; yy++) for (let xx = x - 2; xx < x + w + 2; xx++) {
    if (xx >= tl && xx <= tr) continue;
    if (((xx + yy) & 3) === 0 || ((xx - yy) & 3) === 0) c.fillRect(xx, yy, 1, 1);
  }
  c.globalAlpha = 0.08; c.fillRect(x - 2, y - 2, tl - x + 2, h + 3); c.fillRect(tr + 1, y - 2, x + w + 2 - tr, h + 3);
  c.globalAlpha = 1;
  // 厚窗帘 + 帘杆
  const dc = shade('#4e2620', k), dw = w > 50 ? 12 : 9;
  for (const side of [0, 1]) {
    const xs = side ? x + w - 2 : x - dw - 1;
    for (let i = 0; i < dw + 3; i++) {
      const f = 0.6 + 0.42 * (0.5 + 0.5 * Math.sin(i * 1.3 + side * 1.7));
      R(c, xs + i, y - 8, 1, fy - y + 7, shade(dc, f));
    }
    R(c, xs, fy - 2, dw + 3, 1, shade(dc, 0.5));
  }
  R(c, x - dw - 6, y - 9, w + 2 * dw + 12, 1, shade('#8a7448', k)); P(c, x - dw - 7, y - 9, shade('#b09a60', k)); P(c, x + w + dw + 6, y - 9, shade('#b09a60', k));
  // 窗台 + 天竺葵
  R(c, x - 6, y + h + 2, w + 12, 3, shade('#c4c0b2', k)); R(c, x - 6, y + h + 2, w + 12, 1, shade('#dedad0', k)); A(c, 0.4, x - 6, y + h + 5, w + 12, 2, '#000');
  const px = x + Math.round(w * 0.24), py = y + h + 2, lr = rng(seed + 9);
  for (let i = 0; i < 18; i++) {
    const lx = px + Math.round((lr() - 0.5) * 15), ly = py - 9 - Math.round(lr() * 11);
    line(c, px, py - 7, lx, ly, shade('#1a2a14', k));
    fillEllipse(c, lx, ly, 2, 1, shade(lr() < 0.5 ? '#1c3418' : '#2c4a22', k));
  }
  for (let i = 0; i < 4; i++) { const fx = px + Math.round((lr() - 0.5) * 12), fy2 = py - 18 - Math.round(lr() * 5); R(c, fx - 1, fy2, 3, 2, shade('#9a2624', k)); P(c, fx, fy2 - 1, shade('#cc3c30', k)); }
  poly(c, [[px - 4, py - 7], [px + 5, py - 7], [px + 4, py], [px - 3, py]], shade('#7a3a22', k)); R(c, px - 4, py - 8, 10, 1, shade('#a04c2a', k));
  // 暖气片
  const rx = x + Math.round(w * 0.12), rw = Math.round(w * 0.76), ry = y + h + 10, rh = fy - 8 - ry;
  if (rh > 6) {
    for (let i = 0; i < rw; i += 3) { R(c, rx + i, ry, 2, rh, shade('#8e8c84', k * 0.85)); R(c, rx + i, ry, 1, rh, shade('#aaa89e', k * 0.85)); }
    R(c, rx - 2, ry + 2, rw + 4, 1, shade('#6a6862', k)); R(c, rx - 2, ry + rh - 3, rw + 4, 1, shade('#6a6862', k));
    R(c, rx - 4, ry + rh - 3, 2, fy - ry - rh + 3, shade('#6a6862', k));
  }
}
function stenka(c, x, y, w, yb, k, seed) {
  const wc = shade('#3e2414', k), wl = shade('#5e3a22', k), wd = shade('#1e1008', k);
  A(c, 0.45, x - 4, y + 3, 4, yb - y - 3, '#000');
  wood(c, x, y, w, yb - y, wc, seed, true);
  R(c, x, y, w, 2, wl); R(c, x, y, 1, yb - y, wl); R(c, x, yb - 1, w, 1, wd);
  const gx = x + 4, gy = y + 6, gw = w - 6, gh = 54, r = rng(seed);
  R(c, gx, gy, gw, gh, shade('#120c0a', k)); R(c, gx - 1, gy - 1, gw + 1, 1, wd);
  for (const sy of [gy + 17, gy + 34]) {
    R(c, gx, sy, gw, 1, shade('#5a5a60', k));
    for (let xx = gx + 2; xx < gx + gw - 3; xx += 4 + Math.floor(r() * 3)) {
      const g2 = 4 + Math.floor(r() * 6);
      R(c, xx, sy - g2, 2, g2, shade('#343a44', k)); P(c, xx, sy - g2, shade('#a4aec0', k)); P(c, xx + 1, sy - g2 + 2, shade('#6a7484', k));
    }
  }
  const bc = ['#5a2a24', '#2a3a4a', '#4a4a2a', '#3a2a3a', '#6a5a3a', '#2a4a3a', '#6a6450'];
  for (let xx = gx + 1; xx < gx + gw - 2;) {
    const bw = 2 + Math.floor(r() * 3), bh = 11 + Math.floor(r() * 6), col = shade(bc[Math.floor(r() * bc.length)], k * 0.8);
    R(c, xx, gy + gh - bh, bw, bh, col); R(c, xx, gy + gh - bh + 3, bw, 1, shade(col, 1.4));
    xx += bw + (r() < 0.15 ? 1 : 0);
  }
  R(c, gx + Math.floor(gw / 2), gy, 1, gh, wc);
  blend(c, 0.14, 'screen', () => { line(c, gx + 2, gy + gh - 4, gx + 16, gy + 2, '#8aa0e0'); line(c, gx + 5, gy + gh - 4, gx + 19, gy + 2, '#8aa0e0'); line(c, gx + gw / 2 + 3, gy + gh - 4, gx + gw / 2 + 17, gy + 2, '#8aa0e0'); });
  const ly = gy + gh + 4, dw2 = Math.floor((w - 6) / 2) - 2;
  for (let i = 0; i < 2; i++) {
    const dx = x + 4 + i * (dw2 + 2);
    R(c, dx, ly, dw2, yb - ly - 4, shade('#4a2c18', k)); R(c, dx, ly, dw2, 1, wl); R(c, dx, yb - 5, dw2, 1, wd);
    R(c, dx + (i ? 2 : dw2 - 3), ly + 10, 1, 4, shade('#b09060', k));
  }
}
function tvTable(c, L, k) {
  const { tx, ty, tvW, tvH } = L, y0 = ty + tvH, x0 = tx - 6, x1 = tx + tvW + 6, legY = L.fy + 14;
  const wc = shade('#4a2c18', k), wd = shade('#26160a', k), wl = shade('#6a4428', k);
  A(c, 0.35, x0 - 2, legY - 1, x1 - x0 + 4, 3, '#000');
  line(c, x0 + 9, y0 + 3, x0 + 7, legY - 5, wd, 2); line(c, x1 - 9, y0 + 3, x1 - 7, legY - 5, wd, 2);
  R(c, x0 + 6, y0 + 15, x1 - x0 - 12, 2, wd);
  line(c, x0 + 4, y0 + 3, x0 + 1, legY, wc, 2); line(c, x1 - 4, y0 + 3, x1 - 1, legY, wc, 2);
  R(c, x0, legY - 1, 2, 2, shade('#9a8048', k)); R(c, x1 - 2, legY - 1, 2, 2, shade('#9a8048', k));
  wood(c, x0, y0, x1 - x0, 4, wc, 3); R(c, x0, y0, x1 - x0, 1, wl); R(c, x0, y0 + 3, x1 - x0, 1, wd);
  const dc = shade('#d0c8b4', k);
  for (let x = tx + 4; x < tx + tvW - 4; x++) {
    const i = x - tx, d = 3 + Math.round(1.5 + 1.5 * Math.cos(i * Math.PI / 4));
    for (let j = 0; j < d; j++) if ((i + j) % 2 === 0 || j === 0 || j === d - 1) P(c, x, y0 + j, dc);
  }
}
function tvSet(c, L, k) {
  const { tx, ty, tvW, tvH, s } = L;
  const wc = shade('#5a3420', k), wd = shade('#2c180c', k), wl = shade('#80522e', k);
  A(c, 0.45, tx + 3, ty + 2, tvW, tvH, '#000');
  wood(c, tx, ty, tvW, tvH, wc, 11);
  R(c, tx + 1, ty, tvW - 2, 1, wl); R(c, tx, ty + 1, 1, tvH - 2, shade(wc, 1.12)); R(c, tx + tvW - 1, ty + 1, 1, tvH - 2, wd); R(c, tx + 1, ty + tvH - 1, tvW - 2, 1, wd);
  const pc = shade('#2a2522', k), pl = shade('#433c36', k);
  R(c, s.x - 4, s.y - 4, s.w + 8, s.h + 8, pc); R(c, s.x - 4, s.y - 4, s.w + 8, 1, pl); R(c, s.x - 4, s.y - 4, 1, s.h + 8, pl);
  R(c, s.x - 1, s.y - 1, s.w + 2, s.h + 2, '#030405');
  const px = s.x + s.w + 5, pw = tx + tvW - 4 - px, py = ty + 4, ph = tvH - 12;
  R(c, px, py, pw, ph, shade('#1e1a17', k)); R(c, px, py, pw, 1, pl);
  // 照“红宝石-714”彩电的照片：屏幕右边是一条黑色的控制面板——上面一列六个频道按键（亮着红点的是正在看的那个频道），
  // 中间四道滑杆，底下两个旋钮；屏幕下面没有按键，只有左下角一块铭牌
  const kx = px + Math.floor(pw / 2);
  for (let i = 0; i < 6; i++) { R(c, kx - 3, py + 3 + i * 4, 6, 2, shade('#8a8478', k)); R(c, kx - 3, py + 5 + i * 4, 6, 1, shade('#0a0908', k)); P(c, kx + 2, py + 3 + i * 4, i === 0 ? '#e04030' : shade('#3a3632', k)); }
  for (let i = 0; i < 4; i++) { R(c, px + 3 + i * 3, py + 29, 1, 8, shade('#0a0908', k)); P(c, px + 3 + i * 3, py + 31 + ((i * 3) % 5), shade('#b4ac94', k)); }
  for (const d of [-3, 3]) { fillEllipse(c, kx + d, py + ph - 3, 2, 2, shade('#3a3430', k)); P(c, kx + d, py + ph - 4, shade('#8a8278', k)); }
  const by = s.y + s.h + 6;
  R(c, s.x, by, 13, 2, shade('#b09450', k)); R(c, s.x + 1, by, 11, 1, shade('#d8c080', k));
  // 顶上的钩花垫 + 小花瓶
  const lc = shade('#d4ccb8', k);
  for (let xx = tx + 8; xx < tx + 42; xx++) { const d = 2 + Math.round(1 + Math.cos((xx - tx) * Math.PI / 3)); for (let j = 0; j < d; j++) if (j === 0 || ((xx + j) & 1) === 0 || j === d - 1) P(c, xx, ty - 1 + j, lc); }
  const vx = tx + 20, st = shade('#7a6a40', k), fl = shade('#a89058', k);
  line(c, vx, ty - 10, vx - 3, ty - 18, st); line(c, vx, ty - 10, vx + 2, ty - 19, st); line(c, vx, ty - 10, vx + 5, ty - 16, st);
  P(c, vx - 3, ty - 19, fl); P(c, vx + 2, ty - 20, fl); P(c, vx + 5, ty - 17, fl); P(c, vx - 4, ty - 18, fl);
  R(c, vx - 2, ty - 8, 5, 7, shade('#6a7c98', k)); R(c, vx - 1, ty - 10, 3, 2, shade('#6a7c98', k)); R(c, vx - 2, ty - 8, 1, 6, shade('#9aacc4', k));
  // 兔耳天线
  const ax = tx + tvW - 20, ay = ty;
  line(c, ax - 1, ay - 3, ax - 15, ay - 32, shade('#9a9a9e', k)); line(c, ax + 1, ay - 3, ax + 12, ay - 34, shade('#9a9a9e', k));
  P(c, ax - 15, ay - 33, shade('#c8c8cc', k)); P(c, ax + 12, ay - 35, shade('#c8c8cc', k));
  R(c, ax - 5, ay - 3, 11, 3, shade('#24201c', k)); R(c, ax - 5, ay - 3, 11, 1, pl);
}
function armchair(c, x, y, k, h) {
  const fab = shade('#4e2c26', k), fabD = shade('#2c1814', k), fabL = shade('#6a3e34', k), wd = shade('#5a3a22', k), W2 = 54;
  R(c, x - 7, y + 24, 9, h - y - 24, fabD); R(c, x + W2 - 2, y + 24, 9, h - y - 24, fabD);
  R(c, x - 8, y + 22, 11, 3, wd); R(c, x + W2 - 3, y + 22, 11, 3, wd);
  R(c, x - 8, y + 22, 11, 1, shade('#7a5434', k)); R(c, x + W2 - 3, y + 22, 11, 1, shade('#7a5434', k));
  R(c, x, y + 4, W2, h - y - 4, fab); R(c, x + 2, y + 1, W2 - 4, 3, fab); R(c, x + 5, y, W2 - 10, 1, fabL);
  for (let yy = y + 2; yy < h; yy += 4) for (let xx = x + 2 + ((yy >> 2) & 1) * 2; xx < x + W2 - 1; xx += 4) P(c, xx, yy, fabL);
  for (let yy = y + 14; yy < h; yy++) for (let xx = x; xx < x + W2; xx++) if ((yy - y - 14) / (h - y - 14) * 0.85 > bayer(xx, yy)) P(c, xx, yy, fabD);
  R(c, x, y + 4, 1, h - y - 4, fabD);
  for (const sx of [x + 17, x + 36]) { R(c, sx, y + 12, 1, h - y - 12, fabD); R(c, sx + 1, y + 12, 1, h - y - 12, fabL); }
  R(c, x + W2 - 1, y + 3, 1, h - y - 3, shade('#5a6aa8', k)); R(c, x + W2 - 4, y + 1, 2, 1, shade('#5a6aa8', k));
  const ax = x + 12, aw = W2 - 24, lc = shade('#cfc8b8', k);
  for (let yy = y - 1; yy < y + 10; yy++) for (let xx = ax; xx < ax + aw; xx++) {
    const d = yy - y, edge = 7 + Math.round(1.5 * Math.cos((xx - ax) * Math.PI / 3));
    if (d > edge) continue;
    if (d === edge || d < 1 || ((xx + yy) & 1) === 0) P(c, xx, yy, lc);
  }
}
function scrCorners(c, s, col) {
  c.fillStyle = col;
  [[s.x, s.y, 1, 1], [s.x + s.w - 1, s.y, -1, 1], [s.x, s.y + s.h - 1, 1, -1], [s.x + s.w - 1, s.y + s.h - 1, -1, -1]].forEach(q => {
    c.fillRect(q[0], q[1], 1, 1); c.fillRect(q[0] + q[2], q[1], 1, 1); c.fillRect(q[0], q[1] + q[3], 1, 1);
  });
}
/* 《天鹅湖》第二幕：照 1983 年大剧院的电视影片（别斯梅尔特诺娃、博加特廖夫）——灰青色的湖景天幕，上面几道暗云，
   湖边一排黑色的礁石，中间偏右有一座石拱；舞台地面是浅一些的灰青色。天幕上没有月亮。 */
function swanBase(c, s) {
  const st = s.y + s.h - 12;
  grad(c, s.x, s.y, s.w, st - s.y, ['#18262a', '#2a4044', '#3e5c5e', '#587a7a']);
  [[2, 3, 16], [20, 6, 20], [8, 10, 12], [30, 2, 14]].forEach(([dx, dy, ww]) => { A(c, 0.5, s.x + dx, s.y + dy, ww, 1, '#0e1618'); A(c, 0.35, s.x + dx + 2, s.y + dy + 1, ww - 5, 1, '#0e1618'); });
  // 礁石
  const rk = '#162022', rkL = '#2a3a3c';
  for (let x = s.x; x < s.x + s.w; x++) {
    const f = (x - s.x) / s.w, hh = Math.round(1 + noise1(x * 0.5, 9) * 3 + (f < 0.22 ? (0.22 - f) * 22 : 0) + (f > 0.55 && f < 0.92 ? 4 : 0));
    R(c, x, st - hh, 1, hh, rk); if (noise1(x * 0.9, 4) > 0.6) P(c, x, st - hh, rkL);
  }
  const ax0 = s.x + Math.round(s.w * 0.64);
  R(c, ax0, st - 7, 12, 2, rk); R(c, ax0 + 1, st - 8, 9, 1, rk); R(c, ax0 + 3, st - 5, 6, 5, '#4c6c6c'); P(c, ax0 + 3, st - 5, rk); P(c, ax0 + 8, st - 5, rk); // 石拱
  // 湖面的一线亮光、舞台
  R(c, s.x, st - 1, s.w, 1, '#6c8e8c');
  grad(c, s.x, st, s.w, s.y + s.h - st, ['#5c7c7c', '#7c9a98', '#6a8886']);
  glow(c, s.x + s.w / 2, st + 6, 18, 4, '#b8d0cc', 0.3, 3);
  scrCorners(c, s, '#030405');
}
/* 新闻：照 1991 年 8 月 19 日晚上《时间》节目的画面——女播音员一头红褐色的卷发，红外套，白底细条纹的衬衫，领口一枚胸针，
   低头念手里的稿子；身后左边是亮蓝色的背景，右边是深蓝色的隔板，上面挂着红色的“В”台标。 */
function newsBase(c, s) {
  const split = s.x + Math.round(s.w * 0.62);
  grad(c, s.x, s.y, split - s.x, s.h, ['#5a70e6', '#6478ea', '#5466d8']);
  grad(c, split, s.y, s.x + s.w - split, s.h, ['#1e2c7c', '#283a94', '#22308a']);
  R(c, split, s.y, 1, s.h, '#141e5a');
  for (let x = split + 3; x < s.x + s.w; x += 4) A(c, 0.25, x, s.y, 1, s.h, '#141e5a');
  // “В”台标
  const bx = s.x + s.w - 13, by = s.y + 4;
  R(c, bx, by, 9, 8, '#d83a5c'); R(c, bx, by, 9, 1, '#f07090'); R(c, bx, by + 7, 9, 1, '#a02444');
  R(c, bx + 2, by + 2, 1, 4, '#f6d8e0'); R(c, bx + 2, by + 2, 4, 1, '#f6d8e0'); R(c, bx + 2, by + 4, 5, 1, '#f6d8e0'); R(c, bx + 2, by + 6, 5, 1, '#f6d8e0'); P(c, bx + 6, by + 3, '#f6d8e0'); P(c, bx + 6, by + 5, '#f6d8e0');
  const ax = s.x + Math.floor(s.w / 2), hy = s.y + 9, skin = '#d8aa8c', skinD = '#a87c64', hair = '#7c4a2c', hairD = '#54301c', hairL = '#9c6238';
  const red = '#c22a34', redD = '#8c1c26', redL = '#dc4650';
  // 卷发：蓬起来的一圈
  fillEllipse(c, ax, hy + 2, 6, 5, hair); R(c, ax - 6, hy + 2, 2, 5, hair); R(c, ax + 5, hy + 2, 2, 5, hair);
  [[-5, 0], [-3, -3], [1, -3], [4, -1], [-6, 3], [6, 3], [5, 6]].forEach(([dx, dy]) => P(c, ax + dx, hy + dy, hairL));
  [[-4, -1], [0, -2], [3, -2], [-6, 5], [6, 5]].forEach(([dx, dy]) => P(c, ax + dx, hy + dy, hairD));
  // 红外套、条纹衬衫、胸针
  poly(c, [[ax - 3, hy + 9], [ax + 4, hy + 9], [ax + 11, hy + 12], [ax + 12, s.y + 29], [ax - 11, s.y + 29], [ax - 10, hy + 12]], red);
  line(c, ax - 3, hy + 9, ax - 10, hy + 12, redL); line(c, ax + 4, hy + 9, ax + 11, hy + 12, redL);
  line(c, ax - 2, hy + 10, ax - 4, hy + 19, redD); line(c, ax + 3, hy + 10, ax + 5, hy + 19, redD);
  poly(c, [[ax - 2, hy + 9], [ax + 3, hy + 9], [ax + 2, hy + 18], [ax - 1, hy + 18]], '#eeeeea');
  for (let y = hy + 10; y < hy + 18; y += 2) R(c, ax - 1, y, 3, 1, '#b8bcc8');
  P(c, ax, hy + 11, '#6a6e7a'); P(c, ax + 1, hy + 11, '#9a9eaa');
  R(c, ax - 1, hy + 8, 3, 1, skinD);
  R(c, ax - 3, hy + 1, 7, 7, skin); R(c, ax + 3, hy + 2, 1, 5, skinD); R(c, ax - 2, hy + 7, 5, 1, skinD);
  R(c, ax - 4, hy - 1, 9, 2, hair); R(c, ax - 3, hy - 2, 7, 1, hair); P(c, ax - 3, hy + 1, hair); P(c, ax + 3, hy + 1, hair);
  P(c, ax - 2, hy + 3, '#2a1a14'); P(c, ax + 2, hy + 3, '#2a1a14'); P(c, ax, hy + 4, skinD);
  R(c, ax - 1, hy + 6, 3, 1, '#a04a48');
  // 桌面、手里的稿子
  R(c, s.x, s.y + 27, s.w, s.h - 27, '#1c1a22'); R(c, s.x, s.y + 27, s.w, 1, '#4a4650');
  poly(c, [[ax - 6, s.y + 28], [ax + 5, s.y + 26], [ax + 7, s.y + 30], [ax - 4, s.y + 32]], '#e8eaec'); R(c, ax - 9, s.y + 26, 3, 2, skin); R(c, ax + 6, s.y + 26, 3, 2, skin);
  scrCorners(c, s, '#030405');
}

Art.scene('tv', {
  base(c, w, h, o) {
    const tod = o.tod || 'dawn', k = ROOMK[tod] || 0.8, L = tvLay(w, h), fy = L.fy, sh = col => shade(col, k);
    wallpaper(c, 0, 0, w, fy, [sh('#3c3826'), sh('#4e4832'), sh('#33301f'), sh('#6a5c3c')]);
    for (let i = 0; i < 12; i++) A(c, 0.05, 0, 0, w, 12 - i, '#000');
    aptWindow(c, L.win, tod, k, fy, 31);
    // 地板（木条）+ 踢脚线
    R(c, 0, fy, w, h - fy, sh('#2c1c12'));
    for (let y = fy, g = 3, i = 0; y < h; i++) {
      const y2 = Math.min(h, y + g);
      R(c, 0, y2 - 1, w, 1, sh('#1c1008'));
      if (i % 2) A(c, 0.05, 0, y, w, y2 - y - 1, '#fff');
      for (let x = Math.floor(hash(i) * 40); x < w; x += 44 + g * 3) R(c, x, y, 1, y2 - y, sh('#1c1008'));
      y = y2; g += 1;
    }
    R(c, 0, fy - 4, w, 4, sh('#2a1a10')); R(c, 0, fy - 4, w, 1, sh('#4a3020'));
    // 地毯
    const rc = L.tx + L.tvW / 2 - (L.wide ? 40 : 0), ry = fy + 9;
    poly(c, [[rc - 62, ry], [rc + 62, ry], [rc + 96, h + 1], [rc - 96, h + 1]], sh('#2c1218'));
    poly(c, [[rc - 58, ry + 2], [rc + 58, ry + 2], [rc + 90, h + 1], [rc - 90, h + 1]], sh('#5a1c18'));
    poly(c, [[rc - 51, ry + 6], [rc + 51, ry + 6], [rc + 80, h + 1], [rc - 80, h + 1]], sh('#33182a'));
    poly(c, [[rc - 48, ry + 8], [rc + 48, ry + 8], [rc + 76, h + 1], [rc - 76, h + 1]], sh('#5e2018'));
    poly(c, [[rc, ry + 12], [rc + 34, ry + 26], [rc, h + 12], [rc - 34, ry + 26]], sh('#33182a'));
    poly(c, [[rc, ry + 16], [rc + 22, ry + 26], [rc, h], [rc - 22, ry + 26]], sh('#7a4a26'));
    for (let x = rc - 56; x < rc + 56; x += 3) P(c, x, ry + 4, sh('#8a5a30'));
    // 窗光落在地板上
    const W = L.win;
    if (tod !== 'night') blend(c, tod === 'day' ? 0.07 : 0.09, 'screen', () => poly(c, [[W.x + 3, fy], [W.x + W.w - 3, fy], [W.x + W.w + 44, h], [W.x + 22, h]], tod === 'day' ? '#a0a8b4' : '#d08850'));
    else blend(c, 0.05, 'screen', () => poly(c, [[W.x + 3, fy], [W.x + W.w - 3, fy], [W.x + W.w + 44, h], [W.x + 22, h]], '#4a60a0'));
    if (L.wide) stenka(c, L.tx + L.tvW + 14, 24, w - (L.tx + L.tvW + 14) + 4, fy + 6, k, 41);
    tvTable(c, L, k);
    tvSet(c, L, k);
    if (L.wide) armchair(c, L.tx - 66, 122, k, h);
    // 环境光：窗边暖光 + 电视蓝光
    glow(c, W.x + W.w / 2, W.y + W.h / 2, W.w * 0.9, W.h * 0.6, tod === 'night' ? '#304070' : '#b07050', 0.06, 4);
    const s = L.s;
    glow(c, s.x + s.w / 2, s.y + s.h / 2 + 8, 118, 80, '#2a48a8', tod === 'night' ? 0.1 : 0.065, 5);
    glow(c, s.x + s.w / 2, fy + 14, 50, 8, '#3a58b8', 0.06, 3);
    vignette(c, w, h, 0.9, 26);
    if (o.news) newsBase(c, s); else swanBase(c, s);
  },
  anim(c, w, h, t, o) {
    const L = tvLay(w, h), s = L.s;
    const fl = 0.5 + 0.5 * Math.sin(t * 31) * Math.sin(t * 7.7 + 1);
    if (o.news) {
      const ax = s.x + Math.floor(s.w / 2), hy = s.y + 9;
      if (hash(Math.floor(t * 7)) > 0.45) { R(c, ax - 1, hy + 6, 3, 1, '#3a1a16'); P(c, ax, hy + 7, '#5a2e26'); }
      if ((t % 4.3) < 0.14) { P(c, ax - 2, hy + 3, '#d8aa8c'); P(c, ax + 2, hy + 3, '#d8aa8c'); }
      if (Math.floor(t * 0.5) % 3 === 0) R(c, ax - 9 + (Math.floor(t * 3) % 2), s.y + 26, 3, 2, '#d8aa8c');
    } else {
      // 四只小天鹅：手挽手横移，脚步交替，同步甩头
      const fb = s.y + s.h - 4, gx = s.x + Math.round(s.w / 2 + Math.sin(t * 0.9) * 8) - 12;
      const step = Math.floor(t * 4) % 2, tilt = Math.floor(t * 2) % 2 ? 1 : -1, y = fb - 7 - (step ? 0 : 1);
      const W = '#f2f6f2', S = '#a8bcb8';
      c.globalAlpha = 0.5; R(c, gx - 1, fb + 1, 25, 1, '#2c4444'); c.globalAlpha = 1;
      R(c, gx, y + 1, 23, 1, W);
      for (let i = 0; i < 4; i++) {
        const x = gx + i * 6;
        P(c, x + 2 + tilt, y, W);
        P(c, x + 2, y + 2, W); R(c, x + 1, y + 3, 3, 1, W); R(c, x, y + 4, 5, 1, W); R(c, x + 1, y + 5, 3, 1, S);
        if (step) { R(c, x + 1, y + 5, 1, fb - y - 4, W); R(c, x + 3, y + 5, 1, 2, W); P(c, x + 4, y + 6, W); }
        else { R(c, x + 1, y + 5, 1, fb - y - 4, W); R(c, x + 3, y + 5, 1, fb - y - 4, W); }
      }
    }
    for (let y = s.y + 1; y < s.y + s.h; y += 2) A(c, 0.2, s.x, y, s.w, 1, '#000');
    A(c, 0.025 + 0.05 * fl, s.x, s.y, s.w, s.h, o.news ? '#cfe0ff' : '#d8f0ec');
    const rb = Math.floor((t * 9) % (s.h + 10)) - 5;
    if (rb > 0 && rb < s.h - 3) A(c, 0.05, s.x, s.y + rb, s.w, 3, '#ffffff');
    A(c, 0.1, s.x + 2, s.y + 2, 9, 1, '#ffffff'); A(c, 0.07, s.x + 2, s.y + 3, 1, 5, '#ffffff');
    scrCorners(c, s, '#030405');
    glow(c, s.x + s.w / 2, s.y + s.h / 2 + 10, 90, 64, '#2a4aa0', 0.012 + 0.03 * fl, 2);
  },
});

/* ======================================================================
   2. PRESS —— 紧急状态委员会记者会
   ====================================================================== */
function pressLay(w) {
  const sp = Math.min(56, Math.floor((w - 20) / 5)), cx = Math.round(w / 2);
  return { sp, cx, ty: 104, xs: [0, 1, 2, 3, 4].map(i => cx + (i - 2) * sp) };
}
/* 照 1991 年 8 月 19 日记者会的照片画。左→右：季贾科夫（深色头发、最深的一身西装、花领带）、斯塔罗杜布采夫（浅色头发、蓝灰西装）、
   普戈（灰发、灰西装、深色领带，没戴眼镜）、亚纳耶夫（深灰头发、浅灰西装，手在抖）、巴克拉诺夫（深色头发、浅灰西装、浅蓝条纹领带）。
   背后是灰蓝色的打褶幕布，桌子正面是深红褐色的木板，每人面前一支银色话筒。 */
const OFFICIALS = [
  { hair: '#3a332c', dh: 0, tie: '#5a2c2c', bald: 0, gl: 0, suit: '#3a3d46' },
  { hair: '#a89270', dh: 1, tie: '#22263a', bald: 0, gl: 0, suit: '#6c7a8c' },
  { hair: '#9a968c', dh: -1, tie: '#1e2230', bald: 0, gl: 0, suit: '#7c8288' },
  { hair: '#56504a', dh: 0, tie: '#5a5c62', bald: 0, gl: 0, suit: '#9aa0a0' },
  { hair: '#3a3028', dh: 2, tie: '#7a94b4', bald: 0, gl: 0, suit: '#8e9498' },
];
const YI = 3; // 亚纳耶夫的位置
const SKIN = '#c49676', SKIND = '#946a52', SHIRT = '#e0e0d8';
function official(c, x, ty, p) {
  const SUIT = p.suit, top = ty - 31 + p.dh, suitL = shade(p.suit, 1.25), skinL = '#dcae8c';
  poly(c, [[x - 4, top + 9], [x + 5, top + 9], [x + 10, top + 12], [x + 11, ty + 1], [x - 10, ty + 1], [x - 9, top + 12]], SUIT);
  line(c, x - 4, top + 9, x - 9, top + 12, suitL); line(c, x + 4, top + 9, x + 9, top + 12, suitL);
  line(c, x - 2, top + 10, x - 4, top + 19, suitL); line(c, x + 2, top + 10, x + 4, top + 19, suitL);
  poly(c, [[x - 2, top + 9], [x + 3, top + 9], [x, top + 17]], SHIRT);
  R(c, x, top + 10, 1, 7, p.tie);
  R(c, x - 1, top + 8, 3, 1, SKIND);
  R(c, x - 3, top, 7, 8, SKIN); R(c, x + 3, top + 1, 1, 6, SKIND); R(c, x - 2, top + 7, 5, 1, SKIND); R(c, x - 2, top + 1, 2, 1, skinL);
  R(c, x - 4, top + 3, 1, 2, SKIND); R(c, x + 4, top + 3, 1, 2, SKIND);
  if (p.bald) { R(c, x - 4, top + 1, 1, 2, p.hair); R(c, x + 4, top + 1, 1, 2, p.hair); P(c, x - 3, top + 1, p.hair); P(c, x + 3, top + 1, p.hair); }
  else { R(c, x - 3, top - 1, 7, 2, p.hair); R(c, x - 4, top, 1, 3, p.hair); R(c, x + 4, top, 1, 3, p.hair); P(c, x + 2, top + 1, p.hair); }
  P(c, x - 2, top + 3, '#2a1c16'); P(c, x + 2, top + 3, '#2a1c16');
  if (p.gl) { R(c, x - 3, top + 3, 7, 1, '#1e1a18'); P(c, x - 2, top + 3, '#7a8088'); P(c, x + 2, top + 3, '#7a8088'); }
  P(c, x, top + 4, SKIND); R(c, x - 1, top + 6, 3, 1, '#7a4c3c');
  return top;
}
const _pressCrowd = {};
function pressCrowd(w, h) {
  const key = w + 'x' + h; if (_pressCrowd[key]) return _pressCrowd[key];
  const r = rng(4242), out = [];
  for (let row = 0; row < 2; row++) {
    const n = Math.max(4, Math.round(w / (row ? 30 : 22))), s = row ? 1.25 : 1;
    for (let i = 0; i < n; i++) {
      const x = Math.round((i + 0.5) * w / n + (r() - 0.5) * 10), hy = (row ? h - 14 : 140) + Math.round(r() * 5);
      const q = r(), kind = (row === 1 && i === 1 && w >= 240) ? 'tv' : q < 0.22 ? 'raise' : q < (row ? 0.5 : 0.7) ? 'cam' : 'head';
      const hr = Math.round(6 * s), vr = Math.round(7 * s);
      const cx = kind === 'raise' ? x + Math.round((r() - 0.5) * 6) : x, cy = kind === 'raise' ? hy - Math.round(17 * s) : hy;
      out.push({ x, hy, s, hr, vr, kind, cx, cy, fx: kind === 'raise' ? cx + 1 : x + 1, fy: kind === 'raise' ? cy - 7 : hy - vr - 3 });
    }
  }
  out.sort((a, b) => a.hy - b.hy);
  return (_pressCrowd[key] = out);
}
function journalist(c, j) {
  const { x, hy, s, hr, vr } = j, B = '#040407', Hd = '#08080d', rim = '#30344c', CB = '#121218';
  fillEllipse(c, x, hy + Math.round(20 * s), Math.round(16 * s), Math.round(12 * s), B);
  if (j.kind === 'cam') {
    line(c, x - hr, hy + 7, x - hr - 4, hy + 2, B, 3); line(c, x + hr, hy + 7, x + hr + 4, hy + 2, B, 3);
    R(c, x - hr - 3, hy - 2, hr * 2 + 6, 5, CB); R(c, x - hr - 3, hy - 2, hr * 2 + 6, 1, '#2c2c38');
    P(c, x - hr - 5, hy + 1, rim); P(c, x + hr + 5, hy + 1, rim);
  } else if (j.kind === 'raise') {
    line(c, x - 6, hy + 8, j.cx - 4, j.cy + 3, B, 2); line(c, x + 6, hy + 8, j.cx + 4, j.cy + 3, B, 2);
  }
  fillEllipse(c, x, hy, hr, vr, Hd);
  for (let i = -hr + 2; i <= hr - 2; i++) P(c, x + i, hy - Math.round(vr * Math.sqrt(1 - (i * i) / (hr * hr))) + 1, rim);
  P(c, x - hr, hy + 1, rim); P(c, x + hr, hy + 1, rim);
  if (j.kind === 'cam' || j.kind === 'raise') {
    const fx = j.fx, fy = j.fy;
    if (j.kind === 'raise') {
      const { cx, cy } = j;
      R(c, cx - 5, cy - 3, 11, 7, CB); R(c, cx - 5, cy - 3, 11, 1, '#2c2c38');
      R(c, cx - 7, cy, 2, 3, '#2a1e1a'); R(c, cx + 6, cy, 2, 3, '#2a1e1a');
    }
    R(c, fx - 3, fy - 1, 6, 5, '#1a1a20'); R(c, fx - 2, fy, 4, 2, '#4a4a52'); R(c, fx - 1, fy + 4, 2, 2, '#1a1a20');
  } else if (j.kind === 'tv') {
    R(c, x - 4, hy - 12, 23, 9, '#15151b'); R(c, x - 4, hy - 12, 23, 1, '#2c2c36'); R(c, x + 13, hy - 14, 7, 12, '#1e1e26'); R(c, x + 13, hy - 14, 7, 1, '#34343e');
    R(c, x - 9, hy - 10, 5, 6, '#0a0a0e'); line(c, x + 2, hy - 13, x + 8, hy - 16, '#1a1a20', 2);
  }
}
Art.scene('press', {
  base(c, w, h) {
    const L = pressLay(w), cx = L.cx, ty = L.ty;
    // 灰蓝色的打褶幕布
    for (let x = 0; x < w; x++) {
      const f = Math.sin(x * 0.46 + Math.sin(x * 0.07) * 2.2);
      R(c, x, 0, 1, ty + 4, f > 0.5 ? '#8a939a' : f > -0.1 ? '#78828a' : f > -0.65 ? '#646e76' : '#505a62');
    }
    R(c, 0, 0, w, 3, '#2a3036'); for (let i = 0; i < 10; i++) A(c, 0.05 * (10 - i), 0, 3 + i, w, 1, '#000');
    // 幕布上的人影
    L.xs.forEach(x => { c.globalAlpha = 0.14; fillEllipse(c, x + 4, ty - 14, 13, 16, '#000'); c.globalAlpha = 1; });
    const tops = L.xs.map((x, i) => official(c, x, ty, OFFICIALS[i]));
    // 桌上：文件、袖子、手（中间人物的手在 anim 中画）、麦克风、矿泉水
    L.xs.forEach((x, i) => {
      const SUIT = OFFICIALS[i].suit;
      R(c, x - 8, ty - 1, 16, 1, '#ecece4');
      R(c, x - 10, ty - 4, 4, 4, SUIT); R(c, x + 7, ty - 4, 4, 4, SUIT);
      if (i !== YI) { R(c, x - 6, ty - 2, 4, 2, SKIN); R(c, x + 3, ty - 2, 4, 2, SKIN); P(c, x - 6, ty - 1, SHIRT); P(c, x + 6, ty - 1, SHIRT); }
      // 每人面前一支银色话筒，立在矮座上
      const hx = x + (i === YI ? 0 : i < YI ? 4 : -4), hy = tops[i] + 14;
      R(c, hx - 2, ty - 2, 5, 1, '#2a2a2e'); R(c, hx, hy + 3, 1, ty - 2 - hy - 3, '#3a3a40');
      R(c, hx - 1, hy, 3, 4, '#c8c8cc'); R(c, hx - 1, hy, 1, 4, '#f0f0f0'); P(c, hx + 1, hy + 3, '#8a8a90');
      if (i === YI) { R(c, x - 9, ty - 2, 7, 2, '#6a1c1c'); R(c, x + 3, ty - 1, 8, 1, '#f4f4ec'); P(c, x - 4, ty - 3, '#b8c0c8'); P(c, x - 3, ty - 3, '#b8c0c8'); } // 文件夹、稿纸、摘下来的眼镜
    });
    // 长桌：深红褐色的木板
    const th = 28;
    R(c, 0, ty + th, w, h - ty - th, '#1a1614');
    grad(c, 0, ty + th, w, h - ty - th, ['#2a2420', '#1a1614', '#0e0c0b']);
    R(c, 2, ty, w - 4, 3, '#7a3426'); R(c, 2, ty, w - 4, 1, '#a45a40');
    grad(c, 2, ty + 3, w - 4, th - 3, ['#5e1e18', '#521914', '#40120f']);
    for (let x = 2; x < w - 2; x++) { const f = noise1(x * 0.33, 7); if (f > 0.66) A(c, 0.14, x, ty + 4, 1, th - 4, '#c06a4a'); else if (f < 0.3) A(c, 0.16, x, ty + 4, 1, th - 4, '#000'); }
    for (let x = cx % 64; x < w; x += 64) R(c, x, ty + 3, 1, th - 3, '#2e0c0a');
    A(c, 0.35, 2, ty + 3, w - 4, 2, '#000');
    R(c, 2, ty + th - 1, w - 4, 1, '#2a0c0a');
    R(c, 0, ty, 2, th, '#140a08'); R(c, w - 2, ty, 2, th, '#140a08');
    pressCrowd(w, h).forEach(j => journalist(c, j));
    vignette(c, w, h, 0.6, 22);
  },
  anim(c, w, h, t) {
    const L = pressLay(w), x = L.xs[YI], ty = L.ty;
    const j = Math.floor(t * 13);
    const jx1 = Math.floor(hash(j) * 3) - 1, jy1 = hash(j + 99) < 0.4 ? -1 : 0, jx2 = Math.floor(hash(j + 7) * 3) - 1, jy2 = hash(j + 51) < 0.4 ? -1 : 0;
    R(c, x - 6 + jx1, ty - 2 + jy1, 4, 2, SKIN); P(c, x - 3 + jx1, ty - 3 + jy1, SKIN); P(c, x - 6 + jx1, ty - 1 + jy1, SHIRT);
    R(c, x + 3 + jx2, ty - 2 + jy2, 4, 2, SKIN); P(c, x + 3 + jx2, ty - 3 + jy2, SKIN); P(c, x + 6 + jx2, ty - 1 + jy2, SHIRT);
    const crowd = pressCrowd(w, h), cams = crowd.filter(q => q.kind === 'cam' || q.kind === 'raise');
    crowd.forEach(q => { if (q.kind === 'tv') P(c, q.x + 18, q.hy - 12, (Math.floor(t * 1.5) % 2) ? '#ff3020' : '#4a1010'); });
    if (!cams.length) return;
    // 闪光灯：两路、各自不到一秒一次，任意一秒内最多闪两下；整幅画面只是微微一亮（光敏安全），亮点留在相机上
    [[0.8, 3], [0.55, 17]].forEach(ch => {
      const tt = t * ch[0] + ch[1] * 0.137, slot = Math.floor(tt), ph = tt - slot;
      if (hash(slot * 31 + ch[1]) > 0.6 || ph > 0.2) return;
      const q = cams[Math.floor(hash(slot * 17 + ch[1] * 3) * cams.length)], I = 1 - ph / 0.2;
      blend(c, 0.05 * I, 'screen', () => R(c, 0, 0, w, h, '#c8d4ff'));
      glow(c, q.fx, q.fy + 1, 8, 7, '#ffffff', 0.45 * I, 3);
      c.globalAlpha = Math.min(1, I * 1.5);
      R(c, q.fx - 2, q.fy, 4, 2, '#ffffff'); R(c, q.fx - 8, q.fy + 1, 16, 1, '#ffffff'); R(c, q.fx, q.fy - 6, 1, 14, '#ffffff');
      c.globalAlpha = 1;
    });
  },
});

/* ======================================================================
   3. PHONE —— 办公桌，三部电话（窗外的天色随时段变化）
   ====================================================================== */
function phoneLay(w) {
  const wide = w >= 240;
  return { wide, lx: Math.round(w * 0.17),
    phones: [{ k: 'beige', x: Math.round(w * 0.67), y: 123 }, { k: 'white', x: Math.round(w * 0.47), y: 141 }, { k: 'black', x: Math.round(w * 0.86), y: 147 }],
    win: wide ? { x: Math.round(w * 0.42), y: 10, w: 132, h: 74 } : { x: 46, y: 10, w: 88, h: 74 } };
}
const _cityLights = {};
function nightCity(c, x, y, w, h, seed, lights) {
  grad(c, x, y, w, h, ['#03040a', '#070a16', '#0e1222', '#1c1a26']);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const r = rng(seed);
  for (let i = 0; i < w * h / 70; i++) P(c, x + r() * w, y + r() * h * 0.5, r() < 0.25 ? '#8a90aa' : '#30344a');
  glow(c, x + w / 2, y + h, w * 0.7, 18, '#6a4a30', 0.2, 4);
  const lit = (bx, by, bw, bh, p) => { for (let yy = by + 2; yy < by + bh - 1; yy += 3) for (let xx = bx + 1; xx < bx + bw - 1; xx += 2) { const q = r(); if (q < p) P(c, xx, yy, q < p * 0.35 ? '#e8b860' : '#8a6a3a'); } };
  let bx = x - 4;
  while (bx < x + w) { const bw = 5 + Math.floor(r() * 10), bh = 5 + Math.floor(r() * 12); R(c, bx, y + h - bh, bw, bh, '#0c0e16'); lit(bx, y + h - bh, bw, bh, 0.12); bx += bw + Math.floor(r() * 2); }
  // 斯大林式高楼
  const sx = x + Math.round(w * 0.34), col = '#1c1e2a', b = y + h;
  R(c, sx - 13, b - 24, 27, 24, col); R(c, sx - 8, b - 36, 17, 12, col); R(c, sx - 5, b - 45, 11, 9, col); R(c, sx - 3, b - 51, 7, 6, col);
  R(c, sx - 1, b - 58, 3, 7, col); R(c, sx, b - 65, 1, 7, col);
  const hl = '#3a3a46'; R(c, sx - 13, b - 24, 1, 24, hl); R(c, sx - 8, b - 36, 1, 12, hl); R(c, sx - 5, b - 45, 1, 9, hl); R(c, sx - 3, b - 51, 1, 6, hl); R(c, sx - 1, b - 58, 1, 7, hl);
  R(c, sx - 13, b - 25, 27, 1, hl); R(c, sx - 8, b - 37, 17, 1, hl); R(c, sx - 5, b - 46, 11, 1, hl);
  lit(sx - 13, b - 24, 27, 24, 0.2); lit(sx - 8, b - 36, 17, 12, 0.18); lit(sx - 5, b - 45, 11, 9, 0.15);
  P(c, sx, b - 66, '#d03a30'); glow(c, sx, b - 66, 2, 2, '#ff4030', 0.25, 2);
  // 近处板楼
  bx = x + Math.round(w * 0.6);
  while (bx < x + w + 4) {
    const bw = 14 + Math.floor(r() * 14), bh = 20 + Math.floor(r() * 18);
    R(c, bx, b - bh, bw, bh, '#090a10'); lit(bx, b - bh, bw, bh, 0.14);
    lights.push([bx + Math.floor(bw / 2), b - bh - 1]);
    bx += bw + 3 + Math.floor(r() * 6);
  }
  c.restore();
}
/* 白天、清晨、黄昏窗外的城市（夜里用 nightCity） */
function dayCity(c, x, y, w, h, seed, tod) {
  const sk = SKY[tod] || SKY.day, hz = sk[sk.length - 1], low = tod !== 'day';
  grad(c, x, y, w, h, sk);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (low) glow(c, x + w * 0.7, y + h + 2, w * 0.8, h * 0.4, '#e09858', 0.18, 4);
  const r = rng(seed);
  const far = mix(hz, low ? '#2a2630' : '#5c6068', 0.5), mid = mix(hz, low ? '#201c26' : '#4a4e56', 0.72), near = mix(hz, low ? '#16141c' : '#3a3d44', 0.88);
  const wins = (bx, by, bw, bh, col) => { for (let yy = by + 2; yy < by + bh - 1; yy += 3) for (let xx = bx + 1; xx < bx + bw - 1; xx += 2) { const q = r(); if (low ? q < 0.05 : q < 0.4) P(c, xx, yy, low ? '#e0b060' : shade(col, 0.82)); } };
  let bx = x - 4;
  while (bx < x + w) { const bw = 5 + Math.floor(r() * 10), bh = 5 + Math.floor(r() * 12); R(c, bx, y + h - bh, bw, bh, far); wins(bx, y + h - bh, bw, bh, far); bx += bw + Math.floor(r() * 2); }
  // 斯大林式高楼
  const sx = x + Math.round(w * 0.34), b = y + h, hl = mix(mid, hz, 0.45);
  R(c, sx - 13, b - 24, 27, 24, mid); R(c, sx - 8, b - 36, 17, 12, mid); R(c, sx - 5, b - 45, 11, 9, mid); R(c, sx - 3, b - 51, 7, 6, mid);
  R(c, sx - 1, b - 58, 3, 7, mid); R(c, sx, b - 65, 1, 7, mid);
  R(c, sx - 13, b - 24, 1, 24, hl); R(c, sx - 8, b - 36, 1, 12, hl); R(c, sx - 5, b - 45, 1, 9, hl); R(c, sx - 3, b - 51, 1, 6, hl);
  R(c, sx - 13, b - 25, 27, 1, hl); R(c, sx - 8, b - 37, 17, 1, hl); R(c, sx - 5, b - 46, 11, 1, hl);
  wins(sx - 13, b - 24, 27, 24, mid); wins(sx - 8, b - 36, 17, 12, mid);
  P(c, sx, b - 66, low ? '#d03a30' : '#b8a060');
  // 近处板楼
  bx = x + Math.round(w * 0.6);
  while (bx < x + w + 4) { const bw = 14 + Math.floor(r() * 14), bh = 20 + Math.floor(r() * 18); R(c, bx, b - bh, bw, bh, near); R(c, bx, b - bh, 1, bh, mix(near, hz, 0.3)); wins(bx, b - bh, bw, bh, near); bx += bw + 3 + Math.floor(r() * 6); }
  c.restore();
}
const PHPAL = { white: ['#d6d2c6', '#eeeae0', '#9a968a', '#5a564c'], beige: ['#a89070', '#c4ac88', '#7a6448', '#4a3c2c'], black: ['#1c1c20', '#44444e', '#0c0c0e', '#050505'] };
function drawPhone(c, x, y, kind, lk, ring, blink, t) {
  const [b, l, d, dd] = PHPAL[kind].map(col => shade(mix(col, '#f0b070', 0.1), lk));
  c.globalAlpha = 0.45; R(c, x - 13, y - 1, 28, 3, '#000'); c.globalAlpha = 1;
  if (ring) x += (Math.floor(t * 28) % 2) ? 1 : -1;
  const oy = ring && (Math.floor(t * 14) % 2) ? -1 : 0;
  poly(c, [[x - 12, y], [x + 12, y], [x + 9, y - 10], [x - 9, y - 10]], b);
  line(c, x + 9, y - 10, x + 12, y - 1, d); R(c, x - 12, y - 1, 25, 1, dd);
  R(c, x - 9, y - 11, 18, 2, l);
  if (kind === 'black') { R(c, x - 8, y - 11, 6, 1, shade('#7a7a88', lk)); P(c, x - 11, y - 3, shade('#4a4a56', lk)); }
  R(c, x - 8, y - 13, 3, 2, d); R(c, x + 5, y - 13, 3, 2, d);
  const hy = y - 15 + oy;
  R(c, x - 10, hy, 20, 2, b); R(c, x - 10, hy, 20, 1, l);
  R(c, x - 13, hy - 1, 5, 4, b); R(c, x + 8, hy - 1, 5, 4, b);
  R(c, x - 13, hy - 1, 5, 1, l); R(c, x + 8, hy - 1, 5, 1, l); R(c, x - 13, hy + 2, 5, 1, d); R(c, x + 8, hy + 2, 5, 1, d);
  if (kind === 'white') {
    // 政府专线电话（“вертушка”）：没有拨号盘，机身正中是一枚黄铜的苏联国徽（照实物照片：整枚都是金色的）
    const G = shade('#c8a040', lk), Gd = shade('#8a6a24', lk), Gl = shade('#ecd070', lk);
    fillEllipse(c, x, y - 5, 3, 3, G); fillEllipse(c, x, y - 5, 2, 2, Gd); P(c, x, y - 5, Gl); P(c, x - 1, y - 6, Gl); P(c, x, y - 7, G); P(c, x - 2, y - 4, G); P(c, x + 2, y - 4, G);
  } else {
    const dc = kind === 'beige' ? shade('#e0d4b8', lk) : shade('#2c2c32', lk), hc = kind === 'beige' ? shade('#6a5a40', lk) : shade('#9a9aa0', lk);
    fillEllipse(c, x, y - 5, 4, 3, dc);
    for (let i = 0; i < 8; i++) { const a = -Math.PI * 0.2 + i * 0.72; P(c, x + Math.round(Math.cos(a) * 3), y - 5 + Math.round(Math.sin(a) * 2), hc); }
    P(c, x, y - 5, kind === 'beige' ? shade('#c8b890', lk) : shade('#d8d8d0', lk));
  }
  for (let i = 0; i < 6; i++) P(c, x - 13 - (i % 2), y - 2 - i, d);
  P(c, x + 8, y - 3, blink ? '#ff6a3a' : shade('#3a1810', lk));
  if (blink) {
    glow(c, x + 8, y - 3, 5, 4, '#ff6030', 0.45, 2);
    c.globalAlpha = 0.6; c.fillStyle = '#f0e0b0';
    c.fillRect(x - 16, hy - 3, 1, 2); c.fillRect(x - 17, hy, 1, 2); c.fillRect(x + 15, hy - 3, 1, 2); c.fillRect(x + 16, hy, 1, 2);
    c.globalAlpha = 1;
  }
}
function sheet(c, cx, cy, sw, shh, ang, col, lines) {
  const ca = Math.cos(ang), sa = Math.sin(ang), pt = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
  poly(c, [pt(-sw / 2, -shh / 2), pt(sw / 2, -shh / 2), pt(sw / 2, shh / 2), pt(-sw / 2, shh / 2)], col);
  if (lines) for (let v = -shh / 2 + 3; v < shh / 2 - 2; v += 2) { const a = pt(-sw / 2 + 3, v), b = pt(sw / 2 - 3 - ((v * 7) % 5 + 5) % 5 * 2, v); line(c, a[0], a[1], b[0], b[1], lines); }
}
Art.scene('phone', {
  base(c, w, h, o) {
    const L = phoneLay(w), lx = L.lx, W = L.win, WH = !!o.wh;
    // 白宫里叶利钦的办公室照 1991 年 8 月 20 日夜里 ABC 在里面拍的画面：蜂蜜色的木墙板、金黄色的帘子、浅色木桌、白色蘑菇罩台灯、米白色电话
    wood(c, 0, 0, w, 100, WH ? '#8a5c26' : '#1c120b', 5, true);
    for (let x = 4; x < w; x += 46) { R(c, x, 0, 2, 100, WH ? '#a87434' : '#28180e'); R(c, x + 2, 0, 1, 100, WH ? '#5c3a16' : '#0c0704'); }
    R(c, 0, 62, w, 2, WH ? '#a87434' : '#28180e'); R(c, 0, 64, w, 1, WH ? '#5c3a16' : '#0c0704');
    // 事件在几点，窗外就是几点的天（原来不管几点都是星空）
    const tod = o.tod || 'night', night = tod === 'night', dayK = tod === 'day' ? 1 : night ? 0 : 0.5;
    const lights = (_cityLights[w + 'x' + h] = []);
    if (WH) {
      // 帘子拉着：一整幅金黄色的落地帘
      for (let x = W.x - 16; x < W.x + W.w + 16; x++) { const f = Math.sin((x - W.x) * 0.55 + Math.sin(x * 0.09) * 1.8); R(c, x, 2, 1, 98, f > 0.45 ? '#d0a040' : f > -0.15 ? '#b8882e' : f > -0.65 ? '#9a6e22' : '#7c5618'); }
      if (dayK) blend(c, 0.14 * dayK, 'screen', () => R(c, W.x - 16, 2, W.w + 32, 98, '#fff0c0'));
      R(c, W.x - 20, 1, W.w + 40, 3, '#6a4a20'); R(c, W.x - 20, 1, W.w + 40, 1, '#a07a3a');
      // 墙角的旗：红旗，靠旗杆一侧一道蓝条
      const fx0 = Math.max(4, Math.round(w * 0.045));
      R(c, fx0, 6, 1, 94, '#c8b070'); P(c, fx0, 5, '#f0d890');
      for (let j = 0; j < 44; j++) { const fw = j < 34 ? 11 : 11 - Math.ceil((j - 33) * 0.9); for (let i = 0; i < fw; i++) { let col = i < 2 ? '#2a4ea8' : '#b6281f'; const fd = (i * 2 + Math.floor(j / 6)) % 7; if (fd === 0) col = shade(col, 0.72); else if (fd === 3) col = shade(col, 1.16); P(c, fx0 + 1 + i, 9 + j, col); } }
      hammerSickle(7).forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') P(c, fx0 + 4 + i, 17 + j, '#eec23a'); });   // 旗角上的镰刀锤子（旗垂着，只露出这一块）
      P(c, fx0 + 7, 13, '#eec23a'); R(c, fx0 + 6, 14, 3, 1, '#eec23a'); P(c, fx0 + 6, 15, '#eec23a'); P(c, fx0 + 8, 15, '#eec23a');             // 上面的五角星
    } else {
    if (night) nightCity(c, W.x, W.y, W.w, W.h, 77, lights); else dayCity(c, W.x, W.y, W.w, W.h, 77, tod);
    const fc = '#2a1a10';
    R(c, W.x - 3, W.y - 3, W.w + 6, 3, fc); R(c, W.x - 3, W.y + W.h, W.w + 6, 4, fc); R(c, W.x - 3, W.y, 3, W.h, fc); R(c, W.x + W.w, W.y, 3, W.h, fc);
    R(c, W.x + Math.floor(W.w / 2) - 1, W.y, 2, W.h, fc); R(c, W.x, W.y + 24, W.w, 2, fc);
    R(c, W.x - 3, W.y + W.h, W.w + 6, 1, '#4a3020');
    for (const side of [0, 1]) {
      const xs = side ? W.x + W.w - 2 : W.x - 15;
      for (let i = 0; i < 17; i++) { const f = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(i * 1.2 + side)); R(c, xs + i, 2, 1, 98, shade('#173022', f)); }
      R(c, xs + 3, 58, 11, 2, '#6a5424'); R(c, xs + 7, 60, 3, 4, '#8a6a2a');
    }
    R(c, W.x - 20, 1, W.w + 40, 2, '#5a4420');
    }
    // 书桌 + 绿呢面
    R(c, 0, 100, w, h - 100, WH ? '#6a4420' : '#2a170d');
    R(c, 0, 100, w, 1, WH ? '#9a6c34' : '#4a2c18'); R(c, 0, 101, w, 1, WH ? '#3a240e' : '#120a05');
    if (WH) {
      // 浅色木桌面
      poly(c, [[8, 104], [w - 8, 104], [w + 40, h], [-40, h]], '#a67a42');
      for (let y = 106; y < h; y += 3) for (let x = -30 + ((y * 13) % 23); x < w + 30; x += 37) R(c, x, y, 16 + ((x + y) % 11), 1, (x + y) & 1 ? '#94683a' : '#b88c50');
      line(c, 8, 104, w - 8, 104, '#c89c5c'); line(c, 8, 104, -40, h, '#7a5428'); line(c, w - 8, 104, w + 40, h, '#7a5428');
    } else {
    poly(c, [[8, 104], [w - 8, 104], [w + 40, h], [-40, h]], '#16281c');
    for (let y = 105; y < h; y++) for (let x = 0; x < w; x += 2) { const q = hash2(x + (y & 1), y); if (q < 0.06) P(c, x + (y & 1), y, '#1e3424'); else if (q > 0.96) P(c, x + (y & 1), y, '#10201a'); }
    line(c, 8, 104, w - 8, 104, '#4a3c1c'); line(c, 8, 104, -40, h, '#4a3c1c'); line(c, w - 8, 104, w + 40, h, '#4a3c1c');
    }
    // 文件、红色卷宗、烟灰缸、茶杯
    const fx = Math.round(w * 0.14);
    sheet(c, fx, 158, 36, 18, 0.05, '#5a1812');
    sheet(c, fx - 2, 157, 30, 15, -0.09, '#cfcabb', '#8a867a');
    sheet(c, fx + 8, 163, 28, 15, 0.13, '#e0dccd', '#7a766a');
    R(c, fx + 2, 160, 6, 3, '#a02a20');
    line(c, fx + 18, 154, fx + 30, 152, '#2a2a30', 1); P(c, fx + 30, 152, '#c8a040');
    const ax = Math.round(w * 0.35), ay = 167;
    fillEllipse(c, ax, ay, 8, 3, '#5a6064'); fillEllipse(c, ax, ay - 1, 6, 2, '#262a2c'); R(c, ax - 7, ay - 2, 3, 1, '#8a9294');
    R(c, ax - 3, ay - 2, 3, 1, '#d8d0b8'); R(c, ax + 1, ay - 1, 2, 1, '#c8c0a8'); P(c, ax - 1, ay, '#3a3a3a');
    R(c, ax + 4, ay - 3, 6, 1, '#e8e4d8'); P(c, ax + 4, ay - 3, '#c8a070');
    const gx = Math.round(w * 0.31), gy = 126;
    R(c, gx - 3, gy - 10, 7, 5, '#7a3410'); R(c, gx - 3, gy - 10, 7, 1, '#a85a20'); R(c, gx - 3, gy - 10, 1, 5, '#c08050');
    R(c, gx - 3, gy - 5, 7, 7, '#7a7a70'); for (let i = 0; i < 7; i += 2) P(c, gx - 3 + i, gy - 3, '#b0b0a4'); R(c, gx - 3, gy - 5, 7, 1, '#b8b8ac'); R(c, gx - 4, gy + 2, 9, 1, '#5a5a52');
    ellipse(c, gx + 5, gy - 2, 2, 2, '#8a8a80', 1, -Math.PI / 2, Math.PI / 2);
    line(c, gx + 2, gy - 16, gx + 1, gy - 9, '#c0c0b8');
    c.globalAlpha = 0.4; R(c, gx - 4, gy + 3, 10, 2, '#000'); c.globalAlpha = 1;
    // 白天：窗外的天光照进屋里，落在桌面上
    if (dayK) {
      const sky = (SKY[tod] || SKY.day), dl = sky[sky.length - 1];
      blend(c, 0.1 * dayK, 'screen', () => R(c, 0, 0, w, h, dl));
      blend(c, 0.16 * dayK, 'screen', () => poly(c, [[W.x - 4, 104], [W.x + W.w + 4, 104], [W.x + W.w + 46, h], [W.x - 46, h]], dl));
    }
    // 台灯的光（白天弱得多）
    const lampK = 1 - dayK * 0.75;
    dglow(c, lx + 6, 134, 80, 28, '#f0b060', 0.42 * lampK, 1.4);
    dglow(c, lx + 4, 131, 38, 12, '#ffd090', 0.3 * lampK, 1.2);
    blend(c, 0.05 * lampK, 'screen', () => poly(c, [[lx - 13, 100], [lx + 13, 100], [lx + 54, 142], [lx - 48, 142]], '#f0c070'));
    if (!WH) glow(c, lx, 86, 34, 10, '#3a6040', 0.08, 3);
    const by = 132;
    if (WH) {
      // 白色蘑菇罩台灯，深色的灯柱
      c.globalAlpha = 0.5; fillEllipse(c, lx + 2, by + 2, 11, 3, '#000'); c.globalAlpha = 1;
      fillEllipse(c, lx, by, 9, 3, '#2a2420'); fillEllipse(c, lx, by - 1, 8, 2, '#4a4038'); R(c, lx - 5, by - 2, 4, 1, '#8a7a68');
      R(c, lx - 1, 104, 3, by - 104, '#221c18'); R(c, lx - 1, 104, 1, by - 104, '#5a4c40'); R(c, lx - 2, 116, 5, 2, '#a08a58');
      for (let j = 0; j < 12; j++) { const ww = j < 3 ? 22 + j * 4 : j < 9 ? 32 : 32 - (j - 8) * 3; R(c, lx - (ww >> 1), 92 + j, ww, 1, j < 2 ? '#fffaf0' : j < 8 ? '#f4ecd8' : '#d8ccb0'); }
      R(c, lx - 14, 94, 9, 2, '#ffffff'); R(c, lx - 12, 103, 24, 1, '#b8a888');
      glow(c, lx, 97, 20, 8, '#fff0c8', 0.14, 3);
    } else {
    // 银行家台灯
    c.globalAlpha = 0.5; fillEllipse(c, lx + 2, by + 2, 12, 3, '#000'); c.globalAlpha = 1;
    fillEllipse(c, lx, by, 10, 3, '#5a4018'); fillEllipse(c, lx, by - 1, 9, 2, '#8a6a28'); R(c, lx - 6, by - 2, 5, 1, '#d0a858');
    R(c, lx - 1, 100, 2, by - 100, '#7a5a20'); R(c, lx - 1, 100, 1, by - 100, '#c09a48'); R(c, lx - 2, 112, 4, 2, '#8a6a28');
    R(c, lx - 4, 99, 8, 2, '#8a6a28');
    const SH = ['#3e8050', '#2e6a3e', '#245a32', '#1e4c2a', '#1a4226', '#163a22', '#133420', '#10301c', '#0e2a18'];
    for (let j = 0; j < 9; j++) { const ww = 30 - (j < 2 ? (2 - j) * 4 : 0); R(c, lx - ww / 2, 90 + j, ww, 1, SH[j]); }
    R(c, lx - 9, 91, 12, 1, '#68b07c'); R(c, lx - 11, 92, 4, 1, '#58a06a');
    R(c, lx - 15, 99, 30, 1, '#9a7a30'); P(c, lx - 15, 98, '#c09a48'); P(c, lx + 14, 98, '#c09a48');
    R(c, lx - 13, 100, 26, 1, '#ffe8a8');
    line(c, lx + 8, 100, lx + 8, 107, '#a08040'); P(c, lx + 8, 108, '#d0b060');
    glow(c, lx, 95, 18, 6, '#60c080', 0.12, 3);
    }
    vignette(c, w, h, (WH ? 0.7 : 0.9) - dayK * 0.3, 26);
  },
  anim(c, w, h, t, o) {
    const L = phoneLay(w), lx = L.lx, tod = (o && o.tod) || 'night', dayK = tod === 'day' ? 1 : tod === 'night' ? 0 : 0.5;
    if (tod === 'night') (_cityLights[w + 'x' + h] || []).forEach((p, i) => { if ((Math.floor(t * 1.1 + i * 0.37) % 2) === 0) P(c, p[0], p[1], '#ff3a2a'); });
    const per = 3.4, idx = Math.floor(t / per), ph = t - idx * per, which = [1, 2, 0, 0, 1, 2][idx % 6];
    const ringing = ph < 1.5 && (ph % 0.75) < 0.55, blink = ringing && Math.floor(t * 8) % 2 === 0;
    L.phones.forEach((p, i) => {
      const dist = Math.hypot(p.x - lx, (p.y - 130) * 2), lk = Math.max(0.45 + 0.75 * clamp(1 - dist / (w * 0.7), 0, 1), 0.55 + 0.4 * dayK);
      drawPhone(c, p.x, p.y, o && o.wh && p.k === 'black' ? 'beige' : p.k, lk, ringing && which === i, blink && which === i, t);
    });
    const ax = Math.round(w * 0.35), ay = 167;
    P(c, ax + 10, ay - 3, (Math.sin(t * 3) > -0.3) ? '#ff7030' : '#a03010');
    wisp(c, ax + 10, ay - 4, t, 46, '#b8b4a8', 0.4, 3);
  },
});

/* ======================================================================
   4. RADIO —— 广播间
   ====================================================================== */
function radioLay(w) {
  const wide = w >= 240;
  return { wide, clock: { x: Math.round(w * 0.14), y: 36, r: 13 }, oa: { x: Math.round(w * 0.42) - 11, y: 9 },
    mx: Math.round(w * 0.32), deck: { x: w - 72, y: 54, w: 66, h: 76 }, con: { x0: Math.round(w * 0.03), x1: Math.round(w * 0.22) },
    ctl: wide ? { x: Math.round(w * 0.5), y: 22, w: 78, h: 54 } : null };
}
function vuWin(c, x, y, ww) {
  R(c, x - 1, y - 1, ww + 2, 9, '#141414'); R(c, x, y, ww, 7, '#d8a848');
  for (let i = 0; i < 5; i++) { const a = Math.PI * (1.2 + i * 0.15); P(c, x + ww / 2 + Math.round(Math.cos(a) * 5), y + 6 + Math.round(Math.sin(a) * 5), i > 3 ? '#b02020' : '#5a3a10'); }
  glow(c, x + ww / 2, y + 3, ww * 0.6, 4, '#ffc060', 0.15, 2);
}
function vuNeedle(c, x, y, ww, v) { const a = Math.PI * (1.22 + clamp(v, 0, 1) * 0.56); line(c, x + ww / 2, y + 6, x + ww / 2 + Math.round(Math.cos(a) * 6), y + 6 + Math.round(Math.sin(a) * 6), '#1a1008'); }
function reel(c, cx, cy, ang, pack) {
  fillEllipse(c, cx, cy, 13, 13, '#a6a8a6'); ellipse(c, cx, cy, 13, 13, '#5e605e'); ellipse(c, cx, cy, 11, 11, '#b8bab8');
  for (let i = 0; i < 3; i++) {
    const a = ang + i * 2.0944, hx = Math.round(cx + Math.cos(a) * 7), hy = Math.round(cy + Math.sin(a) * 7);
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) {
      if (xx * xx + yy * yy > 12) continue;
      const px = hx + xx, py = hy + yy, dx = px - cx, dy = py - cy, d2 = dx * dx + dy * dy;
      P(c, px, py, d2 <= pack * pack ? (d2 > (pack - 1) * (pack - 1) ? '#3e2214' : (d2 < 16 ? '#8a8478' : '#5e3820')) : '#1c1c1c');
    }
  }
  fillEllipse(c, cx, cy, 3, 3, '#3a3a3a'); P(c, cx, cy, '#c8c8c0');
  for (let i = 0; i < 3; i++) { const a = ang + 1.047 + i * 2.0944; P(c, cx + Math.round(Math.cos(a) * 2), cy + Math.round(Math.sin(a) * 2), '#a0a0a0'); }
  P(c, cx - 8, cy - 9, '#eeeeea'); P(c, cx - 9, cy - 8, '#d8d8d4');
}
Art.scene('radio', {
  base(c, w, h, o) {
    const tod = o.tod || 'day', k = tod === 'night' ? 0.8 : tod === 'day' ? 1 : 0.9, L = radioLay(w), sh = col => shade(col, k);
    // 吸音板墙：照 1991 年“莫斯科回声”播音间的照片——白色的打孔吸音板，不是深色的
    const S = 20, base = sh('#b4ae9e'), lt = sh('#cdc7b6'), dk = sh('#6e695c'), hole = sh('#6a6558');
    R(c, 0, 0, w, 118, dk);
    for (let gy = 0; gy < 118; gy += S) for (let gx = 0; gx < w; gx += S) {
      const alt = ((gx / S + gy / S) & 1), pc = alt ? base : shade(base, 0.9);
      R(c, gx + 1, gy + 1, S - 2, S - 2, pc); R(c, gx + 1, gy + 1, S - 2, 1, lt); R(c, gx + 1, gy + 1, 1, S - 2, lt);
      R(c, gx + 1, gy + S - 2, S - 2, 1, shade(pc, 0.7)); R(c, gx + S - 2, gy + 1, 1, S - 2, shade(pc, 0.7));
      for (let yy = gy + 4; yy < gy + S - 3; yy += 3) for (let xx = gx + 4 + (alt ? 1 : 0); xx < gx + S - 3; xx += 3) P(c, xx, yy, hole);
    }
    glow(c, w / 2, 0, w * 0.6, 50, '#e0c090', 0.08, 5);
    // 控制室窗
    if (L.ctl) {
      const C = L.ctl;
      R(c, C.x - 3, C.y - 3, C.w + 6, C.h + 6, sh('#2e2e30')); R(c, C.x - 3, C.y - 3, C.w + 6, 1, sh('#5a5a5c'));
      grad(c, C.x, C.y, C.w, C.h, ['#0a0d12', '#121820', '#0c1014']);
      const ex = C.x + Math.round(C.w * 0.42), ey = C.y + 26;
      fillEllipse(c, ex, ey + 16, 12, 9, '#05070a'); fillEllipse(c, ex, ey, 4, 5, '#0a0d12');
      ellipse(c, ex, ey - 1, 5, 5, '#2a2e34', 1, Math.PI, Math.PI * 2); R(c, ex - 6, ey - 1, 2, 4, '#1e2228'); R(c, ex + 5, ey - 1, 2, 4, '#1e2228');
      R(c, C.x, C.y + C.h - 12, C.w, 12, '#161a1e'); R(c, C.x, C.y + C.h - 12, C.w, 1, '#2a3036');
      const lr = rng(5);
      for (let i = 0; i < 26; i++) P(c, C.x + 3 + Math.floor(lr() * (C.w - 6)), C.y + C.h - 10 + Math.floor(lr() * 8), ['#3a9a4a', '#c88a30', '#b03020', '#4a6a8a'][Math.floor(lr() * 4)]);
      R(c, C.x + C.w - 22, C.y + 10, 16, 11, '#0c1a10'); glow(c, C.x + C.w - 14, C.y + 15, 9, 6, '#3a9a5a', 0.25, 2);
      for (let i = 0; i < 14; i++) P(c, C.x + C.w - 21 + i, C.y + 15 + Math.round(Math.sin(i * 0.9) * 3), '#6ae08a');
      blend(c, 0.1, 'screen', () => { line(c, C.x + 4, C.y + C.h - 2, C.x + 30, C.y + 2, '#c0d0e0'); line(c, C.x + 10, C.y + C.h - 2, C.x + 36, C.y + 2, '#c0d0e0'); });
      R(c, C.x - 3, C.y + C.h + 3, C.w + 6, 1, sh('#1a1a1c'));
    }
    // 钟
    const K = L.clock;
    c.globalAlpha = 0.35; fillEllipse(c, K.x + 2, K.y + 2, K.r + 1, K.r + 1, '#000'); c.globalAlpha = 1;
    fillEllipse(c, K.x, K.y, K.r + 1, K.r + 1, '#18181a'); fillEllipse(c, K.x, K.y, K.r - 1, K.r - 1, sh('#dcdad0'));
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, rr = K.r - 2;
      if (i % 5 === 0) line(c, K.x + Math.round(Math.cos(a) * (rr - 2)), K.y + Math.round(Math.sin(a) * (rr - 2)), K.x + Math.round(Math.cos(a) * rr), K.y + Math.round(Math.sin(a) * rr), '#1a1a1a');
      else if (i % 2 === 0) P(c, K.x + Math.round(Math.cos(a) * rr), K.y + Math.round(Math.sin(a) * rr), '#8a8a84');
    }
    const ha = (12 + 8 / 60) / 12 * Math.PI * 2 - Math.PI / 2, ma = 8 / 60 * Math.PI * 2 - Math.PI / 2;
    line(c, K.x, K.y, K.x + Math.round(Math.cos(ha) * 6), K.y + Math.round(Math.sin(ha) * 6), '#141414', 2);
    line(c, K.x, K.y, K.x + Math.round(Math.cos(ma) * 10), K.y + Math.round(Math.sin(ma) * 10), '#141414');
    // “直播中”灯箱（无字）
    const OA = L.oa;
    line(c, OA.x + 6, 0, OA.x + 6, OA.y, '#1a1a1a'); line(c, OA.x + 16, 0, OA.x + 16, OA.y, '#1a1a1a');
    R(c, OA.x, OA.y, 22, 10, '#141414'); R(c, OA.x + 1, OA.y + 1, 20, 8, '#2a2a2a'); R(c, OA.x + 3, OA.y + 2, 16, 6, '#3a1010');
    // 书桌
    R(c, 0, 118, w, 20, sh('#5a5248')); R(c, 0, 118, w, 1, sh('#7a7266'));
    for (let y = 119; y < 138; y++) for (let x = (y * 3) % 7; x < w; x += 7) P(c, x, y, sh('#524a40'));
    wood(c, 0, 138, w, h - 138, sh('#3a2c20'), 5); R(c, 0, 138, w, 2, sh('#6a5a48')); R(c, 0, 140, w, 1, sh('#1a140e'));
    for (let x = 60; x < w; x += 80) { R(c, x, 141, 1, h - 141, sh('#22180f')); R(c, x + 1, 141, 1, h - 141, sh('#4a3a2a')); }
    // 调音台
    const { x0, x1 } = L.con;
    R(c, x0 + 2, 100, x1 - x0 - 4, 10, '#202022'); R(c, x0 + 2, 100, x1 - x0 - 4, 1, '#3a3a3e');
    const nv = Math.max(1, Math.floor((x1 - x0 - 6) / 14));
    for (let i = 0; i < nv; i++) vuWin(c, x0 + 4 + i * 14, 101, 12);
    poly(c, [[x0, 137], [x1, 137], [x1 - 2, 110], [x0 + 2, 110]], '#3a3a3e'); R(c, x0 + 2, 110, x1 - x0 - 4, 1, '#5a5a60');
    R(c, x0, 134, x1 - x0, 3, '#26262a');
    const lr = rng(12);
    for (let fx = x0 + 4; fx < x1 - 3; fx += 5) {
      R(c, fx, 123, 1, 10, '#0a0a0a'); R(c, fx - 1, 123 + Math.floor(lr() * 8), 3, 2, '#d8d8d0');
      P(c, fx, 113, ['#c03030', '#3a5ab0', '#a0a0a0', '#d0a030'][Math.floor(lr() * 4)]); P(c, fx, 117, '#9a9a9a'); P(c, fx, 120, '#7a7a7a');
    }
    // 大话筒
    const mx = L.mx;
    c.globalAlpha = 0.4; fillEllipse(c, mx + 2, 131, 10, 2, '#000'); c.globalAlpha = 1;
    line(c, mx + 6, 129, mx + 22, 136, '#101012', 2);
    fillEllipse(c, mx, 129, 9, 2, '#1a1a1c'); fillEllipse(c, mx, 128, 8, 2, '#3c3c42'); R(c, mx - 5, 127, 4, 1, '#8a8a92');
    R(c, mx - 1, 80, 2, 48, '#6a6a70'); R(c, mx - 1, 80, 1, 48, '#b0b0b8');
    R(c, mx - 8, 66, 1, 14, '#5a5a60'); R(c, mx + 7, 66, 1, 14, '#3a3a40'); R(c, mx - 8, 80, 16, 1, '#5a5a60'); P(c, mx - 8, 66, '#9a9aa2'); P(c, mx + 7, 66, '#9a9aa2');
    for (let j = 0; j < 28; j++) { const ww = j < 3 ? [6, 9, 11][j] : j > 24 ? [11, 9, 6][j - 25] : 12; R(c, mx - Math.floor(ww / 2), 52 + j, ww, 1, '#26262c'); }
    for (let j = 3; j < 25; j += 2) R(c, mx - 5, 52 + j, 10, 1, '#46464e');
    R(c, mx - 6, 55, 1, 22, '#a4a4ae'); R(c, mx + 5, 55, 1, 22, '#4a4a52'); R(c, mx - 3, 52, 6, 1, '#8a8a94');
    R(c, mx - 6, 65, 12, 2, '#c0c0c8'); R(c, mx - 6, 66, 12, 1, '#7a7a82');
    R(c, mx - 3, 70, 6, 2, '#1a1a1e'); R(c, mx - 3, 70, 6, 1, '#5a5a62');
    // 桌上杂物
    if (L.wide) {
      sheet(c, Math.round(w * 0.45), 128, 30, 12, -0.06, '#d8d4c4', '#7a766a');
      sheet(c, Math.round(w * 0.47), 130, 30, 12, 0.08, '#e4e0d2', '#7a766a');
      const hx = Math.round(w * 0.62);
      ellipse(c, hx, 128, 8, 6, '#1a1a1c', 2, Math.PI, Math.PI * 2);
      R(c, hx - 11, 126, 5, 6, '#2a2a2e'); R(c, hx + 6, 126, 5, 6, '#2a2a2e'); R(c, hx - 11, 126, 5, 1, '#4a4a50'); R(c, hx + 6, 126, 5, 1, '#4a4a50');
      line(c, hx + 9, 132, hx + 24, 136, '#101012');
      const gx = Math.round(w * 0.54);
      c.globalAlpha = 0.45; R(c, gx, 118, 5, 9, '#b0c4d0'); c.globalAlpha = 1; R(c, gx, 118, 5, 1, '#e0eef4'); R(c, gx, 122, 5, 1, '#8aa0b0');
    } else {
      sheet(c, Math.round(w * 0.47), 131, 18, 9, 0.07, '#d8d4c4', '#7a766a');
    }
    // 开盘录音机
    const D = L.deck;
    c.globalAlpha = 0.45; R(c, D.x + 3, D.y + 3, D.w, D.h, '#000'); c.globalAlpha = 1;
    R(c, D.x, D.y, D.w, D.h, sh('#7e7e78')); R(c, D.x, D.y, D.w, 1, sh('#b0b0a8')); R(c, D.x, D.y, 1, D.h, sh('#a0a098')); R(c, D.x + D.w - 1, D.y, 1, D.h, sh('#4a4a46')); R(c, D.x, D.y + D.h - 1, D.w, 1, sh('#3a3a36'));
    R(c, D.x + 2, D.y + 2, D.w - 4, 34, sh('#6a6a64'));
    for (let y = D.y + 3; y < D.y + 36; y += 2) A(c, 0.06, D.x + 2, y, D.w - 4, 1, '#ffffff');
    const r1x = D.x + 17, r2x = D.x + D.w - 17, ry = D.y + 18;
    fillEllipse(c, r1x + 1, ry + 1, 14, 14, sh('#4a4a46')); fillEllipse(c, r2x + 1, ry + 1, 14, 14, sh('#4a4a46'));
    line(c, r1x - 10, ry + 6, D.x + 6, D.y + 39, '#3a2214'); line(c, r2x + 6, ry + 5, D.x + D.w - 6, D.y + 39, '#3a2214');
    line(c, D.x + 8, D.y + 42, D.x + D.w - 8, D.y + 42, '#3a2214');
    fillEllipse(c, D.x + 7, D.y + 40, 2, 2, '#c0c0b8'); fillEllipse(c, D.x + D.w - 7, D.y + 40, 2, 2, '#c0c0b8');
    R(c, D.x + 22, D.y + 38, D.w - 44, 9, sh('#2a2a2a')); R(c, D.x + 22, D.y + 38, D.w - 44, 1, sh('#5a5a5a')); R(c, D.x + 28, D.y + 41, 3, 4, '#8a8a8a'); R(c, D.x + D.w - 31, D.y + 41, 3, 4, '#8a8a8a');
    R(c, D.x + 2, D.y + 50, D.w - 4, 1, sh('#4a4a46'));
    for (let i = 0; i < 6; i++) { R(c, D.x + 5 + i * 9, D.y + 53, 7, 4, i === 4 ? '#a02020' : sh('#d0d0c8')); R(c, D.x + 5 + i * 9, D.y + 57, 7, 1, sh('#3a3a36')); }
    vuWin(c, D.x + 6, D.y + 63, 12); vuWin(c, D.x + 22, D.y + 63, 12);
    R(c, D.x + D.w - 25, D.y + 62, 19, 8, '#0e0e0e'); digits(c, D.x + D.w - 24, D.y + 63, '0473', '#d8d8d0');
    R(c, D.x + 4, D.y + D.h, 4, 2, '#1a1a1a'); R(c, D.x + D.w - 8, D.y + D.h, 4, 2, '#1a1a1a');
    vignette(c, w, h, 0.8, 24);
  },
  anim(c, w, h, t) {
    const L = radioLay(w), D = L.deck, ry = D.y + 18;
    reel(c, D.x + 17, ry, t * 1.6, 11);
    reel(c, D.x + D.w - 17, ry, t * 2.5, 7);
    const lv = i => 0.45 + 0.3 * Math.sin(t * 7.3 + i * 1.7) * Math.sin(t * 2.1 + i) + 0.2 * (hash(Math.floor(t * 10) + i * 97) - 0.5);
    vuNeedle(c, D.x + 6, D.y + 63, 12, lv(0)); vuNeedle(c, D.x + 22, D.y + 63, 12, lv(1));
    const { x0, x1 } = L.con, nv = Math.max(1, Math.floor((x1 - x0 - 6) / 14));
    for (let i = 0; i < nv; i++) vuNeedle(c, x0 + 4 + i * 14, 101, 12, lv(i + 2));
    const OA = L.oa;
    if ((t % 1.4) < 0.9) {
      R(c, OA.x + 3, OA.y + 2, 16, 6, '#e83020'); R(c, OA.x + 4, OA.y + 3, 14, 1, '#ff9a80');
      glow(c, OA.x + 11, OA.y + 5, 28, 14, '#ff3020', 0.18, 3);
    }
    const K = L.clock, sa = Math.floor(t % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    line(c, K.x, K.y, K.x + Math.round(Math.cos(sa) * (K.r - 2)), K.y + Math.round(Math.sin(sa) * (K.r - 2)), '#c02020');
    P(c, K.x, K.y, '#c02020');
    if (L.ctl) { const C = L.ctl; for (let i = 0; i < 6; i++) if (hash2(i, Math.floor(t * 4)) > 0.5) P(c, C.x + 6 + i * 5, C.y + C.h - 4, i % 3 ? '#4ae060' : '#f0a030'); }
  },
});

/* ======================================================================
   5. MOD —— 国防部会议室
   8 月 20 日策划“雷霆”的会和 21 日的部务会议本身没有公开的照片，房间照三处当时军方办公室的画面拼起来：
   · 墙：1991 年秋天沙波什尼科夫（8 月 23 日接任国防部长）在部长办公室里的照片——下半截是深色胡桃木护墙板，
     上面是米白色暗花织物墙面，中间横一道木线；
   · 桌子：1991 年 8 月 19 日《时间》节目里莫斯科军区司令加里宁在办公室受访的画面——铺绿呢的长桌，桌上摊着地图；
     沙波什尼科夫桌上有插着红蓝铅笔的笔筒（标图用）；
   · 椅子：塔斯社拍的亚佐夫坐在会议桌旁的照片——深色皮面、钉着铜钉的高背椅。
   以前画的绿罩吊灯和深绿墙纸没有依据，去掉了；光只当作是画面外的顶灯。
   军装照加里宁那段彩色画面：橄榄色常服，金色肩章和领口的金叶，左胸几排勋略章，衬衫和领带也是橄榄色——在屋里不戴帽子。
   ====================================================================== */
function modLay(w) {
  const wide = w >= 240, cx = Math.round(w / 2);
  return { wide, cx, yb: 112, yf: 150, hb: Math.round(Math.min(w * 0.36, 118)), hf: Math.round(Math.min(w * 0.47, 152)), sp: Math.round(w * 0.22), wh: { mu: 0.33, mv: 0.5 } };
}
function mp(L, mu, mv) { const v = 0.05 + mv * 0.9, hw = L.hb + (L.hf - L.hb) * v, u = 0.04 + mu * 0.92; return [L.cx - hw + u * 2 * hw, L.yb + v * (L.yf - L.yb)]; }
const UNI = '#3a4232', UNID = '#262c20', UNIL = '#56604a', GOLD = '#c8a040', GOLDL = '#f0d070', GSKIN = '#9a7458', GSKIND = '#6a4c38';
function generalF(c, x, top, yCut, pose) {
  poly(c, [[x - 4, top + 12], [x + 5, top + 12], [x + 10, top + 15], [x + 11, yCut + 2], [x - 10, yCut + 2], [x - 9, top + 15]], UNI);
  R(c, x - 9, top + 16, 1, yCut - top - 14, UNIL);
  R(c, x - 3, top + 11, 7, 2, UNID); P(c, x - 3, top + 12, GOLD); P(c, x + 3, top + 12, GOLD);
  poly(c, [[x - 1, top + 13], [x + 2, top + 13], [x, top + 17]], '#727c5a'); P(c, x, top + 14, '#262c1e'); P(c, x, top + 15, '#262c1e');
  R(c, x - 10, top + 13, 5, 2, GOLD); R(c, x + 6, top + 13, 5, 2, GOLD); R(c, x - 10, top + 13, 5, 1, GOLDL); R(c, x + 6, top + 13, 5, 1, GOLDL); P(c, x - 8, top + 14, '#6a5020'); P(c, x + 8, top + 14, '#6a5020');
  P(c, x, top + 19, GOLD); P(c, x, top + 23, GOLD); P(c, x, top + 27, GOLD);
  R(c, x - 3, top + 5, 7, 7, GSKIN); R(c, x - 3, top + 5, 7, 1, GSKIND); R(c, x + 3, top + 6, 1, 6, GSKIND);
  P(c, x - 2, top + 7, '#1a120c'); P(c, x + 2, top + 7, '#1a120c'); R(c, x - 1, top + 10, 3, 1, GSKIND); P(c, x - 4, top + 7, GSKIND); P(c, x + 4, top + 7, GSKIND);
  // 在屋里不戴帽子：一个花白头发，一个谢顶，一个深色头发
  const hr = pose === 'lean' ? '#8a8880' : pose === 'cig' ? '#3e3830' : '#6c6862';
  R(c, x - 3, top + 3, 7, 2, hr); R(c, x - 4, top + 4, 1, 4, hr); R(c, x + 4, top + 4, 1, 4, hr); R(c, x - 2, top + 2, 5, 1, hr);
  if (pose === 'lean') { R(c, x - 2, top + 2, 5, 3, GSKIN); R(c, x - 1, top + 2, 2, 1, '#b08a6c'); }
  // 左胸的勋略章
  const RB = ['#a83028', '#c8a040', '#3a6a3a', '#2e4a8a', '#c06a28'];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) P(c, x + 3 + i, top + 18 + j, RB[(i + j * 2) % 5]);
  if (pose === 'lean') {
    line(c, x - 9, top + 16, x - 13, yCut + 4, UNI, 3); line(c, x + 10, top + 16, x + 14, yCut + 4, UNI, 3);
  } else if (pose === 'point' || pose === 'cig') {
    line(c, x + 10, top + 16, x + 14, top + 27, UNI, 3);
  }
}
function generalB(c, x, top, s, side, h) {
  const dk = '#0b0e09', dk2 = '#141a10', rim = '#5a6448', sw = Math.round(14 * s), R2 = v => Math.round(v);
  const nk = top + R2(11 * s), sh = top + R2(18 * s);
  poly(c, [[x - R2(4 * s), nk], [x + R2(4 * s), nk], [x + sw - 2, sh - 2], [x + sw, sh + 2], [x + sw + 3, h + 2], [x - sw - 3, h + 2], [x - sw, sh + 2], [x - sw + 2, sh - 2]], dk);
  R(c, x - R2(3 * s), nk - 1, R2(6 * s), R2(3 * s), '#241a14');
  fillEllipse(c, x, top + R2(7 * s), R2(4 * s), R2(5 * s), '#16100c');
  P(c, x - R2(4 * s) - 1, top + R2(7 * s), '#2a1e16'); P(c, x + R2(4 * s) + 1, top + R2(7 * s), '#2a1e16');
  R(c, x - R2(3 * s), nk + 1, R2(6 * s) + 1, 2, dk2);
  for (let i = -R2(3 * s); i <= R2(3 * s); i++) P(c, x + i, top + R2(7 * s) - Math.round(R2(5 * s) * Math.sqrt(Math.max(0, 1 - (i * i) / (R2(4 * s) * R2(4 * s))))), '#3a3a34'); // 后脑勺上的一线反光（没戴帽子）
  for (const sd of [-1, 1]) {
    const ex = sd < 0 ? x - sw + 2 : x + sw - 2 - R2(6 * s);
    R(c, ex, sh - 1, R2(6 * s), R2(2 * s), '#6a5020'); R(c, ex, sh - 1, R2(6 * s), 1, sd === side ? GOLDL : GOLD);
  }
  line(c, x + side * R2(4 * s), nk, x + side * (sw - 2), sh - 2, rim);
  for (let y = sh + 2; y < h; y++) { const k = (y - sh) / (h - sh); P(c, x + side * Math.round(sw + 3 * k), y, rim); }
  R(c, x - 2, sh + R2(10 * s), 1, h - sh, '#080a06');
}
Art.scene('mod', {
  base(c, w, h, o) {
    const tod = o.tod || 'day', L = modLay(w), cx = L.cx, { yb, yf, hb, hf } = L;
    // 墙：米白色暗花织物，顶上和中间各横一道胡桃木线
    const wl = tod === 'day' ? 0.86 : tod === 'night' ? 0.56 : 0.7;
    grad(c, 0, 0, w, 92, [shade('#8e8872', wl), shade('#a8a28a', wl), shade('#b2ac94', wl)]);
    for (let y = 8; y < 92; y += 4) for (let x = (y % 8 ? 3 : 1); x < w; x += 6) A(c, 0.06, x, y, 2, 1, '#fff8e0');
    for (let y = 10; y < 92; y += 8) for (let x = 0; x < w; x += 6) A(c, 0.05, x, y, 1, 2, '#2a2418');
    const WAL = shade('#44291a', wl + 0.25), WALL = shade('#6a4428', wl + 0.25), WALD = shade('#1e1108', wl + 0.25);
    R(c, 0, 0, w, 5, WAL); R(c, 0, 5, w, 1, WALL); R(c, 0, 6, w, 1, WALD);
    R(c, 0, 42, w, 4, WAL); R(c, 0, 42, w, 1, WALL); R(c, 0, 46, w, 1, WALD);
    // 窗（宽屏）：米白色的纱帘，帘缝里漏出天光
    if (L.wide) {
      const wx = Math.round(w * 0.82), sk = SKY[tod] || SKY.day;
      R(c, wx - 17, 8, 34, 84, shade('#2a2620', wl + 0.2));
      for (let i = 0; i < 30; i++) { const f = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(i * 1.15)); R(c, wx - 15 + i, 9, 1, 83, mix(shade('#d8d2bc', f * (wl + 0.1)), sk[sk.length - 1], tod === 'day' ? 0.3 : 0.12)); }
      R(c, wx - 1, 12, 2, 78, sk[sk.length - 1]); R(c, wx - 1, 12, 2, 20, sk[Math.max(0, sk.length - 2)]);
      glow(c, wx, 50, 10, 40, sk[sk.length - 1], 0.12, 3);
      R(c, wx - 19, 6, 38, 3, WAL); R(c, wx - 19, 6, 38, 1, WALL);
    }
    // 护墙板
    wood(c, 0, 92, w, 70, '#2a1a10', 9, true); R(c, 0, 92, w, 2, '#4a3020'); R(c, 0, 94, w, 1, '#120a05');
    for (let x = 6; x < w; x += 40) { R(c, x, 98, 30, 1, '#3a2616'); R(c, x, 98, 1, 50, '#3a2616'); R(c, x + 30, 98, 1, 50, '#140c06'); }
    R(c, 0, 160, w, h - 160, '#100a06');
    // 桌子后面的高背皮椅：深色皮面，靠背边上一圈铜钉
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const kx = Math.round(cx + k * L.sp);
      if (kx < 14 || kx > w - 14) continue;
      R(c, kx - 7, 84, 14, yb - 84, '#2a1a12'); R(c, kx - 6, 83, 12, 1, '#2a1a12'); R(c, kx - 7, 84, 1, yb - 84, '#4a3020'); R(c, kx + 6, 84, 1, yb - 84, '#140a06');
      for (let i = 0; i < 6; i++) P(c, kx - 5 + i * 2, 85, '#b08a40');
      for (let j = 0; j < 4; j++) { P(c, kx - 6, 88 + j * 5, '#b08a40'); P(c, kx + 5, 88 + j * 5, '#8a6a30'); }
    }
    // 桌后的三位将军
    const back = [{ x: cx - L.sp, top: 62, pose: 'point' }, { x: cx, top: 66, pose: 'lean' }, { x: cx + L.sp, top: 61, pose: 'cig' }];
    back.forEach(g => generalF(c, g.x, g.top, yb, g.pose));
    // 桌面：绿呢，上面摊着地图
    poly(c, [[cx - hb, yb], [cx + hb, yb], [cx + hf, yf], [cx - hf, yf]], '#1c4633');
    for (let i = 0; i < hf * 2.4; i++) { const v = hash(i * 3 + 1), y = yb + 1 + Math.floor(v * (yf - yb - 2)), hw = hb + (hf - hb) * v; P(c, Math.round(cx - hw + hash(i * 7 + 2) * 2 * hw), y, hash(i) < 0.5 ? '#265640' : '#143626'); }
    const pal = { paper: ['#d4c79e', '#b8ac86', '#978c6c', '#706750'], forest: ['#8c9c6a', '#74845a', '#5e6c4a', '#465238'], water: ['#7a98b4', '#64829c', '#506c84', '#3c5266'], road: ['#9a5a3a', '#844c30', '#6a3e28', '#52301e'], grid: ['#b8aa84', '#9c906e', '#807658', '#605844'] };
    const RAD = [0.3, 1.1, 1.9, 2.6, 3.5, 4.3, 5.0, 5.8];
    for (let y = yb + 2; y <= yf - 2; y++) {
      const v = (y - yb) / (yf - yb), hw = hb + (hf - hb) * v, mv = (v - 0.05) / 0.9;
      if (mv < 0 || mv > 1) continue;
      for (let x = Math.round(cx - hw * 0.92); x <= Math.round(cx + hw * 0.92); x++) {
        const u = (x - (cx - hw)) / (2 * hw), mu = (u - 0.04) / 0.92, dx = (mu - 0.5) * 1.5, dy = mv - 0.5, d = Math.sqrt(dx * dx + dy * dy);
        let cl = 'paper';
        if (noise2(mu * 7, mv * 4, 5) > 0.62 && d > 0.2) cl = 'forest';
        if ((mu * 10) % 1 < 0.05 || (mv * 6) % 1 < 0.06) cl = 'grid';
        if (Math.abs(d - 0.62) < 0.012 || Math.abs(d - 0.2) < 0.012) cl = 'road';
        if (d > 0.2) { const an = Math.atan2(dy, dx) + Math.PI; for (const a of RAD) { let df = Math.abs(an - a); df = Math.min(df, Math.PI * 2 - df); if (df * d < 0.007) { cl = 'road'; break; } } }
        if (Math.abs(mv - (0.5 + 0.14 * Math.sin(mu * 9 + 1) + 0.05 * Math.sin(mu * 23))) < 0.035) cl = 'water';
        if (mu < 0.008 || mu > 0.992 || mv < 0.03 || mv > 0.97) cl = 'road';
        const lx = (x - cx) / hf, lv = (v - 0.45) * 1.6, lit = clamp(1 - (lx * lx * 1.3 + lv * lv * 0.5), 0, 1);
        P(c, x, y, pal[cl][clamp(3 - Math.floor(lit * 3.6 + bayer(x, y) * 0.9), 0, 3)]);
      }
    }
    // 红色箭头汇向蓝色圆圈（白宫）
    const WH = L.wh, starts = L.wide ? [[0.03, 0.1], [0.97, 0.15], [0.06, 0.92], [0.95, 0.9], [0.66, 0.02], [0.28, 0.98]] : [[0.03, 0.12], [0.97, 0.18], [0.08, 0.92], [0.93, 0.9], [0.6, 0.02]];
    starts.forEach((s0, i) => {
      const ex = WH.mu + (s0[0] - WH.mu) * 0.16, ey = WH.mv + (s0[1] - WH.mv) * 0.3;
      const mx = (s0[0] + ex) / 2 + (s0[1] - ey) * 0.25 * (i % 2 ? 1 : -1), my = (s0[1] + ey) / 2 - (s0[0] - ex) * 0.12 * (i % 2 ? 1 : -1);
      let prev = mp(L, s0[0], s0[1]), last = prev, pl = prev;
      for (let j = 1; j <= 16; j++) {
        const tt = j / 16, a = (1 - tt) * (1 - tt), b = 2 * (1 - tt) * tt, cc = tt * tt;
        const p = mp(L, a * s0[0] + b * mx + cc * ex, a * s0[1] + b * my + cc * ey);
        line(c, prev[0], prev[1], p[0], p[1], '#a81818', 2);
        pl = prev; prev = p; last = p;
      }
      let ddx = last[0] - pl[0], ddy = last[1] - pl[1]; const dl = Math.hypot(ddx, ddy) || 1; ddx /= dl; ddy /= dl;
      poly(c, [[last[0] + ddx * 4, last[1] + ddy * 4], [last[0] - ddx * 2 - ddy * 4, last[1] - ddy * 2 + ddx * 4], [last[0] - ddx * 2 + ddy * 4, last[1] - ddy * 2 - ddx * 4]], '#c02020');
    });
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, p = mp(L, WH.mu + Math.cos(a) * 0.065 / 1.5, WH.mv + Math.sin(a) * 0.065); R(c, p[0], p[1], 2, 1, '#1a3aa8'); }
    const wc = mp(L, WH.mu, WH.mv); R(c, wc[0] - 1, wc[1] - 1, 3, 2, '#2a4ac0');
    // 手放在地图上 / 指示杆
    const g0 = back[0], g1 = back[1], g2 = back[2];
    R(c, g1.x - 15, yb + 3, 4, 2, GSKIN); R(c, g1.x + 13, yb + 3, 4, 2, GSKIN);
    R(c, g0.x + 13, g0.top + 26, 3, 3, GSKIN); line(c, g0.x + 15, g0.top + 28, wc[0] - 6, wc[1] - 2, '#c8b080');
    R(c, g2.x + 13, g2.top + 25, 3, 3, GSKIN); R(c, g2.x + 16, g2.top + 25, 3, 1, '#e8e4d8');
    const at = mp(L, 0.78, 0.25);
    fillEllipse(c, at[0], at[1], 4, 1, '#5a6064'); P(c, at[0] - 1, at[1] - 1, '#d8d0b8');
    // 桌沿 + 桌腿
    R(c, cx - hf, yf, hf * 2, 6, '#2a180c'); R(c, cx - hf, yf, hf * 2, 1, '#5a3a22'); R(c, cx - hf, yf + 6, hf * 2, 1, '#120a04');
    for (const lx of [cx - hf + 6, cx + hf - 12]) { R(c, lx, yf + 7, 6, h - yf - 7, '#22140a'); R(c, lx, yf + 7, 1, h - yf - 7, '#4a2e18'); }
    // 笔筒：插着标图用的红蓝铅笔
    for (const [mu, mv] of [[0.1, 0.1], [0.9, 0.12]]) {
      const q = mp(L, mu, mv), qx = Math.round(q[0]), qy = Math.round(q[1]);
      R(c, qx - 1, qy - 4, 4, 4, '#6a4a2a'); R(c, qx - 1, qy - 4, 1, 4, '#8a6a40'); R(c, qx - 1, qy - 7, 1, 3, '#c02a20'); R(c, qx, qy - 8, 1, 4, '#2a4ab0'); R(c, qx + 1, qy - 6, 1, 2, '#d8c040'); R(c, qx + 2, qy - 7, 1, 3, '#c02a20');
    }
    // 顶灯在画面外：桌面上一片光，墙的上半截也被照亮一些
    dglow(c, cx, (yb + yf) / 2 + 2, hb * 1.0, 24, '#ffe0a0', 0.4, 1.3);
    dglow(c, cx, 0, Math.min(w * 0.6, 130), 70, '#fff0c8', 0.16, 1.4);
    // 前景两位将军（背影）
    if (L.wide) { generalB(c, Math.round(w * 0.075), 50, 1.7, 1, h); generalB(c, Math.round(w * 0.925), 54, 1.6, -1, h); }
    else generalB(c, Math.round(w * 0.1), 52, 1.6, 1, h);
    vignette(c, w, h, 1, 26);
  },
  anim(c, w, h, t) {
    const L = modLay(w), cx = L.cx, g2x = cx + L.sp, at = mp(L, 0.78, 0.25);
    P(c, g2x + 19, 61 + 25, (Math.sin(t * 2.3) > -0.2) ? '#ff7a30' : '#b04018');
    wisp(c, g2x + 19, 85, t, 60, '#b8b4a6', 0.32, 1.3);
    wisp(c, Math.round(at[0]) - 1, Math.round(at[1]) - 2, t + 3, 70, '#e0d8c0', 0.3, 4.1);
    c.fillStyle = '#fff0c8';
    for (let i = 0; i < 10; i++) {
      const ph = (t * 0.03 + hash(i) ) % 1, y = 42 + ph * 66, x = cx + (hash(i + 20) - 0.5) * (20 + ph * 140) + Math.sin(t * 0.7 + i) * 3;
      c.globalAlpha = 0.25 * Math.sin(ph * Math.PI); c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    c.globalAlpha = 1;
  },
});

/* ======================================================================
   6. DACHA —— 阿尔汉格尔斯科耶政府别墅区，叶利钦住的那栋砖楼（o.v === 'forest' → 林中的政府别墅）
   位置：卡卢加公路出环城路 10 公里的政府别墅区“阿尔汉格尔斯科耶”（今总统事务管理局“阿尔汉格尔斯科耶疗养综合体”，
     索先卡河与杰斯纳河交汇处的一片针叶、混交林），不是西郊那座阿尔汉格尔斯科耶庄园。
   房子：奈娜·叶利钦娜《私人生活》里写的是“两层的砖房，一栋住两家”，警卫很少，别墅区完全敞开，周围有苹果园和小河，
     温室里的番茄熟了，哈斯布拉托夫的别墅就在对面；科尔扎科夫《从黎明到黄昏》：叶利钦住砖房，他自己住旁边的木房。
     样式照别墅区官网（ok-arhangelskoe.ru）上“砖砌双拼别墅”和“木别墅”的照片：浅黄色面砖、平屋顶，
     二层是带实心砖栏板的内凹阳台，悬挑在一层入口上方，两个体块前后错开，屋顶有电视天线；木别墅漆成蓝绿色、白色线脚。
     没有找到这栋房子 1991 年的照片，所以画的是别墅区现存的同类建筑。
   8月19日早晨（科尔扎科夫、奈娜的回忆）：总统的“海鸥”开到门廊前，决定挂着俄罗斯的旗子公开走；
     家里人后来坐一辆“拉菲克”面包车离开；从大门到公路是三公里密林，“阿尔法”就藏在树后——所以画面是从林子边上望过去的。
   o.v === 'forest'：尾声里三个共和国签字的林中别墅，照别洛韦日森林的政府别墅“维斯库利”1991 年 12 月的照片画：
     米白色两层楼，正中两层高的方柱门廊，门廊里的墙是砖红色，二层阳台上挂着三面旗，屋顶正中一座带窗的小塔楼和旗杆，
     台阶两侧是多头的铸铁路灯。
   ====================================================================== */
function dachaLay(w) { const hw = Math.min(112, Math.round(w * 0.7)); return { gy: 134, hw, hx: Math.round(w / 2 - hw / 2), top: 98, cx: Math.round(w / 2) }; }
function treeline(c, w, base, hmin, hmax, col, seed, dens) {
  const r = rng(seed);
  for (let x = -8; x < w + 8; x += 2 + Math.floor(r() * 5 / dens)) {
    const hh = hmin + Math.floor(r() * (hmax - hmin));
    if (r() < 0.6) { const wm = hh * 0.2; for (let j = 0; j < hh; j++) { const p = j / hh, hw = Math.round(wm * p * (0.7 + ((j % 5) / 5) * 0.45)); R(c, x - hw, base - hh + j, hw * 2 + 1, 1, col); } }
    else { R(c, x, base - hh, 1, hh, col); const n = 4 + Math.floor(r() * 4); for (let i = 0; i < n; i++) fillEllipse(c, x + Math.round((r() - 0.5) * 9), base - hh + 2 + Math.round(r() * hh * 0.45), 3 + Math.round(r() * 3), 2 + Math.round(r() * 2), col); }
  }
}
function bigPine(c, x, yb, lk, seed, warm) {
  const r = rng(seed), bark = shade('#5a3020', lk), barkL = shade(warm ? '#b0663a' : '#8a5a3a', lk), barkD = shade('#24120a', lk), tw = 5;
  R(c, x, -2, tw, yb + 2, bark); R(c, x, -2, 1, yb + 2, barkD); R(c, x + tw - 2, -2, 2, yb + 2, barkL);
  for (let y = 0; y < yb; y += 2 + Math.floor(r() * 4)) R(c, x + 1 + Math.floor(r() * 2), y, 2, 1, barkD);
  const cc = shade('#0c1810', lk), cl = shade('#1c2e1e', lk);
  for (let i = 0; i < 16; i++) {
    const bx = x + 2 + Math.round((r() - 0.5) * 46), by = Math.round(r() * 48) - 4;
    line(c, x + 2, by + 6, bx, by + 2, barkD);
    fillEllipse(c, bx, by, 6 + r() * 6, 3 + r() * 2, cc); fillEllipse(c, bx + 1, by - 1, 3 + r() * 3, 1.5, cl);
  }
}
function spruce(c, x, yb, hh, col, lit) {
  for (let j = 0; j < hh; j++) {
    const p = j / hh, hw = Math.round(hh * 0.22 * p * (0.65 + ((j % 6) / 6) * 0.5));
    R(c, x - hw, yb - hh + j, hw * 2 + 1, 1, col);
    if (j % 6 === 5) P(c, x + hw, yb - hh + j, lit);
  }
  R(c, x, yb, 1, 2, '#1a100a');
}
/* 白桦：白树干上有黑色的横纹，树冠是几团往下垂的叶子 */
function birch(c, x, yb, hh, lk, seed, tw) {
  const r = rng(seed), bark = shade('#dcd8ca', lk), barkS = shade('#9c988a', lk), barkD = shade('#221e1a', lk);
  const leafD = shade('#1e3018', lk), leaf = shade('#36522a', lk), leafL = shade('#587638', lk);
  tw = tw || 2;
  const th = Math.round(hh * 0.86), ty = yb - th;
  R(c, x, ty, tw, th, bark); R(c, x + tw - 1, ty, 1, th, barkS);
  for (let y = ty + 2; y < yb; y += 2 + Math.floor(r() * 4)) R(c, x + Math.floor(r() * tw), y, 1 + (tw > 2 && r() < 0.5 ? 1 : 0), 1, barkD);
  const n = Math.max(5, Math.round(hh / 4));
  const blob = (col, k, rr) => { for (let i = 0; i < n; i++) { const p = r(), yy = yb - hh + p * hh * 0.58, sp = hh * (0.07 + p * 0.16); fillEllipse(c, x + tw / 2 + (r() - 0.5) * 2 * sp + k, yy - k, rr + r() * 3, rr * 0.6 + r() * 2, col); } };
  blob(leafD, 0, 3); blob(leaf, 0, 2.5); blob(leafL, 1, 1.5);
  for (let i = 0; i < 4; i++) { const xx = Math.round(x + (r() - 0.5) * hh * 0.3), y0 = Math.round(yb - hh * (0.45 + r() * 0.2)); R(c, xx, y0, 1, 3 + Math.floor(r() * 5), leaf); }
}
/* 苹果树：矮，圆树冠，八月里挂着果子 */
function appleTree(c, x, yb, lk, seed) {
  const r = rng(seed), leaf = shade('#2c4424', lk), leafL = shade('#48622e', lk);
  R(c, x, yb - 7, 1, 7, shade('#3a2a1c', lk)); line(c, x, yb - 5, x - 3, yb - 9, shade('#3a2a1c', lk)); line(c, x, yb - 6, x + 3, yb - 10, shade('#3a2a1c', lk));
  fillEllipse(c, x, yb - 11, 7, 5, leaf); fillEllipse(c, x - 2, yb - 12, 4, 3, leafL);
  for (let i = 0; i < 6; i++) P(c, x + Math.round((r() - 0.5) * 11), yb - 11 + Math.round((r() - 0.3) * 6), shade(r() < 0.5 ? '#c24a32' : '#d6a23a', lk));
}
function volga(c, x, y, dir, skyc, lights) {
  const X = i => dir > 0 ? x + 35 - i : x + i;
  const run = (i0, i1, r, col) => { const a = X(i0), b = X(i1); R(c, Math.min(a, b), y - r, Math.abs(b - a) + 1, 1, col); };
  const B = '#0a0a0e', BL = mix('#2a2c36', skyc, 0.35), G = mix(skyc, '#0a0c12', 0.74), CH = '#8a8a90';
  c.globalAlpha = 0.5; fillEllipse(c, x + 18, y + 1, 21, 2, '#000'); c.globalAlpha = 1;
  for (let r = 3; r <= 7; r++) run(1, 35, r, B);
  run(2, 34, 8, BL); run(2, 34, 2, '#050507');
  run(10, 28, 9, B); run(11, 27, 10, B); run(12, 26, 11, B); run(13, 25, 12, B); run(14, 24, 13, BL);
  run(12, 18, 10, G); run(20, 26, 10, G); run(13, 18, 11, G); run(20, 25, 11, G);
  P(c, X(14), y - 11, mix(G, '#ffffff', 0.25));
  run(4, 10, 4, '#000'); run(25, 31, 4, '#000'); run(5, 9, 5, '#000'); run(26, 30, 5, '#000');
  for (const wi of [7, 28]) { fillEllipse(c, X(wi), y - 2, 2.5, 2.5, '#050505'); P(c, X(wi), y - 2, CH); }
  run(0, 2, 3, CH); run(0, 2, 4, CH); run(34, 36, 3, CH); run(34, 36, 4, CH);
  run(3, 33, 6, '#3a3a40'); run(0, 1, 6, CH); run(0, 1, 7, '#5a5a60');
  P(c, X(1), y - 6, lights ? '#f0e8b0' : '#b0b0a0'); P(c, X(35), y - 6, '#8a1010');
  P(c, X(3), y - 9, CH); P(c, X(17), y - 8, CH); P(c, X(23), y - 8, CH);
  if (lights) glow(c, X(-2), y - 6, 6, 3, '#f0e8b0', 0.3, 2);
}
/* ГАЗ-14“海鸥”：6.1 米长的黑色三厢轿车，车身很低，侧面三扇窗，前后都是镀铬保险杠。车头朝左；flag → 右前翼子板上的小三色旗 */
function chaika(c, x, y, skyc, lights, flag) {
  const run = (i0, i1, r, col) => R(c, x + i0, y - r, i1 - i0 + 1, 1, col);
  const B = '#08080c', BL = mix('#30323c', skyc, 0.4), G = mix(skyc, '#0a0c12', 0.74), CH = '#9a9aa0';
  c.globalAlpha = 0.5; fillEllipse(c, x + 22, y + 1, 25, 2, '#000'); c.globalAlpha = 1;
  for (let r = 3; r <= 6; r++) run(1, 43, r, B);
  run(1, 43, 7, BL); run(2, 42, 2, '#040406');                    // 腰线的高光、底边
  run(14, 32, 8, B); run(15, 31, 9, B); run(15, 31, 10, B); run(16, 30, 11, BL);   // 车厢、车顶
  for (const [a, b] of [[16, 19], [21, 25], [27, 30]]) { run(a, b, 9, G); run(a, b, 10, G); }
  P(c, x + 17, y - 10, mix(G, '#ffffff', 0.3));
  for (const wi of [8, 35]) { run(wi - 3, wi + 3, 4, '#000'); run(wi - 2, wi + 2, 5, '#000'); fillEllipse(c, x + wi, y - 2, 2.5, 2.5, '#050505'); P(c, x + wi, y - 2, CH); }
  run(-1, 1, 3, CH); run(-1, 1, 4, CH); run(43, 45, 3, CH); run(43, 45, 4, CH);     // 保险杠
  run(4, 40, 5, '#3c3c44');                                                         // 侧面的镀铬饰条
  P(c, x, y - 6, lights ? '#f4ecb8' : '#b8b8a8'); P(c, x + 1, y - 6, lights ? '#f4ecb8' : '#b8b8a8'); P(c, x + 44, y - 6, '#9a1414');
  P(c, x + 20, y - 7, CH); P(c, x + 26, y - 7, CH);
  if (lights) glow(c, x - 3, y - 6, 7, 3, '#f0e8b0', 0.3, 2);
  if (flag) { R(c, x + 5, y - 12, 1, 5, CH); R(c, x + 6, y - 12, 4, 1, '#e8e8e8'); R(c, x + 6, y - 11, 4, 1, '#2a4ea8'); R(c, x + 6, y - 10, 4, 1, '#c82828'); }
}
/* РАФ-2203“拉菲克”面包车：车头朝左 */
function rafik(c, x, y, lk, skyc) {
  const body = shade('#d6cfb8', lk), bodyD = shade('#8e8872', lk), G = mix(skyc, '#0a0c12', 0.74);
  c.globalAlpha = 0.5; fillEllipse(c, x + 15, y + 1, 17, 2, '#000'); c.globalAlpha = 1;
  R(c, x + 1, y - 13, 29, 11, body); R(c, x, y - 9, 1, 6, body); R(c, x + 2, y - 14, 26, 1, bodyD);
  R(c, x + 1, y - 3, 29, 1, bodyD); R(c, x + 1, y - 7, 29, 1, shade('#b4543c', lk));   // 车身中间一道红漆线
  R(c, x + 2, y - 12, 4, 4, G); for (let i = 0; i < 4; i++) R(c, x + 8 + i * 5, y - 12, 4, 4, G);
  P(c, x + 3, y - 12, mix(G, '#ffffff', 0.3));
  for (const wi of [6, 24]) { fillEllipse(c, x + wi, y - 2, 2.5, 2.5, '#050505'); P(c, x + wi, y - 2, '#8a8a90'); }
  P(c, x, y - 5, '#b8b8a8'); R(c, x - 1, y - 3, 2, 1, '#8a8a90');
}
/* 站着的人：gun → 胸前横着一支自动步枪 */
function dman(c, x, yb, hh, coat, lk, gun) {
  const skin = shade('#c8a084', lk), legs = shade('#1c1c22', lk), hd = Math.max(2, Math.round(hh * 0.2));
  R(c, x, yb - hh, 2, hd, skin); R(c, x, yb - hh, 2, 1, shade('#2a2018', lk));
  R(c, x - 1, yb - hh + hd, 4, Math.round(hh * 0.42), coat);
  R(c, x - 1, yb - hh + hd + Math.round(hh * 0.42), 2, hh - hd - Math.round(hh * 0.42), legs); R(c, x + 1, yb - hh + hd + Math.round(hh * 0.42), 2, hh - hd - Math.round(hh * 0.42), legs);
  R(c, x, yb - Math.round(hh * 0.3), 1, Math.round(hh * 0.3), shade('#0a0a0e', lk));
  if (gun) { line(c, x - 2, yb - hh + hd + 3, x + 3, yb - hh + hd + 1, '#08080a'); P(c, x + 1, yb - hh + hd + 3, '#08080a'); }
}
/* 砖砌双拼别墅的一个体块。door: -1 入口靠左，1 靠右 */
function arkBlock(c, x, top, w, base, door, lk, warm, lit, skyc, seed) {
  const brick = shade(warm ? '#d2ae7a' : '#c8aa7c', lk), brickL = shade('#e6c896', lk), brickD = shade('#94784f', lk), brickS = shade('#6c5638', lk);
  const cope = shade('#2e2620', lk), mid = top + Math.round((base - top) * 0.5), r = rng(seed);
  c.globalAlpha = 0.35; R(c, x - 2, base - 1, w + 4, 3, '#000'); c.globalAlpha = 1;
  // 二层：整面砖墙，中间一个很宽的内凹阳台，下半截是实心的砖栏板
  R(c, x, top, w, mid - top, brick);
  for (let i = 0; i < w * 1.1; i++) P(c, x + Math.floor(r() * w), top + Math.floor(r() * (mid - top)), r() < 0.5 ? brickL : brickD);
  R(c, x, top, 1, mid - top, brickL); R(c, x + w - 1, top, 1, mid - top, brickD);
  R(c, x - 1, top - 1, w + 2, 1, cope); R(c, x - 1, top, w + 2, 1, shade('#5a4a3a', lk));
  const lx = x + Math.round(w * 0.13), lw = Math.round(w * 0.74), ly = top + 4, lh = mid - top - 4 - 6;
  R(c, lx, ly, lw, lh, shade('#3e3226', lk)); R(c, lx, ly, lw, 2, shade('#1a1612', lk)); R(c, lx, ly, 2, lh, shade('#241e18', lk));
  // 阳台里面：门、窗，早晨亮着灯
  const wx = lx + Math.round(lw * (door < 0 ? 0.52 : 0.14)), ww = Math.round(lw * 0.34);
  R(c, wx - 1, ly + 2, ww + 2, lh - 2, shade('#d8d2c2', lk)); R(c, wx, ly + 3, ww, lh - 3, lit ? '#e2a85c' : mix(skyc, '#0c1014', 0.6));
  if (lit) { R(c, wx, ly + 3, ww, 1, '#f4d498'); R(c, wx + Math.floor(ww / 2), ly + 3, 1, lh - 3, shade('#d8d2c2', lk)); }
  const dx0 = lx + Math.round(lw * (door < 0 ? 0.2 : 0.66));
  R(c, dx0 - 1, ly + 2, 6, lh - 2, shade('#d8d2c2', lk)); R(c, dx0, ly + 3, 4, lh - 3, lit ? '#c88a48' : mix(skyc, '#0c1014', 0.7));
  R(c, lx, ly + lh, lw, 1, brickL);                                 // 栏板顶上的受光面
  // 二层挑出来，在一层墙上投下一道影子
  R(c, x, mid, w, 2, brickS);
  // 一层：墙面退在后面，两头是承重的砖墩
  R(c, x + 3, mid + 2, w - 6, base - mid - 4, brickD);
  for (let i = 0; i < w * 0.5; i++) P(c, x + 3 + Math.floor(r() * (w - 6)), mid + 3 + Math.floor(r() * (base - mid - 6)), brickS);
  R(c, x, mid + 2, 3, base - mid - 2, brick); R(c, x, mid + 2, 1, base - mid - 2, brickL); R(c, x + w - 3, mid + 2, 3, base - mid - 2, brick); R(c, x + w - 1, mid + 2, 1, base - mid - 2, brickD);
  const frame = shade('#dcd6c6', lk), dk = door < 0 ? x + Math.round(w * 0.16) : x + w - Math.round(w * 0.16) - 6;
  R(c, dk - 1, mid + 4, 8, base - mid - 6, frame); R(c, dk, mid + 5, 6, base - mid - 7, shade('#3a2416', lk)); R(c, dk + 1, mid + 6, 4, 3, lit ? '#d8a058' : mix(skyc, '#0c1014', 0.6));
  P(c, dk + (door < 0 ? 4 : 1), mid + 11, shade('#c8b070', lk));
  for (const p of door < 0 ? [0.5, 0.76] : [0.24, 0.5]) {
    const gx = x + Math.round(w * p) - 3, on = lit && p !== 0.5;
    R(c, gx - 1, mid + 4, 8, 11, frame); R(c, gx, mid + 5, 6, 9, on ? '#e2a85c' : mix(skyc, '#0c1014', 0.6));
    R(c, gx + 3, mid + 5, 1, 9, frame); if (on) R(c, gx, mid + 5, 6, 1, '#f4d498'); else P(c, gx + 1, mid + 6, mix(skyc, '#ffffff', 0.25));
    R(c, gx - 1, mid + 15, 8, 1, shade('#a8a290', lk));
  }
  // 勒脚、门廊的台阶和栏杆
  R(c, x, base - 2, w, 2, shade('#4a4640', lk)); R(c, x, base - 2, w, 1, shade('#6a655c', lk));
  R(c, dk - 3, base - 3, 12, 2, shade('#8a857a', lk)); R(c, dk - 4, base - 1, 14, 2, shade('#6e695f', lk));
  R(c, dk - 3, base - 8, 1, 6, shade('#2a2622', lk)); R(c, dk + 8, base - 8, 1, 6, shade('#2a2622', lk));
  if (lit) { P(c, dk + 3, mid + 3, '#fff0c4'); glow(c, dk + 3, mid + 8, 9, 9, '#f0c070', 0.16, 3); glow(c, wx + ww / 2, ly + lh / 2, ww, lh, '#f0a850', 0.14, 3); }
  return { mid, dk, lx, lw, ly, lh };
}
/* 蓝绿色的木别墅（科尔扎科夫住的那种）：两层，白色线脚，坡屋顶，转角一圈玻璃晒台。远景，只画个大概 */
function woodDacha(c, x, base, lk, lit) {
  const wall = shade('#6fae9f', lk), wallD = shade('#4a8477', lk), trim = shade('#e4e2d8', lk), roof = shade('#5a3a30', lk);
  R(c, x, base - 24, 40, 24, wall); for (let y = base - 22; y < base; y += 3) R(c, x, y, 40, 1, wallD);
  poly(c, [[x - 3, base - 23], [x + 43, base - 23], [x + 34, base - 33], [x + 6, base - 33]], roof); R(c, x - 3, base - 24, 46, 1, trim);
  R(c, x, base - 12, 40, 1, trim); R(c, x, base - 24, 1, 24, trim); R(c, x + 39, base - 24, 1, 24, trim);
  for (const [wx, wy] of [[5, 20], [17, 20], [29, 20], [29, 9]]) { R(c, x + wx - 1, base - wy - 1, 7, 8, trim); R(c, x + wx, base - wy, 5, 6, lit && wx === 17 ? '#e0a458' : shade('#22303a', lk)); R(c, x + wx + 2, base - wy, 1, 6, trim); }
  R(c, x + 2, base - 10, 20, 10, shade('#22303a', lk)); for (let i = 0; i <= 5; i++) R(c, x + 2 + i * 4, base - 10, 1, 10, trim); R(c, x + 2, base - 6, 21, 1, trim);
}
/* 温室：矮矮的一排玻璃 */
function greenhouse(c, x, base, lk) {
  const fr = shade('#d8d6cc', lk), gl = shade('#7a9a94', lk), glL = shade('#a8c4bc', lk);
  poly(c, [[x, base - 5], [x + 30, base - 5], [x + 26, base - 10], [x + 4, base - 10]], gl); R(c, x, base - 5, 30, 5, gl);
  for (let i = 0; i <= 6; i++) R(c, x + i * 5, base - 5, 1, 5, fr); R(c, x, base - 5, 31, 1, fr); line(c, x, base - 5, x + 4, base - 10, fr); line(c, x + 30, base - 5, x + 26, base - 10, fr); R(c, x + 4, base - 10, 23, 1, fr);
  for (let i = 0; i < 5; i++) P(c, x + 3 + i * 5, base - 8, glL);
  for (let i = 0; i < 7; i++) P(c, x + 2 + i * 4, base - 2, shade(i % 2 ? '#b83a2a' : '#4a6a32', lk));       // 里面的番茄
}
/* 维斯库利：米白色两层楼，方柱门廊，屋顶上一座带窗的小塔楼 */
function viskuli(c, w, h, L, lk, lit, skyc) {
  const { gy, cx } = L, bw = Math.min(124, Math.round(w * 0.78)), bx = Math.round(cx - bw / 2), top = 94, base = gy - 1, mid = top + Math.round((base - top) * 0.5);
  const wall = shade('#e8dec6', lk), wallL = shade('#f6eedc', lk), wallD = shade('#b8ae96', lk), wallS = shade('#8a826e', lk), roof = shade('#4a544e', lk), terra = shade('#a25a40', lk), terraD = shade('#6e3a2a', lk);
  c.globalAlpha = 0.4; R(c, bx - 3, base, bw + 6, 3, '#000'); c.globalAlpha = 1;
  // 屋顶和塔楼
  poly(c, [[bx - 3, top], [bx + bw + 3, top], [bx + bw - 10, top - 6], [bx + 10, top - 6]], roof);
  const tw2 = 28, tx = cx - tw2 / 2;
  R(c, tx, top - 20, tw2, 15, wall); R(c, tx - 1, top - 21, tw2 + 2, 2, wallL); R(c, tx - 1, top - 6, tw2 + 2, 1, wallD); R(c, tx + tw2 - 1, top - 19, 1, 13, wallD);
  for (let i = 0; i < 4; i++) { const gx = tx + 3 + i * 6; R(c, gx, top - 17, 4, 8, lit && (i === 1 || i === 2) ? '#e0a860' : mix(skyc, '#0c1014', 0.55)); R(c, gx + 2, top - 17, 1, 8, wallD); }
  R(c, tx + 2, top - 23, tw2 - 4, 1, wallS); for (let i = 0; i < 7; i++) P(c, tx + 2 + i * 4, top - 24, wallS);
  R(c, cx, top - 36, 1, 13, shade('#2a2a2a', lk));
  // 主体
  R(c, bx, top, bw, base - top, wall);
  R(c, bx, top, 1, base - top, wallL); R(c, bx + bw - 1, top, 1, base - top, wallD);
  R(c, bx - 2, top, bw + 4, 2, wallL); R(c, bx - 2, top + 2, bw + 4, 1, wallS); R(c, bx, mid, bw, 1, wallD);
  R(c, bx, base - 3, bw, 3, shade('#9a927e', lk));
  const pw = 46, px = cx - pw / 2;
  const win = (gx, gy2, on) => { R(c, gx - 2, gy2 - 2, 10, 14, wallL); R(c, gx - 2, gy2 + 11, 10, 1, wallS); R(c, gx - 3, gy2 - 3, 12, 1, wallD); R(c, gx, gy2, 6, 10, on ? '#e2a85c' : mix(skyc, '#0c1014', 0.55)); R(c, gx + 3, gy2, 1, 10, wallL); R(c, gx, gy2 + 3, 6, 1, wallL); if (on) glow(c, gx + 3, gy2 + 5, 7, 8, '#f0a850', 0.12, 3); };
  const side = Math.round((bw - pw) / 2);
  for (const k of [0.27, 0.72]) for (const s of [0, 1]) { const gx = (s ? px + pw : bx) + Math.round(side * k) - 3; win(gx, top + 5, lit && (s ? k < 0.5 : k > 0.5)); win(gx, mid + 4, lit && s === 0 && k < 0.5); }
  // 门廊：退进去的砖红色墙面、二层阳台、四根方柱
  R(c, px, top + 3, pw, base - top - 3, terra); R(c, px, top + 3, pw, 2, terraD); R(c, px, top + 3, 2, base - top - 3, terraD);
  R(c, cx - 4, base - 15, 9, 15, shade('#5a2c20', lk)); R(c, cx - 3, base - 14, 3, 13, shade('#7a3c2a', lk)); R(c, cx + 1, base - 14, 3, 13, shade('#7a3c2a', lk)); R(c, cx - 5, base - 16, 11, 1, wallL);
  R(c, cx - 3, top + 7, 7, mid - top - 9, lit ? '#e2a85c' : mix(skyc, '#0c1014', 0.55)); R(c, cx, top + 7, 1, mid - top - 9, wallL);
  for (const k of [-13, 12]) { R(c, cx + k - 2, top + 8, 5, mid - top - 10, lit && k < 0 ? '#d89a50' : mix(skyc, '#0c1014', 0.6)); R(c, cx + k - 2, mid + 5, 5, 9, mix(skyc, '#0c1014', 0.6)); }
  R(c, px + 2, mid - 1, pw - 4, 2, wallL); R(c, px + 2, mid + 1, pw - 4, 1, wallS);
  for (let i = 0; i < pw - 6; i += 2) P(c, px + 3 + i, mid - 3, wallL); R(c, px + 2, mid - 4, pw - 4, 1, wallL);
  for (const k of [3, 11, pw - 14, pw - 6]) { R(c, px + k, top + 3, 3, base - top - 3, wall); R(c, px + k, top + 3, 1, base - top - 3, wallL); R(c, px + k + 2, top + 3, 1, base - top - 3, wallD); R(c, px + k - 1, top + 3, 5, 1, wallL); R(c, px + k - 1, base - 2, 5, 2, wallD); }
  // 阳台上的三面旗：俄罗斯、乌克兰、白俄罗斯
  [['#e8e8e8', '#2a4ea8', '#c82828'], ['#2a5ab8', '#2a5ab8', '#e8c838'], ['#e8e8e8', '#c82828', '#e8e8e8']].forEach((f3, i) => { const fx = cx - 9 + i * 7; R(c, fx + 1, mid - 9, 1, 6, shade('#3a3a3a', lk)); f3.forEach((col, j) => R(c, fx + 2, mid - 9 + j, 3, 1, shade(col, Math.min(1, lk + 0.25)))); });
  // 台阶、两侧的栏杆和三头的铸铁路灯
  for (let i = 0; i < 3; i++) R(c, px - 2 - i * 2, base + i, pw + 4 + i * 4, 1, shade(i % 2 ? '#8a8474' : '#a8a290', lk));
  for (const s of [-1, 1]) {
    const lx = cx + s * (pw / 2 + 12);
    R(c, lx, base - 17, 1, 20, shade('#1c1c1e', lk)); R(c, lx - 3, base - 15, 7, 1, shade('#1c1c1e', lk)); R(c, lx - 1, base + 2, 3, 1, shade('#1c1c1e', lk));
    for (const d of [-3, 0, 3]) { const ly = base - (d ? 17 : 20); R(c, lx + d, ly, 1, 2, lit ? '#fff0c0' : shade('#c8c8b8', lk)); if (lit) glow(c, lx + d, ly + 1, 6, 6, '#f4dc98', 0.22, 3); }
  }
  return { bx, bw, base };
}
Art.scene('dacha', {
  base(c, w, h, o) {
    const forest = o.v === 'forest', tod = o.tod || 'dawn', L = dachaLay(w), { gy, hx, hw, top, cx } = L, sk = SKY[tod] || SKY.dawn, skyc = sk[sk.length - 1];
    const lk = tod === 'day' ? 1 : tod === 'night' ? 0.45 : tod === 'dusk' ? 0.62 : 0.74, warm = tod === 'dawn' || tod === 'dusk', litWin = tod !== 'day', wide = w > 200;
    grad(c, 0, 0, w, gy + 4, sk);
    if (tod === 'night') { const r = rng(8); for (let i = 0; i < w * gy / 220; i++) P(c, r() * w, r() * gy * 0.6, r() < 0.2 ? '#8a8fa8' : '#3a3e52'); }
    if (warm) dglow(c, w * 0.72, gy - 8, 110, 50, '#e0905a', 0.3, 1.5);
    const fcol = mix(sk[sk.length - 2], '#0c1410', 0.55);
    treeline(c, w, gy + 2, 34, 64, fcol, 11, 0.6);
    blend(c, 0.12, 'screen', () => R(c, 0, gy - 24, w, 26, skyc));
    const fcol2 = mix(fcol, '#060a08', 0.55);
    R(c, 0, gy - 44, w, 50, fcol2);
    treeline(c, w, gy + 4, 50, 92, fcol2, 23, forest ? 1.2 : 0.8);
    const r = rng(3);
    if (forest) {
      // 林中的空地：碎石铺的场子
      grad(c, 0, gy + 2, w, h - gy - 2, [shade('#2a2a26', lk), shade('#22221e', lk), shade('#181816', lk)]);
      for (let i = 0; i < w * 1.4; i++) P(c, r() * w, gy + 3 + r() * (h - gy), shade(r() < 0.5 ? '#3c3a34' : '#161614', lk));
      viskuli(c, w, h, L, lk, litWin, skyc);
      spruce(c, Math.round(cx - 78), gy + 8, 70, shade('#0c1810', lk), shade('#22321f', lk));
      spruce(c, Math.round(cx + 80), gy + 10, 62, shade('#0a140e', lk), shade('#22321f', lk));
      bigPine(c, Math.round(w * 0.03), gy + 18, lk, 51, warm);
      bigPine(c, w - Math.round(w * 0.03) - 6, gy + 20, lk, 77, warm);
      chaika(c, cx - 58, 158, skyc, false, false);
      volga(c, cx + 8, 166, -1, skyc, false);
      volga(c, cx + 34, 152, 1, skyc, false);
      dman(c, cx - 6, 160, 12, shade('#22222a', lk), lk, false); dman(c, cx + 50, 168, 13, shade('#2a2a22', lk), lk, false);
      blend(c, 0.08, 'screen', () => R(c, 0, gy - 6, w, 18, tod === 'night' ? '#5a6478' : '#b8c0c8'));
      vignette(c, w, h, 0.7, 24);
      return;
    }
    // 草地、通到门廊前的柏油场子
    grad(c, 0, gy + 2, w, h - gy - 2, [shade('#33442a', lk), shade('#283820', lk), shade('#1a2616', lk)]);
    for (let i = 0; i < w * 1.3; i++) P(c, r() * w, gy + 3 + r() * (h - gy), shade(r() < 0.6 ? '#44582e' : '#1e2a18', lk));
    poly(c, [[hx + 6, gy + 1], [hx + hw - 2, gy + 1], [Math.min(w + 20, hx + hw + 56), h], [Math.max(-20, hx - 44), h]], shade('#3a3a3c', lk));
    for (let i = 0; i < w * 1.1; i++) { const yy = gy + 2 + r() * (h - gy - 2), p = (yy - gy) / (h - gy), x0 = hx + 6 - p * 50, x1 = hx + hw - 2 + p * 58; P(c, x0 + r() * (x1 - x0), yy, shade(r() < 0.5 ? '#4a4a4c' : '#2a2a2c', lk)); }
    // 宽画面：左边林子里一栋蓝绿色的木别墅，右边是苹果树和温室
    if (wide) {
      woodDacha(c, hx - 78, gy - 4, lk * 0.92, litWin);
      birch(c, hx - 84, gy + 2, 62, lk * 0.9, 31); birch(c, hx - 30, gy + 1, 70, lk * 0.9, 33);
      greenhouse(c, hx + hw + 38, gy + 6, lk);
      appleTree(c, hx + hw + 30, gy + 14, lk, 5); appleTree(c, hx + hw + 76, gy + 10, lk, 6); appleTree(c, hx + hw + 58, gy + 22, lk, 7);
    }
    // 房子背后和两侧的白桦、云杉
    birch(c, hx + 10, gy - 6, 76, lk * 0.85, 41); birch(c, hx + Math.round(hw * 0.55), gy - 6, 84, lk * 0.85, 43); birch(c, hx + hw - 8, gy - 6, 72, lk * 0.85, 45);
    spruce(c, hx + Math.round(hw * 0.3), gy - 4, 66, shade('#12201a', lk), shade('#2a3a26', lk));
    // 两个前后错开的体块：左边的退后一点，右边的靠前，在左边的墙上投下影子
    const wl = Math.round(hw * 0.48), a = arkBlock(c, hx, top + 1, wl, gy - 1, -1, lk * 0.94, warm, litWin, skyc, 61), b = arkBlock(c, hx + wl, top, hw - wl, gy + 1, 1, lk, warm, litWin, skyc, 67);
    A(c, 0.28, hx + wl - 4, top + 2, 4, gy - top - 5, '#000');
    // 屋顶：电视天线、通风口
    const mx = hx + wl + Math.round((hw - wl) * 0.6), mc = shade('#1a1a1c', lk);
    R(c, mx, top - 13, 1, 12, mc); R(c, mx - 4, top - 12, 9, 1, mc); R(c, mx - 3, top - 10, 7, 1, mc); R(c, mx - 2, top - 8, 5, 1, mc);
    R(c, hx + Math.round(wl * 0.3), top - 2, 4, 2, shade('#6a655c', lk)); R(c, hx + wl + 8, top - 3, 3, 2, shade('#6a655c', lk));
    // 房角的小蓝云杉、长椅
    spruce(c, hx + hw + 5, gy + 5, 15, shade('#2a4a4a', lk), shade('#4a7070', lk));
    R(c, hx - 10, gy + 4, 9, 1, shade('#6a4a30', lk)); R(c, hx - 10, gy + 2, 9, 1, shade('#6a4a30', lk)); R(c, hx - 9, gy + 5, 1, 2, mc); R(c, hx - 3, gy + 5, 1, 2, mc);
    // 画面两边：近处的白桦和云杉（“阿尔法”就藏在这样的林子里）
    birch(c, 4, gy + 30, 150, lk, 51, 5);
    spruce(c, w + 5, gy + 30, 128, shade('#0a140e', lk), shade('#1e2e1c', lk));
    // 门前的车和人
    if (tod === 'dusk') {
      // 尾声的“交换”结局：院子外面停着几辆没有牌照的车
      volga(c, cx - 46, 158, -1, skyc, false); volga(c, cx + 6, 168, 1, skyc, false);
      dman(c, cx - 4, 160, 12, shade('#24242c', lk), lk, false); dman(c, cx + 48, 170, 13, shade('#2a2a24', lk), lk, false);
    } else {
      const litCar = tod !== 'day', vx = Math.max(10, cx - 70);
      rafik(c, hx + 8, 149, lk, skyc);                                         // 家里人坐的“拉菲克”停在左边那户门前
      dman(c, hx + 42, 150, 10, shade('#44403a', lk), lk, false);
      dman(c, b.dk + 2, gy + 2, 9, shade('#3a3a44', lk), lk, false);           // 门廊上的人
      chaika(c, b.dk - 34, 154, skyc, litCar, true);                           // “海鸥”开到了门廊前
      dman(c, b.dk + 14, 156, 11, shade('#22222a', lk), lk, true);             // 车旁端着自动步枪的警卫
      volga(c, vx, 170, -1, skyc, false);
      dman(c, vx + 40, 172, 13, shade('#2c2c26', lk), lk, true);
    }
    blend(c, 0.08, 'screen', () => R(c, 0, gy - 6, w, 18, tod === 'night' ? '#5a6478' : '#b8c0c8'));
    vignette(c, w, h, 0.7, 24);
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'dawn', L = dachaLay(w), fc = tod === 'night' ? '#5a6478' : '#c0c8d0';
    // “海鸥”没有熄火：排气管冒着白气（车尾在右边）
    if (o.v !== 'forest' && tod !== 'dusk') { const wl = Math.round(L.hw * 0.48), dk = L.hx + wl + (L.hw - wl) - Math.round((L.hw - wl) * 0.16) - 6; wisp(c, dk - 34 + 46, 152, t * 0.8, 14, fc, 0.2, 2); }
    const bands = [[L.gy - 16, 0.06, 6, 0.6], [L.gy + 2, 0.09, 8, 1], [L.gy + 20, 0.07, 7, 1.5], [L.gy + 40, 0.05, 9, 2.1]];
    c.fillStyle = fc;
    bands.forEach((b, bi) => {
      for (let x = 0; x < w; x += 4) {
        const xx = x - t * 2.2 * b[3], th = b[2] * (0.3 + noise1(xx * 0.03, bi + 3) * 1.1) + Math.sin(t * 0.4 + x * 0.02 + bi);
        const yy = Math.round(b[0] - th / 2 + Math.sin(xx * 0.02 + bi) * 2);
        c.globalAlpha = b[1]; c.fillRect(x, yy, 4, Math.max(1, Math.round(th)));
        c.globalAlpha = b[1] * 0.8; c.fillRect(x, yy + Math.round(th * 0.3), 4, Math.max(1, Math.round(th * 0.4)));
      }
    });
    c.globalAlpha = 1;
  },
});

/* ======================================================================
   7. FOROS —— 克里米亚南岸，被封锁的“曙光”别墅
   照苏联时期从海上拍的那张别墅全景画：背后是长满树的山坡和灰白色的石灰岩山峰；
   主楼是白墙，朝海一面三个两层高的大拱券，顶上一片很大的橙红色瓦屋顶，屋顶正中冒出一排白色的拱形老虎窗和一座小塔楼；
   主楼左边是一栋橙色四坡顶的白色副楼；楼前是柏树和一道道浅色的挡土墙，最下面是一条浅色的海滩，滩上有一座白色的遮阳棚。
   画面是从海上朝岸上看的——封锁别墅的边防舰艇就停在这片水面上。
   ====================================================================== */
const FSKY = {
  day: ['#4a6a8c', '#6a8aa8', '#8eaac0', '#b4c6d0', '#cfd8d8'],
  dusk: ['#1a1230', '#2c1c46', '#4a2a56', '#7a4468', '#b06a78', '#dca08e'],
  dawn: ['#1e2440', '#3e3a5a', '#7a5a70', '#c08078', '#e8b088'],
  night: ['#04050c', '#080c1a', '#0e1428', '#161c34'],
};
const FSEA = { day: ['#3e6e86', '#2f5c78', '#264c68', '#1e3e58'], dusk: ['#6e4a68', '#4a3458', '#2e2040', '#1a1228'], dawn: ['#8a6a78', '#5a5070', '#3a3a58', '#22243a'], night: ['#141a2c', '#0e1424', '#080c18', '#05070e'] };
function forosGeo(w, h) {
  const ySea = Math.round(h * 0.79), yBeach = ySea - 9, hx = w - 72;
  return { ySea, yBeach, hx, gx: hx - 31, yb: ySea - 29, pkx: hx - 30 };
}
/* 山脊线：左边偏中是一座陡峭的石峰，右边还有两块小石崖 */
function forosRidge(G, w, x) {
  const d = x - G.pkx, pk = 34 * Math.pow(Math.max(0, 1 - Math.abs(d) / (d < 0 ? 22 : 30)), 0.85);
  const t1 = 9 * Math.max(0, 1 - Math.abs(x - (G.pkx + 44)) / 7), t2 = 7 * Math.max(0, 1 - Math.abs(x - (G.pkx + 58)) / 6);
  const base = 62 + (G.pkx - x) * 0.05 + (noise1(x * 0.09, 3) - 0.5) * 7;
  return base - pk - t1 - t2;
}
function cypress(c, x, yb, hh, ww, col, lit, side) {
  for (let j = 0; j < hh; j++) {
    const p = j / hh, hw = (ww / 2) * (p < 0.15 ? 0.25 + p / 0.15 * 0.4 : p < 0.75 ? 0.65 + (p - 0.15) / 0.6 * 0.35 : 1 - (p - 0.75) * 0.9);
    const r = Math.max(0, Math.round(hw)), y = yb - hh + j;
    R(c, x - r, y, r * 2 + 1, 1, col);
    if (((j * 7) % 5) < 3) P(c, x + side * r, y, lit);
  }
}
function warship(c, x, y, L, col, colL, light) {
  poly(c, [[x, y - 3], [x + L, y - 3], [x + L - 3, y], [x + 2, y]], col);
  R(c, x + 1, y - 4, L - 4, 1, col);
  const s0 = x + Math.round(L * 0.32);
  R(c, s0, y - 6, Math.round(L * 0.32), 2, col); R(c, s0 + 2, y - 8, Math.max(2, Math.round(L * 0.14)), 2, col);
  R(c, s0 + 3, y - 13, 1, 5, col); R(c, s0 + 3, y - 11, 2, 1, col); R(c, s0 + Math.round(L * 0.5), y - 10, 1, 3, col);
  R(c, s0 + Math.round(L * 0.24), y - 7, 2, 3, col);
  R(c, x + 3, y - 5, 3, 1, col); R(c, x + L - 7, y - 5, 3, 1, col);
  R(c, x + 2, y - 3, L - 4, 1, colL);
  if (light) P(c, s0 + 3, y - 14, light);
}
/* 主楼：63×40。x0 左端，yb 墙脚 */
function zaryaHouse(c, x0, yb, P0) {
  const { wt, wtS, wtL, dk, tile, tileL, tileD, lit } = P0, T = yb - 40;
  // 橙红色的大屋顶：正中高，向两边斜下去
  poly(c, [[x0 - 2, T + 25], [x0 + 15, T + 9], [x0 + 37, T + 7], [x0 + 64, T + 25], [x0 + 64, T + 28], [x0 - 2, T + 27]], tile);
  line(c, x0 + 15, T + 9, x0 + 37, T + 7, tileL); line(c, x0 - 2, T + 25, x0 + 15, T + 9, tileL);
  for (let i = 0; i < 9; i++) line(c, x0 + 40 + i * 3, T + 9 + i * 2, x0 + 38 + i * 3, T + 26, tileD);    // 瓦垄
  for (let i = 0; i < 4; i++) line(c, x0 + 12 - i * 4, T + 13 + i * 3, x0 + 12 - i * 4, T + 25, tileD);
  // 墙
  R(c, x0, T + 26, 63, 14, wt); R(c, x0, T + 26, 7, 14, wtS); R(c, x0 - 1, T + 25, 65, 1, tileD);
  // 正中凸出的一跨：三个两层高的大拱券
  R(c, x0 + 7, T + 15, 38, 25, wt); R(c, x0 + 7, T + 14, 38, 1, wtL);
  poly(c, [[x0 + 6, T + 15], [x0 + 26, T + 9], [x0 + 46, T + 15]], wt);
  [9, 21, 33].forEach(ax => {
    R(c, x0 + ax, T + 21, 9, 18, dk); R(c, x0 + ax + 1, T + 19, 7, 2, dk); R(c, x0 + ax + 2, T + 18, 5, 1, dk); P(c, x0 + ax + 3, T + 17, dk); P(c, x0 + ax + 4, T + 17, dk); P(c, x0 + ax + 5, T + 17, dk);
    R(c, x0 + ax, T + 28, 9, 1, wtL); R(c, x0 + ax, T + 29, 9, 1, wtS);                                     // 二层的阳台
    for (let k = 1; k < 9; k += 2) P(c, x0 + ax + k, T + 27, wt);                                           // 栏杆
    R(c, x0 + ax + 2, T + 32, 5, 6, lit || shade(dk, 1.5)); R(c, x0 + ax + 4, T + 32, 1, 6, dk);           // 里面的门窗
    R(c, x0 + ax + 2, T + 22, 5, 5, lit || shade(dk, 1.5)); R(c, x0 + ax + 4, T + 22, 1, 5, dk);
  });
  // 屋顶正中冒出来的一排拱形老虎窗和小塔楼
  R(c, x0 + 17, T + 8, 19, 6, wt); R(c, x0 + 17, T + 8, 19, 1, wtL);
  [18, 24, 30].forEach(ax => { R(c, x0 + ax, T + 9, 5, 5, wt); R(c, x0 + ax + 1, T + 10, 3, 4, dk); P(c, x0 + ax + 2, T + 9, dk); });
  R(c, x0 + 26, T + 1, 9, 7, wt); R(c, x0 + 33, T + 1, 2, 7, wtS); R(c, x0 + 25, T, 11, 1, tile); R(c, x0 + 27, T - 1, 7, 1, tileL);
  R(c, x0 + 27, T + 3, 2, 4, dk); R(c, x0 + 31, T + 3, 2, 4, dk); P(c, x0 + 27, T + 2, wtL);
  // 右半边：三层阳台，最右头一道室外楼梯
  for (let f = 0; f < 3; f++) { R(c, x0 + 46, T + 27 + f * 4, 16, 1, wtS); for (let k = 0; k < 3; k++) R(c, x0 + 48 + k * 5, T + 28 + f * 4, 3, 3, f === 1 && lit ? lit : dk); }
  line(c, x0 + 55, T + 31, x0 + 63, T + 39, wtL); line(c, x0 + 55, T + 32, x0 + 62, T + 39, wtS);
  // 左山墙的小窗
  R(c, x0 + 2, T + 29, 2, 3, dk); R(c, x0 + 2, T + 34, 2, 3, dk);
}
/* 副楼：28×22，四坡顶 */
function zaryaWing(c, x0, yb, P0) {
  const { wt, wtS, dk, tile, tileL, tileD, lit } = P0, T = yb - 22;
  poly(c, [[x0 - 2, T + 11], [x0 + 12, T], [x0 + 16, T], [x0 + 30, T + 11]], tile);
  line(c, x0 - 2, T + 11, x0 + 12, T, tileL); R(c, x0 + 12, T, 5, 1, tileL); for (let i = 0; i < 4; i++) line(c, x0 + 18 + i * 3, T + 2 + i * 2, x0 + 17 + i * 3, T + 10, tileD);
  R(c, x0, T + 11, 28, 11, wt); R(c, x0 + 22, T + 11, 6, 11, wtS); R(c, x0 - 1, T + 11, 30, 1, tileD);
  for (let k = 0; k < 4; k++) { R(c, x0 + 2 + k * 5, T + 13, 3, 3, k === 2 && lit ? lit : dk); R(c, x0 + 2 + k * 5, T + 18, 3, 3, dk); }
  R(c, x0, T + 17, 22, 1, wtS);
}
Art.scene('foros', {
  base(c, w, h, o) {
    const tod = o.tod || 'day', G = forosGeo(w, h), sk = FSKY[tod] || FSKY.day, sea = FSEA[tod] || FSEA.day;
    const day = tod === 'day', night = tod === 'night';
    grad(c, 0, 0, w, 84, sk);
    // 朝北看岸：白天太阳在身后；清晨在右（东），黄昏在左（西）
    if (night) { const r = rng(19); for (let i = 0; i < w * 0.5; i++) P(c, r() * w, r() * 46, r() < 0.2 ? '#9a9eb8' : '#3a3e56'); }
    else if (tod === 'dusk') dglow(c, w * 0.08, 52, 120, 40, '#e09a80', 0.32, 1.8);
    else if (tod === 'dawn') dglow(c, w * 0.94, 52, 110, 38, '#f0b090', 0.4, 1.8);
    else dglow(c, w * 0.5, 0, 140, 50, '#f0f4f4', 0.25, 1.6);
    const cr = rng(29);
    for (let i = 0; i < 5; i++) {
      const cy = Math.round(6 + cr() * 26), cx0 = Math.round(cr() * w), cl = Math.round(30 + cr() * 60);
      const ccol = tod === 'dusk' ? '#a04a58' : tod === 'dawn' ? '#b08088' : night ? '#1a2034' : '#d8e0e4';
      c.globalAlpha = day ? 0.35 : 0.55; R(c, cx0, cy, cl, 1, ccol); R(c, cx0 + 6, cy - 1, cl - 14, 1, ccol); c.globalAlpha = 1;
    }
    /* ---- 山：上面是灰白的石灰岩，下面是树林和草坡 ---- */
    const hz = sk[sk.length - 1];
    const rock = mix(day ? '#b9b5a8' : tod === 'dusk' ? '#a88a84' : tod === 'dawn' ? '#b09a94' : '#3a3e50', hz, 0.2), rockD = shade(rock, 0.72), rockL = mix(rock, '#ffffff', 0.18);
    const wood = day ? '#3b5a36' : tod === 'dusk' ? '#33283a' : tod === 'dawn' ? '#3c3e42' : '#0c1016';
    const woodF = mix(wood, hz, 0.3), woodL = mix(wood, day ? '#9aa85a' : tod === 'night' ? '#283040' : '#a07860', 0.34), woodD = shade(wood, 0.68);
    const grass = mix(day ? '#a2a868' : tod === 'night' ? '#20263a' : '#8a6a58', wood, 0.25);
    for (let x = 0; x < w; x++) {
      const top = Math.round(forosRidge(G, w, x)), d = x - G.pkx;
      const crag = Math.max(0, 1 - Math.abs(d) / (d < 0 ? 20 : 27)), rk = Math.round(4 + crag * 24 + Math.max(0, 6 - Math.abs(x - (G.pkx + 44))) + Math.max(0, 5 - Math.abs(x - (G.pkx + 58))) + noise1(x * 0.4, 8) * 4);
      for (let y = top; y < G.yb + 6; y++) {
        const dy = y - top, f = (y - top) / (G.yb - top);
        let col;
        if (dy < rk) { const n = noise2(x * 0.5, y * 0.35, 11); col = n > 0.62 ? rockL : n < 0.36 || (dy > rk - 3 && bayer(x, y) > 0.5) ? rockD : rock; }
        else {
          const n = noise2(x * 0.11, y * 0.2, 7), m = noise2(x * 0.05, y * 0.07, 21), b = bayer(x, y);
          const base = f < 0.45 ? woodF : wood;
          if (m > 0.6 && f > 0.25 && f < 0.75 && (m - 0.6) * 5 > b) col = grass;         // 林间的草坡
          else if (n > 0.62 && (n - 0.62) * 4 > b) col = woodL;
          else if (n < 0.36 && (0.36 - n) * 4 > b) col = woodD;
          else col = base;
        }
        P(c, x, y, col);
      }
    }
    blend(c, 1, 'screen', () => { c.fillStyle = hz; for (let i = 0; i < 26; i++) { c.globalAlpha = (day ? 0.22 : 0.14) * (1 - i / 26); c.fillRect(0, 44 + i, w, 1); } });
    /* ---- 别墅 ---- */
    const wt = day ? '#ece8dc' : tod === 'dusk' ? '#d8b4a0' : tod === 'dawn' ? '#d0b4ac' : '#5a5e70';
    const tile = day ? '#e0803a' : tod === 'dusk' ? '#c0603a' : tod === 'dawn' ? '#b8684c' : '#4a3034';
    const PAL = { wt, wtS: shade(wt, 0.72), wtL: mix(wt, '#ffffff', 0.4), dk: day ? '#2a3440' : night ? '#10121c' : '#2a2030', tile, tileL: mix(tile, '#ffe0b0', 0.3), tileD: shade(tile, 0.74), lit: night ? '#e8b460' : tod === 'dusk' ? '#f0c070' : null };
    const cyC = day ? '#1c2c1c' : night ? '#05070a' : '#161018', cyL = mix(cyC, tod === 'dusk' ? '#e08050' : night ? '#202838' : '#6a8050', 0.35), side = tod === 'dusk' ? -1 : 1;
    const wall = day ? '#c8c4b4' : tod === 'dusk' ? '#a08a84' : tod === 'dawn' ? '#a8989a' : '#343848', wallD = shade(wall, 0.72);
    // 远处树丛里另一个橙色的小屋顶（宽画面）
    if (w > 200) { poly(c, [[G.gx - 86, G.yb - 6], [G.gx - 78, G.yb - 13], [G.gx - 70, G.yb - 6]], tile); R(c, G.gx - 84, G.yb - 6, 13, 4, PAL.wtS); }
    [[-8, -4, 15, 4], [-16, 0, 20, 5], [G.hx - G.gx + 66, -2, 18, 4]].forEach(q => cypress(c, G.gx + q[0], G.yb + q[1], q[2], q[3], cyC, cyL, side));
    zaryaWing(c, G.gx, G.yb, PAL);
    zaryaHouse(c, G.hx, G.yb, PAL);
    if (night) glow(c, G.hx + 26, G.yb - 12, 34, 12, '#f0b060', 0.1, 3);
    // 楼前的挡土墙、柏树和灌木
    R(c, 0, G.yb, w, 3, wall); R(c, 0, G.yb, w, 1, mix(wall, '#ffffff', 0.25)); R(c, 0, G.yb + 3, w, 1, wallD);
    const br = rng(41);
    for (let x = 2; x < w; x += 3 + Math.floor(br() * 5)) { const hh = 3 + Math.floor(br() * 5); fillEllipse(c, x, G.yb + 7 + Math.floor(br() * 6), 2 + Math.floor(br() * 3), hh > 5 ? 3 : 2, br() < 0.5 ? wood : woodD); }
    [[4, 2, 17, 4], [12, 3, 13, 3], [22, 2, 20, 5], [34, 3, 14, 4], [47, 2, 18, 4], [58, 3, 12, 3], [-7, 3, 15, 4], [-20, 2, 19, 5], [-37, 3, 13, 4]].forEach(q => cypress(c, G.hx + q[0], G.yb + q[1] + 1, q[2], q[3], cyC, cyL, side));
    if (w > 200) [[-70, 16, 4], [-96, 20, 5], [-120, 14, 4], [-150, 18, 5], [-178, 15, 4], [-205, 19, 5]].forEach(q => cypress(c, G.hx + q[0], G.yb + 3, q[1], q[2], cyC, cyL, side));
    // 滩后面那道长长的灰色挡土墙、公路
    R(c, 0, G.yBeach - 6, w, 2, mix(wall, wood, 0.35)); R(c, 0, G.yBeach - 4, w, 4, wallD); R(c, 0, G.yBeach - 4, w, 1, wall);
    for (let x = 6; x < w; x += 11) R(c, x, G.yBeach - 3, 1, 3, shade(wallD, 0.8));
    /* ---- 海滩 ---- */
    const sand = day ? '#ddd6c2' : tod === 'dusk' ? '#b89a94' : tod === 'dawn' ? '#c0aaa4' : '#3a3e4e';
    R(c, 0, G.yBeach, w, G.ySea - G.yBeach, sand);
    for (let i = 0; i < w * 2; i++) P(c, hash2(i, 5) * w, G.yBeach + hash2(i, 9) * (G.ySea - G.yBeach), shade(sand, hash2(i, 2) < 0.5 ? 0.9 : 1.06));
    // 白色的遮阳棚、滩头的小屋
    const cx0 = G.hx + 6;
    R(c, cx0, G.yBeach - 3, 34, 1, PAL.wtL); R(c, cx0, G.yBeach - 2, 34, 1, PAL.wtS); for (let x = cx0 + 1; x < cx0 + 34; x += 5) R(c, x, G.yBeach - 1, 1, 4, PAL.wt);
    R(c, w - 18, G.yBeach - 8, 18, 9, PAL.wt); poly(c, [[w - 21, G.yBeach - 8], [w - 12, G.yBeach - 13], [w + 2, G.yBeach - 8]], day ? '#7a5a40' : shade(tile, 0.6)); R(c, w - 14, G.yBeach - 5, 3, 3, PAL.dk); R(c, w - 8, G.yBeach - 5, 3, 3, PAL.dk);
    if (w > 200) { R(c, G.hx - 92, G.yBeach - 1, 5, 3, day ? '#b03a2a' : shade('#b03a2a', 0.5)); R(c, G.hx - 91, G.yBeach - 3, 3, 2, day ? '#b03a2a' : shade('#b03a2a', 0.5)); P(c, G.hx - 92, G.yBeach + 2, '#1a1a1a'); P(c, G.hx - 88, G.yBeach + 2, '#1a1a1a'); } // 滩上的红色拖拉机
    /* ---- 海 ---- */
    grad(c, 0, G.ySea, w, h - G.ySea, sea);
    R(c, 0, G.ySea, w, 1, mix(sand, '#ffffff', 0.4));
    for (let y = G.ySea + 1; y < h; y++) {
      const p = (y - G.ySea) / (h - G.ySea), n = Math.round(w * 0.05 * (0.5 + p));
      for (let i = 0; i < n; i++) { const x = Math.floor(hash2(y, i) * w), len = 2 + Math.floor(hash2(i, y) * (3 + p * 9)); A(c, 0.12, x, y, len, 1, hash2(y + 1, i) < 0.5 ? '#ffffff' : '#000000'); }
    }
    // 别墅在水里的一点倒影
    A(c, 0.1, G.hx + 6, G.ySea + 2, 50, 3, tile); A(c, 0.08, G.hx + 4, G.ySea + 5, 54, 2, wt);
    /* ---- 封锁别墅的边防舰艇 ---- */
    const shipC = day ? '#5c6672' : tod === 'dusk' ? '#2a1a2e' : tod === 'dawn' ? '#4a3e52' : '#090b14', shipL = day ? '#8a949e' : mix(shipC, hz, 0.3), ml = night ? '#e8e0c0' : null;
    const ships = w > 200 ? [[0.1, 14, 30], [0.44, 27, 44], [0.74, 9, 24]] : [[0.06, 12, 30], [0.5, 27, 40]];
    ships.forEach(s => { const sx = Math.round(w * s[0]), sy = G.ySea + s[1]; warship(c, sx, sy, s[2], shipC, shipL, ml); A(c, 0.25, sx + 2, sy, s[2] - 4, 2, '#000000'); });
    vignette(c, w, h, 0.5, 20);
  },
  anim(c, w, h, t, o) {
    const tod = o.tod || 'day', G = forosGeo(w, h);
    const gc = tod === 'dusk' ? '#ffd090' : tod === 'dawn' ? '#ffe0c8' : tod === 'night' ? '#c8d0e8' : '#f4f8fc';
    const N = Math.round(w * 0.3);
    c.fillStyle = gc;
    for (let i = 0; i < N; i++) {
      const p = hash(i * 3 + 1), y = Math.round(G.ySea + 2 + p * (h - G.ySea - 3));
      const x = hash(i * 5 + 3) * w + Math.sin(t * 0.5 + i) * 1.5;
      if (hash2(i, Math.floor(t * 3 + hash(i) * 10)) < 0.62) continue;
      c.globalAlpha = 0.55; c.fillRect(Math.round(x), y, 1 + Math.floor(p * 3), 1);
    }
    // 岸边的一线浪花
    c.fillStyle = '#eef2f2';
    for (let x = 0; x < w; x += 2) {
      const q = hash2(x, Math.floor(t * 2 + x * 0.3));
      if (q < 0.4) continue;
      c.globalAlpha = 0.45 + q * 0.4; c.fillRect(x, G.ySea + (q > 0.8 ? 1 : 0), 2, 1);
    }
    c.globalAlpha = 1;
  },
});

/* ======================================================================
   8. HALL —— 白宫里的会议厅：1991 年 8 月 21 日俄罗斯联邦最高苏维埃非常会议
   照塔斯社当天的照片和 ABC 的录像画（近一些的取景，让旗和人都有足够的像素）：
   整面后墙是打褶的灰白幕布，幕布上挂着一面很大的俄罗斯苏维埃联邦社会主义共和国国旗——红旗，
   靠旗杆一侧一道蓝条（旗长的八分之一），红底左上角是金色的镰刀锤子，上面一颗金边红五角星；
   浅色木地板的主席台上铺着红地毯，深色木讲台正面一块圆形的国徽浮雕，讲台右后方是主席团的长桌；
   台口左边一台电视摄像机；台下是一排排米色高背椅。三色旗是 8 月 22 日以后才换上去的。
   ====================================================================== */
/* 镰刀锤子、五角星：用几何形状算出任意大小的点阵（每个像素 5×5 采样，过半才算），不靠手描。
   镰刀——柄在左下，刀从柄出来沿下方向右、绕过右侧、翻到上方，刀尖收在左上；刀身右下最宽。
   锤子——锤头在左上（垂直于锤柄的长方块），锤柄斜着伸向右下，压在镰刀上。 */
const _emb = {};
function embRaster(N, test) {
  const rows = [];
  for (let j = 0; j < N; j++) {
    let row = '';
    for (let i = 0; i < N; i++) { let n = 0; for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) if (test((i + (a + 0.5) / 5) / N, (j + (b + 0.5) / 5) / N)) n++; row += n >= 13 ? '#' : '.'; }
    rows.push(row);
  }
  return rows;
}
function hammerSickle(N) {
  const key = 'hs' + N; if (_emb[key]) return _emb[key];
  const C = [0.585, 0.465], RR = 0.405, A0 = 128, A1 = -128, W0 = 0.085, WM = 0.165, SM = 0.3;
  const sg = (x, y, ax, ay, bx, by) => { const ux = bx - ax, uy = by - ay, t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1); return Math.hypot(x - ax - ux * t, y - ay - uy * t); };
  return (_emb[key] = embRaster(N, (x, y) => {
    const dx = x - C[0], dy = y - C[1], rho = Math.hypot(dx, dy);
    let th = Math.atan2(dy, dx) * 180 / Math.PI; if (th > A0) th -= 360;
    const s = (A0 - th) / (A0 - A1);
    if (s >= 0 && s <= 1) { const wv = s < SM ? W0 + (WM - W0) * (s / SM) : WM * Math.pow(1 - (s - SM) / (1 - SM), 0.85); if (rho <= RR && rho >= RR - wv) return true; }
    if (sg(x, y, 0.355, 0.79, 0.14, 0.97) <= 0.06) return true;                       // 镰刀柄
    if (sg(x, y, 0.905, 0.945, 0.37, 0.41) <= 0.044) return true;                     // 锤柄
    const rx = x - 0.31, ry = y - 0.35, a = (rx * -0.7071 + ry * -0.7071), b = (rx * 0.7071 + ry * -0.7071);
    return Math.abs(a) <= 0.07 && b >= -0.19 && b <= 0.17;                            // 锤头
  }));
}
const STAR_HAND = { // 小尺寸的星用手调的点阵（算出来的轮廓在 9、11 像素时断断续续）
  9: ['....#....', '...#r#...', '...#r#...', '####r####', '.#rrrrr#.', '..#rrr#..', '..#r#r#..', '.#r#.#r#.', '.##...##.'],
  11: ['.....#.....', '....#r#....', '....#r#....', '...#rrr#...', '####rrr####', '.#rrrrrrr#.', '..#rrrrr#..', '..#rrrrr#..', '.#rr###rr#.', '.#r#...#r#.', '.##.....##.'],
};
function starOutline(N) {
  if (STAR_HAND[N]) return STAR_HAND[N];
  const key = 'st' + N; if (_emb[key]) return _emb[key];
  const pts = (R0) => { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? R0 * 0.4 : R0; p.push([0.5 + Math.cos(a) * q, 0.53 + Math.sin(a) * q]); } return p; };
  const inP = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const bd = N >= 11 ? 0.17 : 0.2, out = pts(0.52), inn = pts(0.52 - bd);
  const A0 = embRaster(N, (x, y) => inP(x, y, out)), B0 = embRaster(N, (x, y) => inP(x, y, inn));
  return (_emb[key] = A0.map((row, j) => row.split('').map((ch, i) => (ch === '#' ? (B0[j][i] === '#' ? 'r' : '#') : '.')).join('')));
}
function hallLay(w) {
  const wide = w >= 240;
  return wide ? { wide, cy1: 116, sy1: 138, flag: { x: 30, y: 9, w: 118, h: 64 }, emb: 17, star: 9, trib: 150, table: [206, 316], cam: 22 }
    : { wide, cy1: 116, sy1: 138, flag: { x: 5, y: 9, w: 116, h: 63 }, emb: 17, star: 9, trib: 54, table: [98, 176], cam: -30 };
}
const HALL_ROWS = [{ y: 152, r: 3.6, sp: 15 }, { y: 169, r: 4.8, sp: 19 }];
const HALL_HAIR = ['#1a1612', '#221c18', '#2e2620', '#4a4038', '#6a6058', '#8c867a', '#a8a298'];
const HALL_SUIT = ['#1c1e26', '#24262e', '#2a2622', '#2e3038', '#20242c', '#383028', '#262a26'];
const _hallPeople = {};
function hallPeople(w) {
  if (_hallPeople[w]) return _hallPeople[w];
  const r = rng(1991), out = [], cx = w / 2;
  HALL_ROWS.forEach((row, ri) => {
    const aisle = 6 + ri * 2;
    for (const side of [-1, 1]) for (let k = 0; ; k++) {
      const x = Math.round(cx + side * (aisle + row.sp * 0.55 + k * row.sp));
      if (x < -row.r * 2 || x > w + row.r * 2) break;
      const v = r(), q = r();
      out.push({ x, y: row.y, r: row.r, sp: row.sp, ri, hair: HALL_HAIR[Math.floor(r() * HALL_HAIR.length)], suit: HALL_SUIT[Math.floor(r() * HALL_SUIT.length)],
        bald: v < 0.22, woman: v > 0.9, empty: q < 0.07, lean: q > 0.82 ? (r() < 0.5 ? -1 : 1) : 0, id: out.length });
    }
  });
  return (_hallPeople[w] = out);
}
/* 一个座位：米色高背椅，坐着的人只露出后脑勺和一点肩膀 */
function hallSeat(c, p) {
  const r = p.r, x = p.x, y = p.y, bw = Math.max(3, Math.round(p.sp * 0.43)), top = Math.round(y + r * 0.9);
  if (!p.empty) {
    const hx = x + p.lean, suit = p.woman ? mix(p.suit, '#6a4a52', 0.5) : p.suit;
    R(c, hx - Math.round(r * 1.7), Math.round(y + r * 0.5), Math.round(r * 3.4) + 1, Math.round(r * 1.2), suit);
    R(c, hx - Math.max(1, Math.round(r * 0.45)), Math.round(y + r * 0.2), Math.max(2, Math.round(r * 0.9) + 1), Math.max(1, Math.round(r * 0.6)), '#8a6850');
    R(c, hx - Math.max(1, Math.round(r * 0.45)) - 1, Math.round(y + r * 0.6), Math.max(2, Math.round(r * 0.9) + 3), 1, '#cfccc0');     // 衬衫领
    const hr = p.woman ? r * 1.15 : r, hv = p.woman ? r * 1.2 : r * 1.1;
    fillEllipse(c, hx, Math.round(y - r * 0.4), hr, hv, p.hair);
    if (p.bald) { fillEllipse(c, hx, Math.round(y - r * 0.7), Math.max(1, r * 0.7), Math.max(1, r * 0.65), '#a8826a'); P(c, hx - 1, Math.round(y - r * 1.05), '#c8a488'); }
    else for (let i = -Math.floor(hr) + 1; i <= Math.floor(hr) - 1; i += 2) P(c, hx + i, Math.round(y - r * 0.4 - hv * Math.sqrt(Math.max(0, 1 - (i * i) / (hr * hr)))) + 1, shade(p.hair, 1.6));
    P(c, Math.round(hx - hr) - 1, Math.round(y - r * 0.2), '#8a6850'); P(c, Math.round(hx + hr) + 1, Math.round(y - r * 0.2), '#8a6850');
  }
  const bh = Math.round(r * 3);
  R(c, x - bw, top + 1, bw * 2 + 1, bh, '#b29a72'); R(c, x - bw + 1, top, bw * 2 - 1, 1, '#d2bc92');
  R(c, x - bw, top + 1, 1, bh, '#c4ad84'); R(c, x + bw, top + 1, 1, bh, '#8a7450'); R(c, x - bw + 2, top + 3, bw * 2 - 3, 1, '#a38a62');
  R(c, x - bw + 1, top + Math.round(bh * 0.55), bw * 2 - 1, 1, '#9c845e');
}
/* 主席团里坐着的人（正面）：top 为头顶 */
function hallOfficial(c, x, top, hair, tie, bald, suit) {
  suit = suit || '#22242c';
  const sl = shade(suit, 1.5);
  poly(c, [[x - 4, top + 10], [x + 5, top + 10], [x + 10, top + 13], [x + 11, top + 22], [x - 10, top + 22], [x - 9, top + 13]], suit);
  line(c, x - 4, top + 10, x - 9, top + 13, sl); line(c, x + 5, top + 10, x + 10, top + 13, sl);
  poly(c, [[x - 2, top + 10], [x + 3, top + 10], [x, top + 16]], '#dcdad0'); R(c, x, top + 11, 1, 6, tie);
  R(c, x - 1, top + 9, 3, 1, '#9a7258');
  R(c, x - 3, top + 1, 7, 8, '#c49878'); R(c, x + 3, top + 2, 1, 7, '#9a7258'); R(c, x - 2, top + 8, 5, 1, '#9a7258'); R(c, x - 2, top + 2, 2, 1, '#dcae8c');
  P(c, x - 4, top + 4, '#9a7258'); P(c, x + 4, top + 4, '#9a7258');
  if (bald) { R(c, x - 4, top + 2, 1, 2, hair); R(c, x + 4, top + 2, 1, 2, hair); P(c, x - 3, top + 1, hair); P(c, x + 3, top + 1, hair); }
  else { R(c, x - 2, top - 1, 5, 1, hair); R(c, x - 3, top, 7, 2, hair); P(c, x - 4, top + 1, hair); P(c, x + 4, top + 1, hair); R(c, x - 4, top + 2, 1, 2, hair); R(c, x + 4, top + 2, 1, 2, hair); }
  P(c, x - 2, top + 4, '#2a1c16'); P(c, x + 2, top + 4, '#2a1c16'); P(c, x, top + 5, '#9a7258'); R(c, x - 1, top + 7, 3, 1, '#7a4c3c');
}
Art.scene('hall', {
  base(c, w, h) {
    const L = hallLay(w), { cy1, sy1 } = L;
    /* 后墙：打褶的灰白幕布（四个色阶，褶子之间用抖动过渡） */
    for (let x = 0; x < w; x++) {
      const f = 0.5 + 0.5 * Math.sin(x * 0.82 + Math.sin(x * 0.11) * 1.7);
      for (let y = 0; y < cy1; y++) {
        const v = f + (bayer(x, y) - 0.5) * 0.22;
        P(c, x, y, v > 0.74 ? '#cdc9be' : v > 0.46 ? '#b9b5aa' : v > 0.22 ? '#a39f94' : '#8b877d');
      }
    }
    for (let i = 0; i < 9; i++) A(c, 0.05 * (9 - i), 0, i, w, 1, '#000');                    // 上面背光
    /* 幕布上的国旗 */
    const F = L.flag, bs = Math.round(F.w / 8);
    const topY = u => F.y + Math.sin(u * 5.6 + 0.5) * 1.8 + Math.sin(u * 2.1) * 1.4;
    const botY = u => F.y + F.h + Math.sin(u * 4.7 + 2.1) * 2.4 - u * u * 9;
    for (let i = 0; i < F.w; i++) {
      const u = i / (F.w - 1), y0 = Math.round(topY(u)), y1 = Math.round(botY(u));
      const fold = 0.5 + 0.5 * Math.sin(u * 10.5 + 1.0) * (0.55 + 0.45 * u);                    // 褶子的明暗
      for (let y = y0; y < y1; y++) {
        const v = fold + (bayer(F.x + i, y) - 0.5) * 0.3 - (y - y0) / (y1 - y0) * 0.12;
        const blue = i < bs;
        P(c, F.x + i, y, blue ? (v > 0.72 ? '#3b74dc' : v > 0.4 ? '#2a5cc0' : v > 0.18 ? '#214aa2' : '#1a3a84')
          : (v > 0.72 ? '#e03c2e' : v > 0.4 ? '#c9291f' : v > 0.18 ? '#a82018' : '#8b1812'));
      }
      if (i === 0) for (let y = y0; y < y1; y++) P(c, F.x - 1, y, '#77736a');                   // 靠杆一侧的边
    }
    // 镰刀锤子在红底的左上角、紧挨着蓝条；上面一颗金边的红五角星
    const HS = hammerSickle(L.emb), ST = starOutline(L.star), gold = '#f6cc3c', goldD = '#c8982a';
    const ex = F.x + bs + Math.round(F.w * 0.045), eu = (ex - F.x + L.emb / 2) / F.w, ey = Math.round(topY(eu)) + L.star + 6;
    const emb = (rows, x0, y0, inner) => rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '#') P(c, x0 + i, y0 + j, (rows[j + 1] || '')[i] === '#' || (row[i + 1] || '') === '#' ? gold : goldD); else if (ch === 'r' && inner) P(c, x0 + i, y0 + j, inner); } });
    emb(HS, ex, ey);
    emb(ST, ex + ((L.emb - L.star) >> 1), ey - L.star - 1, '#d2301f');
    /* 主席台：浅色木地板、红地毯 */
    grad(c, 0, cy1, w, sy1 - cy1, ['#b08a56', '#c09a64', '#c9a36d']);
    for (let x = 5; x < w; x += 13) R(c, x, cy1, 1, sy1 - cy1, '#a88250');
    R(c, 0, cy1, w, 1, '#5e4a32'); A(c, 0.25, 0, cy1 + 1, w, 2, '#000');
    const rc = '#b83024', rcD = '#8a2018', rcL = '#d44636';
    R(c, 0, cy1 + 5, w, 4, rc); R(c, 0, cy1 + 5, w, 1, rcL); R(c, 0, cy1 + 9, w, 1, rcD);
    R(c, 0, sy1 - 9, w, 6, rc); R(c, 0, sy1 - 9, w, 1, rcL); R(c, 0, sy1 - 3, w, 1, rcD);
    /* 主席团的长桌和坐着的人 */
    const [ta, tb] = L.table, ty0 = cy1 - 6, n = L.wide ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const x = Math.round(ta + 14 + i * 27);
      if (x > w + 10) break;
      hallOfficial(c, x, ty0 - 21 - (i === 1 ? 1 : 0), ['#2a221c', '#1a1612', '#8c867a', '#3a302a'][i % 4], ['#3a2a2e', '#5a2424', '#2a2a3a', '#26282e'][i % 4], i === 2, i % 3 === 2 ? '#3a3e48' : '#22242c');
    }
    wood(c, ta, ty0, tb - ta, 20, '#6a2c20', 12); R(c, ta - 1, ty0, tb - ta + 2, 2, '#904832'); R(c, ta, ty0 + 2, tb - ta, 1, '#3a160e');
    for (let x = ta + 16; x < tb - 4; x += 27) { R(c, x - 13, ty0 + 5, 25, 1, '#7c3826'); R(c, x - 13, ty0 + 5, 1, 12, '#7c3826'); R(c, x + 12, ty0 + 5, 1, 12, '#421a10'); R(c, x - 13, ty0 + 17, 26, 1, '#421a10'); }
    R(c, ta, ty0 + 19, tb - ta, 1, '#2e120c'); A(c, 0.3, ta + 3, ty0 + 20, tb - ta, 2, '#000');
    for (let i = 0; i < n; i++) {
      const x = Math.round(ta + 14 + i * 27); if (x > w + 10) break;
      R(c, x - 8, ty0 - 1, 9, 1, '#efeee6'); R(c, x - 7, ty0 - 2, 7, 1, '#dedcd2');                                            // 文件
      R(c, x + 4, ty0 - 2, 5, 1, '#1e1e22'); line(c, x + 6, ty0 - 2, x + 4, ty0 - 9, '#26262a'); R(c, x + 3, ty0 - 11, 2, 3, '#d4d4d8'); P(c, x + 3, ty0 - 11, '#ffffff');  // 话筒
    }
    /* 讲台：深色木，正面一块圆形的国徽浮雕；后面是发言的人（右手在 anim 里画） */
    const tx = L.trib, py = cy1 - 13, pb = sy1 - 10;
    // 发言人：白发，深灰西装
    const SK = '#c8a088', SKD = '#9a7258', SKL = '#e0b89c', SU = '#474952', SUL = '#62656f';
    poly(c, [[tx - 6, py - 12], [tx + 7, py - 12], [tx + 14, py - 8], [tx + 15, py + 1], [tx - 14, py + 1], [tx - 13, py - 8]], SU);
    line(c, tx - 6, py - 12, tx - 13, py - 8, SUL); line(c, tx + 7, py - 12, tx + 14, py - 8, SUL);
    poly(c, [[tx - 3, py - 12], [tx + 4, py - 12], [tx, py - 4]], '#e4e2d8'); poly(c, [[tx - 1, py - 11], [tx + 2, py - 11], [tx + 1, py - 3], [tx, py - 2], [tx - 1, py - 3]], '#33283a');
    line(c, tx - 3, py - 12, tx - 1, py - 2, shade(SU, 0.75)); line(c, tx + 4, py - 12, tx + 2, py - 2, shade(SU, 0.75));
    R(c, tx - 2, py - 14, 5, 2, SKD);
    R(c, tx - 4, py - 25, 9, 1, SKL); R(c, tx - 5, py - 24, 11, 9, SK); R(c, tx - 4, py - 15, 9, 1, SK); R(c, tx - 3, py - 14, 7, 1, SKD);
    R(c, tx + 5, py - 23, 1, 8, SKD); R(c, tx - 4, py - 23, 3, 1, SKL);
    const HW = '#e8e5dc', HWD = '#bdb9ae';
    R(c, tx - 4, py - 27, 9, 2, HW); R(c, tx - 6, py - 26, 2, 4, HW); R(c, tx + 5, py - 26, 2, 4, HW); R(c, tx - 5, py - 25, 11, 1, HW); R(c, tx + 1, py - 25, 5, 2, HWD); P(c, tx - 6, py - 22, HWD); P(c, tx + 6, py - 22, HWD);
    P(c, tx - 6, py - 20, SK); P(c, tx + 6, py - 20, SKD);
    R(c, tx - 3, py - 21, 2, 1, '#2a1c16'); R(c, tx + 2, py - 21, 2, 1, '#2a1c16'); R(c, tx - 4, py - 22, 3, 1, '#a89684'); R(c, tx + 2, py - 22, 3, 1, '#a89684');
    R(c, tx, py - 20, 1, 3, SKD); R(c, tx - 2, py - 17, 5, 1, '#7a4c3c'); P(c, tx - 3, py - 18, SKD); P(c, tx + 3, py - 18, SKD);
    R(c, tx - 16, py - 2, 4, 3, SK); R(c, tx - 16, py - 2, 4, 1, SKL);                                                         // 左手扶着讲台
    // 讲台
    wood(c, tx - 19, py, 39, pb - py, '#5a2e1c', 31); R(c, tx - 20, py, 41, 3, '#80492c'); R(c, tx - 20, py, 41, 1, '#a0633e'); R(c, tx - 19, py + 3, 39, 1, '#2e140a');
    R(c, tx - 19, py + 4, 3, pb - py - 4, '#4a2416'); R(c, tx + 17, py + 4, 3, pb - py - 4, '#381a0e'); R(c, tx - 20, pb, 41, 2, '#381a0e');
    const ey2 = py + Math.round((pb - py) * 0.56) + 1;
    fillEllipse(c, tx, ey2, 9, 9, '#4a2416'); fillEllipse(c, tx, ey2, 8, 8, '#70391f'); ellipse(c, tx, ey2, 8, 8, '#93582f', 1, Math.PI * 0.9, Math.PI * 1.9); ellipse(c, tx, ey2, 6, 6, '#4f2614');
    const hs7 = hammerSickle(7); hs7.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') P(c, tx - 3 + i, ey2 - 3 + j, '#a2683c'); });
    P(c, tx, ey2 - 7, '#a2683c'); for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) P(c, tx + sd * (4 + (k >> 1)), ey2 + 5 - k * 2, '#8a5230');   // 两边的麦穗
    // 讲台上的话筒、稿纸
    for (const mx of [-9, -4, 3, 8]) { R(c, tx + mx - 1, py - 1, 3, 1, '#1e1e22'); line(c, tx + mx, py - 1, tx + mx + (mx < 0 ? 3 : -3), py - 9, '#26262a'); R(c, tx + mx + (mx < 0 ? 2 : -3), py - 12, 2, 4, '#d4d4d8'); P(c, tx + mx + (mx < 0 ? 2 : -3), py - 12, '#ffffff'); }
    R(c, tx - 13, py - 1, 8, 1, '#f0efe6');
    /* 电视摄像机（台口左边；窄画面里出画） */
    const kx = L.cam;
    if (kx > 0) {
      const ky = sy1 - 46;
      line(c, kx, ky + 12, kx - 8, sy1 - 2, '#2a2a2e', 2); line(c, kx, ky + 12, kx + 8, sy1 - 2, '#2a2a2e', 2); R(c, kx - 1, ky + 11, 3, 30, '#3a3a40');
      R(c, kx - 12, ky, 24, 12, '#5a5c62'); R(c, kx - 12, ky, 24, 1, '#8a8c92'); R(c, kx - 12, ky + 11, 24, 1, '#2a2a2e'); R(c, kx + 12, ky + 2, 9, 8, '#2a2a30'); R(c, kx + 21, ky + 1, 3, 10, '#44444c');
      R(c, kx - 16, ky + 2, 4, 7, '#2e2e34'); R(c, kx - 8, ky + 3, 12, 1, '#44464c');
    }
    /* 台口 */
    R(c, 0, sy1, w, 5, '#7a5a36'); R(c, 0, sy1, w, 1, '#aa8656'); R(c, 0, sy1 + 4, w, 1, '#3a2a18');
    R(c, 0, sy1 + 5, w, h - sy1 - 5, '#3c2a20'); grad(c, 0, sy1 + 5, w, h - sy1 - 5, ['#46332a', '#33241c', '#231813']);
    /* 主席台上的灯光 */
    dglow(c, w * 0.5, cy1 - 20, w * 0.62, 60, '#fff0c8', 0.1, 1.4);
    /* 台下：米色高背椅 */
    hallPeople(w).forEach(p => hallSeat(c, p));
    vignette(c, w, h, 0.85, 24);
  },
  anim(c, w, h, t) {
    const L = hallLay(w), tx = L.trib, py = L.cy1 - 13;
    /* 发言人的右手：隔一阵抬起来比划 */
    const g = (t * 0.4) % 1, up = g < 0.3, sway = up ? Math.round(Math.sin(t * 6)) : 0;
    if (up) { line(c, tx + 13, py - 7, tx + 18 + sway, py - 16, '#474952', 3); R(c, tx + 17 + sway, py - 20, 3, 4, '#c8a088'); P(c, tx + 17 + sway, py - 20, '#e0b89c'); }
    else { R(c, tx + 13, py - 2, 4, 3, '#c8a088'); R(c, tx + 13, py - 2, 4, 1, '#e0b89c'); }
    /* 台下偶尔举起来的手 */
    const P0 = hallPeople(w), slot = Math.floor(t / 1.7), ph = t / 1.7 - slot, many = (t * 0.06) % 1 > 0.72;
    P0.forEach(p => {
      if (p.empty) return;
      if (hash(p.id * 13 + slot * 7) > (many ? 0.4 : 0.05)) return;
      const lift = Math.sin(Math.min(1, ph * 3) * Math.PI / 2), r = p.r;
      const ax = Math.round(p.x + r * 1.5), top = Math.round(p.y - r * 0.6 - lift * r * 2), aw = Math.max(2, Math.round(r * 0.45));
      R(c, ax, top, aw, Math.round(p.y + r * 0.9) - top, shade(p.suit, 1.3));
      R(c, ax, top - aw, aw, aw, '#c49878');
      if (many) R(c, ax - 1, top - aw - 4, aw + 2, 4, '#e8e6dc');
    });
    /* 摄像机的红灯 */
    if (L.cam > 0) P(c, L.cam - 9, L.sy1 - 44, Math.floor(t * 1.6) % 2 ? '#ff3020' : '#501010');
  },
});

/* ======================================================================
   9. STUDIO —— 白宫里的广播室，夜里
   照尤里·费克利斯托夫那张照片画（1991 年 8 月 21 日夜里至 22 日凌晨，白宫的广播室）：
   深色的矮沙发，身后是打满小孔的白色吸音墙板；右边是罗斯特罗波维奇——秃顶、两鬓白发、眼镜，
   深色上衣、白衬衫、深色领带，浅灰裤子，左手扶着一支枪口朝上的短冲锋枪，右臂搂着身边的人；
   左边是派来保护他的尤里·伊万诺夫：深色毛衣、白球鞋，低着头靠在他身上睡着了，腿上摊着一张报纸。
   ====================================================================== */
function studioLay(w) {
  const wide = w >= 240;
  return { wide, ox: wide ? 150 : 76, wy: 8, fy: 142, sy: 126, split: wide ? 214 : 118, win: wide ? { x: 22, y: 42, w: 56, h: 40 } : null };
}
const SSK = '#c6a084', SSKL = '#dcb89a', SSKD = '#9a7860';
/* 罗斯特罗波维奇：rx 身体中线，sy 坐垫上沿 */
function studioCellist(c, rx, sy) {
  const top = sy - 56, J = '#2a2e38', JL = '#3e4350', JD = '#1c1f27', TR = '#8b8d92', TRL = '#a6a8ac', TRD = '#63656b';
  // 腿（浅灰裤子）、黑皮鞋
  R(c, rx - 12, sy - 4, 25, 9, TR); R(c, rx - 12, sy - 4, 25, 1, TRL); R(c, rx, sy - 3, 1, 8, TRD);
  R(c, rx - 11, sy + 5, 8, 28, TR); R(c, rx + 3, sy + 5, 8, 28, TR); R(c, rx - 11, sy + 5, 1, 28, TRL); R(c, rx + 3, sy + 5, 1, 28, TRL); R(c, rx - 4, sy + 5, 1, 28, TRD); R(c, rx + 10, sy + 5, 1, 28, TRD);
  R(c, rx - 13, sy + 33, 11, 3, '#121214'); R(c, rx + 2, sy + 33, 11, 3, '#121214'); R(c, rx - 13, sy + 33, 11, 1, '#2e2e32'); R(c, rx + 2, sy + 33, 11, 1, '#2e2e32');
  // 上衣、白衬衫、领带、左胸的圆徽章
  poly(c, [[rx - 5, top + 14], [rx + 6, top + 14], [rx + 13, top + 18], [rx + 15, sy - 3], [rx - 14, sy - 3], [rx - 13, top + 18]], J);
  line(c, rx - 5, top + 14, rx - 13, top + 18, JL); line(c, rx + 5, top + 14, rx + 13, top + 18, JL);
  poly(c, [[rx - 4, top + 14], [rx + 5, top + 14], [rx, top + 25]], '#e2e1d8');
  poly(c, [[rx - 1, top + 15], [rx + 2, top + 15], [rx + 1, top + 27], [rx, top + 29], [rx - 1, top + 27]], '#1c1e26'); P(c, rx, top + 16, '#3a3e4a');
  line(c, rx - 4, top + 14, rx - 1, top + 27, JD); line(c, rx + 4, top + 14, rx + 2, top + 27, JD); R(c, rx, top + 30, 1, sy - top - 34, JD);
  fillEllipse(c, rx + 7, top + 24, 2, 2, '#dcdad0'); P(c, rx + 7, top + 24, '#9a2a22');
  // 脖子、头：秃顶，两鬓白发，眼镜，微微笑着
  R(c, rx - 2, top + 12, 5, 3, SSKD);
  R(c, rx - 3, top, 6, 1, SSKL); R(c, rx - 4, top + 1, 8, 1, SSKL); R(c, rx - 5, top + 2, 10, 8, SSK); R(c, rx - 4, top + 10, 8, 1, SSK); R(c, rx - 3, top + 11, 6, 1, SSK);
  R(c, rx - 4, top + 1, 3, 1, '#ecd0b4'); P(c, rx - 3, top + 2, '#ecd0b4');
  R(c, rx + 4, top + 3, 1, 7, SSKD);
  const HR = '#d4d1c8';
  R(c, rx - 6, top + 3, 1, 6, HR); R(c, rx + 5, top + 3, 1, 6, HR); R(c, rx - 5, top + 2, 1, 5, HR); R(c, rx + 4, top + 2, 1, 5, HR); P(c, rx - 4, top + 1, HR); P(c, rx + 3, top + 1, HR);
  P(c, rx - 6, top + 9, SSK); P(c, rx + 5, top + 9, SSKD);
  const FR = '#2c221a';
  R(c, rx - 5, top + 5, 5, 4, FR); R(c, rx + 1, top + 5, 5, 4, FR); P(c, rx, top + 6, FR); P(c, rx - 6, top + 6, FR); P(c, rx + 6, top + 6, FR);
  R(c, rx - 4, top + 6, 3, 2, '#b4bcc0'); R(c, rx + 2, top + 6, 3, 2, '#b4bcc0');               // 镜片（眼睛在 anim 里画）
  R(c, rx, top + 8, 1, 2, SSKD); R(c, rx - 2, top + 10, 4, 1, '#9a6450'); P(c, rx - 3, top + 9, '#a87460'); P(c, rx + 2, top + 9, '#a87460');
  // 左臂（画面右侧）：垂下来，手握着枪的护木
  poly(c, [[rx + 11, top + 18], [rx + 15, top + 19], [rx + 17, top + 34], [rx + 20, top + 37], [rx + 18, top + 41], [rx + 12, top + 36]], J); line(c, rx + 15, top + 19, rx + 17, top + 34, JL);
  // 短冲锋枪：枪口朝上，背带垂着
  const gx = rx + 20, GUN = '#17171a', GUNL = '#36363c';
  R(c, gx, top + 14, 3, 4, GUNL); R(c, gx + 1, top + 18, 2, 7, GUN); P(c, gx + 3, top + 20, GUN);
  R(c, gx, top + 25, 3, 9, '#5c3c22'); R(c, gx, top + 25, 1, 9, '#7c5430');
  R(c, gx, top + 34, 4, 12, GUN); R(c, gx, top + 34, 1, 12, GUNL);
  poly(c, [[gx + 4, top + 38], [gx + 9, top + 40], [gx + 11, top + 48], [gx + 8, top + 49], [gx + 4, top + 44]], '#6e3a1e'); line(c, gx + 9, top + 40, gx + 11, top + 48, '#90522c');
  R(c, gx + 1, top + 46, 3, 5, GUN);
  for (let j = 0; j < 22; j++) P(c, gx - 1 - Math.round(Math.sin(j / 21 * Math.PI) * 4), top + 22 + j, '#3a3226');          // 背带
  R(c, rx + 17, top + 34, 4, 5, SSK); R(c, rx + 17, top + 34, 4, 1, SSKL); P(c, rx + 20, top + 38, SSKD);
  return { top, J, JL };
}
/* 睡着的人：sx 身体中线；头低着、歪向右边那位 */
function studioGuard(c, sx, sy, top) {
  const SW = '#3b3531', SWL = '#524a44', SWD = '#292421', TR = '#2c2e36', TRL = '#40434e', TRD = '#1e2026', HAIR = '#231913';
  // 腿（深色裤子，叉开）、白球鞋
  R(c, sx - 16, sy - 4, 32, 9, TR); R(c, sx - 16, sy - 4, 32, 1, TRL); R(c, sx, sy - 3, 1, 8, TRD);
  poly(c, [[sx - 15, sy + 5], [sx - 4, sy + 5], [sx - 7, sy + 32], [sx - 18, sy + 32]], TR); poly(c, [[sx + 4, sy + 5], [sx + 15, sy + 5], [sx + 16, sy + 32], [sx + 5, sy + 32]], TR);
  line(c, sx - 15, sy + 5, sx - 18, sy + 32, TRL); line(c, sx + 4, sy + 5, sx + 5, sy + 32, TRL); line(c, sx - 5, sy + 5, sx - 8, sy + 32, TRD); line(c, sx + 14, sy + 5, sx + 15, sy + 32, TRD);
  for (const fx of [sx - 20, sx + 4]) { R(c, fx, sy + 32, 12, 4, '#dad7cc'); R(c, fx, sy + 35, 12, 1, '#8a877c'); R(c, fx + 4, sy + 32, 1, 3, '#3a3c44'); R(c, fx + 6, sy + 32, 1, 3, '#3a3c44'); R(c, fx + 8, sy + 32, 1, 3, '#3a3c44'); }
  // 上身：深色毛衣，整个人歪向右边
  poly(c, [[sx - 10, top + 27], [sx + 12, top + 24], [sx + 18, top + 28], [sx + 17, sy - 3], [sx - 17, sy - 3], [sx - 16, top + 31]], SW);
  line(c, sx - 10, top + 27, sx - 16, top + 31, SWL); line(c, sx - 10, top + 27, sx + 12, top + 24, SWL);
  line(c, sx - 16, top + 31, sx - 17, sy - 3, SWL);
  for (let y = sy - 12; y < sy - 4; y += 3) R(c, sx - 9, y, 20, 1, SWD);                             // 毛衣在肚子上堆出的褶
  // 胳膊垂着，手搭在腿上；腿上摊着一张报纸
  poly(c, [[sx - 17, top + 31], [sx - 12, top + 31], [sx - 9, sy - 9], [sx - 15, sy - 8]], SWD); R(c, sx - 15, sy - 9, 5, 4, SSK); R(c, sx - 15, sy - 9, 5, 1, SSKL);
  poly(c, [[sx + 13, top + 30], [sx + 18, top + 31], [sx + 14, sy - 9], [sx + 8, sy - 10]], SWD); R(c, sx + 8, sy - 10, 5, 4, SSKD);
  R(c, sx - 6, sy - 8, 13, 5, '#d8d5c8'); R(c, sx - 6, sy - 4, 13, 1, '#9a978a'); for (let j = 0; j < 2; j++) R(c, sx - 4, sy - 7 + j * 2, 9, 1, '#8a887c');
  return { SW, SWL, HAIR };
}
Art.scene('studio', {
  base(c, w, h) {
    const L = studioLay(w), { wy, fy, sy, ox } = L, rx = ox + 18, sx = ox - 17;
    /* 天花板 */
    R(c, 0, 0, w, wy, '#0b0b0a'); R(c, 0, wy, w, 1, '#2a2824');
    /* 墙：左边一大片打孔的白色吸音板，右边是素面的深色木墙板 */
    R(c, 0, wy + 1, L.split, fy - wy - 1, '#8c8778');
    for (let y = wy + 3; y < fy - 1; y += 3) for (let x = 2 + ((y / 3) & 1); x < L.split - 1; x += 3) P(c, x, y, '#5e5a50');
    for (let x = 0; x < L.split; x += 24) R(c, x, wy + 1, 1, fy - wy - 1, '#746f62');
    for (let y = wy + 1; y < fy; y += 24) R(c, 0, y, L.split, 1, '#746f62');
    wood(c, L.split, wy + 1, w - L.split, fy - wy - 1, '#4c3a28', 5, true); R(c, L.split, wy + 1, 2, fy - wy - 1, '#2a2016'); R(c, L.split + 2, wy + 1, 1, fy - wy - 1, '#6a5238');
    /* “话筒已开”的灯箱 */
    const bx = L.wide ? 244 : L.split + 6, by = 20;
    R(c, bx - 1, by - 1, 30, 11, '#1a1614'); R(c, bx, by, 28, 9, '#7a1c14'); for (let i = 0; i < 5; i++) R(c, bx + 3 + i * 5, by + 3, 3, 3, '#e8b8a0');
    /* 宽画面：左边一扇通向机房的观察窗，右边一张放着话筒的小桌 */
    if (L.win) {
      const W = L.win;
      R(c, W.x - 3, W.y - 3, W.w + 6, W.h + 6, '#3a3026'); R(c, W.x - 3, W.y - 3, W.w + 6, 1, '#5c4c3a'); R(c, W.x, W.y, W.w, W.h, '#141a1c');
      R(c, W.x + 4, W.y + W.h - 12, W.w - 8, 12, '#2a2e30'); R(c, W.x + 4, W.y + W.h - 12, W.w - 8, 1, '#4a5052');
      for (let i = 0; i < 9; i++) R(c, W.x + 7 + i * 5, W.y + W.h - 9, 2, 5, '#5a6062');
      fillEllipse(c, W.x + 38, W.y + 14, 5, 6, '#0c0e10'); R(c, W.x + 30, W.y + 20, 17, 10, '#0c0e10'); R(c, W.x + 32, W.y + 11, 12, 2, '#1e2224');   // 戴耳机的值机员
      A(c, 0.12, W.x, W.y, W.w, 5, '#a8c0c8');
    }
    const tx = L.wide ? 262 : -1;
    /* 地板 */
    R(c, 0, fy, w, h - fy, '#6a6456'); grad(c, 0, fy, w, h - fy, ['#746e5e', '#5e594c', '#48443a']);
    for (let x = -8; x < w; x += 26) R(c, x + ((x >> 1) & 3), fy, 1, h - fy, '#565144');
    R(c, 0, fy, w, 1, '#3a362e'); R(c, 0, fy - 4, w, 4, '#3c3226'); R(c, 0, fy - 4, w, 1, '#5a4c3a');
    /* 深色的矮沙发 */
    const SO = '#241f1d', SOL = '#3a3330', SOD = '#151211', x0 = ox - 47, x1 = ox + 48;
    A(c, 0.4, x0 - 2, fy + 5, x1 - x0 + 6, 5, '#000');
    R(c, x0 + 5, sy - 26, x1 - x0 - 10, 28, SO); R(c, x0 + 6, sy - 27, x1 - x0 - 12, 1, SOL); R(c, x0 + 5, sy - 26, x1 - x0 - 10, 1, SOL);     // 靠背
    R(c, ox, sy - 25, 1, 24, SOD);
    for (const ax of [x0, x1 - 9]) { R(c, ax, sy - 14, 9, 30, SO); R(c, ax + 1, sy - 15, 7, 1, SOL); R(c, ax, sy - 14, 1, 30, SOL); R(c, ax + 8, sy - 13, 1, 28, SOD); }  // 扶手
    R(c, x0 + 9, sy, x1 - x0 - 18, 9, SO); R(c, x0 + 9, sy, x1 - x0 - 18, 1, SOL); R(c, ox, sy + 1, 1, 8, SOD);                                // 坐垫
    R(c, x0, sy + 9, x1 - x0, 8, SOD); R(c, x0, sy + 9, x1 - x0, 1, '#2c2624');
    R(c, x0 + 3, sy + 17, 3, 3, '#0c0a0a'); R(c, x1 - 6, sy + 17, 3, 3, '#0c0a0a');
    /* 两个人 */
    const Rr = studioCellist(c, rx, sy), top = Rr.top;
    const G = studioGuard(c, sx, sy, top);
    // 右臂搂着身边的人：从右肩伸过去，搭在对方肩上
    poly(c, [[rx - 13, top + 18], [rx - 9, top + 17], [sx + 8, top + 21], [sx - 10, top + 26], [sx - 11, top + 30], [sx + 9, top + 26], [rx - 12, top + 24]], Rr.J);
    line(c, rx - 10, top + 17, sx + 8, top + 21, Rr.JL); line(c, sx + 8, top + 21, sx - 10, top + 26, Rr.JL);
    R(c, sx - 14, top + 26, 4, 4, SSK); R(c, sx - 14, top + 26, 4, 1, SSKL); P(c, sx - 14, top + 29, SSKD);
    // 睡着的人的头：低着，靠在对方胸前，看见的多半是头顶
    const hx = sx + 12, hy = top + 23;
    fillEllipse(c, hx, hy, 6, 6, G.HAIR);
    for (let i = -4; i <= 4; i += 2) P(c, hx + i, hy - Math.round(5.4 * Math.sqrt(Math.max(0, 1 - (i * i) / 36))), '#4a3828');
    R(c, hx - 2, hy + 4, 5, 2, SSK); R(c, hx - 1, hy + 6, 3, 1, SSKD); R(c, hx - 6, hy + 1, 1, 3, SSK); P(c, hx - 6, hy + 2, SSKD);                 // 一点额头、鼻梁，一只耳朵
    R(c, hx - 2, hy + 5, 5, 1, '#8a6a56');                                                         // 闭着的眼睛只是一道阴影
    /* 小桌和话筒（宽画面），窄画面里只在右边露出一支话筒架 */
    const mx = L.wide ? tx : w - 12;
    if (L.wide) { R(c, tx - 16, fy - 26, 40, 3, '#5a4630'); R(c, tx - 16, fy - 26, 40, 1, '#7c6444'); R(c, tx - 13, fy - 23, 2, 23, '#3a2c1c'); R(c, tx + 19, fy - 23, 2, 23, '#3a2c1c'); R(c, tx + 4, fy - 32, 14, 6, '#2a2c30'); R(c, tx + 4, fy - 32, 14, 1, '#4a4e54'); }
    const my = L.wide ? fy - 27 : fy - 2;
    R(c, mx - 4, my, 9, 2, '#1e1e22'); R(c, mx, my - (L.wide ? 20 : 52), 1, L.wide ? 20 : 52, '#3a3a40'); line(c, mx, my - (L.wide ? 20 : 52), mx - 8, my - (L.wide ? 26 : 60), '#3a3a40');
    R(c, mx - 12, my - (L.wide ? 29 : 63), 5, 4, '#2a2a30'); R(c, mx - 12, my - (L.wide ? 29 : 63), 5, 1, '#8a8a92');
    /* 一盏吊灯的暖光 */
    dglow(c, ox + 4, sy - 60, Math.min(w * 0.6, 110), 60, '#ffe2b0', 0.12, 1.5);   // 只打亮墙面，别把深色的衣服照灰了
    vignette(c, w, h, 1.05, 26);
  },
  anim(c, w, h, t) {
    const L = studioLay(w), { sy, ox } = L, rx = ox + 18, sx = ox - 17, top = sy - 56;
    /* “话筒已开”灯箱一明一暗 */
    const bx = L.wide ? 244 : L.split + 6, by = 20;
    A(c, 0.18 + 0.14 * Math.sin(t * 2.2), bx, by, 28, 9, '#ff5a3a');
    /* 眼镜后面的眼睛：偶尔眨一下 */
    const ph = t % 4.6, shut = ph > 4.3;
    if (shut) { R(c, rx - 4, top + 7, 3, 1, '#a88c74'); R(c, rx + 2, top + 7, 3, 1, '#a88c74'); }
    else { P(c, rx - 3, top + 7, '#2a1c16'); P(c, rx + 3, top + 7, '#2a1c16'); }
    /* 睡着的人的呼吸：肩背一起一伏 */
    const br = Math.sin(t * 1.25) > 0;
    R(c, sx - 6, top + 33 + (br ? 0 : 1), 14, 1, '#524a44'); R(c, sx - 6, top + 33 + (br ? 1 : 0), 14, 1, '#3b3531');
    /* 机房里调音台的指示灯 */
    if (L.win) { const W = L.win; for (let i = 0; i < 9; i++) P(c, W.x + 7 + i * 5, W.y + W.h - 11, hash(i * 7 + Math.floor(t * 3 + i)) > 0.5 ? '#6ad070' : hash(i + Math.floor(t * 2)) > 0.8 ? '#e06040' : '#24402a'); }
  },
});
})();
