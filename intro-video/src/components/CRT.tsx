import React from 'react';
import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame } from 'remotion';
import { NoiseCanvas } from './FilmLook';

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

/** 一台真实的苏联电视机（“电子 25TC-421D”的照片，Commons，CC BY 2.0），屏幕里放 children（按 1440×1080 的 4:3 画面排版）。
 *  push 从 0 到 1：镜头从整台电视越推越近，最后屏幕铺满画面，正好接上全屏的节目画面 */
const IMG = { w: 1200, h: 829 };
// 照片原本是歪着拍的，已在 scripts/prepare_assets.sh 里做透视校正，屏幕成为端正的长方形
const SCREEN = { x: 220, y: 136, w: 521, h: 380, r: 30 }; // 屏幕在校正后照片里的位置（像素）
export const TVSet: React.FC<{ push: number; children: React.ReactNode }> = ({ push, children }) => {
  const f = useCurrentFrame();
  const e = Easing.in(Easing.cubic)(Math.max(0, Math.min(1, push)));
  const s0 = 1.95, s1 = (1920 / SCREEN.w) * 1.05; // 起始取景避开照片边缘校正时拉出的部分
  const c0 = { x: 600, y: 385 }, c1 = { x: SCREEN.x + SCREEN.w / 2, y: SCREEN.y + SCREEN.h / 2 };
  const s = Math.exp(Math.log(s0) + (Math.log(s1) - Math.log(s0)) * e); // 缩放按对数插值
  const cx = c0.x + (c1.x - c0.x) * e, cy = c0.y + (c1.y - c0.y) * e;
  const k = (SCREEN.w * s) / 1440;
  return (
    <AbsoluteFill style={{ background: '#040302', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 960 - cx * s, top: 540 - cy * s, width: IMG.w * s, height: IMG.h * s }}>
        <Img src={staticFile('photos/tv_elektronika.jpg')} style={{ width: '100%', height: '100%', filter: 'brightness(0.42) contrast(1.15) saturate(0.75)' }} />
        {/* 屏幕的光照到机壳和架子上 */}
        <div
          style={{
            position: 'absolute',
            left: (SCREEN.x - 260) * s,
            top: (SCREEN.y - 220) * s,
            width: (SCREEN.w + 520) * s,
            height: (SCREEN.h + 440) * s,
            background: 'radial-gradient(ellipse at center, rgba(150,175,210,0.28), rgba(150,175,210,0) 60%)',
            mixBlendMode: 'screen',
          }}
        />
        <div style={{ position: 'absolute', left: SCREEN.x * s, top: SCREEN.y * s, width: SCREEN.w * s, height: SCREEN.h * s, borderRadius: SCREEN.r * s, overflow: 'hidden', background: '#05070a' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: 1440, height: 1080, scale: String(k), transformOrigin: 'top left' }}>{children}</div>
          <NoiseCanvas seed={f * 3 + 11} w={200} h={150} contrast={1.6} style={{ opacity: 0.07, mixBlendMode: 'screen', imageRendering: 'pixelated' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 32% 22%, rgba(255,255,255,0.14), transparent 42%), radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.65) 100%)' }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
