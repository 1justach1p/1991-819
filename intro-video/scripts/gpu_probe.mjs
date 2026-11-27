import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public') });
for (const gl of [null, 'angle', 'vulkan', 'angle-egl']) {
  try {
    const composition = await selectComposition({ serveUrl, id: 'GpuProbe', chromiumOptions: { gl } });
    await renderStill({ serveUrl, composition, frame: 0, output: path.join(root, 'out', `gpu_${gl}.png`), chromiumOptions: { gl } });
    console.log('ok', gl);
  } catch (e) { console.log('fail', gl, String(e).slice(0, 200)); }
}
