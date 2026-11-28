import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { ArchiveClip, Caption, KenBurns } from '../components/Media';
import { FocusImage, focusP, PersonCard } from '../components/Paper';
import { archiveFilter, C, FANG, MONO, rnd, SANS, SERIF } from '../lib/style';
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

/** 记者会：8 月 19 日 17 时外交部新闻中心的照片（项目作者提供），镜头推向亚纳耶夫；闪光灯 + 颤抖的人物卡 */
// 主席台座次（左起）见 tools/factcheck_19aug.md：季贾科夫、斯塔罗杜布采夫、普戈、亚纳耶夫、巴克拉诺夫（塔斯社照片图注）
const SEATS: [string, number][] = [
  ['季贾科夫', 140],
  ['斯塔罗杜布采夫', 410],
  ['普戈', 720],
  ['亚纳耶夫', 1015],
  ['巴克拉诺夫', 1360],
];
const PW = 1536, PH = 998; // 原图尺寸
const Press: React.FC<{ at: number; name: number; dur: number }> = ({ at, name, dur }) => {
  const f = useCurrentFrame();
  // 闪光灯：整幅画面提亮，所以要弱、要稀——任意一秒内不超过两次，亮度变化控制在一成多（光敏安全）
  const flash = [6, 23, 58, 80, 101, 140].some((t) => f - at === t || f - at === t + 1) ? 0.1 + rnd(f) * 0.06 : 0;
  // 照片按宽铺满：1920 宽时高 1248，上下各裁掉 84
  const sx = 1920 / PW;
  const offY = (PH * sx - 1080) / 2;
  const X = (px: number) => px * sx;
  const Y = (py: number) => py * sx - offY;
  const zoom = interpolate(f, [0, dur], [1.0, 1.22], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin) });
  const tags = interpolate(f, [at + 10, at + 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const mark = interpolate(f, [name, name + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, scale: String(zoom), transformOrigin: `${(X(1015) / 1920) * 100}% ${(Y(330) / 1080) * 100}%` }}>
        <Img src={staticFile('photos/press_conference_19aug.jpg')} style={{ position: 'absolute', left: 0, top: -offY, width: 1920, height: PH * sx, filter: 'saturate(0.8) sepia(0.1) brightness(0.84) contrast(1.22)' }} />
        {SEATS.map(([n, px]) => (
          <div
            key={n}
            style={{
              position: 'absolute',
              left: X(px) - 120,
              top: Y(520) + 8,
              width: 240,
              textAlign: 'center',
              opacity: tags * (n === '亚纳耶夫' ? 1 : 0.85),
              fontFamily: SANS,
              fontSize: 24,
              color: n === '亚纳耶夫' ? C.amber : C.white,
              textShadow: '0 2px 6px #000, 0 0 2px #000',
            }}
          >
            {n}
          </div>
        ))}
        {/* 念到“亚纳耶夫”时框出他 */}
        <div style={{ position: 'absolute', left: X(935), top: Y(240), width: X(1100) - X(935), height: Y(440) - Y(240), border: `5px solid ${C.redHot}`, opacity: mark, scale: String(1.25 - 0.25 * mark), boxShadow: '0 0 30px rgba(229,53,43,0.5)' }} />
      </div>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 75%, rgba(0,0,0,0.8) 100%)' }} />
      <PersonCard photo="photos/yanayev_19aug_closeup.jpg" photoPos="50% 35%" name="亚纳耶夫" ru="Г. И. ЯНАЕВ" role="代行总统职权的副总统" inAt={at + 6} x={110} y={660} w={340} tremble={name} />
      <div style={{ position: 'absolute', left: 1320, top: 680, width: 560 }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, color: C.redHot, letterSpacing: 4 }}>ПРЕСС-КОНФЕРЕНЦИЯ ГКЧП</div>
        <div style={{ fontFamily: SERIF, fontSize: 56, color: C.white, letterSpacing: 6, marginTop: 8, textShadow: '0 3px 10px #000' }}>紧急委员会记者会</div>
        <div style={{ fontFamily: MONO, fontSize: 30, color: C.amber, marginTop: 8, letterSpacing: 3 }}>1991.08.19  17:00</div>
        <div style={{ fontFamily: FANG, fontSize: 26, color: C.white, marginTop: 6, textShadow: '0 2px 6px #000' }}>苏联外交部新闻中心</div>
      </div>
      {/* 念到“亚纳耶夫”时切到同一场记者会的近景：左普戈，右亚纳耶夫（项目作者提供） */}
      {f >= name ? <PressCloseup from={name} dur={dur} /> : null}
      <AbsoluteFill style={{ background: '#fff', opacity: flash, mixBlendMode: 'screen' }} />
    </AbsoluteFill>
  );
};

const PressCloseup: React.FC<{ from: number; dur: number }> = ({ from, dur }) => {
  const f = useCurrentFrame();
  const CW = 640, CH = 422; // 原图尺寸
  const sc = 1920 / CW;
  // 先让脸在画面中上部，随后镜头向下摇，露出桌上的手（旁白：“镜头拍下了亚纳耶夫颤抖的双手”）
  const tilt = interpolate(f, [from + 10, dur - 6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin) });
  const top0 = (1080 - CH * sc) / 2 + 40, top1 = 1080 - CH * sc; // 摇到底时画面下沿对齐照片下沿
  const top = top0 + (top1 - top0) * tilt;
  const zoom = interpolate(f, [from, dur], [1.0, 1.08], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin) });
  const tag = interpolate(f, [from + 6, from + 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const tagStyle: React.CSSProperties = { position: 'absolute', fontFamily: SANS, fontSize: 30, letterSpacing: 2, textShadow: '0 2px 8px #000, 0 0 2px #000', opacity: tag };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, scale: String(zoom), transformOrigin: `${((480 - 150 * tilt) / CW) * 100}% ${35 + 45 * tilt}%` }}>
        <Img src={staticFile('photos/press_closeup_19aug.jpg')} style={{ position: 'absolute', left: 0, top, width: 1920, height: CH * sc, filter: 'grayscale(1) contrast(1.12) brightness(0.9)' }} />
        <div style={{ ...tagStyle, left: 90 * sc - 60, top: top + 300 * sc, color: C.white }}>普戈</div>
        <div style={{ ...tagStyle, left: 470 * sc - 80, top: top + 290 * sc, color: C.amber }}>亚纳耶夫</div>
      </div>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${60 - 12 * tilt}% ${40 + 22 * tilt}%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)` }} />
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
        <Press at={0} name={yan - l10 + 2} dur={sceneDur('whitehouse') - l10 + 2} />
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
