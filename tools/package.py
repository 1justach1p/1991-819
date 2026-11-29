# 打包成可直接运行的 zip：python tools/package.py
# 只包含运行需要的文件 + 给玩家看的说明 + 史实核查报告；不包含开发工具。
import os, zipfile, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = '1991_819'
OUT_DIR = os.path.join(ROOT, 'dist')
OUT = os.path.join(OUT_DIR, NAME + '.zip')

FILES = [
    'index.html',
    'css/style.css',
    'js/data.js', 'js/data_gk.js', 'js/data_epi.js', 'js/core.js', 'js/hints.js',
    'js/art.js', 'js/art_wh.js', 'js/art_city.js', 'js/art_rooms.js', 'js/art_faces_map.js',
    'js/audio.js', 'js/game.js',
    'intro/intro.mp4', 'intro/poster.jpg', 'intro/CREDITS.md',
    'fonts/fusion-pixel-12px-proportional-sc.woff2', 'fonts/LICENSE-fusion-pixel.txt',
    'fonts/PressStart2P-Regular.ttf', 'fonts/OFL-PressStart2P.txt',
    'fonts/Silkscreen-Regular.ttf', 'fonts/OFL-Silkscreen.txt',
]
DOCS = {
    'tools/factcheck_19aug.md': 'docs/factcheck_aug18-19.md',
    'tools/factcheck_20aug.md': 'docs/factcheck_aug20.md',
    'tools/factcheck_21aug.md': 'docs/factcheck_aug21_endings.md',
    'tools/factcheck_hidden.md': 'docs/factcheck_hidden_factions.md',
    'tools/factcheck_epilogue.md': 'docs/factcheck_epilogue.md',
}

README = """1991 · 八一九
================

回合制像素策略游戏。1991年8月19日—21日，莫斯科。
你可以领导白宫的保卫者（历史线），也可以扮演国家紧急状态委员会（假如历史改写）。


怎么运行
--------
解压后，双击 index.html，用浏览器打开即可（Chrome、Edge、Firefox 都可以）。

- 不需要安装任何东西。
- 完全离线可玩，字体已经打包在 fonts 文件夹里。
- 第一次打开会先给出约2分钟的序章影片，可以跳过；标题菜单里的“序章影片”可以重看。
- 背景音乐和交互音效默认开启，在页面上点一下或按任意键后开始播放；标题画面右上角和游戏内菜单里可以分别关掉。
- iPhone、iPad：背景音乐开着时，静音模式下也有声音（会暂停其他 App 的音乐）；关掉背景音乐后，音效跟随静音开关。
- 存档保存在浏览器里：换一个浏览器、或者清除浏览数据以后，存档就不在了。
- 手机也能玩：横屏最佳；竖着拿时画面会自动转成横屏显示。安卓上点“全屏”会锁定横屏。
  手机上会自动换成大字版面；标题画面右上角的“大字”可以手动开关。

如果双击打开有问题，也可以在解压目录里起一个本地服务器：
    python -m http.server 8820
然后在浏览器里打开 http://localhost:8820


怎么玩
------
- 开局先选阵营（白宫 / 克里姆林宫）和难度（简单 / 普通 / 困难）。
- 共 18 回合，每回合三小时（深夜和最后一天是六小时）。回合开始时会有历史事件，选项会改变局势。
- 每回合有 3 条指令：点击地图上的地点执行行动，或签署总统令（委员会一方是“委员会决定”）。
- 8月21日凌晨三点是“雷霆”强攻的预定时间。
- 每个事件结束后附有“史实”注释，收入“历史纪年”。

- 有几股隐藏势力不会一开始就出现在地图上；乌拉尔的备用政府、老广场和各加盟共和国各自通向隐藏结局。
- 第一次失败之后会解锁提示：地图上按 H 查看局势建议，结局页可以“复盘”。

操作：鼠标；数字键选择选项/行动；回车结束回合；Tab 切换地点；D 总统令/委员会决定；C 历史纪年；H 提示；Esc 菜单。
触屏上长按一个行动可以看它的说明。


关于史实
--------
事件注释中的史实经过逐条核查，核查报告和出处见 docs 文件夹（factcheck_*.md）。
主要依据：Dunlop《The Rise of Russia and the Fall of the Soviet Empire》；Plokhy《The Last Empire》；
斯捷潘科夫、利索夫《克里姆林宫阴谋》（节选）；叶利钦总统令与紧急委员会文件原文；1991年8月的通讯社电讯与报纸。
延伸阅读（核查时没能直接查阅）：皮霍亚《苏联：权力史，1945—1991》；Zubok《Collapse》。
游戏里的数值和分支是虚构的；反事实的结局在正文里标明了“在这个版本的历史里”。

游戏本体的代码、像素画和文字均为原创；标题曲是柴可夫斯基《天鹅湖》组曲第1首 Scène 的芯片音乐编配，
音符依据尤尔根松1900年首版总谱（公有领域）。序章影片用到的历史录像、照片和录音，来源见 intro/CREDITS.md。
字体：Fusion Pixel（TakWolf）、Press Start 2P（CodeMan38）、Silkscreen（Jason Kottke），
均以 SIL Open Font License 1.1 授权，许可证见 fonts 文件夹。

打包日期：{date}
"""

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    if os.path.exists(OUT):
        os.remove(OUT)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in FILES:
            src = os.path.join(ROOT, f)
            if not os.path.exists(src):
                raise SystemExit('missing ' + f)
            z.write(src, NAME + '/' + f)
        for src, dst in DOCS.items():
            p = os.path.join(ROOT, src)
            if os.path.exists(p):
                z.write(p, NAME + '/' + dst)
        z.writestr(NAME + '/README.txt', README.replace('{date}', datetime.date.today().isoformat()).replace('\n', '\r\n').encode('utf-8-sig'))
    with zipfile.ZipFile(OUT) as z:
        names = z.namelist()
        size = sum(i.file_size for i in z.infolist())
    print(OUT)
    print(len(names), 'files,', round(size / 1024), 'KB uncompressed,', round(os.path.getsize(OUT) / 1024), 'KB zipped')
    for n in names:
        print('  ' + n)

PAGES_OUT = os.path.join(OUT_DIR, NAME + '_cloudflare_pages.zip')
HEADERS = """/fonts/*
  Cache-Control: public, max-age=86400
/js/*
  Cache-Control: public, max-age=3600
/css/*
  Cache-Control: public, max-age=3600
"""

def build_pages():
    # Cloudflare Pages 直接上传用：文件放在 zip 根目录，附带 _headers 缓存设置；不含 README/核查报告。
    # 注意：直传的包里没有 Pages Function（functions/intro）和 intro/_sizes.json，序章影片不支持分段请求，
    # iPhone/iPad 的 Safari 上可能播不了。正式发布请用 Git 集成 + tools/cf_build.sh。
    if os.path.exists(PAGES_OUT):
        os.remove(PAGES_OUT)
    with zipfile.ZipFile(PAGES_OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in FILES:
            z.write(os.path.join(ROOT, f), f)
        z.writestr('_headers', HEADERS)
    print(PAGES_OUT, round(os.path.getsize(PAGES_OUT) / 1024), 'KB（不含 Pages Function，iOS 上序章影片可能播不了）')

if __name__ == '__main__':
    main()
    build_pages()
