/* Cloudflare Pages Function：给 /intro/ 下的文件（序章影片）补上分段请求（HTTP Range）。
 *
 * Cloudflare Pages 的静态文件不支持 Range：请求哪一段都返回 200 和整个文件。
 * iPhone/iPad 的 Safari 播放视频前会先要前两个字节，拿不到 206 分段响应就不播放。
 * 这里把静态文件取出来，按 Range 截取后返回 206；其他路径不经过这个函数（不占免费额度）。
 * 函数里拿到的静态文件响应不一定带 Content-Length（平台发给浏览器时才补上），
 * 所以构建时 tools/cf_build.sh 会把 intro/ 下每个文件的大小写进 intro/_sizes.json 备查。
 * GitHub Pages 本身支持 Range，这个文件在那边不起作用。
 *
 * 按 RFC 9110 §14 处理：Range 只对 GET 有意义（HEAD 一律按没有 Range 回答）；单位不分大小写；
 * 语法无效的区间（末位置小于首位置）、多段区间一律忽略 Range，返回 200 和整个文件；
 * 起点超出文件末尾返回 416。 */

const RANGE = /^bytes=(\d*)-(\d*)$/i;

// 只取 [start, end] 这一段；前面的数据读过就丢，读到 end 就停（只切片，不复制）
function slice(body, start, end) {
  const reader = body.getReader();
  let pos = 0;
  return new ReadableStream({
    async pull(ctrl) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) { ctrl.close(); return; }
        const a = pos, b = pos + value.byteLength;
        pos = b;
        if (b <= start) continue;
        ctrl.enqueue(value.subarray(Math.max(0, start - a), Math.min(value.byteLength, end + 1 - a)));
        if (b > end) { ctrl.close(); reader.cancel().catch(() => {}); }
        return;
      }
    },
    cancel(r) { return reader.cancel(r); },
  });
}

// 文件大小：优先用 Content-Length，没有就查构建时生成的清单
async function assetSize(ctx, res) {
  const cl = Number(res.headers.get('Content-Length'));
  if (cl > 0) return [cl, 'header'];
  try {
    const url = new URL(ctx.request.url);
    const name = decodeURIComponent(url.pathname.replace(/^\/intro\//, ''));
    const m = await ctx.env.ASSETS.fetch(new URL('/intro/_sizes.json', url));
    if (m.ok) { const n = Number((await m.json())[name]); if (n > 0) return [n, 'manifest']; }
  } catch (e) {}
  return [0, 'none'];
}

export async function onRequest(ctx) {
  const { request } = ctx;
  if (request.method !== 'GET' && request.method !== 'HEAD') return ctx.next();
  const res = await ctx.next();
  if (res.status !== 200) return res;              // 304、404 等原样返回
  const headers = new Headers(res.headers);
  headers.set('Accept-Ranges', 'bytes');
  const head = request.method === 'HEAD';
  const range = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  const m = !head && range ? RANGE.exec(range.trim()) : null;
  // 没有 Range、HEAD、格式不支持（多段）或 If-Range 对不上：返回整个文件。这条路不用去查文件大小（HEAD 除外）
  if (!m || (!m[1] && !m[2]) || (ifRange && ifRange !== res.headers.get('ETag'))) {
    if (head) {
      const [size] = await assetSize(ctx, res);
      if (size > 0 && !headers.has('Content-Length')) headers.set('Content-Length', String(size));
      return new Response(null, { status: 200, headers });
    }
    return new Response(res.body, { status: 200, headers });
  }
  const [size, src] = await assetSize(ctx, res);
  headers.set('X-Size-Source', src);               // 诊断用：header / manifest / none
  // 文件大小未知：没法切，返回整个文件
  if (!(size > 0)) return new Response(res.body, { status: 200, headers });
  let start, end;
  if (m[1]) {
    start = Number(m[1]);
    if (m[2] && Number(m[2]) < start) return new Response(res.body, { status: 200, headers }); // 末位置小于首位置：区间无效，忽略 Range
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  } else { start = Math.max(0, size - Number(m[2])); end = size - 1; }   // bytes=-N：最后 N 个字节
  if (start >= size || start > end) {
    if (res.body) res.body.cancel().catch(() => {});
    headers.delete('Content-Length');
    headers.set('Content-Range', 'bytes */' + size);
    return new Response(null, { status: 416, headers });
  }
  const len = end - start + 1;
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(len));
  if (!res.body) return new Response(null, { status: 206, headers });
  // FixedLengthStream 让响应带上准确的 Content-Length（Workers 运行时提供）
  const { readable, writable } = new FixedLengthStream(len);
  ctx.waitUntil(slice(res.body, start, end).pipeTo(writable).catch(() => {}));
  return new Response(readable, { status: 206, headers });
}
