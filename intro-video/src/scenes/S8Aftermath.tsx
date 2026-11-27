import React from 'react';
import { AbsoluteFill, Img, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { RedLine } from '../components/Paper';
import { ArchiveClip, Caption } from '../components/Media';
import { camAt, USSRMap } from '../components/USSRMap';
import { archiveFilter, C, SERIF } from '../lib/style';
import { chunkAt, lineAt, sceneDur } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// 宣布独立的先后（立陶宛、格鲁吉亚在政变之前）
const ORDER: [string, string][] = [
  ['lt', '1990.3.11'],
  ['ge', '1991.4.9'],
  ['ee', '8.20'],
  ['lv', '8.21'],
  ['ua', '8.24'],
  ['by', '8.25'],
  ['md', '8.27'],
  ['az', '8.30'],
  ['kg', '8.31'],
  ['uz', '8.31'],
  ['tj', '9.9'],
  ['am', '9.23'],
  ['tm', '10.27'],
  ['kz', '12.16'],
];
const COLORS: Record<string, string> = {
  lt: '#7a7a62', ge: '#6e6a5a', ee: '#5f6e78', lv: '#7b6a5c', ua: '#7d7550', by: '#6a7560', md: '#806a62',
  az: '#5d6f70', kg: '#7a6a70', uz: '#6e7066', tj: '#6a6070', am: '#7a6655', tm: '#6f6a58', kz: '#5f6a74',
};
const SMALL = new Set(['ee', 'lv', 'lt', 'md', 'am', 'az', 'ge']);

/** 降旗：1991-12-25 克里姆林宫降旗录像（项目作者提供），旗子消失的那一刻对准段落结尾；
 *  右下角是官方《降旗记录书》（公有领域）的原文与译文，给出核实过的时刻 */
const FLAG_CLIP_FRAMES = Math.round(9.5 * 30); // public/video/flag_lowering_1991.mp4 的长度
const FlagFootage: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const trim = Math.max(0, FLAG_CLIP_FRAMES - dur - 6); // 让录像结尾（旗已降下）落在段落结尾前
  const fade = interpolate(f, [dur - 18, dur], [1, 0], clamp);
  const card = interpolate(f, [24, 38], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: fade, background: '#000' }}>
      <ArchiveClip src="video/flag_lowering_1991.mp4" trimBefore={trim} dur={dur} filter={archiveFilter(0.85, 1.0, 1.1, 0.05)} kb={{ scale: [1.02, 1.1] }} />
      <div
        style={{
          position: 'absolute',
          right: 90,
          bottom: 230,
          width: 560,
          opacity: card,
          translate: `${(1 - card) * 30}px 0px`,
          background: 'rgba(10,9,8,0.88)',
          borderLeft: `6px solid ${C.redHot}`,
          padding: '16px 20px',
          color: C.white,
        }}
      >
        <div style={{ position: 'relative', width: 520, height: 101, overflow: 'hidden' }}>
          <Img src={staticFile('photos/doc_flag_act_line.jpg')} style={{ width: 520, filter: 'sepia(0.3) contrast(1.1)' }} />
          <RedLine w={160} start={34} dur={12} style={{ left: 168, top: 42 }} thick={5} seed={21} />
        </div>
        <div style={{ fontFamily: SERIF, fontSize: 24, lineHeight: 1.55, marginTop: 10 }}>
          降旗记录书：<span style={{ color: C.redHot }}>19时35分</span>苏联国旗从克里姆林宫第1号楼降下，19时45分升起俄罗斯联邦国旗。
        </div>
        <div style={{ fontFamily: SERIF, fontSize: 16, marginTop: 6, color: 'rgba(236,235,230,0.5)' }}>官方文件（公有领域），刊于《历史学家》2021年第12期</div>
      </div>
      <Caption text="1991年12月25日，克里姆林宫" delay={6} top />
    </AbsoluteFill>
  );
};

export const S8Aftermath: React.FC = () => {
  const f = useCurrentFrame();
  const dur = sceneDur('aftermath');
  const l17 = lineAt('l17');
  const flag = chunkAt('l17', 1) - 4;
  const t0 = l17 + 4, step = (flag - 24 - t0) / ORDER.length;
  const revealAt = (id: string) => {
    const i = ORDER.findIndex((o) => o[0] === id);
    return i < 0 ? Infinity : t0 + i * step;
  };
  const cam = camAt(f, [[0, { cx: 730, cy: 715, zoom: 1.18 }], [flag, { cx: 725, cy: 717, zoom: 1.24 }]]);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={flag + 6}>
        <USSRMap
          cam={cam}
          fill={(id) => {
            if (id === 'ru') return '#4a0f12';
            const at = revealAt(id);
            const p = interpolate(f, [at, at + 8], [0, 1], clamp);
            return p > 0.5 ? COLORS[id] ?? '#666' : '#4a0f12';
          }}
          showNames={(id) => (id === 'ru' ? 0 : interpolate(f, [revealAt(id), revealAt(id) + 6], [0, 1], clamp))}
          labelOffset={{ ee: [60, -30], lv: [95, 2], lt: [-70, 18], by: [10, 20], md: [-50, 4], ua: [0, -10], ge: [-60, -16], am: [-70, 30], az: [55, 18], tm: [-80, 10], uz: [40, 30], kg: [70, 0], tj: [-5, 30], kz: [0, -20] }}
          labelFor={(r) => {
            const d = ORDER.find((o) => o[0] === r.id)?.[1];
            if (!d) return null;
            return SMALL.has(r.id) ? `${r.name}\n${d}` : `${r.name}\n${d}`;
          }}
        />
        <div style={{ position: 'absolute', right: 110, bottom: 240, fontFamily: '"Courier New", monospace', fontSize: 22, color: 'rgba(236,235,230,0.55)', textAlign: 'right' }}>
          各加盟共和国宣布独立的日期
          <br />
          <span style={{ color: C.amber }}>立陶宛、格鲁吉亚早在政变前</span>
          <br />
          白俄罗斯 8.25：主权宣言获得宪法效力
        </div>
      </Sequence>
      <Sequence from={flag}>
        <FlagFootage dur={dur - flag} />
      </Sequence>
    </AbsoluteFill>
  );
};
