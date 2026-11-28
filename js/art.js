/* 1991 · 八一九 —— 像素美术底座
   提供：场景注册 / 挂载 / 动画循环 + 共享的像素绘图工具 Art.H。
   具体场景由 art_wh.js / art_city.js / art_rooms.js 注册，头像与地图由 art_faces_map.js 注册。 */
(function () {
'use strict';

/* ---------------- 工具 ---------------- */
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function toHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function mix(a, b, t) { const A = hex(a), B = hex(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
function shade(a, k) { const A = hex(a); return toHex(A[0] * k, A[1] * k, A[2] * k); } // k<1 变暗, >1 变亮

/* 整数像素矩形 */
function R(c, x, y, w, h, col) { if (col) c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function P(c, x, y, col) { if (col) c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/* 抖动竖向渐变：stops = 颜色数组（上→下）。注意 putImageData 不受变换影响，适合先画。 */
function grad(c, x0, y0, w, h, stops, steps) {
  x0 = Math.round(x0); y0 = Math.round(y0); w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  steps = steps || Math.max(4, stops.length * 3);
  const cols = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1), seg = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(seg));
    const A = hex(stops[k]), B = hex(stops[Math.min(stops.length - 1, k + 1)]), f = seg - k;
    cols.push([0, 1, 2].map(j => Math.round(A[j] + (B[j] - A[j]) * f)));
  }
  const id = c.createImageData(w, h), d = id.data;
  for (let y = 0; y < h; y++) {
    const v = (h > 1 ? y / (h - 1) : 0) * (steps - 1), b = Math.floor(v), fr = v - b;
    for (let x = 0; x < w; x++) {
      const ci = Math.min(steps - 1, fr > bayer(x + x0, y + y0) ? b + 1 : b), cc = cols[ci], o = (y * w + x) * 4;
      d[o] = cc[0]; d[o + 1] = cc[1]; d[o + 2] = cc[2]; d[o + 3] = 255;
    }
  }
  c.putImageData(id, x0, y0);
}
/* 在矩形内用两色抖动（f=0..1 第二色比例） */
function dither(c, x0, y0, w, h, colA, colB, f) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) P(c, x0 + x, y0 + y, f > bayer(x0 + x, y0 + y) ? colB : colA);
}

const SKY = {
  dawn:  ['#141726', '#2a2a40', '#55404f', '#9a6458', '#cf8f5c'],
  day:   ['#2c323b', '#454c56', '#646a72', '#80858a'],
  dusk:  ['#11101a', '#271b25', '#552c2a', '#9a4e2e'],
  night: ['#04050a', '#090b14', '#121626', '#1b1e2e'],
};
const GROUND = { dawn: '#26222a', day: '#36373a', dusk: '#1e191b', night: '#0c0d12' };
function sky(c, w, h, tod, seed) {
  grad(c, 0, 0, w, h, SKY[tod] || SKY.day);
  if (tod === 'night') { const r = rng(seed || 5); for (let i = 0; i < w * h / 260; i++) P(c, r() * w, r() * h * 0.6, r() < 0.2 ? '#8a8fa8' : '#3a3e52'); }
}

/* Bresenham 线 */
function line(c, x0, y0, x1, y1, col, th) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); th = th || 1;
  c.fillStyle = col;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, o = Math.floor(th / 2);
  for (;;) {
    c.fillRect(x0 - o, y0 - o, th, th);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
/* 椭圆描边（可选弧段 a0..a1，弧度） */
function ellipse(c, cx, cy, rx, ry, col, th, a0, a1) {
  th = th || 1; a0 = a0 == null ? 0 : a0; a1 = a1 == null ? Math.PI * 2 : a1;
  c.fillStyle = col;
  const n = Math.ceil((rx + ry) * 4 * (a1 - a0) / (Math.PI * 2)) + 8, o = Math.floor(th / 2);
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; c.fillRect(Math.round(cx + Math.cos(a) * rx) - o, Math.round(cy + Math.sin(a) * ry) - o, th, th); }
}
function fillEllipse(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
    const xx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    c.fillRect(Math.round(cx - xx), Math.round(cy + y), xx * 2 + 1, 1);
  }
}
/* 扫描线填充多边形 pts=[[x,y],...] */
function poly(c, pts, col) {
  c.fillStyle = col;
  let minY = Infinity, maxY = -Infinity;
  pts.forEach(p => { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) c.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
  }
}
/* 3×5 数字 */
const DIG = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111' };
function digits(c, x, y, str, col, sc) {
  sc = sc || 1; c.fillStyle = col;
  String(str).split('').forEach((ch, i) => { const m = DIG[ch]; if (!m) return; for (let k = 0; k < 15; k++) if (m[k] === '1') c.fillRect(Math.round(x + i * 4 * sc + (k % 3) * sc), Math.round(y + Math.floor(k / 3) * sc), sc, sc); });
}

/* 旗帜：kind = 'tri' | 'rsfsr' | 'ussr'；t = 时间（秒），t=null 时静止 */
function flag(c, x, y, kind, t, fw, fh) {
  fw = fw || 9; fh = fh || 6;
  if (kind === 'tri') fh = Math.max(3, Math.round(fh / 3) * 3); // 三色旗的高度取 3 的倍数，三条色带才一样宽
  for (let i = 0; i < fw; i++) {
    const dy = t == null ? 0 : Math.round(Math.sin(t * 5 - i * 0.8) * (i / fw) * 1.3);
    for (let j = 0; j < fh; j++) {
      let col;
      if (kind === 'tri') col = j < fh / 3 ? '#e8e8e8' : j < fh * 2 / 3 ? '#2a52b0' : '#c0302a';
      else if (kind === 'rsfsr') col = i < Math.max(1, Math.round(fw / 8)) ? '#3a6ad0' : '#c0302a';
      else col = '#c0302a';
      if (kind !== 'tri' && i === Math.max(1, Math.round(fw / 8)) + 1 && j === 1) col = '#e8c040';
      if (t != null && ((i + j + Math.floor(t * 3)) % 7 === 0)) col = shade(col, 0.82);
      P(c, x + i, y + j + dy, col);
    }
  }
}

/* 雨、火 */
function rain(c, w, h, t, n, col) {
  c.fillStyle = col || 'rgba(160,178,210,0.32)';
  n = n || Math.round(w * h / 300);
  for (let i = 0; i < n; i++) {
    const sp = 70 + ((i * 37) % 50), sx = (i * 73.13) % w;
    const y = ((t * sp + i * 53) % (h + 12)) - 12, x = ((sx - y * 0.3) % w + w) % w;
    c.fillRect(Math.round(x), Math.round(y), 1, 3);
  }
}
function fire(c, x, y, t, sz) {
  sz = sz || 4;
  c.globalAlpha = 0.18 + 0.06 * Math.sin(t * 9 + x);
  fillEllipse(c, x, y - sz * 0.6, sz * 2.4, sz * 1.6, '#f09030');
  c.globalAlpha = 1;
  for (let i = 0; i < sz * 3; i++) {
    const k = Math.sin(t * 13 + i * 7.1 + x) * 0.5 + 0.5;
    const fx = x + ((i * 5) % sz) - Math.floor(sz / 2), fh = 1 + Math.floor(k * sz * 0.9);
    R(c, fx, y - fh, 1, fh, i % 3 === 0 ? '#f8d050' : i % 3 === 1 ? '#f09030' : '#c04020');
  }
}

/* 人形剪影：x 为左缘，y 为脚底，h 为身高（像素） */
function person(c, x, y, h, body, head) {
  h = Math.max(4, Math.round(h));
  const hw = h >= 10 ? 3 : 2;
  R(c, x, y - h + hw, hw, h - hw, body);
  R(c, x, y - h, hw, hw, head || body);
}
/* 人群：在 [x0,x1] 之间、脚底约在 y，density 0..1，o: {rows, flags(概率), umb(概率), day} */
function crowd(c, x0, x1, y, density, seed, tod, o) {
  o = o || {}; const r = rng(seed || 3);
  const day = tod === 'day' || tod === 'dawn';
  const bodies = day ? ['#3a3d48', '#4a3c36', '#2f3a4c', '#55483c', '#3c3c3c', '#4a2e2e'] : ['#15151b', '#1b1a21', '#191d27', '#211b19', '#131317'];
  const head = day ? '#9c7c64' : '#2a2424';
  const rows = o.rows || 3;
  for (let rw = 0; rw < rows; rw++) {
    const yy = y - (rows - 1 - rw) * 3;
    const n = Math.round((x1 - x0) * density * 0.7);
    for (let k = 0; k < n; k++) {
      const x = Math.round(x0 + r() * (x1 - x0)), hgt = 5 + Math.floor(r() * 3) + rw;
      person(c, x, yy, hgt, bodies[Math.floor(r() * bodies.length)], head);
      if (o.flags && r() < o.flags) { R(c, x + 1, yy - hgt - 7, 1, 7, '#6a6a6a'); flag(c, x + 2, yy - hgt - 7, r() < 0.85 ? 'tri' : 'rsfsr', null, 5, 3); }
      if (o.umb && r() < o.umb) { const uc = ['#1c2438', '#3a1c1c', '#1c2e1c', '#2a2a2e'][Math.floor(r() * 4)]; R(c, x - 2, yy - hgt - 2, 6, 1, uc); R(c, x - 1, yy - hgt - 3, 4, 1, uc); }
    }
  }
}
/* 坦克侧视图：x 中心，y 履带底，dir 1=朝右 -1=朝左，s 缩放；返回炮塔顶部坐标 */
function tank(c, x, y, dir, s, col, o) {
  o = o || {}; s = s || 1; dir = dir || 1; col = col || '#3c4630';
  const dk = shade(col, 0.55), lt = shade(col, 1.3);
  const L = Math.round(26 * s), TH = Math.max(2, Math.round(4 * s)), HH = Math.max(2, Math.round(4 * s));
  const x0 = Math.round(x - L / 2);
  R(c, x0 + 1, y - TH, L - 2, TH, '#1a1c16');
  for (let i = 0; i < 6; i++) R(c, x0 + 2 + Math.round(i * (L - 5) / 5), y - TH + 1, Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s)), '#45493c');
  R(c, x0, y - TH - HH, L, HH, col); R(c, x0, y - TH - HH, L, 1, lt); R(c, x0, y - TH - 1, L, 1, dk);
  const tw = Math.round(12 * s), th = Math.max(2, Math.round(4 * s)), tx = Math.round(x - tw / 2 - dir * 2 * s), ty = y - TH - HH - th;
  R(c, tx, ty, tw, th, col); R(c, tx + 1, ty - 1, tw - 2, 1, lt);
  const gl = Math.round(15 * s), gy = ty + Math.max(1, Math.round(s));
  R(c, dir > 0 ? tx + tw : tx - gl, gy, gl, Math.max(1, Math.round(s * 0.8)), dk);
  if (o.flag) { const px = dir > 0 ? tx + 1 : tx + tw - 2; R(c, px, ty - Math.round(9 * s), 1, Math.round(9 * s), '#777'); flag(c, px + 1, ty - Math.round(9 * s), o.flag, o.t == null ? null : o.t, Math.round(5 * s) + 1, Math.max(3, Math.round(3 * s))); }
  return { top: ty - 1, tx: tx + tw / 2, x0, L };
}

const H = { rng, hex, mix, shade, R, P, bayer, grad, dither, SKY, GROUND, sky, line, ellipse, fillEllipse, poly, digits, flag, rain, fire, person, crowd, tank };

/* ---------------- 场景注册与动画循环 ---------------- */
const scenes = {};
const mounted = new Map(); // canvas -> { opts, base, sc }
const cache = new Map();

function scene(name, def) { scenes[name] = def; }
function getScene(n) { return scenes[n] || scenes.wh || scenes.__fallback; }
scenes.__fallback = {
  base(c, w, h, o) { sky(c, w, h, o.tod || 'day', 1); R(c, 0, Math.round(h * 0.8), w, h, GROUND[o.tod || 'day']); },
};
function buildBase(cv, opts) {
  const key = JSON.stringify(opts) + '|' + cv.width + 'x' + cv.height;
  if (cache.has(key)) return cache.get(key);
  const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
  const c = off.getContext('2d', { willReadFrequently: true }); c.imageSmoothingEnabled = false; // 底图只画一次，其间有几处要读回像素
  const sc = getScene(opts.n);
  try { sc.base(c, cv.width, cv.height, opts, H); } catch (e) { console.error('[art] base', opts.n, e); }
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  cache.set(key, off);
  return off;
}
function mount(cv, opts) {
  opts = Object.assign({ tod: 'day' }, opts || {});
  const base = buildBase(cv, opts);
  mounted.set(cv, { opts, base, sc: getScene(opts.n) });
  draw(cv, performance.now() / 1000);
}
function unmount(cv) { mounted.delete(cv); }
function draw(cv, t) {
  const m = mounted.get(cv); if (!m) return;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(m.base, 0, 0);
  if (m.sc.anim) { try { m.sc.anim(c, cv.width, cv.height, t, m.opts, H); } catch (e) { console.error('[art] anim', m.opts.n, e); m.sc = { base: m.sc.base }; } }
  c.globalAlpha = 1;
}
let last = 0;
function loop(ms) {
  requestAnimationFrame(loop);
  if (ms - last < 33) return; last = ms;
  const t = ms / 1000;
  mounted.forEach((m, cv) => { if (cv.isConnected && cv.offsetParent !== null) draw(cv, t); });
}
requestAnimationFrame(loop);

/* 头像与地图由 art_faces_map.js 通过 Art.defineFace / Art.defineMap 提供 */
let faceFn = function (cv, spec) { const c = cv.getContext('2d'); R(c, 0, 0, cv.width, cv.height, (spec && spec.bg) || '#222'); };
let mapFn = function (cv) { const c = cv.getContext('2d'); R(c, 0, 0, cv.width, cv.height, '#101216'); };

window.Art = {
  H, scene, mount, unmount,
  scenes: () => Object.keys(scenes).filter(k => k !== '__fallback'),
  face(cv, spec) { const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height); try { faceFn(cv, spec || {}, H); } catch (e) { console.error('[art] face', e); } },
  map(cv) { const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; try { mapFn(cv, H); } catch (e) { console.error('[art] map', e); } },
  defineFace(fn) { faceFn = fn; },
  defineMap(fn) { mapFn = fn; },
  clearCache() { cache.clear(); },
};
})();
