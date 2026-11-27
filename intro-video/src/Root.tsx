import React from 'react';
import { Composition, Folder } from 'remotion';
import { Intro } from './Intro';
import { GpuProbe } from './GpuProbe';
import { FPS, H, sceneDur, TOTAL_FRAMES, W } from './lib/timeline';
import { S2Foros } from './scenes/S2Foros';
import { S3Dawn } from './scenes/S3Dawn';
import { S6Barricades } from './scenes/S6Barricades';
import { S8Aftermath } from './scenes/S8Aftermath';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Intro819" component={Intro} durationInFrames={TOTAL_FRAMES} fps={FPS} width={W} height={H} />
    <Composition id="GpuProbe" component={GpuProbe} durationInFrames={1} fps={FPS} width={1200} height={120} />
    {/* 单独预览几个图形较多的场景 */}
    <Folder name="Scenes">
      <Composition id="Foros" component={S2Foros} durationInFrames={sceneDur('foros')} fps={FPS} width={W} height={H} />
      <Composition id="Dawn" component={S3Dawn} durationInFrames={sceneDur('dawn')} fps={FPS} width={W} height={H} />
      <Composition id="Barricades" component={S6Barricades} durationInFrames={sceneDur('barricades')} fps={FPS} width={W} height={H} />
      <Composition id="Aftermath" component={S8Aftermath} durationInFrames={sceneDur('aftermath')} fps={FPS} width={W} height={H} />
    </Folder>
  </>
);
