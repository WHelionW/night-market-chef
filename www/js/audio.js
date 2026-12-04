/* 簡易 WebAudio 音效（不需任何音檔）。第一次點擊後才會啟動（瀏覽器規定）。 */
(function () {
  let ctx = null;
  const A = (window.Sfx = { on: true });
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function beep(freq, dur, type, vol, delay) {
    if (!A.on) return;
    const c = ac(); if (!c) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  A.click = () => beep(520, 0.06, 'square', 0.05);
  A.place = () => { beep(300, 0.08, 'triangle', 0.1); beep(380, 0.08, 'triangle', 0.08, 0.06); };
  A.coin = () => { beep(880, 0.08, 'square', 0.07); beep(1320, 0.14, 'square', 0.07, 0.07); };
  A.perfect = () => { beep(660, 0.1, 'triangle', 0.1); beep(880, 0.1, 'triangle', 0.1, 0.09); beep(1320, 0.2, 'triangle', 0.1, 0.18); };
  A.burn = () => { beep(160, 0.3, 'sawtooth', 0.1); beep(120, 0.3, 'sawtooth', 0.1, 0.15); };
  A.bad = () => beep(200, 0.14, 'square', 0.07);
  A.leave = () => { beep(330, 0.12, 'sine', 0.1); beep(247, 0.2, 'sine', 0.1, 0.1); };
  A.trash = () => beep(140, 0.12, 'triangle', 0.1);
  A.win = () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.18, 'triangle', 0.1, i * 0.12));
  A.lose = () => [392, 330, 262].forEach((f, i) => beep(f, 0.22, 'sine', 0.1, i * 0.16));
})();
