import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, KenBurns } from '../components/Media';
import { DocTitle, Paper, RedCircle, Stamp } from '../components/Paper';
import { camAt, PLACES, USSRMap } from '../components/USSRMap';
import { archiveFilter, C, FANG, MONO, SANS } from '../lib/style';
import { chunkAt, hlAt, lineAt, sceneDur } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 03:00 的数字钟 */
const ThreeAM: React.FC<{ order: number }> = ({ order }) => {
  const f = useCurrentFrame();
  const secs = Math.max(0, Math.floor((f - 10) / 30));
  const shrink = interpolate(f, [order, order + 20], [0, 1], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        left: interpolate(shrink, [0, 1], [460, 120]),
        top: interpolate(shrink, [0, 1], [300, 250]),
        scale: String(interpolate(shrink, [0, 1], [1, 0.55])),
        transformOrigin: 'left top',
        textAlign: 'left',
      }}
    >
      <div style={{ fontFamily: SANS, fontSize: 44, color: 'rgba(236,235,230,0.75)', letterSpacing: 8 }}>8月21日 星期三</div>
      <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 300, color: C.redHot, letterSpacing: 6, lineHeight: 1, textShadow: '0 0 40px rgba(229,53,43,0.45)' }}>
        03:00<span style={{ fontSize: 120, color: 'rgba(229,53,43,0.7)' }}>:{String(secs).padStart(2, '0')}</span>
      </div>
    </div>
  );
};

/** 那道没人签署的命令：正文涂黑，签名栏空着 */
const Order: React.FC<{ at: number; circle: number }> = ({ at, circle }) => (
  <Paper x={880} y={200} w={880} inAt={at} rotate={1.4}>
    <DocTitle ru="ПРИКАЗ" cn="命　令" />
    <div style={{ position: 'absolute', right: 0, top: -14, fontFamily: FANG, fontSize: 20, opacity: 0.6 }}>示意</div>
    {[0.95, 0.8, 0.9, 0.6, 0.85, 0.7].map((w, i) => (
      <div key={i} style={{ height: 26, width: `${w * 100}%`, background: '#1a1a1a', margin: '18px 0', opacity: 0.85 }} />
    ))}
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, marginTop: 40, position: 'relative' }}>
      <div style={{ fontFamily: FANG, fontSize: 36 }}>签署：</div>
      <div style={{ width: 380, borderBottom: '3px solid #222', height: 50 }} />
      <div style={{ fontFamily: MONO, fontSize: 22, opacity: 0.6, marginBottom: 6 }}>ПОДПИСЬ</div>
      <RedCircle w={470} h={110} start={circle} style={{ left: 90, top: -40 }} />
    </div>
  </Paper>
);

export const S7Collapse: React.FC = () => {
  const f = useCurrentFrame();
  const dur = sceneDur('collapse');
  const order = chunkAt('l14', 1);
  const nobody = chunkAt('l14', 2);
  const l15 = lineAt('l15');
  const fail = hlAt('l15', '政变瓦解');
  const l16 = lineAt('l16');
  const [bx, by] = PLACES.belbek;
  const [vx, vy] = PLACES.vnukovo;
  const fly = interpolate(f, [l16 + 10, dur - 20], [0, 1], clamp);
  const cam = camAt(f - l16, [[0, { cx: 470, cy: 590, zoom: 2.6 }], [dur - l16, { cx: 480, cy: 585, zoom: 2.8 }]]);
  // 航线：略带弧度
  const mx = (bx + vx) / 2 - 40, my = (by + vy) / 2;
  const qx = (1 - fly) * (1 - fly) * bx + 2 * (1 - fly) * fly * mx + fly * fly * vx;
  const qy = (1 - fly) * (1 - fly) * by + 2 * (1 - fly) * fly * my + fly * fly * vy;
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      <Sequence durationInFrames={l15}>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 40% 45%, #151312, #050505 70%)' }}>
          <ThreeAM order={order} />
          <Order at={order} circle={nobody + 20} />
          <div
            style={{
              position: 'absolute',
              left: 1380,
              top: 770,
              fontFamily: SANS,
              fontSize: 40,
              color: C.redHot,
              rotate: '-6deg',
              opacity: interpolate(f, [nobody + 34, nobody + 44], [0, 1], clamp),
            }}
          >
            空白
          </div>
        </AbsoluteFill>
      </Sequence>
      <Sequence from={l15} durationInFrames={l16 - l15}>
        <KenBurns src="photos/withdrawal.jpg" dur={l16 - l15} kb={{ scale: [1.05, 1.2], x: [2, -2] }} filter={archiveFilter(0.35, 0.8, 1.15, 0.2)} />
        <Caption text="8月21日上午，街头的坦克车队" sub="Photo: Ole Husby, CC BY-SA 2.0" delay={4} />
        <Stamp text="失败" sub="ПРОВАЛ ПУТЧА" at={fail - l15} x={1250} y={240} size={130} rotate={-10} />
      </Sequence>
      <Sequence from={l16}>
        <ArchiveClip src="video/airport_night.mp4" trimBefore={270} dur={dur - l16} filter={archiveFilter(0.35, 1.05, 1.15, 0.15)} kb={{ scale: [1.05, 1.15] }} />
        <Caption text="1991年7月，莫斯科机场的夜晚（资料影像）" sub="Bush Library, public domain" delay={4} top />
        {/* 航线小地图：别尔别克 → 伏努科沃 */}
        <div style={{ position: 'absolute', right: 90, bottom: 230, width: 620, height: 349, border: '2px solid rgba(255,255,255,0.25)', overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.7)' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, scale: String(620 / 1920), transformOrigin: 'left top' }}>
            <USSRMap
              cam={cam}
              points={[
                { at: [bx, by], label: '克里米亚', from: 0, color: C.gray, labelDx: -170, labelDy: 40 },
                { at: [vx, vy], label: '莫斯科', from: 0, color: C.amber, labelDx: 20, labelDy: -10 },
              ]}
            >
              {(k) => (
                <g>
                  <path d={`M ${bx} ${by} Q ${mx} ${my} ${vx} ${vy}`} fill="none" stroke="rgba(236,235,230,0.35)" strokeWidth={3 * k} strokeDasharray={`${8 * k} ${8 * k}`} />
                  <circle cx={qx} cy={qy} r={10 * k} fill={C.white} stroke={C.redHot} strokeWidth={4 * k} />
                </g>
              )}
            </USSRMap>
          </div>
          <div style={{ position: 'absolute', left: 14, bottom: 10, fontFamily: MONO, fontSize: 18, color: C.amber, letterSpacing: 1 }}>1991.08.22  ВНУКОВО</div>
        </div>
      </Sequence>
      {Array.from({ length: 3 }, (_, i) => (
        <Sequence key={i} from={12 + i * 30} durationInFrames={8}>
          <Audio src={staticFile('sfx/tick.wav')} volume={0.5} />
        </Sequence>
      ))}
      <Sequence from={fail} durationInFrames={20}>
        <Audio src={staticFile('sfx/stamp.wav')} volume={0.7} />
      </Sequence>
      <Sequence from={l15 - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.18} />
      </Sequence>
      <Sequence from={l16 - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.18} />
      </Sequence>
    </AbsoluteFill>
  );
};
