const TEMPO = 112;
const STEP = 60 / TEMPO / 4;
const LOOK_AHEAD = 0.18;

/** Semitones from A. Two bars of tiptoeing bass, and what the plucked strings answer. */
const BASS = [0, null, null, 3, null, null, 5, null, 6, null, 5, null, 3, null, null, -2, 0, null, null, 3, null, null, 5, null, 8, null, 7, null, 3, null, 2, null];
const PLUCK = [null, null, 12, null, null, 15, null, null, null, null, 17, null, 15, null, null, null, null, null, 12, null, null, 15, null, 19, null, null, 18, null, 17, null, 15, null];
const CHORDS = [[0, 3, 7], [5, 8, 12], [0, 3, 7], [7, 10, 14]];

/** A small endless tune. It gets busier while the boss is looking for somebody. */
export class Music {
  constructor(synth, output) {
    this.synth = synth;
    this.output = output;
    this.step = 0;
    this.nextAt = 0;
    this.tension = 0;
    this.isPlaying = false;
  }

  setPlaying(value) {
    this.isPlaying = value;
    this.nextAt = this.synth.context.currentTime + 0.1;
  }

  update() {
    if (!this.isPlaying) return;
    const { currentTime } = this.synth.context;
    if (this.nextAt < currentTime - 0.5) this.nextAt = currentTime + 0.05;
    while (this.nextAt < currentTime + LOOK_AHEAD) {
      this.#playStep(this.step, this.nextAt);
      // A light swing makes it sound like sneaking.
      this.nextAt += STEP * (this.step % 2 ? 0.86 : 1.14);
      this.step = (this.step + 1) % 128;
    }
  }

  #playStep(step, at) {
    const { synth, output, tension } = this;
    const pitch = (semitones, base = 110) => base * 2 ** (semitones / 12);
    const bar = step % 32;
    const chord = CHORDS[Math.floor(step / 32)];
    const shift = chord[0];
    const bass = BASS[bar];
    if (bass !== null) synth.tone(output, { from: pitch(bass + shift, 55), length: 0.24, volume: 0.42, type: 'triangle', at });
    const pluck = PLUCK[bar];
    if (pluck !== null && (step >= 32 || tension > 0.4)) synth.tone(output, { from: pitch(pluck + shift, 220), length: 0.16, volume: 0.13, type: 'triangle', attack: 0.002, at });
    if (bar % 8 === 4) for (const note of chord) synth.tone(output, { from: pitch(note, 220), length: 0.1, volume: 0.045, type: 'triangle', attack: 0.002, at });
    if (bar % 4 === 2) synth.noise(output, { filter: 'highpass', from: 6500, length: 0.03, volume: 0.05, at });
    if (tension > 0.4) {
      if (bar % 4 === 0) synth.tone(output, { from: 115, to: 48, length: 0.12, volume: 0.4, at });
      if (bar % 2 === 0) synth.tone(output, { from: pitch(12 + shift, 220) * (bar % 4 ? 1.06 : 1), length: 0.07, volume: 0.05, type: 'square', at });
    }
  }
}
