// DŹWIĘKI tworzone w kodzie, bez plików. Ruszają po pierwszym dotknięciu.
const Sound = (() => {
  let ac, out, on = true; try { on = localStorage.getItem('kurze-dzwiek') !== '0'; } catch {}
  const wake = () => { if (!on) return false; if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); return true; };
  // Jeden ton: częstotliwości w czasie, głośność, barwa
  function tone(at, len, f, vol, type = 'triangle', cut = 3000) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); o.type = type; l.type = 'lowpass'; l.frequency.value = cut;
    f.forEach((v, i) => i ? o.frequency.exponentialRampToValueAtTime(v, t + len * i / (f.length - 1)) : o.frequency.setValueAtTime(v, t));
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, len * .25)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(l).connect(g).connect(out); o.start(t); o.stop(t + len + .03);
  }
  function noise(at, len, vol, freq) { const t = ac.currentTime + at, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0), g = ac.createGain(), l = ac.createBiquadFilter(); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; l.type = 'bandpass'; l.frequency.value = freq; g.gain.value = vol; n.connect(l).connect(g).connect(out); n.start(t); }
  const S = {
    cluck() { const p = .9 + Math.random() * .3; tone(0, .07, [520 * p, 380 * p], .16, 'sawtooth', 1500); if (Math.random() < .5) tone(.13, .16, [480 * p, 720 * p, 430 * p], .18, 'sawtooth', 1700); },
    egg() { tone(0, .09, [620, 940], .22, 'sine'); }, peep() { for (let i = 0; i < 3; i++) tone(i * .13, .08, [2400, 3300], .09, 'sine', 6000); },
    coin() { tone(0, .1, [988, 988], .14, 'triangle', 5000); tone(.08, .28, [1319, 1319], .16, 'triangle', 5000); },
    crow() { [[0, .16, [560, 640]], [.18, .14, [640, 760]], [.34, .22, [760, 900, 840]], [.58, .75, [880, 960, 820, 480]]].forEach(([a, l, f]) => tone(a, l, f, .13, 'sawtooth', 2100)); },
    grain() { for (let i = 0; i < 5; i++) noise(i * .035, .05, .16, 3600 + i * 300); }, build() { for (const a of [0, .17, .34]) { noise(a, .09, .5, 700); tone(a, .08, [190, 120], .3, 'square', 700); } tone(.56, .35, [523, 784], .16); },
    motor() { tone(0, 1.3, [58, 92, 74], .22, 'sawtooth', 330); }, win() { [523, 659, 784, 1047].forEach((f, i) => tone(i * .13, .32, [f, f], .17, 'triangle', 5000)); }, no() { tone(0, .14, [220, 165], .16, 'square', 700); },
  };
  return { play(n) { try { if (wake()) S[n]?.(); } catch {} }, wake, get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('kurze-dzwiek', on ? '1' : '0'); } catch {} if (on) S.egg && this.play('coin'); return on; } };
})();
