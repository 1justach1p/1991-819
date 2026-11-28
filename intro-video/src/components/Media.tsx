import React from 'react';
import { Audio, Video } from '@remotion/media';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { archiveFilter, SANS } from '../lib/style';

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
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.35) 100%)' }} />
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
  /** 同期声音量（0–1）。只给保留了现场声或俄语原声的录像用，音频在 public/audio/clip/ 下同名 */
  sound?: number;
}> = ({ src, trimBefore = 0, dur, filter = archiveFilter(0.3, 0.8, 1.2, 0.2), kb = { scale: [1.04, 1.12] }, playbackRate = 1, sound = 0 }) => {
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
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.35) 100%)' }} />
      {sound > 0 ? (
        <Audio
          src={staticFile(src.replace(/^video\//, 'audio/clip/').replace(/\.mp4$/, '.mp3'))}
          trimBefore={trimBefore}
          volume={(fr) => sound * interpolate(fr, [0, 6, dur - 6, dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
        />
      ) : null}
    </AbsoluteFill>
  );
};

/** 录像同期声的统一音量：大约和旁白时被压低的背景音乐一样响 */
export const CLIP_SOUND = 0.4;

/** 画面标注：一行简短的白字（时间、地点），左上或左下；素材来源统一写在 intro/CREDITS.md */
export const Caption: React.FC<{ text: string; delay?: number; top?: boolean; backing?: boolean }> = ({ text, delay = 6, top = false, backing = false }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [delay, delay + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: 92,
        ...(top ? { top: 76 } : { bottom: 236 }),
        opacity: o * 0.92,
        fontFamily: SANS,
        fontSize: 26,
        letterSpacing: 2,
        color: '#f3f2ee',
        // 画面太亮时（福罗斯录像的浅色衬衫）垫一条向右渐隐的深色衬底，不做成硬边的底框
        ...(backing ? { background: 'linear-gradient(90deg, rgba(0,0,0,0.62), rgba(0,0,0,0.5) 72%, rgba(0,0,0,0))', padding: '7px 60px 8px 16px', marginLeft: -16 } : {}),
        textShadow: '0 0 3px rgba(0,0,0,0.95), 0 1px 2px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.85), 0 0 26px rgba(0,0,0,0.6)',
      }}
    >
      {text}
    </div>
  );
};
