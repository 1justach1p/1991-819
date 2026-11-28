import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, CLIP_SOUND, KenBurns } from '../components/Media';
import { DocTitle, focusP, Paper, Soft, Typewriter } from '../components/Paper';
import { TVSet } from '../components/CRT';
import { archiveFilter, C, FANG, MONO } from '../lib/style';
import { chunkAt, hlAt, lineAt, sceneDur } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const MEMBERS: [string, string][] = [
  ['亚纳耶夫', '苏联副总统'],
  ['帕夫洛夫', '苏联总理'],
  ['克留奇科夫', '克格勃主席'],
  ['亚佐夫', '国防部长'],
  ['普戈', '内务部长'],
  ['巴克拉诺夫', '国防会议第一副主席'],
  ['斯塔罗杜布采夫', '农民联盟主席'],
  ['季贾科夫', '国营企业协会会长'],
];

export const S3Dawn: React.FC = () => {
  const f = useCurrentFrame();
  const l5 = lineAt('l05');
  const tv = lineAt('l06');
  const c2 = chunkAt('l05', 1);
  const gk = hlAt('l05', '国家紧急状态委员会');
  const tvIn = interpolate(f, [tv - 6, tv + 10], [0, 1], clamp);
  const pA = focusP(f, c2 + 55); // 对焦到“戈尔巴乔夫因健康原因……”
  const pB = focusP(f, gk - 12); // 焦点移到委员会声明
  const pC = focusP(f, gk + 36); // 最后只留“成立国家紧急状态委员会，管理国家”
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={tv + 4}>
        <KenBurns src="photos/river_monday.jpg" dur={tv} kb={{ scale: [1.05, 1.2], x: [0, -2] }} filter="grayscale(0.75) brightness(0.62) contrast(1.15) hue-rotate(-10deg)" />
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(10,20,35,0.35), rgba(0,0,0,0.5))' }} />
        <Caption text="8月19日清晨，莫斯科河与白宫" delay={10} />
        {/* 塔斯社电讯 */}
        <Paper x={100} y={225} w={850} inAt={c2 - 6} rotate={-1} from="left" dark>
          <Soft p={pA}>
            <Typewriter text="ТАСС  1991.08.19  06:00" start={c2 - 4} cps={40} style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, color: C.redHot, letterSpacing: 2 }} />
            <div style={{ height: 2, background: 'rgba(255,255,255,0.2)', margin: '18px 0 22px' }} />
            <Typewriter text="【苏联副总统令】" start={c2 + 2} cps={24} style={{ fontFamily: FANG, fontSize: 30, lineHeight: 1.55, color: C.amber }} />
          </Soft>
          <Soft p={pB}>
            <Typewriter text="戈尔巴乔夫因健康原因不能履行总统职务，" start={c2 + 8} cps={16} style={{ fontFamily: FANG, fontSize: 32, lineHeight: 1.55 }} />
          </Soft>
          <Soft p={pA}>
            <Typewriter text="由副总统亚纳耶夫代行总统职权。" start={c2 + 50} cps={14} style={{ fontFamily: FANG, fontSize: 32, lineHeight: 1.55 }} />
          </Soft>
          <Soft p={pC}>
            <Typewriter text="【苏联领导人声明】" start={gk - 10} cps={16} style={{ fontFamily: FANG, fontSize: 30, lineHeight: 1.55, color: C.amber, marginTop: 10 }} />
            <Typewriter text="在苏联部分地区实行为期6个月的紧急状态；" start={gk} cps={16} style={{ fontFamily: FANG, fontSize: 32, lineHeight: 1.55 }} />
          </Soft>
          <Typewriter text="成立国家紧急状态委员会，管理国家。" start={gk + 40} cps={16} style={{ fontFamily: FANG, fontSize: 32, lineHeight: 1.55 }} />
        </Paper>
        {/* 紧急状态委员会八人 */}
        <Paper x={1020} y={210} w={790} inAt={gk} rotate={1.2}>
          <DocTitle ru="ГКЧП СССР" cn="国家紧急状态委员会" size={46} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', rowGap: 4 }}>
            {MEMBERS.map(([n, r], i) => {
              const o = interpolate(f, [gk + 14 + i * 5, gk + 20 + i * 5], [0, 1], clamp);
              return (
                <div key={n} style={{ opacity: o, display: 'flex', alignItems: 'baseline', gap: 18, fontFamily: FANG, fontSize: 31, lineHeight: 1.45 }}>
                  <span style={{ fontFamily: MONO, fontSize: 20, color: C.red, width: 26 }}>{i + 1}</span>
                  <b style={{ width: 230 }}>{n}</b>
                  <span style={{ color: '#3b3328' }}>{r}</span>
                </div>
              );
            })}
          </div>
        </Paper>
      </Sequence>
      {/* 8 月 19 日晚 21 时那一期《时间》节目：播音员宣读紧急委员会的文件（清晨 6 时的电文是全苏广播电台播发的，没有留下画面） */}
      {/* 镜头从一台电视机不断推近，屏幕铺满画面时切到电文 */}
      <Sequence durationInFrames={c2 - 2}>
        <TVSet push={interpolate(f, [0, c2 - 6], [0, 1], clamp)}>
          <ArchiveClip src="video/tv_announcer.mp4" dur={c2} kb={{ scale: [1.0, 1.0] }} filter={archiveFilter(0.8, 1.0, 1.1, 0.05)} />
        </TVSet>
        <Caption text="8月19日晚，《时间》节目宣读委员会的文件" delay={4} />
      </Sequence>
      {/* 电视里的《天鹅湖》 */}
      <Sequence from={tv - 6}>
        <AbsoluteFill style={{ opacity: tvIn, background: 'radial-gradient(ellipse at 50% 55%, #1a1612 0%, #070605 70%)' }}>
          <TVSet push={interpolate(f, [tv - 6, sceneDur('dawn')], [0, 0.35], clamp)}>
            {/* 莫斯科大剧院 1983 年影片版《天鹅湖》里的《四小天鹅》；配乐在 Intro.tsx 里同步播放 */}
            <ArchiveClip src="video/swan_lake_1983.mp4" dur={sceneDur('dawn') - tv + 6} kb={{ scale: [1.0, 1.0] }} filter={archiveFilter(0.8, 1.0, 1.1, 0.05)} />
          </TVSet>
          <Caption text="《天鹅湖》，莫斯科大剧院" delay={10} />
        </AbsoluteFill>
      </Sequence>
      {/* 《时间》节目播音员宣读文件的原声：从电视画面第一帧起，对上口型；压在旁白下面，《天鹅湖》出现前淡出 */}
      <Sequence durationInFrames={tv}>
        <Audio
          src={staticFile('audio/clip/vremya_reading.mp3')}
          volume={(fr) => interpolate(fr, [0, 6, tv - 24, tv], [0, CLIP_SOUND, CLIP_SOUND, 0], clamp)}
        />
      </Sequence>
      <Sequence from={l5 + 6} durationInFrames={40}>
        <Audio src={staticFile('sfx/beeps.wav')} volume={0.2} />
      </Sequence>
      <Sequence from={l5 + 8} durationInFrames={90}>
        <Audio src={staticFile('sfx/typing.wav')} volume={0.3} />
      </Sequence>
      <Sequence from={c2} durationInFrames={90}>
        <Audio src={staticFile('sfx/typing.wav')} volume={0.25} />
      </Sequence>
    </AbsoluteFill>
  );
};
