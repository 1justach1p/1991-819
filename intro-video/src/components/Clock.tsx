import React from 'react';
import { SANS } from '../lib/style';

/** 墙上的圆形挂钟：米白表盘、黑色指针、红色秒针、玻璃反光。
 *  hours 为带小数的小时（时针和分针都由它决定）；seconds 不传则不画秒针（延时摄影式快进时用） */
export const WallClock: React.FC<{ x: number; y: number; r: number; hours: number; seconds?: number; style?: React.CSSProperties }> = ({ x, y, r, hours, seconds, style }) => {
  const h = ((hours % 12) + 12) % 12;
  const m = (hours % 1) * 60;
  const ha = (h / 12) * 360;
  const ma = (m / 60) * 360;
  const sa = seconds === undefined ? 0 : (seconds / 60) * 360;
  const pad = 40;
  const hand = (deg: number, len: number, tail: number, w: number, color: string) => (
    <g transform={`rotate(${deg})`}>
      <path d={`M ${-w / 2} ${tail} L ${-w * 0.28} ${-len} L ${w * 0.28} ${-len} L ${w / 2} ${tail} Z`} fill={color} />
    </g>
  );
  return (
    <svg width={r * 2 + pad * 2} height={r * 2 + pad * 2} style={{ position: 'absolute', left: x - r - pad, top: y - r - pad, overflow: 'visible', ...style }}>
      <defs>
        <radialGradient id="clockFace" cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#f1ece0" />
          <stop offset="75%" stopColor="#e2dccd" />
          <stop offset="100%" stopColor="#c9c1ae" />
        </radialGradient>
        <linearGradient id="clockRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4a4642" />
          <stop offset="50%" stopColor="#1e1c1a" />
          <stop offset="100%" stopColor="#0f0e0d" />
        </linearGradient>
        <linearGradient id="clockGlass" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.32)" />
          <stop offset="45%" stopColor="rgba(255,255,255,0.04)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <filter id="clockShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy={r * 0.05} stdDeviation={r * 0.06} floodColor="#000" floodOpacity="0.7" />
        </filter>
      </defs>
      <g transform={`translate(${r + pad} ${r + pad})`}>
        <circle r={r} fill="url(#clockRim)" filter="url(#clockShadow)" />
        <circle r={r * 0.9} fill="url(#clockFace)" />
        <circle r={r * 0.9} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={r * 0.015} />
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * Math.PI * 2;
          const big = i % 5 === 0;
          const r1 = r * (big ? 0.72 : 0.8), r2 = r * 0.85;
          return (
            <line key={i} x1={Math.sin(a) * r1} y1={-Math.cos(a) * r1} x2={Math.sin(a) * r2} y2={-Math.cos(a) * r2} stroke="#1b1a18" strokeWidth={r * (big ? 0.028 : 0.008)} />
          );
        })}
        {Array.from({ length: 12 }, (_, i) => {
          const n = i + 1;
          const a = (n / 12) * Math.PI * 2;
          return (
            <text key={n} x={Math.sin(a) * r * 0.58} y={-Math.cos(a) * r * 0.58 + r * 0.07} fontSize={r * 0.19} fill="#1b1a18" textAnchor="middle" fontFamily={SANS} fontWeight={700}>
              {n}
            </text>
          );
        })}
        {hand(ha, r * 0.46, r * 0.1, r * 0.06, '#151413')}
        {hand(ma, r * 0.7, r * 0.12, r * 0.04, '#151413')}
        {seconds === undefined ? null : (
          <g transform={`rotate(${sa})`}>
            <line x1={0} y1={r * 0.18} x2={0} y2={-r * 0.76} stroke="#b3211b" strokeWidth={r * 0.012} />
            <circle r={r * 0.035} fill="#b3211b" />
          </g>
        )}
        <circle r={r * 0.025} fill="#2a2826" />
        <path d={`M ${-r * 0.8} ${-r * 0.1} A ${r * 0.85} ${r * 0.85} 0 0 1 ${r * 0.35} ${-r * 0.78} A ${r} ${r} 0 0 0 ${-r * 0.8} ${-r * 0.1} Z`} fill="url(#clockGlass)" />
      </g>
    </svg>
  );
};
