/** Recordings that stay ready to be played again. Older ones are loaded once more when needed. */
const KEPT = 60;

/**
 * The recorded phrases of all voices, loaded when they are needed.
 *
 * `index.json` in the voices folder lists them: voice → clip → seconds. Each clip is a file of its
 * own, for example boss/is-the-report-done.mp3. In the one-file version of the game all clips of a
 * voice are in one file, and the index says where each of them is: [seconds, first byte, last byte].
 */
export class VoiceLibrary {
  /** @param {string[]} folders  places to look for the recordings. The first one that has them is used. */
  constructor(folders) {
    this.folders = folders;
    this.folder = null;
    this.index = {};
    /** 'boss/is-the-report-done' → Promise<AudioBuffer|null> */
    this.clips = new Map();
    /** voice → Promise<ArrayBuffer>, in the one-file version */
    this.packs = new Map();
  }

  async open() {
    for (const folder of this.folders) {
      try {
        const answer = await fetch(`${folder}index.json`);
        if (!answer.ok) continue;
        this.index = await answer.json();
        this.folder = folder;
        return;
      } catch { /* Not here, or no connection. Try the next place. */ }
    }
  }

  has(voice, clip) { return this.index[voice]?.[clip] !== undefined; }

  /** @returns {Promise<AudioBuffer|null>} null when it cannot be loaded */
  load(context, voice, clip) {
    const key = `${voice}/${clip}`;
    const known = this.clips.get(key);
    // Put it at the end of the list, so that it is kept longer.
    this.clips.delete(key);
    const sound = known ?? this.#bytesOf(voice, clip).then((bytes) => context.decodeAudioData(bytes)).catch(() => { this.clips.delete(key); return null; });
    this.clips.set(key, sound);
    if (this.clips.size > KEPT) this.clips.delete(this.clips.keys().next().value);
    return sound;
  }

  async #bytesOf(voice, clip) {
    const place = this.index[voice][clip];
    if (!Array.isArray(place)) return this.#fetchBytes(`${voice}/${clip}.mp3`);
    if (!this.packs.has(voice)) this.packs.set(voice, this.#fetchBytes(`${voice}.mp3`));
    const [, from, to] = place;
    return (await this.packs.get(voice)).slice(from, to);
  }

  async #fetchBytes(file) {
    const answer = await fetch(this.folder + file);
    if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
    return answer.arrayBuffer();
  }
}
