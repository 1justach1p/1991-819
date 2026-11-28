// 旁白时间轴（scripts/tts.py 生成）。所有时间以秒为单位，这里换算成帧。
import data from '../data/timeline.json';

export const FPS = 30;
export const W = 1920;
export const H = 1080;

export type Chunk = { text: string; from: number; to: number };
export type Line = {
  id: string;
  scene: string;
  text: string;
  start: number;
  dur: number;
  chunks: Chunk[];
  hl: { text: string; at: number }[];
  words: { t: string; s: number }[];
};
export type Scene = { id: string; from: number; to: number };

export const TL = data as unknown as { fps: number; total: number; scenes: Scene[]; lines: Line[] };
export const LINES = TL.lines;
export const SCENES = TL.scenes;

export const sec = (s: number) => Math.round(s * FPS);
export const TOTAL_FRAMES = sec(TL.total);

export const scene = (id: string) => {
  const s = SCENES.find((x) => x.id === id);
  if (!s) throw new Error('no scene ' + id);
  return s;
};
export const line = (id: string) => {
  const l = LINES.find((x) => x.id === id);
  if (!l) throw new Error('no line ' + id);
  return l;
};
export const sceneFrom = (id: string) => sec(scene(id).from);
export const sceneDur = (id: string) => sec(scene(id).to) - sec(scene(id).from);

/** 某句旁白开始时，相对于它所在场景的帧数 */
export const lineAt = (id: string) => {
  const l = line(id);
  return sec(l.start - scene(l.scene).from);
};
export const lineEnd = (id: string) => {
  const l = line(id);
  return sec(l.start + l.dur - scene(l.scene).from);
};
/** 某句里第 n 条字幕出现的帧（相对场景） */
export const chunkAt = (id: string, n: number) => {
  const l = line(id);
  return sec(l.start + l.chunks[n].from - scene(l.scene).from);
};
/** 某个高亮词被念到的帧（相对场景） */
export const hlAt = (id: string, text: string) => {
  const l = line(id);
  const h = l.hl.find((x) => x.text === text);
  if (!h) throw new Error(`no hl ${text} in ${id}`);
  return sec(l.start + h.at - scene(l.scene).from);
};

/** 某个词被念到的帧（相对场景），用于按旁白切镜头 */
export const wordAt = (id: string, text: string) => {
  const l = line(id);
  const w = l.words.find((x) => x.t === text);
  if (!w) throw new Error(`no word ${text} in ${id}`);
  return sec(l.start + w.s - scene(l.scene).from);
};

/** 绝对帧上是否有人在说话（用于音乐闪避） */
export const speakingAt = (absFrame: number, pad = 0.25) => {
  const t = absFrame / FPS;
  return LINES.some((l) => t >= l.start - pad && t <= l.start + l.dur + pad);
};
