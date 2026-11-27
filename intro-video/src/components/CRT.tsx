import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { NoiseCanvas } from './FilmLook';
import { rnd } from '../lib/style';

/** 老式显像管电视机：屏幕里放 children，带扫描线、轻微翻滚、噪点和屏幕弧面高光 */
export const CRT: React.FC<{ w: number; h: number; x: number; y: number; children: React.ReactNode; noise?: number }> = ({ w, h, x, y, children, noise = 0.12 }) => {
  const f = useCurrentFrame();
  const roll = (f * 1.6) % (h + 120);
  const jitter = rnd(f * 1.9) > 0.93 ? (rnd(f) - 0.5) * 10 : 0;
  const sw = w - 120, sh = h - 140;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      {/* 机壳 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 34,
          background: 'linear-gradient(160deg, #3a3129 0%, #241e19 60%, #15110e 100%)',
          boxShadow: '0 40px 90px rgba(0,0,0,0.8), inset 0 2px 0 rgba(255,255,255,0.08)',
        }}
      />
      {/* 屏幕 */}
      <div
        style={{
          position: 'absolute',
          left: 40,
          top: 40,
          width: sw,
          height: sh,
          borderRadius: '42px / 36px',
          overflow: 'hidden',
          background: '#05070a',
          boxShadow: 'inset 0 0 60px rgba(0,0,0,0.9)',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, translate: `${jitter}px 0px` }}>{children}</div>
        <NoiseCanvas seed={f * 3 + 11} w={200} h={150} contrast={1.6} style={{ opacity: noise, mixBlendMode: 'screen', imageRendering: 'pixelated' }} />
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 2px, transparent 2px, transparent 5px)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: roll - 120, height: 120, background: 'linear-gradient(180deg, transparent, rgba(255,255,255,0.06), transparent)' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 35% 25%, rgba(255,255,255,0.12), transparent 45%), radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.7) 100%)' }} />
      </div>
      {/* 旋钮 */}
      <div style={{ position: 'absolute', right: 26, bottom: 28, display: 'flex', gap: 18 }}>
        {[0, 1].map((i) => (
          <div key={i} style={{ width: 22, height: 22, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #6a5d4f, #1c1712)' }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 50, bottom: 34, fontFamily: '"Courier New", monospace', fontSize: 16, letterSpacing: 4, color: 'rgba(200,180,150,0.45)' }}>РУБИН</div>
    </div>
  );
};

/** 电视里的《天鹅湖》：舞台、幕布、追光和片名 */
export const SwanLakeScreen: React.FC = () => {
  const f = useCurrentFrame();
  const sway = Math.sin(f / 30) * 6;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #0a1428 0%, #0c1830 55%, #121a22 100%)', filter: 'grayscale(0.55) contrast(1.1)' }}>
      {/* 幕布 */}
      {[0, 1].map((side) => (
        <div
          key={side}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            [side ? 'right' : 'left']: 0,
            width: '22%',
            background: 'repeating-linear-gradient(90deg, #4a0d10 0px, #6e1519 18px, #3a0a0c 36px)',
            boxShadow: 'inset -20px 0 40px rgba(0,0,0,0.6)',
          }}
        />
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '13%', background: 'repeating-linear-gradient(90deg, #561014 0px, #7a1a1e 22px, #3e0b0d 44px)' }} />
      {/* 追光与湖面 */}
      <div style={{ position: 'absolute', left: '30%', right: '30%', bottom: '8%', height: '22%', borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(220,230,255,0.4), transparent 70%)' }} />
      {/* 一只天鹅的剪影（简化） */}
      <svg viewBox="0 0 200 120" style={{ position: 'absolute', left: '40%', width: '20%', bottom: '14%', translate: `${sway}px 0px`, opacity: 0.85 }}>
        <path d="M60 90 C 40 92, 30 80, 48 74 C 70 66, 110 78, 132 70 C 128 56, 120 40, 124 26 C 128 14, 142 12, 146 22 C 140 22, 134 26, 136 34 C 138 48, 150 64, 146 80 C 140 96, 96 100, 60 90 Z" fill="#e8edf5" />
      </svg>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-start', paddingTop: '17%' }}>
        <div style={{ fontFamily: '"Courier New", serif', fontWeight: 700, fontSize: 64, color: '#f2f2f2', letterSpacing: 10, textShadow: '0 0 20px rgba(255,255,255,0.4)' }}>ЛЕБЕДИНОЕ ОЗЕРО</div>
        <div style={{ fontFamily: '"Courier New", serif', fontSize: 28, color: '#cfd6e2', letterSpacing: 8, marginTop: 14 }}>П. И. ЧАЙКОВСКИЙ</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
