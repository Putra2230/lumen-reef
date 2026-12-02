// Synthesised sound effects — WebAudio oscillators only, no audio files.
// The context is created lazily on the first user gesture so browsers that
// block autoplay never throw; everything is a no-op while muted.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, kind, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const now = ac.currentTime;
      osc.type = kind;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  function startMusic() {
    if (musicTimer || muted) return;
    const bass = [55, 0, 65.41, 0, 49, 0, 58.27, 0];
    musicTimer = setInterval(() => {
      if (muted) return;
      const note = bass[musicStep % bass.length];
      musicStep += 1;
      if (note) tone(note, 0.42, 'triangle', 0.05);
    }, 300);
  }

  return {
    unlock() {
      ensure();
      startMusic();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (!muted) startMusic();
      return muted;
    },
    shoot() {
      tone(920, 0.07, 'square', 0.045, 320);
    },
    kill() {
      tone(340, 0.14, 'sawtooth', 0.07, 90);
    },
    graze() {
      tone(1500, 0.06, 'sine', 0.05, 2100);
    },
    hurt() {
      tone(180, 0.3, 'sawtooth', 0.12, 55);
    },
    powerup() {
      tone(520, 0.1, 'sine', 0.08, 780);
      setTimeout(() => tone(780, 0.12, 'sine', 0.08, 1180), 70);
    },
    wave() {
      tone(392, 0.16, 'triangle', 0.09);
      setTimeout(() => tone(587, 0.2, 'triangle', 0.09), 130);
    },
    over() {
      tone(330, 0.25, 'triangle', 0.1, 220);
      setTimeout(() => tone(220, 0.4, 'triangle', 0.1, 110), 220);
    },
  };
}
