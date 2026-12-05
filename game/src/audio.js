// WebAudio bleeps only — no audio files, no network. Every sound in the
// feedback table is one named function; all of them are silent when muted
// or before the first user gesture (browsers block audio until then).
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, startIn, duration, type = 'sine', volume = 0.12) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime + startIn;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    // Valid mutation: two-note chime, E5 -> A5.
    chime() { tone(659.25, 0, 0.09); tone(880, 0.08, 0.12); },
    // Valid + golden letter: the chime plus a higher third note.
    goldChime() { tone(659.25, 0, 0.09); tone(880, 0.08, 0.1); tone(1108.7, 0.16, 0.16); },
    // Streak milestone: a rising three-note arpeggio.
    arpeggio() { tone(523.25, 0, 0.09); tone(659.25, 0.08, 0.09); tone(783.99, 0.16, 0.14); },
    // Invalid attempt: a low square-wave buzz.
    buzz() { tone(110, 0, 0.16, 'square', 0.08); },
    // Fuse at 10 s or below: one soft tick per second.
    tick() { tone(1000, 0, 0.03, 'sine', 0.05); },
    // Hint: one soft pluck.
    pluck() { tone(392, 0, 0.12, 'triangle', 0.1); },
    // Skip: a short noise-free whoosh (a fast falling sine sweep).
    whoosh() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(900, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.2);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    },
    // Round end: a descending three-note phrase.
    endPhrase() { tone(523.25, 0, 0.14); tone(415.3, 0.14, 0.14); tone(311.13, 0.28, 0.22); },
    // A dull click for a button that cannot do anything.
    dullClick() { tone(180, 0, 0.05, 'square', 0.05); },
  };
}
