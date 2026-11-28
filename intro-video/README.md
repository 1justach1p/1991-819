# 序章影片（Remotion 工程）

游戏《1991 · 八一九》开场的序章影片。成片导出到仓库根目录的 `intro/intro.mp4`，素材来源见 `../intro/CREDITS.md`。

```powershell
npm i
python scripts/tts.py          # 解说词 scripts/narration.json → edge-tts 旁白 public/tts/ + 逐词时间戳 src/data/timeline.json
node scripts/build-map.mjs     # 苏联版图（克里米亚按 1991 年归入乌克兰）→ src/data/map.json
npx remotion studio            # 预览
npx remotion render Intro819 out/intro819_1080p.mp4
bash scripts/export_web.sh     # 压成 720p、响度标准化，写入 ../intro/
```

- 渲染默认用显卡（`remotion.config.ts`）：Chrome 走 ANGLE 渲染画面，1080p 成片用 NVENC 编码；没有 NVIDIA 显卡时 Remotion 会自动退回 libx264。
- `export_web.sh` 用 x264 两遍编码，按片长算码率，把网页版控制在约 21 MiB：Cloudflare Pages 单个文件不能超过 25 MiB。
- `scripts/bench.sh <名字> [参数]` 渲染前 10 秒，比较不同设置的速度和显卡占用。
- `node scripts/gpu_probe.mjs` 检查无头 Chrome 实际用的 WebGL 渲染器（结果写到 `out/gpu_*.png`）。实测：不加参数是 SwiftShader（软件），`angle` 是 RTX 3060（D3D11）。注意 Remotion 每帧的 JS、排版、截屏和 JPEG 编码仍在 CPU 上，显卡主要负责合成和 NVENC 编码。

- 场景切换点 = 前后两句旁白之间停顿的正中（`scripts/tts.py` 计算），改了解说词重新跑一遍即可。
- 旁白：edge-tts 调用微软在线朗读的“云扬”（zh-CN-YunyangNeural，新闻播报音色）。
  - 在线朗读服务默认给 24kHz/48kbps 的 MP3，`tts.py` 改为请求它接受的最高码率 24kHz/96kbps（48kHz、PCM 等格式实测都被拒绝），原始录音存在 `scripts/tts_raw/`。
  - 后期处理（`tts.py` 的 `POST`）：升到 48kHz，去低频浑浊，提升 3kHz 清晰度，激励器补出 12kHz 以上的高频，轻压缩，每句统一到 -20 LUFS。只改音色不改时长，逐词时间戳照常可用。
  - 改了解说词跑 `python scripts/tts.py` 只重新生成改过的句子；`--force` 全部重新生成。
  - 长句读得别扭时，在 `narration.json` 里给这句加 `"parts"`：分成几段各自按完整的句子合成，再按逐词时间戳拼回一条录音（段间停顿 `"partGap"`，默认 0.3 秒）。句子编号和字幕分段不变。
- `scripts/prepare_assets.sh` 记录了原始素材（Wikimedia Commons 下载，不入库）的裁剪与压缩方式，以及用 ffmpeg 合成的音效。
- `scripts/stills.mjs 12s 40s …` 批量渲染静帧，检查画面。
- 画面质感（`src/components/FilmLook.tsx`）：按“在显像管电视上播放、再凑近翻拍”处理，有色彩溢出、竖向 RGB 荧光条纹、细扫描线；段落之间用几帧横向撕裂和信号丢失过渡，像换台。字幕不经过这层处理，保持清晰，样式按游戏过场动画：小号白字，没有底框。
- 文件上的重点用对焦表现：重点以外的文字虚化变暗（`Soft`、`FocusImage`），不再用红笔划线。
- 地图（`src/components/USSRMap.tsx`）画成摊在桌上的一张印刷政区图，用对焦突出要讲的地方。
- 风格参考素材放在仓库根目录的 `参考/`，已加入 .gitignore，不入库。
- 1991 年 8 月的苏联录像取自 Seventeen Moments in Soviet History 网站（原始素材放在 `_dl/sm1991/`，不入库），截取方式见 `scripts/prepare_assets.sh`。
- 当年的新闻录像（ABC News、World Monitor、美联社，以及苏联中央电视台 8 月 19 日的《时间》节目）放在仓库根目录的 `参考/`，由 `scripts/prepare_assets.sh` 截取到 `public/video/tv_*.mp4`；在别的工作区里运行时用环境变量 `REF` 指定参考目录。
- 录像的同期声：只给现场声或俄语原声的段落用（`ArchiveClip` 的 `sound`，音频由 `scripts/prepare_assets.sh` 截到 `public/audio/clip/`，统一 -24 LUFS，片中再压到 `CLIP_SOUND`）；带英语解说的段落不用原声。
- 电视里的《天鹅湖》用莫斯科大剧院 1983 年影片版里的《四小天鹅》，配乐取同一段、做成电视喇叭的音色。
- 电视里的画面（播音员、《天鹅湖》）放进一台真实电视机的照片里（`src/components/CRT.tsx` 的 `TVSet`），镜头从整台电视推近到屏幕铺满画面。
- 背景音乐用柴可夫斯基《悲怆》（Musopen 录音，公有领域）：第一乐章开头垫在《天鹅湖》前后，凌晨三点只留钟声，飞回莫斯科起接第四乐章；旁白时自动压低（`Intro.tsx` 的 `ducked`）。
- 字体：字幕用思源黑体，标题与文件用华文中宋/仿宋，打字机用 Courier New（均为本机系统字体）；片尾 logo 用游戏自带的像素字体。
