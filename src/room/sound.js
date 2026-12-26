// Every sound in the room, made on the spot with Web Audio; there are no audio files.
// Browsers only allow sound after a click or key press, so `wake` is called from those.

const KEY = "room-muted";
const stored = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

// Four slow chords for the record player, as frequencies.
const CHORDS = [
  [174.61, 220, 261.63, 329.63],
  [164.81, 196, 246.94, 293.66],
  [146.83, 174.61, 220, 261.63],
  [130.81, 164.81, 196, 246.94],
];
const TUNE = [659.25, 0, 523.25, 587.33, 0, 493.88, 0, 440, 523.25, 0, 440, 392, 0, 329.63, 392, 0];

export function createSound() {
  let ctx = null;
  let master;
  let noise;
  let wind;
  let muted = stored();
  let playing = false;
  let beat = 0;
  let nextBeat = 0;
  let nextBird = 2;
  let creak = 0;

  const wake = () => {
    if (!ctx) {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      ctx = new Audio();
      const soft = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(soft).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 420;
      wind = ctx.createGain();
      wind.gain.value = 0;
      src.connect(low).connect(wind).connect(master);
      src.start();
    }
    if (ctx.state === "suspended" && !document.hidden) ctx.resume();
  };

  const envelope = (at, attack, length, peak) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.01, length));
    g.connect(master);
    return g;
  };
  const tone = (freq, { at = 0, length = 0.2, gain = 0.1, type = "sine", to, attack = 0.005, cut } = {}) => {
    const when = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (to) o.frequency.exponentialRampToValueAtTime(to, when + length);
    let out = o;
    if (cut) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cut;
      out = o.connect(f);
    }
    out.connect(envelope(when, attack, length, gain));
    o.start(when);
    o.stop(when + length + 0.05);
  };
  const hiss = ({ at = 0, length = 0.1, gain = 0.1, type = "bandpass", freq = 1000, to, q = 1, attack = 0.003 } = {}) => {
    const when = ctx.currentTime + at;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, when);
    if (to) f.frequency.exponentialRampToValueAtTime(to, when + length);
    s.connect(f).connect(envelope(when, attack, length, gain));
    s.start(when, Math.random());
    s.stop(when + length + 0.05);
  };
  const knock = (at, freq, gain) => {
    tone(freq, { at, length: 0.09, gain, to: freq * 0.6 });
    hiss({ at, length: 0.03, gain: gain * 0.5, freq: freq * 6 });
  };

  let foot = 0;
  const effects = {
    step: (soft) => {
      foot = 1 - foot;
      hiss({ length: 0.075, gain: soft ? 0.35 : 0.6, type: "lowpass", freq: 330 + foot * 60 });
      if (!soft) tone(105 + foot * 12, { length: 0.06, gain: 0.12, to: 70 });
    },
    tap: () => tone(520, { length: 0.05, gain: 0.04, to: 380 }),
    page: () => {
      hiss({ length: 0.22, gain: 0.12, freq: 2400, to: 1200, q: 0.6, attack: 0.05 });
      hiss({ at: 0.16, length: 0.1, gain: 0.07, freq: 3000, q: 0.7 });
    },
    // One per place, played as the object starts to move
    projects: () => {
      for (let i = 0; i < 13; i++) hiss({ at: 0.15 + i * 0.085 + Math.random() * 0.04, length: 0.028, gain: 0.16, freq: 2300 + Math.random() * 1200, q: 2 });
      tone(392, { at: 0.05, length: 0.5, gain: 0.035 });
      tone(587, { at: 0.15, length: 0.7, gain: 0.035 });
    },
    about: () => {
      hiss({ length: 0.28, gain: 0.2, type: "lowpass", freq: 420, to: 160 });
      hiss({ at: 0.12, length: 0.4, gain: 0.03, freq: 1800, to: 900 });
    },
    toolkit: () => {
      for (let i = 0; i < 22; i++) knock(i * 0.045, 260 + (i % 6) * 34, 0.05);
    },
    awards: () => {
      [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
        tone(f, { at: i * 0.14, length: 0.9, gain: 0.07 });
        tone(f * 2.76, { at: i * 0.14, length: 0.4, gain: 0.018 });
      });
      hiss({ at: 0.5, length: 0.12, gain: 0.3, freq: 900 });
      hiss({ at: 0.6, length: 0.8, gain: 0.03, freq: 5200 });
    },
    experience: () => {
      for (let i = 0; i < 4; i++) {
        hiss({ at: i * 0.11, length: 0.16, gain: 0.09, freq: 2600, to: 1300, q: 0.7 });
        knock(i * 0.11 + 0.06, 420, 0.04);
      }
    },
    resume: () => {
      knock(0, 190, 0.1);
      for (let i = 0; i < 9; i++) {
        tone(150 + (i % 2) * 24, { at: 0.08 + i * 0.166, length: 0.12, gain: 0.045, type: "sawtooth", cut: 900 });
        hiss({ at: 0.08 + i * 0.166, length: 0.12, gain: 0.07, freq: 2100 });
      }
      hiss({ at: 1.6, length: 0.22, gain: 0.08, freq: 3200, to: 1700, q: 0.7 });
    },
    contact: () => {
      knock(0, 340, 0.14);
      for (let i = 0; i < 9; i++) hiss({ at: 0.12 + i * 0.055, length: 0.02, gain: 0.12, freq: 1700, q: 4 });
      for (const f of [350, 440]) tone(f, { at: 0.72, length: 1.3, gain: 0.028, attack: 0.03 });
    },
    window: () => {
      knock(0, 230, 0.12);
      tone(240, { at: 0.1, length: 0.55, gain: 0.018, type: "sawtooth", to: 390, cut: 1200, attack: 0.1 });
      hiss({ at: 0.2, length: 1.5, gain: 0.1, type: "lowpass", freq: 300, to: 1100, attack: 0.5 });
    },
    clock: () => {
      for (let i = 0; i < 30; i++) {
        const f = i % 2 ? 2093 : 2489;
        tone(f, { at: i * 0.055, length: 0.12, gain: 0.032, type: "triangle" });
        tone(f * 2.4, { at: i * 0.055, length: 0.05, gain: 0.01 });
      }
    },
    tick: () => hiss({ length: 0.018, gain: 0.05, freq: 3600, q: 5 }),
    cat: () => {
      const when = ctx.currentTime;
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(420, when);
      o.frequency.linearRampToValueAtTime(660, when + 0.16);
      o.frequency.linearRampToValueAtTime(400, when + 0.5);
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 3;
      f.frequency.setValueAtTime(800, when);
      f.frequency.linearRampToValueAtTime(1500, when + 0.2);
      f.frequency.linearRampToValueAtTime(700, when + 0.5);
      o.connect(f).connect(envelope(when, 0.06, 0.52, 0.12));
      o.start(when);
      o.stop(when + 0.6);
      for (let i = 0; i < 50; i++) hiss({ at: 0.6 + i * 0.043, length: 0.038, gain: 0.5 + 0.25 * Math.sin(i / 8), type: "lowpass", freq: 210 });
    },
    lamp: () => {
      hiss({ length: 0.02, gain: 0.22, freq: 2400, q: 3 });
      hiss({ at: 0.06, length: 0.02, gain: 0.14, freq: 1700, q: 3 });
    },
    fire: () => {
      hiss({ length: 0.5, gain: 0.16, freq: 3200, to: 700, q: 0.8, attack: 0.02 });
      hiss({ at: 0.35, length: 0.9, gain: 0.2, type: "lowpass", freq: 260, to: 520, attack: 0.3 });
    },
    needle: () => {
      knock(0, 180, 0.08);
      hiss({ at: 0.3, length: 0.35, gain: 0.05, type: "highpass", freq: 2500 });
    },
    // Archery
    loose: (power) => {
      tone(210, { length: 0.26, gain: 0.16, type: "triangle", to: 95 });
      hiss({ length: 0.26, gain: 0.08 + power * 0.08, freq: 1900, to: 600, q: 0.8 });
    },
    hit: () => {
      tone(150, { length: 0.17, gain: 0.34, to: 58 });
      hiss({ length: 0.07, gain: 0.26, type: "lowpass", freq: 900 });
      tone(88, { at: 0.03, length: 0.35, gain: 0.07, type: "triangle", to: 74 });
    },
    miss: () => {
      knock(0, 420, 0.2);
      knock(0.07, 330, 0.08);
    },
    bullseye: () => [659.25, 830.61, 987.77, 1318.51].forEach((f, i) => tone(f, { at: 0.12 + i * 0.08, length: 0.7, gain: 0.07 })),
  };

  const music = () => {
    while (nextBeat < ctx.currentTime + 0.25) {
      const at = Math.max(0, nextBeat - ctx.currentTime);
      const step = beat % 16;
      const chord = CHORDS[Math.floor(beat / 8) % 4];
      if (beat % 8 === 0) chord.forEach((f, i) => tone(f, { at: at + i * 0.02, length: 3, gain: 0.03, type: "triangle", attack: 0.05, cut: 900 }));
      if (beat % 8 === 0 || beat % 8 === 5) tone(chord[0] / 2, { at, length: 0.6, gain: 0.09, attack: 0.02 });
      if (beat % 4 === 0) tone(95, { at, length: 0.16, gain: 0.13, to: 45 });
      if (beat % 4 === 2) hiss({ at, length: 0.1, gain: 0.04, freq: 1700, q: 0.6 });
      hiss({ at: at + 0.02, length: 0.03, gain: 0.012, type: "highpass", freq: 6500 });
      if (TUNE[step] && Math.floor(beat / 16) % 2) tone(TUNE[step], { at, length: 0.7, gain: 0.035, attack: 0.02, cut: 1600 });
      if (Math.random() < 0.6) hiss({ at: at + Math.random() * 0.3, length: 0.008, gain: 0.05, type: "highpass", freq: 3000 });
      beat++;
      nextBeat += beat % 2 ? 0.37 : 0.31;
    }
  };

  const birdsong = (gain) => {
    const base = 2300 + Math.random() * 1500;
    const count = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) tone(base * (1 + Math.random() * 0.12), { at: i * 0.13, length: 0.1, gain, to: base * (i % 2 ? 0.82 : 1.25), attack: 0.02 });
  };
  const crickets = (gain) => {
    for (let i = 0; i < 5; i++) tone(4250, { at: i * 0.05, length: 0.04, gain, attack: 0.01 });
  };

  const live = () => ctx?.state === "running" && !muted;

  return {
    wake,
    play: (name, arg) => live() && effects[name]?.(arg),
    // Called every frame: the world outside, louder with the window open, the fire and the record.
    update: (dt, night, open, fire) => {
      if (!live()) return;
      wind.gain.setTargetAtTime(0.012 + open * 0.05, ctx.currentTime, 0.4);
      nextBird -= dt;
      if (nextBird < 0) {
        const loud = 0.006 + open * 0.02;
        if (night > 0.5) crickets(loud * 0.8);
        else birdsong(loud);
        nextBird = night > 0.5 ? 0.55 + Math.random() * 0.5 : 1.4 + Math.random() * 4;
      }
      if (fire > 0 && Math.random() < dt * 9 * fire) hiss({ length: 0.012 + Math.random() * 0.03, gain: (0.03 + Math.random() * 0.09) * fire, freq: 900 + Math.random() * 2600, q: 2.5 });
      if (playing) music();
    },
    // The bow creaks a little at a time as it bends.
    bend: (power) => {
      if (!live() || Math.abs(power - creak) < 0.09) return;
      if (power > creak) hiss({ length: 0.03, gain: 0.08, freq: 500 + power * 700, q: 6 });
      creak = power;
    },
    setPlaying: (on) => {
      playing = on;
      beat = 0;
      nextBeat = (ctx?.currentTime ?? 0) + 0.8;
    },
    isMuted: () => muted,
    setMuted: (on) => {
      muted = on;
      if (master) master.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.03);
      if (!on) nextBeat = Math.max(nextBeat, ctx?.currentTime ?? 0);
      try {
        localStorage.setItem(KEY, on ? "1" : "0");
      } catch {
        // Private windows may refuse storage; the choice then lasts for this visit.
      }
    },
    sleep: (hidden) => {
      if (!ctx) return;
      if (hidden) ctx.suspend();
      else ctx.resume();
    },
    dispose: () => ctx?.close(),
  };
}
