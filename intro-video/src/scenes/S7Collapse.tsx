import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, CLIP_SOUND, KenBurns } from '../components/Media';
import { WallClock } from '../components/Clock';
import { DocTitle, focusP, Paper, Soft } from '../components/Paper';
import { archiveFilter, FANG, MONO } from '../lib/style';
import { chunkAt, lineAt, sceneDur, wordAt } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 凌晨三点：挂钟停在 03:00，秒针一格一格地走。放在右下角，画面留给当夜的录像；命令出现时淡出 */
const ThreeAM: React.FC<{ hide: number }> = ({ hide }) => {
  const f = useCurrentFrame();
  const secs = Math.max(0, Math.floor((f - 10) / 30));
  const tick = interpolate((f - 10) % 30, [0, 3], [0.6, 1], clamp); // 秒针跳一格的回弹
  const o = interpolate(f, [hide - 6, hide + 6], [1, 0], clamp);
  if (o <= 0) return null;
  return <WallClock x={1590} y={790} r={180} hours={3 + secs / 3600} seconds={f < 10 ? 0 : secs - 1 + tick} style={{ opacity: o }} />;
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
  const f = useCurrentFrame();
  const dur = sceneDur('collapse');
  const order = chunkAt('l14', 1);
  const nobody = chunkAt('l14', 2);
  const l15 = lineAt('l15');
  const l16 = lineAt('l16');
  const rally = wordAt('l15', '不') - 4;
  const night = archiveFilter(0.8, 1.15, 1.1, 0.05);
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      {/* 凌晨三点这一句按旁白切三个当夜的镜头，都没有解说和字幕，只留钟的滴答声 */}
      <Sequence durationInFrames={l15}>
        {/* “凌晨三点，强攻没有到来”：夜里的白宫（ABC 8 月 21 日早间新闻里的镜头，拍摄时刻不详，只写 20—21 日夜间） */}
        <Sequence durationInFrames={order}>
          <ArchiveClip src="video/tv_wh_night.mp4" dur={order} kb={{ scale: [1.02, 1.08] }} filter={archiveFilter(0.8, 1.25, 1.12, 0.05)} />
          <Caption text="8月20—21日夜间，白宫" delay={8} />
        </Sequence>
        {/* “军官们要求书面命令，不愿让莫斯科流血”：隧道事件之后，花园环路上一名军官在和市民交涉（美联社） */}
        <Sequence from={order} durationInFrames={nobody - order}>
          <ArchiveClip src="video/tv_officer_night.mp4" dur={nobody - order} kb={{ scale: [1.02, 1.07] }} filter={night} />
          <Caption text="8月21日凌晨，花园环路" delay={4} />
        </Sequence>
        {/* “而那道命令，始终没有人签署”：隧道里的步兵战车上站着市民，举着三色旗（美联社）；画面压暗，衬托那张空着签名栏的命令 */}
        <Sequence from={nobody}>
          <ArchiveClip src="video/tv_bmp_tricolor.mp4" dur={l15 - nobody} kb={{ scale: [1.02, 1.07] }} filter={night} />
        </Sequence>
        <AbsoluteFill style={{ background: '#000', opacity: interpolate(f, [nobody, nobody + 18], [0, 0.4], clamp) }} />
        <ThreeAM hide={nobody} />
        <Order at={nobody - 2} circle={nobody + 26} />
      </Sequence>
      <Sequence from={l15} durationInFrames={l16 - l15}>
        <Sequence durationInFrames={rally - l15}>
          <KenBurns src="photos/withdrawal.jpg" dur={rally - l15} kb={{ scale: [1.05, 1.16], x: [2, -2] }} filter={archiveFilter(0.35, 0.8, 1.15, 0.2)} />
          <Caption text="8月21日上午，街头的坦克车队" delay={4} />
        </Sequence>
        <Sequence from={rally - l15}>
          <ArchiveClip src="video/sm_flag_rally.mp4" dur={l16 - rally} sound={CLIP_SOUND} kb={{ scale: [1.06, 1.12] }} filter={archiveFilter(0.75, 0.95, 1.1, 0.1)} />
          <Caption text="政变失败后，白宫前" delay={2} />
        </Sequence>
      </Sequence>
      <Sequence from={l16}>
        <ArchiveClip src="video/tv_vnukovo.mp4" dur={dur - l16} filter={archiveFilter(0.8, 1.0, 1.1, 0.05)} kb={{ scale: [1.04, 1.1] }} />
        <Caption text="8月22日凌晨，伏努科沃机场" delay={4} top />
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
