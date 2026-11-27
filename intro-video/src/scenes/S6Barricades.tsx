import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Caption, KenBurns } from '../components/Media';
import { DocLine, DocTitle, Paper, RedLine, Stamp, Typewriter } from '../components/Paper';
import { storyHourAt } from '../components/Timeline';
import { archiveFilter, C, FANG, MONO, SERIF } from '../lib/style';
import { chunkAt, hlAt, lineAt, sceneDur, sceneFrom } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 指针钟：显示故事时间，红色扇区标出凌晨三点 */
const Clock: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => {
  // 钟放在“雷霆”这一段的子序列里，帧号要加回这一段在场景里的起点
  const sf = useCurrentFrame() + lineAt('l12');
  const abs = sf + sceneFrom('barricades');
  // 指针从 8月20日 20:00（委员会开会批准计划）走向午夜前
  const h0 = storyHourAt(abs);
  const local = h0 + interpolate(sf, [lineAt('l12'), lineAt('l13')], [0, 3.2], clamp);
  const hh = ((local % 12) + 12) % 12;
  const mm = (local % 1) * 60;
  const ha = (hh / 12) * 360 + (mm / 60) * 30;
  const ma = (mm / 60) * 360;
  return (
    <svg width={r * 2 + 40} height={r * 2 + 40} style={{ position: 'absolute', left: x - r - 20, top: y - r - 20 }}>
      <g transform={`translate(${r + 20} ${r + 20})`}>
        <circle r={r + 8} fill="#141312" stroke="#3a3530" strokeWidth={6} />
        {/* 03:00 的目标扇区 */}
        <path d={`M 0 0 L ${r * Math.sin((80 * Math.PI) / 180)} ${-r * Math.cos((80 * Math.PI) / 180)} A ${r} ${r} 0 0 1 ${r * Math.sin((100 * Math.PI) / 180)} ${-r * Math.cos((100 * Math.PI) / 180)} Z`} fill="rgba(229,53,43,0.45)" />
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * Math.PI * 2;
          const l = i % 5 === 0 ? 22 : 9;
          return <line key={i} x1={Math.sin(a) * (r - l)} y1={-Math.cos(a) * (r - l)} x2={Math.sin(a) * r} y2={-Math.cos(a) * r} stroke="#d8d2c4" strokeWidth={i % 5 === 0 ? 4 : 1.5} />;
        })}
        {[12, 3, 6, 9].map((n, i) => (
          <text key={n} x={Math.sin((i * Math.PI) / 2) * (r - 50)} y={-Math.cos((i * Math.PI) / 2) * (r - 50) + 14} fontSize={40} fill={n === 3 ? C.redHot : '#d8d2c4'} textAnchor="middle" fontFamily={MONO} fontWeight={700}>
            {n}
          </text>
        ))}
        <line x1={0} y1={0} x2={Math.sin((ha * Math.PI) / 180) * r * 0.5} y2={-Math.cos((ha * Math.PI) / 180) * r * 0.5} stroke="#ece9e0" strokeWidth={12} strokeLinecap="round" />
        <line x1={0} y1={0} x2={Math.sin((ma * Math.PI) / 180) * r * 0.8} y2={-Math.cos((ma * Math.PI) / 180) * r * 0.8} stroke="#ece9e0" strokeWidth={6} strokeLinecap="round" />
        <circle r={12} fill={C.redHot} />
      </g>
    </svg>
  );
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
  const names = chunkAt('l13', 1);
  const swap = chunkAt('l11', 1) + 10;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={swap + 6}>
        <KenBurns src="photos/barricades_aug20.jpg" dur={swap} kb={{ scale: [1.05, 1.18], x: [1, -2] }} filter={archiveFilter(0.2, 0.85, 1.2, 0.2)} />
        <Caption text="8月20日，白宫附近新阿尔巴特大街口的街垒" sub="Photo: Ole Husby, CC BY-SA 2.0" delay={l11} />
      </Sequence>
      <Sequence from={swap} durationInFrames={thunder - swap}>
        <KenBurns src="photos/defenders.jpg" dur={thunder - swap} kb={{ scale: [1.04, 1.16], y: [1, -1] }} filter={archiveFilter(0, 0.85, 1.15, 0.15)} />
        <Caption text="8月20日，白宫的保卫者" sub="Photo: Oleg Klimov / Liberty.SU, CC BY-SA 4.0" delay={4} />
      </Sequence>
      {/* “雷霆” */}
      <Sequence from={thunder} durationInFrames={tunnel - thunder}>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 30% 50%, #1a1716, #070606 75%)' }}>
          <Clock x={470} y={560} r={260} />
          <Paper x={900} y={210} w={900} inAt={4} rotate={-1.2}>
            <DocTitle ru="ОПЕРАЦИЯ «ГРОМ»" cn="“雷霆”行动" />
            <DocLine>目标：俄罗斯联邦最高苏维埃大楼（白宫）</DocLine>
            <DocLine>兵力：“阿尔法”小组、空降兵、内务部队、坦克连</DocLine>
            <DocLine style={{ marginTop: 10 }}>
              开始时间：<b style={{ fontFamily: MONO, fontSize: 40 }}>8月21日 03:00</b>
              <RedLine w={250} start={hlAt('l12', '凌晨三点') - thunder} style={{ left: 170, top: 48 }} thick={7} seed={11} />
            </DocLine>
            <DocLine style={{ marginTop: 10, opacity: 0.75 }}>
              <Typewriter text="信号：红色信号弹" start={hlAt('l12', '凌晨三点') - thunder + 10} cps={12} />
            </DocLine>
            <div style={{ fontFamily: FANG, fontSize: 20, marginTop: 18, opacity: 0.6 }}>示意：据紧急委员会案起诉书与检察官著作整理</div>
          </Paper>
          <Stamp text="批准" sub="ГКЧП 20.08" at={hlAt('l12', '“雷霆”') - thunder} x={1545} y={232} size={66} rotate={8} />
        </AbsoluteFill>
      </Sequence>
      {/* 隧道 */}
      <Sequence from={tunnel}>
        <KenBurns src="photos/trolleybus_burnt.jpg" dur={dur - tunnel} kb={{ scale: [1.05, 1.22], x: [0, 2] }} filter={archiveFilter(0, 0.82, 1.2, 0.1)} />
        <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.05), rgba(0,0,0,0.55))' }} />
        <Caption text="8月22日，斯摩棱斯克广场上被烧毁的无轨电车街垒" sub="Photo: Tove Knutsen, CC BY-SA 2.0" delay={4} top />
        <div style={{ position: 'absolute', right: 120, top: 360, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {VICTIMS.map(([cn, ru, age], i) => {
            const at = names - tunnel + i * 14;
            const o = interpolate(f - tunnel, [at, at + 14], [0, 1], clamp);
            return (
              <div key={ru} style={{ opacity: o, translate: `${(1 - o) * 30}px 0px`, background: 'rgba(0,0,0,0.75)', borderLeft: `6px solid ${C.white}`, padding: '12px 26px', minWidth: 560 }}>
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
      <Sequence from={hlAt('l12', '“雷霆”')} durationInFrames={20}>
        <Audio src={staticFile('sfx/stamp.wav')} volume={0.6} />
      </Sequence>
      <Sequence from={tunnel - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.18} />
      </Sequence>
    </AbsoluteFill>
  );
};
