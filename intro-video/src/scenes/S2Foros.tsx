import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { camAt, PLACES, toScreen, USSRMap } from '../components/USSRMap';
import { focusP, PersonCard } from '../components/Paper';
import { chunkAt, hlAt, lineAt } from '../lib/timeline';

export const S2Foros: React.FC = () => {
  const f = useCurrentFrame();
  const foros = hlAt('l03', '福罗斯');
  const cut0 = chunkAt('l03', 1); // “总统别墅的电话线全部被切断”
  const cutAt = cut0 + 45;
  const card = lineAt('l04');
  const [mx, my] = PLACES.moscow;
  const [fx, fy] = PLACES.foros;
  const cam = camAt(f, [
    [0, { cx: 1000, cy: 560, zoom: 1 }],
    [foros - 10, { cx: 1000, cy: 560, zoom: 1.05 }],
    // 地图摊在桌上（倾斜、放大 1.2 倍），镜头中心按此反算，让福罗斯落在画面左中部、莫斯科在右上方
    [foros + 40, { cx: 476, cy: 612, zoom: 3.3 }],
    [card, { cx: 474, cy: 612, zoom: 3.4 }],
    [card + 30, { cx: 469, cy: 614, zoom: 3.6 }],
    [600, { cx: 463, cy: 616, zoom: 3.9 }],
  ]);
  const focus = { ...toScreen(cam, [fx, fy]), rx: 520, ry: 380, p: focusP(f, foros + 34) }; // 镜头推到克里米亚后，焦点落在福罗斯
  return (
    <AbsoluteFill>
      <USSRMap
        cam={cam}
        focus={focus}
        points={[
          { at: [mx, my], label: '莫斯科', from: 10 },
          { at: [fx, fy], label: '福罗斯', sub: '总统别墅', from: foros, labelDx: 16, labelDy: 34 },
        ]}
      />
      <PersonCard photo="photos/gorbachev_still.jpg" name="戈尔巴乔夫" ru="М. С. ГОРБАЧЁВ" role="苏联总统，正在福罗斯休假" inAt={card} x={1280} y={220} w={500} photoPos="50% 30%" />
      <Sequence from={cutAt - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.3} />
      </Sequence>
      <Sequence from={cut0} durationInFrames={40}>
        <Audio src={staticFile('sfx/beeps.wav')} volume={0.18} />
      </Sequence>
    </AbsoluteFill>
  );
};
