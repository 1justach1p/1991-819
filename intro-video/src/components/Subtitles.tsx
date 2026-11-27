import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FPS, LINES } from '../lib/timeline';
import { C, SANS } from '../lib/style';

/** 把一条字幕里的高亮词标出来；词被念到的那一刻变色 */
const renderChunk = (text: string, hls: { text: string; at: number }[], t: number) => {
  type Seg = { s: string; hl?: { at: number } };
  let segs: Seg[] = [{ s: text }];
  for (const h of hls) {
    const word = h.text.replace(/[“”]/g, '');
    const next: Seg[] = [];
    for (const sg of segs) {
      if (sg.hl || !sg.s.includes(word)) {
        next.push(sg);
        continue;
      }
      const i = sg.s.indexOf(word);
      if (i > 0) next.push({ s: sg.s.slice(0, i) });
      next.push({ s: word, hl: { at: h.at } });
      if (i + word.length < sg.s.length) next.push({ s: sg.s.slice(i + word.length) });
    }
    segs = next;
  }
  return segs.map((sg, i) => {
    if (!sg.hl) return <span key={i}>{sg.s}</span>;
    const p = interpolate(t, [sg.hl.at - 0.05, sg.hl.at + 0.2], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <span
        key={i}
        style={{
          color: p > 0.5 ? '#ff5a46' : C.white,
          textShadow: p > 0.5 ? '0 0 18px rgba(255,60,40,0.55), 0 2px 3px #000' : undefined,
          fontWeight: 700,
        }}
      >
        {sg.s}
      </span>
    );
  });
};

/** 底部中文字幕：半透明黑底 + 描边，防止和画面混在一起 */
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
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 78, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div
        style={{
          opacity: Math.min(appear, fadeOut),
          background: 'rgba(0,0,0,0.58)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 6,
          padding: '12px 34px 14px',
          fontFamily: SANS,
          fontWeight: 500,
          fontSize: 52,
          lineHeight: 1.25,
          letterSpacing: 3,
          color: C.white,
          WebkitTextStroke: '1.5px rgba(0,0,0,0.85)',
          paintOrder: 'stroke fill',
          textShadow: '0 2px 4px rgba(0,0,0,0.95)',
          maxWidth: 1600,
          textAlign: 'center',
        }}
      >
        {renderChunk(ch.text, ln.hl.map((h) => ({ text: h.text, at: h.at })), lt)}
      </div>
    </div>
  );
};
