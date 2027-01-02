/**
 * Building blocks for sounds. Nothing is downloaded: every sound is made of oscillators and noise.
 * All functions take a destination and a start time, and clean up after themselves.
 */
export class Synth {
  constructor(context) {
    this.context = context;
    const length = context.sampleRate * 2;
    this.noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Loudness curve: quick rise, then fade out. */
  #envelope(target, at, volume, attack, length) {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.01, length));
    gain.connect(target);
    return gain;
  }

  /**
   * One note.
   * @param {object} options { from, to, length, volume, type, attack, vibrato: [speed, depth], delay }
   */
  tone(target, { from, to = from, length = 0.2, volume = 0.3, type = 'sine', attack = 0.005, vibrato = null, delay = 0, at = null }) {
    const start = (at ?? this.context.currentTime) + delay;
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, from), start);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
    if (vibrato) {
      const [speed, depth] = vibrato;
      const wobble = this.context.createOscillator();
      const amount = this.context.createGain();
      wobble.frequency.value = speed;
      amount.gain.value = depth;
      wobble.connect(amount).connect(oscillator.frequency);
      wobble.start(start);
      wobble.stop(start + length + 0.05);
    }
    oscillator.connect(this.#envelope(target, start, volume, attack, length));
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  }

  /** Filtered noise, for clicks, steam, splashes and paper. */
  noise(target, { length = 0.2, volume = 0.3, filter = 'bandpass', from = 1200, to = from, quality = 1, attack = 0.004, delay = 0, at = null }) {
    const start = (at ?? this.context.currentTime) + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const shape = this.context.createBiquadFilter();
    shape.type = filter;
    shape.Q.value = quality;
    shape.frequency.setValueAtTime(from, start);
    if (to !== from) shape.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + length);
    source.connect(shape).connect(this.#envelope(target, start, volume, attack, length));
    source.start(start, Math.random());
    source.stop(start + length + 0.05);
  }

  /** Endless soft noise, for the air conditioning. */
  hum(target, frequency, volume) {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(target);
    source.start();
    return { gain, filter };
  }
}
