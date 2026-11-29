#!/bin/sh
# Cloudflare Pages 的构建命令：sh tools/cf_build.sh，构建输出目录：site
# 只把游戏本身用到的文件复制到 site/（不发布 tools/、intro-video/ 这些开发用的东西）。
# Cloudflare Pages 单个文件不能超过 25 MiB，超过就在这里报错，免得部署到一半失败。
set -eu
cd "$(dirname "$0")/.."
# Pages Function（functions/intro）里拿不到静态文件的 Content-Length，这里把 intro/ 下的文件大小记下来
{
  printf '{'
  first=1
  for f in intro/*; do
    [ -f "$f" ] || continue
    [ "$f" = intro/_sizes.json ] && continue
    [ "$first" -eq 1 ] || printf ','
    first=0
    printf '"%s":%s' "$(basename "$f")" "$(wc -c < "$f" | tr -d ' ')"
  done
  printf '}\n'
} > intro/_sizes.json
rm -rf site
mkdir site
cp -R index.html css js fonts intro site/
# 缓存：index.html 仍然每次都验证（Cloudflare 的默认）；css/js 的地址带 ?v= 版本号、字体不会变，让浏览器缓存 30 天，
# 不必每次打开都逐个文件去问一遍。改了 css/js 一定要把 index.html 里的 ?v= 加一（见 CLAUDE.md）。
# /intro/ 走 Pages Function（functions/intro），_headers 对它不起作用。
cat > site/_headers <<'HDR'
/css/*
  Cache-Control: public, max-age=2592000
/js/*
  Cache-Control: public, max-age=2592000
/fonts/*
  Cache-Control: public, max-age=2592000
HDR
LIMIT=$((25 * 1024 * 1024))
big=0
for f in $(find site -type f); do
  n=$(wc -c < "$f")
  if [ "$n" -gt "$LIMIT" ]; then
    echo "太大：$f（$n 字节，Cloudflare Pages 单个文件上限 25 MiB）" >&2
    big=1
  fi
done
[ "$big" -eq 0 ] || exit 1
echo "site/ 共 $(find site -type f | wc -l) 个文件，$(du -sh site | cut -f1)"
