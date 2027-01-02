import { clamp } from '../../../shared/geometry.js';
import { Synth } from './Synth.js';
import { Music } from './Music.js';
import { SOUNDS } from './sounds.js';
import { VoiceLibrary } from './VoiceLibrary.js';
import { Voices } from './Voices.js';

/** The music steps back a little while somebody speaks. */
const MUSIC_UNDER_VOICES = 0.45;
/** Where the recorded voices are. index.html says it, because the one-file version keeps them elsewhere. */
const voiceFolders = () => (document.querySelector('meta[name="voices"]')?.content ?? '').split(' ').filter(Boolean).map((folder) => new URL(folder, document.baseURI).href);

/** Plays all sounds, voices and music, louder or softer depending on where they happen. */
export class AudioManager {
  constructor({ collision, settings }) {
    this.collision = collision;
    this.settings = settings;
    this.context = null;
    this.listener = { x: 0, z: 0, yaw: 0 };
    this.ambienceIn = 1;
    this.library = new VoiceLibrary(voiceFolders());
    this.library.open();
    // Browsers only allow sound after the first tap or key press.
    const unlock = () => this.#start();
    for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, unlock, { passive: true });
  }

  #start() {
    if (!this.context) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      this.context = new Context();
      this.synth = new Synth(this.context);
      this.master = this.context.createDynamicsCompressor();
      this.master.connect(this.context.destination);
      this.channels = Object.fromEntries(['effects', 'voices', 'music'].map((name) => {
        const gain = this.context.createGain();
        gain.connect(this.master);
        return [name, gain];
      }));
      this.air = this.synth.hum(this.channels.effects, 240, 0.05);
      this.music = new Music(this.synth, this.channels.music);
      this.music.setPlaying(true);
      this.voices = new Voices({ context: this.context, library: this.library, channel: this.channels.voices, place: (position, reach) => this.#placement(position, reach) });
      this.applySettings();
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  applySettings() {
    if (!this.context) return;
    const { effectsVolume, voiceVolume, musicVolume } = this.settings;
    this.channels.effects.gain.value = effectsVolume * 0.9;
    this.channels.voices.gain.value = voiceVolume * 1.5;
    this.channels.music.gain.value = musicVolume * 0.42;
  }

  /** How loud and from which side something at a place sounds. Null when it is too far away. */
  #placement(position, reach) {
    const dx = position.x - this.listener.x;
    const dz = position.z - this.listener.z;
    const gap = Math.hypot(dx, dz);
    if (gap > reach) return null;
    const walls = gap > 2 ? this.collision.wallsBetween(this.listener, position) : 0;
    const volume = (1 - gap / reach) ** 1.5 * 0.72 ** Math.min(4, walls);
    // Right of the camera is (-cos yaw, sin yaw).
    const side = gap < 0.3 ? 0 : (-Math.cos(this.listener.yaw) * dx + Math.sin(this.listener.yaw) * dz) / gap;
    return volume < 0.02 ? null : { volume, side: side * Math.min(0.75, gap / 5) };
  }

  #output(channel, { volume, side }) {
    const gain = this.context.createGain();
    gain.gain.value = volume;
    if (this.context.createStereoPanner && Math.abs(side) > 0.05) {
      const pan = this.context.createStereoPanner();
      pan.pan.value = clamp(side, -1, 1);
      gain.connect(pan).connect(channel);
    } else {
      gain.connect(channel);
    }
    return gain;
  }

  get isReady() { return this.context?.state === 'running'; }

  /** @param {{x:number,z:number}} [position]  leave out for interface sounds */
  play(name, position = null) {
    const sound = SOUNDS[name];
    if (!sound || !this.isReady) return;
    const placement = position ? this.#placement(position, sound.reach ?? 14) : { volume: 1, side: 0 };
    if (placement) sound.play(this.synth, this.#output(this.channels.effects, placement));
  }

  /**
   * Somebody says a line.
   * @returns {Promise<number>} seconds, as soon as it can be heard. 0 when it cannot.
   */
  async speak(person, cast, speech) {
    return this.isReady ? this.voices.say(person, cast, speech) : 0;
  }

  announce(cast, line) { if (this.isReady) this.voices.announce(cast, line); }

  /** Load the voices for something that is about to happen. */
  prepareVoice(cast, lines, words) { if (this.isReady) this.voices.prepare(cast, lines, words); }

  /** Quiet life in the background: typing hands and the air conditioning. */
  update(dt, { listener, people, tension }) {
    this.listener = listener;
    if (!this.isReady) return;
    this.music.tension = tension;
    this.music.update();
    this.voices.update();
    this.channels.music.gain.setTargetAtTime(this.settings.musicVolume * 0.42 * (this.voices.isQuiet ? 1 : MUSIC_UNDER_VOICES), this.context.currentTime, 0.25);
    this.ambienceIn -= dt;
    if (this.ambienceIn > 0) return;
    this.ambienceIn = 0.25 + Math.random() * 0.3;
    const typing = [...people].filter((person) => person.anim === 'type' && Math.hypot(person.x - listener.x, person.z - listener.z) < 7);
    if (typing.length > 0) this.play('keyboard', typing[Math.floor(Math.random() * typing.length)]);
  }
}
