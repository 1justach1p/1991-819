import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Sequence, staticFile } from 'remotion';
import { Caption, KenBurns } from '../components/Media';
import { archiveFilter } from '../lib/style';
import { hlAt, lineAt, sceneDur } from '../lib/timeline';

export const S4Tanks: React.FC = () => {
  const dur = sceneDur('tanks');
  const l7 = lineAt('l07');
  const cut = hlAt('l07', '莫斯科') - 6;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={cut}>
        <KenBurns src="photos/redsquare_t80.jpg" dur={cut} kb={{ scale: [1.0, 1.14], x: [1, -1] }} origin="50% 85%" filter={archiveFilter(0.35, 0.8, 1.2, 0.2)} />
        <Caption text="1991年8月，红场以南的大莫斯科河桥桥头" sub="Photo: Almog, public domain" delay={4} />
      </Sequence>
      <Sequence from={cut}>
        <KenBurns src="photos/t72_flowers.jpg" dur={dur - cut} kb={{ scale: [1.08, 1.24], y: [0, -3] }} filter={archiveFilter(0.2, 0.82, 1.25, 0.2)} />
        <Caption text="8月19日，经互会大楼前的坦克" sub="Photo: Ivan Simochkin, CC BY-SA 3.0" delay={2} />
      </Sequence>
      <Sequence from={Math.max(0, l7 - 14)} durationInFrames={80}>
        <Audio src={staticFile('sfx/boom.wav')} volume={0.85} />
      </Sequence>
      <Sequence from={cut} durationInFrames={80}>
        <Audio src={staticFile('sfx/boom.wav')} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
