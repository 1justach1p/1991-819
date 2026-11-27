#!/usr/bin/env bash
# 渲染前 10 秒，比较不同 GPU 设置的速度：bash scripts/bench.sh <名字> [remotion render 的额外参数...]
cd "$(dirname "$0")/.."
name=$1; shift
mkdir -p out
rm -f "out/gpu_$name.log"
( while true; do nvidia-smi --query-gpu=utilization.gpu,utilization.encoder --format=csv,noheader >> "out/gpu_$name.log"; sleep 1; done ) &
mon=$!
s=$(date +%s)
npx remotion render Intro819 "out/bench_$name.mp4" --frames=0-299 --concurrency=8 --log=verbose "$@" > "out/bench_$name.log" 2>&1
code=$?
kill $mon 2>/dev/null
echo "$name exit=$code time=$(( $(date +%s) - s ))s"
grep -o -i -E "h264_nvenc|libx264|--use-gl=[a-z]+|--use-angle=[a-z-]+" "out/bench_$name.log" | sort | uniq -c
echo "peak GPU / encoder %:"; sort -t, -k1 -n -r "out/gpu_$name.log" | head -2
