import { STORY_MISSIONS } from '../../../shared/missions/index.js';

const KEY = 'office-mayhem';
const EMPTY = {
  name: '',
  characterId: 'aman',
  stars: {},
  bestEndless: 0,
  totalPoints: 0,
  seenHelp: false,
  knowsHammer: false,
  settings: { quality: 'auto', effectsVolume: 0.8, voiceVolume: 0.7, musicVolume: 0.5, sensitivity: 1, invertCamera: false, cameraDrift: true, showNames: true, prankScenes: true },
};

/** Remembers progress and settings in this browser. The game also works when that is not allowed. */
export class SaveManager {
  constructor() {
    this.data = structuredClone(EMPTY);
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      Object.assign(this.data, saved, { settings: { ...EMPTY.settings, ...saved.settings } });
    } catch {
      // Private browsing, or nothing useful saved.
    }
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Storage is full or blocked: progress lasts until the page is closed.
    }
  }

  get settings() { return this.data.settings; }

  set(values) {
    Object.assign(this.data, values);
    this.save();
  }

  setSetting(name, value) {
    this.data.settings[name] = value;
    this.save();
  }

  // ---- Progress -------------------------------------------------------------------------------

  starsFor(missionId) { return this.data.stars[missionId] ?? 0; }
  get totalStars() { return Object.values(this.data.stars).reduce((sum, stars) => sum + stars, 0); }

  recordMission(missionId, { stars, total }) {
    this.data.stars[missionId] = Math.max(this.starsFor(missionId), stars);
    this.data.totalPoints += total;
    this.save();
  }

  recordEndless(seconds) {
    const isBest = seconds > this.data.bestEndless;
    if (isBest) this.set({ bestEndless: seconds });
    return isBest;
  }

  /** Story missions open one after another. What was finished once stays open, also when new missions are added before it. */
  isStoryOpen(missionId) {
    const index = STORY_MISSIONS.indexOf(missionId);
    return index <= 0 || this.starsFor(missionId) > 0 || this.starsFor(STORY_MISSIONS[index - 1]) > 0;
  }

  nextStoryMission(after = null) {
    if (after) return STORY_MISSIONS[STORY_MISSIONS.indexOf(after) + 1] ?? null;
    return STORY_MISSIONS.find((id) => this.starsFor(id) === 0) ?? STORY_MISSIONS[0];
  }
}
