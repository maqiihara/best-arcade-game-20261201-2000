// Tiny synthesised sound effects: no audio files, just the Web Audio oscillator, created on the
// first user gesture (browsers block audio before one). Every call is guarded, so a browser
// without audio simply stays silent.

export function createSound() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** Unlock the audio context from a user gesture (start click / key press). */
  function unlock() {
    const audio = ensure();
    if (audio !== null && audio.state === 'suspended') {
      audio.resume().catch(() => {});
    }
  }

  function blip(frequency, duration, type, volume, slideTo) {
    const audio = ensure();
    if (audio === null) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
      if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + duration);
    } catch {
      // A closed or busy context: silence is fine.
    }
  }

  return {
    unlock,
    /** A bright rising chirp when a shard is gathered; higher with the combo. */
    shard(combo) {
      blip(520 + Math.min(combo, 8) * 60, 0.12, 'sine', 0.16, 880 + Math.min(combo, 8) * 60);
    },
    /** A low thud when a comet hits. */
    hit() {
      blip(160, 0.3, 'sawtooth', 0.2, 55);
    },
    /** A short arpeggio when a wave clears. */
    wave() {
      blip(523, 0.1, 'triangle', 0.14);
      setTimeout(() => blip(659, 0.1, 'triangle', 0.14), 90);
      setTimeout(() => blip(784, 0.16, 'triangle', 0.14), 180);
    },
    /** A soft whoosh when the flare fires. */
    flare() {
      blip(300, 0.25, 'sine', 0.12, 1200);
    },
  };
}
