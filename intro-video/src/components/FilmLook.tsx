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

/** 电视节目翻录到录像带的质感（叠在画面上，字幕不受影响）：
 *  抬起的黑位偏青、亮部偏暖，彩色噪点，隔行扫描线，偶尔滚过的跟踪噪条，画面最底部的磁头切换噪声，轻微暗角 */
export const TapeLook: React.FC = () => {
  const f = useCurrentFrame();
  const seg = Math.floor(f / 50);
  const band = rnd(seg * 3.7 + 1) > 0.72; // 约四分之一的时间段有一条跟踪噪条滚过
  const bandY = ((f % 50) / 50) * 115 - 8;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'rgb(12,22,25)', mixBlendMode: 'lighten', opacity: 0.6 }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(255,150,100,0.10), rgba(90,170,200,0.08))', mixBlendMode: 'soft-light' }} />
      <NoiseCanvas seed={f + 1} w={640} h={360} contrast={1.3} mono={false} style={{ opacity: 0.045, mixBlendMode: 'screen' }} />
      <NoiseCanvas seed={f * 3 + 2} w={480} h={270} contrast={1.4} style={{ opacity: 0.07, mixBlendMode: 'overlay' }} />
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, #ff5040 0px, #ff5040 1px, #50ff60 1px, #50ff60 2px, #4060ff 2px, #4060ff 3px)',
          mixBlendMode: 'multiply',
          opacity: 0.16,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 1px, transparent 1px, transparent 3px)',
          opacity: 0.35,
        }}
      />
      {band ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: `${bandY}%`, height: '3%', overflow: 'hidden', opacity: 0.4, mixBlendMode: 'screen' }}>
          <NoiseCanvas seed={f * 5 + 9} w={480} h={10} contrast={2.2} style={{ filter: 'blur(0.6px)' }} />
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 14, overflow: 'hidden', opacity: 0.55 }}>
        <NoiseCanvas seed={f * 7 + 5} w={320} h={4} contrast={1.8} mono={false} />
      </div>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.38) 100%)' }} />
    </AbsoluteFill>
  );
};

/** 录像带的色彩溢出（红、蓝通道错开并横向晕开，绿通道保持清晰）与横向撕裂。
 *  #vhs 一直加在画面上；#tear 只在切换处和偶发的跟踪错误时加，tear 为最大横移像素 */
export const TapeFilters: React.FC<{ tear: number; seed: number }> = ({ tear, seed }) => (
  <svg width={0} height={0} style={{ position: 'absolute' }}>
    <defs>
      <filter id="vhs" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feOffset in="r" dx={3} result="r1" />
        <feGaussianBlur in="r1" stdDeviation="2.4 0" result="r2" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feOffset in="b" dx={-2} result="b1" />
        <feGaussianBlur in="b1" stdDeviation="2.4 0" result="b2" />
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
