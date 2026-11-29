/* 1991 · 八一九 —— 白宫系列场景
   wh    : 白宫（俄罗斯联邦最高苏维埃大楼）临河的正立面。选项 crowd 0-4 / flags / tanks 0-3 / bmd / barricade / fires 0-2 / search / rain / smoke / flag / balloon
   title : 标题背景（夜、雨、探照灯、篝火、街垒、人群、中间偏右的大坦克）
   tank  : 110 号坦克上的讲话（中午）；defect → 倒戈的坦克排成一列，天线上插三色旗
   楼的样子照 1991 年 8 月的新闻录像和照片画，见 drawWH / whClose 前面的说明。 */
(function () {
'use strict';
if (!window.Art) return;
const AH = Art.H;
const { R, P, rng, mix, shade, grad, bayer, SKY, GROUND, line, poly, fillEllipse, flag, digits } = AH;

/* ---------------- 布局缓存：base 记录动画元素，anim 读取 ---------------- */
const LAY = new Map();
const lkey = (w, h, o) => w + 'x' + h + '|' + JSON.stringify(o);
function newLay(w, h, o) {
  const L = { w, h, yH: 0, flags: [], fires: [], flick: [], burn: [], smoke: [], beams: [], top: null, pole: null, flash: null, rain: 0 };
  if (LAY.size > 64) LAY.delete(LAY.keys().next().value);
  LAY.set(lkey(w, h, o), L);
  return L;
}
function getLay(def, w, h, o) {
  let L = LAY.get(lkey(w, h, o));
  if (!L) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    try { def.base(cv.getContext('2d', { willReadFrequently: true }), w, h, o, AH); } catch (e) { /* ignore */ }
    L = LAY.get(lkey(w, h, o));
  }
  return L;
}

/* ---------------- 调色 ---------------- */
const TODS = { dawn: 1, day: 1, dusk: 1, night: 1 };
const todOf = o => (TODS[o.tod] ? o.tod : 'day');
const FDIM = { day: 1, dawn: 0.86, dusk: 0.74, night: 0.55 };
const LIT = ['#f2c060', '#e8b050', '#f8d890', '#d89840'];
const PAL = {
  day:   { wall: '#b0aea6', lt: '#c6c4bc', dk: '#8a8882', side: '#94928b', win: '#3a4048', win2: '#56606a', mull: '#9c9a92', plinth: '#6c6862', pLit: 0 },
  dawn:  { wall: '#9e8c8a', lt: '#b8a29c', dk: '#76666a', side: '#62525c', win: '#2a2530', win2: '#40364a', mull: '#8a7a7a', plinth: '#4c4046', pLit: 0.09 },
  dusk:  { wall: '#786460', lt: '#8c746e', dk: '#584848', side: '#44363c', win: '#1c161c', win2: '#2c2028', mull: '#66524e', plinth: '#382c2e', pLit: 0.36 },
  night: { wall: '#2a2e3a', lt: '#363a48', dk: '#1e212b', side: '#171922', win: '#0b0d14', win2: '#12151e', mull: '#22252f', plinth: '#14161d', pLit: 0.5 },
};
function tint(col, tod) {
  switch (tod) {
    case 'dawn': return mix(shade(col, 0.78), '#40304a', 0.16);
    case 'dusk': return mix(shade(col, 0.6), '#301820', 0.2);
    case 'night': return mix(shade(col, 0.34), '#080a16', 0.28);
    default: return col;
  }
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CLOTH = ['#3a3d48', '#4a3c36', '#2f3a4c', '#55483c', '#3c3c3c', '#4a2e2e', '#5c5a50', '#2c3a34', '#6a5a48', '#40404a', '#585c66', '#6a4a3a'];
const SKIN = ['#b08a70', '#a07e66', '#c09a7e', '#94725c'];
const HAIR = ['#2a2220', '#3a2c22', '#5a5048', '#1e1a18', '#6a5e52', '#8a8478'];
const LEGS = ['#2a2a30', '#30343e', '#3a3630', '#26282c'];
const FPC = {};
function folkPal(tod) {
  if (FPC[tod]) return FPC[tod];
  const t = a => a.map(c => tod === 'night' ? mix(shade(c, 0.5), '#0c1022', 0.25) : tint(c, tod));
  return (FPC[tod] = { cloth: t(CLOTH), skin: t(SKIN), hair: t(HAIR), legs: t(LEGS), pole: tint('#7a7a74', tod), umb: t(['#1c2438', '#3a1c1c', '#1c2e1c', '#2a2a2e', '#141418']) });
}

/* ---------------- 小工具 ---------------- */
/* 光晕：三层半透明椭圆（边缘清晰的色阶） */
function glow(c, cx, cy, rx, ry, col, a) {
  c.globalAlpha = a;
  fillEllipse(c, Math.round(cx), Math.round(cy), rx, ry, col);
  fillEllipse(c, Math.round(cx), Math.round(cy), rx * 0.66, ry * 0.66, col);
  fillEllipse(c, Math.round(cx), Math.round(cy), rx * 0.36, ry * 0.36, col);
  c.globalAlpha = 1;
}
/* 旗帜（与 Art.H.flag 同形，但可整体调暗，夜里不会过亮） */
const FLAGC = {};
function flagCols(kind, dim) {
  const key = kind + dim;
  if (FLAGC[key]) return FLAGC[key];
  const base = kind === 'tri' ? ['#e8e8e8', '#2a52b0', '#c0302a'] : ['#3a6ad0', '#c0302a', '#e8c040'];
  const A = base.map(c => shade(c, dim));
  return (FLAGC[key] = [A, A.map(c => shade(c, 0.8))]);
}
function flagD(c, x, y, kind, t, fw, fh, dim) {
  const cs = flagCols(kind, dim || 1), hs = Math.max(1, Math.round(fw / 8));
  if (kind === 'tri') fh = Math.max(3, Math.round(fh / 3) * 3); // 三条色带一样宽
  x = Math.round(x); y = Math.round(y);
  for (let i = 0; i < fw; i++) {
    const dy = t == null ? 0 : Math.round(Math.sin(t * 5 - i * 0.8) * (i / fw) * 1.3);
    for (let j = 0; j < fh; j++) {
      let k;
      if (kind === 'tri') k = j < fh / 3 ? 0 : j < fh * 2 / 3 ? 1 : 2;
      else k = kind === 'rsfsr' && i < hs ? 0 : 1;
      if (kind !== 'tri' && i === hs + 1 && j === 1) k = 2;
      c.fillStyle = cs[t != null && ((i + j + Math.floor(t * 3)) % 7 === 0) ? 1 : 0][k];
      c.fillRect(x + i, y + j + dy, 1, 1);
    }
  }
}
/* 火光照亮：返回 0..1 */
function fireLight(lights, x, y) {
  let b = 0;
  for (const f of lights) { const d = Math.hypot(x - f.x, (y - f.y) * 1.8) / (f.sz * 8); if (d < 1) b = Math.max(b, 1 - d); }
  return b;
}
function spruce(c, x, y, hh, col, lt) {
  for (let i = 0; i < hh; i++) {
    const half = Math.floor((i + 1) * 0.42);
    R(c, x - half, y - hh + i, half * 2 + 1, 1, col);
    if (half > 0 && i % 2) P(c, x - half, y - hh + i, lt);
  }
  P(c, x, y - hh - 1, col);
}

/* ---------------- 天空、远景 ---------------- */
function drawSky(c, w, yH, tod, seed, o) {
  grad(c, 0, 0, w, yH, SKY[tod] || SKY.day);
  const r = rng(seed);
  if (tod === 'night' && !o.overcast) for (let i = 0; i < w * yH / 320; i++) P(c, r() * w, r() * yH * 0.65, r() < 0.15 ? '#7a7f98' : '#262a3c');
  // 云：上亮下暗，中心实、边缘抖动
  const cc = { day: ['#8e9398', '#6a7078'], dawn: ['#c08470', '#5a4256'], dusk: ['#a85a36', '#4a2428'], night: ['#141828', '#0e101c'] }[tod];
  const n = o.clouds == null ? 4 : o.clouds;
  for (let i = 0; i < n; i++) {
    const cx = r() * w, cy = 4 + r() * yH * (o.cloudLow ? 0.7 : 0.45), len = 40 + r() * w * 0.45, th = (tod === 'night' ? 3.5 : 2) + r() * 3.5, f = tod === 'night' ? 0.5 + r() * 0.4 : 0.9 + r() * 0.8;
    for (let dy = -Math.ceil(th); dy <= Math.ceil(th); dy++) {
      const v = dy / th, half = len / 2 * Math.sqrt(Math.max(0, 1 - v * v)), y = Math.round(cy + dy);
      if (half < 1 || y < 0 || y >= yH) continue;
      c.fillStyle = dy < 0 ? cc[0] : cc[1];
      for (let x = Math.max(0, Math.round(cx - half)); x <= Math.min(w - 1, Math.round(cx + half)); x++) {
        const u = (x - cx) / half, e = (1 - u * u) * (1 - v * v);
        if (bayer(x, y) < f * e) c.fillRect(x, y, 1, 1);
      }
    }
  }
}
/* 斯大林式高楼（乌克兰饭店式）：cx 中心，yb 底，s 缩放（s=1 约 88px 高） */
function stalin(c, cx, yb, s, col, tod, r, lp) {
  const dk = shade(col, 0.8), lt = shade(col, 1.12);
  const B = (x0, y0, x1, y1, cl) => {
    const X0 = Math.round(cx + x0 * s), X1 = Math.max(X0 + 1, Math.round(cx + x1 * s)), Y0 = Math.round(yb - y1 * s), Y1 = Math.max(Y0 + 1, Math.round(yb - y0 * s));
    R(c, X0, Y0, X1 - X0, Y1 - Y0, cl); return [X0, Y0, X1 - X0, Y1 - Y0];
  };
  const blocks = [[-31, 0, -13, 24], [13, 0, 31, 24], [-31, 24, -27, 29], [27, 24, 31, 29], [-20, 24, -17, 27], [17, 24, 20, 27],
    [-13, 0, 13, 44], [-14, 44, 14, 46], [-9, 46, 9, 56], [-10, 56, 10, 57.5], [-6, 57.5, 6, 64], [-6.6, 64, 6.6, 65], [-4, 65, 4, 70], [-2.2, 70, 2.2, 73]];
  const pins = [[-30, 29, -28.5, 33], [28.5, 29, 30, 33], [-14, 46, -12.6, 50], [12.6, 46, 14, 50], [-10, 57.5, -8.8, 61], [8.8, 57.5, 10, 61], [-6.6, 65, -5.6, 67.5], [5.6, 65, 6.6, 67.5]];
  blocks.forEach(b => { B(b[0], b[1], b[2], b[3], col); if (b[2] - b[0] > 3) B(b[0] + (b[2] - b[0]) * 0.62, b[1], b[2], b[3], dk); B(b[0], b[3] - 0.01, b[2], b[3], lt); });
  pins.forEach(b => B(b[0], b[1], b[2], b[3], col));
  B(-0.5, 73, 0.5, 88, col);
  const ty = Math.round(yb - 88 * s);
  P(c, Math.round(cx), ty - 1, tod === 'night' || tod === 'dusk' ? '#8a3028' : lt);
  // windows
  const win = (x0, y0, x1, y1) => {
    const X0 = Math.round(cx + x0 * s), X1 = Math.round(cx + x1 * s), Y0 = Math.round(yb - y1 * s), Y1 = Math.round(yb - y0 * s);
    for (let y = Y0 + 2; y < Y1 - 1; y += 3) for (let x = X0 + 1; x < X1 - 1; x += 2) {
      const v = r();
      if (v < lp) P(c, x, y, v < lp * 0.5 ? '#a8803c' : '#7a5c30');
      else if (tod === 'day' && v < 0.5) P(c, x, y, shade(col, 0.86));
    }
  };
  win(-31, 0, -13, 24); win(13, 0, 31, 24); win(-13, 0, 13, 44); win(-9, 46, 9, 56); win(-6, 57.5, 6, 64);
}
/* 经互会大楼（“打开的书”） */
function comecon(c, cx, yb, s, col, tod, r, lp) {
  const hh = Math.round(66 * s), ww = Math.round(30 * s), x0 = Math.round(cx - ww / 2), half = ww >> 1;
  R(c, Math.round(cx - 24 * s), yb - Math.round(9 * s), Math.round(48 * s), Math.round(9 * s), col);
  R(c, x0, yb - hh, half, hh, shade(col, 1.06));
  R(c, x0 + half, yb - hh + 1, ww - half, hh - 1, shade(col, 0.84));
  for (let y = yb - hh + 3; y < yb - 2; y += 3) {
    R(c, x0 + 1, y, ww - 2, 1, shade(col, 0.74));
    for (let x = x0 + 1; x < x0 + ww - 1; x += 2) if (r() < lp) P(c, x, y, '#9a7838');
  }
  R(c, x0 + half, yb - hh - 1, 1, hh + 1, shade(col, 0.62));
}
function skyline(c, w, yH, tod, seed, o) {
  const S = SKY[tod] || SKY.day, r = rng(seed);
  const far = mix(S[1], S[S.length - 1], 0.42), near = mix(S[0], S[1], 0.75), mid = mix(far, near, 0.45);
  const lp = { day: 0, dawn: 0.03, dusk: 0.06, night: 0.08 }[tod] * (o.lit == null ? 1 : o.lit);
  const dots = (x0, y0, ww, hh, col) => {
    for (let y = y0 + 2; y < y0 + hh - 1; y += 3) for (let x = x0 + 1; x < x0 + ww - 1; x += 2) {
      const v = r();
      if (v < lp) P(c, x, y, v < lp * 0.5 ? '#a8803c' : '#6a5030');
      else if (tod === 'day' && v < 0.3) P(c, x, y, shade(col, 0.9));
    }
  };
  for (let x = -4; x < w;) {
    const bw = 6 + Math.floor(r() * 16), bh = 4 + Math.floor(r() * 13 * (o.k || 1));
    R(c, x, yH - bh, bw, bh, far); if (r() < 0.3) R(c, x + 2, yH - bh - 3, 1, 3, far);
    dots(x, yH - bh, bw, bh, far); x += bw + Math.floor(r() * 4) - 1;
  }
  if (o.hiX != null) stalin(c, o.hiX, yH, o.hiS, mid, tod, r, lp * 1.3);
  if (o.cmX != null) comecon(c, o.cmX, yH, o.cmS, mid, tod, r, lp * 1.3);
  for (let x = -4; x < w;) {
    const bw = 8 + Math.floor(r() * 20), bh = 3 + Math.floor(r() * 8);
    R(c, x, yH - bh, bw, bh, near); dots(x, yH - bh, bw, bh, near); x += bw + Math.floor(r() * 12);
  }
  const tr = shade(near, 0.85);
  for (let x = 0; x < w; x += 2) { const th = 1 + Math.floor(r() * 3); R(c, x, yH - th, 2, th, tr); }
}
function ground(c, w, h, yG, tod, wet) {
  const G = GROUND[tod] || GROUND.day, S = SKY[tod] || SKY.day;
  const top = wet ? mix(shade(G, 0.85), S[S.length - 1], 0.22) : mix(G, S[S.length - 1], 0.16);
  const bot = shade(G, wet ? 0.6 : 0.78);
  grad(c, 0, yG, w, h - yG, [top, G, bot]);
  let y = yG + 3, d = 3;
  const lc = shade(G, wet ? 1.3 : 1.14);
  c.fillStyle = lc;
  while (y < h) { for (let x = 0; x < w; x++) if (bayer(x, y) < 0.4) c.fillRect(x, y, 1, 1); d += 1.7; y = Math.round(y + d); }
}
/* 天空遮罩：每列第一个非天空像素 */
function topMask(c, sky0, w, yH) {
  const now = c.getImageData(0, 0, w, yH).data, s = sky0.data, top = new Int16Array(w).fill(yH);
  for (let x = 0; x < w; x++) for (let y = 0; y < yH; y++) {
    const i = (y * w + x) * 4;
    if (now[i] !== s[i] || now[i + 1] !== s[i + 1] || now[i + 2] !== s[i + 2]) { top[x] = y; break; }
  }
  return top;
}
/* 湿地面倒影 */
function reflect(c, w, yG, rows, a) {
  for (let i = 0; i < rows; i++) {
    c.globalAlpha = (a || 0.3) * (1 - i / rows);
    c.drawImage(c.canvas, 0, yG - 1 - i, w, 1, (i % 3) - 1, yG + 4 + i, w, 1);
  }
  c.globalAlpha = 1;
}

/* ---------------- 白宫立面 ----------------
   照着照片画：1991 年 8 月的新闻录像（ABC、美联社）和临河正立面的照片。
   · 塔楼是一块又宽又扁的白色板楼：宽约为裙楼的一半，高出裙楼屋面约两个裙楼高，两端是大圆角；
     顶上两层是一圈密排竖肋的“冠”，正中一座小钟楼，钟楼上立旗杆。
   · 裙楼：两端是凸出来、略高的实墙端楼（正中一条竖窗），之间是通高壁柱夹着深色玻璃的立面，上面一道檐口。
   · 下面是花岗石基座：正中大台阶，两侧的坡道向外、向下落到街面。 */
function winRow(c, x0, x1, y, wh, pitch, gw, st) {
  const p = st.p;
  let run = 0, on = false;
  for (let x = x0; x + gw <= x1; x += pitch) {
    if (run-- <= 0) { run = 1 + Math.floor(st.r() * 5); on = st.r() < st.pLit * st.f; }
    if (on && st.r() < 0.9) {
      const col = st.litCol();
      R(c, x, y, gw, wh, col);
      if (wh > 1) R(c, x, y + wh - 1, gw, 1, shade(col, 0.84));
      if (st.flick && st.flick.length < 12 && st.r() < 0.05) st.flick.push({ x, y, w: gw, h: wh, a: p.win, b: p.win2, ph: st.r() * 20, sp: 0.2 + st.r() * 0.5 });
    } else {
      R(c, x, y, gw, wh, p.win);
      if (wh > 1) R(c, x, y, gw, 1, p.win2);
    }
  }
}
function drawWH(c, cx, yG, BW, tod, o, L, seed) {
  const p = PAL[tod], r = rng(seed);
  cx = Math.round(cx); BW = Math.round(BW);
  const k = BW / 205;
  const bx0 = cx - (BW >> 1), bx1 = bx0 + BW;
  const SH = Math.max(5, Math.round(8 * k));            // 基座
  const LH = Math.max(17, Math.round(27 * k));          // 裙楼
  const WW = Math.max(14, Math.round(BW * 0.15));       // 端楼宽
  const WX = Math.max(2, Math.round(4 * k));            // 端楼比裙楼高出的一截
  let TW = Math.round(BW * 0.53); TW += TW & 1;         // 塔楼宽
  const nF = Math.max(9, Math.round(15 * k));           // 塔楼在裙楼以上看得见的层数（每层 3 像素）
  const CH = Math.max(7, Math.round(10 * k));           // 顶上的“冠”
  const TH = nF * 3 + CH;
  const CR = Math.max(4, Math.round(TW * 0.085));       // 圆角在正面上占的宽度
  const yS = yG - SH, yP = yS - LH, yT = yP - TH, yF0 = yT + CH;
  const tx0 = cx - TW / 2, tx1 = tx0 + TW;
  const pLit = o.pLit != null ? o.pLit : (o.smoke ? p.pLit * 0.3 : p.pLit);
  const st = { r, pLit, f: 1, p, flick: pLit > 0 ? L.flick : null,
    litCol: () => { const v = r(); return v < 0.55 ? LIT[0] : v < 0.8 ? LIT[1] : v < 0.92 ? LIT[3] : LIT[2]; } };
  // 圆角：越靠边，墙面越转向侧面。光从左前方来，右边那一端暗得多
  const edge = x => { const dl = x - tx0, dr = tx1 - 1 - x; return dl < CR ? -(1 - dl / CR) : dr < CR ? 1 - dr / CR : 0; };
  const lum = u => (u < 0 ? 1 - 0.14 * u * u : 1 - 0.42 * Math.pow(u, 1.5));

  /* 塔楼 */
  for (let x = tx0; x < tx1; x++) { const f = lum(edge(x)); R(c, x, yT, 1, yP - yT, shade(p.mull, f)); }
  for (let f = 0; f < nF; f++) {
    const y = yF0 + f * 3;
    for (let x = tx0; x < tx1; x++) R(c, x, y + 2, 1, 1, shade(p.wall, lum(edge(x))));
    st.f = 0.3 + r() * 1.4;
    winRow(c, tx0 + CR, tx1 - CR, y, 2, 3, 2, st);
    // 圆角上的窗：挤得更密、更暗
    for (const sd of [-1, 1]) for (let i = 1; i < CR; i += 2) {
      const x = sd < 0 ? tx0 + i : tx1 - 1 - i, lf = lum(edge(x));
      const lit = r() < pLit * st.f * (sd < 0 ? 0.9 : 0.55);
      R(c, x, y, 1, 2, lit ? shade(LIT[1], 0.55 + 0.35 * lf) : shade(p.win, 0.8 + 0.2 * lf));
    }
  }
  // 冠：两层通高的密排竖肋，上面一道白色的压顶
  for (let x = tx0; x < tx1; x++) {
    const f = lum(edge(x)), odd = (x - tx0) & 1;
    R(c, x, yT + 2, 1, CH - 3, shade(odd ? p.lt : p.dk, f));
    R(c, x, yT, 1, 2, shade(p.lt, f * 1.06)); R(c, x, yT + CH - 1, 1, 1, shade(p.dk, f));
  }
  R(c, tx0 + CR, yT, TW - CR * 2, 1, shade(p.lt, 1.12));
  // 钟楼、旗杆
  let cw = Math.max(8, Math.round(TW * 0.1)); cw += cw & 1;
  const ccx0 = cx - cw / 2, ch = Math.max(7, Math.round(9 * k)), cy0 = yT - ch;
  R(c, ccx0, cy0, cw, ch, p.wall); R(c, ccx0 + cw - 2, cy0 + 1, 2, ch - 1, p.side);
  R(c, ccx0 - 1, cy0, cw + 2, 1, p.lt); R(c, ccx0, cy0 + 1, 1, ch - 1, p.lt);
  const face = tod === 'night' || tod === 'dusk' ? '#d8c48a' : tod === 'dawn' ? '#c0b0a6' : '#d4d2c8';
  fillEllipse(c, cx, cy0 + Math.round(ch / 2), 2, 2, face);
  P(c, cx, cy0 + Math.round(ch / 2) - 1, '#1a1a1a'); P(c, cx, cy0 + Math.round(ch / 2), '#1a1a1a'); P(c, cx + 1, cy0 + Math.round(ch / 2), '#1a1a1a');
  R(c, cx - 2, cy0 - 2, 4, 2, p.wall); R(c, cx - 2, cy0 - 2, 4, 1, p.lt);
  const poleTop = cy0 - 2 - clamp(cy0 - 5, 6, 15);
  R(c, cx, poleTop, 1, cy0 - 2 - poleTop, tint('#a8a8a4', tod)); P(c, cx, poleTop - 1, tint('#d0b860', tod));
  L.pole = { x: cx, y: poleTop };

  /* 裙楼：通高壁柱夹着深色玻璃 */
  const cx0 = bx0 + WW, cx1 = bx1 - WW, at = Math.max(3, Math.round(5 * k)), bs = 2;
  R(c, cx0, yP, cx1 - cx0, LH, p.lt);
  R(c, cx0, yP, cx1 - cx0, 1, shade(p.lt, 1.1)); R(c, cx0, yP + at - 1, cx1 - cx0, 1, p.dk);          // 檐口
  for (let x = cx0 + 1; x < cx1 - 1; x += 2) P(c, x, yP + at - 2, p.wall);                              // 檐口下的一排小齿
  const gy0 = yP + at, gh = LH - at - bs, pier = k < 0.8 ? 2 : 3, glass = k < 0.8 ? 3 : 4, pitch = pier + glass;
  const nb = Math.floor((cx1 - cx0 - pier) / pitch), gx0 = cx0 + Math.round((cx1 - cx0 - (nb * pitch + pier)) / 2);
  R(c, cx0, gy0, cx1 - cx0, gh, p.mull);
  for (let b = 0; b < nb; b++) {
    const x = gx0 + pier + b * pitch;
    R(c, x, gy0, glass, gh, p.win); R(c, x, gy0, glass, 1, p.win2);
    st.f = 0.4 + r() * 1.2;
    for (let y = gy0 + 1; y + 3 <= gy0 + gh; y += 4) {
      if (r() < pLit * st.f * 0.9) { const col = st.litCol(); R(c, x, y, glass, 3, col); R(c, x, y + 2, glass, 1, shade(col, 0.84)); }
      R(c, x, y + 3, glass, 1, shade(p.win2, 1.1));                                                     // 楼板
    }
  }
  for (let b = 0; b <= nb; b++) { const x = gx0 + b * pitch; R(c, x, gy0, pier, gh, p.lt); R(c, x + pier - 1, gy0, 1, gh, p.wall); }
  R(c, cx0, yS - bs, cx1 - cx0, bs, p.wall); R(c, cx0, yS - 1, cx1 - cx0, 1, p.dk);
  /* 两端的端楼：实墙，正中一条竖窗 */
  for (const wx0 of [bx0, bx1 - WW]) {
    const wy = yP - WX;
    R(c, wx0, wy, WW, yS - wy, p.lt);
    R(c, wx0 - 1, wy, WW + 2, 1, shade(p.lt, 1.1)); R(c, wx0, wy + 2, WW, 1, p.dk);
    for (let y = wy + 9; y < yS - 3; y += 7) R(c, wx0 + 1, y, WW - 2, 1, shade(p.lt, 0.95));          // 石材的横缝
    const sw = Math.max(2, Math.round(3 * k)), sx = wx0 + ((WW - sw) >> 1), sy = wy + Math.max(7, Math.round(9 * k));
    R(c, sx - 1, sy - 1, sw + 2, yS - 4 - sy + 2, p.wall);
    R(c, sx, sy, sw, yS - 4 - sy, p.win); R(c, sx, sy, sw, 1, p.win2);
    for (let y = sy + 3; y < yS - 5; y += 4) { if (r() < pLit * 0.7) R(c, sx, y - 2, sw, 2, st.litCol()); R(c, sx, y, sw, 1, p.win2); }
    R(c, sx, wy + 4, sw, 2, p.wall); P(c, sx + (sw >> 1), wy + 4, p.dk);                                // 窗顶上的浮雕
    R(c, wx0 + WW - 1, wy + 1, 1, yS - wy - 1, p.dk);
  }
  R(c, cx0, yP + 1, 1, LH - 1, p.dk); R(c, cx1 - 1, yP + 1, 1, LH - 1, shade(p.dk, 1.1));              // 端楼凸出来，在裙楼上投一道影
  /* 基座：正中大台阶，两侧坡道 */
  const gr = tint('#7c6258', tod), grL = tint('#a89488', tod), grD = tint('#4c3a36', tod), stp = tint('#b8ada0', tod);
  let PW = Math.round(BW * 0.3); PW += PW & 1;
  const px0 = cx - PW / 2, px1 = px0 + PW;
  R(c, bx0, yS, BW, SH, gr); R(c, bx0, yS, BW, 1, grL); R(c, bx0, yG - 1, BW, 1, grD);
  for (const sd of [-1, 1]) {                                                                           // 坡道：靠近台阶处最高，向两端落到地面
    const xa = sd < 0 ? px0 - 1 : px1, xb = sd < 0 ? bx0 + Math.round(WW * 0.35) : bx1 - Math.round(WW * 0.35);
    poly(c, [[xa, yS + 1], [xa, yG], [xb, yG]], shade(gr, 1.16));
    line(c, xa, yS + 1, xb, yG - 1, grL);
    R(c, Math.min(xa, xb), yG - 1, Math.abs(xb - xa), 1, grD);
  }
  for (let i = 0; i < SH; i++) R(c, px0, yS + i, PW, 1, i % 2 ? shade(stp, 0.78) : stp);              // 台阶
  R(c, px0 - 1, yS, 1, SH, grD); R(c, px1, yS, 1, SH, grD);
  for (let i = 0; i < 4; i++) { const sw = PW + 2 + i * 6; R(c, cx - (sw >> 1), yG + i, sw, 1, i % 2 ? shade(stp, 0.72) : shade(stp, 0.9)); }
  /* 楼前的蓝杉 */
  const sp = tint('#24342f', tod), spL = tint('#3a4c44', tod);
  for (const [a, b] of [[bx0 + 3, px0 - 4], [px1 + 5, bx1 - 2]]) for (let x = a; x < b; x += 5 + Math.floor(r() * 4)) spruce(c, x, yG - 1, Math.round((6 + Math.floor(r() * 5)) * Math.max(0.8, k)), sp, spL);

  /* 烟熏火燎（失败结局） */
  if (o.smoke) {
    const br = rng(seed + 9), cols = Math.floor((TW - CR * 2) / 3);
    for (let i = 0; i < 70; i++) {
      const f = Math.floor(br() * br() * nF), xx = tx0 + CR + 3 * Math.floor(br() * cols), y = yF0 + f * 3;
      R(c, xx, y, 2, 2, '#050506');
      if (br() < 0.3) L.burn.push({ x: xx, y, ph: br() * 6 });
      for (let j = 1; j <= 2 + Math.floor(br() * 4); j++) if (bayer(xx, y - j) < 0.8 - j * 0.12) R(c, xx, y - j, 2, 1, '#0a0a0c');
    }
    const c0 = tod === 'night' ? '#2c2c33' : '#262628', c1 = tod === 'night' ? '#3c3c44' : '#383636';
    L.smoke = [
      { x: tx0 + Math.round(TW * 0.3), y: yF0 + 6, sp: 0.07, hgt: yF0 + 30, drift: 50 * k, rad: 15 * k + 3, n: 22, c0, c1 },
      { x: tx0 + Math.round(TW * 0.68), y: yF0 + 14, sp: 0.06, hgt: yF0 + 38, drift: 60 * k, rad: 17 * k + 3, n: 22, c0, c1 },
      { x: tx0 + Math.round(TW * 0.5), y: yF0 + 2, sp: 0.08, hgt: yF0 + 24, drift: 40 * k, rad: 11 * k + 3, n: 16, c0, c1 },
    ];
    glow(c, cx, yF0 + 12, TW * 0.5, 18, '#c05020', 0.06);
  }
  return { cx, bx0, bx1, tx0, tx1, px0, px1, yP, yS, yT, WW, TW, PW, k };
}

/* ---------------- 人群 ---------------- */
function folk(c, x, y, hh, body, head) {
  if (hh < 9) { R(c, x, y - hh + 2, 2, hh - 2, body); R(c, x, y - hh, 2, 2, head); }
  else { R(c, x, y - hh + 3, 3, hh - 3, body); R(c, x + (hh & 1), y - hh, 2, 3, head); }
}
/* 一排小人：o {flags 概率, umb 概率, back 背影比例, holes:[{x,y,r}]} */
function band(c, x0, x1, y, dens, sc, seed, tod, o, L) {
  const r = rng(seed), fp = folkPal(tod), holes = o.holes || [];
  const n = Math.round((x1 - x0) * dens * 0.5);
  for (let k = 0; k < n; k++) {
    const x = Math.round(x0 + r() * (x1 - x0)), hh = Math.max(4, Math.round((5.5 + r() * 2.5) * sc)), yy = y + Math.floor(r() * 2);
    let body = pick(r, fp.cloth), head = r() < (o.back == null ? 0.65 : o.back) ? pick(r, fp.hair) : pick(r, fp.skin);
    const fv = r(), uv = r();
    let skip = false;
    for (const hl of holes) if (Math.abs(x - hl.x) < hl.r && yy >= hl.y - 1 && yy - hh - (fv < (o.flags || 0) ? 8 : 0) <= hl.y + 1) skip = true;
    if (skip) continue;
    const fl = o.lights ? fireLight(o.lights, x, yy) : 0;
    if (fl > 0) { body = mix(body, '#7a3c1c', fl * 0.45); head = mix(head, '#d88a48', fl * 0.6); }
    folk(c, x, yy, hh, body, head);
    if (o.flags && fv < o.flags) {
      const ph = Math.round(6 * sc) + 2, fw = Math.max(4, Math.round(5 * sc)), fh = Math.max(3, Math.round(3.4 * sc));
      R(c, x + 1, yy - hh - ph, 1, ph + 2, fp.pole);
      L.flags.push({ x: x + 2, y: yy - hh - ph, k: (r(), 'tri'), w: fw, h: fh, ph: r() * 6 }); // 人群举的都是三色旗
    } else if (o.umb && uv < o.umb) {
      const uc = pick(r, fp.umb), uy = yy - hh - 1, uw = Math.max(3, Math.round(3.4 * sc));
      R(c, x - uw + 1, uy, uw * 2 + 1, 1, uc); R(c, x - uw + 2, uy - 1, uw * 2 - 1, 1, uc); R(c, x - uw + 4, uy - 2, Math.max(1, uw * 2 - 5), 1, uc);
    }
  }
}
/* 近景人物：x 中心，y 脚底（坐姿时为臀部）。f: {coat, legs, skin, hair, back, arm:'down'|'up'|'flag'|'paper'|'v', side, shirt, tie, sit, rim, helmet} */
function figure(c, x, y, hh, f) {
  hh = Math.max(5, Math.round(hh)); x = Math.round(x); y = Math.round(y);
  const hd = Math.max(2, Math.round(hh * 0.16)), hw = Math.max(2, Math.round(hh * 0.135));
  const tw = Math.max(3, Math.round(hh * 0.27)), th = Math.max(2, Math.round(hh * 0.36));
  const lh = f.sit ? 0 : hh - hd - th;
  const x0 = x - (tw >> 1), ty = y - lh - th, hy = ty - hd;
  const aw = Math.max(1, Math.round(hh * 0.075)), al = Math.max(2, Math.round(th * 0.92));
  let hand = null;
  if (f.sit) {
    const ll = Math.max(2, Math.round(hh * 0.24)), lw = Math.max(1, Math.round(hh * 0.1)), d = f.sit;
    R(c, d > 0 ? x0 : x0 - ll, y - lw, tw + ll, lw, f.legs);
    R(c, d > 0 ? x0 + tw + ll - lw : x0 - ll, y, lw, Math.max(2, Math.round(hh * 0.28)), f.legs);
  } else {
    const lw = Math.max(1, (tw - 1) >> 1);
    R(c, x0, y - lh, lw, lh, f.legs); R(c, x0 + tw - lw, y - lh, lw, lh, f.legs);
    R(c, x0, y - lh, tw, Math.max(1, Math.round(lh * 0.3)), f.legs);
  }
  R(c, x0, ty, tw, th, f.coat);
  if (!f.back && f.shirt && tw >= 4) {
    const sw = tw >= 6 ? 2 : 1;
    R(c, x - (sw >> 1), ty, sw, Math.max(1, Math.round(th * 0.4)), f.shirt);
    if (f.tie && th >= 6) R(c, x, ty + 1, 1, Math.round(th * 0.45), f.tie);
  }
  const armDown = (left) => { const ax = left ? x0 - aw : x0 + tw; R(c, ax, ty + 1, aw, al, f.coat); if (hh >= 12) R(c, ax, ty + 1 + al, aw, 1, f.skin); };
  const armUp = (left) => {
    const ax = left ? x0 - aw : x0 + tw, top = hy - Math.round(hh * 0.12);
    R(c, ax, top, aw, ty + 2 - top, f.coat); R(c, ax, top - aw, aw, aw, f.skin);
    return { x: ax, y: top - aw };
  };
  if (f.arm === 'paper') {
    armDown(true); armDown(false);
    const pw = Math.max(3, Math.round(hh * 0.26)), ph = Math.max(2, Math.round(hh * 0.17)), px = x - (pw >> 1), py = ty + Math.round(th * 0.22);
    R(c, x0 - aw, ty + Math.round(th * 0.45), tw + aw * 2, aw, f.coat);
    R(c, px, py, pw, ph, '#e8e6dc'); R(c, px, py + ph - 1, pw, 1, '#c4c2b8'); R(c, px + pw - 1, py, 1, ph, '#d4d2c8');
    P(c, px - 1, py + ph - 1, f.skin); P(c, px + pw, py + ph - 1, f.skin);
  } else if (f.arm === 'up' || f.arm === 'flag') {
    const left = (f.side || 1) < 0;
    hand = armUp(left); armDown(!left);
  } else if (f.arm === 'v') {
    hand = armUp(true); armUp(false);
  } else { armDown(true); armDown(false); }
  const hx = x - (hw >> 1);
  R(c, hx, hy, hw, hd, f.back ? f.hair : f.skin);
  if (f.helmet) R(c, hx - (hw > 2 ? 1 : 0), hy - 1, hw + (hw > 2 ? 2 : 0), Math.max(2, Math.round(hd * 0.6)), f.helmet);
  else R(c, hx, hy, hw, Math.max(1, Math.round(hd * (f.back ? 1 : 0.34))), f.hair);
  if (f.rim) { R(c, x0 + tw - 1, ty + 1, 1, th - 1, f.rim); P(c, hx + hw - 1, hy + 1, f.rim); }
  return { hand, top: hy, x0, x1: x0 + tw };
}
/* 近景人群 */
function crowdBig(c, x0, x1, y, n, h0, h1, seed, tod, o, L) {
  const r = rng(seed), fp = folkPal(tod), items = [];
  for (let i = 0; i < n; i++) items.push({ x: x0 + r() * (x1 - x0), hh: h0 + r() * (h1 - h0), dy: Math.floor(r() * 3) });
  items.sort((a, b) => a.dy - b.dy);
  for (const it of items) {
    const back = r() < (o.back == null ? 0.6 : o.back), v = r(), sv = r();
    if (o.skip && o.skip(it.x)) continue;
    const f = { coat: pick(r, fp.cloth), legs: pick(r, fp.legs), skin: pick(r, fp.skin), hair: pick(r, fp.hair), back, arm: 'down', side: sv < 0.5 ? -1 : 1, rim: o.rim };
    if (!back && sv < 0.35) f.shirt = tint('#c8c8c0', tod);
    if (o.flags && v < o.flags) f.arm = 'flag';
    else if (v < (o.flags || 0) + (o.up || 0.07)) f.arm = r() < 0.3 ? 'v' : 'up';
    const g = figure(c, it.x, y + it.dy, it.hh, f);
    if (f.arm === 'flag' && g.hand) {
      const ph = Math.round(it.hh * 0.55), fw = Math.max(5, Math.round(it.hh * 0.42)), fh = Math.max(3, Math.round(it.hh * 0.28));
      R(c, g.hand.x, g.hand.y - ph, 1, ph + Math.round(it.hh * 0.3), fp.pole);
      L.flags.push({ x: g.hand.x + 1, y: g.hand.y - ph, k: (o.tri || r(), 'tri'), w: fw, h: fh, ph: r() * 6 });
    } else if (o.umb && r() < o.umb) {
      const uc = pick(r, fp.umb), uw = Math.max(3, Math.round(it.hh * 0.3)), uy = g.top - 2, ux = Math.round(it.x);
      R(c, ux - uw, uy, uw * 2 + 1, 1, uc); R(c, ux - uw + 1, uy - 1, uw * 2 - 1, 1, uc); R(c, ux - uw + 3, uy - 2, Math.max(1, uw * 2 - 5), 1, uc); R(c, ux, uy + 1, 1, 2, uc);
    }
  }
}

/* ---------------- 坦克（T-72 侧视） ---------------- */
/* cx 车体中心，yb 履带底，dir 1 朝右，s 缩放（s=1 车体 92px，炮管再伸出 36px） */
function tankBig(c, cx, yb, dir, s, tod, o) {
  o = o || {};
  const kk = o.dim || 1, T = col => shade(tint(col, tod), kk);
  const col = T('#555d3e'), lt = o.rim || T('#727a52'), dk = T('#353b25'), dk2 = T('#24281a'), trk = T('#1c1d18'), trk2 = T('#34352c'),
    whl = T('#2c3024'), hub = T('#4c523c'), gun = T('#464d33'), drum = T('#3e4232'), rub = T('#25271f'), wood = T('#4a3c2a');
  const L = 92, hx0 = cx - L * s / 2;
  const wx = lx => dir > 0 ? hx0 + lx * s : cx + L * s / 2 - lx * s;
  const rr = (lx, ly, lw, lh, cl) => {
    let a = wx(lx), b = wx(lx + lw); if (a > b) { const t = a; a = b; b = t; }
    const X0 = Math.round(a), X1 = Math.max(X0 + 1, Math.round(b)), Y0 = Math.round(yb + ly * s), Y1 = Math.max(Y0 + 1, Math.round(yb + (ly + lh) * s));
    R(c, X0, Y0, X1 - X0, Y1 - Y0, cl);
  };
  const pp = (pts, cl) => poly(c, pts.map(q => [wx(q[0]), yb + q[1] * s]), cl);
  const ee = (lx, ly, rad, cl) => fillEllipse(c, Math.round(wx(lx)), Math.round(yb + ly * s), Math.max(0.6, rad * s), Math.max(0.6, rad * s), cl);
  const ln = (a, b, cl) => line(c, wx(a[0]), yb + a[1] * s, wx(b[0]), yb + b[1] * s, cl);
  // 履带与负重轮
  rr(7, -13, L - 14, 13, trk); ee(7.5, -6.5, 6.5, trk); ee(L - 7.5, -7, 6.5, trk);
  for (let lx = 6; lx < L - 6; lx += 3) rr(lx, -1, 1, 1, trk2);
  for (let i = 0; i < 6; i++) { const lx = 15 + i * 12.6; ee(lx, -6, 5.2, whl); ee(lx, -6, 2.4, hub); if (s > 0.6) ee(lx, -6, 0.7, dk2); }
  ee(6.5, -7, 3.4, hub); ee(L - 7, -8, 3, hub);
  // 车体
  pp([[2, -22], [L - 22, -22], [L - 2, -16], [L - 2, -12], [2, -12]], col);
  rr(2, -22, L - 24, 1, lt); ln([L - 22, -22], [L - 2, -16], lt);
  rr(1, -22, 2, 10, dk);
  rr(3, -17, L - 10, 6, rub); rr(3, -17, L - 10, 1, dk);
  if (s > 0.5) for (let lx = 12; lx < L - 8; lx += 9) rr(lx, -16, 1, 5, dk2);
  // 后部油桶、原木、工具箱
  rr(2, -27, 10, 5, drum); rr(13, -27, 10, 5, drum); rr(2, -27, 21, 1, lt);
  if (s > 0.5) { rr(6, -27, 1, 5, dk); rr(17, -27, 1, 5, dk); }
  rr(1, -30, 22, 2.4, wood);
  rr(26, -24, 10, 2, dk); rr(64, -24, 6, 2, dk);
  // 炮塔
  pp([[22, -22], [23, -28], [29, -32], [50, -32], [57, -29], [63, -24], [63, -22]], col);
  rr(29, -32, 21, 1, lt); ln([50, -32], [57, -29], lt); ln([57, -29], [63, -24], lt);
  rr(22, -23, 41, 1, dk);
  rr(17, -29, 6, 6, dk); rr(17, -29, 6, 1, col);
  rr(25, -31, 14, 1.4, T('#3a3e2c'));
  rr(31, -35, 9, 3, col); rr(31, -35, 9, 1, lt); rr(32, -36, 6, 1, dk);
  rr(38, -37.5, 11, 1, dk2); rr(37, -38, 2, 2, dk2);
  rr(48, -34, 4, 2, dk);
  rr(57, -33, 4, 3, dk); rr(60, -32, 1, 1, T('#8a9070'));
  // 火炮
  rr(61, -28.5, 4, 6, dk);
  rr(64, -27.5, 30, 3, gun); rr(94, -27.2, 34, 2.2, gun);
  rr(84, -28.5, 8, 4.4, gun); rr(84, -28.5, 8, 1, lt);
  rr(64, -27.5, 20, 1, lt); rr(92, -27.2, 36, 1, shade(gun, 1.15));
  rr(76, -27.5, 1, 3, dk); rr(103, -27.2, 1, 2.2, dk); rr(115, -27.2, 1, 2.2, dk);
  rr(126, -27.6, 2.5, 2.8, gun);
  // 天线
  const ax = Math.round(wx(24.5)), ay = Math.round(yb - 64 * s);
  R(c, ax, ay, 1, Math.round(yb - 31 * s) - ay, T('#80807a'));
  // 编号
  if (o.num) {
    const ds = s >= 1.6 ? 2 : 1, nw = String(o.num).length * 4 * ds - ds;
    const mx = Math.round((wx(30) + wx(48)) / 2 - nw / 2);
    digits(c, mx, Math.round(yb - 29.5 * s), o.num, T('#d8d6c8'), ds);
  }
  const srt = (a, b) => [Math.round(Math.min(wx(a), wx(b))), Math.round(Math.max(wx(a), wx(b)))];
  return { deckY: Math.round(yb - 22 * s), turY: Math.round(yb - 32 * s), rear: srt(2, 22), front: srt(63, L - 22), tur: srt(29, 50), hatch: Math.round(wx(35.5)), ax, ay, x0: Math.round(Math.min(wx(0), wx(L))), x1: Math.round(Math.max(wx(0), wx(L))) };
}

/* ---------------- 街垒 ---------------- */
function trolley(c, x, y, len, sc, tod) {
  const T = col => tint(col, tod);
  const body = T('#c8ccc8'), roof = T('#aeb2ae'), stripe = T('#2a4a98'), glass =  /* 蓝白相间的车身，和隧道里那辆、和事件文字一致 */ tod === 'night' ? '#0c1016' : T('#3a4450'), dk = T('#5a5446'), wheel = T('#141418');
  const bh = Math.max(5, Math.round(9 * sc)), x0 = Math.round(x), yb = Math.round(y - 2 * sc);
  R(c, x0, yb - bh, len, bh, body); R(c, x0 + 1, yb - bh - 1, len - 2, 1, roof);
  const wy = yb - bh + Math.max(1, Math.round(2 * sc)), wh = Math.max(2, Math.round(3 * sc)), wp = Math.max(3, Math.round(5 * sc));
  for (let i = x0 + 2; i + wp - 1 < x0 + len - 1; i += wp) R(c, i, wy, wp - 1, wh, glass);
  R(c, x0, wy + wh + 1, len, Math.max(1, Math.round(sc)), stripe);
  R(c, x0, yb - 1, len, 1, dk); R(c, x0 + len - 1, yb - bh, 1, bh, dk);
  const wr = Math.max(1.2, 2 * sc);
  fillEllipse(c, x0 + Math.round(len * 0.2), yb, wr, wr, wheel); fillEllipse(c, x0 + Math.round(len * 0.78), yb, wr, wr, wheel);
  const pc = T('#3a3a3a');
  R(c, x0 + Math.round(len * 0.45), yb - bh - 2, Math.max(2, Math.round(7 * sc)), 1, dk);
  line(c, x0 + Math.round(len * 0.5), yb - bh - 2, x0 + Math.round(len * 0.08), yb - bh - Math.round(8 * sc), pc);
  line(c, x0 + Math.round(len * 0.56), yb - bh - 2, x0 + Math.round(len * 0.16), yb - bh - Math.round(9 * sc), pc);
}
function barricade(c, x0, x1, y, sc, tod, seed, o) {
  const r = rng(seed), T = col => tint(col, tod), gap = o.gap;
  const conc = T('#7a7874'), concD = T('#58565a'), concL = T('#9a9892'), wood = T('#5c4432'), woodD = T('#3a2a20'), metal = T('#4a4e56'), rust = T('#6e4a30'), dark = T('#2a2826'), dark2 = T('#3a3634');
  const inGap = x => gap && x >= gap[0] && x < gap[1];
  (o.buses || []).forEach(b => trolley(c, b[0], y - Math.round(2 * sc), b[1], sc, tod));
  for (let x = Math.round(x0); x < x1; x++) {
    if (inGap(x)) continue;
    const hg = Math.round((1.5 + 2.5 * (Math.sin(x * 0.23 + seed) * 0.5 + 0.5) + r() * 2) * sc);
    R(c, x, y - hg, 1, hg, r() < 0.5 ? dark : dark2);
  }
  let x = Math.round(x0);
  while (x < x1) {
    if (inGap(x + 4)) { x = gap[1] + 1; continue; }
    const v = r();
    if (v < 0.3) {
      const bw = Math.round((5 + r() * 4) * sc), bh = Math.max(2, Math.round((3 + r() * 2) * sc)), yy = y - bh - Math.round(r() * 2 * sc);
      R(c, x, yy, bw, bh, conc); R(c, x, yy, bw, 1, concL); R(c, x + bw - 1, yy, 1, bh, concD);
      x += bw + Math.floor(r() * 2);
    } else if (v < 0.45) {
      const bw = Math.round((8 + r() * 4) * sc), yy = y - Math.round((2 + r() * 3) * sc);
      R(c, x, yy - Math.round(2 * sc), bw, 1, wood); R(c, x, yy, bw, 1, wood); R(c, x + 1, yy + 1, 1, Math.round(2 * sc), woodD); R(c, x + bw - 2, yy + 1, 1, Math.round(2 * sc), woodD);
      x += bw;
    } else if (v < 0.75) {
      const n = 3 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { const bw = Math.round((2 + r() * 5) * sc), bh = Math.max(1, Math.round((1 + r() * 3) * sc)); R(c, x + Math.round(r() * 6 * sc), y - Math.round((2 + r() * 6) * sc), bw, bh, pick(r, [wood, metal, conc, woodD, dark2, rust])); }
      x += Math.round((5 + r() * 5) * sc);
    } else {
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const bx = x + Math.round(r() * 5 * sc), by = y - Math.round((2 + r() * 3) * sc), ln = (5 + r() * 6) * sc, a = -Math.PI / 2 + (r() - 0.5) * 1.6; line(c, bx, by, bx + Math.cos(a) * ln, by + Math.sin(a) * ln, rust); }
      x += Math.round((4 + r() * 4) * sc);
    }
  }
  (o.flagsAt || []).forEach(fx => { const fp = folkPal(tod); R(c, fx, y - Math.round(16 * sc), 1, Math.round(14 * sc), fp.pole); o.L.flags.push({ x: fx + 1, y: y - Math.round(16 * sc), k: 'tri', w: Math.max(5, Math.round(7 * sc)), h: Math.max(3, Math.round(5 * sc)), ph: fx }); });
}
function lamp(c, x, y, hh, tod) {
  const pc = tint('#5a5a58', tod);
  if (tod === 'night' || tod === 'dusk') glow(c, x, y - hh + 2, 6, 5, '#e8b060', 0.07);
  R(c, x, y - hh, 1, hh, pc); R(c, x - 2, y - hh, 5, 1, pc);
  const on = tod === 'night' || tod === 'dusk';
  P(c, x - 2, y - hh + 1, on ? '#f8d890' : pc); P(c, x + 2, y - hh + 1, on ? '#f8d890' : pc);
}
function fireBase(c, f, tod) {
  glow(c, f.x, f.y, f.sz * 5, f.sz * 1.5, '#f09030', tod === 'day' ? 0.05 : 0.09);
  R(c, f.x - f.sz, f.y - 1, f.sz * 2, 1, '#2a1a10'); R(c, f.x - f.sz + 1, f.y, f.sz * 2 - 2, 1, '#1a120c');
  P(c, f.x - f.sz - 1, f.y - 2, '#3a2416'); P(c, f.x + f.sz, f.y - 2, '#3a2416');
}

/* ---------------- 动画层 ---------------- */
function drawBeams(c, L, t) {
  if (!L.top || !L.beams.length) return;
  const top = L.top, W = L.w;
  c.fillStyle = '#c4d0ee';
  for (const b of L.beams) {
    const a = b.a + b.amp * Math.sin(t * b.sp + b.ph);
    for (let pass = 0; pass < 2; pass++) {
      const spr = pass ? b.spread * 0.4 : b.spread, tl = Math.tan(a - spr), tr = Math.tan(a + spr);
      for (let y = Math.min(b.oy, L.yH - 1); y >= 0; y--) {
        const d = b.oy - y;
        const x0 = Math.max(0, Math.round(b.ox + d * tl)), x1 = Math.min(W - 1, Math.round(b.ox + d * tr));
        if (x1 < x0) continue;
        c.globalAlpha = b.al * (pass ? 0.9 : 0.55) * (0.45 + 0.55 * y / b.oy);
        let run = -1;
        for (let x = x0; x <= x1 + 1; x++) {
          const ok = x <= x1 && y < top[x];
          if (ok && run < 0) run = x;
          else if (!ok && run >= 0) { c.fillRect(run, y, x - run, 1); run = -1; }
        }
      }
    }
  }
  c.globalAlpha = 1;
}
function drawSmoke(c, L, t) {
  for (const s of L.smoke) {
    for (let i = 0; i < s.n; i++) {
      const a = (t * s.sp + i / s.n) % 1, y = s.y - a * s.hgt;
      const x = s.x + a * a * s.drift + Math.sin(t * 0.7 + i * 1.7) * 2 * a, rad = 1.5 + a * s.rad;
      c.globalAlpha = 0.6 * (1 - a) + 0.12;
      fillEllipse(c, Math.round(x), Math.round(y), rad, rad * 0.8, a < 0.1 ? '#6a3418' : i % 3 ? s.c0 : s.c1);
    }
  }
  c.globalAlpha = 1;
}
function animCommon(c, w, h, t, o, L) {
  drawBeams(c, L, t);
  if (L.smoke.length) drawSmoke(c, L, t);
  for (const f of L.flick) if (Math.sin(t * f.sp + f.ph) > 0.82) { R(c, f.x, f.y, f.w, f.h, f.a); R(c, f.x, f.y, f.w, 1, f.b); }
  for (const b of L.burn) { const v = Math.sin(t * 9 + b.ph) + Math.sin(t * 23 + b.ph * 3) * 0.5; R(c, b.x, b.y, 2, 2, v > 0.6 ? '#f8d050' : v > -0.3 ? '#f09030' : '#a03018'); }
  // 楼顶的旗：苏联和俄罗斯联邦（РСФСР）国旗的比例是 1:2，三色旗是 2:3
  if (L.pole) { const tri = o.flag === 'tri'; flagD(c, L.pole.x + 1, L.pole.y, o.flag || 'rsfsr', t, tri ? L.pole.w || 9 : (L.pole.w ? L.pole.w + 2 : 12), L.pole.h || 6, L.pdim || 1); }
  if (L.water) {
    const W = L.water;
    c.fillStyle = W.col;
    for (let i = 0; i < W.n; i++) {
      const y = W.y0 + 1 + ((i * 7) % Math.max(1, W.y1 - W.y0 - 1)), len = 2 + (i % 4) * 2;
      const x = Math.round(((i * 53.7 + t * (3 + (i % 3) * 2)) % (w + 20)) - 10);
      c.fillRect(x, y, len, 1);
    }
  }
  for (const f of L.fires) AH.fire(c, f.x, f.y, t, f.sz);
  for (const f of L.flags) flagD(c, f.x, f.y, f.k, t + f.ph, f.w, f.h, L.fdim || 1);
  if (L.rain) {
    AH.rain(c, w, h, t, L.rain, L.rainCol);
    c.fillStyle = '#5a6278';
    const s = Math.floor(t * 12);
    for (let i = 0; i < 10; i++) { const q = ((s + i * 7) * 2654435761) >>> 0; const x = q % w, y = L.yG + 4 + ((q >>> 12) % Math.max(1, h - L.yG - 4)); c.fillRect(x - 1, y, 3, 1); }
  }
  if (L.flash) {
    const fz = L.flash;
    for (let i = 0; i < 3; i++) {
      const slot = Math.floor(t * 7) + i * 131, q = ((slot * 2654435761) ^ (slot >>> 3)) >>> 0;
      if ((q % 100) > 9) continue;
      const x = fz.x0 + (q >>> 8) % (fz.x1 - fz.x0), y = fz.y0 + (q >>> 16) % (fz.y1 - fz.y0);
      c.globalAlpha = 0.25; fillEllipse(c, x, y, 4, 3, '#ffffff'); c.globalAlpha = 1;
      R(c, x - 3, y, 7, 1, '#f4f4ff'); R(c, x, y - 3, 1, 7, '#f4f4ff'); R(c, x - 1, y - 1, 3, 3, '#ffffff');
    }
  }
}

/* ---------------- 场景：wh ---------------- */
const CROWD = [[], [[6, 0.1, 0.9], [26, 0.07, 1.1]], [[6, 0.32, 0.9], [20, 0.22, 1.0], [36, 0.18, 1.15]], [[5, 0.55, 0.85], [16, 0.45, 0.95], [28, 0.42, 1.05], [42, 0.36, 1.2]]];
const WH = {
  base(c, w, h, o) {
    const tod = todOf(o), L = newLay(w, h, o);
    const narrow = w < 240, wet = !!o.rain;
    const yG = Math.round(h * 0.7), BW = Math.round(w * (narrow ? 0.9 : 0.64)), cx = Math.round(w * (narrow ? 0.5 : 0.55));
    L.yH = yG; L.yG = yG;
    drawSky(c, w, yG + 1, tod, 7, { overcast: wet || o.smoke, clouds: wet ? 8 : 5 });
    const sky0 = o.search && (tod === 'night' || tod === 'dusk') ? c.getImageData(0, 0, w, yG) : null; // 探照灯只在天黑以后亮
    // 远景照 1991 年 8 月 19 日从乌克兰饭店拍的照片：白宫右边紧挨着经互会大楼（离得近，看上去和白宫差不多高）；左边没有高楼——乌克兰饭店在河对岸、观者身后
    skyline(c, w, yG, tod, 21, { cmX: Math.round(w * (narrow ? 0.99 : 0.965)), cmS: narrow ? 0.95 : 1.25, lit: o.smoke ? 0.4 : 1 });
    ground(c, w, h, yG, tod, wet);
    const G = drawWH(c, cx, yG, BW, tod, o, L, 11);
    if (narrow && L.pole) { L.pole.w = 8; L.pole.h = 5; }
    if (o.balloon) {
      // 阻塞气球：8 月 20 日白宫上空拴着一只气球，下面挂着三色旗，防直升机机降（ABC、美联社当天的录像里都有）
      const bx = Math.round(G.tx1 + (G.bx1 - G.tx1) * 0.45), by = Math.max(9, G.yT - 16), bc = tint('#c4c6c8', tod), bd = tint('#8e9296', tod);
      line(c, bx, by + 3, Math.round(G.tx1 - 6), G.yT, tint('#6a6c70', tod));
      fillEllipse(c, bx, by, 5, 2, bc); R(c, bx - 4, by + 1, 9, 1, bd); R(c, bx + 4, by - 2, 2, 1, bc); R(c, bx + 4, by + 2, 2, 1, bd); P(c, bx - 5, by, bc);
      L.flags.push({ x: bx - 2, y: by + 5, k: 'tri', w: 5, h: 3, ph: 2.2 }); R(c, bx - 3, by + 3, 1, 6, tint('#6a6c70', tod));
    }
    L.fdim = FDIM[tod]; L.pdim = Math.min(1, FDIM[tod] + 0.2);
    const lv = clamp(o.crowd | 0, 0, 4), nt = clamp(o.tanks | 0, 0, 3);
    // 空场时：前景是莫斯科河与花岗岩护墙
    if (lv === 0 && !nt && !o.barricade) {
      const yR = h - 20, S = SKY[tod];
      R(c, 0, yR - 4, w, 1, tint('#58565a', tod));
      R(c, 0, yR - 3, w, 3, tint('#7a7470', tod)); R(c, 0, yR - 3, w, 1, tint('#9a948c', tod)); R(c, 0, yR, w, 1, tint('#3a3638', tod));
      for (let x = 4; x < w; x += 16) R(c, x, yR - 3, 1, 3, tint('#5a5652', tod));
      const wa = mix(S[S.length - 1], '#141c2a', 0.62), wb = mix(S[1], '#0c1018', 0.5), wl = mix(S[S.length - 1], '#3a4250', 0.45);
      grad(c, 0, yR + 1, w, h - yR - 1, [wa, wb]);
      const rr = rng(5);
      for (let i = 0; i < w * 0.18; i++) { const x = Math.floor(rr() * w), y = yR + 2 + Math.floor(rr() * (h - yR - 2)); R(c, x, y, 2 + Math.floor(rr() * 5), 1, wl); }
      L.water = { y0: yR + 1, y1: h, n: 12, col: wl };
      // 滨河街车道
      const asp = tint('#3a3a3e', tod);
      R(c, 0, yR - 15, w, 10, asp); R(c, 0, yR - 15, w, 1, tint('#5a5a5c', tod)); R(c, 0, yR - 5, w, 1, tint('#2a2a2e', tod));
      for (let x = 2; x < w; x += 10) R(c, x, yR - 10, 5, 1, tint('#8a8a84', tod));
      [Math.round(w * 0.18), Math.round(w * 0.82)].forEach(x => lamp(c, x, yR - 4, 14, tod));
    }
    if (sky0) {
      L.top = topMask(c, sky0, w, yG);
      L.beams = [
        { ox: Math.round(w * 0.06), oy: yG, a: 0.32, amp: 0.28, sp: 0.31, ph: 0, spread: 0.035, al: 0.16 },
        { ox: Math.round(w * 0.94), oy: yG, a: -0.3, amp: 0.3, sp: 0.27, ph: 2.1, spread: 0.035, al: 0.16 },
        { ox: Math.round(w * 0.38), oy: yG, a: 0.05, amp: 0.45, sp: 0.19, ph: 4.2, spread: 0.03, al: 0.12 },
      ];
    }
    if (wet) { reflect(c, w, yG, Math.min(34, (L.water ? L.water.y0 - 6 : h) - yG - 5), 0.3); L.rain = Math.round(w * h / 240); L.rainCol = 'rgba(160,178,210,0.32)'; }
    // 篝火
    const FI = o.fires >= 2 ? [[-0.36, 22, 5], [0.31, 20, 5], [-0.06, 35, 6], [0.47, 30, 4]] : o.fires >= 1 ? [[-0.36, 22, 4], [0.31, 20, 4]] : [];
    for (const f of FI) { const F = { x: clamp(Math.round(cx + f[0] * BW), 8, w - 8), y: yG + f[1], sz: narrow ? Math.max(3, f[2] - 1) : f[2] }; L.fires.push(F); fireBase(c, F, tod); }
    const holes = L.fires.map(f => ({ x: f.x, y: f.y, r: f.sz * 1.8 }));
    // 坦克、装甲车前面不站人：不然人多的时候（集会）它们整个被人群盖住
    const TK = [{ x: -0.3, y: 31, d: 1 }, { x: 0.3, y: 33, d: -1 }, { x: 0.02, y: 45, d: 1 }];
    const ts = narrow ? 0.34 : 0.42, nb = clamp(o.bmd | 0, 0, 3);
    for (let i = 0; i < Math.max(nt, nb); i++) holes.push({ x: Math.round(cx + TK[i].x * BW), y: yG + TK[i].y, r: Math.round(45 * ts) + 3 });
    // 按深度排序的绘制操作
    const ops = [];
    const umb = wet ? 0.16 : 0, fl = o.flags ? 0.04 : lv >= 2 ? 0.012 : 0;
    const bo = { flags: fl, umb, holes, lights: L.fires };
    if (lv === 4) {
      for (let dy = 4, i = 0; yG + dy < h + 8; dy += 4, i++) { const yy = yG + dy, sc = 0.8 + 0.85 * dy / (h - yG); ops.push({ y: yy, f: () => band(c, -2, w + 2, yy, 0.95, sc, 100 + i, tod, bo, L) }); }
    } else if (lv > 0) {
      CROWD[lv].forEach((b, i) => {
        const yy = yG + b[0];
        ops.push({ y: yy - 2, f: () => band(c, -2, w + 2, yy - 2, b[1] * 0.6, b[2] * 0.95, 200 + i, tod, bo, L) });
        ops.push({ y: yy, f: () => band(c, -2, w + 2, yy, b[1], b[2], 300 + i, tod, bo, L) });
      });
    }
    if (o.barricade) {
      const yB = yG + 14, sc = narrow ? 0.75 : 0.9, gap = [G.cx - (G.PW >> 1) + 2, G.cx + (G.PW >> 1) - 2];
      const buses = narrow ? [[Math.round(w * 0.04), 30]] : [[Math.round(G.bx0 + G.WW * 0.2), 34], [Math.round(G.bx1 - G.WW * 2.6), 28]];
      buses.forEach(b => holes.push({ x: b[0] + (b[1] >> 1), y: yB, r: (b[1] >> 1) + 2 })); // 路障里的无轨电车前面也留出来
      ops.push({ y: yB, f: () => barricade(c, 0, w, yB, sc, tod, 41, { gap, buses, flagsAt: o.flags || lv >= 2 ? [Math.round(G.bx0 + G.WW * 2.2), Math.round(G.bx1 - G.WW * 0.5)] : [], L }) });
    }
    if (tod !== 'day' || !o.barricade) {
      [G.bx0 - 6, G.px0 - 10, G.px1 + 10, G.bx1 + 6].forEach(x => { if (x > 2 && x < w - 2) ops.push({ y: yG + 9, f: () => lamp(c, x, yG + 9, 13, tod) }); });
    }
    // bmd：空降兵的伞兵战车（列别德的那个营没有坦克），用步兵战车的侧影
    for (let i = 0; i < nb; i++) {
      const tk = TK[i], tx = Math.round(cx + tk.x * BW), ty = yG + tk.y;
      ops.push({ y: ty, f: () => { if (AH.bmp) AH.bmp(c, tx, ty, tk.d, narrow ? 1.15 : 1.35, tint('#56623e', tod)); } });
    }
    for (let i = 0; i < nt; i++) {
      const tk = TK[i], tx = Math.round(cx + tk.x * BW), ty = yG + tk.y;
      ops.push({ y: ty, f: () => { const R0 = tankBig(c, tx, ty, tk.d, ts, tod, {}); if (o.flags || o.flag === 'tri') L.flags.push({ x: R0.ax + 1, y: R0.ay, k: 'tri', w: 5, h: 3, ph: i }); } });
    }
    ops.sort((a, b) => a.y - b.y).forEach(op => op.f());
  },
  anim(c, w, h, t, o) { const L = getLay(WH, w, h, o); if (L) animCommon(c, w, h, t, o, L); },
};

/* ---------------- 场景：title ---------------- */
const TITLE = {
  base(c, w, h, o) {
    const tod = o.tod && TODS[o.tod] ? o.tod : 'night', L = newLay(w, h, o);
    const narrow = w < 240;
    const yG = Math.round(h * 0.68), BW = Math.round(w * (narrow ? 0.86 : 0.56)), cx = Math.round(w * (narrow ? 0.54 : 0.665));
    L.yH = yG; L.yG = yG;
    drawSky(c, w, yG + 1, tod, 3, { overcast: true, clouds: 7, cloudLow: true });
    // 地平线上方的暖色雾光（篝火、城市）
    glow(c, cx + BW * 0.1, yG, BW * 0.8, 30, '#a05030', 0.045);
    const sky0 = c.getImageData(0, 0, w, yG);
    skyline(c, w, yG, tod, 33, { cmX: Math.round(w * 1.0), cmS: narrow ? 0.9 : 1.15, lit: 0.8 });
    ground(c, w, h, yG, tod, true);
    const G = drawWH(c, cx, yG, BW, tod, { pLit: 0.45 }, L, 5);
    L.top = topMask(c, sky0, w, yG);
    L.fdim = 0.6; L.pdim = 0.8;
    L.beams = narrow ? [
      { ox: Math.round(w * 0.3), oy: yG, a: 0.28, amp: 0.2, sp: 0.33, ph: 0, spread: 0.035, al: 0.14 },
      { ox: Math.round(w * 0.95), oy: yG, a: -0.3, amp: 0.22, sp: 0.26, ph: 2, spread: 0.035, al: 0.14 },
    ] : [
      { ox: Math.round(w * 0.42), oy: yG, a: 0.32, amp: 0.15, sp: 0.33, ph: 0, spread: 0.032, al: 0.14 },
      { ox: Math.round(w * 0.86), oy: yG, a: -0.24, amp: 0.24, sp: 0.27, ph: 2, spread: 0.035, al: 0.15 },
      { ox: Math.round(w * 1.02), oy: yG - 4, a: -0.62, amp: 0.2, sp: 0.21, ph: 4, spread: 0.03, al: 0.12 },
    ];
    reflect(c, w, yG, Math.min(30, h - yG - 5), 0.28);
    L.rain = Math.round(w * h / 520); L.rainCol = 'rgba(150,168,205,0.26)';
    const FI = narrow ? [[0.66, 24, 5], [0.93, 33, 4]] : [[0.36, 24, 5], [0.82, 22, 6], [0.965, 38, 5]];
    for (const f of FI) { const F = { x: Math.round(w * f[0]), y: yG + f[1], sz: f[2] }; L.fires.push(F); fireBase(c, F, tod); }
    const holes = L.fires.map(f => ({ x: f.x, y: f.y, r: f.sz * 1.8 }));
    const bo = { flags: 0.025, umb: 0.2, holes, lights: L.fires };
    // 大坦克：宽画面里放在中间偏右、炮口朝左——左下角是标题菜单，原来坦克和车上的人全被菜单和暗角盖住了
    const ts = narrow ? 0.5 : 0.8, tdir = narrow ? 1 : -1, tx = Math.round(w * (narrow ? 0.3 : 0.6)), ty = h - 2;
    const tL = Math.round(tx - 46 * ts - 4), tR = Math.round(tx + 46 * ts + 4), tDeck = ty - Math.round(22 * ts);
    const xl = Math.round(w * (narrow ? 0.05 : 0.3));
    const ops = [];
    [[3, 0.75, 0.8], [7, 0.75, 0.85], [11, 0.7, 0.9], [20, 0.65, 0.95], [25, 0.6, 1.0], [31, 0.6, 1.05], [38, 0.55, 1.12], [46, 0.5, 1.2], [55, 0.45, 1.3]].forEach((b, i) => {
      const yy = yG + b[0], x0 = narrow ? (i < 4 ? xl - 20 + i * 2 : tR + (i - 4) * 4) : xl - 20 + Math.min(i, 4) * 2;
      // 站在坦克车体前后那几排：绕开坦克（更靠后的几排从车后面露出头来）
      const segs = !narrow && yy > tDeck - 4 ? [[x0, tL - (i - 5) * 3], [tR + (i - 5) * 3, w + 2]] : [[x0, w + 2]];
      segs.forEach((sg, j) => { if (sg[1] - sg[0] > 6) ops.push({ y: yy, f: () => band(c, sg[0], sg[1], yy, b[1], b[2], 500 + i + j * 40, tod, bo, L) }); });
      if (!narrow && i < 4) ops.push({ y: yy, f: () => band(c, -2, xl - 10, yy, 0.16, b[2], 600 + i, tod, bo, L) });
    });
    const yB = yG + 16;
    ops.push({ y: yB, f: () => barricade(c, narrow ? 0 : Math.round(w * 0.26), w, yB, narrow ? 0.75 : 0.9, tod, 47, { gap: [G.cx - (G.PW >> 1) + 3, G.cx + (G.PW >> 1) - 3], buses: narrow ? [] : [[Math.round(w * 0.33), 34], [Math.round(G.bx1 - 30), 30]], flagsAt: [Math.round(G.bx0 + 18), Math.round(G.bx1 - 6)], L }) });
    [G.px0 - 10, G.px1 + 10].forEach(x => ops.push({ y: yG + 9, f: () => lamp(c, x, yG + 9, 13, tod) }));
    // 大坦克（暗，篝火的暖色轮廓光），车上坐着、站着守夜的人
    ops.push({ y: h + 50, f: () => {
      const rim = '#6a4c34';
      const T = tankBig(c, tx, ty, tdir, ts, tod, { dim: 1.35, rim });
      L.flags.push({ x: T.ax + 1, y: T.ay, k: 'tri', w: Math.round(13 * ts), h: Math.round(9 * ts), ph: 0.5 });
      const fp = folkPal(tod), sil = shade(fp.cloth[1], 0.9), hd = shade(fp.hair[0], 0.9), sk = shade(fp.skin[3], 0.8), rimP = '#5a4030';
      const H0 = Math.round(22 * ts);
      const at = (rg, off) => (tdir > 0 ? rg[0] + Math.round(off * ts) : rg[1] - Math.round(off * ts)); // 从车尾一侧量起，坦克掉头时跟着镜像
      figure(c, at(T.rear, 5), T.deckY - Math.round(5 * ts), H0, { coat: sil, legs: shade(sil, 0.8), skin: sk, hair: hd, sit: -tdir, back: true, rim: rimP });
      figure(c, at(T.rear, 15), T.deckY - Math.round(5 * ts), H0, { coat: shade(fp.cloth[2], 0.8), legs: shade(sil, 0.8), skin: sk, hair: hd, sit: tdir, back: false, rim: rimP });
      const uc = fp.umb[0], ux = at(T.rear, 15), uy = T.deckY - Math.round(5 * ts) - H0 - 2, uw = Math.round(8 * ts);
      R(c, ux - uw, uy, uw * 2 + 1, 1, uc); R(c, ux - uw + 1, uy - 1, uw * 2 - 1, 1, uc); R(c, ux - uw + 3, uy - 2, uw * 2 - 5, 1, uc); R(c, ux, uy + 1, 1, 4, uc);
      figure(c, at(T.tur, 8), T.turY, Math.round(24 * ts), { coat: shade(fp.cloth[0], 0.8), legs: shade(sil, 0.8), skin: sk, hair: hd, arm: 'up', side: tdir, back: false, rim: rimP });
      figure(c, at(T.tur, 19), T.turY + 1, H0, { coat: shade(fp.cloth[4], 0.8), legs: shade(sil, 0.8), skin: sk, hair: hd, sit: tdir, back: false, rim: rimP });
      figure(c, at(T.front, 4), T.deckY, Math.round(22 * ts), { coat: shade(fp.cloth[5], 0.8), legs: shade(sil, 0.8), skin: sk, hair: hd, sit: tdir, rim: rimP });
    } });
    ops.sort((a, b) => a.y - b.y).forEach(op => op.f());
  },
  anim(c, w, h, t, o) { const L = getLay(TITLE, w, h, o); if (L) animCommon(c, w, h, t, o, L); },
};

/* ---------------- 场景：tank（近景白宫 + 110 号坦克） ----------------
   背景照 1991 年 8 月 19 日叶利钦登上坦克的那几张照片：人群里往上看，
   上面是塔楼（密排的窗、两端圆角、顶上的竖肋和小钟楼），下面是裙楼的檐口、圆形的金色徽章和通高的深色长窗。 */
function whClose(c, w, h, yGb, tod, z, L) {
  const p = PAL[tod], S = SKY[tod], r = rng(77), cx = Math.round(w / 2);
  const Z = v => Math.max(1, Math.round(v * z));
  const pl = p.pLit * 0.8, litc = () => pick(r, LIT);
  const yPc = yGb - Z(46);                                  // 裙楼檐口
  drawSky(c, w, yPc + 2, tod, 9, { clouds: 2 });
  const G = GROUND[tod];
  grad(c, 0, yGb, w, h - yGb, [mix(G, S[S.length - 1], 0.2), G, shade(G, 0.8)]);
  /* 塔楼：退在裙楼后面 */
  let TW = Math.round(240 * z); TW += TW & 1;
  const t0 = cx - TW / 2, t1 = t0 + TW, CR = Z(24), yT = Math.max(8, yPc - Z(52)), CH = Z(11);
  const edge = x => { const dl = x - t0, dr = t1 - 1 - x; return dl < CR ? -(1 - dl / CR) : dr < CR ? 1 - dr / CR : 0; };
  const lum = u => (u < 0 ? 1 - 0.16 * u * u : 1 - 0.45 * Math.pow(u, 1.5));
  for (let x = Math.max(0, t0); x < Math.min(w, t1); x++) R(c, x, yT, 1, yPc - yT, shade(p.mull, lum(edge(x))));
  const fp = Math.max(4, Z(6)), gh = Math.max(2, Z(4)), wp = Math.max(4, Z(6)), gw = wp - Math.max(1, Z(2));
  for (let y = yT + CH; y < yPc; y += fp) {
    for (let x = Math.max(0, t0); x < Math.min(w, t1); x++) R(c, x, y + gh, 1, fp - gh, shade(p.wall, lum(edge(x))));
    for (let x = t0 + CR; x + gw <= t1 - CR; x += wp) { const lit = r() < pl ? litc() : null; R(c, x, y, gw, gh, lit || p.win); R(c, x, y, gw, 1, lit ? shade(lit, 1.08) : p.win2); }
    for (const sd of [-1, 1]) for (let i = 2; i < CR; i += Math.max(3, wp - 2)) {                       // 圆角上的窗越来越窄
      const x = sd < 0 ? t0 + i : t1 - 2 - i, u = edge(x), ww = Math.max(1, Math.round(gw * (1 - Math.abs(u) * 0.7)));
      R(c, x, y, ww, gh, shade(p.win, 0.8 + 0.2 * lum(u)));
    }
  }
  for (let x = Math.max(0, t0); x < Math.min(w, t1); x++) {                                             // 冠：密排竖肋
    const f = lum(edge(x)), odd = Math.floor((x - t0) / Math.max(1, Z(1.5))) & 1;
    R(c, x, yT + 2, 1, CH - 3, shade(odd ? p.lt : p.dk, f)); R(c, x, yT, 1, 2, shade(p.lt, f * 1.06)); R(c, x, yT + CH - 1, 1, 1, shade(p.dk, f));
  }
  // 小钟楼（上半截出画）
  const cw = Z(22), ch = Math.min(yT - 1, Z(16)), q0 = cx - (cw >> 1);
  R(c, q0, yT - ch, cw, ch, p.wall); R(c, q0, yT - ch, 2, ch, p.lt); R(c, q0 + cw - 3, yT - ch, 3, ch, p.side); R(c, q0 - 1, yT - 1, cw + 2, 1, p.dk);
  if (ch >= 8) { fillEllipse(c, cx, yT - Math.round(ch * 0.5), Z(4), Z(4), tint('#c8a84a', tod)); fillEllipse(c, cx, yT - Math.round(ch * 0.5), Math.max(1, Z(2.6)), Math.max(1, Z(2.6)), tint('#e8dcae', tod)); P(c, cx, yT - Math.round(ch * 0.5), '#2a2420'); P(c, cx, yT - Math.round(ch * 0.5) - 1, '#2a2420'); }
  /* 裙楼：檐口、女儿墙上的金色圆徽、通高的长窗 */
  const cz = Z(4), at = Z(11);
  R(c, 0, yPc, w, yGb - yPc, p.lt);
  R(c, 0, yPc, w, 1, shade(p.lt, 1.1)); R(c, 0, yPc + cz - 1, w, 1, p.dk);
  for (let x = 1; x < w; x += Math.max(2, Z(3))) R(c, x, yPc + 1, Math.max(1, Z(1.4)), Math.max(1, cz - 2), p.wall);  // 檐口下的齿
  const pier = Z(6), glass = Z(11), pitch = pier + glass, gy0 = yPc + cz + at, gy1 = yGb - Z(3);
  const x00 = cx - (pier >> 1) - Math.ceil(cx / pitch) * pitch;
  R(c, 0, gy0 - 1, w, 1, p.wall);
  const frame = tint('#6a5236', tod);
  for (let x = x00, b = 0; x < w; x += pitch, b++) {
    const gx = x + pier;
    R(c, gx, gy0, glass, gy1 - gy0, p.win); R(c, gx, gy0, glass, 1, p.win2);
    for (let y = gy0 + Z(6); y < gy1 - 1; y += Z(6)) {                                                   // 一层层的楼板、窗棂
      if (r() < pl) { const lc = litc(); R(c, gx, y - Z(5), glass, Z(5), lc); }
      R(c, gx, y, glass, 1, frame);
    }
    R(c, gx + (glass >> 1), gy0, 1, gy1 - gy0, frame); R(c, gx, gy0, 1, gy1 - gy0, shade(p.win2, 1.2));
    R(c, x, gy0, pier, gy1 - gy0, p.lt); R(c, x + pier - 1, gy0, 1, gy1 - gy0, p.wall); R(c, x, gy0, 1, gy1 - gy0, shade(p.lt, 1.06));
    if (b % 3 === 1) {                                                                                   // 圆徽
      const ex = x + (pier >> 1), ey = yPc + cz + (at >> 1), er = Math.max(2, Z(3.4));
      fillEllipse(c, ex, ey, er, er, tint('#a8842e', tod)); fillEllipse(c, ex, ey, Math.max(1, er - 1), Math.max(1, er - 1), tint('#d8b44e', tod)); P(c, ex, ey, tint('#8a2a22', tod));
    }
  }
  R(c, 0, gy1, w, yGb - gy1, p.wall); R(c, 0, gy1, w, 1, p.dk);
  /* 台阶 */
  const sh = Math.max(1, Z(2));
  for (let i = 0, y = yGb; y < yGb + Z(8); i++, y += sh) R(c, 0, y, w, sh, i % 2 ? shade(p.plinth, 0.95) : shade(p.lt, 0.78));
  /* 左边楼前的树、右边的路灯 */
  const spc = tint('#24342f', tod), spl = tint('#3a4c44', tod);
  [[0.05, 30], [0.16, 24], [0.93, 22]].forEach(([fx, hh]) => spruce(c, Math.round(w * fx), yGb + Z(4), Z(hh), spc, spl));
  const lx = Math.round(w * 0.86), ly = yGb + Z(6), lh = Z(70), pc = tint('#5a5a58', tod);
  R(c, lx, ly - lh, 1, lh, pc); line(c, lx, ly - lh, lx - Z(9), ly - lh - Z(3), pc); R(c, lx - Z(12), ly - lh - Z(3), Z(4), Math.max(1, Z(1.4)), tod === 'night' || tod === 'dusk' ? '#f8d890' : tint('#8a8a86', tod));
  return { yStep: yGb + Z(8) };
}
function crewman(c, T, s, tod) {
  const hx = T.hatch, ty = T.turY;
  R(c, hx - Math.round(6 * s), ty - Math.round(8 * s), Math.max(1, Math.round(2 * s)), Math.round(7 * s), tint('#4a5236', tod));
  R(c, hx - Math.round(3 * s), ty - Math.round(4 * s), Math.round(7 * s), Math.round(3 * s), tint('#3a3e2c', tod));
  R(c, hx - Math.round(1 * s), ty - Math.round(8 * s), Math.round(3 * s), Math.round(4 * s), tint('#b08a70', tod));
  R(c, hx - Math.round(1.5 * s), ty - Math.round(9 * s), Math.round(4 * s), Math.round(2 * s), tint('#1c1c1c', tod));
}
const TANK = {
  base(c, w, h, o) {
    const tod = todOf(o), L = newLay(w, h, o), narrow = w < 240;
    const z = narrow ? 0.7 : 1, zt = narrow ? 0.82 : 1, yGb = Math.round(h * (narrow ? 0.55 : 0.6));
    L.yG = yGb; L.yH = 0; L.fdim = FDIM[tod];
    whClose(c, w, h, yGb, tod, z, L);
    const fp = folkPal(tod);
    const cb = { flags: 0.12, up: 0.08, back: 0.55 };
    if (!o.defect) {
      const s = 1.1 * zt, tx = Math.round(w * (narrow ? 0.4 : 0.42)), yb = h - Math.round(12 * zt);
      crowdBig(c, -4, w + 4, yGb + Math.round(10 * zt), Math.round(34 * zt + 8), 11 * zt, 14 * zt, 901, tod, cb, L);
      crowdBig(c, -4, w + 4, yGb + Math.round(18 * zt), Math.round(30 * zt + 6), 13 * zt, 16 * zt, 902, tod, cb, L);
      const T = tankBig(c, tx, yb, 1, s, tod, { num: '110' });
      crewman(c, T, s, tod);
      // 举旗的人（炮塔后部）
      const gF = figure(c, T.tur[0] - Math.round(3 * s), T.turY + 1, Math.round(24 * s), { coat: tint('#4a4440', tod), legs: tint('#2a2a30', tod), skin: tint('#b08a70', tod), hair: tint('#3a2c22', tod), arm: 'flag', side: 1 });
      if (gF.hand) { const ph = Math.round(16 * s); R(c, gF.hand.x, gF.hand.y - ph, 1, ph + Math.round(10 * s), fp.pole); L.flags.push({ x: gF.hand.x + 1, y: gF.hand.y - ph, k: 'tri', w: Math.round(16 * s), h: Math.round(10 * s), ph: 0 }); }
      // 保镖（左，炮塔前）
      figure(c, T.front[0] - Math.round(5 * s), T.deckY - Math.round(1 * s), Math.round(25 * s), { coat: tint('#34363a', tod), legs: tint('#2a2b30', tod), skin: tint('#b8907a', tod), hair: tint('#3a3028', tod), shirt: tint('#d8d8d4', tod), tie: tint('#2a2a3a', tod) });
      // 讲话人：白发、深色西装、手持文稿
      const sx = Math.round((T.front[0] + T.front[1]) / 2) + Math.round(2 * s);
      figure(c, sx, T.deckY, Math.round(27 * s), { coat: tint('#5e4c40', tod), legs: tint('#544438', tod), skin: tint('#c8a088', tod), hair: tint('#e6e4de', tod), shirt: tint('#eeeeea', tod), tie: tint('#4a3a44', tod), arm: 'paper' });
      // 保镖（右，前装甲上）
      figure(c, T.front[1] + Math.round(12 * s), T.deckY + Math.round(5 * s), Math.round(25 * s), { coat: tint('#8a8e94', tod), legs: tint('#7c8086', tod), skin: tint('#b08a70', tod), hair: tint('#5a4a3c', tod), shirt: tint('#e4e4e0', tod), tie: tint('#3a5aa8', tod) });
      crowdBig(c, -6, T.x0 - 2, yb - Math.round(2 * zt), Math.round(8 * zt + 2), 17 * zt, 21 * zt, 903, tod, cb, L);
      crowdBig(c, T.x1 + Math.round(30 * s), w + 6, yb - Math.round(2 * zt), Math.round(8 * zt + 2), 17 * zt, 21 * zt, 904, tod, cb, L);
      crowdBig(c, -6, w + 6, h + Math.round(3 * zt), Math.round(16 * zt + 4), 16 * zt, 22 * zt, 905, tod, { flags: 0.08, up: 0.12, back: 0.85 }, L);
    } else {
      const cbt = Object.assign({}, cb, { tri: 1, flags: 0.08 });
      crowdBig(c, -4, w + 4, yGb + Math.round(10 * zt), Math.round(34 * zt + 8), 11 * zt, 14 * zt, 911, tod, cbt, L);
      const TT = [{ x: 0.22, y: yGb + Math.round(30 * zt), d: -1, s: 0.66 }, { x: 0.8, y: yGb + Math.round(33 * zt), d: 1, s: 0.66 }, { x: 0.52, y: h - Math.round(8 * zt), d: -1, s: 1.0 }];
      TT.forEach((tk, i) => {
        if (i === 2) crowdBig(c, -4, w + 4, yGb + Math.round(42 * zt), Math.round(16 * zt + 6), 14 * zt, 17 * zt, 912, tod, cbt, L);
        const s = tk.s * zt, T = tankBig(c, Math.round(w * tk.x), tk.y, tk.d, s, tod, {});
        L.flags.push({ x: T.ax + 1, y: T.ay, k: 'tri', w: Math.round(15 * s) + 2, h: Math.round(10 * s) + 1, ph: i * 1.7 });
        const r = rng(920 + i), H0 = 25 * s;
        const pf = () => ({ coat: pick(r, fp.cloth), legs: pick(r, fp.legs), skin: pick(r, fp.skin), hair: pick(r, fp.hair) });
        crewman(c, T, s, tod);
        figure(c, T.tur[0] + (T.tur[1] - T.tur[0]) * (tk.d > 0 ? 0.25 : 0.7), T.turY + 1, H0, Object.assign(pf(), { arm: 'v' }));
        figure(c, T.rear[0] + 4 * s, T.deckY, H0 * 0.9, Object.assign(pf(), { sit: tk.d, back: r() < 0.5 }));
        figure(c, T.rear[1] - 3 * s, T.deckY, H0, Object.assign(pf(), { arm: 'up', side: -tk.d }));
        figure(c, (T.front[0] + T.front[1]) / 2, T.deckY, H0 * 0.9, Object.assign(pf(), { sit: tk.d }));
        // 正在往上爬的人
        const cxl = tk.d > 0 ? T.x0 - 1 * s : T.x1 + 1 * s;
        figure(c, cxl, tk.y - 9 * s, H0, Object.assign(pf(), { arm: 'up', side: tk.d, back: true }));
      });
      crowdBig(c, -6, w + 6, h + Math.round(3 * zt), Math.round(14 * zt + 4), 16 * zt, 22 * zt, 915, tod, { flags: 0.1, up: 0.2, back: 0.85, tri: 1 }, L);
    }
    L.flash = { x0: 4, x1: w - 4, y0: yGb + Math.round(4 * zt), y1: h - Math.round(8 * zt) };
  },
  anim(c, w, h, t, o) { const L = getLay(TANK, w, h, o); if (L) animCommon(c, w, h, t, o, L); },
};

Art.scene('wh', WH);
Art.scene('title', TITLE);
Art.scene('tank', TANK);
})();
