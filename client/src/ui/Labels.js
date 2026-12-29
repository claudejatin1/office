import * as THREE from 'three';
import { distance } from '../../../shared/geometry.js';
import { el, setText } from './dom.js';

const NAME_METRES = { boss: 22, peon: 6, hr: 12, coworker: 3.4, player: 40 };
const BUBBLE_METRES = 13;
const CHECK_SECONDS = 0.18;
const head = new THREE.Vector3();

/** Names, speech bubbles and mood signs above people's heads. */
export class Labels {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.labels = new Map();
    this.checkIn = 0;
  }

  clear() {
    this.root.replaceChildren();
    this.labels.clear();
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
    label.until = performance.now() + seconds * 1000;
  }

  update(dt) {
    const { world, engine, characters, collision, controller, saves } = this.game;
    const { camera, canvas } = engine;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const now = performance.now();
    const own = world.me ? controller.position : null;
    this.checkIn -= dt;
    const isCheck = this.checkIn <= 0;
    if (isCheck) this.checkIn = CHECK_SECONDS;

    for (const [id, label] of this.labels) if (!world.people.has(id)) { label.node.remove(); this.labels.delete(id); }
    for (const person of world.people.values()) {
      const label = this.#labelFor(person);
      const character = characters.get(person.id);
      if (!character) continue;
      const from = own ?? camera.position;
      const gap = distance(from, person);
      if (isCheck) label.canSee = person.kind === 'player' || gap < 1.5 || collision.canSee(from, person, false, () => true);
      const showsBubble = label.until > now && label.canSee && gap < (own ? BUBBLE_METRES : 9);
      const showsName = Boolean(own) && saves.settings.showNames && label.canSee && gap < NAME_METRES[person.kind];
      const mood = label.canSee || gap < 6 ? MOODS[person.state] ?? null : null;
      character.headPosition(head).project(camera);
      const isInView = head.z < 1 && Math.abs(head.x) < 1.15 && Math.abs(head.y) < 1.2;
      label.node.hidden = !isInView || !(showsBubble || showsName || mood);
      if (label.node.hidden) continue;
      label.bubble.hidden = !showsBubble;
      label.name.hidden = !showsName || showsBubble;
      label.mood.hidden = !mood || showsBubble;
      if (showsName) setText(label.name, person.state === 'reporting' ? `${person.name} is going to tell!` : person.name);
      if (mood) { setText(label.mood, mood); label.mood.dataset.mood = mood; }
      const x = Math.max(90, Math.min(width - 90, ((head.x + 1) / 2) * width));
      const y = Math.max(70, ((1 - head.y) / 2) * height);
      label.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      label.node.style.zIndex = String(1000 - Math.round(gap * 10));
    }
  }
}

const MOODS = { investigating: '?', searching: '!', sleeping: 'z z', reporting: '!' };
