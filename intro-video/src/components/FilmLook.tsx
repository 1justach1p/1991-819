import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { rnd } from '../lib/style';

/** 每帧不同的噪点画布（低分辨率放大，像胶片颗粒） */
export const NoiseCanvas: React.FC<{
  w?: number;
  h?: number;
  seed: number;
  contrast?: number;
  style?: React.CSSProperties;
  mono?: boolean;
}> = ({ w = 480, h = 270, seed, contrast = 1, style, mono = true }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(w, h);
    let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      const v = Math.max(0, Math.min(255, 128 + ((s & 255) - 128) * contrast));
      d[i] = v;
      d[i + 1] = mono ? v : (v * 0.9) | 0;
      d[i + 2] = mono ? v : (v * 1.05) | 0;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [seed, w, h, contrast, mono]);
  return <canvas ref={ref} width={w} height={h} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', ...style }} />;
};

/** 全片的胶片质感：颗粒、暗角、闪烁、划痕、灰尘、扫描线 */
export const FilmLook: React.FC<{ grain?: number }> = ({ grain = 0.09 }) => {
  const f = useCurrentFrame();
  const flicker = 0.035 + rnd(f * 3.1) * 0.05;
  const scratches = [0, 1].map((k) => {
    const on = rnd(Math.floor(f / 3) * 7 + k * 31) > 0.72;
    return on ? { x: rnd(Math.floor(f / 3) * 13 + k) * 100, o: 0.12 + rnd(f + k) * 0.18 } : null;
  });
  const dust = Array.from({ length: 5 }, (_, k) => ({
    x: rnd(f * 1.7 + k * 11) * 100,
    y: rnd(f * 2.3 + k * 17) * 100,
    r: 1 + rnd(f + k * 5) * 3,
    on: rnd(f * 0.9 + k * 23) > 0.8,
  }));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <NoiseCanvas seed={f + 1} contrast={1.4} style={{ opacity: grain, mixBlendMode: 'overlay', imageRendering: 'pixelated' }} />
      <AbsoluteFill style={{ background: '#000', opacity: flicker }} />
      {scratches.map((s, i) =>
        s ? (
          <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: `${s.x}%`, width: 2, background: 'rgba(230,225,210,1)', opacity: s.o }} />
        ) : null,
      )}
      {dust.map((d, i) =>
        d.on ? (
          <div key={i} style={{ position: 'absolute', left: `${d.x}%`, top: `${d.y}%`, width: d.r, height: d.r * 1.6, borderRadius: '50%', background: 'rgba(15,15,15,0.7)' }} />
        ) : null,
      )}
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.13) 0px, rgba(0,0,0,0.13) 1px, transparent 1px, transparent 3px)',
          opacity: 0.5,
        }}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 85%, rgba(0,0,0,0.85) 100%)' }} />
    </AbsoluteFill>
  );
};

/** 老电视雪花屏 + 信号干扰（转场用）。strength 0..1 */
export const TVStatic: React.FC<{ strength: number; seed?: number }> = ({ strength, seed = 0 }) => {
  const f = useCurrentFrame();
  if (strength <= 0.001) return null;
  const bars = Array.from({ length: 4 }, (_, k) => ({
    y: rnd(f * 0.7 + k * 9 + seed) * 100,
    h: 2 + rnd(f + k * 3 + seed) * 10,
    dx: (rnd(f * 1.3 + k + seed) - 0.5) * 80,
  }));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <NoiseCanvas seed={f * 7 + 3 + seed} w={320} h={180} contrast={2.2} style={{ opacity: strength, imageRendering: 'pixelated', filter: 'contrast(1.3)' }} />
      {bars.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${b.y}%`,
            height: `${b.h}%`,
            background: 'rgba(255,255,255,0.35)',
            opacity: strength,
            translate: `${b.dx}px 0px`,
            mixBlendMode: 'screen',
          }}
        />
      ))}
    </AbsoluteFill>
  );
};
