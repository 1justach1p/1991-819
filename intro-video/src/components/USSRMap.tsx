import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import mapData from '../data/map.json';
import { C, MONO, SANS } from '../lib/style';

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

export type MapPoint = { at: [number, number]; label?: string; sub?: string; from: number; color?: string; pulse?: boolean; labelDx?: number; labelDy?: number };

export const USSRMap: React.FC<{
  cam: Cam;
  /** 每个加盟共和国的填充色 */
  fill?: (id: string) => string;
  points?: MapPoint[];
  children?: (k: number) => React.ReactNode; // 额外的 SVG 图层，参数是当前缩放（用于保持线宽）
  showNames?: (id: string) => number; // 名称透明度
  labelFor?: (r: Rep) => string | null;
  labelOffset?: Record<string, [number, number]>;
}> = ({ cam, fill, points = [], children, showNames, labelFor, labelOffset = {} }) => {
  const f = useCurrentFrame();
  const W = M.width, H = M.height;
  const vw = W / cam.zoom, vh = H / cam.zoom;
  const vb = `${cam.cx - vw / 2} ${cam.cy - vh / 2} ${vw} ${vh}`;
  const k = 1 / cam.zoom; // 屏幕上 1px 对应的地图单位
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 40% 45%, #1b1918 0%, #0d0c0c 70%, #070707 100%)' }}>
      <svg viewBox={vb} width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <pattern id="grid" width={60} height={60} patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
          </pattern>
        </defs>
        <rect x={-2000} y={-2000} width={6000} height={5000} fill="url(#grid)" />
        {M.neighbors.map((d, i) => (
          <path key={i} d={d} fill="#1f1e1d" stroke="#2e2c2a" strokeWidth={0.8 * k} />
        ))}
        {M.republics.map((r) => (
          <path key={r.id} d={r.d} fill={fill ? fill(r.id) : '#420e10'} stroke="rgba(10,8,8,0.9)" strokeWidth={1.4 * k} strokeLinejoin="round" />
        ))}
        {/* 苏联外轮廓的暗红描边 */}
        {M.republics.map((r) => (
          <path key={'o' + r.id} d={r.d} fill="none" stroke="rgba(200,40,40,0.25)" strokeWidth={0.6 * k} />
        ))}
        {/* 湖泊（咸海为约 1990 年的重建轮廓，见 scripts/data/README.md） */}
        {M.lakes.map((l) => (
          <path key={'l' + l.name} d={l.d} fill="#141312" fillRule="evenodd" stroke="rgba(236,235,230,0.12)" strokeWidth={0.6 * k} />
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
                <text key={'n' + r.id} x={lx} y={ly} fontSize={30 * k} fill={C.white} opacity={o} textAnchor="middle" fontFamily={SANS} style={{ paintOrder: 'stroke' }} stroke="rgba(0,0,0,0.85)" strokeWidth={4 * k}>
                  {lab.split('\n').map((s, i) => (
                    <tspan key={i} x={lx} dy={i === 0 ? 0 : 28 * k} fontFamily={i === 0 ? SANS : MONO} fontSize={(i === 0 ? 30 : 24) * k} fill={i === 0 ? C.white : C.amber}>
                      {s}
                    </tspan>
                  ))}
                </text>
              );
            })
          : null}
        {children ? children(k) : null}
        {points.map((p, i) => {
          const o = interpolate(f, [p.from, p.from + 8], [0, 1], clamp);
          if (o <= 0) return null;
          const pulse = p.pulse ? ((f - p.from) % 40) / 40 : 0;
          const col = p.color ?? C.redHot;
          return (
            <g key={i} opacity={o}>
              {p.pulse ? <circle cx={p.at[0]} cy={p.at[1]} r={(8 + pulse * 34) * k} fill="none" stroke={col} strokeWidth={2.5 * k} opacity={1 - pulse} /> : null}
              <circle cx={p.at[0]} cy={p.at[1]} r={7 * k} fill={col} stroke="#000" strokeWidth={1.5 * k} />
              {p.label ? (
                <text
                  x={p.at[0] + (p.labelDx ?? 16) * k}
                  y={p.at[1] + (p.labelDy ?? -14) * k}
                  fontSize={34 * k}
                  fill={C.white}
                  fontFamily={SANS}
                  style={{ paintOrder: 'stroke' }}
                  stroke="rgba(0,0,0,0.9)"
                  strokeWidth={6 * k}
                >
                  {p.label}
                  {p.sub ? (
                    <tspan x={p.at[0] + (p.labelDx ?? 16) * k} dy={32 * k} fontSize={22 * k} fontFamily={MONO} fill={C.amber}>
                      {p.sub}
                    </tspan>
                  ) : null}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
