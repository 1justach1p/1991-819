import React from 'react';
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from 'remotion';
import { FocusImage, focusP } from '../components/Paper';
import { ArchiveClip, Caption } from '../components/Media';
import { camAt, PAPER, USSRMap } from '../components/USSRMap';
import { archiveFilter, C, SERIF } from '../lib/style';
import { chunkAt, lineAt, sceneDur } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// 宣布独立的先后（立陶宛、格鲁吉亚在政变之前）
const ORDER: [string, string][] = [
  ['lt', '1990.03.11'],
  ['ge', '1991.04.09'],
  ['ee', '1991.08.20'],
  ['lv', '1991.08.21'],
  ['ua', '1991.08.24'],
  ['by', '1991.08.25'],
  ['md', '1991.08.27'],
  ['az', '1991.08.30'],
  ['kg', '1991.08.31'],
  ['uz', '1991.08.31'],
  ['tj', '1991.09.09'],
  ['am', '1991.09.23'],
  ['tm', '1991.10.27'],
  ['kz', '1991.12.16'],
];
// 宣布独立后，在印刷地图上换成各自的颜色（政区图常见的浅色）
const COLORS: Record<string, string> = {
  lt: '#cfc48f', ge: '#bccb9c', ee: '#aec3cc', lv: '#cdb092', ua: '#dccb83', by: '#bccba2', md: '#d2ada4',
  az: '#a9c6c0', kg: '#c8b3c2', uz: '#cdc8a0', tj: '#bbadc9', am: '#d2b493', tm: '#cdc196', kz: '#adbdcd',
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
          background: 'rgba(10,9,8,0.85)',
          padding: '16px 20px',
          color: C.white,
        }}
      >
        <div style={{ position: 'relative', width: 520, height: 101, overflow: 'hidden' }}>
          <FocusImage src="photos/doc_flag_act_line.jpg" p={focusP(f, 32)} cx={48} cy={42} rx={24} ry={36} imgStyle={{ width: 520, filter: 'sepia(0.3) contrast(1.1)' }} />
        </div>
        <div style={{ fontFamily: SERIF, fontSize: 24, lineHeight: 1.55, marginTop: 10 }}>
          降旗记录书：19时35分苏联国旗从克里姆林宫第1号楼降下，19时45分升起俄罗斯联邦国旗。
        </div>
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
  const t0 = l17 + 2, step = (flag - 46 - t0) / ORDER.length; // 出齐之后停一秒半再切到降旗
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
            if (id === 'ru') return PAPER.ussr;
            const at = revealAt(id);
            const p = interpolate(f, [at, at + 8], [0, 1], clamp);
            return p > 0.5 ? COLORS[id] ?? PAPER.land : PAPER.ussr;
          }}
          showNames={(id) => (id === 'ru' ? 0 : interpolate(f, [revealAt(id), revealAt(id) + 6], [0, 1], clamp))}
          labelOffset={{ ee: [60, -42], lv: [104, 14], lt: [-70, 18], by: [30, 6], md: [-84, 14], ua: [12, 20], ge: [-60, -16], am: [-70, 30], az: [55, 18], tm: [-80, 10], uz: [40, 30], kg: [70, 0], tj: [-5, 52], kz: [0, -20] }} // 日期写全之后变长，几处挪开；塔吉克斯坦放到字幕下面
          focus={{ x: 930, y: 560, rx: 1500, ry: 900, p: 0.6 }}
          overlay={
            <div style={{ position: 'absolute', right: 262, bottom: 262, fontFamily: SERIF, fontSize: 24, lineHeight: 1.5, color: PAPER.ink, textAlign: 'right', opacity: 0.9 }}>
              各加盟共和国宣布独立的日期
              <br />
              立陶宛、格鲁吉亚早在政变前
              <br />
              白俄罗斯：主权宣言获得宪法效力
            </div>
          }
          labelFor={(r) => {
            const d = ORDER.find((o) => o[0] === r.id)?.[1];
            if (!d) return null;
            return SMALL.has(r.id) ? `${r.name}\n${d}` : `${r.name}\n${d}`;
          }}
        />
      </Sequence>
      <Sequence from={flag}>
        <FlagFootage dur={dur - flag} />
      </Sequence>
    </AbsoluteFill>
  );
};
