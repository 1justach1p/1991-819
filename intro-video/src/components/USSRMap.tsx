import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import mapData from '../data/map.json';
import { MONO, SERIF } from '../lib/style';
import { NoiseCanvas } from './FilmLook';

type Rep = { id: string; name: string; indep: string | null; d: string; cx: number; cy: number };
const M = mapData as unknown as { width: number; height: number; republics: Rep[]; neighbors: string[]; lakes: { name: string; d: string }[]; places: Record<string, [number, number]> };
export const PLACES = M.places;

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export type Cam = { cx: number; cy: number; zoom: number };
/** 按关键帧插值镜头 */
export const camAt = (f: number, keys: [number, Cam][]): Cam => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [f0, a] = keys[i];
    const [f1, b] = keys[i + 1];
    if (f <= f1) {
      const p = Easing.inOut(Easing.cubic)((f - f0) / (f1 - f0));
      // 缩放按对数插值，镜头移动更自然
      const z = Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * p);
      return { cx: a.cx + (b.cx - a.cx) * p, cy: a.cy + (b.cy - a.cy) * p, zoom: z };
    }
  }
  return keys[keys.length - 1][1];
};

/** 地图坐标 → 屏幕坐标（倾斜之前），对焦用 */
export const toScreen = (cam: Cam, [x, y]: [number, number]) => ({ x: (x - cam.cx) * cam.zoom + M.width / 2, y: (y - cam.cy) * cam.zoom + M.height / 2 });

export type MapPoint = { at: [number, number]; label?: string; sub?: string; from: number; labelDx?: number; labelDy?: number };

/** 苏联时期政区图的印刷配色 */
export const PAPER = {
  sea: '#8daeb7',
  land: '#d4c8a2',
  ussr: '#d99a84',
  border: '#a3402f',
  ink: '#24211e',
  inkSoft: '#5b4a40',
};

type MapProps = {
  cam: Cam;
  /** 每个加盟共和国的填充色 */
  fill?: (id: string) => string;
  points?: MapPoint[];
  showNames?: (id: string) => number; // 名称透明度
  labelFor?: (r: Rep) => string | null;
  labelOffset?: Record<string, [number, number]>;
};

const MapSvg: React.FC<MapProps & { f: number }> = ({ cam, fill, points = [], showNames, labelFor, labelOffset = {}, f }) => {
  const W = M.width, H = M.height;
  const vw = W / cam.zoom, vh = H / cam.zoom;
  const vb = `${cam.cx - vw / 2} ${cam.cy - vh / 2} ${vw} ${vh}`;
  const k = 1 / cam.zoom; // 屏幕上 1px 对应的地图单位
  return (
    <svg viewBox={vb} width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      <rect x={-3000} y={-3000} width={9000} height={8000} fill={PAPER.sea} />
      {M.neighbors.map((d, i) => (
        <path key={i} d={d} fill={PAPER.land} stroke="#8d846c" strokeWidth={0.9 * k} />
      ))}
      {/* 国界：一条带色的粗边，只露出在苏联外侧（内侧被下面的填色盖住） */}
      {M.republics.map((r) => (
        <path key={'b' + r.id} d={r.d} fill="none" stroke={PAPER.border} strokeOpacity={0.7} strokeWidth={7 * k} strokeLinejoin="round" />
      ))}
      {M.republics.map((r) => (
        <path key={r.id} d={r.d} fill={fill ? fill(r.id) : PAPER.ussr} stroke="#5e2a20" strokeWidth={1.4 * k} strokeDasharray={`${7 * k} ${4 * k}`} strokeLinejoin="round" />
      ))}
      {/* 湖泊（咸海为约 1990 年的重建轮廓，见 scripts/data/README.md） */}
      {M.lakes.map((l) => (
        <path key={'l' + l.name} d={l.d} fill={PAPER.sea} fillRule="evenodd" stroke="#7d9294" strokeWidth={0.7 * k} />
      ))}
      {showNames
        ? M.republics.map((r) => {
            const o = showNames(r.id);
            if (o <= 0) return null;
            const lab = labelFor ? labelFor(r) : r.name;
            if (!lab) return null;
            const [ox, oy] = labelOffset[r.id] ?? [0, 0];
            const lx = r.cx + ox, ly = r.cy + oy;
            return (
              <text key={'n' + r.id} x={lx} y={ly} opacity={o} textAnchor="middle" style={{ paintOrder: 'stroke' }} stroke="rgba(236,228,206,0.7)" strokeWidth={3 * k}>
                {lab.split('\n').map((s, i) => (
                  <tspan key={i} x={lx} dy={i === 0 ? 0 : 26 * k} fontFamily={i === 0 ? SERIF : MONO} fontSize={(i === 0 ? 28 : 23) * k} fontWeight={i === 0 ? 400 : 700} fill={PAPER.ink}>
                    {s}
                  </tspan>
                ))}
              </text>
            );
          })
        : null}
      {points.map((p, i) => {
        const o = interpolate(f, [p.from, p.from + 8], [0, 1], clamp);
        if (o <= 0) return null;
        return (
          <g key={i} opacity={o}>
            <circle cx={p.at[0]} cy={p.at[1]} r={6.5 * k} fill="#f2ead6" stroke={PAPER.ink} strokeWidth={2.2 * k} />
            <circle cx={p.at[0]} cy={p.at[1]} r={2.6 * k} fill={PAPER.ink} />
            {p.label ? (
              <text
                x={p.at[0] + (p.labelDx ?? 14) * k}
                y={p.at[1] + (p.labelDy ?? -12) * k}
                fontSize={30 * k}
                fill={PAPER.ink}
                fontFamily={SERIF}
                style={{ paintOrder: 'stroke' }}
                stroke="rgba(236,228,206,0.75)"
                strokeWidth={3 * k}
              >
                {p.label}
                {p.sub ? (
                  <tspan x={p.at[0] + (p.labelDx ?? 14) * k} dy={28 * k} fontSize={20 * k} fontFamily={SERIF} fill={PAPER.inkSoft}>
                    {p.sub}
                  </tspan>
                ) : null}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
};

/** 摊在桌上的一张印刷地图：略微倾斜，台灯从中间照亮，纸面有颗粒。
 *  focus 为对焦的位置（屏幕坐标，倾斜之前）与程度：焦点以外虚化。overlay 是印在纸上的其他内容（图例等） */
export const USSRMap: React.FC<MapProps & { focus?: { x: number; y: number; rx: number; ry: number; p: number }; overlay?: React.ReactNode }> = ({ focus, overlay, ...props }) => {
  const f = useCurrentFrame();
  const fp = focus ? focus.p : 0;
  const mask = focus ? `radial-gradient(ellipse ${focus.rx}px ${focus.ry}px at ${focus.x}px ${focus.y}px, #000 45%, transparent 100%)` : '';
  return (
    <AbsoluteFill style={{ background: '#0b0a09' }}>
      <AbsoluteFill style={{ transform: 'perspective(2200px) rotateX(16deg) rotateZ(-2deg) scale(1.2)', transformOrigin: '50% 52%' }}>
        <div style={{ position: 'absolute', inset: 0, filter: fp > 0.002 ? `blur(${(fp * 4).toFixed(2)}px)` : undefined }}>
          <MapSvg {...props} f={f} />
          {overlay}
        </div>
        {fp > 0.002 ? (
          <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask, opacity: fp }}>
            <MapSvg {...props} f={f} />
            {overlay}
          </div>
        ) : null}
        <NoiseCanvas seed={7} w={960} h={540} contrast={0.9} style={{ opacity: 0.16, mixBlendMode: 'multiply' }} />
        <AbsoluteFill style={{ boxShadow: 'inset 0 0 80px rgba(0,0,0,0.35)' }} />
      </AbsoluteFill>
      {/* 台灯：中间偏暖、四周暗下去 */}
      <AbsoluteFill style={{ background: 'rgba(255,226,186,1)', mixBlendMode: 'multiply', opacity: 0.22 }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 62% 70% at 46% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.05) 45%, rgba(4,5,7,0.78) 100%)' }} />
    </AbsoluteFill>
  );
};
