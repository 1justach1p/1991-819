import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { camAt, PLACES, USSRMap } from '../components/USSRMap';
import { PersonCard, Stamp } from '../components/Paper';
import { C, SANS } from '../lib/style';
import { chunkAt, hlAt, lineAt } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const S2Foros: React.FC = () => {
  const f = useCurrentFrame();
  const foros = hlAt('l03', '福罗斯');
  const cut0 = chunkAt('l03', 1); // “总统别墅的电话线全部被切断”
  const cutAt = cut0 + 45;
  const card = lineAt('l04');
  const arrest = hlAt('l04', '软禁');
  const [mx, my] = PLACES.moscow;
  const [fx, fy] = PLACES.foros;
  const cam = camAt(f, [
    [0, { cx: 1000, cy: 560, zoom: 1 }],
    [foros - 10, { cx: 1000, cy: 560, zoom: 1.05 }],
    [foros + 40, { cx: 560, cy: 590, zoom: 3.3 }],
    [card, { cx: 560, cy: 595, zoom: 3.5 }],
    [card + 30, { cx: 610, cy: 600, zoom: 3.6 }],
    [600, { cx: 610, cy: 600, zoom: 3.9 }],
  ]);
  const lineP = interpolate(f, [cut0, cut0 + 24], [0, 1], clamp);
  const broken = f >= cutAt;
  const midx = (mx + fx) / 2, midy = (my + fy) / 2;
  return (
    <AbsoluteFill>
      <USSRMap
        cam={cam}
        fill={(id) => (id === 'ua' ? '#5a1416' : id === 'ru' ? '#430e10' : '#380c0e')}
        points={[
          { at: [mx, my], label: '莫斯科', from: 10, color: C.amber },
          { at: [fx, fy], label: '福罗斯', sub: '总统别墅', from: foros, pulse: true, labelDx: -150, labelDy: 40 },
        ]}
      >
        {(k) => {
          return (
            <g>
              {/* 莫斯科 — 福罗斯 的通讯线 */}
              {!broken ? (
                <line
                  x1={mx}
                  y1={my}
                  x2={mx + (fx - mx) * lineP}
                  y2={my + (fy - my) * lineP}
                  stroke={C.amber}
                  strokeWidth={3 * k}
                  strokeDasharray={`${10 * k} ${7 * k}`}
                  strokeDashoffset={-f * 1.5 * k}
                />
              ) : (
                <g opacity={interpolate(f, [cutAt, cutAt + 30], [1, 0.55], clamp)}>
                  <line x1={mx} y1={my} x2={midx + (mx - midx) * 0.12} y2={midy + (my - midy) * 0.12} stroke="#666" strokeWidth={3 * k} strokeDasharray={`${10 * k} ${7 * k}`} />
                  <line x1={fx} y1={fy} x2={midx + (fx - midx) * 0.12} y2={midy + (fy - midy) * 0.12} stroke="#666" strokeWidth={3 * k} strokeDasharray={`${10 * k} ${7 * k}`} />
                </g>
              )}
              {broken ? (
                <g transform={`translate(${midx} ${midy})`}>
                  <path d={`M ${-14 * k} ${-14 * k} L ${14 * k} ${14 * k} M ${14 * k} ${-14 * k} L ${-14 * k} ${14 * k}`} stroke={C.redHot} strokeWidth={5 * k} strokeLinecap="round" />
                  <text x={22 * k} y={8 * k} fontSize={28 * k} fill={C.redHot} fontFamily={SANS} style={{ paintOrder: 'stroke' }} stroke="#000" strokeWidth={5 * k}>
                    通讯切断
                  </text>
                </g>
              ) : null}
            </g>
          );
        }}
      </USSRMap>
      <PersonCard photo="photos/gorbachev_still.jpg" name="戈尔巴乔夫" ru="М. С. ГОРБАЧЁВ" role="苏联总统，正在福罗斯休假" inAt={card} x={1280} y={220} w={500} photoPos="50% 30%" />
      <Stamp text="软禁" sub="ИЗОЛИРОВАН" at={arrest} x={1350} y={430} size={110} />
      <Sequence from={cutAt - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.3} />
      </Sequence>
      <Sequence from={cut0} durationInFrames={40}>
        <Audio src={staticFile('sfx/beeps.wav')} volume={0.18} />
      </Sequence>
      <Sequence from={arrest} durationInFrames={20}>
        <Audio src={staticFile('sfx/stamp.wav')} volume={0.7} />
      </Sequence>
    </AbsoluteFill>
  );
};
