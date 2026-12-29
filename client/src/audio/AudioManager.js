import { clamp } from '../../../shared/geometry.js';
import { Synth } from './Synth.js';
import { Music } from './Music.js';
import { SOUNDS } from './sounds.js';

/** Voice pitch of every character, in hertz. */
const VOICES = {
  boss: 98, peon: 128, hr: 208, arvind: 122, pinky: 262, bunty: 104, kavya: 236, harish: 92, joy: 138, nitin: 178, usha: 188, rehan: 118, tara: 274,
  aman: 146, zoya: 232, dev: 132, meera: 218, kabir: 108, nisha: 258, sam: 126, riya: 224,
};

/** Plays all sounds, voices and music, louder or softer depending on where they happen. */
export class AudioManager {
  constructor({ collision, settings }) {
    this.collision = collision;
    this.settings = settings;
    this.context = null;
    this.listener = { x: 0, z: 0, yaw: 0 };
    this.ambienceIn = 1;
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
      this.applySettings();
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  applySettings() {
    if (!this.context) return;
    const { effectsVolume, voiceVolume, musicVolume } = this.settings;
    this.channels.effects.gain.value = effectsVolume * 0.9;
    this.channels.voices.gain.value = voiceVolume * 0.8;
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

  /** Nonsense words that match the length and mood of a line. */
  speak(profileId, text, position, mood) {
    if (!this.isReady) return;
    const placement = this.#placement(position, mood === 'angry' || mood === 'shout' ? 20 : 11);
    if (!placement) return;
    const out = this.#output(this.channels.voices, placement);
    const base = (VOICES[profileId] ?? 150) * (mood === 'angry' ? 1.18 : mood === 'scared' || mood === 'surprised' ? 1.32 : 1);
    const pace = mood === 'angry' ? 0.095 : mood === 'suspicious' ? 0.15 : 0.115;
    const count = clamp(Math.round(text.length / 4.2), 2, 17);
    let at = this.context.currentTime + 0.02;
    for (let i = 0; i < count; i++) {
      const letter = text.charCodeAt((i * 4) % text.length);
      const isEnd = i === count - 1;
      const lift = isEnd && text.includes('?') ? 1.35 : isEnd ? 0.86 : 1 + ((letter % 7) - 3) * 0.035;
      this.synth.syllable(out, { pitch: base * lift, length: pace * 0.86, volume: 0.2, vowel: letter, at });
      at += pace * (letter % 5 === 0 ? 1.7 : 1);
    }
  }

  /** Quiet life in the background: typing hands and the air conditioning. */
  update(dt, { listener, people, tension }) {
    this.listener = listener;
    if (!this.isReady) return;
    this.music.tension = tension;
    this.music.update();
    this.ambienceIn -= dt;
    if (this.ambienceIn > 0) return;
    this.ambienceIn = 0.25 + Math.random() * 0.3;
    const typing = [...people].filter((person) => person.anim === 'type' && Math.hypot(person.x - listener.x, person.z - listener.z) < 7);
    if (typing.length > 0) this.play('keyboard', typing[Math.floor(Math.random() * typing.length)]);
  }
}
