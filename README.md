# 1991 · 八一九

回合制像素策略游戏。1991年8月19日—21日，莫斯科：你可以领导白宫的保卫者，也可以扮演“国家紧急状态委员会”。

**在线游玩：https://1991-819.pages.dev/** ，备用地址 https://1justach1p.github.io/1991-819/ （电脑、手机均可；两个地址的存档不互通）

## 运行

下载或克隆本仓库后，直接用浏览器打开 `index.html` 即可，完全离线可玩（字体在 `fonts/`，SIL OFL 1.1 授权）。

也可以在仓库目录里起一个本地服务器：

```powershell
python -m http.server 8820
```

然后访问 http://localhost:8820 。

## 发布

推送到 `main` 分支后自动发布：

- GitHub Pages：直接发布仓库根目录。
- Cloudflare Pages（连接本仓库的 Git 集成）：框架预设“无”，构建命令 `sh tools/cf_build.sh`，构建输出目录 `site`。脚本只复制游戏用到的 `index.html`、`css/`、`js/`、`fonts/`、`intro/`，并检查有没有超过 25 MiB 的文件（Cloudflare Pages 单个文件的上限）。
- Cloudflare Pages 的静态文件不支持分段请求（Range），而 iPhone/iPad 的 Safari 播放视频必须要。`functions/intro/[[path]].js` 是一个 Pages Function，只处理 `/intro/` 下的文件，按 Range 返回 206。

## 序章影片

第一次打开游戏时，会先给出约 2 分钟的序章影片（冷战档案纪录片风格：1991年的背景、8月19日清晨的《天鹅湖》与福罗斯软禁、白宫对峙、8月21日政变瓦解与苏联解体）。可以直接跳过；播放中按 Esc / 回车或点右下角的“跳过”。之后再打开会直接进入标题，标题菜单的“序章影片”可以重看。

影片文件是 `intro/intro.mp4`，素材来源与授权见 `intro/CREDITS.md`。制作工程在 `intro-video/`（[Remotion](https://www.remotion.dev/)）：

```powershell
cd intro-video
npm i
python scripts/tts.py              # edge-tts 生成旁白并做后期处理，排时间轴 → src/data/timeline.json
node scripts/build-map.mjs         # 预投影苏联版图 → src/data/map.json
npx remotion studio                # 预览
npx remotion render Intro819 out/intro819_1080p.mp4   # 默认用显卡渲染、NVENC 编码
bash scripts/export_web.sh                            # 压成游戏用的 720p 版本（约 21 MiB）→ intro/intro.mp4
```

解说词在 `intro-video/scripts/narration.json`；改完重新跑 `tts.py`，场景切换点会自动对齐到新的旁白停顿。

## 玩法

- 开局选择阵营（白宫 / 紧急委员会）和难度（简单 / 普通 / 困难）。手机横屏可玩，竖屏会自动旋转。

- 每回合约三小时，共 18 回合（8月19日 06:00 — 8月21日 18:00）。
- 每回合 3 条指令：点击地图上的地点执行行动，或在「总统令」里签署命令。
- 回合开始时会有历史事件，选项会改变局势；每个事件结束后附有「史实」注释，并收入「历史纪年」。
- 胜利：让「委员会决心」归零，或在第三天派代表团飞往福罗斯，或撑到最后。
- 失败：白宫被强攻攻陷 / 白宫前人群散去 / 失去合法性。
- 8月21日凌晨三点是“雷霆”行动的预定时间。在卢比扬卡启用内线可以看到进攻与防御的估算。

- 有四股隐藏势力不会一开始就出现在地图上：斯维尔德洛夫斯克的备用政府、商品交易所的商人（白宫一方），苏共中央的老广场（委员会一方），以及两边都要面对的各加盟共和国。它们各自通向隐藏结局。
- 隐藏势力夺权的三个结局——乌拉尔（备用政府接手）、军政府（强硬派接管）、分道扬镳（各共和国各奔东西）——后面还有**尾声**：结局页点“尾声 ▸”接着玩。每段尾声有四五个事件、两项自己的数值（初值由正式游戏的局势换算而来），通向三到四个尾声结局。白宫一方有乌拉尔、分道扬镳两段，委员会一方有军政府、分道扬镳两段。
- 第一次失败之后会解锁提示：地图上按 H 查看对眼下局势的建议，结局页可以“复盘”。

操作：鼠标；数字键选择；回车结束回合；Tab 切换地点；D 总统令；C 纪年；H 提示；Esc 菜单。

背景音乐和交互音效可以分别开关：标题画面右上角，或者游戏中按 Esc 打开菜单。在 iPhone、iPad 上，背景音乐开着时，静音模式下也能听到声音（这时会暂停其他 App 正在放的音乐）；关掉背景音乐后，音效跟随静音开关，可以和其他 App 的音乐一起放。

## 史实来源

事件注释中的史实经过逐条核查（核查报告见 `tools/factcheck_19aug.md`、`factcheck_20aug.md`、`factcheck_21aug.md`，隐藏势力与新结局见 `tools/factcheck_hidden.md`，尾声见 `tools/factcheck_epilogue.md`），主要依据：

- Р. Г. 皮霍亚《苏联：权力史，1945—1991》
- J. B. Dunlop, *The Rise of Russia and the Fall of the Soviet Empire* (1993)
- S. Plokhy, *The Last Empire* (2014)；V. Zubok, *Collapse* (2021)
- В. 斯捷潘科夫、Е. 利索夫《克里姆林宫阴谋》(1992)（国际文传电讯社重刊的节选），紧急委员会案起诉书节选
- 叶利钦第59—64号令、紧急委员会各项决定的原文（kremlin.ru、戈尔巴乔夫基金会、叶利钦中心）
- 1991年8月俄新社、Postfactum、国际文传电讯社电讯，《俄罗斯报》《消息报》《生意人报》；《Путч. Хроника тревожных дней》（1991）
- 叶利钦第62号令、第20-рп号指令；苏联最高苏维埃第2350-I、2371-I号决议（《苏联人民代表大会和最高苏维埃公报》1991年第35—37期）

游戏可以选择两个阵营：白宫（历史线）或紧急委员会（假如历史改写）。反事实的结局在正文里都标明了“在这个版本的历史里”。

## 文件

- `js/data.js` 文字内容（白宫一方）：时间轴、地点与行动、总统令、事件、结局
- `js/data_gk.js` 文字内容（委员会一方）
- `js/data_epi.js` 尾声：隐藏势力夺权之后的事件与结局（两个阵营）
- `js/core.js` 规则与数值（不依赖界面）
- `js/art.js` 程序生成的像素画（场景、头像、地图）
- `js/hints.js` 提示与复盘
- `js/audio.js` WebAudio 合成的芯片音乐与音效。标题曲是《天鹅湖》组曲 Op.20a 第1首 Scène 第1—26小节，音符取自 IMSLP #917974（据尤尔根松1900年首版总谱制作的 MusicXML，CC0），并与首版总谱 IMSLP #247444 核对；`tools/mxl_events.py` + `tools/gen_swan.py` 生成数据
- `js/game.js` 界面
- `fonts/` 像素字体及许可证
- `intro/` 序章影片及素材来源；`intro-video/` 是它的 Remotion 工程
- `tools/` 美术预览、音频测试、平衡模拟、打包脚本（`python tools/package.py` 生成 `dist/1991_819.zip`）；`node tools/flowtest.js`、`node tools/epitest.js` 是回归测试

所有代码、像素画、文字与音乐均为原创；玩法类型与整体风格参考了同类回合制像素策略游戏。
