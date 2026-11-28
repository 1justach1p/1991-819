import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption } from '../components/Media';
import { DocLine, DocTitle, focusP, Paper, Soft, Typewriter } from '../components/Paper';
import { TVStatic } from '../components/FilmLook';
import { archiveFilter, C, MONO, SERIF } from '../lib/style';
import { chunkAt, hlAt, lineAt, sceneDur } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 冷开场：档案编号 + 雪花屏 */
const Slate: React.FC = () => {
  const f = useCurrentFrame();
  const o = interpolate(f, [14, 24, 80, 92], [0, 1, 1, 0], clamp);
  const st = interpolate(f, [0, 6, 14, 84, 88, 94], [0, 1, 0.15, 0.1, 0.9, 0], clamp);
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      <AbsoluteFill style={{ opacity: o, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 18 }}>
        <Typewriter text="ДЕЛО № 819" start={18} cps={22} style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, color: C.redHot, letterSpacing: 8 }} />
        <div style={{ fontFamily: SERIF, fontSize: 150, color: C.white, letterSpacing: 40, marginLeft: 40, opacity: interpolate(f, [30, 46], [0, 1], clamp) }}>
          一九九一
        </div>
        <Typewriter text="МОСКВА, АВГУСТ" start={44} cps={20} style={{ fontFamily: MONO, fontSize: 30, color: 'rgba(236,235,230,0.7)', letterSpacing: 12 }} />
      </AbsoluteFill>
      <TVStatic strength={st} />
    </AbsoluteFill>
  );
};

export const S1Background: React.FC = () => {
  const f = useCurrentFrame();
  const dur = sceneDur('background');
  const l1 = lineAt('l01');
  const l2 = lineAt('l02');
  const paperIn = hlAt('l01', '8月20日');
  const dim = interpolate(f, [paperIn, paperIn + 15], [0, 0.45], clamp);
  const pA = focusP(f, paperIn + 16); // 对焦到“8月20日”
  const pB = focusP(f, chunkAt('l01', 2) + 4); // 焦点移到“各共和国的权力大幅扩大”
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1991年7月31日，克里姆林宫：戈尔巴乔夫讲话 */}
      <Sequence from={l1 - 4} durationInFrames={l2 - l1 + 4}>
        <ArchiveClip src="video/gorbachev_podium.mp4" trimBefore={120} dur={l2 - l1} kb={{ scale: [1.06, 1.16], x: [2, -2] }} />
        <AbsoluteFill style={{ background: '#000', opacity: dim }} />
        <Caption text="1991年7月31日，克里姆林宫（资料影像）" top delay={8} />
        <Sequence from={hlAt('l01', '戈尔巴乔夫') - l1 + 4} layout="none">
          <Caption text="苏联总统 米哈伊尔·戈尔巴乔夫" delay={0} />
        </Sequence>
      </Sequence>
      {/* 新联盟条约 */}
      <Paper x={1060} y={210} w={740} inAt={paperIn} rotate={1.8}>
        <Soft p={pA}>
          <DocTitle ru="ДОГОВОР О СОЮЗЕ СУВЕРЕННЫХ ГОСУДАРСТВ" cn="主权国家联盟条约（草案）" size={40} />
          <DocLine size={28}>1991年8月15日在《真理报》《消息报》公布</DocLine>
          <DocLine size={28}>新国名：苏维埃主权共和国联盟</DocLine>
          <DocLine size={22} style={{ fontFamily: MONO, letterSpacing: 0, opacity: 0.75 }}>СОЮЗ СОВЕТСКИХ СУВЕРЕННЫХ РЕСПУБЛИК</DocLine>
        </Soft>
        <DocLine style={{ marginTop: 20 }}>
          <Soft inline p={pB}>
            <b>8月20日</b>
          </Soft>
          <Soft inline p={pA}>开放签署</Soft>
        </DocLine>
        <DocLine style={{ marginTop: 6 }}>
          <Typewriter text="各共和国的权力大幅扩大" start={chunkAt('l01', 2)} cps={12} />
        </DocLine>
      </Paper>
      {/* “克里姆林宫里，有人决定不再等待。” */}
      <Sequence from={l2 - 3}>
        <ArchiveClip
          src="video/kremlin_hall.mp4"
          trimBefore={165} // 素材第 150—156 帧是黑场，从它后面开始
          dur={dur - l2}
          filter={archiveFilter(0.15, 0.55, 1.35, 0.1)}
          kb={{ scale: [1.1, 1.35], y: [0, 3] }}
        />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(120,8,10,0.15), rgba(60,0,0,0.65))', mixBlendMode: 'multiply' }} />
        <Caption text="1991年7月31日，克里姆林宫弗拉基米尔大厅（资料影像）" top delay={6} />
      </Sequence>
      <Sequence durationInFrames={l1 + 2}>
        <Slate />
      </Sequence>
      <Sequence  durationInFrames={30}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.35} />
      </Sequence>
      <Sequence from={18} durationInFrames={60}>
        <Audio src={staticFile('sfx/typing.wav')} volume={0.35} />
      </Sequence>
      <Sequence from={chunkAt('l01', 2)} durationInFrames={80}>
        <Audio src={staticFile('sfx/typing.wav')} volume={0.25} />
      </Sequence>
    </AbsoluteFill>
  );
};
