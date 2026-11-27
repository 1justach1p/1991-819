#!/usr/bin/env bash
# 把 1080p 成片压成游戏里用的 720p 版本（响度标准化到 -16 LUFS），并截一张封面。
# 先渲染：npx remotion render Intro819 out/intro819_1080p.mp4（显卡设置见 remotion.config.ts）
# 这里同样用 NVENC 编码；没有 NVIDIA 显卡时把 VENC 换成：-c:v libx264 -preset slow -crf 27
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=out/intro819_1080p.mp4
DST=../intro
VENC="-c:v h264_nvenc -preset p7 -tune hq -rc vbr -cq 30 -b:v 0 -maxrate 6M -bufsize 12M"
mkdir -p "$DST"
ffmpeg -y -loglevel error -i "$SRC" \
  -vf "scale=1280:720:flags=lanczos" $VENC -profile:v high -pix_fmt yuv420p \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 128k -ar 48000 \
  -movflags +faststart "$DST/intro.mp4"
# 封面：电视里的《天鹅湖》，旁白停顿处，没有字幕（时间取自 src/data/timeline.json）
T=$(python -c "import json; d=json.load(open('src/data/timeline.json',encoding='utf-8')); l=[x for x in d['lines'] if x['id']=='l06'][0]; print(round(l['start']+l['dur']+0.45,2))")
ffmpeg -y -loglevel error -ss "$T" -i "$SRC" -frames:v 1 -vf "scale=1280:720" -q:v 4 "$DST/poster.jpg"
ls -la "$DST"
