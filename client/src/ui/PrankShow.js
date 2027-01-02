import * as THREE from 'three';
import { BEAT_SECONDS, SHOW_SECONDS } from '../../../shared/constants.js';
import { ShowCamera } from '../player/ShowCamera.js';
import { el, setText } from './dom.js';
import { icon } from './icons.js';

/** A tap during the first moment was probably meant for something else. */
const SKIP_AFTER_SECONDS = 0.45;
const head = new THREE.Vector3(0, 1.7, 0);

/**
 * The full-screen scene when somebody falls for a prank (or a player is caught).
 * It borrows the camera and hides the usual display until it is over.
 */
export class PrankShow {
  constructor(root, game) {
    this.game = game;
    this.camera = new ShowCamera(game.collision);
    this.isActive = false;
    this.waiting = [];

    this.who = el('span.tape.red');
    this.title = el('h2');
    this.points = el('div.show-points', { hidden: true });
    this.meterFill = el('i');
    this.meterValue = el('b');
    this.meter = el('div.show-meter', {}, [icon('anger', 26), el('span', {}, ['Boss irritation']), el('div', {}, [this.meterFill]), this.meterValue]);
    this.stamp = el('div.stamp.bad', { hidden: true });
    this.node = el('div.show', { hidden: true, onclick: () => this.skip() }, [
      el('div.show-bar', {}, [this.meter]),
      this.stamp,
      el('div.show-bar', {}, [
        el('div.show-title', {}, [this.who, this.title]), this.points,
        el('button.button.small', { type: 'button' }, ['Skip']),
      ]),
    ]);
    root.append(this.node);
    addEventListener('keydown', (event) => {
      if (!this.isActive || event.repeat) return;
      if (['Space', 'Enter', 'Escape', 'KeyE'].includes(event.code)) { event.preventDefault(); event.stopPropagation(); this.skip(); }
    }, { capture: true });
  }

  /**
   * @param {object} scene
   *   star      the person to film
   *   partner   somebody else in the picture (optional)
   *   isAmbush  the partner stands behind the star, who does not know it
   *   object    the pranked thing, for a close-up at the start (optional)
   *   tape      small line above the title (default: the star's name)
   *   title     what happened
   *   stamp     big rubber stamp over the picture (optional)
   *   gag       called at the funny moment
   *   seconds   length
   */
  play({ star, partner = null, isAmbush = false, object = null, tape = null, title, stamp = null, gag = null, seconds = SHOW_SECONDS - 0.3, beat = BEAT_SECONDS }) {
    // A new prank within a scene replaces it, unless that one has only just begun.
    if (this.isActive && this.time < 2.4) { gag?.(); return; }
    Object.assign(this, { star, partner, gag, seconds, beat, drumAt: beat + 1.9, time: 0, startedAt: performance.now(), isActive: true });
    const others = [...this.game.world.people.values()].filter((person) => !this.isInCast(person));
    this.camera.start(star, { partner, isAmbush, object, others, beat });
    setText(this.who, tape ?? star.name);
    this.who.className = `tape ${tape || star.kind === 'boss' ? 'red' : 'blue'}`;
    setText(this.title, title);
    this.stamp.hidden = true;
    this.stampText = stamp;
    this.earned = null;
    this.points.hidden = true;
    this.shownIrritation = this.game.irritationBefore;
    this.node.hidden = false;
    this.node.classList.remove('is-gag');
    this.game.office.doors.hideNear(star);
    this.game.onScreenChange();
    this.game.audio.play('whoosh');
  }

  /** Somebody in the scene begins to speak. The drum waits for the end of the joke, and the end of the scene for the boss. */
  onSpeech(id, seconds) {
    if (!this.isActive) return;
    if (id === this.star.id) this.drumAt = Math.min(this.time + seconds, this.seconds - 0.8);
    if (id === this.partner?.id) this.seconds = Math.max(this.seconds, this.time + seconds);
  }

  isInCast(person) { return person === this.star || person === this.partner; }

  /** Points the player has earned with this. They appear together with the gag. */
  addPoints(points) {
    this.earned = (this.earned ?? 0) + points;
  }

  update(camera) {
    if (!this.isActive) return;
    // Real time, so that a scene has the right length on slow devices too.
    const before = this.time;
    this.time = (performance.now() - this.startedAt) / 1000;
    const passed = Math.max(0, this.time - before);
    this.game.characters.get(this.star.id)?.headPosition(head);
    this.camera.update(passed, camera, head.y, this.time);
    if (this.time > this.beat && !this.node.classList.contains('is-gag')) {
      this.node.classList.add('is-gag');
      this.gag?.();
      if (this.stampText) { setText(this.stamp, this.stampText); this.stamp.hidden = false; this.game.audio.play('stamp'); }
      if (this.earned) { setText(this.points, `+${this.earned}`); this.points.hidden = false; this.earned = null; this.game.audio.play('points'); }
    }
    if (this.time > this.beat) this.shownIrritation += (this.game.world.meters.irritation - this.shownIrritation) * Math.min(1, passed * 3);
    this.meterFill.style.transform = `scaleX(${(this.shownIrritation / 100).toFixed(3)})`;
    setText(this.meterValue, `${Math.round(this.shownIrritation)}%`);
    if (this.time > this.drumAt && !this.hasDrummed && !this.stampText) { this.hasDrummed = true; this.game.audio.play('rimshot'); }
    if (this.time > this.seconds) this.#end();
  }

  skip() {
    if (!this.isActive || this.time < SKIP_AFTER_SECONDS) return;
    this.game.send({ type: 'skipShow' });
    this.#end();
  }

  /** Stop at once, e.g. because a new game starts. */
  cancel() {
    this.waiting = [];
    if (this.isActive) this.#end();
  }

  #end() {
    this.isActive = false;
    this.hasDrummed = false;
    this.earned = null;
    this.node.hidden = true;
    this.game.office.doors.hideNear(null);
    this.game.irritationBefore = this.game.world.meters.irritation;
    this.game.onScreenChange();
    const waiting = this.waiting;
    this.waiting = [];
    for (const action of waiting) setTimeout(action, 350);
  }

  /** Do something as soon as no scene is running. */
  afterwards(action, seconds = 0) {
    if (this.isActive) this.waiting.push(action);
    else setTimeout(() => (this.isActive ? this.waiting.push(action) : action()), seconds * 1000);
  }
}
