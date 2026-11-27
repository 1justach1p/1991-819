import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

// 游戏标题用的像素字体（随游戏分发，SIL OFL 1.1）
loadFont({ family: 'FusionPixel', url: staticFile('fonts/fusion-pixel-12px-proportional-sc.woff2'), format: 'woff2' });
loadFont({ family: 'PressStart2P', url: staticFile('fonts/PressStart2P-Regular.ttf'), format: 'truetype' });
loadFont({ family: 'Silkscreen', url: staticFile('fonts/Silkscreen-Regular.ttf'), format: 'truetype' });

// 本机渲染使用系统字体：思源黑体（字幕）、华文中宋/宋体（标题、文件）、Courier New（打字机，含西里尔字母）
export const SANS = '"Source Han Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
export const SERIF = '"STZhongsong", "STSong", "Noto Serif SC", "SimSun", serif';
export const FANG = '"STFangsong", "FangSong", "STSong", serif';
export const MONO = '"Courier New", "Courier Prime", monospace';
export const PIXEL = 'FusionPixel, "Source Han Sans SC", sans-serif';
export const PX = 'PressStart2P, monospace';
export const LAT = 'Silkscreen, FusionPixel, monospace';

export const C = {
  bg: '#0b0b0c',
  ink: '#151515',
  paper: '#d8cdb4',
  paperDark: '#b9ab8c',
  red: '#b8161c',
  redHot: '#e5352b',
  amber: '#e2b65c',
  gray: '#8a8a8a',
  white: '#ecebe6',
};

/** 老照片/档案影像的调色：去饱和、压暗、略带暖调 */
export const archiveFilter = (sat = 0.25, bright = 0.85, contrast = 1.15, sepia = 0.25) =>
  `grayscale(${1 - sat}) sepia(${sepia}) brightness(${bright}) contrast(${contrast})`;

/** 简单的确定性伪随机（帧号 → [0,1)） */
export const rnd = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
