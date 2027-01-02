import * as THREE from 'three';
import { distance } from '../../../shared/geometry.js';
import { el, setText } from './dom.js';

const NAME_METRES = { boss: 22, peon: 6, hr: 12, coworker: 3.4, neighbour: 3, player: 40 };
const BUBBLE_METRES = 13;
const CHECK_SECONDS = 0.18;
const SPLASH_SECONDS = 0.75;
const head = new THREE.Vector3();

/** Names, speech bubbles and mood signs above people's heads. */
export class Labels {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.labels = new Map();
    /** Comic words that are on the screen right now: { node, character, until }. */
    this.splashes = [];
    this.checkIn = 0;
  }

  clear() {
    this.root.replaceChildren();
    this.labels.clear();
    this.splashes = [];
  }

  #labelFor(person) {
    if (!this.labels.has(person.id)) {
      const name = el('div.label-name');
      const mood = el('div.mood', { hidden: true });
      const bubble = el('div.bubble', { hidden: true });
      const isMe = person.id === this.game.world.playerId;
      const node = el(`div.label${person.kind === 'boss' ? '.is-boss' : ''}${person.kind === 'player' ? '.is-player' : ''}${isMe ? '.is-me' : ''}`, {}, [bubble, mood, name]);
      this.root.append(node);
      this.labels.set(person.id, { node, name, mood, bubble, until: 0, canSee: true });
    }
    return this.labels.get(person.id);
  }

  say(id, text, seconds, mood) {
    const person = this.game.world.people.get(id);
    if (!person) return;
    const label = this.#labelFor(person);
    const bubble = el('div.bubble', { 'data-mood': mood }, [text]);
    label.bubble.replaceWith(bubble);
    label.bubble = bubble;
    label.since = performance.now();
    label.until = label.since + seconds * 1000;
  }

  /** A comic word bursts out of somebody's head: "BONK!" */
  splash(person, word) {
    const node = el('div.splash', { style: { '--tilt': `${(Math.random() * 24 - 12).toFixed(0)}deg` } }, [el('b', {}, [word])]);
    this.root.append(node);
    this.splashes.push({ node, character: this.game.characters.get(person.id), until: performance.now() + SPLASH_SECONDS * 1000 });
  }

  #updateSplashes(now, camera, width, height) {
    for (const splash of this.splashes) {
      if (now > splash.until || !splash.character) { splash.node.remove(); continue; }
      splash.character.headPosition(head).project(camera);
      splash.node.hidden = head.z > 1;
      splash.node.style.transform = `translate(${(((head.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - head.y) / 2) * height).toFixed(1)}px)`;
    }
    this.splashes = this.splashes.filter(({ node }) => node.isConnected);
  }

  /** During a scene one person speaks at a time: whoever started last. */
  #speakerIn(show, now) {
    const cast = [show.star, show.partner].map((person) => this.labels.get(person?.id));
    const speaking = cast.filter((label) => label?.until > now && label.since > show.startedAt - 300);
    return speaking.sort((a, b) => b.since - a.since)[0] ?? null;
  }

  /** In a scene the bubble goes beside the face, or above the head where the screen is narrow. */
  #placeInScene(label, character, show) {
    const { camera, canvas } = this.game.engine;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const bar = height * 0.11;
    const [x, y] = [((head.x + 1) / 2) * width, ((1 - head.y) / 2) * height];
    const { node } = label;
    const isBeside = width > height && !show.partner;
    node.dataset.side = isBeside ? (show.camera.freeSide > 0 ? 'right' : 'left') : '';
    if (!isBeside) {
      node.style.maxWidth = '';
      const half = node.offsetWidth / 2 + 8;
      const top = Math.max(bar + node.offsetHeight + 12, y);
      node.style.transform = `translate(${Math.max(half, Math.min(width - half, x)).toFixed(1)}px, ${top.toFixed(1)}px) translate(-50%, -100%)`;
      return;
    }
    const metre = height / 2 / Math.tan((camera.fov * Math.PI) / 360) / camera.position.distanceTo(character.headPosition(head));
    const edge = x + show.camera.freeSide * metre * 0.42;
    const room = (show.camera.freeSide > 0 ? width - edge : edge) - 20;
    node.style.maxWidth = `${Math.max(150, Math.min(520, room)).toFixed(0)}px`;
    const half = node.offsetHeight / 2;
    const middle = Math.max(bar + half + 10, Math.min(height - bar - half - 10, y + metre * 0.42));
    node.style.transform = `translate(${edge.toFixed(1)}px, ${middle.toFixed(1)}px) translate(${show.camera.freeSide > 0 ? '0' : '-100%'}, -50%)`;
  }

  update(dt) {
    const { world, engine, characters, collision, controller, saves } = this.game;
    const { camera, canvas } = engine;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const now = performance.now();
    const { show } = this.game.ui;
    const own = show.isActive ? show.star : world.me ? controller.position : null;
    const speaker = show.isActive ? this.#speakerIn(show, now) : null;
    this.#updateSplashes(now, camera, width, height);
    if (this.root.classList.toggle('is-showing', show.isActive) !== this.wasShowing) {
      this.wasShowing = show.isActive;
      for (const { node } of this.labels.values()) { node.style.maxWidth = ''; delete node.dataset.side; }
    }
    this.checkIn -= dt;
    const isCheck = this.checkIn <= 0;
    if (isCheck) {
      this.checkIn = CHECK_SECONDS;
      const { hud } = this.game.ui;
      this.topEdge = hud.root.hidden ? 0 : hud.boss.getBoundingClientRect().bottom + 8;
    }

    for (const [id, label] of this.labels) if (!world.people.has(id)) { label.node.remove(); this.labels.delete(id); }
    for (const person of world.people.values()) {
      const character = characters.get(person.id);
      const from = own ?? camera.position;
      const gap = distance(from, person);
      const isNeighbour = person.kind === 'neighbour';
      if (!character || (isNeighbour && gap > BUBBLE_METRES)) {
        if (this.labels.has(person.id)) this.labels.get(person.id).node.hidden = true;
        continue;
      }
      const label = this.#labelFor(person);
      if (isCheck) label.canSee = person.kind === 'player' || gap < 1.5 || collision.canSee(from, person, false, () => true);
      const showsBubble = show.isActive ? label === speaker : label.until > now && label.canSee && gap < (own ? BUBBLE_METRES : 9);
      const showsName = Boolean(own) && saves.settings.showNames && label.canSee && gap < NAME_METRES[person.kind];
      const mood = label.canSee || (gap < 6 && !isNeighbour) ? MOODS[person.state] ?? null : null;
      character.headPosition(head).project(camera);
      const isInView = head.z < 1 && Math.abs(head.x) < 1.15 && Math.abs(head.y) < 1.2;
      label.node.hidden = !isInView || !(showsBubble || showsName || mood);
      if (label.node.hidden) continue;
      label.bubble.hidden = !showsBubble;
      label.name.hidden = !showsName || showsBubble;
      label.mood.hidden = !mood || showsBubble;
      if (showsName) setText(label.name, person.state === 'reporting' ? `${person.name} is going to tell!` : person.name);
      if (mood) { setText(label.mood, mood); label.mood.dataset.mood = mood; }
      if (show.isActive) { this.#placeInScene(label, character, show); continue; }
      const x = Math.max(90, Math.min(width - 90, ((head.x + 1) / 2) * width));
      // Nothing that somebody says may disappear behind the display at the top.
      if (showsBubble && (isCheck || !label.height)) label.height = label.node.offsetHeight;
      const y = Math.max(showsBubble ? this.topEdge + label.height : 70, ((1 - head.y) / 2) * height);
      label.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      label.node.style.zIndex = String(1000 - Math.round(gap * 10));
    }
  }
}

const MOODS = { investigating: '?', searching: '!', sleeping: 'z z', reporting: '!' };
