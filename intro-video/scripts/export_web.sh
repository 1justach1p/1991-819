#!/usr/bin/env bash
# 把 1080p 成片压成游戏里用的 720p 版本（响度标准化到 -16 LUFS），并截一张封面。
# 先渲染：npx remotion render Intro819 out/intro819_1080p.mp4（显卡设置见 remotion.config.ts）
# 网页版同时发布在 GitHub Pages 和 Cloudflare Pages；Cloudflare Pages 单个文件不能超过 25 MiB，
# 所以这里按片长算码率、用 x264 两遍编码，把成片控制在约 21 MiB（以前用 NVENC 按质量编码，大小不固定）。
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=out/intro819_1080p.mp4
DST=../intro
TMP=out/intro_web.mp4   # 先写到这里，确认没有超过上限再覆盖 ../intro/intro.mp4
TARGET_MIB=21
ABR=128   # 音频 kbps
PY=$(command -v python || command -v python3)   # Windows 上 python3 可能只是应用商店的占位程序
mkdir -p "$DST" out
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC")
VB=$("$PY" -c "print(int($TARGET_MIB*1048576*8/$DUR/1000) - $ABR)")
echo "片长 ${DUR}s，视频码率 ${VB}k"
VENC=(-vf "scale=1280:720:flags=lanczos" -c:v libx264 -preset slow -b:v "${VB}k" -profile:v high -level 4.0 -pix_fmt yuv420p -passlogfile out/x264pass)
ffmpeg -y -loglevel error -i "$SRC" "${VENC[@]}" -pass 1 -an -f null -
ffmpeg -y -loglevel error -i "$SRC" "${VENC[@]}" -pass 2 \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a "${ABR}k" -ar 48000 \
  -movflags +faststart "$TMP"
rm -f out/x264pass*
SIZE=$(wc -c < "$TMP")
if [ "$SIZE" -gt $((25 * 1048576)) ]; then echo "网页版有 $SIZE 字节，超过 Cloudflare Pages 的 25 MiB 上限，把 TARGET_MIB 调小（../intro/intro.mp4 没有被改动）" >&2; exit 1; fi
mv -f "$TMP" "$DST/intro.mp4"
# 封面：电视里的《天鹅湖》，旁白停顿处，没有字幕（时间取自 src/data/timeline.json）
T=$("$PY" -c "import json; d=json.load(open('src/data/timeline.json',encoding='utf-8')); l=[x for x in d['lines'] if x['id']=='l06'][0]; print(round(l['start']+l['dur']+0.45,2))")
ffmpeg -y -loglevel error -ss "$T" -i "$SRC" -frames:v 1 -vf "scale=1280:720" -q:v 4 "$DST/poster.jpg"
ls -la "$DST"
echo "记得把 js/game.js 里 FILM_SRC 的版本号、index.html 里 poster.jpg 的 ?v= 一起加一"
