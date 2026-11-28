import React from 'react';
import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FANG, MONO, rnd, SERIF } from '../lib/style';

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

/** 对焦的程度：at 帧起在 len 帧内从 0（全清晰）变到 1（重点以外全部虚化） */
export const focusP = (f: number, at: number, len = 12) => interpolate(f, [at, at + len], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });

/** 不是重点的文字：随 p 虚化、变暗（p 由 focusP 算出） */
export const Soft: React.FC<{ p: number; children: React.ReactNode; inline?: boolean; style?: React.CSSProperties }> = ({ p, children, inline, style }) => {
  const st: React.CSSProperties = { filter: p > 0.002 ? `blur(${(p * 3.4).toFixed(2)}px)` : undefined, opacity: 1 - 0.55 * p, ...style };
  return inline ? <span style={{ display: 'inline-block', ...st }}>{children}</span> : <div style={st}>{children}</div>;
};

/** 扫描件对焦：整张虚化变暗，只在椭圆 (cx, cy, rx, ry，均为容器的百分比) 内保持清晰，边缘柔和过渡 */
export const FocusImage: React.FC<{ src: string; p: number; cx: number; cy: number; rx: number; ry: number; imgStyle?: React.CSSProperties }> = ({
  src,
  p,
  cx,
  cy,
  rx,
  ry,
  imgStyle,
}) => {
  const mask = `radial-gradient(ellipse ${rx}% ${ry}% at ${cx}% ${cy}%, #000 55%, transparent 100%)`;
  const base = imgStyle?.filter ?? '';
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Img src={staticFile(src)} style={{ ...imgStyle, filter: `${base} blur(${(p * 3.4).toFixed(2)}px) brightness(${(1 - 0.4 * p).toFixed(3)})` }} />
      {p > 0.002 ? (
        <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask, opacity: p }}>
          <Img src={staticFile(src)} style={imgStyle} />
        </div>
      ) : null}
    </div>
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

/** 人物：一张冲印出来的照片，白边下方打字标注姓名与身份 */
export const PersonCard: React.FC<{
  photo: string;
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
  tilt?: number;
}> = ({ photo, name, ru, role, inAt, x, y, w = 520, tremble, photoPos = 'center', photoNote, tilt = -1.4 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - inAt, fps, config: { damping: 200 }, durationInFrames: 18 });
  const shake = tremble !== undefined && f > tremble ? { dx: (rnd(f * 3.3) - 0.5) * 5, dy: (rnd(f * 5.1) - 0.5) * 4 } : { dx: 0, dy: 0 };
  const ph = Math.round(w * 0.78);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        opacity: p,
        translate: `${shake.dx}px ${(1 - p) * 40 + shake.dy}px`,
        rotate: `${tilt}deg`,
        background: '#e6e1d4',
        padding: '14px 14px 0',
        boxSizing: 'border-box',
        boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
      }}
    >
      <div style={{ height: ph, overflow: 'hidden', background: '#222' }}>
        <Img src={staticFile(photo)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: photoPos, filter: 'grayscale(1) contrast(1.1)' }} />
      </div>
      <div style={{ padding: '12px 6px 16px', color: '#1d1c1a' }}>
        <div style={{ fontFamily: SERIF, fontSize: Math.round(w * 0.09), letterSpacing: 4 }}>{name}</div>
        <div style={{ fontFamily: MONO, fontSize: 19, color: '#5a5650', marginTop: 2, letterSpacing: 1 }}>{ru}</div>
        <div style={{ fontFamily: FANG, fontSize: 24, color: '#34312c', marginTop: 6 }}>{role}</div>
        {photoNote ? <div style={{ fontFamily: FANG, fontSize: 18, color: '#6a655c', marginTop: 4 }}>{photoNote}</div> : null}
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
