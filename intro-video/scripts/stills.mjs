// 批量渲染静帧用于检查画面：node scripts/stills.mjs 100 500 900 ...（帧号，或 12.5s 这样的秒数）
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'out', 'stills');
fs.mkdirSync(out, { recursive: true });
const comp = process.env.COMP || 'Intro819';
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public') });
const composition = await selectComposition({ serveUrl, id: comp });
for (const a of process.argv.slice(2)) {
  const frame = a.endsWith('s') ? Math.round(parseFloat(a) * 30) : parseInt(a, 10);
  const file = path.join(out, `${comp}_${String(frame).padStart(5, '0')}.jpg`);
  await renderStill({ serveUrl, composition, frame, output: file, imageFormat: 'jpeg', jpegQuality: 90, scale: Number(process.env.SCALE || 0.5) });
  console.log('still', frame, file);
}
