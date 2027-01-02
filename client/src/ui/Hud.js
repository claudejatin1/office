import * as THREE from 'three';
import { MODES, STRIKES_ALLOWED } from '../../../shared/constants.js';
import { findObject, findSeat, zoneAt } from '../../../shared/floorplan.js';
import { OBJECT_TYPES } from '../../../shared/objects.js';
import { ITEMS } from '../../../shared/items.js';
import { EMOTES } from '../../../shared/GameSimulation.js';
import { QUICK_MESSAGES } from '../../../shared/dialogue.js';
import { clockText, el, setText } from './dom.js';
import { icon } from './icons.js';
import { iconButton } from './parts.js';
import { MAX_CHAT_LENGTH } from '../../../shared/protocol.js';

const BOSS_STATES = {
  arriving: 'Arriving', working: 'At his computer', phone: 'On the phone', reading: 'Reading files', relaxing: 'Taking a break', drinking: 'Having tea',
  walking: 'Walking', patrol: 'Checking on people', talking: 'Talking', investigating: 'Heard something!', searching: 'Looking for you!',
  listening: 'Listening', scolding: 'Scolding', meeting: 'In a meeting', washroom: 'In the washroom', dizzy: 'Seeing stars',
};
const EMOTE_NAMES = { wave: 'Wave', dance: 'Dance', laugh: 'Laugh', cheer: 'Cheer', facepalm: 'Facepalm', innocent: 'Look innocent', point: 'Point', highFive: 'High five' };
/** More actions than this open a list instead. */
const shownActions = () => (matchMedia('(max-width: 720px)').matches ? 3 : 5);
const place = new THREE.Vector3();

/** Everything on the screen while playing. */
export class Hud {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.isExpanded = false;
    this.options = [];
    this.choice = 0;
    this.promptKey = '';
    this.build();
  }

  build() {
    this.taskSteps = el('ol', { hidden: true });
    this.taskTitle = el('span');
    this.taskTime = el('time');
    this.taskStep = el('p.step');
    this.taskMissing = el('p.missing', { hidden: true });
    this.task = el('button.task', { type: 'button', 'aria-label': 'Mission. Tap for all steps.', onclick: () => { this.isExpanded = !this.isExpanded; this.taskSteps.hidden = !this.isExpanded; } }, [
      el('header', {}, [this.taskTitle, this.taskTime]), this.taskStep, this.taskMissing, this.taskSteps,
    ]);

    this.bossFace = el('img', { alt: '' });
    this.bossState = el('strong');
    this.bossPlace = el('small');
    this.meter = el('div.meter', { role: 'meter', 'aria-label': 'Suspicion', 'aria-valuemin': 0, 'aria-valuemax': 100 }, [icon('eye', 18), el('div', {}, [el('i')])]);
    this.anger = el('div.meter.anger', { role: 'meter', 'aria-label': 'Boss irritation', 'aria-valuemin': 0, 'aria-valuemax': 100, title: 'Boss irritation' }, [icon('anger', 18), el('div', {}, [el('i')])]);
    this.boss = el('div.boss', {}, [el('div.boss-face', {}, [this.bossFace]), el('div', {}, [this.bossState, el('br'), this.bossPlace]), el('div.meters', {}, [this.meter, this.anger])]);

    this.points = el('div.points', { 'aria-label': 'Points' });
    this.strikes = el('div.strikes', { role: 'img' }, [el('span', {}, ['✕']), el('span', {}, ['✕']), el('span', {}, ['✕'])]);
    this.team = el('ul.team');
    this.clock = el('div.points', { hidden: true });
    this.tools = el('div.tools', {}, [
      iconButton('map', 'Map of the floor (M)', () => this.game.onAction('map')),
      iconButton('smile', 'Emotes (F)', () => this.openPicker('emotes')),
      iconButton('bolt', 'Quick chat (R)', () => this.openPicker('quick')),
      iconButton('camera', 'Change view (V)', () => this.game.onAction('view')),
      iconButton('pause', 'Menu (Esc)', () => this.game.onAction('pause')),
    ]);
    this.score = el('div.score', {}, [el('div.score-line', {}, [this.strikes, this.points]), this.clock, this.tools, this.team]);

    this.promptName = el('div.prompt-name');
    this.promptActions = el('div.prompt-actions');
    this.promptMore = el('div.prompt-more');
    this.prompt = el('div.prompt', { hidden: true }, [this.promptName, this.promptActions, this.promptMore]);

    /** On a touch screen the hammer is one of the round buttons, see TouchControls. */
    this.hammer = el('button.hammer', { type: 'button', 'aria-label': 'Hit with the toy hammer (Space)', title: 'Hit with the toy hammer', onclick: () => this.game.onAction('hit') }, [icon('hammer', 26), el('span.key', {}, ['Space'])]);

    this.heldName = el('span');
    this.held = el('div.held', { hidden: true }, [this.heldName, el('button', { type: 'button', onclick: () => this.game.onAction('drop') }, ['Put down'])]);

    this.notes = el('div.notes', { role: 'status', 'aria-live': 'polite' });
    this.chatLog = el('ul.chat-log');
    this.chatInput = el('input', { type: 'text', maxlength: MAX_CHAT_LENGTH, placeholder: 'Say something', autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Chat message' });
    this.chatForm = el('form', { hidden: true, onsubmit: (event) => { event.preventDefault(); this.#sendChat(); } }, [this.chatInput, el('button.button.small.main', { type: 'submit' }, ['Send'])]);
    this.chat = el('div.chat', {}, [this.chatLog, this.chatForm]);

    this.target = el('div.pointer', { hidden: true, 'aria-hidden': 'true' }, [icon('arrow', 22)]);
    this.bossPointer = el('div.pointer.boss-pointer', { hidden: true, 'aria-hidden': 'true' }, ['!']);
    this.edge = el('div.danger-edge', { 'aria-hidden': 'true' });
    this.caught = el('div.caught', { hidden: true }, [el('div.stamp.bad', {}, ['CAUGHT!'])]);
    this.picker = el('div.picker', { hidden: true });

    this.root.append(this.edge, this.target, this.bossPointer, this.task, this.boss, this.score, this.held, this.hammer, this.notes, this.chat, this.prompt, this.picker, this.caught);
    this.root.hidden = true;
  }

  setVisible(value) {
    this.root.hidden = !value;
    if (!value) this.closePicker();
  }

  reset() {
    this.notes.replaceChildren();
    this.caught.hidden = true;
    this.promptKey = '';
    this.prompt.hidden = true;
    this.closePicker();
    this.bossFace.src = this.game.portraits.get('boss');
    this.isExpanded = false;
    this.taskSteps.hidden = true;
  }

  // ---- Every frame ---------------------------------------------------------------------------------

  update() {
    const { world } = this.game;
    if (!world.hud || !world.me) return;
    this.#updateTask(world);
    this.#updateBoss(world);
    this.#updateScore(world);
    this.#updatePointers(world);
    const { held } = world.me;
    this.held.hidden = !held;
    if (held) setText(this.heldName, ITEMS[held].name);
  }

  #updateTask({ hud, serverTime }) {
    const { mission } = hud;
    this.task.hidden = !mission && hud.mode === MODES.SANDBOX;
    if (!mission) {
      setText(this.taskTitle, hud.mode === MODES.COMPETE ? 'Prank contest' : 'Endless mischief');
      setText(this.taskTime, '');
      setText(this.taskStep, hud.mode === MODES.COMPETE ? 'Set off more pranks than anybody else' : 'Keep the boss annoyed. Do not get caught three times.');
      this.taskMissing.hidden = true;
      return;
    }
    const left = mission.endsAt - serverTime;
    const active = mission.steps.find((step) => step.active) ?? mission.steps.at(-1);
    setText(this.taskTitle, mission.name);
    setText(this.taskTime, mission.status === 'running' ? clockText(left) : '');
    this.taskTime.classList.toggle('is-late', left < 30);
    const progress = active.progress ? ` ${active.progress.current}/${active.progress.total}` : '';
    setText(this.taskStep, active.label + progress);
    const advice = this.#adviceFor(mission);
    this.taskMissing.hidden = !advice;
    setText(this.taskMissing, advice);
    if (this.isExpanded) {
      const key = mission.steps.map((step) => step.done).join();
      if (this.stepsKey !== key) {
        this.stepsKey = key;
        this.taskSteps.replaceChildren(...mission.steps.map((step) => el(`li${step.done ? '.is-done' : step.active ? '.is-active' : ''}`, {}, [step.label])));
      }
    }
  }

  /** What stands in the way of the current step, or nothing. */
  #adviceFor(mission) {
    const { boss } = this.game.world;
    if (mission.status !== 'running') return '';
    if (mission.missing) return `First get: ${mission.missing}`;
    if (mission.victims?.includes('boss') && boss?.hat) return 'His helmet is still on. Wait, or take it from behind.';
    return this.#bossIsInTheWay(mission) ? 'The boss is in there. Wait until he leaves.' : '';
  }

  /** The next thing to use is in the cabin, and so is he. */
  #bossIsInTheWay(mission) {
    const { boss } = this.game.world;
    if (mission.status !== 'running' || !mission.wantedAction || !boss || zoneAt(boss)?.id !== 'bossCabin') return false;
    const object = findObject(mission.focus?.targets[0]?.slice(7));
    return Boolean(object) && zoneAt(object)?.id === 'bossCabin' && boss.state !== 'phone';
  }

  #updateBoss({ boss, meters, myTeamEntry, me, hud, serverTime }) {
    if (!boss) return;
    const isAlert = ['investigating', 'searching', 'scolding'].includes(boss.state) || me.watched;
    this.boss.dataset.mood = isAlert ? 'alert' : 'calm';
    setText(this.bossState, BOSS_STATES[boss.state] ?? 'Around');
    setText(this.bossPlace, zoneAt(boss)?.name ?? '');
    const level = myTeamEntry.suspicion / 100;
    this.meter.style.setProperty('--level', level.toFixed(2));
    this.meter.dataset.level = level > 0.45 ? 'high' : 'low';
    this.meter.setAttribute('aria-valuenow', Math.round(level * 100));
    this.anger.style.setProperty('--level', (meters.irritation / 100).toFixed(2));
    this.anger.setAttribute('aria-valuenow', meters.irritation);
    this.edge.style.setProperty('--level', Math.max(0, level - 0.25).toFixed(2));

    const showsClock = hud.mode === MODES.COMPETE || hud.mode === MODES.ENDLESS;
    this.clock.hidden = !showsClock;
    if (hud.mode === MODES.COMPETE) setText(this.clock, clockText(hud.endsAt - serverTime));
    if (hud.mode === MODES.ENDLESS) setText(this.clock, `Annoyed: ${meters.endless}%`);
  }

  #updateScore({ hud, team, myTeamEntry, playerId }) {
    setText(this.points, myTeamEntry.points);
    const showsStrikes = ![MODES.SANDBOX, MODES.COMPETE].includes(hud.mode);
    this.strikes.hidden = !showsStrikes;
    this.strikes.setAttribute('aria-label', `Caught ${myTeamEntry.strikes} of ${STRIKES_ALLOWED} times`);
    [...this.strikes.children].forEach((mark, i) => mark.classList.toggle('is-on', i < myTeamEntry.strikes));
    this.team.hidden = hud.players.length < 2;
    if (this.team.hidden) return;
    const ranking = hud.players.map((player) => ({ ...player, points: team.get(player.id)?.points ?? 0 })).sort((a, b) => b.points - a.points);
    const key = ranking.map((player) => `${player.id}${player.points}`).join();
    if (key === this.teamKey) return;
    this.teamKey = key;
    this.team.replaceChildren(...ranking.map((player) => el(`li${player.id === playerId ? '.is-me' : ''}`, {}, [player.name, el('span', {}, [player.points])])));
  }

  // ---- Pointers -----------------------------------------------------------------------------------------

  /** Where the current step wants the player to go. */
  #focusPlace(world, own) {
    const focus = world.hud.mission?.status === 'running' ? world.hud.mission.focus : null;
    if (!focus) return null;
    const places = [];
    for (const target of focus.targets) {
      const [kind, id] = [target.slice(0, target.indexOf(':')), target.slice(target.indexOf(':') + 1)];
      if (kind === 'object') { const object = findObject(id); if (object) places.push({ x: object.x, z: object.z, y: object.y + 0.45 }); }
      if (kind === 'person') { const person = world.people.get(id); if (person) places.push({ x: person.x, z: person.z, y: 2.15 }); }
      if (kind === 'drop') { const drop = world.drops.get(id); if (drop) places.push({ ...drop, y: drop.y + 0.6 }); }
    }
    if (focus.points) places.push(...focus.points.map((point) => ({ y: 1.2, ...point })));
    else if (focus.point) places.push({ ...focus.point, y: 1.6 });
    if (focus.desk && !world.me.seatId) { const seat = findSeat(world.me.deskId); places.push({ x: seat.x, z: seat.z, y: 1.35 }); }
    if (places.length === 0) return null;
    const gap = (point) => Math.hypot(point.x - own.x, point.z - own.z);
    return places.reduce((best, point) => (gap(point) < gap(best) ? point : best));
  }

  #updatePointers(world) {
    const own = this.game.controller.position;
    this.#aim(this.target, this.#focusPlace(world, own), { showsOnScreen: true });
    const { boss } = world;
    const isNear = boss && Math.hypot(boss.x - own.x, boss.z - own.z) < 13;
    const matters = boss && !world.me.seatId && (isNear || ['investigating', 'searching'].includes(boss.state));
    this.#aim(this.bossPointer, matters ? { x: boss.x, z: boss.z, y: 1.7 } : null, { showsOnScreen: false });
  }

  #aim(node, point, { showsOnScreen }) {
    if (!point) { node.hidden = true; return; }
    const { camera, canvas } = this.game.engine;
    const { clientWidth: width, clientHeight: height } = canvas;
    place.set(point.x, point.y, point.z).project(camera);
    const isBehind = place.z > 1;
    let [x, y] = [place.x * (isBehind ? -1 : 1), place.y * (isBehind ? -1 : 1)];
    const isInside = !isBehind && Math.abs(x) < 0.9 && Math.abs(y) < 0.8;
    if (isInside && !showsOnScreen) { node.hidden = true; return; }
    let turn = Math.PI;
    if (!isInside) {
      if (isBehind && Math.abs(y) < 0.4) y = -0.4;
      // The boss pointer keeps further out, so that the two never cover each other.
      const [side, top, bottom] = showsOnScreen ? [0.8, 0.5, 0.36] : [0.92, 0.6, 0.5];
      const scale = Math.max(Math.abs(x) / side, Math.abs(y) / (y > 0 ? top : bottom), 0.001);
      x /= scale;
      y /= scale;
      turn = Math.atan2(x * width, y * height);
    } else {
      y += 0.03 + Math.sin(performance.now() / 180) * 0.018;
    }
    node.hidden = false;
    node.style.setProperty('--turn', `${turn.toFixed(2)}rad`);
    if (node === this.target) node.firstChild.style.transform = `rotate(${(turn - Math.PI / 2).toFixed(2)}rad)`;
    node.style.transform = `translate(${((x + 1) / 2) * width}px, ${((1 - y) / 2) * height}px)`;
  }

  // ---- Using things ---------------------------------------------------------------------------------------

  /** @param {Array} options  result of listInteractions() */
  setOptions(options) {
    const [best] = options;
    this.options = options;
    /** Getting up has a button of its own while something else is offered first. */
    const last = options.at(-1);
    this.seat = last !== best && last?.actions[0].id === 'stand' ? last : null;
    const mission = this.game.world.hud?.mission;
    let actions = best?.actions ?? [];
    if (mission) {
      const isWanted = (action) => (mission.wantedItem && action.gives === mission.wantedItem) || action.id === mission.wantedAction;
      actions = [...actions].sort((a, b) => Number(isWanted(b)) - Number(isWanted(a)));
    }
    this.actions = actions;
    const key = best ? `${best.target}|${actions.map((action) => action.id).join()}|${this.game.world.me?.held}|${this.seat?.target}` : '';
    if (key === this.promptKey) return;
    this.promptKey = key;
    this.choice = 0;
    this.closeChoices();
    this.prompt.hidden = !best;
    if (best) this.#drawPrompt(best);
  }

  #drawPrompt(best) {
    setText(this.promptName, best.name);
    const isLong = this.actions.length > shownActions();
    const shown = isLong ? this.actions.slice(0, 2) : this.actions;
    this.promptActions.replaceChildren(
      ...shown.map((action, i) => el(`button${i === this.choice ? '.is-chosen' : ''}`, { type: 'button', onclick: () => this.game.use(best.target, action.id) }, [
        i === this.choice && el('span.key', {}, ['E']), action.label,
        action.suspicion >= 2 && el('span.risk', { title: 'Risky', 'aria-label': 'risky' }, [icon('eye', 18)]),
      ])),
      ...(isLong ? [el('button', { type: 'button', onclick: () => this.openChoices(best) }, ['More…'])] : []),
      ...(this.seat ? [el('button', { type: 'button', onclick: () => this.game.use(this.seat.target, 'stand') }, ['Stand up'])] : []),
    );
    setText(this.promptMore, this.#blockedActions(best));
    this.promptMore.hidden = this.promptMore.textContent === '';
  }

  /** Tells what else would be possible with the right thing in hand. */
  #blockedActions({ target }) {
    if (!target.startsWith('object:')) return '';
    const object = findObject(target.slice(7));
    const { held } = this.game.world.me;
    const blocked = Object.values(OBJECT_TYPES[object.type].actions).filter((action) => action.needs && action.needs !== 'any' && action.needs !== held);
    const names = [...new Set(blocked.map((action) => ITEMS[action.needs].name.toLowerCase()))];
    return names.length > 0 ? `More is possible with: ${names.slice(0, 3).join(', ')}` : '';
  }

  /** The hammer lights up when somebody is close enough. */
  setHitReady(value) { this.hammer.classList.toggle('is-ready', value); }

  useChosen() {
    const [best] = this.options;
    const action = this.actions?.[this.choice];
    if (best && action) this.game.use(best.target, action.id);
  }

  nextAction() {
    const [best] = this.options;
    if (!best) return;
    if (this.actions.length > shownActions()) { this.openChoices(best); return; }
    this.choice = (this.choice + 1) % this.actions.length;
    this.#drawPrompt(best);
  }

  // ---- Pickers: supplies, emotes, quick chat -------------------------------------------------------------------

  #openPicker(kind, entries) {
    if (this.pickerKind === kind) { this.closePicker(); return; }
    this.pickerKind = kind;
    this.pickerEntries = entries;
    this.picker.replaceChildren(...entries.map(([label, action], i) => el('button', { type: 'button', onclick: () => { action(); this.closePicker(); } }, [i < 9 && el('span.key', {}, [String(i + 1)]), label])));
    this.picker.hidden = false;
  }

  openPicker(kind) {
    const { game } = this;
    if (kind === 'emotes') this.#openPicker(kind, EMOTES.map((emote) => [EMOTE_NAMES[emote], () => game.send({ type: 'emote', emote })]));
    else {
      const entries = QUICK_MESSAGES.map((text, index) => [text, () => game.send({ type: 'quick', index })]);
      if (game.session.isOnline) entries.push(['Write a message…', () => this.openChat()]);
      this.#openPicker(kind, entries);
    }
  }

  openChoices(best) {
    this.#openPicker('choices', this.actions.map((action) => [action.label, () => this.game.use(best.target, action.id)]));
  }

  closeChoices() { if (this.pickerKind === 'choices') this.closePicker(); }

  closePicker() {
    this.pickerKind = null;
    this.picker.hidden = true;
  }

  /** Number keys pick an entry. Returns true when something was chosen. */
  choose(number) {
    if (!this.pickerKind) return false;
    const entry = this.pickerEntries[number - 1];
    if (entry) { this.closePicker(); entry[1](); }
    return Boolean(entry);
  }

  // ---- Messages --------------------------------------------------------------------------------------------------

  note(text, kind = '', small = null, seconds = 3.6) {
    const { show } = this.game.ui;
    if (show?.isActive) {
      // Points are part of the scene itself. Everything else can wait until it is over.
      if (!text.startsWith('+')) show.afterwards(() => this.note(text, kind, small, seconds));
      return;
    }
    const same = [...this.notes.children].find((node) => node.dataset.text === text);
    same?.remove();
    const node = el(`div.note${kind ? `.${kind}` : ''}`, { 'data-text': text }, [text, small && el('small', {}, [small])]);
    this.notes.append(node);
    while (this.notes.children.length > 3) this.notes.firstChild.remove();
    setTimeout(() => { node.classList.add('is-leaving'); setTimeout(() => node.remove(), 260); }, seconds * 1000);
  }

  showCaught() {
    this.caught.hidden = false;
    clearTimeout(this.caughtTimer);
    this.caughtTimer = setTimeout(() => { this.caught.hidden = true; }, 2100);
  }

  addChat(from, text) {
    const line = el('li', {}, [el('b', {}, [`${from}: `]), text]);
    this.chatLog.append(line);
    while (this.chatLog.children.length > 6) this.chatLog.firstChild.remove();
    setTimeout(() => line.classList.add('is-old'), 9000);
  }

  openChat() {
    this.chatForm.hidden = false;
    this.game.input.releasePointer();
    this.chatInput.focus();
  }

  #sendChat() {
    const text = this.chatInput.value.trim();
    if (text) this.game.send({ type: 'chat', text });
    this.chatInput.value = '';
    this.chatForm.hidden = true;
    this.chatInput.blur();
  }

}
