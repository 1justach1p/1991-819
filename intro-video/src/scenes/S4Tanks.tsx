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
        {/* 苏联电视《时间》节目 8 月 20 日的报道：坦克纵队穿过人群（放大一点，裁掉角上的台标） */}
        <ArchiveClip src="video/sm_tank_column.mp4" dur={cut} kb={{ scale: [1.12, 1.2] }} filter={archiveFilter(0.7, 0.95, 1.1, 0.1)} />
        <Caption text="8月20日，莫斯科" delay={4} />
      </Sequence>
      <Sequence from={cut}>
        <ArchiveClip src="video/sm_manege_btr.mp4" dur={dur - cut} kb={{ scale: [1.06, 1.14] }} filter={archiveFilter(0.7, 0.95, 1.1, 0.1)} />
        <Caption text="马涅日广场，克里姆林宫塔楼前的装甲车" delay={2} />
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
