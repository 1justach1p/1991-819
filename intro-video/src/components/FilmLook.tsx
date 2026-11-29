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

/** 显像管电视上播放、再凑近翻拍的质感（叠在画面上，字幕不受影响）：
 *  竖向的 RGB 荧光条纹、细扫描线、抬起的黑位偏青、亮部偏暖、轻微噪点与暗角。
 *  条纹间距 6px、扫描线 4px：导出 720p 缩小后仍不会出现摩尔纹 */
export const TapeLook: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'rgb(12,22,25)', mixBlendMode: 'lighten', opacity: 0.6 }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(255,150,100,0.10), rgba(90,170,200,0.08))', mixBlendMode: 'soft-light' }} />
      <NoiseCanvas seed={f + 1} w={640} h={360} contrast={1.3} mono={false} style={{ opacity: 0.04, mixBlendMode: 'screen' }} />
      <NoiseCanvas seed={f * 3 + 2} w={480} h={270} contrast={1.4} style={{ opacity: 0.06, mixBlendMode: 'overlay' }} />
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, #ff4a3a 0px, #ff4a3a 2px, #46ff5a 2px, #46ff5a 4px, #3a5cff 4px, #3a5cff 6px)',
          mixBlendMode: 'multiply',
          opacity: 0.26,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.5) 0px, rgba(0,0,0,0.5) 1px, transparent 1px, transparent 4px)',
          opacity: 0.35,
        }}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%)' }} />
    </AbsoluteFill>
  );
};

/** 显像管的色彩溢出（红、蓝通道错开并横向晕开，绿通道保持清晰）与换台时的横向撕裂。
 *  #vhs 一直加在画面上；#tear 只在段落切换处加，tear 为最大横移像素。
 *  错开的距离和晕开的宽度都只有原来的一半左右：原来红右移 3px、蓝左移 2px、各晕开 2.4px，
 *  画面里的说明文字、地图国名这类小字会出现明显的红蓝重影 */
export const TapeFilters: React.FC<{ tear: number; seed: number }> = ({ tear, seed }) => (
  <svg width={0} height={0} style={{ position: 'absolute' }}>
    <defs>
      <filter id="vhs" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feOffset in="r" dx={1.6} result="r1" />
        <feGaussianBlur in="r1" stdDeviation="1.3 0" result="r2" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feOffset in="b" dx={-1.1} result="b1" />
        <feGaussianBlur in="b1" stdDeviation="1.3 0" result="b2" />
        <feBlend in="r2" in2="g" mode="screen" result="rg" />
        <feBlend in="rg" in2="b2" mode="screen" />
      </filter>
      <filter id="tear" x="-10%" y="0" width="120%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.0006 0.045" numOctaves={1} seed={seed} result="n" />
        <feComponentTransfer in="n" result="m">
          <feFuncR type="discrete" tableValues="0 0.5 0.5 0.5 0.5 1" />
          <feFuncG type="linear" slope={0} intercept={0.5} />
        </feComponentTransfer>
        <feDisplacementMap in="SourceGraphic" in2="m" scale={tear} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
  </svg>
);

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
