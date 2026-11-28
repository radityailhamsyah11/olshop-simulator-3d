/* Suara sintetis (WebAudio). Tanpa file audio, jadi lisensi aman. */
const SFX = (() => {
  let ac = null, master = null, musicGain = null, on = true, rainSrc = null, musicT = 0, musicStep = 0;
  try { on = localStorage.getItem('olshop3d-mute') !== '1'; } catch (e) {}

  function ctx() {
    if (!ac) return null;
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function create() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      master = ac.createGain(); master.gain.value = on ? 0.55 : 0; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type, vol, when, slide, dest) {
    const c = ctx(); if (!c || !on) return;
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  let nbuf = null;
  function noiseBuf(c) {
    if (nbuf) return nbuf;
    nbuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = nbuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return nbuf;
  }
  function noise(dur, vol, freq, when, q) {
    const c = ctx(); if (!c || !on) return;
    const t = c.currentTime + (when || 0);
    const s = c.createBufferSource(); s.buffer = noiseBuf(c);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1000; f.Q.value = q || 1;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  /* musik latar: tangga nada pentatonis ala gamelan, pelan dan jarang */
  const SCALE = [293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
  const PATTERN = [0, 2, 4, 2, 3, 1, 4, 5, 4, 2, 3, 2, 1, 0, 2, -1];
  function music(dt, mood) {
    if (!ac || !on) return;
    musicT -= dt;
    if (musicT > 0) return;
    musicT = mood === 'night' ? 0.9 : 0.55;
    const n = PATTERN[musicStep++ % PATTERN.length];
    if (n < 0) return;
    const f = SCALE[n] * (mood === 'night' ? 0.5 : 1);
    tone(f, 1.1, 'sine', 0.5, 0, 0, musicGain);
    tone(f * 2.01, 0.5, 'triangle', 0.12, 0, 0, musicGain);
    if (musicStep % 4 === 1) tone(f / 2, 1.4, 'sine', 0.35, 0, 0, musicGain);
  }

  return {
    get on() { return on; },
    unlock() { create(); },
    toggle() {
      on = !on;
      try { localStorage.setItem('olshop3d-mute', on ? '0' : '1'); } catch (e) {}
      if (master) master.gain.value = on ? 0.55 : 0;
      if (!on) this.rain(false);
      return on;
    },
    click() { tone(720, 0.06, 'triangle', 0.12); },
    coin() { tone(988, 0.08, 'square', 0.06); tone(1319, 0.22, 'square', 0.06, 0.07); },
    ding() { tone(1046, 0.16, 'sine', 0.2); tone(1568, 0.3, 'sine', 0.14, 0.11); },
    tape() { noise(0.18, 0.18, 2400, 0, 0.8); noise(0.12, 0.14, 1800, 0.2, 0.8); },
    pick() { tone(520, 0.08, 'triangle', 0.12, 0, 1.4); },
    bad() { tone(330, 0.22, 'sawtooth', 0.07, 0, 0.6); },
    good() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.08)); },
    win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.13, i * 0.12)); },
    meow() { tone(650, 0.18, 'sine', 0.12, 0, 1.35); tone(870, 0.35, 'sine', 0.1, 0.16, 0.55); },
    cluck() { tone(900, 0.05, 'square', 0.04, 0, 0.7); tone(800, 0.05, 'square', 0.04, 0.09, 0.7); },
    step() { noise(0.05, 0.035, 420, 0, 0.7); },
    moto() { const c = ctx(); if (!c || !on) return; tone(70, 1.2, 'sawtooth', 0.035, 0, 1.6); },
    bird() { const b = 2200 + Math.random() * 1200; for (let i = 0; i < 3; i++) tone(b + i * 120, 0.07, 'sine', 0.05, i * 0.09, 1.3); },
    cricket() { for (let i = 0; i < 4; i++) tone(4200, 0.03, 'square', 0.012, i * 0.05); },
    rain(onOff) {
      if (!onOff) { if (rainSrc) { rainSrc.stop(); rainSrc = null; } return; }
      if (rainSrc || !on) return;
      const c = ctx(); if (!c) return;
      {
        const s = c.createBufferSource(); s.buffer = noiseBuf(c); s.loop = true;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
        const g = c.createGain(); g.gain.value = 0.09;
        s.connect(f); f.connect(g); g.connect(master); s.start();
        rainSrc = s;
      }
    },
    music
  };
})();
window.addEventListener('pointerdown', () => SFX.unlock(), {once: false, passive: true});
window.addEventListener('keydown', () => SFX.unlock(), {once: true});
