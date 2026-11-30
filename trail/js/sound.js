// ═══════════════════════════════════════════ SOUND
// Little chiptune sounds made in code with the Web Audio API — no audio
// files. Square and triangle waves and filtered noise, like the beeps of an
// old Apple II. Muting is remembered in this browser.

const Sound = (() => {
  let ac = null, master = null;
  let muted = false;
  try { muted = localStorage.getItem('brewtrail_muted') === '1'; } catch (e) { /* ignore */ }

  function ctx() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.18;
    master.connect(ac.destination);
    return ac;
  }
  // Browsers only allow audio after a user gesture
  function unlock() { const c = ctx(); if (c && c.state === 'suspended') c.resume(); }
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));

  function tone(freq, start, dur, type, vol, slideTo) {
    const c = ctx(); if (!c || muted) return;
    const t = c.currentTime + start;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.5, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(start, dur, vol, cutoff, sweepTo) {
    const c = ctx(); if (!c || muted) return;
    const t = c.currentTime + start;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff || 1200, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  const notes = (seq, type, vol) => seq.forEach(([f, s, d]) => tone(f, s, d, type, vol));

  const SFX = {
    click:    () => tone(880, 0, 0.04, 'square', 0.25),
    step:     () => { tone(140, 0, 0.05, 'triangle', 0.35); tone(110, 0.12, 0.05, 'triangle', 0.3); },
    good:     () => notes([[523, 0, 0.09], [659, 0.08, 0.09], [784, 0.16, 0.14]], 'square', 0.3),
    bad:      () => notes([[392, 0, 0.12], [311, 0.1, 0.12], [233, 0.2, 0.22]], 'square', 0.3),
    landmark: () => notes([[392, 0, 0.12], [523, 0.12, 0.12], [659, 0.24, 0.12], [784, 0.36, 0.3]], 'square', 0.32),
    death:    () => { notes([[196, 0, 0.6], [147, 0.55, 0.9]], 'triangle', 0.6); noise(0, 0.05, 0.2, 400); },
    splash:   () => { noise(0, 0.5, 0.5, 2500, 300); tone(300, 0, 0.2, 'sine', 0.2, 120); },
    shoot:    () => { tone(1200, 0, 0.08, 'square', 0.2, 300); noise(0, 0.06, 0.15, 4000); },
    hit:      () => { noise(0, 0.12, 0.45, 900); tone(160, 0, 0.12, 'square', 0.3, 60); },
    coin:     () => notes([[988, 0, 0.06], [1319, 0.06, 0.18]], 'square', 0.25),
    pour:     () => { noise(0, 0.6, 0.2, 1800, 600); notes([[659, 0.1, 0.08], [784, 0.2, 0.12]], 'triangle', 0.25); },
    drum:     () => { [0, 0.25, 0.5, 0.62].forEach(s => { tone(90, s, 0.15, 'triangle', 0.7, 50); noise(s, 0.08, 0.2, 300); }); },
    victory:  () => notes([[523, 0, 0.12], [523, 0.12, 0.12], [523, 0.24, 0.12], [698, 0.36, 0.5], [880, 0.86, 0.5], [1047, 1.36, 0.8]], 'square', 0.3),
    lose:     () => notes([[392, 0, 0.3], [370, 0.3, 0.3], [349, 0.6, 0.3], [330, 0.9, 0.9]], 'triangle', 0.45),
    rumble:   () => { noise(0, 0.8, 0.5, 200); tone(60, 0, 0.8, 'sawtooth', 0.2, 40); },
    title:    () => notes([[392, 0, 0.18], [440, 0.18, 0.18], [494, 0.36, 0.18], [587, 0.54, 0.36], [494, 0.9, 0.18], [587, 1.08, 0.5]], 'square', 0.28),
  };

  function play(name) { if (!muted && SFX[name]) { try { SFX[name](); } catch (e) { /* audio unavailable */ } } }
  function toggle() {
    muted = !muted;
    try { localStorage.setItem('brewtrail_muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (!muted) play('click');
    return muted;
  }
  function isMuted() { return muted; }

  return { play, toggle, isMuted };
})();
