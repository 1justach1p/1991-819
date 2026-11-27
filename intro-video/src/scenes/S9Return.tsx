import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { TVStatic } from '../components/FilmLook';
import { KenBurns } from '../components/Media';
import { Typewriter } from '../components/Paper';
import { C, LAT, MONO, PIXEL, PX } from '../lib/style';
import { hlAt, lineAt, sceneDur } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 与游戏标题画面一致的 logo */
const Logo: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - at, fps, config: { damping: 18, stiffness: 120 }, durationInFrames: 30 });
  const cn = interpolate(f, [at + 14, at + 26], [0, 1], clamp);
  const ru = interpolate(f, [at + 26, at + 40], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
      <div style={{ fontFamily: PX, fontSize: 200, lineHeight: 1, color: '#dcd2bb', letterSpacing: 10, textShadow: '9px 9px 0 #6a1f1a, 18px 18px 0 #2a0d0b', opacity: p, scale: String(1.25 - 0.25 * p) }}>1991</div>
      <div style={{ fontFamily: PIXEL, fontSize: 92, marginTop: 48, color: '#e8a33c', letterSpacing: 26, textShadow: '6px 6px 0 #000', opacity: cn }}>八 · 一 · 九</div>
      <div style={{ fontFamily: LAT, fontSize: 34, marginTop: 26, color: '#958b76', letterSpacing: 8, opacity: ru }}>ГКЧП · 19—21 АВГУСТА</div>
    </AbsoluteFill>
  );
};

export const S9Return: React.FC = () => {
  const f = useCurrentFrame();
  const dur = sceneDur('return');
  const l18 = lineAt('l18');
  const logo = hlAt('l19', '由你来决定') - 30;
  const rewind = interpolate(f, [0, 6, 20, 28], [0.95, 0.8, 0.7, 0], clamp);
  const endFade = interpolate(f, [dur - 30, dur], [0, 1], clamp);
  const dawnOut = interpolate(f, [logo - 20, logo + 10], [1, 0.18], clamp);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: dawnOut }}>
        <KenBurns src="photos/river_monday.jpg" dur={dur} kb={{ scale: [1.22, 1.05], x: [-2, 0] }} filter="grayscale(0.55) sepia(0.25) brightness(0.8) contrast(1.1)" />
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(40,25,10,0.15), rgba(0,0,0,0.45))' }} />
      </AbsoluteFill>
      <Sequence from={l18} durationInFrames={logo - l18}>
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Typewriter
            text="МОСКВА, 19 АВГУСТА 1991, 06:00"
            start={4}
            cps={20}
            style={{ fontFamily: MONO, fontWeight: 700, fontSize: 54, color: C.white, letterSpacing: 6, textShadow: '0 4px 20px rgba(0,0,0,0.9)', marginTop: -120 }}
          />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={logo}>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(90,15,15,0.35), rgba(0,0,0,0.0) 60%)' }} />
        <Logo at={0} />
      </Sequence>
      {/* 倒带 */}
      <TVStatic strength={rewind} seed={99} />
      {f < 28 ? (
        <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: 'flex-start', padding: 60 }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 48, color: '#fff', marginTop: 120 }}>◀◀ REW</div>
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ background: '#000', opacity: endFade }} />
      <Sequence  durationInFrames={30}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.4} playbackRate={1.6} />
      </Sequence>
      <Sequence from={l18 + 4} durationInFrames={70}>
        <Audio src={staticFile('sfx/typing.wav')} volume={0.3} />
      </Sequence>
      <Sequence from={logo} durationInFrames={40}>
        <Audio src={staticFile('sfx/boom.wav')} volume={0.5} />
      </Sequence>
    </AbsoluteFill>
  );
};
