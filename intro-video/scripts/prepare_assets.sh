#!/usr/bin/env bash
# 把下载好的原始素材（../_dl，不入库）裁剪、压缩到 public/，并用 ffmpeg 合成音效。
# 素材来源与授权见 CREDITS.md。
set -euo pipefail
cd "$(dirname "$0")/.."
DL=../_dl
P=public
mkdir -p $P/photos $P/video $P/audio $P/sfx $P/fonts

img() { # 源文件 目标名：最长边 2400，统一 jpg
  ffmpeg -y -loglevel error -i "$1" -vf "scale='min(2400,iw)':-2" -q:v 3 "$P/photos/$2.jpg"
}
img "$DL/photos/Boris_Yeltsin_waves.jpg"                                  yeltsin_waves
img "$DL/photos/Moscow_River_and_the_Russian_parliament__800038597.jpg"   river_monday
img "$DL/photos2/Democratic_Russia__Special_edition__20_0_9b5d63.jpg"     doc_appeal
img "$DL/photos2/Withdrawal__8000379368__ebf084.jpg"                      withdrawal
# 电视机照片（Commons：Тешевицы, Электроника 25тц (10623490335).jpg，CC BY 2.0）原本拍歪了：按屏幕四角做透视校正，让屏幕成为端正的长方形
ffmpeg -y -loglevel error -i "$DL/tv/elektronika_25tc.jpg" -vf "perspective=23.33:4.11:1188.54:16.99:-13.51:829.01:1296.06:910.88:sense=source:interpolation=cubic" -q:v 2 "$P/photos/tv_elektronika.jpg"

clip() { # 源 起点 时长 目标名：去声、H.264、30fps
  ffmpeg -y -loglevel error -ss "$2" -i "$1" -t "$3" -an -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p "$P/video/$4.mp4"
}
clip "$DL/media/mt2154.mov" 70  16 gorbachev_podium   # 1991-07-31 克里姆林宫圣乔治大厅，戈尔巴乔夫讲话
clip "$DL/media/mt2154.mov" 10  12 kremlin_hall       # 同上，大厅全景
# 1991 年 8 月的苏联录像，取自 Seventeen Moments in Soviet History 网站（原始来源：克拉斯诺戈尔斯克俄罗斯国家影像档案馆；授权待确认）
clip "$DL/sm1991/30819b.mp4" 69.0 6.0 sm_crowd_wh           # 白宫前的人群与坦克
clip "$DL/sm1991/30819b.mp4" 35.8 5.7 sm_trolley_barricade  # 无轨电车筑成的街垒
clip "$DL/sm1991/30819b.mp4" 50.6 5.2 sm_flowers            # 遇难者牺牲处的鲜花
clip "$DL/sm1991/31798a.mp4" 67.5 3.3 sm_flag_rally         # 政变失败后，白宫前人群传过巨幅三色旗
# 1991 年 8 月的新闻录像（项目作者提供，原始文件放在仓库根目录的 参考/，不入库）
# ABC：ABC News《The Week That Shook The World: The Soviet Coup》（1991）；D1：《The Soviet Coup: Day One, August 19th 1991》（World Monitor）；AP：美联社资料片
REF=${REF:-../参考}  # 仓库根目录的 参考/（在别的工作区里运行时用环境变量指定）
ABC=$(ls "$REF"/*"[LUzc2Ilw_O8]".webm)
D1=$(ls "$REF"/*"[LsF4c06txHM]".webm)
AP=$(ls "$REF"/*"[33QC3HVVym0]".webm)
AP2=$(ls "$REF"/*"[nzqnUXKLEYQ]".webm)   # 美联社资料片的另一盘
# VR：苏联中央电视台《时间》节目 1991 年 8 月 19 日晚的完整录像（俄罗斯国家广播电视档案馆上传）
VR=$(ls "$REF"/*"[D_pI-OAAFcg]".webm)
EDGE="crop=iw*0.96:ih*0.96"
clipv() { # 源 起点 时长 目标名 画面滤镜
  ffmpeg -y -loglevel error -ss "$2" -i "$1" -t "$3" -an -vf "$5" -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p "$P/video/$4.mp4"
}
clipv "$D1"  13.9   3.8 tv_apc_column    "scale=640:480,setsar=1,$EDGE"   # 8月19日，装甲车队开上大街
clipv "$D1"  27.0   4.0 tv_redsq_tanks   "scale=640:480,setsar=1,$EDGE"   # 8月19日，红场上的坦克
# 播音员维拉·舍别科宣读紧急委员会文件；抹掉左下角档案馆的台标，裁成 4:3
clipv "$VR"  94.0   4.2 tv_announcer     "delogo=x=12:y=868:w=182:h=166,crop=1440:1080:9:0,scale=640:480,setsar=1"   # 8月19日，《时间》节目
clipv "$ABC" 31.0  12.0 tv_foros_tape    "$EDGE"                          # 戈尔巴乔夫在福罗斯别墅里录下的声明（机内日期 20.8.91）
clipv "$ABC" 726.0  3.8 tv_crowd_wh      "$EDGE"                          # 8月19日，白宫前的人群与坦克
clipv "$D1"  126.25 5.2 tv_yeltsin_climb "scale=640:480,setsar=1,$EDGE"   # 8月19日，叶利钦登上坦克
clipv "$D1"  197.2  7.0 tv_pipe_barricade "scale=640:480,setsar=1,$EDGE"  # 8月19日，市民推水泥管筑街垒
# 8月19日17时的记者会：镜头从会场推到主席台（约 1.3 秒后停稳）；紧接着的近景里亚纳耶夫摘下同声传译的耳机。
# 这两段都在 ABC 压上英文字幕（7:54 起）之前
clipv "$ABC" 466.3  3.6 tv_press_table   "$EDGE"                          # 8月19日，紧急委员会记者会的主席台
clipv "$ABC" 470.95 2.8 tv_press_yanayev "$EDGE"                          # 同场，亚纳耶夫的近景
clipv "$ABC" 2112.5 5.0 tv_defenders     "$EDGE"                          # 白宫的保卫者，带着防毒面具
clipv "$AP"  340.0  9.0 tv_tunnel_night  "crop=480:360:80:0,$EDGE"        # 8月20日深夜，花园环路地下隧道
clipv "$ABC" 1724.0 6.0 tv_tunnel_fire   "$EDGE"                          # 隧道事件中燃烧的无轨电车
clipv "$ABC" 2888.0 12.0 tv_vnukovo      "$EDGE"                          # 8月22日凌晨，伏努科沃机场的戈尔巴乔夫
# “雷霆”和“凌晨三点”两段垫的录像。美联社的画面是 640×360 里居中的 4:3，这里直接裁成 16:9：
# 气球那个镜头裁掉右上角的美联社台标；军官那个镜头贴着上沿裁，帽子才不会被切掉
clipv "$AP2" 37.0   6.2 tv_blimp_dusk    "crop=480:360:80:0,crop=408:230:6:30,setsar=1"    # 8月20—21日，白宫上空挂三色旗的阻塞气球
clipv "$ABC" 1648.0 3.8 tv_wh_night      "crop=616:346:12:40,setsar=1"                     # 8月20—21日夜间的白宫
clipv "$AP"  1443.6 4.3 tv_officer_night "crop=480:360:80:0,crop=464:262:8:3,setsar=1"     # 8月21日凌晨，花园环路上一名军官在和市民交涉
clipv "$AP"  1650.3 4.0 tv_bmp_tricolor  "crop=480:360:80:0,crop=464:262:8:26,setsar=1"    # 8月21日凌晨，隧道里的步兵战车上站着举三色旗的市民

ffmpeg -y -loglevel error -i "$DL/media/swan10.mp3" -c:a libmp3lame -q:a 2 "$P/audio/swan_lake_no10.mp3"

# 《天鹅湖》：莫斯科大剧院 1983 年的影片版（格里戈罗维奇编导，别斯梅尔特诺娃、波加特廖夫主演，俄罗斯国家广播电视档案馆上传，项目作者提供）
# 第一集 52:37 起《四小天鹅》的正面全景，抹掉左下角档案馆台标；配乐取同一段，做成电视喇叭的音色
SL=$(ls "$REF"/*"[jG5xrWcw3cc]".mkv)
clipv "$SL" 3157.0 7.0 swan_lake_1983 "delogo=x=5:y=384:w=78:h=80,setsar=1"
ffmpeg -y -loglevel error -ss 3157.0 -i "$SL" -t 7.0 -vn -ac 1 -ar 48000   -af "highpass=f=320,lowpass=f=4200,equalizer=f=1800:t=q:w=1.2:g=4,acompressor=threshold=-24dB:ratio=3:attack=5:release=80,loudnorm=I=-17:TP=-2:LRA=7"   -c:a libmp3lame -q:a 3 "$P/audio/swan_lake_1983_tv.mp3"

# ---------- 录像原声 ----------
# 只留现场声和俄语原声，统一到 -24 LUFS，影片里再压得很低（见 ArchiveClip 的 sound）。
# 带英语解说的段落（World Monitor 和 ABC 的大部分镜头）不用原声。
mkdir -p $P/audio/clip
snd() { # 源 起点 时长 目标名 [目标响度]
  local t="$P/audio/clip/_tmp.wav"
  ffmpeg -y -loglevel error -ss "$2" -i "$1" -t "$3" -vn -ac 1 -ar 48000 -af "highpass=f=80" "$t"
  local i g
  i=$(ffmpeg -hide_banner -nostats -i "$t" -af ebur128 -f null - 2>&1 | grep -E "^ +I:" | tail -1 | awk '{print $2}')
  g=$(python -c "print(round(${5:--24} - ($i), 2))")
  ffmpeg -y -loglevel error -i "$t" -af "volume=${g}dB,alimiter=limit=0.89:level=false" -c:a libmp3lame -q:a 4 "$P/audio/clip/$4.mp3"
  rm -f -- "$P/audio/clip/_tmp.wav"
}
snd "$ABC" 31.0 12.0 tv_foros_tape          # 戈尔巴乔夫本人的声音（福罗斯录像的同期声）
snd "$AP"  340.0 9.0 tv_tunnel_night -28    # 隧道夜里的现场声（原录音很轻，少提一点，免得把底噪抬上来）
snd "$DL/sm1991/30819b.mp4" 69.0 6.0 sm_crowd_wh
snd "$DL/sm1991/30819b.mp4" 35.8 5.7 sm_trolley_barricade
snd "$DL/sm1991/30819b.mp4" 50.6 5.2 sm_flowers
snd "$DL/sm1991/31798a.mp4" 67.5 3.3 sm_flag_rally
snd "$VR"  94.0 16.0 vremya_reading         # 《时间》节目播音员宣读紧急委员会文件，从电视画面的第一帧起对上口型
ffmpeg -y -loglevel error -i "$DL/media/gkchp_statement.mp3" -t 40 -c:a libmp3lame -q:a 2 "$P/audio/gkchp_statement.mp3"

# ---------- 合成音效 ----------
SR=48000
# 低频底噪：两个缓慢起伏的低音 + 棕噪
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.22*sin(2*PI*55*t)*(0.65+0.35*sin(2*PI*0.06*t))+0.12*sin(2*PI*82.41*t+1.3)*(0.6+0.4*sin(2*PI*0.045*t+2))+0.05*sin(2*PI*110.3*t)':s=$SR:d=150" \
  -f lavfi -i "anoisesrc=color=brown:amplitude=0.12:d=150:r=$SR" \
  -filter_complex "[1]lowpass=f=260[n];[0][n]amix=inputs=2:weights=1 0.8,afade=t=in:d=3,afade=t=out:st=145:d=5,volume=0.9" -c:a libmp3lame -q:a 3 $P/sfx/drone.mp3
# 电视雪花噪声
ffmpeg -y -loglevel error -f lavfi -i "anoisesrc=color=white:amplitude=0.5:d=1.2:r=$SR" -af "highpass=f=900,lowpass=f=9000,afade=t=in:d=0.02,afade=t=out:st=0.9:d=0.3" $P/sfx/static.wav
# 钟表滴答
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='lt(t,0.03)*sin(2*PI*2400*t)*exp(-t*180)+lt(t,0.03)*0.6*sin(2*PI*1500*t)*exp(-t*140)':s=$SR:d=0.12" $P/sfx/tick.wav
# 打字机按键
ffmpeg -y -loglevel error -f lavfi -i "anoisesrc=color=white:amplitude=0.9:d=0.05:r=$SR" -af "highpass=f=1800,afade=t=out:st=0.004:d=0.045,volume=0.8" $P/sfx/key.wav
# 低频冲击（坦克）
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.95*sin(2*PI*(48-22*t)*t)*exp(-t*1.6)':s=$SR:d=2.6" -f lavfi -i "anoisesrc=color=brown:amplitude=0.5:d=2.6:r=$SR" \
  -filter_complex "[1]lowpass=f=180,afade=t=out:st=0.2:d=2.3[n];[0][n]amix=inputs=2:weights=1 0.9" $P/sfx/boom.wav
# 无线电/电报的滴滴声
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.25*sin(2*PI*1000*t)*lt(mod(t,0.24),0.08)':s=$SR:d=1.2" -af "afade=t=out:st=1.0:d=0.2" $P/sfx/beeps.wav

cp ../fonts/fusion-pixel-12px-proportional-sc.woff2 $P/fonts/
ls -la $P/photos $P/video $P/audio $P/sfx | awk '{print $5, $9}'

# 背景音乐：柴可夫斯基《第六交响曲“悲怆”》，Musopen 录音（Commons，公有领域）。
# 第一乐章取前 80 秒、第四乐章取前 30 秒，各自统一到 -24 LUFS（旁白在 -20 LUFS，再由 Intro.tsx 在旁白时压低）
cut_norm() { # 源 时长 目标名
  ffmpeg -y -loglevel error -i "$1" -t "$2" -ac 2 -ar 48000 -c:a pcm_s16le /tmp/m.wav
  I=$(ffmpeg -hide_banner -nostats -i /tmp/m.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
  G=$(python -c "print(round(-24-($I),2))")
  ffmpeg -y -loglevel error -i /tmp/m.wav -af "volume=${G}dB,alimiter=limit=0.89:level=false,afade=t=out:st=$(python -c "print($2-1.5)"):d=1.5" -c:a libmp3lame -q:a 2 "$P/audio/$3.mp3"
}
cut_norm "$DL/music/pathetique_1.ogg" 80 pathetique_1   # Commons：Tchaikovsky, Symphony No. 6 In B Minor, Op. 74, 'Pathetique' - I. Adagio, Allegro Non Troppo.ogg
cut_norm "$DL/music/pathetique_4.ogg" 30 pathetique_4   # Commons：Tchaikovsky, Symphony No. 6 in B minor, Op. 74, 'Pathetique' - IV. Finale Adagio lamentoso.ogg
