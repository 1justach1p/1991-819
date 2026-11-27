# 序章影片（Remotion 工程）

游戏《1991 · 八一九》开场的序章影片。成片导出到仓库根目录的 `intro/intro.mp4`，素材来源见 `../intro/CREDITS.md`。

```powershell
npm i
# 旁白：先用 CosyVoice 的虚拟环境跑 scripts/tts_cosy.py（见下文），生成 public/tts/ 的每句录音与逐字时间戳
python scripts/tts.py          # 按 scripts/narration.json 排时间轴 → src/data/timeline.json
node scripts/build-map.mjs     # 苏联版图（克里米亚按 1991 年归入乌克兰）→ src/data/map.json
npx remotion studio            # 预览
npx remotion render Intro819 out/intro819_1080p.mp4
bash scripts/export_web.sh     # 压成 720p、响度标准化，写入 ../intro/
```

- 渲染默认用显卡（`remotion.config.ts`）：Chrome 走 ANGLE 渲染画面，成片和网页版都用 NVENC 编码。没有 NVIDIA 显卡时 Remotion 会自动退回 libx264；`export_web.sh` 需要手动换编码器（见脚本开头）。
- `scripts/bench.sh <名字> [参数]` 渲染前 10 秒，比较不同设置的速度和显卡占用。
- `node scripts/gpu_probe.mjs` 检查无头 Chrome 实际用的 WebGL 渲染器（结果写到 `out/gpu_*.png`）。实测：不加参数是 SwiftShader（软件），`angle` 是 RTX 3060（D3D11）。注意 Remotion 每帧的 JS、排版、截屏和 JPEG 编码仍在 CPU 上，显卡主要负责合成和 NVENC 编码。

- 场景切换点 = 前后两句旁白之间停顿的正中（`scripts/tts.py` 计算），改了解说词重新跑一遍即可。
- 旁白引擎（`narration.json` 的 `engine`）：
  - `cosyvoice3`（默认）：本地 Fun-CosyVoice3-0.5B（Apache-2.0），在显卡上运行。先用 CosyVoice 的虚拟环境跑 `scripts/tts_cosy.py`（逐句生成，用 Whisper 逐字对齐并检查错字），再跑 `python scripts/tts.py` 排时间轴。
    参考音色 `scripts/voice/ref.wav` 取自 Mozilla Common Voice 22 中文语料（CC0），由 `scripts/pick_ref_voice.py` 挑选拼接，来源记录在 `scripts/voice/ref.json`。
    安装：`git clone --recursive https://github.com/FunAudioLLM/CosyVoice`，`uv venv --python 3.10`，先装 `setuptools==69.5.1`，再 `--no-build-isolation` 装 `openai-whisper==20231117`，最后带约束装 `requirements.txt`；模型 `hf download FunAudioLLM/Fun-CosyVoice3-0.5B-2512`。
  - `edge`：把 `edgeFallback` 里的值填回上层即可改回 edge-tts（`python scripts/tts.py --force`）。
- `scripts/prepare_assets.sh` 记录了原始素材（Wikimedia Commons 下载，不入库）的裁剪与压缩方式，以及用 ffmpeg 合成的音效。
- `scripts/stills.mjs 12s 40s …` 批量渲染静帧，检查画面。
- 字体：字幕用思源黑体，标题与文件用华文中宋/仿宋，打字机用 Courier New（均为本机系统字体）；片尾 logo 用游戏自带的像素字体。
