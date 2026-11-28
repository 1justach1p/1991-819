/* Cloudflare Pages Function：给 /intro/ 下的文件（序章影片）补上分段请求（HTTP Range）。
 *
 * Cloudflare Pages 的静态文件不支持 Range：请求哪一段都返回 200 和整个文件。
 * iPhone/iPad 的 Safari 播放视频前会先要前两个字节，拿不到 206 分段响应就不播放。
 * 这里把静态文件取出来，按 Range 截取后返回 206；其他路径不经过这个函数（不占免费额度）。
 * GitHub Pages 本身支持 Range，这个文件在那边不起作用。 */

const RANGE = /^bytes=(\d*)-(\d*)$/;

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

export async function onRequest(ctx) {
  const { request } = ctx;
  if (request.method !== 'GET' && request.method !== 'HEAD') return ctx.next();
  const res = await ctx.next();
  if (res.status !== 200) return res;              // 304、404 等原样返回
  const headers = new Headers(res.headers);
  headers.set('Accept-Ranges', 'bytes');
  const size = Number(res.headers.get('Content-Length'));
  const range = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  const m = range && RANGE.exec(range.trim());
  // 没有 Range、格式不支持（多段）、文件大小未知，或 If-Range 对不上：返回整个文件
  if (!m || (!m[1] && !m[2]) || !(size > 0) || (ifRange && ifRange !== res.headers.get('ETag'))) {
    return new Response(request.method === 'HEAD' ? null : res.body, { status: 200, headers });
  }
  let start, end;
  if (m[1]) { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
  else { start = Math.max(0, size - Number(m[2])); end = size - 1; }   // bytes=-N：最后 N 个字节
  if (start >= size || start > end) {
    if (res.body) res.body.cancel().catch(() => {});
    headers.delete('Content-Length');
    headers.set('Content-Range', 'bytes */' + size);
    return new Response(null, { status: 416, headers });
  }
  const len = end - start + 1;
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(len));
  if (request.method === 'HEAD' || !res.body) return new Response(null, { status: 206, headers });
  // FixedLengthStream 让响应带上准确的 Content-Length（Workers 运行时提供）
  const { readable, writable } = new FixedLengthStream(len);
  ctx.waitUntil(slice(res.body, start, end).pipeTo(writable).catch(() => {}));
  return new Response(readable, { status: 206, headers });
}
