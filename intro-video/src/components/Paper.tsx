import React from 'react';
import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FANG, MONO, rnd, SANS, SERIF } from '../lib/style';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 打字机逐字出现。start 帧开始，cps 每秒字数 */
export const Typewriter: React.FC<{
  text: string;
  start: number;
  cps?: number;
  style?: React.CSSProperties;
  cursor?: boolean;
}> = ({ text, start, cps = 18, style, cursor = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chars = [...text];
  const n = Math.max(0, Math.min(chars.length, Math.floor(((f - start) / fps) * cps)));
  const done = n >= chars.length;
  const blink = Math.floor(f / 8) % 2 === 0;
  if (f < start) return <div style={{ ...style, visibility: 'hidden' }}>{text}</div>;
  const showCursor = cursor && (!done || blink) && f < start + (chars.length / cps) * fps + fps * 1.5;
  return (
    <div style={{ ...style, position: 'relative' }}>
      <span>{chars.slice(0, n).join('')}</span>
      <span style={{ position: 'relative', display: 'inline-block', width: 0 }}>
        {showCursor ? (
          <span style={{ position: 'absolute', left: 2, top: '0.12em', width: '0.5em', height: '0.95em', background: 'currentColor', opacity: 0.75 }} />
        ) : null}
      </span>
      <span style={{ visibility: 'hidden' }}>{chars.slice(n).join('')}</span>
    </div>
  );
};

/** 纸张卡片（档案、电报、命令）。in 帧滑入 */
export const Paper: React.FC<{
  x: number;
  y: number;
  w: number;
  h?: number;
  inAt: number;
  rotate?: number;
  children: React.ReactNode;
  from?: 'right' | 'left' | 'bottom' | 'fade';
  dark?: boolean;
}> = ({ x, y, w, h, inAt, rotate = -1.5, children, from = 'right', dark = false }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - inAt, fps, config: { damping: 200 }, durationInFrames: 22 });
  const off = (1 - p) * (from === 'right' ? 700 : from === 'left' ? -700 : 0);
  const offY = from === 'bottom' ? (1 - p) * 600 : 0;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        opacity: from === 'fade' ? p : f < inAt ? 0 : 1,
        translate: `${off}px ${offY}px`,
        rotate: `${rotate}deg`,
        background: dark
          ? 'linear-gradient(160deg, #1d1c1a, #121211)'
          : `linear-gradient(160deg, ${C.paper} 0%, #cfc2a4 55%, ${C.paperDark} 100%)`,
        boxShadow: '0 30px 60px rgba(0,0,0,0.65), 0 0 0 1px rgba(0,0,0,0.25)',
        padding: '44px 54px',
        boxSizing: 'border-box',
        color: dark ? C.white : C.ink,
        overflow: 'hidden',
      }}
    >
      {/* 纸纹 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: dark ? 0.15 : 0.35,
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(0,0,0,0.035) 0px, rgba(0,0,0,0.035) 1px, transparent 1px, transparent 4px), radial-gradient(ellipse at 20% 30%, rgba(120,90,40,0.25), transparent 60%), radial-gradient(ellipse at 80% 80%, rgba(90,60,20,0.3), transparent 55%)',
          pointerEvents: 'none',
        }}
      />
      <div style={{ position: 'relative' }}>{children}</div>
    </div>
  );
};

/** 红笔划线：start 帧开始画，dur 帧画完。wobble 让线条像手写 */
export const RedLine: React.FC<{ w: number; start: number; dur?: number; color?: string; thick?: number; style?: React.CSSProperties; seed?: number }> = ({
  w,
  start,
  dur = 12,
  color = C.red,
  thick = 6,
  style,
  seed = 1,
}) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const pts = Array.from({ length: 9 }, (_, i) => `${(i / 8) * w},${10 + (rnd(seed * 10 + i) - 0.5) * 5}`).join(' L ');
  const len = w * 1.05;
  return (
    <svg width={w} height={20} style={{ position: 'absolute', overflow: 'visible', ...style }}>
      <path d={`M ${pts}`} fill="none" stroke={color} strokeWidth={thick} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} opacity={0.88} />
    </svg>
  );
};

/** 红笔圈画（椭圆） */
export const RedCircle: React.FC<{ w: number; h: number; start: number; dur?: number; style?: React.CSSProperties }> = ({ w, h, start, dur = 16, style }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const rx = w / 2, ry = h / 2;
  const d = `M ${w * 0.92} ${ry * 0.55} C ${w * 1.05} ${h * 0.95}, ${w * 0.1} ${h * 1.12}, ${w * 0.02} ${ry} C ${-w * 0.05} ${-h * 0.1}, ${w * 0.9} ${-h * 0.2}, ${w * 1.02} ${ry * 1.1}`;
  const len = Math.PI * (rx + ry) * 1.25;
  return (
    <svg width={w} height={h} style={{ position: 'absolute', overflow: 'visible', ...style }}>
      <path d={d} fill="none" stroke={C.red} strokeWidth={5} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} opacity={0.85} />
    </svg>
  );
};

/** 红色印章：砸下来的效果 */
export const Stamp: React.FC<{ text: string; sub?: string; at: number; x: number; y: number; size?: number; rotate?: number; color?: string }> = ({
  text,
  sub,
  at,
  x,
  y,
  size = 96,
  rotate = -12,
  color = C.redHot,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const p = interpolate(f, [at, at + 5], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        rotate: `${rotate}deg`,
        scale: String(2.2 - 1.2 * p),
        opacity: 0.2 + 0.7 * p,
        border: `${Math.round(size / 14)}px solid ${color}`,
        borderRadius: 10,
        padding: `${size * 0.08}px ${size * 0.3}px`,
        color,
        fontFamily: SERIF,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 1.05,
        letterSpacing: size * 0.12,
        textAlign: 'center',
        mixBlendMode: 'multiply',
        filter: 'url(#roughen)',
        whiteSpace: 'nowrap',
      }}
    >
      {text}
      {sub ? <div style={{ fontFamily: MONO, fontSize: size * 0.28, letterSpacing: 4, fontWeight: 700, marginTop: 4 }}>{sub}</div> : null}
    </div>
  );
};

/** 印章边缘做旧用的 SVG 滤镜（放一次即可） */
export const RoughenFilter: React.FC = () => (
  <svg width={0} height={0} style={{ position: 'absolute' }}>
    <filter id="roughen">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} />
      <feDisplacementMap in="SourceGraphic" scale={5} />
    </filter>
  </svg>
);

/** 人物/阵营卡片 */
export const PersonCard: React.FC<{
  photo?: string;
  name: string;
  ru: string;
  role: string;
  inAt: number;
  x: number;
  y: number;
  w?: number;
  tremble?: number; // 从哪一帧开始颤抖
  photoPos?: string;
  photoNote?: string; // 照片说明，例如拍摄时间
}> = ({ photo, name, ru, role, inAt, x, y, w = 520, tremble, photoPos = 'center', photoNote }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - inAt, fps, config: { damping: 200 }, durationInFrames: 20 });
  const shake = tremble !== undefined && f > tremble ? { dx: (rnd(f * 3.3) - 0.5) * 5, dy: (rnd(f * 5.1) - 0.5) * 4 } : { dx: 0, dy: 0 };
  const ph = Math.round(w * 0.72);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        opacity: p,
        translate: `${(1 - p) * -60 + shake.dx}px ${shake.dy}px`,
        background: '#141414',
        border: '1px solid rgba(255,255,255,0.12)',
        boxShadow: '0 30px 70px rgba(0,0,0,0.7)',
      }}
    >
      <div style={{ height: ph, overflow: 'hidden', position: 'relative', background: '#222' }}>
        {photo ? (
          <Img src={staticFile(photo)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: photoPos, filter: 'grayscale(1) contrast(1.15) brightness(0.9)' }} />
        ) : (
          <svg viewBox="0 0 100 72" style={{ width: '100%', height: '100%' }}>
            <rect width="100" height="72" fill="#1c1c1c" />
            <circle cx="50" cy="30" r="14" fill="#2c2c2c" />
            <path d="M22 72 C24 50, 76 50, 78 72 Z" fill="#2c2c2c" />
            <text x="50" y="66" fontSize="5" fill="#555" textAnchor="middle" fontFamily="Courier New">НЕТ ФОТО</text>
          </svg>
        )}
        <div style={{ position: 'absolute', left: 0, top: 0, background: C.red, color: '#fff', fontFamily: MONO, fontSize: 18, padding: '4px 12px', letterSpacing: 2 }}>
          ДОСЬЕ
        </div>
        {photoNote ? (
          <div style={{ position: 'absolute', right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', color: 'rgba(236,235,230,0.8)', fontFamily: SANS, fontSize: 18, padding: '4px 10px' }}>{photoNote}</div>
        ) : null}
      </div>
      <div style={{ padding: '18px 24px 22px', borderTop: `4px solid ${C.red}` }}>
        <div style={{ fontFamily: SERIF, fontSize: 50, color: C.white, letterSpacing: 4 }}>{name}</div>
        <div style={{ fontFamily: MONO, fontSize: 22, color: 'rgba(236,235,230,0.6)', marginTop: 4, letterSpacing: 1 }}>{ru}</div>
        <div style={{ fontFamily: SANS, fontSize: 26, color: C.amber, marginTop: 10 }}>{role}</div>
      </div>
    </div>
  );
};

export const DocTitle: React.FC<{ ru: string; cn: string; size?: number }> = ({ ru, cn, size = 44 }) => (
  <div style={{ textAlign: 'center', marginBottom: 26 }}>
    <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: size * 0.62, letterSpacing: 6 }}>{ru}</div>
    <div style={{ fontFamily: SERIF, fontSize: size, letterSpacing: 8, marginTop: 6 }}>{cn}</div>
    <div style={{ height: 2, background: 'rgba(0,0,0,0.6)', marginTop: 14 }} />
  </div>
);

export const DocLine: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ children, size = 34, style }) => (
  <div style={{ fontFamily: FANG, fontSize: size, lineHeight: 1.6, position: 'relative', ...style }}>{children}</div>
);
