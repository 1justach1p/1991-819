import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FPS, LINES } from '../lib/timeline';
import { SANS } from '../lib/style';

/** 字幕：按游戏过场动画的习惯，小号白字、淡阴影、没有底框，关键词不变色，放在画面约 84% 的高度 */
export const Subtitles: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const ln = LINES.find((l) => t >= l.start && t < l.start + l.dur + 0.35);
  if (!ln) return null;
  const lt = t - ln.start;
  const idx = ln.chunks.findIndex((c, i) => lt >= c.from && (i === ln.chunks.length - 1 || lt < ln.chunks[i + 1].from));
  const ch = ln.chunks[Math.max(0, idx)];
  const appear = interpolate(lt - ch.from, [0, 0.12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(lt, [ln.dur + 0.1, ln.dur + 0.35], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 884, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div
        style={{
          opacity: Math.min(appear, fadeOut),
          fontFamily: SANS,
          fontWeight: 500,
          fontSize: 36,
          lineHeight: 1.3,
          letterSpacing: 1.5,
          color: '#f3f2ee',
          textShadow: '0 0 3px rgba(0,0,0,0.85), 0 1px 2px rgba(0,0,0,0.9), 0 0 12px rgba(0,0,0,0.5)',
          maxWidth: 1400,
          textAlign: 'center',
        }}
      >
        {ch.text}
      </div>
    </div>
  );
};
