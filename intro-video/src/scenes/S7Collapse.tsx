import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, KenBurns } from '../components/Media';
import { WallClock } from '../components/Clock';
import { DocTitle, focusP, Paper, Soft } from '../components/Paper';
import { archiveFilter, FANG, MONO } from '../lib/style';
import { chunkAt, lineAt, sceneDur, wordAt } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 凌晨三点：墙上的挂钟停在 03:00，秒针一格一格地走；命令出现时挂钟让到左边 */
const ThreeAM: React.FC<{ order: number }> = ({ order }) => {
  const f = useCurrentFrame();
  const secs = Math.max(0, Math.floor((f - 10) / 30));
  const tick = interpolate((f - 10) % 30, [0, 3], [0.6, 1], clamp); // 秒针跳一格的回弹
  const move = interpolate(f, [order, order + 20], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return (
    <WallClock
      x={interpolate(move, [0, 1], [960, 470])}
      y={interpolate(move, [0, 1], [540, 560])}
      r={interpolate(move, [0, 1], [340, 270])}
      hours={3 + secs / 3600}
      seconds={f < 10 ? 0 : secs - 1 + tick}
    />
  );
};

/** 那道没人签署的命令：正文涂黑，说到“始终没有人签署”时只留空着的签名栏清晰 */
const Order: React.FC<{ at: number; circle: number }> = ({ at, circle }) => {
  const p = focusP(useCurrentFrame(), circle - 4);
  return (
    <Paper x={880} y={200} w={880} inAt={at} rotate={1.4}>
      <Soft p={p}>
        <DocTitle ru="ПРИКАЗ" cn="命　令" />
      </Soft>
      <Soft p={p} style={{ position: 'absolute', right: 0, top: -14, fontFamily: FANG, fontSize: 20, opacity: 0.6 * (1 - 0.55 * p) }}>
        示意
      </Soft>
      <Soft p={p}>
        {[0.95, 0.8, 0.9, 0.6, 0.85, 0.7].map((w, i) => (
          <div key={i} style={{ height: 26, width: `${w * 100}%`, background: '#1a1a1a', margin: '18px 0', opacity: 0.85 }} />
        ))}
      </Soft>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, marginTop: 40, position: 'relative' }}>
        <div style={{ fontFamily: FANG, fontSize: 36 }}>签署：</div>
        <div style={{ width: 380, borderBottom: '3px solid #222', height: 50 }} />
        <div style={{ fontFamily: MONO, fontSize: 22, opacity: 0.6, marginBottom: 6 }}>ПОДПИСЬ</div>
      </div>
    </Paper>
  );
};

export const S7Collapse: React.FC = () => {
  const dur = sceneDur('collapse');
  const order = chunkAt('l14', 1);
  const nobody = chunkAt('l14', 2);
  const l15 = lineAt('l15');
  const l16 = lineAt('l16');
  const rally = wordAt('l15', '不') - 4;
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      <Sequence durationInFrames={l15}>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 40% 45%, #151312, #050505 70%)' }}>
          <ThreeAM order={order} />
          <Order at={order} circle={nobody + 20} />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={l15} durationInFrames={l16 - l15}>
        <Sequence durationInFrames={rally - l15}>
          <KenBurns src="photos/withdrawal.jpg" dur={rally - l15} kb={{ scale: [1.05, 1.16], x: [2, -2] }} filter={archiveFilter(0.35, 0.8, 1.15, 0.2)} />
          <Caption text="8月21日上午，街头的坦克车队" delay={4} />
        </Sequence>
        <Sequence from={rally - l15}>
          <ArchiveClip src="video/sm_flag_rally.mp4" dur={l16 - rally} kb={{ scale: [1.06, 1.12] }} filter={archiveFilter(0.75, 0.95, 1.1, 0.1)} />
          <Caption text="政变失败后，白宫前" delay={2} />
        </Sequence>
      </Sequence>
      <Sequence from={l16}>
        <ArchiveClip src="video/airport_night.mp4" trimBefore={270} dur={dur - l16} filter={archiveFilter(0.35, 1.05, 1.15, 0.15)} kb={{ scale: [1.05, 1.15] }} />
        <Caption text="1991年7月，莫斯科机场的夜晚（资料影像）" delay={4} top />
      </Sequence>
      {Array.from({ length: Math.max(0, Math.floor((l15 - 20) / 30)) }, (_, i) => (
        <Sequence key={i} from={10 + i * 30} durationInFrames={8}>
          <Audio src={staticFile('sfx/tick.wav')} volume={0.5} />
        </Sequence>
      ))}
      <Sequence from={l15 - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.18} />
      </Sequence>
      <Sequence from={l16 - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.18} />
      </Sequence>
    </AbsoluteFill>
  );
};
