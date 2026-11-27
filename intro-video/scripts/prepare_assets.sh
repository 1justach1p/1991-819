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
img "$DL/photos/10_10_gkchp.jpg"                                          doc_decree59
img "$DL/photos/1991_August_Moscow.jpg"                                   tunnel_flowers
img "$DL/photos4/Barricades__8000382234__a2b9ad.jpg"                       barricades_aug20
img "$DL/photos/1991_Oleg_Klimov_Liberty_SU.jpg"                          yeltsin_balcony
img "$DL/photos/1991_Oleg_Klimov_Liberty_SU_02.jpg"                       defenders
img "$DL/photos/1991_coup_attempt1.jpg"                                   redsquare_t80
img "$DL/photos/1991_coup_attempt4.jpg"                                   bridge_t80
img "$DL/photos/August_1991_Kalininski_prospect.jpg"                      kalinin_march
img "$DL/photos/August_1991_Manezhnaya_Square.jpg"                        manezhnaya
img "$DL/photos/August_1991_coup___awaiting_the_counterattack_outs.jpg"   wh_crowd
img "$DL/photos/Boris_Yeltsin_22_August_1991_1.jpg"                       yeltsin_flag
img "$DL/photos/Boris_Yeltsin_waves.jpg"                                  yeltsin_waves
img "$DL/photos/Moscow_River_and_the_Russian_parliament__800038597.jpg"   river_monday
img "$DL/photos/Smolenskaya__8000375415_.jpg"                             trolleybus_burnt
img "$DL/photos/T_72_tank_in_Moscow__August_1991__cropped_.jpg"           t72_flowers
img "$DL/photos/Tanks_by_the_White_House__8000381755_.jpg"                tanks_wh
img "$DL/photos2/Democratic_Russia__Special_edition__20_0_9b5d63.jpg"     doc_appeal
img "$DL/photos2/Withdrawal__8000379368__ebf084.jpg"                      withdrawal
img "$DL/photos3/White_House_Moscow___August_1991_defence_7f60f9.jpg"     wh_defences

clip() { # 源 起点 时长 目标名：去声、H.264、30fps
  ffmpeg -y -loglevel error -ss "$2" -i "$1" -t "$3" -an -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p "$P/video/$4.mp4"
}
clip "$DL/media/mt2154.mov" 70  16 gorbachev_podium   # 1991-07-31 克里姆林宫圣乔治大厅，戈尔巴乔夫讲话
clip "$DL/media/mt2154.mov" 10  12 kremlin_hall       # 同上，大厅全景
clip "$DL/media/mt2143.mov" 190 30 airport_night      # 1991-07-29 夜，莫斯科机场仪仗
clip "$DL/media/mt2143.mov" 244 12 drummers           # 同上，红星军鼓
clip "$DL/media/mt2159.mov" 96  14 rada_hall          # 1991-08-01 基辅，乌克兰最高苏维埃会场
clip "$DL/media/mt2159.mov" 842 16 rada_wide          # 同上，全景
ffmpeg -y -loglevel error -ss 236 -i "$DL/media/mt2154.mov" -frames:v 1 -q:v 2 "$P/photos/gorbachev_still.jpg"

ffmpeg -y -loglevel error -i "$DL/media/swan10.mp3" -c:a libmp3lame -q:a 2 "$P/audio/swan_lake_no10.mp3"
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
# 印章 / 落锤
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.9*sin(2*PI*(70-40*t)*t)*exp(-t*9)':s=$SR:d=0.6" -f lavfi -i "anoisesrc=color=pink:amplitude=0.6:d=0.15:r=$SR" \
  -filter_complex "[1]lowpass=f=1200,afade=t=out:st=0.01:d=0.14[n];[0][n]amix=inputs=2:weights=1 0.7" $P/sfx/stamp.wav
# 低频冲击（坦克）
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.95*sin(2*PI*(48-22*t)*t)*exp(-t*1.6)':s=$SR:d=2.6" -f lavfi -i "anoisesrc=color=brown:amplitude=0.5:d=2.6:r=$SR" \
  -filter_complex "[1]lowpass=f=180,afade=t=out:st=0.2:d=2.3[n];[0][n]amix=inputs=2:weights=1 0.9" $P/sfx/boom.wav
# 无线电/电报的滴滴声
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.25*sin(2*PI*1000*t)*lt(mod(t,0.24),0.08)':s=$SR:d=1.2" -af "afade=t=out:st=1.0:d=0.2" $P/sfx/beeps.wav

cp ../fonts/fusion-pixel-12px-proportional-sc.woff2 $P/fonts/
ls -la $P/photos $P/video $P/audio $P/sfx | awk '{print $5, $9}'
