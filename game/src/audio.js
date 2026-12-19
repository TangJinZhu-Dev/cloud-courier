// Synthesised sound only: every sound is built with WebAudio oscillators and filtered
// noise, so the game ships no audio files at all.

/** Engine note frequencies for the little landing jingle. */
const JINGLE = [523.25, 659.25, 783.99, 1046.5];

export function createAudio() {
  let context = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let started = false;

  /** Build the graph on the first user gesture (browsers block audio before that). */
  function ensure() {
    if (started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);

      // Engine: a low sawtooth plus a sine an octave up, through a low-pass filter.
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = context.createOscillator();
      engineOsc2.type = 'sine';
      engineOsc2.frequency.value = 110;
      engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();

      // Wind: looped white noise through a band-pass filter, gain follows airspeed.
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      windSource = context.createBufferSource();
      windSource.buffer = buffer;
      windSource.loop = true;
      windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 500;
      windFilter.Q.value = 0.6;
      windGain = context.createGain();
      windGain.gain.value = 0;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();

      started = true;
    } catch {
      // No audio on this browser: the game plays silent.
      started = false;
    }
  }

  /** A short sine blip; `when` is an offset in seconds from now. */
  function blip(freq, when, duration, volume) {
    if (!started) return;
    const t = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  return {
    ensure,
    /** Engine hum and wind follow throttle (0..1) and speed (m/s). */
    setFlight(throttle, speed, flying) {
      if (!started) return;
      const t = context.currentTime;
      const rpm = 50 + throttle * 90 + speed * 0.6;
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.1);
      engineOsc2.frequency.setTargetAtTime(rpm * 2, t, 0.1);
      engineFilter.frequency.setTargetAtTime(280 + throttle * 700, t, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.15);
      windFilter.frequency.setTargetAtTime(300 + speed * 14, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.12, speed * 0.0016) : 0, t, 0.2);
    },
    /** Two-note chime for flying through a ring. */
    ring() {
      blip(880, 0, 0.35, 0.25);
      blip(1318.5, 0.09, 0.5, 0.22);
    },
    /** Low warning beep (fuel, hull, stall). */
    warn() {
      blip(220, 0, 0.18, 0.2);
      blip(220, 0.22, 0.18, 0.2);
    },
    /** A dull thud for a hard hit. */
    thud() {
      if (!started) return;
      const t = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.35);
    },
    /** Little ascending jingle for a landing / mission complete. */
    jingle() {
      JINGLE.forEach((freq, i) => blip(freq, i * 0.11, 0.4, 0.22));
    },
  };
}
