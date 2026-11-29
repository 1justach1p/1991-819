/* 1991 · 八一九 — synthesized audio (Web Audio API, no external files).
 * Exposes window.Snd. AudioContext is created lazily in unlock(). */
(function () {
  'use strict';

  var LS_MUSIC = '819_music', LS_SFX = '819_sfx', LS_OLD = '819_sound';
  var AHEAD = 0.2;      // seconds scheduled ahead
  var PUMP_MS = 50;     // scheduler interval
  var XFADE = 1.0;      // crossfade seconds
  var MUSIC_GAIN = 0.32;
  var SFX_GAIN = 0.42;

  var ctx = null, master = null, lp = null, musicBus = null, sfxBus = null;
  var noiseBuf = null, pulseWave = null;
  var want = null;      // requested track name
  var cur = null;       // current track state
  var fading = [];      // tracks being crossfaded out
  var timer = null;

  // 背景音乐和交互音效分开开关，默认都开；只有玩家手动关过才保持关闭。
  // 旧版只有一个“声音”开关（819_sound），关过的玩家两项都沿用关闭。
  // AudioContext 仍然要等第一次点击/按键才创建（浏览器的自动播放规则）。
  // window.SND_NO_STORE：开发用的试听页（tools/audio_test.html）不读也不写玩家的设置，免得在那里点一下就改掉游戏里的开关
  var NO_STORE = !!window.SND_NO_STORE;
  var Snd = { musicOn: true, sfxOn: true };
  if (!NO_STORE) try {
    var old = localStorage.getItem(LS_OLD) === '0';
    var m = localStorage.getItem(LS_MUSIC), x = localStorage.getItem(LS_SFX);
    Snd.musicOn = m === null ? !old : m !== '0';
    Snd.sfxOn = x === null ? !old : x !== '0';
  } catch (e) {}

  // ---------- helpers ----------
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function N(s) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
    var v = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 12 * (parseInt(m[3], 10) + 1) + v;
  }
  function alive() { return !!(ctx && ctx.state !== 'closed'); }
  function ready() { return Snd.musicOn && alive(); }
  function sfxReady() { return Snd.sfxOn && alive(); }

  function ensureCtx() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { ctx = null; return false; }
    master = ctx.createGain(); master.gain.value = 0.74; // 后面的限幅器自带约 +1.7 dB 的补偿增益，这里相应调低，整体音量不变
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.5;
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_GAIN;
    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_GAIN;
    musicBus.connect(master); sfxBus.connect(master);
    // 限幅：警报、结束回合的音效叠在紧张的音乐上时峰值会超过 1（实测 1.23），加一个快速压缩器把它挡在 0 dB 以下
    var lim = null;
    try { lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; } catch (e) { lim = null; master.gain.value = 0.9; }
    master.connect(lp);
    if (lim) { lp.connect(lim); lim.connect(ctx.destination); } else lp.connect(ctx.destination);
    // noise buffer (2 s)
    var len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // 25% duty pulse wave
    var n = 48, real = new Float32Array(n + 1), imag = new Float32Array(n + 1), duty = 0.25;
    for (var k = 1; k <= n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    try { pulseWave = ctx.createPeriodicWave(real, imag); } catch (e) { pulseWave = null; }
    return true;
  }

  // ---------- iOS：静音模式下也能听到 ----------
  // iOS Safari 默认把 Web Audio 放在“环境音”通道，机身的静音开关一拨就听不到。
  // iOS 17 起可以用 Audio Session API 把页面切到“播放”通道，像视频、音乐 App 一样不受静音开关影响；
  // 更早的 iOS 没有这个接口，就在点击时循环播放一段无声的 <audio>，让整页进入播放通道。
  // “播放”通道会暂停其他 App 正在放的音乐，所以只在背景音乐开着时这样做；
  // 背景音乐关掉后恢复浏览器默认：音效跟随静音开关，也能和其他 App 的音乐一起放。
  var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var tag = null;
  // 播放序章影片时为 true：不碰无声 <audio>。旧 iPhone 上同一时间只让一个媒体元素播放，
  // 播放中点一下屏幕如果又启动了无声音频，可能把影片顶掉暂停。
  var hold = false;
  function silentWav() {
    var n = 4000, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    str(36, 'data'); v.setUint32(40, n, true);
    for (var i = 0; i < n; i++) v.setUint8(44 + i, 128);   // 8 位无符号 PCM，128 是静音
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }   // 吞掉 suspend/resume/play 的 Promise 拒绝
  function setSession() {
    var as = navigator.audioSession;
    if (as) {
      var type = Snd.musicOn ? 'playback' : 'auto';
      try {
        if (as.type === type) return;
        as.type = type;
        // 已经在播放的 AudioContext 要重新激活一次才会换到新通道
        if (ctx && ctx.state === 'running') { var b = ctx.suspend(); if (b && b.then) quiet(b.then(function () { return ctx.resume(); })); }
      } catch (e) {}
      return;
    }
    if (!IOS) return;
    if (Snd.musicOn && !document.hidden && !hold) {
      if (!tag) {
        tag = document.createElement('audio');
        tag.src = silentWav(); tag.loop = true; tag.preload = 'auto';
        tag.setAttribute('playsinline', ''); tag.setAttribute('x-webkit-airplay', 'deny');
        tag.disableRemotePlayback = true;
      }
      if (tag.paused) { try { quiet(tag.play()); } catch (e) {} }
    } else if (tag && !tag.paused) tag.pause();
  }
  if (navigator.audioSession) setSession();   // 在创建 AudioContext 之前就选好通道

  // 切到别的 App、锁屏或换标签页时暂停声音，回来再继续
  document.addEventListener('visibilitychange', function () {
    try {
      if (document.hidden) {
        if (tag && !tag.paused) tag.pause();
        if (ctx && ctx.state === 'running') quiet(ctx.suspend());
      } else {
        setSession();
        if (ctx && ctx.state !== 'closed' && (Snd.musicOn || Snd.sfxOn)) quiet(ctx.resume());
      }
    } catch (e) {}
  });

  // ---------- voices ----------
  function tone(dest, type, f, t, dur, vol, o) {
    o = o || {};
    if (t < ctx.currentTime) t = ctx.currentTime;
    var osc = ctx.createOscillator();
    if (type === 'pulse' && pulseWave) osc.setPeriodicWave(pulseWave);
    else osc.type = (type === 'pulse') ? 'square' : type;
    osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    var g = ctx.createGain();
    var a = Math.min(o.a || 0.01, dur * 0.4);
    var r = Math.min(o.r || 0.05, dur - a);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + a);
    g.gain.setValueAtTime(Math.max(vol, 0.0002), t + dur - r);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    var out = g, stops = [osc];
    if (o.vib) {
      var l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5.3; lg.gain.value = o.vib;
      l.connect(lg); lg.connect(osc.detune); l.start(t); stops.push(l);
    }
    if (o.trem) {
      var tg = ctx.createGain(); tg.gain.value = 1 - o.trem;
      var l2 = ctx.createOscillator(), lg2 = ctx.createGain();
      l2.frequency.value = o.tremRate || 4; lg2.gain.value = o.trem;
      l2.connect(lg2); lg2.connect(tg.gain); l2.start(t); stops.push(l2);
      g.connect(tg); out = tg;
    }
    out.connect(dest);
    osc.start(t);
    for (var i = 0; i < stops.length; i++) stops[i].stop(t + dur + 0.05);
  }

  function noise(dest, t, dur, vol, freq, ftype, o) {
    o = o || {};
    if (t < ctx.currentTime) t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    var f = ctx.createBiquadFilter();
    f.type = ftype || 'bandpass'; f.frequency.value = freq || 3000; f.Q.value = o.q || 0.7;
    var g = ctx.createGain();
    var a = Math.min(o.a || 0.005, dur * 0.4);
    var r = Math.min(o.r || 0.05, dur - a);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + a);
    g.gain.setValueAtTime(Math.max(vol, 0.0002), t + dur - r);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  // ---------- SFX ----------
  function S() { return sfxReady() ? ctx.currentTime : -1; }

  Snd.click = function () {
    var t = S(); if (t < 0) return;
    tone(sfxBus, 'square', 660, t, 0.07, 0.5, { a: 0.003, r: 0.04 });
    tone(sfxBus, 'triangle', 990, t + 0.03, 0.06, 0.3, { a: 0.003, r: 0.04 });
  };
  Snd.hover = function () {
    var t = S(); if (t < 0) return;
    tone(sfxBus, 'triangle', 1200, t, 0.035, 0.12, { a: 0.003, r: 0.02 });
  };
  Snd.select = function () {
    var t = S(); if (t < 0) return;
    tone(sfxBus, 'triangle', 523, t, 0.07, 0.5, { a: 0.004, r: 0.04 });
    tone(sfxBus, 'square', 784, t + 0.06, 0.1, 0.3, { a: 0.004, r: 0.06 });
  };
  Snd.tick = function () {
    var t = S(); if (t < 0) return;
    tone(sfxBus, 'square', 1500 + Math.random() * 900, t, 0.014, 0.18, { a: 0.001, r: 0.008 });
  };
  Snd.page = function () {
    var t = S(); if (t < 0) return;
    tone(sfxBus, 'triangle', 440, t, 0.12, 0.5, { a: 0.01, r: 0.08 });
    tone(sfxBus, 'triangle', 587, t + 0.09, 0.18, 0.5, { a: 0.01, r: 0.12 });
  };
  Snd.good = function () {
    var t = S(); if (t < 0) return;
    var n = [N('D5'), N('F#5'), N('A5')];
    for (var i = 0; i < 3; i++) tone(sfxBus, 'square', mtof(n[i]), t + i * 0.09, i === 2 ? 0.16 : 0.1, 0.4, { a: 0.005, r: 0.07 });
    tone(sfxBus, 'triangle', mtof(N('D4')), t, 0.3, 0.5, { a: 0.01, r: 0.15 });
  };
  Snd.bad = function () {
    var t = S(); if (t < 0) return;
    var n = [N('E4'), N('C4'), N('A3')];
    for (var i = 0; i < 3; i++) tone(sfxBus, 'square', mtof(n[i]), t + i * 0.1, i === 2 ? 0.2 : 0.11, 0.4, { a: 0.005, r: 0.08 });
    tone(sfxBus, 'triangle', mtof(N('A2')), t + 0.1, 0.25, 0.5, { a: 0.01, r: 0.15 });
  };
  Snd.endTurn = function () {
    var t = S(); if (t < 0) return;
    tone(sfxBus, 'sine', 120, t, 0.4, 1.0, { a: 0.004, r: 0.3, slide: 42 });
    noise(sfxBus, t, 0.08, 0.25, 600, 'lowpass');
    var n = [N('G4'), N('E4'), N('C4'), N('G3')];
    for (var i = 0; i < 4; i++) tone(sfxBus, 'triangle', mtof(n[i]), t + 0.28 + i * 0.14, 0.3, 0.45, { a: 0.01, r: 0.2 });
  };
  Snd.alarm = function () {
    var t = S(); if (t < 0) return;
    for (var i = 0; i < 3; i++) {
      var s = t + i * 0.5;
      tone(sfxBus, 'square', 110, s, 0.38, 0.4, { a: 0.01, r: 0.2 });
      tone(sfxBus, 'square', 116.5, s, 0.38, 0.3, { a: 0.01, r: 0.2 });
      tone(sfxBus, 'sine', 90, s, 0.2, 0.8, { a: 0.004, r: 0.15, slide: 45 });
    }
  };

  // ---------- music: track definitions ----------
  function Builder() {
    var ev = [];
    var o = {
      ev: ev,
      add: function (b, d, i, n, v, x) {
        var e = { b: b, d: d, i: i, n: n, v: v };
        if (x) for (var k in x) e[k] = x[k];
        ev.push(e);
      },
      seq: function (b0, i, list, v, x) {
        var b = b0;
        for (var j = 0; j < list.length; j++) {
          if (list[j][0] !== null) o.add(b, list[j][1], i, list[j][0], v, x);
          b += list[j][1];
        }
        return b;
      },
      done: function () { ev.sort(function (a, b) { return a.b - b.b; }); return ev; }
    };
    return o;
  }

  // 标题曲：柴可夫斯基《天鹅湖》组曲 Op.20a 第1首 Scène（即芭蕾第二幕第10号），第1–26小节，Moderato，4/4，b小调。
  // 音符逐个取自 IMSLP #917974：E. Gajewski 2024 年制作的 MusicXML（CC0；IMSLP 上没有注明底本，
  // 与尤尔根松 1900 年首版总谱 #247444 同列在 “Version A” 下），并与首版总谱的扫描页核对过。数据由 tools/gen_swan.py 生成，格式为 [拍位, 时值, MIDI 音高] 三个一组，拍位从第1小节开始计。
  // 声部：双簧管独奏旋律（第2–19小节）→ 圆号齐奏主题（第19–26小节），弦乐震音、竖琴、大提琴与低音提琴、长号与大号、定音鼓。
  var SWAN = {
    ob: [4,2,78,6,.5,71,6.5,.5,73,7,.5,74,7.5,.5,76,8,1.5,78,9.5,.5,74,10,1.5,78,11.5,.5,74,12,1.5,78,13.5,.5,71,14,.5,74,14.5,.5,71,15,.5,67,15.5,.5,74,16,2.5,71,18.5,.5,76,19,.5,74,19.5,.5,73,20,2,78,22,.5,71,22.5,.5,73,23,.5,74,23.5,.5,76,24,1.5,78,25.5,.5,74,26,1.5,78,27.5,.5,74,28,1.5,78,29.5,.5,71,30,.5,74,30.5,.5,71,31,.5,67,31.5,.5,74,32,3,71,35,1,71,36,1,73,37,1,74,38,1,76,39,.5,78,39.5,.5,79,40,1.5,81,41.5,.5,79,42,1,78,43,.5,79,43.5,.5,81,44,1.5,83,45.5,.5,81,46,1,79,47,.5,81,47.5,.5,83,48,1.5,85,49.5,.5,83,50,.5,78,50.5,.5,74,51,.5,73,51.5,.5,71,52,1,73,53,1,74,54,1,76,55,.5,78,55.5,.5,79,56,1.5,81,57.5,.5,79,58,1,78,59,.5,79,59.5,.5,81,60,1.5,83,61.5,.5,81,62,1,79,63,.5,81,63.5,.5,83,64,1.5,84,65.5,.5,79,66,1,76,67,.5,79,67.5,.5,84,68,1.5,85,69.5,.5,80,70,1.5,85,71.5,.5,78,72,1,83],
    hn: [72,2,66,74,.5,59,74.5,.5,61,75,.5,62,75.5,.5,64,76,1.5,66,77.5,.5,62,78,1.5,66,79.5,.5,62,80,1.5,66,81.5,.5,59,82,.5,62,82.5,.5,59,83,.5,55,83.5,.5,62,84,2.5,59,86.5,.5,64,87,.5,62,87.5,.5,61,88,2,66,90,.5,59,90.5,.5,61,91,.5,62,91.5,.5,64,92,1.5,66,93.5,.5,62,94,1.5,66,95.5,.5,62,96,1.5,66,97.5,.5,59,98,.5,62,98.5,.5,59,99,.5,55,99.5,.5,62,100,4,59],
    fl: [72,2,74,74,2,76,76,4,78,80,2,78,82,1,79,83,1,82,84,4,83,88,4,83,92,6,83,98,1,79,99,1,82,100,.333,83,100.333,.333,83,100.667,.333,83,101,.333,83,101.333,.333,83,101.667,.333,83,102,.333,83,102.333,.333,83,102.667,.333,83,103,.333,83,103.333,.333,83,103.667,.333,83],
    st: [0,4,59,0,4,62,0,4,66,4,2,62,4,2,66,4,4,59,6,2,64,6,2,67,8,4,59,8,4,62,8,4,66,12,2,59,12,2,62,12,2,66,14,1,56,14,1,59,14,1,65,15,.5,55,15,.5,59,15,1,64,15.5,.5,54,15.5,.5,58,16,1,54,16,1,59,16,1,62,17,1,67,17,1,71,17,3,59,18,1,66,18,1,69,19,1,64,19,1,67,20,1,59,20,2,59,20,2,62,20,2,66,21,1,57,22,1,56,22,1,59,22,1,62,22,1,65,23,1,55,23,1,59,23,1,64,24,1,59,24,1,62,24,4,54,25,1,56,25,1,59,26,1,58,26,1,61,27,1,59,27,1,62,28,1,58,28,1,64,28,2,54,29,1,59,29,1,62,30,1,53,30,1,59,30,1,62,31,.5,59,31,1,52,31,1,64,31.5,.5,58,32,1,54,32,1,59,32,1,62,33,1,59,33,1,62,33,1,66,34,1,66,34,1,71,34,2,62,35,1,62,35,1,66,36,4,61,36,4,64,36,4,69,40,4,61,40,4,66,40,4,69,44,4,64,44,4,67,44,4,71,48,2,65,48,2,68,48,2,73,50,1,61,50,1,66,50,1,70,51,1,59,51,1,62,51,1,66,52,4,61,52,4,64,52,4,69,56,4,61,56,4,66,56,4,69,60,2,64,60,4,67,60,4,71,62,2,65,64,4,60,64,4,64,64,4,67,64,4,72,68,2,60,68,2,61,68,2,65,68,2,68,68,2,73,70,2,58,70,2,61,70,2,64,70,2,70,70,2,73,72,2,54,72,2,59,72,2,62,72,2,62,72,2,71,72,2,74,74,2,55,74,2,59,74,2,64,74,2,67,74,2,71,74,2,76,76,4,54,76,4,59,76,4,62,76,4,66,76,4,71,76,4,78,80,2,54,80,2,59,80,2,62,80,2,66,80,2,71,80,2,78,82,1,59,82,1,62,82,1,67,82,1,71,82,1,74,82,1,79,83,1,58,83,1,64,83,1,70,83,1,76,83,1,82,84,2,59,84,2,66,84,2,71,84,2,74,84,2,78,84,2,83,86,2,59,86,2,67,86,2,71,86,2,76,86,2,79,86,2,83,88,2,59,88,2,66,88,2,71,88,2,74,88,2,78,88,2,83,90,2,59,90,2,67,90,2,71,90,2,76,90,2,79,90,2,83,92,4,59,92,4,66,92,4,71,92,4,74,92,4,78,92,4,83,96,2,59,96,2,66,96,2,71,96,2,74,96,2,78,96,2,83,98,1,59,98,1,62,98,1,67,98,1,71,98,1,74,98,1,79,99,1,58,99,1,64,99,1,70,99,1,76,99,1,82,100,.5,54,100,.5,66,100,.5,71,100,.5,74,100,.5,78,100,.5,83,103,1,59,103,1,59,103,1,71],
    hp: [0,.333,47,.333,.333,54,.667,.333,59,1,.333,62,1.333,.333,66,1.667,.333,71,2,.333,74,2.333,.333,71,2.667,.333,66,3,.333,62,3.333,.333,59,3.667,.333,54,4,.333,47,4.333,.333,54,4.667,.333,59,5,.333,62,5.333,.333,66,5.667,.333,71,6,.333,52,6.333,.333,55,6.667,.333,59,7,.333,64,7.333,.333,67,7.667,.333,71,8,.333,47,8.333,.333,54,8.667,.333,59,9,.333,62,9.333,.333,66,9.667,.333,71,10,.333,74,10.333,.333,71,10.667,.333,66,11,.333,62,11.333,.333,59,11.667,.333,54,12,.333,47,12.333,.333,54,12.667,.333,59,13,.333,62,13.333,.333,66,13.667,.333,71,14,.5,59,14.5,.5,71,15,.5,83,16,.125,90,16.125,.125,86,16.25,.125,83,16.375,.125,78,16.5,.125,74,16.625,.125,71,16.75,.125,66,16.875,.125,62,17,.125,83,17.125,.125,79,17.25,.125,76,17.375,.125,71,17.5,.125,67,17.625,.125,64,17.75,.125,59,17.875,.125,55,18,.125,78,18.125,.125,74,18.25,.125,71,18.375,.125,66,18.5,.125,62,18.625,.125,59,18.75,.125,54,18.875,.125,50,19,.125,71,19.125,.125,67,19.25,.125,64,19.375,.125,59,19.5,.125,52,19.625,.125,47,19.75,.125,43,19.875,.125,40,20,.167,35,20.167,.167,38,20.333,.167,42,20.5,.167,47,20.667,.167,50,20.833,.167,54,21,.167,59,21.167,.167,62,21.333,.167,66,21.5,.167,71,21.667,.167,74,21.833,.167,78,22,.5,83,36,1,45,36,1,57,36.333,.333,61,36.667,.333,66,37,.333,69,37.333,.333,64,37.667,.333,61,38,1,45,38,1,55,38.333,.333,61,38.667,.333,66,39,.333,69,39.333,.333,64,39.667,.333,61,40,1,42,40,1,54,40.333,.333,57,40.667,.333,61,41,.333,66,41.333,.333,69,41.667,.333,73,42,.5,78,44,.333,52,44.333,.333,59,44.667,.333,64,45,.333,67,45.333,.333,71,45.667,.333,76,46,.5,79,48,.333,61,48.333,.333,68,48.667,.333,73,49,.333,77,49.333,.333,80,49.667,.333,85,50,.5,78,50,.5,90,52,1,45,52,1,57,52.333,.333,61,52.667,.333,64,53,.333,69,53.333,.333,64,53.667,.333,61,54,1,43,54,1,55,54.333,.333,61,54.667,.333,64,55,.333,69,55.333,.333,64,55.667,.333,61,56,1,42,56,1,54,56.333,.333,57,56.667,.333,61,57,.333,66,57.333,.333,69,57.667,.333,73,58,.5,78,60,.333,52,60.333,.333,59,60.667,.333,64,61,.333,67,61.333,.333,71,61.667,.333,76,62,.333,50,62.333,.333,55,62.667,.333,59,63,.333,67,63.333,.333,71,63.667,.333,77,64,.222,48,64.222,.222,52,64.444,.222,55,64.667,.222,60,64.889,.222,64,65.111,.222,67,65.333,.222,72,65.556,.222,76,65.778,.222,79,66,.5,84,100,.25,49,100.25,.25,50,100.5,.25,54,100.75,.25,59,101,.25,62,101.25,.25,66,101.5,.25,71,101.75,.25,74,102,.25,78,102.25,.25,74,102.5,.25,71,102.75,.25,66,103,.25,62,103.25,.25,59,103.5,.25,54,103.75,.25,50],
    vc: [25,1,54,26,1,52,27,1,50,28,1,49,29,.5,47,29.5,.5,45,30,1,44,31,.5,43,31.5,.5,42,72,1,47,81,1,54,82,1,53,83,1,52,84,2,54,84,2,62,86,2,55,86,2,64,88,2,54,88,2,62,90,2,55,90,2,64,92,4,54,92,4,62,96,2,54,96,2,62,98,1,55,99,1,52],
    pz: [4,1,47,16,1,47,32,.5,47,34,1,59,36,1,57,38,1,55,40,1,54,44,1,52,46,1,50,48,1,49,50,1,54,51,1,59,52,1,57,54,1,55,56,1,54,60,1,52,62,1,50,63,1,62,64,1,60,66,1,58,68,1,56,70,1,54,100,.5,62,102,1,59],
    cb: [4,1,35,16,1,35,32,1,35,34,1,47,36,1,45,38,1,43,40,1,42,44,1,40,46,1,38,48,1,37,50,1,42,51,1,47,52,1,45,54,1,43,56,1,42,60,1,40,62,1,38,63,1,50,64,1,48,66,1,46,68,1,44,70,1,42,72,8,35,80,8,35,88,8,35,96,5,35,102,1,47],
    tb: [72,1,47,72,1,54,72,1,59,72,1,62,76,1,47,76,1,54,76,1,59,76,1,62,80,1,47,80,1,54,80,1,59,80,1,62,84,1,47,84,1,54,84,1,59,84,1,62,88,1,47,88,1,54,88,1,59,88,1,62,92,1,47,92,1,54,92,1,59,92,1,62,96,1,47,96,1,54,96,1,59,96,1,62],
    tp: [72,4,47,76,4,47,80,4,47,84,4,47,88,4,47,92,4,47,96,4,47,100,.5,47],
  };
  // 力度：第2小节 p，第10–17小节渐强，第18小节 f，第19小节 ff，第26小节 f
  var SWAN_DYN = [1, .85, .85, .85, .85, .85, .85, .85, .85, .9, .95, 1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.35, 1.55, 1.55, 1.55, 1.55, 1.55, 1.55, 1.55, 1.4];

  function buildTitle() {
    var b = Builder();
    function put(list, inst, vol) {
      for (var i = 0; i < list.length; i += 3) {
        var at = list[i], du = list[i + 1], n = list[i + 2];
        var ins = typeof inst === 'function' ? inst(at) : inst;
        b.add(at, du, ins, n, vol * (SWAN_DYN[Math.floor(at / 4)] || 1));
      }
    }
    put(SWAN.ob, 'lead', 0.4);
    put(SWAN.hn, 'horn', 0.3);
    put(SWAN.fl, 'pad2', 0.07);
    put(SWAN.st, 'strem', 0.055);
    put(SWAN.hp, 'harp', 0.17);
    put(SWAN.vc, 'strem', 0.075);
    put(SWAN.pz, 'pizz', 0.3);
    put(SWAN.cb, function (at) { return at >= 72 ? 'bassl' : 'pizz'; }, 0.2);
    put(SWAN.tb, 'stab', 0.06);
    put(SWAN.tp, 'roll', 0.1);
    return { bpm: 76, segs: [{ len: 104, ev: b.done() }] };
  }

  function buildGame() {
    var b = Builder(), n = N;
    // 32 beats @ 60 bpm = 32 s. A minor then F major drone
    b.add(0, 16, 'drone', n('A1'), 0.6); b.add(0, 16, 'drone', n('E2'), 0.3);
    b.add(16, 16, 'drone', n('F1'), 0.6); b.add(16, 16, 'drone', n('C2'), 0.3);
    var seed = 819;
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    var am = ['A3', 'C4', 'E4', 'G4', 'A4', 'B3', 'E5'].map(n);
    var fm = ['F3', 'A3', 'C4', 'E4', 'F4', 'G4', 'A4'].map(n);
    for (var t = 0; t < 32; t += 0.5) {
      if (rnd() < 0.26) {
        var sc = t < 16 ? am : fm;
        b.add(t, 0.45, 'arp', sc[Math.floor(rnd() * sc.length)], 0.3);
      }
    }
    for (var q = 0; q < 32; q += 8) b.add(q, 7, 'noise', 0, 0.06, { f: 4500, ft: 'bandpass' });
    return { bpm: 60, segs: [{ len: 32, ev: b.done() }] };
  }

  function buildTense() {
    var b = Builder(), n = N;
    // 16 beats @ 100 bpm
    var bass = ['E2', 'E2', 'F2', 'D#2'];
    for (var bar = 0; bar < 4; bar++) {
      for (var k = 0; k < 8; k++) b.add(bar * 4 + k * 0.5, 0.4, 'bassp', n(bass[bar]), k % 2 ? 0.28 : 0.45);
    }
    for (var h = 0; h < 16; h += 2) {
      b.add(h, 0.3, 'kick', 0, 1.0);
      b.add(h + 0.4, 0.3, 'kick', 0, 0.7);
    }
    for (var o = 0.5; o < 16; o += 1) b.add(o, 0.05, 'noise', 0, 0.05, { f: 7000, ft: 'highpass' });
    b.add(5, 2, 'lead', n('B4'), 0.3);
    b.add(13, 2.5, 'lead', n('F4'), 0.3);
    b.add(13, 2.5, 'lead', n('B3'), 0.2);
    return { bpm: 100, segs: [{ len: 16, ev: b.done() }] };
  }

  function buildWin() {
    var b = Builder(), n = N;
    b.seq(0, 'lead', [
      [n('D4'), 1], [n('F#4'), 1], [n('A4'), 1], [n('D5'), 2], [n('E5'), 1], [n('F#5'), 2]
    ], 0.5);
    b.add(0, 8, 'drone', n('D2'), 0.5);
    for (var p = 0; p < 3; p++) b.add(p * 2.7, 3, 'pad', n(['D4', 'F#4', 'A4'][p]), 0.1);
    var l = Builder();
    var ch = [
      { r: 'D2', t: ['D4', 'F#4', 'A4', 'D5'] },
      { r: 'A1', t: ['A3', 'C#4', 'E4', 'A4'] },
      { r: 'B1', t: ['B3', 'D4', 'F#4', 'B4'] },
      { r: 'G1', t: ['G3', 'B3', 'D4', 'G4'] }
    ];
    for (var c = 0; c < 4; c++) {
      l.add(c * 4, 3.8, 'bass', n(ch[c].r), 0.55);
      for (var k = 0; k < 4; k++) l.add(c * 4 + k, 0.9, 'arp2', n(ch[c].t[k]), 0.3);
    }
    l.add(4, 3, 'lead', n('E5'), 0.35); l.add(8, 2, 'lead', n('D5'), 0.35); l.add(10, 2, 'lead', n('F#5'), 0.35);
    l.add(12, 4, 'lead', n('D5'), 0.35);
    return { bpm: 84, segs: [{ len: 8, ev: b.done() }, { len: 16, ev: l.done() }] };
  }

  function buildLose() {
    var b = Builder(), n = N;
    b.seq(0, 'lead', [
      [n('A4'), 2], [n('G4'), 2], [n('F4'), 2], [n('E4'), 2], [n('D4'), 2], [n('C4'), 2], [n('A3'), 4]
    ], 0.45);
    b.add(0, 16, 'drone', n('A2'), 0.45);
    var l = Builder();
    l.add(0, 12, 'drone', n('A1'), 0.5);
    l.add(6, 3, 'lead', n('E4'), 0.25);
    l.add(10.5, 3, 'lead', n('C4'), 0.2);
    l.add(0, 11, 'noise', 0, 0.03, { f: 3500, ft: 'bandpass' });
    return { bpm: 54, segs: [{ len: 16, ev: b.done() }, { len: 16, ev: l.done() }] };
  }

  var BUILDERS = { title: buildTitle, game: buildGame, tense: buildTense, win: buildWin, lose: buildLose };
  var CACHE = {};

  function playEvent(dest, e, t, spb) {
    var d = e.d * spb, f = mtof(e.n || 60), v = e.v;
    switch (e.i) {
      case 'lead': tone(dest, 'pulse', f, t, d * 0.97, v, { a: 0.05, r: 0.15, vib: 7 }); break;
      case 'horn': tone(dest, 'square', f, t, d * 0.95, v, { a: 0.05, r: 0.14, vib: 5 }); break;
      case 'pad2': tone(dest, 'triangle', f, t, d, v, { a: 0.08, r: 0.2, vib: 4 }); break;
      // 弦乐震音：三十二分音符的弓法，在 76 拍/分时约每秒 10 下
      case 'strem': tone(dest, 'triangle', f, t, d, v, { a: 0.03, r: 0.08, trem: 0.55, tremRate: 10.1 }); break;
      case 'harp': { var hd = Math.max(d, 0.25) * 2.2; tone(dest, 'triangle', f, t, hd, v, { a: 0.003, r: hd }); break; }
      case 'pizz': tone(dest, 'triangle', f, t, 0.42, v, { a: 0.004, r: 0.4 }); break;
      case 'bassl': tone(dest, 'triangle', f, t, d, v, { a: 0.06, r: 0.3 }); break;
      case 'stab': tone(dest, 'square', f, t, Math.min(d, 0.32), v, { a: 0.006, r: 0.24 }); break;
      case 'roll': tone(dest, 'triangle', f, t, d, v, { a: 0.08, r: 0.2, trem: 0.7, tremRate: 15 }); break;
      case 'bass': tone(dest, 'triangle', f, t, d, v, { a: 0.02, r: 0.12 }); break;
      case 'drone': tone(dest, 'triangle', f, t, d, v, { a: 2, r: 2 }); break;
      case 'pad': tone(dest, 'triangle', f, t, d, v, { a: 0.5, r: 0.5, trem: 0.5, tremRate: 4 }); break;
      case 'arp': tone(dest, 'square', f, t, d, v, { a: 0.005, r: 0.1 }); break;
      case 'arp2': tone(dest, 'triangle', f, t, d, v, { a: 0.01, r: 0.25 }); break;
      case 'bassp': tone(dest, 'square', f, t, d, v, { a: 0.005, r: 0.08 }); break;
      case 'kick': tone(dest, 'sine', 95, t, Math.max(d, 0.25), v, { a: 0.004, r: 0.2, slide: 38 }); break;
      case 'noise': noise(dest, t, d, v, e.f, e.ft, { a: Math.min(1.5, d * 0.3), r: Math.min(1.5, d * 0.3) }); break;
    }
  }

  // ---------- scheduler ----------
  function pumpTrack(tr, now) {
    while (true) {
      var seg = tr.segs[tr.si];
      var endT = tr.segStart + seg.len * tr.spb;
      if (tr.ei < seg.ev.length) {
        var e = seg.ev[tr.ei];
        var t = tr.segStart + e.b * tr.spb;
        if (t > now + AHEAD) break;
        if (t >= now - 0.1) playEvent(tr.gain, e, t, tr.spb);
        tr.ei++;
      } else {
        if (endT > now + AHEAD) break;
        tr.si = Math.min(tr.si + 1, tr.segs.length - 1);
        tr.segStart = endT; tr.ei = 0;
      }
    }
  }
  function pump() {
    if (!ctx || !cur) return;
    pumpTrack(cur, ctx.currentTime);
  }
  function ensureTimer() { if (!timer) timer = setInterval(pump, PUMP_MS); }
  function clearTimer() { if (timer && !cur) { clearInterval(timer); timer = null; } }

  function startTrack(name) {
    var def = CACHE[name] || (CACHE[name] = BUILDERS[name]());
    var t0 = ctx.currentTime + 0.06;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(1, ctx.currentTime + XFADE);
    g.connect(musicBus);
    var tr = { name: name, gain: g, segs: def.segs, spb: 60 / def.bpm, si: 0, ei: 0, segStart: t0 };
    if (cur) fadeOut(cur, XFADE);
    cur = tr;
    pump();
    ensureTimer();
  }

  function fadeOut(tr, secs) {
    var now = ctx.currentTime;
    try {
      tr.gain.gain.cancelScheduledValues(now);
      tr.gain.gain.setValueAtTime(tr.gain.gain.value, now);
      tr.gain.gain.linearRampToValueAtTime(0.0001, now + secs);
    } catch (e) {}
    setTimeout(function () { try { tr.gain.disconnect(); } catch (e) {} }, secs * 1000 + 300);
  }

  function killMusic() {
    var tr = cur; cur = null;
    if (tr) {
      try { tr.gain.disconnect(); } catch (e) {}
    }
    // also cut any tracks still crossfading
    if (musicBus) {
      try {
        musicBus.disconnect();
        musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_GAIN; musicBus.connect(master);
      } catch (e) {}
    }
    clearTimer();
  }

  // ---------- public ----------
  Snd.unlock = function () {
    if (document.hidden) return;
    setSession();
    if (!ensureCtx()) return;
    // iOS 来电或切出去之后状态可能是 'interrupted'，同样要在点击时恢复
    if (ctx.state !== 'running' && ctx.state !== 'closed') { try { quiet(ctx.resume()); } catch (e) {} }
    if (Snd.musicOn && want && !cur) startTrack(want);
  };

  function store(k, on) { if (NO_STORE) return; try { localStorage.setItem(k, on ? '1' : '0'); } catch (e) {} }
  Snd.toggleMusic = function () {
    Snd.musicOn = !Snd.musicOn;
    store(LS_MUSIC, Snd.musicOn);
    setSession();
    if (Snd.musicOn) Snd.unlock();
    else if (ctx) killMusic();
    return Snd.musicOn;
  };
  Snd.toggleSfx = function () {
    Snd.sfxOn = !Snd.sfxOn;
    store(LS_SFX, Snd.sfxOn);
    if (Snd.sfxOn) Snd.unlock();
    return Snd.sfxOn;
  };

  Snd.music = function (name) {
    if (!BUILDERS[name]) return;
    want = name;
    if (!ready()) return;
    if (ctx.state !== 'running') { try { quiet(ctx.resume()); } catch (e) {} }   // 包括 iOS 的 'interrupted'
    if (cur && cur.name === name) return;
    startTrack(name);
  };

  // 调试用：把一首曲子离线渲染 secs 秒，返回 { peak, rms, notes }（不影响正常播放）
  Snd._render = function (name, secs) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC || !BUILDERS[name]) return Promise.resolve(null);
    var saved = [ctx, master, lp, musicBus, noiseBuf, pulseWave], sr = 22050;
    ctx = new OAC(1, Math.ceil(sr * secs), sr);
    master = ctx.createGain(); master.gain.value = 0.9;
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.5;
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_GAIN;
    musicBus.connect(master); master.connect(lp); lp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, sr * 2, sr);
    var nd = noiseBuf.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    var n = 48, real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
    for (var k = 1; k <= n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
    pulseWave = ctx.createPeriodicWave(real, imag);
    var def = BUILDERS[name](), spb = 60 / def.bpm, t0 = 0.02, si = 0, count = 0;
    while (t0 < secs) {
      var seg = def.segs[si];
      for (var j = 0; j < seg.ev.length; j++) { var at = t0 + seg.ev[j].b * spb; if (at < secs) { playEvent(musicBus, seg.ev[j], at, spb); count++; } }
      t0 += seg.len * spb; si = Math.min(si + 1, def.segs.length - 1);
    }
    var p = ctx.startRendering();
    ctx = saved[0]; master = saved[1]; lp = saved[2]; musicBus = saved[3]; noiseBuf = saved[4]; pulseWave = saved[5];
    return p.then(function (buf) {
      var d = buf.getChannelData(0), pk = 0, ss = 0;
      for (var q = 0; q < d.length; q++) { var v = Math.abs(d[q]); if (v > pk) pk = v; ss += d[q] * d[q]; }
      return { peak: +pk.toFixed(3), rms: +Math.sqrt(ss / d.length).toFixed(3), notes: count, loop: +(def.segs[0].len * spb).toFixed(1) };
    });
  };

  // 序章影片开始/结束时调用（见 game.js 的 playFilm / endFilm）
  Snd.hold = function (on) {
    hold = !!on;
    if (hold) { if (tag && !tag.paused) tag.pause(); }
    else setSession();
  };

  Snd.stopMusic = function () {
    want = null;
    if (ctx) killMusic();
  };

  window.Snd = Snd;
})();
