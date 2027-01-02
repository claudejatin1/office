import { SCREENS } from './screens.js';
import { Hud } from './Hud.js';
import { Labels } from './Labels.js';
import { MiniGames } from './MiniGames.js';
import { PrankShow } from './PrankShow.js';

/** Shows menus, the display during the game, and everything above people's heads. */
export class UIManager {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('screens');
    this.trail = [];
    this.hud = new Hud(document.getElementById('hud'), game);
    this.labels = new Labels(document.getElementById('labels'), game);
    this.miniGames = new MiniGames(document.getElementById('hud'), game);
    this.show = new PrankShow(document.getElementById('show'), game);
    this.root.addEventListener('click', (event) => { if (event.target.closest('button')) game.audio.play('uiClick'); });
  }

  get isOpen() { return this.trail.length > 0; }
  get current() { return this.trail.at(-1)?.name ?? null; }

  #show() {
    const top = this.trail.at(-1);
    // Coming back to a screen, or drawing it again, must not lose the place somebody has scrolled to.
    const before = this.root.querySelector('.folder-body')?.scrollTop ?? 0;
    if (this.shown) this.shown.scrolledTo = before;
    this.root.replaceChildren(...(top ? [SCREENS[top.name]({ game: this.game, ui: this }, top.options)] : []));
    this.shown = top ?? null;
    this.game.onScreenChange();
    this.root.querySelector('.folder-body')?.scrollTo(0, top.scrolledTo ?? 0);
  }

  /** Open a screen on top of the current one. */
  open(name, options = {}) {
    this.trail.push({ name, options });
    this.#show();
  }

  replace(name, options = {}) {
    this.trail.pop();
    this.open(name, options);
  }

  back() {
    this.trail.pop();
    this.#show();
  }

  closeAll() {
    this.trail = [];
    this.#show();
  }

  /** Start again with only this screen. */
  goTo(name, options = {}) {
    this.trail = [{ name, options }];
    this.#show();
  }

  /** Draw the open screen again, e.g. when somebody joins the room. */
  refresh(name) { if (this.current === name) this.#show(); }

  showLoading(text, progress) {
    const box = document.getElementById('loading');
    if (!box) return;
    box.hidden = text === null;
    if (text === null) return;
    box.querySelector('p').textContent = text;
    box.querySelector('progress').value = progress;
  }
}
