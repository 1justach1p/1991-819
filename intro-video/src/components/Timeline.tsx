import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { FPS, line, scene } from '../lib/timeline';
import { C, MONO, SANS } from '../lib/style';

// 故事时间：以 1991年8月19日 00:00 为 0 的小时数。每句旁白开始时，指针移到对应位置，读数换成这一句的时间。
// 读数只写查证过的时刻（出处见 tools/factcheck_*.md）；只能确定到日或上午/中午的，就只写到那一级。
const KEYS: [string, number, string][] = [
  ['l03', -7, '8月18日'], // 福罗斯断线：只能确定是18日下午（IND 2010）
  ['l04', -7, '8月18日'],
  ['l05', 6, '8月19日 06:00'], // 6时起塔斯社发布委员会文件（ROS）
  ['l06', 8, '8月19日'], // 《天鹅湖》播出时间各说不一
  ['l07', 9.5, '8月19日 上午'], // 约7时出发，9时30分起军车纵队进城（IND 2010，RIA 09.40）
  ['l08', 11, '8月19日'],
  ['l09', 12.75, '8月19日 中午'], // 叶利钦登上坦克：约12时半至13时（RIA/PF 13.00，RG）
  ['l10', 17, '8月19日 17:00'], // 外交部新闻中心记者会（RIA 17.00）
  ['l11', 36, '8月20日'],
  ['l12', 44, '8月20日 晚'], // 20时至22时的委员会会议批准“雷霆”（ОЗ，Кондратов 2025）
  ['l13', 48.5, '8月21日 00:30'], // 隧道事件约0时30分（俄新社 00:31）
  ['l14', 51, '8月21日 03:00'], // “雷霆”原定时间（S-L）
  ['l15', 57, '8月21日 上午'], // 国防部部务委员会8时开会，上午撤军（S-L，Interfax 09:44）
  ['l16', 74, '8月22日 凌晨'], // 降落伏努科沃，约2时至2时半（戈尔巴乔夫 / Dunlop）
  ['l17', 3091.58, '12月25日 19:35'], // 降旗时刻见《降旗记录书》（1991-12-25，官方文件）：19时35分降下，19时45分升起俄罗斯国旗
];

/** 绝对帧对应的读数 */
const labelAt = (absF: number) => {
  if (absF >= Math.round(scene('return').from * FPS)) return '8月19日 06:00';
  let lab = KEYS[0][2];
  for (const k of KEYS) if (absF >= Math.round(line(k[0]).start * FPS)) lab = k[2];
  return lab;
};

/** 绝对帧 → 故事时间 */
export const storyHourAt = (absF: number) => {
  const ret = scene('return');
  const retF = Math.round(ret.from * FPS);
  if (absF >= retF) {
    // 结尾：快速倒带回 8月19日 06:00
    const p = interpolate(absF, [retF + 4, retF + 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
    return 3091.58 + (6 - 3091.58) * p;
  }
  let h = KEYS[0][1];
  for (let i = 0; i < KEYS.length; i++) {
    const s = Math.round(line(KEYS[i][0]).start * FPS);
    if (absF < s) break;
    const prev = i === 0 ? KEYS[0][1] : KEYS[i - 1][1];
    const span = KEYS[i][1] - prev > 200 ? 3.2 : 1.1; // 跳到12月的那一段慢一些
    const p = interpolate(absF, [s, s + span * FPS], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
    h = prev + (KEYS[i][1] - prev) * p;
  }
  return h;
};

const PINS = [
  { h: 6, t: '塔斯社', from: 'l05' },
  { h: 12.75, t: '坦克上的文告', from: 'l09' },
  { h: 51, t: '“雷霆” 03:00', from: 'l12', target: true },
];

export const Timeline: React.FC = () => {
  const f = useCurrentFrame(); // 绝对帧（放在主合成里）
  const show0 = Math.round(line('l01').start * FPS) + 6; // 冷开场之后出现，贯穿全片
  const logoAbs = Math.round(scene('return').from * FPS) + Math.round((line('l19').start + (line('l19').hl.find((x) => x.text === '由你来决定')?.at ?? 0) - scene('return').from) * FPS) - 30;
  const opacity = interpolate(f, [show0, show0 + 18, logoAbs - 10, logoAbs + 10], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (opacity <= 0) return null;
  const L = 96, R = 1920 - 96, Y = 92;
  const span = R - L;
  const xh = (h: number) => L + (Math.max(0, Math.min(72, h)) / 72) * span;
  const h = storyHourAt(f);
  const pre = f < Math.round(line('l03').start * FPS); // 背景段：1991年夏
  const mx = pre ? L : xh(h);
  const lab = pre ? '1991年7月' : labelAt(f);
  const out = pre || h < 0 ? 'left' : h > 72 ? 'right' : null;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 170, opacity, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.85), rgba(0,0,0,0))' }} />
      {/* 日期分段 */}
      {[0, 1, 2].map((d) => (
        <div key={d} style={{ position: 'absolute', left: xh(d * 24) + 8, top: Y - 52, fontFamily: SANS, fontSize: 22, color: 'rgba(236,235,230,0.75)', letterSpacing: 2 }}>
          {`8月${19 + d}日`}
          <span style={{ fontFamily: MONO, fontSize: 18, marginLeft: 10, color: 'rgba(236,235,230,0.45)' }}>{['ПН', 'ВТ', 'СР'][d]}</span>
        </div>
      ))}
      <svg width={1920} height={170} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={L} x2={R} y1={Y} y2={Y} stroke="rgba(236,235,230,0.35)" strokeWidth={2} />
        <rect x={L} y={Y - 3} width={Math.max(0, mx - L)} height={6} fill={C.red} opacity={0.9} />
        {Array.from({ length: 73 }, (_, i) => {
          const major = i % 24 === 0, mid = i % 6 === 0;
          return (
            <line
              key={i}
              x1={xh(i)}
              x2={xh(i)}
              y1={Y - (major ? 26 : mid ? 12 : 6)}
              y2={Y + (major ? 8 : mid ? 6 : 0)}
              stroke={i <= h ? 'rgba(229,53,43,0.95)' : 'rgba(236,235,230,0.45)'}
              strokeWidth={major ? 2.5 : 1.2}
            />
          );
        })}
        {[12, 18, 30, 36, 42, 60, 66].map((i) => (
          <text key={i} x={xh(i)} y={Y + 28} fontSize={16} fill="rgba(236,235,230,0.45)" textAnchor="middle" fontFamily={MONO}>
            {String(i % 24).padStart(2, '0')}
          </text>
        ))}
        {PINS.map((p) => {
          const o = interpolate(f, [Math.round(line(p.from).start * FPS), Math.round(line(p.from).start * FPS) + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          if (o <= 0) return null;
          const x = xh(p.h);
          return (
            <g key={p.t} opacity={o}>
              <path d={`M ${x} ${Y - 8} l 7 -9 l -7 -9 l -7 9 z`} fill={p.target ? 'none' : C.amber} stroke={p.target ? C.redHot : 'none'} strokeWidth={2} />
              <text x={x} y={Y + 30} fontSize={17} fill={p.target ? C.redHot : C.amber} textAnchor="middle" fontFamily={SANS}>
                {p.t}
              </text>
            </g>
          );
        })}
        {/* 指针 */}
        <line x1={mx} x2={mx} y1={Y - 34} y2={Y + 14} stroke={C.redHot} strokeWidth={3} />
        <path d={`M ${mx - 9} ${Y - 40} L ${mx + 9} ${Y - 40} L ${mx} ${Y - 30} Z`} fill={C.redHot} />
        {out === 'left' ? <path d={`M ${L - 30} ${Y} l 16 -10 l 0 20 z`} fill={C.redHot} /> : null}
        {out === 'right' ? <path d={`M ${R + 30} ${Y} l -16 -10 l 0 20 z`} fill={C.redHot} /> : null}
      </svg>
      {/* 读数 */}
      <div
        style={{
          position: 'absolute',
          left: Math.min(Math.max(mx - 120, 20), 1920 - 280),
          top: Y + 56,
          width: 240,
          textAlign: 'center',
          fontFamily: MONO,
          fontWeight: 700,
          fontSize: 26,
          color: '#fff',
          background: 'rgba(150,15,18,0.9)',
          padding: '4px 0',
          letterSpacing: 1,
        }}
      >
        {lab}
      </div>
    </div>
  );
};
