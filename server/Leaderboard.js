import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const MAX_ENTRIES = 20;

/** The best scores of online competitions and endless runs. Kept in a small JSON file. */
export class Leaderboard {
  constructor(file) {
    this.file = file;
    this.entries = [];
  }

  async load() {
    try {
      const saved = JSON.parse(await readFile(this.file, 'utf8'));
      if (Array.isArray(saved)) this.entries = saved.slice(0, MAX_ENTRIES);
    } catch {
      // First start: there is no file yet.
    }
  }

  /** Add the result of a round. */
  record(mode, ranking) {
    const day = new Date().toISOString().slice(0, 10);
    for (const { name, characterId, points } of ranking) {
      if (points > 0) this.entries.push({ name, characterId, points, mode, day });
    }
    this.entries.sort((a, b) => b.points - a.points);
    this.entries.length = Math.min(this.entries.length, MAX_ENTRIES);
    this.#save();
  }

  async #save() {
    try {
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(this.file, JSON.stringify(this.entries, null, 2));
    } catch (error) {
      console.warn('The leaderboard could not be saved:', error.message);
    }
  }
}
