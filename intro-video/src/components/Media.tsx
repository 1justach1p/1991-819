import React from 'react';
import { Video } from '@remotion/media';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { archiveFilter, C, MONO, SANS } from '../lib/style';

type KB = { scale: [number, number]; x?: [number, number]; y?: [number, number] };

/** 缓慢推拉的照片（Ken Burns）+ 暗角。dur 为推拉时长（帧） */
export const KenBurns: React.FC<{
  src: string;
  dur: number;
  kb?: KB;
  filter?: string;
  fit?: 'cover' | 'contain';
  origin?: string;
  style?: React.CSSProperties;
}> = ({ src, dur, kb = { scale: [1.05, 1.18] }, filter = archiveFilter(), fit = 'cover', origin = 'center', style }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin) });
  const x = kb.x ?? [0, 0];
  const y = kb.y ?? [0, 0];
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000', ...style }}>
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: fit,
          filter,
          transformOrigin: origin,
          scale: String(kb.scale[0] + (kb.scale[1] - kb.scale[0]) * p),
          translate: `${x[0] + (x[1] - x[0]) * p}% ${y[0] + (y[1] - y[0]) * p}%`,
        }}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.6) 100%)' }} />
    </AbsoluteFill>
  );
};

/** 档案影像：去饱和、慢推，左上角标注资料来源 */
export const ArchiveClip: React.FC<{
  src: string;
  trimBefore?: number;
  dur: number;
  filter?: string;
  kb?: KB;
  playbackRate?: number;
}> = ({ src, trimBefore = 0, dur, filter = archiveFilter(0.3, 0.8, 1.2, 0.2), kb = { scale: [1.04, 1.12] }, playbackRate = 1 }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const x = kb.x ?? [0, 0];
  const y = kb.y ?? [0, 0];
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Video
        src={staticFile(src)}
        trimBefore={trimBefore}
        muted
        playbackRate={playbackRate}
        objectFit="cover"
        style={{
          width: '100%',
          height: '100%',
          filter: `${filter} blur(0.6px)`,
          scale: String(kb.scale[0] + (kb.scale[1] - kb.scale[0]) * p),
          translate: `${x[0] + (x[1] - x[0]) * p}% ${y[0] + (y[1] - y[0]) * p}%`,
        }}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(0,0,0,0.7) 100%)' }} />
    </AbsoluteFill>
  );
};

/** 画面左下（字幕上方）的小标签：日期、地点，下面一行是资料来源 */
export const Caption: React.FC<{ text: string; sub?: string; delay?: number; top?: boolean }> = ({ text, sub, delay = 6, top = false }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [delay, delay + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        ...(top ? { top: 215 } : { bottom: 220 }),
        opacity: o,
        translate: `${(1 - o) * -16}px 0px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 6, height: 34, background: C.red }} />
        <div style={{ fontFamily: SANS, fontSize: 30, color: C.white, letterSpacing: 2, textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}>{text}</div>
      </div>
      {sub ? (
        <div style={{ marginLeft: 20, fontFamily: MONO, fontSize: 20, color: 'rgba(236,235,230,0.65)', letterSpacing: 1, textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}>{sub}</div>
      ) : null}
    </div>
  );
};
