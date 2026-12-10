// sfx.js: every sound in the game, synthesised with Web Audio. No audio files.
// window.sfx.play(name), window.sfx.music(mode), window.sfx.setMuted(bool)

(() => {
  let ac = null;
  let master = null;
  let musicBus = null;
  let noiseBuf = null;
  let muted = false;
  try {
    muted = localStorage.getItem("muted") === "1";
  } catch (e) {
    // ignore
  }

  function init() {
    if (ac) {
      if (ac.state === "suspended") {
        ac.resume();
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      return;
    }
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.55;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ac.destination);
    musicBus = ac.createGain();
    musicBus.gain.value = 0.22;
    musicBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
  }

  function tone({ type = "square", f = 440, f2 = null, dur = 0.1, vol = 0.15, at = 0, attack = 0.004, out = null }) {
    if (!ac) {
      return;
    }
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out || master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise({ dur = 0.2, vol = 0.15, freq = 1200, f2 = null, type = "lowpass", q = 0.8, at = 0 }) {
    if (!ac) {
      return;
    }
    const t = ac.currentTime + at;
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const fl = ac.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(freq, t);
    if (f2) {
      fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    }
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  const N = (semi) => 220 * Math.pow(2, semi / 12);

  const SOUNDS = {
    shoot() {
      tone({ type: "triangle", f: 980 + Math.random() * 120, f2: 520, dur: 0.07, vol: 0.06 });
    },
    hit() {
      noise({ dur: 0.05, vol: 0.12, freq: 2600, type: "bandpass", q: 1.5 });
      tone({ type: "square", f: 240, f2: 120, dur: 0.05, vol: 0.04 });
    },
    kill() {
      noise({ dur: 0.28, vol: 0.18, freq: 1400, f2: 160 });
      tone({ type: "sawtooth", f: 320, f2: 50, dur: 0.22, vol: 0.06 });
    },
    hurt() {
      tone({ type: "sawtooth", f: 210, f2: 60, dur: 0.32, vol: 0.16 });
      noise({ dur: 0.2, vol: 0.14, freq: 700 });
    },
    dash() {
      noise({ dur: 0.16, vol: 0.09, freq: 3200, f2: 500, type: "bandpass", q: 0.7 });
    },
    lock() {
      tone({ type: "square", f: 98, f2: 49, dur: 0.3, vol: 0.12 });
      noise({ dur: 0.3, vol: 0.14, freq: 500 });
    },
    open() {
      [0, 4, 7, 12].forEach((s, i) => tone({ type: "triangle", f: N(s + 12), dur: 0.16, vol: 0.07, at: i * 0.06 }));
    },
    pickup() {
      [7, 12, 16].forEach((s, i) => tone({ type: "sine", f: N(s + 12), dur: 0.14, vol: 0.09, at: i * 0.05 }));
    },
    boon() {
      [0, 4, 7, 11, 14, 19].forEach((s, i) => tone({ type: "triangle", f: N(s + 12), dur: 0.3, vol: 0.07, at: i * 0.06 }));
    },
    blip() {
      tone({ type: "square", f: 660, dur: 0.035, vol: 0.03 });
    },
    spawn() {
      tone({ type: "sine", f: 180, f2: 520, dur: 0.35, vol: 0.05 });
    },
    roar() {
      tone({ type: "sawtooth", f: 90, f2: 40, dur: 0.9, vol: 0.18 });
      noise({ dur: 0.8, vol: 0.12, freq: 400, f2: 120 });
    },
    shipped() {
      [0, 7, 12, 16, 19, 24].forEach((s, i) => tone({ type: "triangle", f: N(s), dur: 0.5, vol: 0.09, at: i * 0.09 }));
    },
    crack() {
      noise({ dur: 0.12, vol: 0.16, freq: 900, type: "bandpass", q: 2 });
    },
    enemyShot() {
      tone({ type: "sine", f: 420, f2: 260, dur: 0.12, vol: 0.04 });
    },
    lantern() {
      tone({ type: "sine", f: N(19), f2: N(24), dur: 0.5, vol: 0.05 });
    },
  };

  // ---------------------------------------------------------------- music
  // a soft pentatonic loop; the boss gets a faster, darker one
  let musicMode = null;
  let musicTimer = null;
  let step = 0;
  const SCALES = {
    calm: [0, 3, 5, 7, 10, 12, 15],
    dark: [0, 1, 5, 7, 8, 12, 13],
    warm: [0, 2, 4, 7, 9, 12, 14],
  };

  function musicTick() {
    if (!ac || !musicMode) {
      return;
    }
    const cfg = musicMode === "boss" ? { s: SCALES.dark, root: -12, len: 0.16 } : musicMode === "end" ? { s: SCALES.warm, root: 0, len: 0.3 } : { s: SCALES.calm, root: -5, len: 0.28 };
    const pat = [0, 2, 4, 2, 5, 4, 2, 1];
    const n = cfg.s[(pat[step % 8] + (Math.floor(step / 16) % 2) * 1) % cfg.s.length];
    if (step % 2 === 0 || musicMode === "boss") {
      tone({ type: "triangle", f: N(cfg.root + n + 12), dur: cfg.len * 1.6, vol: 0.05, out: musicBus });
    }
    if (step % 8 === 0) {
      tone({ type: "sine", f: N(cfg.root + cfg.s[0] - 12), dur: cfg.len * 8, vol: 0.08, attack: 0.2, out: musicBus });
    }
    if (musicMode === "boss" && step % 4 === 0) {
      noise({ dur: 0.08, vol: 0.06, freq: 160 });
    }
    step += 1;
    musicTimer = setTimeout(musicTick, cfg.len * 1000);
  }

  function music(mode) {
    if (mode === musicMode) {
      return;
    }
    musicMode = mode;
    clearTimeout(musicTimer);
    step = 0;
    if (mode && ac) {
      musicTimer = setTimeout(musicTick, 120);
    }
  }

  function setMuted(m) {
    muted = m;
    try {
      localStorage.setItem("muted", m ? "1" : "0");
    } catch (e) {
      // ignore
    }
    if (master) {
      master.gain.setTargetAtTime(m ? 0 : 0.55, ac.currentTime, 0.05);
    }
  }

  window.sfx = {
    init,
    play(name) {
      if (!ac || muted) {
        return;
      }
      try {
        SOUNDS[name]?.();
      } catch (e) {
        // never let a sound break the game
      }
    },
    music,
    setMuted,
    get muted() {
      return muted;
    },
  };
})();
