import React from 'react';
import { Audio, Video } from '@remotion/media';
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, KenBurns } from '../components/Media';
import { FocusImage, focusP, PersonCard } from '../components/Paper';
import { archiveFilter, C, FANG, MONO, SANS, SERIF } from '../lib/style';
import { hlAt, lineAt, sceneDur, wordAt } from '../lib/timeline';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 《告俄罗斯公民书》传单（公有领域扫描件）放大，红笔标出标题 */
const Appeal: React.FC<{ at: number; mark: number }> = ({ at, mark }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at, at + 18], [0, 1], clamp);
  const zoom = interpolate(f, [at, at + 200], [1, 1.04], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        left: 980,
        top: 240,
        width: 820,
        height: 660,
        opacity: p,
        translate: `${(1 - p) * 300}px 0px`,
        rotate: '1.5deg',
        scale: String(zoom),
        overflow: 'hidden',
        boxShadow: '0 30px 70px rgba(0,0,0,0.75)',
        background: '#d6c9a8',
      }}
    >
      {/* 对焦到原文这一行：«…мы имеем дело с правым, реакционным, антиконституционным переворотом.» */}
      <FocusImage
        src="photos/doc_appeal.jpg"
        p={focusP(f, mark - 6)}
        cx={40}
        cy={34}
        rx={48}
        ry={6.5}
        imgStyle={{ width: '110%', marginLeft: '-3%', filter: 'sepia(0.35) contrast(1.15) brightness(0.95)' }}
      />
      {/* 批注：反宪法的政变 */}
      <div
        style={{
          position: 'absolute',
          left: 40,
          right: 40,
          bottom: 40,
          opacity: interpolate(f, [mark, mark + 8], [0, 1], clamp),
          translate: `0px ${interpolate(f, [mark, mark + 8], [20, 0], clamp)}px`,
          background: 'rgba(20,12,10,0.88)',
          borderLeft: `8px solid ${C.redHot}`,
          padding: '18px 26px',
          color: C.white,
        }}
      >
        <div style={{ fontFamily: MONO, fontSize: 19, lineHeight: 1.35, color: 'rgba(236,235,230,0.7)' }}>«…мы имеем дело с правым, реакционным, антиконституционным переворотом.»</div>
        <div style={{ fontFamily: SERIF, fontSize: 28, lineHeight: 1.4, marginTop: 8 }}>“……我们面对的是一场右翼的、反动的、反宪法的政变。”</div>
        <div style={{ fontFamily: SERIF, fontSize: 18, marginTop: 8, color: 'rgba(236,235,230,0.55)' }}>《民主俄罗斯》报 8月20日号外刊载的文本</div>
      </div>
    </div>
  );
};

/** 8 月 19 日中午，叶利钦在白宫前的坦克上宣读《告俄罗斯公民书》（项目作者提供的照片）。
 *  镜头推向叶利钦；文件滑入时压暗，衬托文字 */
const YeltsinTank: React.FC<{ dur: number; dim: number }> = ({ dur, dim }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <KenBurns src="photos/yeltsin_tank_19aug.jpg" dur={dur} kb={{ scale: [1.03, 1.16] }} origin="40% 30%" filter={archiveFilter(0.35, 0.9, 1.12, 0.2)} />
      <AbsoluteFill style={{ background: '#000', opacity: interpolate(f, [dim, dim + 18], [0, 0.42], clamp) }} />
    </AbsoluteFill>
  );
};

/** 记者会：8 月 19 日 17 时，苏联外交部新闻中心。用 ABC News 当天播出的录像（项目作者提供，出处见 intro/CREDITS.md）：
 *  镜头从会场推到主席台；旁白念到“亚纳耶夫”时切到近景——他正摘下同声传译的耳机，两只手都在画面里 */
// 主席台座次（左起）见 tools/factcheck_19aug.md：季贾科夫、斯塔罗杜布采夫、普戈、亚纳耶夫、巴克拉诺夫（塔斯社照片图注）。
// 录像里最右边还坐着第六个人，不是委员会成员，不标名字。
// 数字是推镜头停稳以后各人在 1920 宽画面里的横坐标
const SEATS: [string, number][] = [
  ['季贾科夫', 252],
  ['斯塔罗杜布采夫', 524],
  ['普戈', 858],
  ['亚纳耶夫', 1134],
  ['巴克拉诺夫', 1478],
];
// 4:3 的录像（裁边后 614×460）按宽铺满：1920×1438，比画面高出 358
const VW = 1920, VH = Math.round((1920 * 460) / 614);
const SETTLE = 42; // 录像里的推镜头在这一帧停稳，名字这时才出现
const TABLE_Y = 528; // 停稳以后桌沿在画面里的高度（录像贴着画面下沿放，人在上半部，桌子的正面留给文字）
const clipFilter = `${archiveFilter(0.75, 0.95, 1.1, 0.1)} blur(0.6px)`;
const Press: React.FC<{ name: number; dur: number }> = ({ name, dur }) => {
  const f = useCurrentFrame();
  // 录像自己在推镜头；停稳以后接一段很慢的推近，朝着亚纳耶夫
  const zoom = interpolate(f, [SETTLE, name + 4], [1.0, 1.05], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const tags = interpolate(f, [SETTLE, SETTLE + 10], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, scale: String(zoom), transformOrigin: `${(1134 / 1920) * 100}% ${(380 / 1080) * 100}%` }}>
        <Video src={staticFile('video/tv_press_table.mp4')} muted style={{ position: 'absolute', left: 0, top: 1080 - VH, width: VW, height: VH, filter: clipFilter }} />
        {SEATS.map(([n, x]) => (
          <div
            key={n}
            style={{
              position: 'absolute',
              left: x - 130,
              top: TABLE_Y + 14,
              width: 260,
              textAlign: 'center',
              opacity: tags * (n === '亚纳耶夫' ? 1 : 0.85),
              fontFamily: SANS,
              fontSize: 26,
              color: n === '亚纳耶夫' ? C.amber : C.white,
              textShadow: '0 2px 6px #000, 0 0 2px #000',
            }}
          >
            {n}
          </div>
        ))}
      </div>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 75%, rgba(0,0,0,0.8) 100%)' }} />
      <PersonCard photo="photos/yanayev_19aug_closeup.jpg" photoPos="50% 35%" name="亚纳耶夫" ru="Г. И. ЯНАЕВ" role="代行总统职权的副总统" inAt={6} x={110} y={660} w={340} />
      <div style={{ position: 'absolute', left: 1320, top: 680, width: 560 }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, color: C.redHot, letterSpacing: 4 }}>ПРЕСС-КОНФЕРЕНЦИЯ ГКЧП</div>
        <div style={{ fontFamily: SERIF, fontSize: 56, color: C.white, letterSpacing: 6, marginTop: 8, textShadow: '0 3px 10px #000' }}>紧急委员会记者会</div>
        <div style={{ fontFamily: MONO, fontSize: 30, color: C.amber, marginTop: 8, letterSpacing: 3 }}>1991.08.19  17:00</div>
        <div style={{ fontFamily: FANG, fontSize: 26, color: C.white, marginTop: 6, textShadow: '0 2px 6px #000' }}>苏联外交部新闻中心</div>
      </div>
      {/* 念到“亚纳耶夫”时切到近景 */}
      <Sequence from={name} durationInFrames={Math.max(1, dur - name)}>
        <PressCloseup dur={dur - name} />
      </Sequence>
    </AbsoluteFill>
  );
};

/** 近景（同一盘录像紧接着的镜头）：亚纳耶夫摘下同声传译的耳机，再开口说话。
 *  画面跟着他的手往下走（旁白：“镜头拍下了亚纳耶夫颤抖的双手”） */
const PressCloseup: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // 开头画面居中：脸在中上部，双手举在耳边。手放下去以后画面跟着往下摇一点，露出桌面上的手；
  // 不摇到底，也不再放大——录像只有 480 线，再裁就看不到眼睛了
  const tilt = interpolate(f, [28, Math.min(62, dur - 6)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const top0 = -(VH - 1080) / 2, top1 = -290;
  const top = top0 + (top1 - top0) * tilt;
  const tag = interpolate(f, [6, 16], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Video src={staticFile('video/tv_press_yanayev.mp4')} muted style={{ position: 'absolute', left: 0, top, width: VW, height: VH, filter: clipFilter }} />
      <div style={{ position: 'absolute', left: 1490, top: 250, fontFamily: SANS, fontSize: 30, letterSpacing: 2, color: C.amber, textShadow: '0 2px 8px #000, 0 0 2px #000', opacity: tag }}>亚纳耶夫</div>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.5) 100%)' }} />
    </AbsoluteFill>
  );
};

export const S5WhiteHouse: React.FC = () => {
  const l9 = lineAt('l09');
  const l10 = lineAt('l10');
  const read = wordAt('l09', '宣读') - 4; // 说到“宣读”时从爬上坦克的录像切到照片
  const appeal = hlAt('l09', '《告俄罗斯公民书》');
  const mark = hlAt('l09', '反宪法的政变');
  const yan = hlAt('l10', '亚纳耶夫');
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={l9 - 2}>
        <ArchiveClip src="video/tv_crowd_wh.mp4" dur={l9} kb={{ scale: [1.04, 1.1] }} filter={archiveFilter(0.75, 0.95, 1.1, 0.1)} />
        <Caption text="8月19日，白宫前" delay={6} />
      </Sequence>
      <Sequence from={l9 - 2} durationInFrames={l10 - l9 + 2}>
        <YeltsinTank dur={l10 - l9} dim={appeal - l9 + 2} />
        <Sequence durationInFrames={read - l9 + 2}>
          <ArchiveClip src="video/tv_yeltsin_climb.mp4" dur={read - l9 + 2} kb={{ scale: [1.06, 1.12] }} filter={archiveFilter(0.75, 0.95, 1.1, 0.1)} />
        </Sequence>
        <Caption text="1991年8月19日，白宫前，叶利钦站上坦克" delay={4} top />
        <Sequence from={read - l9 + 2} layout="none">
          <PersonCard photo="photos/yeltsin_waves.jpg" name="叶利钦" ru="Б. Н. ЕЛЬЦИН" role="俄罗斯总统，6月刚刚当选" inAt={0} x={110} y={290} w={450} photoPos="35% 30%" />
        </Sequence>
        <Sequence  layout="none">
          <Appeal at={appeal - l9 + 2} mark={mark - l9 + 2} />
        </Sequence>
      </Sequence>
      <Sequence from={l10 - 2}>
        <Press name={yan - l10 + 2} dur={sceneDur('whitehouse') - l10 + 2} />
      </Sequence>
      <Sequence from={appeal + 14} durationInFrames={20}>
        <Audio src={staticFile('sfx/key.wav')} volume={0.4} />
      </Sequence>
      <Sequence from={l10 - 2} durationInFrames={20}>
        <Audio src={staticFile('sfx/static.wav')} volume={0.2} />
      </Sequence>
    </AbsoluteFill>
  );
};
