/* 1991 · 八一九 —— 像素头像（24×24 半身像）与莫斯科夜间示意地图（420×260）
   通过 Art.defineFace / Art.defineMap 注册。只使用整数像素。 */
(function () {
'use strict';
if (!window.Art) return;

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function lum(H, c) { const a = H.hex(c); return (a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11) / 255; }

/* ======================================================================
   头像
   ====================================================================== */
/* 个别人物的细微差异（按 hair|hc 识别；spec 中同名字段可覆盖）：
   long 长脸 / round 圆脸 / narrow 窄下巴 / smile 微笑 / stern 嘴角下垂 / bags 眼袋 /
   brow 眉毛 0 细 1 常 2 浓 / gaze -1 看左 1 看右 / part 分缝 -1 左 1 右 / ruddy 红润 / frame 镜框色 */
const TWEAK = {
  'wave|#e4e0d8': { brow: 2, stern: 1, ruddy: 1, gaze: 1 },                 // 叶利钦
  'bald|#6a5a4a': { round: 1, smile: 1, gaze: -1 },                         // 卢日科夫
  'side|#3a2e26': { round: 1, bags: 1, gaze: -1, part: -1 },                // 亚纳耶夫
  'thin|#9a968c': { long: 1, narrow: 1, brow: 0, gaze: 1, frame: '#1a1614' },// 克留奇科夫
  'cap|#8a8478':  { bags: 1, stern: 1, brow: 2, gaze: 1 },                  // 亚佐夫
  'side|#b8b4aa': { narrow: 1, gaze: -1, part: 1, frame: '#2a2622' },       // 普戈
  'side|#4a3a30': { gaze: 1, part: -1, frame: '#141210', long: 1 },        // 克拉夫琴科
  'dark|#2a2420': { gaze: -1 },                                             // 科尔祖恩
  'tanker|#1c1c1c': { gaze: 1 },                                            // 坦克兵
  'side|#7a6e64': { long: 1, gaze: 1, part: 1 },                            // 索布恰克
  'bald|#8a7e74': { round: 1, gaze: -1, frame: '#8a7650', smile: 1 },       // 戈尔巴乔夫
  'side|#b0aaa0': { long: 1, smile: 1, gaze: 1, part: -1, brow: 0 },        // 布什
};

function drawFace(cv, s, H) {
  const N = 24, mix = H.mix, shade = H.shade, bay = H.bayer;
  const col = new Array(N * N).fill(null), msk = new Uint8Array(N * N);
  const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const put = (x, y, c, m) => { if (!c || !inb(x, y)) return; col[y * N + x] = c; if (m != null) msk[y * N + x] = m; };
  const mk = (x, y) => (inb(x, y) ? msk[y * N + x] : 0);
  // mask: 0 背景 1 衣服 2 脖子 3 脸 4 头发/帽 5 衬衫领带 6 耳朵

  const hair = s.hair || 'side', hc = s.hc || '#4a3a30';
  const T = Object.assign({}, TWEAK[hair + '|' + hc] || {}, s);
  const seed = hash(JSON.stringify(s));
  const young = !!s.young, jaw = !!s.jaw, mil = !!s.mil;
  const hL = lum(H, hc);
  const age = young ? 0 : (hair === 'dark' || hair === 'tanker') ? 0 : (hL > 0.5 ? 2 : 1);
  const gaze = T.gaze || ((seed & 1) ? 1 : -1);
  const browW = T.brow == null ? 1 : T.brow;

  /* ---- 肤色 ---- */
  let sk = young ? '#dba984' : '#cf9b7b';
  if (age >= 2) sk = mix(sk, '#c3a698', 0.28);
  if (T.ruddy) sk = mix(sk, '#d97f68', 0.2);
  const sHi = mix(sk, '#f7dcc2', 0.42), sLo = mix(shade(sk, 0.8), '#8a4a3a', 0.12), sLo2 = mix(shade(sk, 0.62), '#5a2a24', 0.22);
  const sLine = mix(sk, '#7a4436', 0.38);

  /* ---- 背景：bg + 柔和暗角（抖动） ---- */
  const bg = s.bg || '#222228';
  const BG = [shade(bg, 1.22), shade(bg, 1.08), bg, shade(bg, 0.84), shade(bg, 0.68)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x - 11.5) / 12, dy = (y - 8) / 13, d = Math.sqrt(dx * dx + dy * dy);
    const t = d * 2.7 - 0.35 + (bay(x, y) - 0.5) * 0.9;
    put(x, y, BG[Math.max(0, Math.min(4, Math.round(t)))], 0);
  }

  /* ---- 头部几何 ---- */
  const HR = {};                       // y -> 半宽（列 12-hw .. 11+hw）
  HR[3] = 3; HR[4] = 4;
  for (let y = 5; y <= 11; y++) HR[y] = 5;
  let lower;
  if (jaw) lower = [5, 5, 5, 4, 3];
  else if (T.round) lower = [5, 5, 4, 4, 3];
  else if (young || T.narrow) lower = [5, 4, 4, 3, 2];
  else lower = [5, 5, 4, 3, 2];
  if (T.long) lower.splice(1, 0, lower[0]);
  lower.forEach((w, i) => { HR[12 + i] = w; });
  const chinY = 12 + lower.length - 1;
  const ey = 9, my = chinY - 2, nr = my - 2;
  const collarY = Math.max(18, chinY + 2);

  /* ---- 衣服 ---- */
  const build = mil ? 'mil' : jaw ? 'big' : young ? 'slim' : 'std';
  const SH = {
    std:  { 18: [5, 18], 19: [3, 20], 20: [1, 22], d: [0, 23] },
    big:  { 18: [4, 19], 19: [2, 21], 20: [0, 23], d: [0, 23] },
    mil:  { 18: [4, 19], 19: [2, 21], 20: [1, 22], d: [0, 23] },
    slim: { 18: [6, 17], 19: [4, 19], 20: [2, 21], d: [1, 22] },
  }[build];
  const J = s.suit || '#33343a', Jl = mix(shade(J, 1.3), '#8a8a90', 0.08), Jd = shade(J, 0.7), Jdd = shade(J, 0.5);
  for (let y = 18; y < N; y++) {
    const e = SH[y] || SH.d;
    for (let x = e[0]; x <= e[1]; x++) {
      const top = !(SH[y - 1] || (y - 1 >= 18 ? SH.d : null)) || x < (SH[y - 1] || SH.d)[0] || x > (SH[y - 1] || SH.d)[1];
      let c = J;
      if (top) c = x < 12 ? Jl : J;
      if (x >= e[1] - 1 && y >= 20) c = Jd;
      if (x <= e[0] && y >= 21) c = Jd;
      if (y >= 21 && (x === 3 || x === 20) && build !== 'slim') c = Jd;
      if (y >= 21 && (x === 4 || x === 19) && build === 'slim') c = Jd;
      if (y === 23 && x > 3 && x < 20) c = x < 12 ? J : mix(J, Jd, 0.5);
      put(x, y, c, 1);
    }
  }
  // 领口 V 区
  const VW = [3, 3, 2, 2, 1, 1, 1];
  const vL = y => 12 - VW[Math.min(6, y - collarY)], vR = y => 11 + VW[Math.min(6, y - collarY)];
  const tie = s.tie || (mil ? '#33362a' : null);
  const shirt = mil ? '#a8a084' : young ? mix(J, '#c8c8b0', 0.25) : (s.tie ? '#d8d4ca' : '#b8bcc4');
  const shirtD = shade(shirt, 0.78);
  for (let y = collarY; y < N; y++) {
    const a = vL(y), b = vR(y);
    // 翻领
    put(a - 1, y, Jl, 1); put(b + 1, y, Jd, 1);
    if (y === collarY + 2) { put(a - 2, y, Jdd, 1); put(b + 2, y, Jdd, 1); }
    for (let x = a; x <= b; x++) put(x, y, x >= 12 ? shirtD : shirt, 5);
  }
  if (tie) {
    const tL = mix(tie, '#ffffff', 0.18), tD = shade(tie, 0.72);
    put(11, collarY, tL, 5); put(12, collarY, tie, 5);
    for (let y = collarY + 1; y < N; y++) { put(11, y, tie, 5); put(12, y, tD, 5); }
    if (collarY + 3 < N) put(11, collarY + 3, mix(tie, tL, 0.5), 5);
  } else {
    // 敞开的领口：露出脖子
    put(11, collarY, sLo, 2); put(12, collarY, sLo, 2);
    put(10, collarY, young ? sLo : shirt, 5); put(13, collarY, young ? sLo2 : shirtD, 5);
    put(11, collarY + 1, sLo2, 2); put(12, collarY + 1, sLo2, 2);
    if (young) { put(9, collarY, '#d8d8cc', 5); put(14, collarY, '#b8b8ac', 5); put(8, collarY + 1, '#b03028', 1); put(15, collarY + 1, '#8a2420', 1); }
  }
  if (mil) {
    // 金色肩章 + 元帅星，勋表
    const G = '#c8a040', Gd = '#8a6a28', Gs = '#f4dc78';
    [[3, 19], [4, 19], [5, 19], [6, 19], [2, 20], [3, 20], [4, 20], [5, 20], [6, 20]].forEach(p => { put(p[0], p[1], p[1] === 19 ? G : Gd, 1); put(23 - p[0], p[1], p[1] === 19 ? shade(G, 0.85) : Gd, 1); });
    put(4, 19, Gs, 1); put(19, 19, Gs, 1);
    const rib = [['#b03030', '#d8b040', '#3050a0', '#b03030'], ['#3a7a3a', '#b03030', '#d8b040', '#e8e8e8']];
    rib.forEach((row, j) => row.forEach((c, i) => put(15 + i, 21 + j, shade(c, 0.85), 1)));
    put(9, collarY + 1, '#b02828', 1); put(14, collarY + 1, '#8a2020', 1); // 领章
  }

  /* ---- 脖子 ---- */
  const nx0 = jaw ? 9 : 10, nx1 = jaw ? 14 : 13;
  for (let y = chinY + 1; y <= collarY + 1; y++) for (let x = nx0; x <= nx1; x++) {
    if (mk(x, y) === 5 || (mk(x, y) === 1 && y >= collarY)) continue;
    let c = x >= nx1 ? sLo : sk;
    if (y === chinY + 1) c = x === nx0 ? sLo : sLo2;
    put(x, y, c, 2);
  }

  /* ---- 头 ---- */
  const top = 3, hcY = (top + chinY) / 2, hh = (chinY - top) / 2 + 0.5;
  for (let y = top; y <= chinY; y++) {
    const hw = HR[y];
    for (let x = 12 - hw; x <= 11 + hw; x++) {
      const nx = (x + 0.5 - 12) / hw, ny = (y - hcY) / hh;
      const v = -0.5 * nx - 0.32 * ny + 0.55 * Math.sqrt(Math.max(0, 1 - 0.75 * nx * nx - 0.4 * ny * ny)) + (bay(x, y) - 0.5) * 0.12;
      put(x, y, v > 0.74 ? sHi : v > 0.3 ? sk : v > 0.02 ? sLo : sLo2, 3);
    }
  }
  // 耳朵
  [9, 10, 11].forEach(y => {
    put(6, y, y === 10 ? sLo : sk, 6);
    put(17, y, y === 10 ? sLo2 : sLo, 6);
  });

  /* ---- 五官 ---- */
  const sclera = mix(sk, '#f2eee6', young ? 0.65 : 0.5), pupil = '#1c1412';
  const browC = hL > 0.55 ? mix(hc, '#3a3028', 0.5) : hL > 0.3 ? shade(hc, 0.6) : mix(hc, '#000000', 0.3);
  const glasses = !!s.glasses;
  // 眼睛
  [[9, 10], [13, 14]].forEach(e => {
    const p = gaze < 0 ? e[0] : e[1], q = gaze < 0 ? e[1] : e[0];
    put(p, ey, pupil, 3); put(q, ey, sclera, 3);
  });
  // 眼袋 / 皱纹
  if (T.bags || age >= 2) { put(9, ey + 1, sLo, 3); put(10, ey + 1, T.bags ? sLo : sk, 3); put(13, ey + 1, T.bags ? sLo : sk, 3); put(14, ey + 1, sLo, 3); }
  if (age >= 1 && !glasses) { put(8, ey, sLo, 3); put(15, ey, sLo2, 3); }
  // 眉毛
  const by = glasses ? ey - 2 : ey - 1;
  if (glasses) { [8, 9, 10, 13, 14, 15].forEach(x => put(x, by, mix(browC, sk, browW === 2 ? 0.25 : 0.55), 3)); }
  else if (browW === 0) { [9, 10, 13, 14].forEach(x => put(x, by, mix(browC, sk, 0.35), 3)); }
  else {
    [8, 9, 10].forEach(x => put(x, by, browC, 3)); [13, 14, 15].forEach(x => put(x, by, browC, 3));
    if (browW === 2) { put(9, by - 1, mix(browC, sk, 0.4), 3); put(10, by - 1, mix(browC, sk, 0.4), 3); put(13, by - 1, mix(browC, sk, 0.4), 3); put(14, by - 1, mix(browC, sk, 0.4), 3); put(11, by, mix(browC, sk, 0.6), 3); put(12, by, mix(browC, sk, 0.6), 3); }
  }
  // 鼻子
  put(11, ey, sHi, 3);
  for (let y = ey + 1; y < nr; y++) { put(12, y, sLo, 3); put(11, y, sk, 3); }
  put(11, nr - 1, sHi, 3);
  put(10, nr, sLo, 3); put(11, nr, sLo2, 3); put(12, nr, sLo2, 3); put(13, nr, sLo, 3);
  // 法令纹
  if (age >= 1) { put(9, nr + 1, sLine, 3); put(14, nr + 1, sLine, 3); }
  if (age >= 2) { put(8, nr, sLo, 3); }
  // 嘴
  const lip = mix(sLo2, '#8a3a34', 0.45), lipD = mix(sLo2, '#4a2020', 0.4);
  for (let x = 10; x <= 13; x++) put(x, my, lipD, 3);
  if (T.smile) { put(9, my - 1, lipD, 3); put(14, my - 1, lipD, 3); put(11, my + 1, lip, 3); put(12, my + 1, mix(lip, sLo, 0.5), 3); }
  else if (T.stern) { put(9, my + 1, sLo2, 3); put(14, my + 1, sLo2, 3); put(11, my + 1, sLo, 3); put(12, my + 1, sLo, 3); }
  else { put(11, my + 1, mix(lip, sk, 0.5), 3); put(12, my + 1, mix(lip, sLo, 0.5), 3); }
  if (!young && my + 2 <= chinY) put(11, my + 2, sk, 3);
  // 下颌阴影 / 双下巴
  if (jaw || T.round) { put(8, chinY - 1, sLo, 3); put(15, chinY - 1, sLo2, 3); }
  if (young) { put(9, nr, mix(sk, '#e0907a', 0.25), 3); put(14, nr, mix(sLo, '#c07060', 0.2), 3); } // 年轻人的脸颊红晕

  /* ---- 胡子 ---- */
  if (s.beard) {
    const BH = [mix(hc, '#7a6e64', 0.35), hc, shade(hc, 0.7)];
    for (let y = nr; y <= chinY + 1; y++) for (let x = 6; x <= 17; x++) {
      const m = mk(x, y);
      const inFace = m === 3 || (y === chinY + 1 && x >= 9 && x <= 14);
      if (!inFace) continue;
      const side = x <= 8 || x >= 15;
      if (y === nr && !side) continue;
      if (y === my - 1 && x >= 10 && x <= 13) { put(x, y, BH[1], 3); continue; }
      if (y === my && (x === 11 || x === 12)) { put(x, y, mix(lip, BH[1], 0.3), 3); continue; }
      if (y < my - 1 && !side) continue;
      const t = x < 11 ? (bay(x, y) > 0.7 ? 0 : 1) : x > 13 ? 2 : (bay(x, y) > 0.5 ? 1 : 2);
      put(x, y, BH[t], 3);
    }
    put(7, 10, BH[1], 3); put(7, 11, BH[1], 3); put(16, 10, BH[2], 3); put(16, 11, BH[2], 3);
  }

  /* ---- 眼镜 ---- */
  if (glasses) {
    // 细框：上框实色，侧框/下框与皮肤混合，镜片里看得见眼睛
    const fc = T.frame || '#2a2420', fm = mix(fc, sk, 0.35), fl = mix(fc, sk, 0.6);
    const lens = mix(sclera, '#d8e8f4', 0.45);
    [[8, 11], [12, 15]].forEach((f, i) => {
      for (let x = f[0]; x <= f[1]; x++) { put(x, ey - 1, (x === f[0] || x === f[1]) ? fc : mix(fc, sk, 0.22), 3); put(x, ey + 1, (x === f[0] || x === f[1]) ? fm : fl, 3); }
      put(f[0], ey, i === 0 ? fc : fm, 3); put(f[1], ey, i === 0 ? fm : fc, 3);
    });
    [[9, 10], [13, 14]].forEach(e => { const q = gaze < 0 ? e[1] : e[0]; put(q, ey, lens, 3); });
    put(7, ey, fm, 3); put(16, ey, mix(fc, sLo2, 0.5), 3);
    put(9, ey - 1, mix(fc, '#c8d4e0', 0.5), 3); // 镜框反光
  }

  /* ---- 头发 / 帽 ---- */
  const dk = hL < 0.2;
  const HP = [dk ? mix(hc, '#8a8c96', 0.32) : mix(hc, '#ffffff', 0.3), dk ? mix(hc, '#4a4a50', 0.2) : hc, shade(hc, 0.74), shade(hc, 0.52)];
  const tone = new Int8Array(N * N).fill(-1);
  const hp = (x, y, t) => { if (!inb(x, y)) return; tone[y * N + x] = Math.max(0, Math.min(3, t)); msk[y * N + x] = 4; };
  const autoT = (x, y, cy0, ry) => { const nx = (x + 0.5 - 12) / 7, ny = (y - cy0) / ry, v = -0.6 * nx - 0.55 * ny + (bay(x, y) - 0.5) * 0.3; return v > 0.5 ? 0 : v > -0.05 ? 1 : v > -0.6 ? 2 : 3; };
  const rows = (list, cy0, ry, mir) => list.forEach(r => { for (let x = r[1]; x <= r[2]; x++) { const xx = mir ? 23 - x : x; hp(xx, r[0], autoT(xx, r[0], cy0, ry)); } });
  const flip = T.part === 1;

  if (hair === 'side') {
    rows([[2, 8, 15], [3, 7, 16], [4, 6, 17], [5, 6, 8], [5, 11, 17], [6, 6, 7], [6, 14, 17], [7, 6, 6], [7, 16, 17], [8, 6, 6], [8, 17, 17]], 5, 4, flip);
    // 分缝 + 发丝
    const px = flip ? 14 : 9;
    hp(px, 3, 0); hp(px, 4, 0);
    for (let x = 10; x <= 16; x++) { const xx = flip ? 23 - x : x; if ((x + 1) % 3 === 0) hp(xx, 4, 2); }
  } else if (hair === 'wave') {
    rows([[0, 9, 14], [1, 7, 16], [2, 6, 17], [3, 5, 18], [4, 5, 18], [5, 5, 9], [5, 14, 18], [6, 5, 7], [6, 16, 18], [7, 6, 7], [7, 16, 17], [8, 6, 6], [8, 17, 17]], 4, 4, false);
    // 向后梳的波浪
    [[7, 2], [8, 2], [9, 1], [6, 3], [7, 3], [11, 2], [12, 2], [13, 3], [10, 3], [14, 4], [15, 4], [16, 3], [8, 4], [9, 4]].forEach(p => { const i = p[1] * N + p[0]; tone[i] = Math.min(3, tone[i] + 1); });
    [[8, 1], [10, 1], [11, 1], [6, 2], [9, 2], [10, 2], [12, 3], [11, 4], [12, 4]].forEach(p => { const i = p[1] * N + p[0]; tone[i] = Math.max(0, tone[i] - 1); });
  } else if (hair === 'dark') {
    rows([[1, 8, 15], [2, 6, 17], [3, 5, 18], [4, 5, 18], [5, 5, 18], [6, 5, 8], [6, 11, 12], [6, 15, 18], [7, 5, 7], [7, 16, 18], [8, 5, 6], [8, 17, 18], [9, 5, 6], [9, 17, 18], [10, 5, 5], [10, 18, 18]], 5, 5, false);
    [[9, 3], [12, 3], [15, 3], [8, 5], [13, 5], [10, 4], [16, 5]].forEach(p => { const i = p[1] * N + p[0]; tone[i] = Math.min(3, tone[i] + 1); });
  } else if (hair === 'thin') {
    rows([[5, 6, 7], [5, 16, 17], [6, 6, 7], [6, 16, 17], [7, 6, 7], [7, 16, 17], [8, 6, 6], [8, 17, 17]], 6, 3, false);
    // 稀疏的向后梳的头顶
    [[10, 2], [11, 2], [12, 2], [13, 2], [9, 3], [11, 3], [13, 3], [14, 3], [8, 4], [10, 4], [15, 4], [7, 5]].forEach(p => hp(p[0], p[1], autoT(p[0], p[1], 4, 3) + (p[1] >= 4 ? 1 : 0)));
    put(12, 3, mix(sHi, HP[1], 0.4)); put(9, 4, mix(sHi, HP[1], 0.3)); put(13, 4, mix(sk, HP[1], 0.35));
  } else if (hair === 'bald') {
    // 只在耳朵上方/后方留一圈短发（不压到脸上）
    rows([[6, 6, 6], [6, 17, 17], [7, 5, 6], [7, 17, 18], [8, 5, 6], [8, 17, 18], [9, 5, 5], [9, 18, 18], [10, 5, 5], [10, 18, 18]], 7, 2, false);
    // 头顶高光
    put(9, 4, mix(sHi, '#ffffff', 0.35)); put(10, 4, mix(sHi, '#ffffff', 0.2)); put(9, 5, sHi); put(8, 5, sHi);
    if (age >= 1 || T.round) { put(10, 6, sLine); put(11, 6, sLo); put(13, 6, sLo); put(14, 6, sLine); }
  } else if (hair === 'cap') {
    const CR = ['#566a44', '#3e4e32', '#2e3a26', '#202a1c'];
    const cap = [[0, 7, 16], [1, 4, 19], [2, 3, 20], [3, 4, 19]];
    cap.forEach(r => { for (let x = r[1]; x <= r[2]; x++) { const t = r[0] === 0 ? (x < 12 ? 0 : 1) : r[0] === 3 ? 2 : (x < 9 ? 0 : x > 16 ? 2 : 1); put(x, r[0], CR[r[0] === 3 && x > 16 ? 3 : t], 4); } });
    for (let x = 5; x <= 18; x++) put(x, 4, x < 12 ? '#b82c2a' : x < 17 ? '#922020' : '#701818', 4);
    for (let x = 6; x <= 17; x++) put(x, 5, (x & 1) ? (x < 12 ? '#d0a440' : '#a07a28') : (x < 12 ? '#a88430' : '#7a5c20'), 4); // 金色帽绳
    // 金色帽徽
    put(11, 2, '#c89830', 4); put(12, 2, '#a07a28', 4); put(11, 3, '#f4d468', 4); put(12, 3, '#d0a038', 4); put(11, 4, '#e0b040', 4); put(12, 4, '#c89830', 4);
    // 黑色帽檐
    for (let x = 6; x <= 17; x++) put(x, 6, x < 8 ? '#4a4a4e' : x < 11 ? '#2a2a2e' : '#141416', 4);
    for (let x = 7; x <= 16; x++) put(x, 7, '#0a0a0c', 4);
    for (let x = 7; x <= 16; x++) if (mk(x, 8) === 3 && col[8 * N + x] !== browC) put(x, 8, x < 12 ? sLo : sLo2, 3);
    // 鬓角花白
    put(6, 8, mix(hc, '#ffffff', 0.15), 4); put(17, 8, shade(hc, 0.8), 4); put(6, 7, shade(hc, 0.9), 4); put(17, 7, shade(hc, 0.7), 4);
    [8, 9, 10].forEach(x => put(x, 8, browC, 3)); [13, 14, 15].forEach(x => put(x, 8, browC, 3));
  } else if (hair === 'tanker') {
    // 坦克帽：皮革软垫，三道纵向护棱，前额护垫，两侧耳机罩
    const TK = ['#6a6a70', '#46464c', '#2c2c30', '#161618'];
    const tk = (x, y, t) => { if (inb(x, y)) { put(x, y, TK[t], 4); } };
    const dome = [[1, 9, 14], [2, 7, 16], [3, 6, 17], [4, 5, 18], [5, 5, 18], [6, 5, 18]];
    dome.forEach(r => { for (let x = r[1]; x <= r[2]; x++) tk(x, r[0], x < 9 ? 1 : x > 15 ? 3 : 2); });
    // 护棱：亮的棱脊 + 暗的缝
    for (let y = 1; y <= 5; y++) {
      [8, 11, 14].forEach((x, i) => { if (y >= (i === 1 ? 1 : 2)) tk(x, y, i === 2 ? 1 : 0); });
      [10, 13].forEach(x => tk(x, y, 3));
      if (y >= 3) { tk(6, y, 1); tk(17, y, 3); }
    }
    tk(12, 1, 1); tk(9, 2, 1); tk(12, 3, 1);
    // 前额护垫（一条粗的卷边）
    for (let x = 6; x <= 17; x++) { tk(x, 5, 3); tk(x, 6, x < 10 ? 0 : x < 15 ? 1 : 2); }
    // 侧护片与耳机罩
    for (let y = 7; y <= 13; y++) { tk(5, y, 2); tk(6, y, 1); tk(7, y, y < 9 ? 1 : 2); tk(16, y, y < 9 ? 2 : 3); tk(17, y, 3); tk(18, y, 3); }
    [[4, 9], [4, 10], [4, 11]].forEach(p => tk(p[0], p[1], 1)); [[19, 9], [19, 10], [19, 11]].forEach(p => tk(p[0], p[1], 3));
    tk(5, 9, 0); tk(6, 9, 0); tk(5, 10, 1); tk(6, 10, 3); tk(5, 11, 2);
    tk(17, 9, 2); tk(18, 9, 1); tk(17, 10, 3); tk(18, 10, 2);
    tk(5, 13, 3); tk(18, 13, 3); tk(6, 14, 3); tk(17, 14, 3);
    // 下巴带
    put(8, 14, '#0e0e10', 4); put(8, 15, '#0e0e10', 4); put(9, 16, '#0e0e10', 4); put(15, 14, '#0e0e10', 4); put(15, 15, '#0e0e10', 4); put(14, 16, '#0e0e10', 4);
  }
  // 头发涂色；发际线下沿加深
  for (let i = 0; i < N * N; i++) if (tone[i] >= 0) {
    const x = i % N, y = (i / N) | 0;
    let t = tone[i];
    if (y + 1 < N && (msk[i + N] === 3) && tone[i + N] < 0 && hair !== 'tanker') t = Math.max(t, 2);
    col[i] = HP[t];
  }
  // 戈尔巴乔夫的胎记
  if (s.mark) {
    const MK = '#9c4658', MK2 = '#b4606c', MK3 = '#7a3446';
    // 胎记在他本人的右额，也就是画面的左侧
    [[12, 3], [11, 3], [13, 4], [12, 4], [11, 4], [10, 4], [12, 5], [11, 5], [10, 5], [9, 5], [10, 6], [9, 4]].forEach((p, i) => put(p[0], p[1], i % 4 === 1 ? MK2 : i % 5 === 3 ? MK3 : MK, 3));
    put(8, 5, mix(MK, sk, 0.5), 3); put(13, 5, mix(MK, sk, 0.6), 3);
  }

  /* ---- 外轮廓 ---- */
  const oc = mix(bg, '#050507', 0.72);
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (mk(x, y) !== 0) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => mk(x + d[0], y + d[1]) !== 0)) out.push([x, y]);
  }
  out.forEach(p => put(p[0], p[1], oc));
  // 脸与衣服交界、耳朵内侧
  for (let x = 0; x < N; x++) for (let y = 1; y < N; y++) if (mk(x, y) === 1 && mk(x, y - 1) === 2) put(x, y, Jdd);

  /* ---- 输出 ---- */
  const c = cv.getContext('2d'), kx = cv.width / N, ky = cv.height / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = col[y * N + x]; if (v) { c.fillStyle = v; c.fillRect(Math.round(x * kx), Math.round(y * ky), Math.round((x + 1) * kx) - Math.round(x * kx), Math.round((y + 1) * ky) - Math.round(y * ky)); } }
}

/* ======================================================================
   地图（420×260）
   ====================================================================== */
function spline(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* 固定几何 */
const RING = { cx: 250, cy: 128, rx: 94, ry: 75 };
const RIVER = [[-8, 94], [20, 95], [44, 99], [64, 106], [80, 114], [92, 119], [104, 121], [115, 121], [124, 124], [132, 130], [139, 140], [143, 152], [140, 165], [132, 178], [127, 192], [131, 207], [143, 220], [161, 227], [179, 223], [191, 212], [198, 198], [204, 181], [214, 165], [228, 152], [246, 145], [266, 145], [284, 149], [300, 156], [320, 163], [342, 167], [366, 174], [394, 181], [428, 187]];
const YAUZA = [[344, -4], [337, 14], [329, 30], [325, 46], [317, 60], [313, 78], [305, 94], [303, 112], [297, 128], [291, 141], [286, 150]];
const AVENUES = [
  // Тверская / Ленинградский проспект
  [[246, 122], [236, 109], [226, 96], [214, 82], [201, 64], [188, 46], [175, 27], [164, 9], [159, -4]],
  // Сретенка / проспект Мира → Останкино
  [[256, 124], [266, 113], [276, 104], [273, 84], [269, 62], [266, 44], [263, 30]],
  // проспект Калинина（1994 年起叫 Новый Арбат）→ Садовое → Белый дом
  [[243, 128], [224, 127], [200, 125], [178, 123], [156, 122], [138, 117], [120, 113], [108, 112]],
  // Калининский мост（今 Новоарбатский）→ Кутузовский проспект
  [[130, 115], [121, 123], [110, 132], [88, 134], [62, 131], [34, 128], [-4, 126]],
  // Якиманка / Ленинский проспект
  [[241, 137], [237, 168], [234, 202], [222, 214], [208, 228], [194, 244], [182, 264]],
  // Ордынка / Варшавское шоссе
  [[263, 138], [260, 170], [257, 203], [259, 230], [262, 264]],
  // Таганка / шоссе Энтузиастов
  [[262, 129], [280, 130], [300, 134], [322, 136], [344, 136], [368, 139], [394, 143], [424, 147]],
];
const MINOR = [
  [[266, 46], [282, 28], [298, 10], [306, -4]],               // Ярославское
  [[300, 112], [326, 108], [352, 104], [380, 101], [424, 98]],// Щёлковское
  [[300, 158], [330, 172], [360, 182], [390, 189], [424, 193]],// Волгоградский
  [[236, 54], [231, 30], [228, 4], [227, -4]],                // Дмитровское
  [[160, 124], [130, 140], [112, 160], [96, 186]],           // Хамовники / Комсомольский
  [[88, 134], [70, 150], [54, 168], [40, 186]],              // Мосфильмовская
  [[190, 48], [160, 70], [120, 84], [80, 92]],               // Звенигородское / Хорошёвское
];
const PARKS = [
  { e: [[212, 189, 8, 9], [205, 205, 5, 7]], seed: 11 },          // Парк Горького + Нескучный
  { e: [[322, 54, 14, 10], [334, 46, 8, 7]], seed: 12 },          // Сокольники
  { e: [[40, 113, 16, 7], [26, 117, 9, 5]], seed: 13 },           // Фили
  { e: [[390, 112, 18, 12], [404, 122, 10, 8]], seed: 14 },       // Измайлово
  { e: [[238, 122, 2, 4]], seed: 15 },                            // Александровский сад
  { e: [[168, 236, 12, 3]], seed: 16 },                           // Ленинские горы（1999 年起叫 Воробьёвы горы；暗）
];
const UI_BOXES = [[0, 0, 150, 60], [0, 196, 150, 260], [290, 196, 420, 260], [360, 0, 420, 40]];
const inUI = (x, y) => UI_BOXES.some(b => x >= b[0] && x < b[2] && y >= b[1] && y < b[3]);

function drawMap(cv, H) {
  const W = 420, HT = 260;
  let tgt = cv;
  if (cv.width !== W || cv.height !== HT) { tgt = document.createElement('canvas'); tgt.width = W; tgt.height = HT; }
  const c = tgt.getContext('2d'); c.imageSmoothingEnabled = false;
  const id = c.createImageData(W, HT), d = id.data, bay = H.bayer;
  const cache = {};
  const C = h => cache[h] || (cache[h] = H.hex(h));
  const sp = (x, y, h) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= HT) return; const o = (y * W + x) * 4, v = C(h); d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = 255; };
  const r = H.rng(81991);

  /* 1. 底色 + 暗角 + 点阵 */
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const ex = Math.abs(x - 210) / 210, ey = Math.abs(y - 130) / 130, e = Math.max(ex, ey);
    let h = '#101216';
    if (e > 0.82 && (e - 0.82) * 4 > bay(x, y)) h = '#0d0e12';
    if (r() < 0.05) h = '#121419';
    if (x % 10 === 5 && y % 10 === 5) h = inUI(x, y) ? '#15171c' : '#1b1e24';
    sp(x, y, h);
  }

  /* 2. 街区纹理 */
  const g = (x, y) => Math.hypot((x - RING.cx) / RING.rx, (y - RING.cy) / RING.ry);
  for (let gy = 2; gy < HT - 4; gy += 6) for (let gx = 2; gx < W - 4; gx += 7) {
    const cx = gx + 3, cy = gy + 3, gg = g(cx, cy);
    if (inUI(cx, cy) || inUI(gx, gy) || inUI(gx + 6, gy + 5)) continue;
    const p = gg < 0.55 ? 0.85 : gg < 1.05 ? 0.75 : gg < 1.8 ? 0.6 * (1.8 - gg) / 0.75 : 0.04;
    if (r() > p) continue;
    const w = 2 + Math.floor(r() * 4), h = 2 + Math.floor(r() * 3), ox = Math.floor(r() * 2), oy = Math.floor(r() * 2);
    const bc = gg < 1.05 ? (r() < 0.5 ? '#181a20' : '#16181d') : '#141519';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sp(gx + ox + x, gy + oy + y, bc);
    if (gg < 1.3 && r() < 0.07) sp(gx + ox + Math.floor(r() * w), gy + oy + Math.floor(r() * h), r() < 0.5 ? '#2c2a22' : '#25241f');
  }

  /* 3. 公园（暗绿抖动） */
  PARKS.forEach((pk, pi) => {
    const pr = H.rng(pk.seed);
    pk.e.forEach(e => {
      const [cx, cy, rx, ry] = e;
      for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry, q = nx * nx + ny * ny + (pr() - 0.5) * 0.35;
        if (q > 1) continue;
        const dim = pi === 5 ? 0.6 : 1;
        let h = (0.42 * dim) > bay(x, y) ? '#182a1f' : '#111a15';
        if (q > 0.8) h = (0.25 * dim) > bay(x, y) ? '#162319' : '#111815';
        if (pr() < 0.07 * dim) h = '#20382a';
        sp(x, y, h);
      }
    });
  });

  /* 4. 河流（距离场） */
  function field(pts, R) {
    const f = new Float32Array(W * HT).fill(1e9);
    pts.forEach(p => {
      const x0 = Math.max(0, Math.floor(p[0] - R)), x1 = Math.min(W - 1, Math.ceil(p[0] + R)), y0 = Math.max(0, Math.floor(p[1] - R)), y1 = Math.min(HT - 1, Math.ceil(p[1] + R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x - p[0], dy = y - p[1], dd = dx * dx + dy * dy, o = y * W + x; if (dd < f[o]) f[o] = dd; }
    });
    return f;
  }
  const yf = field(spline(YAUZA, 0.5), 2.5);
  for (let i = 0; i < W * HT; i++) if (yf[i] <= 0.85 * 0.85) sp(i % W, (i / W) | 0, '#192c40');
  const rf = field(spline(RIVER, 0.4), 4.5);
  for (let i = 0; i < W * HT; i++) {
    const dd = rf[i]; if (dd > 3.7 * 3.7) continue;
    const x = i % W, y = (i / W) | 0;
    let h = dd <= 2.7 * 2.7 ? '#1b2f44' : '#2a4660';
    if (dd <= 0.8 && 0.3 > bay(x * 3, y)) h = '#203852';
    if (dd <= 2.7 * 2.7 && dd > 1.8 * 1.8 && r() < 0.04) h = '#22394f';
    sp(x, y, h);
  }

  c.putImageData(id, 0, 0);

  /* 5. 道路（画在画布上） */
  const path = (pts, colr, th) => {
    const s = spline(pts, 0.5);
    let px = null, py = null;
    s.forEach(p => { const x = Math.round(p[0]), y = Math.round(p[1]); if (px !== null && (x !== px || y !== py)) H.line(c, px, py, x, y, colr, th); px = x; py = y; });
  };
  MINOR.forEach(m => path(m, '#1c1e23', 1));
  AVENUES.forEach(a => path(a, '#2a2b30', 2));

  // 林荫环路（北半弧）
  H.ellipse(c, RING.cx, RING.cy, 45, 38, '#303239', 2, Math.PI * 0.86, Math.PI * 2.14);
  // 花园环路：3px 灰色 + 虚线中心线
  H.ellipse(c, RING.cx, RING.cy, RING.rx, RING.ry, '#383a41', 3);
  {
    const n = 1400; let len = 0, lx = null, ly = null;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * 2 * i / n, x = Math.round(RING.cx + Math.cos(a) * RING.rx), y = Math.round(RING.cy + Math.sin(a) * RING.ry);
      if (lx !== null && (x !== lx || y !== ly)) len += 1;
      lx = x; ly = y;
      if (Math.floor(len / 3) % 2 === 0) H.P(c, x, y, '#4c4e56');
    }
  }

  /* 6. 卢日尼基体育场 */
  H.fillEllipse(c, 163, 204, 6, 4, '#16181c');
  H.fillEllipse(c, 163, 204, 3, 2, '#14211a');
  H.ellipse(c, 163, 204, 6, 4, '#2c2e35', 1);

  /* 7. 克里姆林宫 */
  const KP = [[238, 136], [263, 135], [247, 116]];
  // 红场
  H.poly(c, [[249, 115], [253, 115], [268, 132], [264, 136]], '#1e1a1c');
  H.poly(c, KP, '#1a1315');
  H.R(c, 242, 132, 4, 2, '#2c2420');               // 大克里姆林宫
  H.R(c, 245, 124, 3, 2, '#261f1c');
  H.P(c, 246, 130, '#6a5a32'); H.P(c, 247, 130, '#5a4a2a'); H.P(c, 246, 129, '#7a6a3a'); // 伊凡雷帝钟楼
  const WALL = '#8a3a2c', TOW = '#a8483a', TOWH = '#c8604a';
  H.line(c, KP[0][0], KP[0][1], KP[1][0], KP[1][1], WALL, 1);
  H.line(c, KP[1][0], KP[1][1], KP[2][0], KP[2][1], WALL, 1);
  H.line(c, KP[2][0], KP[2][1], KP[0][0], KP[0][1], WALL, 1);
  const tower = (x, y, big) => { H.R(c, x - 1, y - 1, big ? 3 : 2, big ? 3 : 2, TOW); H.P(c, x - 1, y - 1, TOWH); };
  KP.forEach(p => tower(p[0], p[1], true));
  [[0, 1], [1, 2], [2, 0]].forEach(e => {
    const a = KP[e[0]], b = KP[e[1]];
    [0.33, 0.66].forEach(t => tower(Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), false));
  });
  // 斯巴斯克塔 + 红星
  H.R(c, 258, 127, 2, 3, TOW); H.P(c, 258, 126, TOWH); H.P(c, 258, 125, '#e04434');
  // 圣瓦西里大教堂
  H.P(c, 266, 135, '#7a3a2c'); H.P(c, 267, 134, '#3a6a5a'); H.P(c, 268, 135, '#8a7a3a'); H.P(c, 267, 136, '#6a3428');

  /* 8. 奥斯坦基诺电视塔 */
  {
    const tx = 262;
    H.R(c, tx, 3, 1, 8, '#4a4d56');           // 天线
    H.P(c, tx, 2, '#c03a30');
    H.R(c, tx - 2, 11, 5, 2, '#5c606a');      // 观景台
    H.P(c, tx - 2, 11, '#7a7e88'); H.P(c, tx - 1, 12, '#8a7a4a'); H.P(c, tx + 1, 12, '#8a7a4a');
    H.R(c, tx, 13, 1, 11, '#5a5e68');         // 塔身
    H.R(c, tx - 1, 24, 2, 4, '#5a5e68'); H.R(c, tx + 1, 25, 1, 3, '#43464e');
    H.P(c, tx - 2, 28, '#4a4d56'); H.P(c, tx + 2, 28, '#3a3d44'); H.R(c, tx - 1, 28, 3, 1, '#4a4d56');
    H.P(c, tx, 17, '#8a2a24');
  }

  if (tgt !== cv) { const cc = cv.getContext('2d'); cc.imageSmoothingEnabled = false; cc.drawImage(tgt, 0, 0, cv.width, cv.height); }
}

Art.defineFace(drawFace);
Art.defineMap(drawMap);
})();
