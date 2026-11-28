// Sound, all synthesized with WebAudio: a little folk band (plucked melody, bass,
// hat) that changes with the stage, plus one-shot effects for everything the
// turkey does. No audio files, no network. The context is created lazily on the
// first user gesture (browsers block audio before that) and everything is a
// no-op until then, so ?shot= scenes and headless runs stay silent and safe.
const BPM = 132;
const STEP_SECONDS = 60 / BPM / 2;

// Pentatonic folk melodies, 16 steps each. 0 = rest. Frequencies are MIDI notes.
// Dawn: bright major; dusk: wistful minor; night: driving, a little faster feel.
const MELODIES = [
  [72, 0, 76, 79, 76, 0, 74, 0, 72, 0, 74, 76, 79, 76, 74, 72],
  [69, 0, 72, 76, 72, 0, 71, 0, 69, 0, 67, 69, 72, 71, 69, 67],
  [72, 76, 0, 79, 0, 76, 74, 0, 72, 74, 76, 0, 79, 76, 74, 72],
];
const BASS = [
  [48, 0, 0, 0, 55, 0, 0, 0, 53, 0, 0, 0, 55, 0, 52, 0],
  [45, 0, 0, 0, 52, 0, 0, 0, 48, 0, 0, 0, 50, 0, 47, 0],
  [48, 0, 48, 0, 55, 0, 55, 0, 53, 0, 53, 0, 55, 0, 52, 0],
];

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;
  let stage = 0;
  let stepIndex = 0;
  let nextStepTime = 0;
  let noiseBuffer = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.32;
      musicGain.connect(master);
      sfxGain = context.createGain();
      sfxGain.gain.value = 0.9;
      sfxGain.connect(master);
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      nextStepTime = context.currentTime + 0.1;
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function tone(freq, when, duration, type, volume, destination) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function sweep(from, to, when, duration, type, volume, destination) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function noise(when, duration, volume, filterFreq, destination) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(when);
    source.stop(when + duration + 0.05);
  }

  /** One scheduler tick: schedule the next melody/bass/hat step if it is due. */
  function musicTick() {
    if (!context) return;
    while (nextStepTime < context.currentTime + 0.12) {
      const when = nextStepTime;
      const melody = MELODIES[stage % MELODIES.length];
      const bass = BASS[stage % BASS.length];
      const note = melody[stepIndex % 16];
      if (note) {
        tone(midiToFreq(note), when, STEP_SECONDS * 1.8, 'triangle', 0.5, musicGain);
        tone(midiToFreq(note + 12), when, STEP_SECONDS * 0.9, 'sine', 0.12, musicGain);
      }
      const low = bass[stepIndex % 16];
      if (low) tone(midiToFreq(low), when, STEP_SECONDS * 2.2, 'sine', 0.55, musicGain);
      if (stepIndex % 4 === 2) noise(when, 0.03, 0.1, 8000, musicGain);
      stepIndex += 1;
      nextStepTime += STEP_SECONDS;
    }
  }

  function sfx(fn) {
    if (!ensure()) return;
    try {
      fn(context.currentTime);
    } catch {
      // A sound failing must never break the game.
    }
  }

  return {
    ensure,
    muted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.9;
    },
    setStage(index) {
      stage = index;
    },
    /** Call every frame while playing; advances the folk band. */
    update() {
      if (context && !muted) musicTick();
    },
    jump() {
      sfx((t) => sweep(320, 640, t, 0.16, 'sine', 0.5, sfxGain));
    },
    doubleJump() {
      sfx((t) => {
        sweep(420, 840, t, 0.14, 'sine', 0.45, sfxGain);
        noise(t, 0.08, 0.12, 3000, sfxGain);
      });
    },
    land() {
      sfx((t) => {
        tone(90, t, 0.1, 'sine', 0.5, sfxGain);
        noise(t, 0.06, 0.15, 500, sfxGain);
      });
    },
    slide() {
      sfx((t) => noise(t, 0.22, 0.25, 1400, sfxGain));
    },
    pickup() {
      sfx((t) => {
        tone(880, t, 0.12, 'triangle', 0.4, sfxGain);
        tone(1318, t + 0.07, 0.16, 'triangle', 0.4, sfxGain);
      });
    },
    golden() {
      sfx((t) => {
        [880, 1108, 1318, 1760].forEach((f, i) => tone(f, t + i * 0.06, 0.18, 'triangle', 0.4, sfxGain));
      });
    },
    nearMiss() {
      sfx((t) => sweep(1400, 500, t, 0.18, 'sine', 0.3, sfxGain));
    },
    hit() {
      sfx((t) => {
        tone(110, t, 0.22, 'sawtooth', 0.5, sfxGain);
        noise(t, 0.2, 0.4, 300, sfxGain);
      });
    },
    caught() {
      sfx((t) => {
        [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.14, 0.22, 'sawtooth', 0.35, sfxGain));
      });
    },
    telegraph() {
      sfx((t) => {
        tone(1568, t, 0.09, 'square', 0.22, sfxGain);
        tone(1568, t + 0.12, 0.09, 'square', 0.22, sfxGain);
      });
    },
    lunge() {
      sfx((t) => sweep(900, 180, t, 0.22, 'sawtooth', 0.3, sfxGain));
    },
    gate() {
      sfx((t) => {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.3, 'triangle', 0.45, sfxGain));
      });
    },
    escaped() {
      sfx((t) => {
        [523, 659, 784, 1047, 1318, 1568].forEach((f, i) => tone(f, t + i * 0.11, 0.32, 'triangle', 0.45, sfxGain));
      });
    },
    stageChange() {
      sfx((t) => {
        tone(784, t, 0.14, 'triangle', 0.4, sfxGain);
        tone(988, t + 0.1, 0.2, 'triangle', 0.4, sfxGain);
      });
    },
    heart() {
      sfx((t) => {
        tone(523, t, 0.2, 'sine', 0.4, sfxGain);
        tone(784, t + 0.08, 0.28, 'sine', 0.4, sfxGain);
      });
    },
    hide() {
      sfx((t) => noise(t, 0.15, 0.18, 900, sfxGain));
    },
    feather() {
      sfx((t) => sweep(600, 1500, t, 0.25, 'sine', 0.3, sfxGain));
    },
    chili() {
      sfx((t) => sweep(200, 1200, t, 0.2, 'sawtooth', 0.25, sfxGain));
    },
  };
}
