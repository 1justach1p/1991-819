import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { TapeFilters, TapeLook, TVStatic } from './components/FilmLook';
import { Subtitles } from './components/Subtitles';
import { LINES, line, sceneDur, sceneFrom, sec, SCENES, speakingAt, TOTAL_FRAMES } from './lib/timeline';
import { S1Background } from './scenes/S1Background';
import { S2Foros } from './scenes/S2Foros';
import { S3Dawn } from './scenes/S3Dawn';
import { S4Tanks } from './scenes/S4Tanks';
import { S5WhiteHouse } from './scenes/S5WhiteHouse';
import { S6Barricades } from './scenes/S6Barricades';
import { S7Collapse } from './scenes/S7Collapse';
import { S8Aftermath } from './scenes/S8Aftermath';
import { S9Return } from './scenes/S9Return';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const SCENE_COMPONENTS: Record<string, React.FC> = {
  background: S1Background,
  foros: S2Foros,
  dawn: S3Dawn,
  tanks: S4Tanks,
  whitehouse: S5WhiteHouse,
  barricades: S6Barricades,
  collapse: S7Collapse,
  aftermath: S8Aftermath,
  return: S9Return,
};

/** 段落切换处：像换台一样，横向撕裂几帧 + 一瞬间的信号丢失 */
const CUTS = SCENES.slice(1)
  .filter((sc) => sc.id !== 'return') // 结尾自己有倒带效果
  .map((sc) => sec(sc.from));
// 段落内部也有雪花音效的切换点（电话线切断、记者会、隧道、撤军、机场）：画面同样闪一下，强度弱一些，声画一致
const MINOR = [
  sec(line('l03').start + line('l03').chunks[1].from) + 45,
  sec(line('l10').start),
  sec(line('l13').start),
  sec(line('l15').start),
  sec(line('l16').start),
];
const tearAt = (f: number) => {
  let t = 0;
  for (const b of CUTS) t = Math.max(t, interpolate(f, [b - 4, b - 1, b + 1, b + 4], [0, 1, 1, 0], clamp));
  for (const b of MINOR) t = Math.max(t, interpolate(f, [b - 3, b - 1, b + 1, b + 3], [0, 0.55, 0.55, 0], clamp));
  return t;
};
const staticAt = (f: number) => {
  let s = 0;
  for (const b of CUTS) s = Math.max(s, interpolate(f, [b - 2, b, b + 2], [0, 0.55, 0], clamp));
  for (const b of MINOR) s = Math.max(s, interpolate(f, [b - 2, b, b + 2], [0, 0.35, 0], clamp));
  return s;
};

/** 音乐在旁白时压低（平滑） */
const ducked = (abs: number, base: number, low: number) => {
  let k = 0;
  for (let d = -6; d <= 6; d += 3) k = Math.max(k, speakingAt(abs + d) ? 1 : 0);
  return base + (low - base) * k;
};

export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const tear = tearAt(f);
  const swanTv = sceneFrom('dawn') + (sec(line('l06').start) - sceneFrom('dawn')) - 6;
  const tanks = sceneFrom('tanks');
  const swanOut = sec(line('l09').start);
  const ret = sceneFrom('return') + 8;
  const threeAm = sec(line('l14').start); // 凌晨三点：只留钟声
  const vnuk = sec(line('l16').start); // 飞回莫斯科起，接第四乐章
  const end = TOTAL_FRAMES;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <TapeFilters tear={Math.round(tear * 260)} seed={f % 97} />
      <AbsoluteFill style={{ filter: `${tear > 0.01 ? 'url(#tear) ' : ''}url(#vhs) saturate(0.9) contrast(0.95)` }}>
        {SCENES.map((s) => {
          const Comp = SCENE_COMPONENTS[s.id];
          return (
            <Sequence key={s.id} name={s.id} from={sceneFrom(s.id)} durationInFrames={sceneDur(s.id)}>
              <Comp />
            </Sequence>
          );
        })}
        <TVStatic strength={staticAt(f)} />
        <TapeLook />
      </AbsoluteFill>
      <Subtitles />

      {/* ---------- 声音 ---------- */}
      {LINES.map((l) => (
        <Sequence key={l.id} name={'vo ' + l.id} from={sec(l.start)} durationInFrames={sec(l.dur) + 6}>
          <Audio src={staticFile(`tts/${l.id}.mp3`)} volume={1} />
        </Sequence>
      ))}
      <Audio
        src={staticFile('sfx/drone.mp3')}
        volume={(f) => {
          const music = f < swanTv || (f > swanOut && f < threeAm) || (f > vnuk && f < ret);
          const swan = (f > swanTv && f < swanOut) || f > ret || music ? 0.45 : 1;
          return interpolate(f, [0, 60, end - 60, end], [0, 0.34, 0.34, 0], clamp) * swan;
        }}
      />
      {/* 背景音乐：柴可夫斯基《悲怆》（Musopen 录音，公有领域）。第一乐章开头垫在《天鹅湖》前后，
          凌晨三点只留钟声，飞回莫斯科起接第四乐章“哀伤的柔板”到红旗降下；旁白时压低 */}
      <Sequence name="pathetique I" durationInFrames={swanTv + 20}>
        <Audio src={staticFile('audio/pathetique_1.mp3')} volume={(f) => interpolate(f, [0, 45, swanTv - 15, swanTv + 20], [0, 1, 1, 0], clamp) * ducked(f, 0.85, 0.3)} />
      </Sequence>
      <Sequence name="pathetique I (cont.)" from={swanOut - 20} durationInFrames={threeAm - swanOut + 20}>
        <Audio
          src={staticFile('audio/pathetique_1.mp3')}
          trimBefore={swanTv}
          volume={(f) => interpolate(f, [0, 30, threeAm - swanOut - 25, threeAm - swanOut + 20], [0, 1, 1, 0], clamp) * ducked(f + swanOut - 20, 0.85, 0.3)}
        />
      </Sequence>
      <Sequence name="pathetique IV" from={vnuk - 10} durationInFrames={ret - vnuk + 30}>
        <Audio src={staticFile('audio/pathetique_4.mp3')} volume={(f) => interpolate(f, [0, 30, ret - vnuk - 10, ret - vnuk + 30], [0, 1, 1, 0], clamp) * ducked(f + vnuk - 10, 0.85, 0.3)} />
      </Sequence>
      {/* 电视里的《四小天鹅》用影片自己的配乐（电视喇叭的音色）；坦克进城时接第 10 号（HMV 历史录音，公有领域），从主题响起处开始 */}
      <Sequence name="swan tv" from={swanTv} durationInFrames={tanks - swanTv}>
        <Audio src={staticFile('audio/swan_lake_1983_tv.mp3')} volume={(f) => interpolate(f, [0, 20], [0, 1], clamp) * ducked(f + swanTv, 0.42, 0.3)} />
      </Sequence>
      <Sequence name="swan full" from={tanks} durationInFrames={swanOut - tanks}>
        <Audio
          src={staticFile('audio/swan_lake_no10.mp3')}
          trimBefore={75}
          volume={(f) => interpolate(f, [0, 8, swanOut - tanks - 45, swanOut - tanks], [0.3, 1, 1, 0], clamp) * ducked(f + tanks, 0.62, 0.26)}
        />
      </Sequence>
      <Sequence name="swan return" from={ret} durationInFrames={end - ret}>
        <Audio
          src={staticFile('audio/swan_lake_no10.mp3')}
          volume={(f) => interpolate(f, [0, 50, end - ret - 50, end - ret], [0, 1, 1, 0], clamp) * ducked(f + ret, 0.6, 0.28)}
        />
      </Sequence>
      {SCENES.slice(1)
        .filter((s) => s.id !== 'return')
        .map((s) => (
          <Sequence key={'st' + s.id} from={sec(s.from) - 5} durationInFrames={14}>
            <Audio src={staticFile('sfx/static.wav')} volume={0.22} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};
