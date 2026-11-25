/* 1991 · 八一九 — synthesized audio (Web Audio API, no external files).
 * Exposes window.Snd. AudioContext is created lazily in unlock(). */
(function () {
  'use strict';

  var LS_KEY = '819_sound';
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

  // 默认开启；只有玩家手动关过才保持关闭。AudioContext 仍然要等第一次点击/按键才创建（浏览器的自动播放规则）。
  var Snd = { on: true };
  try { Snd.on = localStorage.getItem(LS_KEY) !== '0'; } catch (e) { Snd.on = true; }

  // ---------- helpers ----------
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function N(s) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
    var v = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 12 * (parseInt(m[3], 10) + 1) + v;
  }
  function ready() { return Snd.on && ctx && ctx.state !== 'closed'; }

  function ensureCtx() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { ctx = null; return false; }
    master = ctx.createGain(); master.gain.value = 0.9;
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.5;
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_GAIN;
    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_GAIN;
    musicBus.connect(master); sfxBus.connect(master);
    master.connect(lp); lp.connect(ctx.destination);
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
  function S() { return ready() ? ctx.currentTime : -1; }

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

  function buildTitle() {
    var b = Builder(), n = N;
    // Swan Lake theme, B minor, 8 bars of 4/4
    b.seq(0, 'lead', [
      [n('F#5'), 4],
      [n('B4'), 1], [n('C#5'), 1], [n('D5'), 1], [n('E5'), 1],
      [n('F#5'), 1.5], [n('D5'), 0.5], [n('F#5'), 1.5], [n('D5'), 0.5],
      [n('F#5'), 1.5], [n('B4'), 0.5], [n('D5'), 0.5], [n('B4'), 0.5], [n('G4'), 0.5], [n('D5'), 0.5],
      [n('B4'), 3], [null, 1],
      [n('C#5'), 1], [n('D5'), 1], [n('E5'), 1], [n('D5'), 1],
      [n('C#5'), 2], [n('A#4'), 2],
      [n('B4'), 3], [null, 1]
    ], 0.5);
    var roots = ['B2', 'B2', 'B2', 'G2', 'B2', 'G2', 'F#2', 'B2'];
    var chords = {
      B2: ['B3', 'D4', 'F#4'], G2: ['G3', 'B3', 'D4'], 'F#2': ['F#3', 'A#3', 'C#4']
    };
    for (var i = 0; i < 8; i++) {
      var r = roots[i];
      b.add(i * 4, 1.9, 'bass', n(r), 0.55);
      b.add(i * 4 + 2, 1.9, 'bass', n(r) + (r === 'F#2' ? 0 : 7), 0.4);
      for (var k = 0; k < 3; k++) b.add(i * 4, 4, 'pad', n(chords[r][k]), 0.1);
    }
    return { bpm: 68, segs: [{ len: 32, ev: b.done() }] };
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
    if (!ensureCtx()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    if (Snd.on && want && !cur) startTrack(want);
  };

  Snd.toggle = function () {
    Snd.on = !Snd.on;
    try { localStorage.setItem(LS_KEY, Snd.on ? '1' : '0'); } catch (e) {}
    if (Snd.on) { Snd.unlock(); }
    else if (ctx) killMusic();
    return Snd.on;
  };

  Snd.music = function (name) {
    if (!BUILDERS[name]) return;
    want = name;
    if (!ready()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    if (cur && cur.name === name) return;
    startTrack(name);
  };

  Snd.stopMusic = function () {
    want = null;
    if (ctx) killMusic();
  };

  window.Snd = Snd;
})();
