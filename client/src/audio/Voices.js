import { PAUSE, STRANGER, clipName, fill, phrasesOf } from '../../../shared/speech.js';

/** At most this many people can be heard at the same time. The quietest one is left out. */
const MAX_SPEAKERS = 5;
/** When a recording is not there after this time, the moment has passed. Seconds. */
const TOO_LATE = 1.6;
/** How far away somebody can be heard, in metres. */
const REACH = 11;
const LOUD_REACH = 21;
const LOUD_MOODS = new Set(['angry', 'shout', 'scared', 'surprised']);

/** Lets people speak: finds the recordings of a line and plays them where the person stands. */
export class Voices {
  /**
   * @param {object} parts
   *   context   the AudioContext
   *   library   VoiceLibrary
   *   channel   where all voices go
   *   place     (position, reach) => { volume, side } or null when it is too far away
   */
  constructor({ context, library, channel, place }) {
    this.context = context;
    this.library = library;
    this.channel = channel;
    this.place = place;
    /** person id → what they are saying */
    this.speaking = new Map();
  }

  get isQuiet() { return this.speaking.size === 0; }

  /**
   * @param {{id:string, x:number, z:number}} person   who speaks. The voice follows them around.
   * @param {{voice:string, pace:number}} cast         from cast.js
   * @param {{line:string, words:object, mood:string}} speech
   * @returns {Promise<number>} seconds, as soon as it can be heard. 0 when it cannot.
   */
  async say(person, { voice, pace }, { line, words, mood }) {
    const reach = LOUD_MOODS.has(mood) ? LOUD_REACH : REACH;
    const { context } = this;
    if (!this.place(person, reach)) return 0;
    const startedAt = context.currentTime;
    const sounds = await this.#load(voice, line, words);
    const place = this.place(person, reach);
    if (sounds.length === 0 || !place || context.currentTime - startedAt > TOO_LATE || !this.#makeRoom(person.id, place.volume)) return 0;

    const gain = context.createGain();
    const pan = context.createStereoPanner?.() ?? null;
    gain.gain.value = place.volume;
    if (pan) { pan.pan.value = place.side; gain.connect(pan).connect(this.channel); } else gain.connect(this.channel);
    const { sources, seconds } = this.#play(sounds, pace, gain);
    this.speaking.set(person.id, { person, reach, gain, pan, sources, until: context.currentTime + seconds });
    return seconds;
  }

  /** From the loudspeaker in the ceiling: everywhere the same, and a little tinny. */
  async announce({ voice, pace }, line) {
    const sounds = await this.#load(voice, line);
    const { context } = this;
    const speaker = context.createBiquadFilter();
    Object.assign(speaker, { type: 'bandpass' });
    speaker.frequency.value = 1500;
    speaker.Q.value = 0.55;
    const [loudness, echo, echoLevel] = [context.createGain(), context.createDelay(0.5), context.createGain()];
    loudness.gain.value = 1.15;
    echo.delayTime.value = 0.11;
    echoLevel.gain.value = 0.3;
    speaker.connect(loudness).connect(this.channel);
    loudness.connect(echo).connect(echoLevel).connect(this.channel);
    this.#play(sounds, pace, speaker);
  }

  /** Load lines that will probably be needed soon, so that they come without delay. */
  prepare({ voice }, lines, words = {}) {
    for (const line of lines) this.#load(voice, line, words);
  }

  /** Voices move with the people they belong to. */
  update() {
    const now = this.context.currentTime;
    for (const [id, { person, reach, gain, pan, until }] of this.speaking) {
      if (now > until) { this.speaking.delete(id); continue; }
      const place = this.place(person, reach);
      gain.gain.setTargetAtTime(place?.volume ?? 0, now, 0.08);
      if (place) pan?.pan.setTargetAtTime(place.side, now, 0.08);
    }
  }

  #load(voice, line, words = {}) {
    const clips = phrasesOf(line).map((phrase) => this.#clipFor(voice, phrase, words)).filter(Boolean);
    return Promise.all(clips.map((clip) => this.library.load(this.context, voice, clip))).then((sounds) => sounds.filter(Boolean));
  }

  /** The best recording of a phrase: with the name when it is known, otherwise "You there!". */
  #clipFor(voice, phrase, words) {
    const name = String(words.name ?? '').replace(/[^\p{L}\s]/gu, ' ').trim();
    return [name, name.split(/\s+/)[0], STRANGER]
      .map((candidate) => clipName(fill(phrase, { ...words, name: candidate })))
      .find((clip) => this.library.has(voice, clip));
  }

  #play(sounds, pace, output) {
    const start = this.context.currentTime + 0.01;
    let at = start;
    const sources = sounds.map((buffer) => {
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = pace;
      source.connect(output);
      source.start(at);
      at += buffer.duration / pace + PAUSE.phrases;
      return source;
    });
    return { sources, seconds: at - start };
  }

  /** Nobody says two things at once, and not everybody speaks at the same time. */
  #makeRoom(id, volume) {
    if (this.speaking.has(id)) this.#silence(id);
    if (this.speaking.size < MAX_SPEAKERS) return true;
    const [quietest, { gain }] = [...this.speaking].reduce((a, b) => (a[1].gain.gain.value < b[1].gain.gain.value ? a : b));
    if (gain.gain.value > volume) return false;
    this.#silence(quietest);
    return true;
  }

  #silence(id) {
    const { gain, sources } = this.speaking.get(id);
    const now = this.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.03);
    for (const source of sources) source.stop(now + 0.15);
    this.speaking.delete(id);
  }
}
