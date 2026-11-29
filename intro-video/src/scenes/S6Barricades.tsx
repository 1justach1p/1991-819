import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, CLIP_SOUND } from '../components/Media';
import { WallClock } from '../components/Clock';
import { DocLine, DocTitle, focusP, Paper, Soft } from '../components/Paper';
import { archiveFilter, C, FANG, MONO, SERIF } from '../lib/style';
import { chunkAt, hlAt, lineAt, sceneDur, wordAt } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 挂钟：从 1991.08.20 20:00（委员会开会批准计划）起走，旁白说到“凌晨三点”时正好停在 03:00。
 *  放在右下角，把画面中间让给录像里的阻塞气球 */
const ThunderClock: React.FC<{ land: number }> = ({ land }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [24, land], [20, 27], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return <WallClock x={1590} y={770} r={200} hours={t} />;
};

const VICTIMS = [
  ['德米特里·科马尔', 'Д. КОМАРЬ', '22岁'],
  ['伊利亚·克里切夫斯基', 'И. КРИЧЕВСКИЙ', '28岁'],
  ['弗拉基米尔·乌索夫', 'В. УСОВ', '37岁'],
];

export const S6Barricades: React.FC = () => {
  const f = useCurrentFrame();
  const dur = sceneDur('barricades');
  const l11 = lineAt('l11');
  const thunder = lineAt('l12');
  const tunnel = lineAt('l13');
  const pT = focusP(f, hlAt('l12', '凌晨三点') - 2); // 对焦到“1991.08.21 03:00”
  const names = chunkAt('l13', 1);
  const trolley = wordAt('l11', '无轨电车') - 4;
  const body = wordAt('l11', '自己') - 4;
  const swap = wordAt('l11', '在') - 4;
  const flowers = names - 8; // 说到“三个人”时切到牺牲处的鲜花
  const fire = wordAt('l13', '地下') - 4;
  const tape = archiveFilter(0.7, 0.95, 1.1, 0.1);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* “数万名市民用无轨电车、钢筋和自己的身体，在白宫四周筑起街垒”：按旁白切四个镜头 */}
      <Sequence durationInFrames={trolley}>
        <ArchiveClip src="video/sm_crowd_wh.mp4" dur={trolley} sound={CLIP_SOUND} kb={{ scale: [1.06, 1.12] }} filter={tape} />
        {/* 素材出处（Seventeen Moments 转载的苏联录像）只注明拍摄于 8 月 20—22 日，具体是哪一天定不下来 */}
        <Caption text="8月20—22日，白宫前" delay={l11} />
      </Sequence>
      <Sequence from={trolley} durationInFrames={body - trolley}>
        <ArchiveClip src="video/sm_trolley_barricade.mp4" dur={body - trolley} sound={CLIP_SOUND} kb={{ scale: [1.06, 1.1] }} filter={tape} />
      </Sequence>
      <Sequence from={body} durationInFrames={swap - body}>
        <ArchiveClip src="video/tv_defenders.mp4" dur={swap - body} kb={{ scale: [1.06, 1.12] }} filter={tape} />
      </Sequence>
      <Sequence from={swap} durationInFrames={thunder - swap}>
        <ArchiveClip src="video/tv_pipe_barricade.mp4" dur={thunder - swap} kb={{ scale: [1.06, 1.1] }} filter={tape} />
      </Sequence>
      {/* “雷霆”：底下是美联社拍的白宫——天色将暗，楼前人群的灯火上空飘着挂三色旗的阻塞气球
          （8 月 20 日升起来防直升机机降的；这个镜头是 20 日傍晚还是 21 日拂晓拍的定不下来，所以只写 20—21 日） */}
      <Sequence from={thunder} durationInFrames={tunnel - thunder}>
        <AbsoluteFill style={{ background: '#070606' }}>
          <ArchiveClip src="video/tv_blimp_dusk.mp4" dur={tunnel - thunder} kb={{ scale: [1.0, 1.05] }} filter={archiveFilter(0.8, 1.3, 1.12, 0.05)} />
          <Caption text="8月20—21日，白宫上空的阻塞气球" delay={8} />
          <ThunderClock land={hlAt('l12', '凌晨三点') - thunder + 15} />
          <Paper x={60} y={200} w={900} inAt={4} rotate={-1.2} from="left">
            <Soft p={pT}>
              <DocTitle ru="ОПЕРАЦИЯ «ГРОМ»" cn="“雷霆”行动" />
              <DocLine>目标：俄罗斯苏维埃大厦（白宫）</DocLine>
              <DocLine>兵力：“阿尔法”小组、空降兵、内务部队、坦克连</DocLine>
            </Soft>
            <DocLine style={{ marginTop: 10 }}>
              <Soft inline p={pT}>
                开始时间：
              </Soft>
              <b style={{ fontFamily: MONO, fontSize: 40 }}>1991.08.21 03:00</b>
            </DocLine>
            <Soft p={pT}>
              <DocLine style={{ marginTop: 10, opacity: 0.75 }}>信号：红色信号弹</DocLine>
              <div style={{ fontFamily: FANG, fontSize: 20, marginTop: 18, opacity: 0.6 }}>示意：据紧急委员会案起诉书、检察官著作与当事人回忆整理</div>
            </Soft>
          </Paper>
        </AbsoluteFill>
      </Sequence>
      {/* 隧道 */}
      <Sequence from={tunnel}>
        {/* “午夜过后，花园环路的地下隧道里”：当夜隧道的录像，接燃烧的无轨电车 */}
        <Sequence durationInFrames={fire - tunnel}>
          <ArchiveClip src="video/tv_tunnel_night.mp4" dur={fire - tunnel} sound={CLIP_SOUND} kb={{ scale: [1.0, 1.22], y: [0, -2] }} filter={archiveFilter(0.8, 1.15, 1.1, 0.05)} />
          <Caption text="8月21日凌晨，花园环路" delay={4} />
        </Sequence>
        <Sequence from={fire - tunnel} durationInFrames={flowers - fire}>
          <ArchiveClip src="video/tv_tunnel_fire.mp4" dur={flowers - fire} kb={{ scale: [1.06, 1.12] }} filter={tape} />
        </Sequence>
        <Sequence from={flowers - tunnel}>
          <ArchiveClip src="video/sm_flowers.mp4" dur={dur - flowers} sound={CLIP_SOUND} kb={{ scale: [1.06, 1.14] }} filter={tape} />
        </Sequence>
        <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.05), rgba(0,0,0,0.55))' }} />
        <div style={{ position: 'absolute', right: 120, top: 360, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {VICTIMS.map(([cn, ru, age], i) => {
            const at = names - tunnel + i * 14;
            const o = interpolate(f - tunnel, [at, at + 14], [0, 1], clamp);
            return (
              <div key={ru} style={{ opacity: o, translate: `${(1 - o) * 20}px 0px`, textShadow: '0 0 4px rgba(0,0,0,0.9), 0 2px 3px rgba(0,0,0,0.9)', minWidth: 560 }}>
                <div style={{ fontFamily: SERIF, fontSize: 44, color: C.white, letterSpacing: 4 }}>
                  {cn}
                  <span style={{ fontSize: 28, marginLeft: 18, color: 'rgba(236,235,230,0.6)' }}>{age}</span>
                </div>
                <div style={{ fontFamily: MONO, fontSize: 20, color: 'rgba(236,235,230,0.55)', letterSpacing: 3 }}>{ru}</div>
              </div>
            );
          })}
        </div>
      </Sequence>
      {/* 钟声滴答 */}
      {Array.from({ length: Math.floor((tunnel - thunder) / 30) }, (_, i) => (
        <Sequence key={i} from={thunder + i * 30} durationInFrames={8}>
          <Audio src={staticFile('sfx/tick.wav')} volume={0.45} />
        </Sequence>
      ))}
      <Sequence from={tunnel - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.18} />
      </Sequence>
    </AbsoluteFill>
  );
};
