/* 程序化音效（WebAudio，無音檔）：爆炒滋滋聲、翻鍋呼呼聲、火焰、金幣、開瓶… */
(function () {
  const A = (window.Sfx = { on: true });
  let ctx = null, master = null, noiseBuf = null;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch (e) { return null; }
    master = ctx.createGain(); master.gain.value = A.on ? 0.9 : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  A.unlock = () => init();
  A.setOn = (v) => { A.on = v; if (master) master.gain.value = v ? 0.9 : 0; };
  const now = () => ctx.currentTime;
  function env(g, t, a, peak, dur) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  // v5：同時最多 24 個短音效（太多就丟掉新的），避免 WebAudio 節點越堆越多
  const ST = { live: 0, dropped: 0, loops: 0 };
  A.stats = () => ({ live: ST.live, dropped: ST.dropped, loops: ST.loops });
  const VOICE_CAP = 24;
  const track = (src) => { ST.live++; src.onended = () => { ST.live--; try { src.disconnect(); } catch (e) {} }; };
  function noise(dur, filterType, freq, q, peak, opts = {}) {
    if (!init()) return;
    if (ST.live >= VOICE_CAP || !A.on) { ST.dropped++; return; }
    const t = now() + (opts.delay || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, t + dur);
    const g = ctx.createGain(); env(g, t, opts.attack || 0.01, peak, dur);
    s.connect(f); f.connect(g); g.connect(master);
    track(s); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(freq, dur, type, peak, opts = {}) {
    if (!init()) return;
    if (ST.live >= VOICE_CAP || !A.on) { ST.dropped++; return; }
    const t = now() + (opts.delay || 0);
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const g = ctx.createGain(); env(g, t, opts.attack || 0.005, peak, dur);
    o.connect(g); g.connect(master); track(o); o.start(t); o.stop(t + dur + 0.05);
  }

  // 持續的爆炒聲（每口鍋一個）：回傳 {set(level)}
  // v5 持續音（爆炒滋滋、炸油、蒸燉）：要出聲才建立節點、安靜 1.5 秒就拆掉；set() 每 0.1 秒最多排程一次
  function lazyLoop(build, gainOf) {
    let v0 = 0, lastT = -1, quietSince = -1, node = null;
    const kill = () => { if (!node) return; const n = node; node = null; ST.loops--; try { n.g.gain.setTargetAtTime(0, now(), 0.05); n.s.stop(now() + 0.3); n.s.onended = () => { try { n.s.disconnect(); n.g.disconnect(); } catch (e) {} }; } catch (e) {} };
    return {
      set(v) {
        if (!ctx) { if (v <= 0) return; if (!init()) return; }
        const t = now();
        if (v > 0 && A.on) {
          quietSince = -1;
          if (!node) { node = build(); ST.loops++; lastT = -1; }
          if (t - lastT < 0.1 && Math.abs(v - v0) < 0.15) return;
          lastT = t; v0 = v; node.g.gain.setTargetAtTime(gainOf(v), t, 0.03);
        } else if (node) {
          if (v0 !== 0) { v0 = 0; node.g.gain.setTargetAtTime(0, t, 0.05); quietSince = t; }
          else if (quietSince >= 0 && t - quietSince > 1.5) kill();
        }
      },
      stop: kill,
    };
  }
  A.sizzle = function () {
    return lazyLoop(() => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 5200; pk.gain.value = 8;
      const g = ctx.createGain(); g.gain.value = 0;
      s.connect(hp); hp.connect(pk); pk.connect(g); g.connect(master); s.start(0, Math.random());
      return { s, g };
    }, (v) => 0.07 * v * (Math.random() < 0.25 ? 1.8 : 0.7 + Math.random() * 0.5));
  };
  // 夜市人聲背景
  let amb = null;
  A.ambience = function (on) {
    if (!init()) return;
    if (on && !amb) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 450; bp.Q.value = 0.8;
      const g = ctx.createGain(); g.gain.value = 0.018;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.35; const lg = ctx.createGain(); lg.gain.value = 0.008;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
      s.connect(bp); bp.connect(g); g.connect(master); s.start();
      amb = { s, g, lfo };
    } else if (!on && amb) {
      try { amb.g.gain.setTargetAtTime(0, now(), 0.2); amb.s.stop(now() + 1); amb.lfo.stop(now() + 1); } catch (e) {}
      amb = null;
    }
  };
  A.whoosh = () => noise(0.28, 'bandpass', 500, 1.2, 0.35, { sweep: 2600, attack: 0.04 });
  // 熱油下鍋：嘶～一大聲＋轟
  A.oilBurst = () => { noise(0.9, 'highpass', 2600, 0.8, 0.55, { attack: 0.01 }); noise(0.5, 'bandpass', 5200, 1.2, 0.3, { delay: 0.05 }); tone(70, 0.4, 'sine', 0.35, { to: 40 }); };
  A.flare = () => { noise(0.6, 'lowpass', 1400, 0.7, 0.5, { sweep: 300, attack: 0.02 }); tone(70, 0.4, 'sine', 0.35, { to: 40 }); };
  A.clang = () => [523, 1187, 1951, 2741].forEach((f, i) => tone(f * (0.98 + Math.random() * 0.04), 0.35 - i * 0.05, 'sine', 0.08 / (i + 1)));
  A.drop = () => { noise(0.35, 'highpass', 3000, 0.7, 0.25, { attack: 0.005 }); tone(180, 0.12, 'triangle', 0.15, { to: 90 }); };
  A.season = () => noise(0.18, 'highpass', 4000, 0.7, 0.18);
  A.plate = () => { tone(2400, 0.12, 'sine', 0.12); tone(3150, 0.18, 'sine', 0.08, { delay: 0.03 }); };
  A.coin = () => { tone(1320, 0.07, 'square', 0.06); tone(1760, 0.16, 'square', 0.06, { delay: 0.07 }); };
  A.pop = () => { tone(500, 0.07, 'sine', 0.3, { to: 1600 }); noise(0.6, 'highpass', 5000, 0.7, 0.12, { delay: 0.05, attack: 0.05 }); };
  A.cheers = () => [784, 988, 1175].forEach((f, i) => tone(f, 0.15, 'triangle', 0.09, { delay: i * 0.06 }));
  A.angry = () => { tone(150, 0.35, 'sawtooth', 0.1, { to: 110 }); tone(155, 0.35, 'sawtooth', 0.08, { to: 105 }); };
  A.splat = () => { noise(0.15, 'lowpass', 900, 1, 0.4); tone(110, 0.1, 'sine', 0.3, { to: 50 }); };
  A.trash = () => { noise(0.25, 'lowpass', 600, 1, 0.3); tone(90, 0.2, 'triangle', 0.2, { to: 60 }); };
  A.bad = () => tone(220, 0.15, 'square', 0.06, { to: 160 });
  A.click = () => tone(700, 0.04, 'square', 0.04);
  A.burnt = () => { noise(0.5, 'lowpass', 600, 1, 0.3); tone(98, 0.5, 'sawtooth', 0.06); };
  A.combo = (n) => tone(600 + n * 80, 0.12, 'triangle', 0.1);
  A.win = () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, { delay: i * 0.1 }));
  A.lose = () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'sine', 0.1, { delay: i * 0.16 }));

  // v3：鑊氣（低頻轟＋火焰呼嘯＋上揚金屬音）、油炸、瀝油、清潔、教學完成
  A.wokhei = () => {
    noise(0.9, 'lowpass', 900, 0.8, 0.7, { sweep: 180, attack: 0.03 });
    noise(0.7, 'bandpass', 300, 0.9, 0.5, { sweep: 3200, attack: 0.06 });
    tone(55, 0.7, 'sine', 0.5, { to: 35 });
    tone(80, 0.5, 'sawtooth', 0.12, { to: 45 });
    [880, 1320, 1760].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, { delay: 0.25 + i * 0.07 }));
  };
  A.fryDrop = () => { noise(0.8, 'highpass', 2500, 0.6, 0.45, { attack: 0.01 }); noise(0.4, 'lowpass', 500, 1, 0.25); };
  A.fryLift = () => { noise(0.25, 'bandpass', 1800, 1, 0.2); tone(300, 0.08, 'triangle', 0.08); };
  A.drip = () => { tone(1400 + Math.random() * 600, 0.06, 'sine', 0.08, { to: 600 }); };
  A.wipe = () => noise(0.22, 'bandpass', 2200, 0.8, 0.22, { sweep: 900, attack: 0.03 });
  A.sparkle = () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, 'sine', 0.07, { delay: i * 0.06 }));
  A.stamp = () => { tone(120, 0.2, 'square', 0.18, { to: 60 }); noise(0.12, 'lowpass', 1200, 1, 0.35); };
  // 炸鍋持續的冒泡聲
  A.fryLoop = function () {
    return lazyLoop(() => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6;
      const g = ctx.createGain(); g.gain.value = 0;
      s.connect(bp); bp.connect(g); g.connect(master); s.start(0, Math.random());
      return { s, g };
    }, (v) => 0.09 * v * (0.6 + Math.random() * 0.8));
  };
  A.meow = () => { tone(620, 0.32, 'triangle', 0.08, { to: 880 }); tone(900, 0.25, 'sine', 0.05, { delay: 0.28, to: 600 }); };
  A.bell = () => [1568, 2093].forEach((f, i) => tone(f, 0.6, 'sine', 0.12, { delay: i * 0.12 }));
})();
