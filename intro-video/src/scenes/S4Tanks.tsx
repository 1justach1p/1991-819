import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Sequence, staticFile } from 'remotion';
import { ArchiveClip, Caption } from '../components/Media';
import { archiveFilter } from '../lib/style';
import { hlAt, lineAt, sceneDur } from '../lib/timeline';

export const S4Tanks: React.FC = () => {
  const dur = sceneDur('tanks');
  const l7 = lineAt('l07');
  const cut = hlAt('l07', '莫斯科') - 6;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={cut}>
        <ArchiveClip src="video/tv_apc_column.mp4" dur={cut} kb={{ scale: [1.06, 1.12] }} filter={archiveFilter(0.75, 0.95, 1.1, 0.1)} />
        <Caption text="8月19日，莫斯科" delay={4} />
      </Sequence>
      <Sequence from={cut}>
        <ArchiveClip src="video/tv_redsq_tanks.mp4" dur={dur - cut} kb={{ scale: [1.06, 1.14] }} filter={archiveFilter(0.75, 0.95, 1.1, 0.1)} />
        <Caption text="8月19日，红场" delay={2} />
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
