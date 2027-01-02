import * as THREE from 'three';
import { BEAT_SECONDS, CEILING_HEIGHT, MODES } from '../../shared/constants.js';
import { CollisionWorld } from '../../shared/CollisionWorld.js';
import { FLOORPLAN, findObject, inOffice } from '../../shared/floorplan.js';
import { listInteractions } from '../../shared/interactions.js';
import { blowAnimation, findVictim } from '../../shared/HammerSystem.js';
import { findCharacter } from '../../shared/roster.js';
import { EFFECTS } from '../../shared/effects.js';
import { LINES } from '../../shared/dialogue.js';
import { BUBBLE_STAYS, fill, secondsToSay } from '../../shared/speech.js';
import { GameEngine } from './core/GameEngine.js';
import { QUALITY_LEVELS, guessQuality } from './core/quality.js';
import { MaterialLibrary } from './world/MaterialLibrary.js';
import { OfficeEnvironment } from './world/OfficeEnvironment.js';
import { Props } from './world/Props.js';
import { DroppedItems } from './world/DroppedItems.js';
import { Particles } from './world/Particles.js';
import { Atmosphere } from './world/Atmosphere.js';
import { CharacterManager } from './characters/CharacterManager.js';
import { disposeBodies } from './characters/CharacterFactory.js';
import { PortraitStudio } from './characters/PortraitStudio.js';
import { WorldState } from './network/WorldState.js';
import { LocalSession } from './network/LocalSession.js';
import { MultiplayerManager } from './network/MultiplayerManager.js';
import { PlayerController } from './player/PlayerController.js';
import { CameraRig } from './player/CameraRig.js';
import { InputManager } from './input/InputManager.js';
import { AudioManager } from './audio/AudioManager.js';
import { voiceOf } from './audio/cast.js';
import { SaveManager } from './save/SaveManager.js';
import { UIManager } from './ui/UIManager.js';
import { suggestedName } from './ui/screens.js';

const PROMPT_SECONDS = 0.1;
/** Lower the graphics when the picture stays below this many frames per second. */
const SLOW_FPS = 26;

const viewDirection = new THREE.Vector3();
const headTop = new THREE.Vector3();
const pickFrom = (list) => list[Math.floor(Math.random() * list.length)];

/** Connects everything: the session, the 3D office, the controls and the screens. */
export class Game {
  constructor() {
    this.saves = new SaveManager();
    this.online = new MultiplayerManager();
    this.portraits = new PortraitStudio();
    this.collision = new CollisionWorld(FLOORPLAN);
    this.audio = new AudioManager({ collision: this.collision, settings: this.saves.settings });
    this.world = new WorldState();
    this.session = null;
    this.lastStart = null;
    this.isPlaying = false;
    this.promptIn = 0;
    this.slowFor = 0;
    /** How annoyed the boss was before the latest prank, for the meter in its scene. */
    this.irritationBefore = 0;
    this.canvas = document.getElementById('view');
    this.controller = new PlayerController({ world: this.world, collision: this.collision, send: (message) => this.send(message) });
    this.input = new InputManager({ surface: this.canvas, touchRoot: document.getElementById('touch') });
    this.input.onAction = (name) => this.onAction(name);
    this.input.onLook = (dx, dy) => this.rig.turn(dx, dy);
    this.input.onZoom = (amount) => this.rig.zoom(amount);
    this.ui = new UIManager(this);
  }

  // ===========================================================================
  // Start-up
  // ===========================================================================

  async start() {
    const report = async (text, progress) => {
      this.ui.showLoading(text, progress);
      await new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve, 0)); });
    };
    await report('Unlocking the office…', 0.1);
    const { quality } = this.saves.settings;
    await Promise.all([this.online.findServer(), ...[500, 700, 800].map((weight) => document.fonts.load(`${weight} 20px "Baloo 2"`))]);
    await report('Moving in the furniture…', 0.35);
    this.#buildScene(quality === 'auto' ? guessQuality() : quality);
    await report('Printing employee badges…', 0.75);
    this.portraits.shoot({ renderer: this.engine.renderer, materials: this.materials, heldItems: this.characters.heldItems, quality: this.engine.quality });
    await report('Putting the kettle on…', 0.95);
    this.#watchOffice();
    this.#listenToWindow();
    this.engine.start((dt, elapsed) => this.#frame(dt, elapsed));
    this.ui.showLoading(null);

    const invitation = new URLSearchParams(location.search).get('room');
    this.ui.goTo('menu');
    if (invitation && this.canPlayOnline) this.ui.open('online', { code: invitation.toUpperCase().slice(0, 5), message: 'You are invited! Check your name, then join.' });
    else if (!this.saves.data.seenHelp) { this.saves.set({ seenHelp: true }); }
  }

  /** Create the 3D world. Called again when the graphics setting changes. */
  #buildScene(qualityName) {
    const place = this.rig ? { yaw: this.rig.yaw, pitch: this.rig.pitch, view: this.rig.view, wantedDistance: this.rig.wantedDistance, focus: this.rig.focus } : null;
    this.#clearScene();
    this.qualityName = qualityName;
    this.engine = new GameEngine(this.canvas, qualityName);
    const { scene, quality, anisotropy, environment } = this.engine;
    this.materials = new MaterialLibrary({ quality, anisotropy, environment });
    this.office = new OfficeEnvironment({ scene, materials: this.materials, quality });
    this.particles = new Particles(scene, this.materials);
    this.props = new Props({ office: this.office, materials: this.materials, scene, particles: this.particles });
    this.office.finish();
    this.office.doors.onMove = (sound, position) => this.audio.play(sound, position);
    this.office.washrooms.onSound = (sound, position) => this.audio.play(sound, position);
    this.characters = new CharacterManager({ scene, materials: this.materials, quality, office: this.office });
    this.droppedItems = new DroppedItems({ scene, heldItems: this.characters.heldItems, office: this.office });
    this.atmosphere = new Atmosphere(this.engine, this.materials);
    this.rig = new CameraRig(this.engine.camera, this.collision);
    if (place) Object.assign(this.rig, place, { distance: place.wantedDistance });
    this.applySettings();
    if (this.world.hud) this.props.apply(this.world.objects, this.world.people);
  }

  #clearScene() {
    if (!this.engine) return;
    this.engine.stop();
    this.props.dispose();
    this.droppedItems.dispose();
    this.characters.dispose();
    this.office.dispose();
    this.particles.dispose();
    this.materials.dispose();
    disposeBodies();
    this.engine.dispose();
    // A canvas keeps its first drawing context, so a fresh one takes its place.
    const canvas = this.canvas.cloneNode(false);
    this.canvas.replaceWith(canvas);
    this.canvas = canvas;
    this.input.useSurface(canvas);
  }

  setQuality(name) {
    if (name === this.qualityName) return;
    this.#buildScene(name);
    this.engine.start((dt, elapsed) => this.#frame(dt, elapsed));
    this.slowFor = 0;
  }

  applySettings(changed = null) {
    const { settings } = this.saves;
    this.audio.applySettings();
    this.rig.sensitivity = settings.sensitivity;
    this.rig.invert = settings.invertCamera;
    if (changed === 'quality') this.setQuality(settings.quality === 'auto' ? guessQuality() : settings.quality);
  }

  #listenToWindow() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.isPlaying && !this.session.isOnline) this.pause();
    });
  }

  get canGoFullscreen() { return document.fullscreenEnabled ?? false; }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      this.ui.hud.note('Full screen is not possible here.');
    }
  }

  // ===========================================================================
  // Sessions
  // ===========================================================================

  get profile() { return { name: suggestedName(this.saves), characterId: this.saves.data.characterId }; }
  get canPlayOnline() { return this.online.canPlayOnline; }
  get hasServer() { return this.online.hasServer; }
  get roomCode() { return this.session?.code ?? null; }
  get inviteLink() {
    if (!this.roomCode) return null;
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set('room', this.roomCode);
    return url.href;
  }

  #useSession(session) {
    this.session?.close();
    this.session = session;
    session.onMessage = (message) => { if (this.session === session) this.#receive(message); };
    session.onClosed = (reason) => { if (this.session === session) { this.isPlaying = false; this.ui.goTo('disconnected', { reason }); } };
    session.onStatus = (text) => this.ui.hud.note(text);
  }

  /** The main menu shows a normal working day. */
  #watchOffice() {
    this.isPlaying = false;
    const session = new LocalSession();
    this.#useSession(session);
    session.start(null, { mode: MODES.SANDBOX });
  }

  startSolo(options) {
    this.lastStart = options;
    const session = new LocalSession();
    this.#useSession(session);
    session.start(this.profile, options);
    this.#beginPlaying();
  }

  restart() { this.startSolo(this.lastStart); }

  startOnline(options) {
    this.ui.closeAll();
    this.send({ type: 'startGame', ...options });
  }

  #enterOnline(open) {
    let session = null;
    return open((created) => { session = created; session.onMessage = (message) => (this.waiting ??= []).push(message); })
      .then(() => {
        const messages = this.waiting ?? [];
        this.waiting = null;
        this.lastStart = null;
        this.hasJustJoined = true;
        this.#useSession(session);
        for (const message of messages) this.#receive(message);
        this.#beginPlaying();
        this.ui.open('room');
      })
      .catch((error) => { this.waiting = null; session?.close(); throw error; });
  }

  createRoom() { return this.#enterOnline((listen) => this.online.createRoom(this.profile, listen)); }
  joinRoom(code) { return this.#enterOnline((listen) => this.online.joinRoom(code, this.profile, listen)); }
  quickJoin() { return this.#enterOnline((listen) => this.online.quickJoin(this.profile, listen)); }

  #beginPlaying() {
    this.isPlaying = true;
    this.ui.closeAll();
  }

  leave() {
    this.#watchOffice();
    this.ui.goTo('menu');
  }

  send(message) { this.session?.send(message); }

  pause() {
    if (!this.isPlaying || this.ui.isOpen) return;
    this.ui.open('pause');
  }

  resume() { this.ui.closeAll(); }

  /** Called by the UI whenever a screen opens or closes. */
  onScreenChange() {
    const isFree = this.isPlaying && !this.ui.isOpen && !this.ui.show.isActive;
    this.input.setEnabled(isFree);
    this.ui.hud.setVisible(isFree);
    if (this.session && !this.session.isOnline) this.session.isPaused = this.isPlaying && this.ui.isOpen && !['result', 'roundEnd'].includes(this.ui.current);
    // A scene only covers a mini-game for a moment.
    if (!isFree && !this.ui.show.isActive) this.ui.miniGames.stop();
  }

  // ===========================================================================
  // Messages from the host
  // ===========================================================================

  #receive(message) {
    if (message.type === 'newGame') {
      this.world.reset(message, this.session.delay);
      this.controller.reset();
      this.ui.labels.clear();
      this.ui.miniGames.stop();
      this.ui.show.cancel();
      this.irritationBefore = 0;
      this.ui.hud.reset();
      this.props.apply(this.world.objects, this.world.people);
      this.atmosphere.reset();
      if (message.player) {
        const mission = message.hud.mission;
        this.rig.snapTo(message.player, message.player.yaw, this.#placeOf(mission?.focus?.targets[0]) ?? findObject('officeBin'));
        if (mission) this.ui.hud.note(mission.name, 'good', mission.steps[0].label, 5);
        // The host has started something new. The first message after joining is only a welcome.
        if (!this.hasJustJoined && this.session.isOnline && this.ui.current !== 'pause') this.ui.closeAll();
        this.hasJustJoined = false;
        this.ui.refresh('room');
        setTimeout(() => this.#introduceHammer(), 7000);
      }
      return;
    }
    if (message.type !== 'update') return;
    const peonTray = this.world.people.get('peon')?.held;
    this.world.apply(message);
    this.controller.confirm();
    if (message.objects || peonTray !== this.world.people.get('peon')?.held) this.props.apply(this.world.objects, this.world.people);
    if (message.hud) this.ui.refresh('room');
    for (const event of message.events ?? []) EVENTS[event.type]?.(this, event);
  }

  /** Where an object or person named by the mission is. */
  #placeOf(target) {
    if (!target) return null;
    const [kind, id] = target.split(':');
    return kind === 'object' ? findObject(id) : this.world.people.get(id)?.latest ?? null;
  }

  // ===========================================================================
  // Actions of the player
  // ===========================================================================

  use(target, action) {
    if (this.world.me?.busy || this.ui.miniGames.isOpen) return;
    this.send({ type: 'interact', target, action });
  }

  onAction(name) {
    if (name.startsWith('choice')) { this.ui.hud.choose(Number(name.slice(6))); return; }
    switch (name) {
      case 'interact': this.ui.hud.useChosen(); break;
      case 'nextAction': this.ui.hud.nextAction(); break;
      case 'drop': this.send({ type: 'drop' }); break;
      case 'hit': this.#swingHammer(); break;
      case 'view': this.ui.hud.note(`View: ${this.rig.nextView()}`, '', null, 1.2); break;
      case 'chat': if (this.session.isOnline) this.ui.hud.openChat(); break;
      case 'emotes': this.ui.hud.openPicker('emotes'); break;
      case 'quickChat': this.ui.hud.openPicker('quick'); break;
      case 'map':
        if (this.ui.current === 'map') this.ui.back();
        else if (this.isPlaying && !this.ui.isOpen && !this.ui.show.isActive) this.ui.open('map');
        break;
      case 'pause':
        if (!this.isPlaying) { if (this.ui.trail.length > 1) this.ui.back(); } else if (this.ui.current === 'pause' || this.ui.current === 'room') this.resume(); else if (this.ui.isOpen) { if (!['result', 'roundEnd', 'disconnected'].includes(this.ui.current)) this.ui.back(); } else this.pause();
        break;
      default: break;
    }
  }

  #swingHammer() {
    const { me, hud } = this.world;
    if (!me || me.busy || me.caught || hud.phase === 'ended' || this.ui.miniGames.isOpen || this.controller.isSwinging) return;
    this.controller.swing(blowAnimation(this.#personInReach()));
    this.send({ type: 'hit', yaw: this.rig.yaw });
  }

  /** A tip that everybody gets once. */
  #introduceHammer() {
    if (this.saves.data.knowsHammer || !this.isPlaying || this.ui.isOpen) return;
    this.saves.set({ knowsHammer: true });
    const how = this.input.hasTouch ? 'Tap it to hit somebody.' : 'Press Space to hit somebody.';
    this.ui.hud.note('You have a toy hammer!', '', `${how} The boss only from behind!`, 7);
  }

  /** Who would be hit with the toy hammer right now? */
  #personInReach() {
    return findVictim(this.world.people.values(), { ...this.controller.position, id: this.world.playerId }, this.rig.yaw, this.collision);
  }

  // ===========================================================================
  // Every frame
  // ===========================================================================

  #frame(dt, elapsed) {
    this.session?.update(Math.min(elapsed, 0.25));
    this.world.update();
    const { camera } = this.engine;
    const isPresent = this.isPlaying && this.world.me;

    if (isPresent) {
      const input = this.ui.miniGames.isOpen || this.ui.show.isActive ? { x: 0, y: 0, run: false, crouch: this.controller.isCrouching } : this.input.read();
      this.controller.isBusy = this.world.me.busy || this.ui.miniGames.isOpen;
      this.controller.update(dt, input, this.rig.yaw);
      if (this.saves.settings.cameraDrift && this.controller.moving && this.input.hasTouch && input.y > -0.4) this.rig.drift(dt, this.controller.yaw, Math.abs(input.x) * 1.5);
      this.rig.update(dt, this.controller.position, { crouching: this.controller.anim === 'crouch' || this.controller.anim === 'sneak', isPortrait: this.engine.isPortrait });
      this.materials.uniforms.uFocus.value.set(this.rig.focus.x, 1.05, this.rig.focus.z);
      this.materials.uniforms.uCutaway.value = camera.position.y > CEILING_HEIGHT ? 1.9 : 1;
      this.materials.uniforms.uOpen.value = this.rig.openness;
      this.#updatePrompt(dt);
      this.#footsteps(dt);
      if (this.ui.show.isActive) this.#film();
      else this.irritationBefore = this.world.meters.irritation;
    } else {
      this.#flyThroughOffice();
      this.characters.prepare();
    }

    const people = this.#drawnPeople(isPresent);
    const { show } = this.ui;
    const focus = !isPresent ? this.menuFocus : show.isActive ? show.star : this.controller.position;
    this.office.update(dt, { camera, focus, people, occupants: this.world.seatOccupants });
    this.characters.update(dt, this.world, camera, isPresent ? this.controller : null, show.isActive ? show.camera : null);
    this.props.update(dt, camera);
    this.droppedItems.update(this.world.drops, camera);
    this.particles.update(dt, camera);
    this.atmosphere.update(dt, this.world, isPresent ? this.controller.position : camera.position);
    this.engine.lightAround(isPresent && !this.ui.show.isActive ? this.controller.position : this.menuFocus);
    camera.updateMatrixWorld();
    this.ui.labels.update(dt);
    if (isPresent) this.ui.hud.update();
    if (!this.ui.show.isActive) this.ui.miniGames.update(dt);
    const { boss } = this.world;
    this.audio.update(dt, {
      listener: this.#listener(isPresent),
      people: this.world.people.values(),
      tension: isPresent && boss && (this.world.meters.alert || this.world.myTeamEntry.suspicion > 45) ? 1 : 0,
    });
    this.#watchSpeed(dt);
  }

  /** The ears are with the player, but during a scene and in the menu they are where the camera is. */
  #listener(isPresent) {
    if (isPresent && !this.ui.show.isActive) return { ...this.controller.position, yaw: this.rig.yaw };
    const { camera } = this.engine;
    const { x, z } = camera.getWorldDirection(viewDirection);
    return { x: camera.position.x, z: camera.position.z, yaw: Math.atan2(x, z) };
  }

  /** During a scene the camera belongs to the show. */
  #film() {
    const { show } = this.ui;
    show.update(this.engine.camera);
    const { uFocus, uCutaway, uOpen } = this.materials.uniforms;
    uFocus.value.set(show.star.x, 1.05, show.star.z);
    uCutaway.value = 0;
    uOpen.value = 0;
    this.menuFocus = show.star;
  }

  /** Can this player watch a scene right now? */
  get canWatch() { return this.isPlaying && !this.ui.isOpen && this.saves.settings.prankScenes; }

  #drawnPeople(isPresent) {
    const list = [...this.world.people.values()];
    if (!isPresent) return list;
    return [...list.filter((person) => person.id !== this.world.playerId), this.controller.position];
  }

  /** The camera strolls along the windows behind the main menu, above everybody's heads. */
  #flyThroughOffice() {
    const time = performance.now() / 1000;
    const { camera } = this.engine;
    const along = 0.5 + 0.5 * Math.sin(time * 0.05);
    const place = inOffice(13.05 - 0.35 * Math.sin(along * Math.PI), 19.9 - along * 3.7);
    const middle = inOffice(9.3, 18.1);
    camera.position.set(place.x, 2.35 + Math.sin(time * 0.11) * 0.2, place.z);
    // On a wide screen the menu covers the left side, so the office moves to the right.
    camera.lookAt(middle.x, 0.95, middle.z + (this.engine.isPortrait ? 0 : 1.6));
    if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
    this.menuFocus = middle;
    this.materials.uniforms.uCutaway.value = 0;
    this.materials.uniforms.uOpen.value = 0;
  }

  #updatePrompt(dt) {
    this.promptIn -= dt;
    if (this.promptIn > 0) return;
    this.promptIn = PROMPT_SECONDS;
    const { world } = this;
    if (world.me.caught || this.controller.isBusy || world.hud.phase === 'ended') { this.ui.hud.setOptions([]); return; }
    const view = {
      objects: world.objects, people: world.people.values(), drops: world.drops.values(), seatOccupants: world.seatOccupants, collision: this.collision,
      focus: new Set(world.hud.mission?.focus?.targets ?? []),
      delivery: world.hud.mission?.status === 'running' ? world.hud.mission.delivery : null,
    };
    const own = { ...this.controller.position, yaw: this.controller.yaw, id: world.playerId, held: world.me.held, seatId: world.me.seatId, washroom: this.controller.body.washroom, suspicion: world.myTeamEntry.suspicion };
    this.ui.hud.setOptions(listInteractions(view, own));
    const canHit = Boolean(this.#personInReach());
    this.input.touch.setHitReady(canHit);
    this.ui.hud.setHitReady(canHit);
  }

  #footsteps(dt) {
    const { moving } = this.controller;
    if (!moving) { this.stepIn = 0.1; return; }
    this.stepIn = (this.stepIn ?? 0) - dt;
    if (this.stepIn > 0) return;
    this.stepIn = { walk: 0.3, run: 0.21, sneak: 0.42 }[moving];
    this.audio.play(moving === 'sneak' ? 'softStep' : 'step', this.controller.position);
    if (moving === 'run' && Math.random() < 0.3) this.particles.dust(this.controller.position.x, this.controller.position.z, 1);
  }

  /** Automatic graphics: step down when this device cannot keep up. */
  #watchSpeed(dt) {
    if (this.saves.settings.quality !== 'auto' || document.hidden || !this.isPlaying) return;
    this.slowFor = this.engine.fps < SLOW_FPS ? this.slowFor + dt : Math.max(0, this.slowFor - dt * 2);
    if (this.slowFor < 4) return;
    const lower = QUALITY_LEVELS[QUALITY_LEVELS.indexOf(this.qualityName) - 1];
    this.slowFor = -20;
    if (lower) { this.setQuality(lower); this.ui.hud.note('Graphics lowered so the game runs smoothly.'); }
  }

  /** Who speaks for a person, and how fast. */
  castOf(id) {
    return voiceOf(this.world.people.get(id)?.profile ?? findCharacter(this.world.playerInfo(id)?.characterId));
  }
}

// ---------------------------------------------------------------------------
// What to do when the host tells that something happened
// ---------------------------------------------------------------------------
const EVENTS = {
  async speech(game, { id, line, words, mood }) {
    const person = game.world.people.get(id);
    if (!person) return;
    const text = fill(line, words);
    game.ui.labels.say(id, text, secondsToSay(text) + BUBBLE_STAYS, mood);
    game.ui.show.onSpeech(id, secondsToSay(text));
    // In a scene only those who play in it can be heard.
    const isHeard = !game.ui.show.isActive || game.ui.show.isInCast(person);
    const seconds = isHeard && await game.audio.speak(person, game.castOf(id), { line, words, mood });
    game.characters.get(id)?.talk(seconds || secondsToSay(text));
  },
  sound(game, { name, x, z }) {
    game.audio.play(name, { x, z });
    game.props.onSound(name);
  },
  prank(game, { effect, name, victimId, by, objectId, x, z, isInstant, watchers }) {
    const victim = game.world.people.get(victimId);
    if (victim) game.audio.prepareVoice(game.castOf(victimId), EFFECTS[effect].lines);
    const gag = () => PRANK_SHOWS[effect]?.(game.particles, victim ?? { x, z, yaw: 0 }, { x, z });
    const watches = victim && watchers.includes(game.world.playerId) && game.canWatch;
    if (watches) {
      game.ui.show.play({ star: victim, object: isInstant ? null : findObject(objectId), title: name, gag: isInstant ? null : gag });
      if (isInstant) gag();
      return;
    }
    // Not watching means no protection either, so the host has to know.
    if (watchers.includes(game.world.playerId)) game.send({ type: 'skipShow' });
    setTimeout(gag, isInstant ? 0 : BEAT_SECONDS * 1000);
    if (by === game.world.playerId) game.particles.confetti(x, 1.5, z, 26);
  },
  /** Somebody is about to hit the boss from behind. */
  bonkScene(game, { by, lands, watchers }) {
    const [boss, hitter] = [game.world.boss, game.world.people.get(by)];
    if (!boss || !hitter || !watchers.includes(game.world.playerId)) return;
    game.audio.prepareVoice(game.castOf('boss'), LINES.bossBonked);
    if (game.canWatch) game.ui.show.play({ star: boss, partner: hitter, isAmbush: true, title: 'A bonk on the head', beat: lands });
    else game.send({ type: 'skipShow' });
  },
  /** A toy hammer lands on a head, or on a helmet. */
  bonk(game, { id, by, hat }) {
    const person = game.world.people.get(id);
    if (!person) return;
    const character = game.characters.get(id);
    character?.bonk();
    game.audio.play(hat ? 'tock' : 'bonk', person);
    if (!character?.group.visible) return;
    game.ui.labels.splash(person, pickFrom(hat ? ['TOCK!', 'CLONK!'] : ['BONK!', 'BOP!', 'DOINK!', 'SQUEAK!']));
    game.particles.stars(character.topOfHead(headTop), hat ? 4 : 12);
    const { playerId } = game.world;
    if (id === playerId || by === playerId) game.rig.shake = Math.max(game.rig.shake, id === playerId ? 1 : 0.55);
  },
  points(game, { points, reason }) {
    if (game.ui.show.isActive) game.ui.show.addPoints(points);
    game.ui.hud.note(`+${points} ${reason}`, 'good', null, 2.6);
    game.audio.play('points');
  },
  hint(game, { text }) { game.ui.hud.note(text); },
  notice(game, { text }) { if (game.session.isOnline) game.ui.hud.note(text); },
  warning(game, { text }) {
    // If this goes wrong, the boss should not have to look for his words.
    game.audio.prepareVoice(game.castOf('boss'), [...LINES.bossCatch, ...LINES.bossRepeat], { name: game.world.playerInfo(game.world.playerId)?.name });
    game.ui.hud.note(text, 'warn');
    game.audio.play('warning');
    game.audio.play('heartbeat');
  },
  suspicion(game, { reason }) { if (reason) game.ui.hud.note(reason[0].toUpperCase() + reason.slice(1), 'warn'); },
  stepDone(game, { next }) {
    game.ui.hud.note(next, 'good', 'Next step', 4.5);
    game.audio.play('good');
  },
  interactionStarted(game, details) { game.ui.miniGames.start(details); },
  interactionEnded(game) { game.ui.miniGames.stop(); },
  sentToDesk(game) {
    game.controller.reset();
    game.ui.hud.note('Back at your desk', '', game.input.hasTouch ? 'Push the stick or tap "Stand up" to get going.' : 'Just walk to get up.', 4);
  },
  moved(game) { game.controller.reset(); },
  caught(game, { playerId, name, reason }) {
    const isMe = playerId === game.world.playerId;
    if (isMe) {
      game.ui.miniGames.stop();
      const { world } = game;
      if (game.canWatch) {
        const star = Object.assign(world.myself, game.controller.position);
        game.ui.show.cancel();
        const title = reason[0].toUpperCase() + reason.slice(1);
        game.ui.show.play({ star, partner: world.boss, tape: 'Caught in the act', title, stamp: 'CAUGHT!', beat: 0.5, seconds: 4.4 });
        return;
      }
      game.ui.hud.showCaught();
      game.rig.shake = 1;
      game.audio.play('stamp');
    }
    game.ui.hud.note(isMe ? `Caught: ${reason}` : `${name} was caught!`, 'warn');
  },
  officeEvent(game, { title, hint }) {
    game.ui.hud.note(title, '', hint, 6);
    game.audio.play('event');
  },
  announcement(game, { playerId, from, text }) {
    game.ui.hud.note(`"${text}"`, '', `${from} on the loudspeaker`, 6);
    // First the chime, then the voice.
    setTimeout(() => game.audio.announce(game.castOf(playerId), text), 900);
  },
  chat(game, { from, text, quick, playerId }) {
    if (game.session.isOnline) game.ui.hud.addChat(from, text);
    if (!quick && playerId !== game.world.playerId) game.audio.play('message');
  },
  missionEnded(game, result) {
    if (result.won) game.saves.recordMission(result.missionId, result);
    // The last prank usually ends the mission. Its scene comes first, then the result.
    game.ui.show.afterwards(() => {
      const { mission } = game.world.hud;
      if (!game.isPlaying || mission?.id !== result.missionId || mission.status === 'running') return;
      game.audio.play(result.won ? 'win' : 'lose');
      game.ui.goTo('result', result);
      game.audio.play('stamp');
    }, result.won ? 1.6 : 1.5);
  },
  roundEnded(game, result) {
    const isBest = game.world.hud.mode === MODES.ENDLESS && game.saves.recordEndless(result.seconds);
    game.audio.play('win');
    game.ui.show.afterwards(() => { if (game.isPlaying) game.ui.goTo('roundEnd', { ...result, isBest }); }, 1.2);
  },
};

/** Extra things to see when a prank goes off. */
const PRANK_SHOWS = {
  saltyDrink: (particles, who) => particles.drops(who.x, 1.35, who.z, who.yaw),
  bitterDrink: (particles, who) => particles.drops(who.x, 1.35, who.z, who.yaw, '#6fae3d'),
  weirdDrink: (particles, who) => particles.drops(who.x, 1.35, who.z, who.yaw, '#5fd35f'),
  coldDrink: (particles, who) => particles.drops(who.x, 1.35, who.z, who.yaw, '#6b4630'),
  shuffledFiles: (particles, who, at) => particles.papers(at.x, 1.0, at.z, 16),
  comicReport: (particles, who, at) => particles.papers(at.x, 1.0, at.z, 8),
  paperStorm: (particles) => { const { x, z } = findObject('printer'); particles.papers(x, 1.2, z, 60); },
  funnyPrint: (particles) => { const { x, z } = findObject('printer'); particles.papers(x, 1.2, z, 16); },
  popcorn: (particles) => { const { x, z } = findObject('microwave'); particles.popcorn(x, 1.2, z + 0.2, 50); },
  whoopee: (particles, who) => { for (let i = 0; i < 6; i++) particles.steam(who.x, 0.6, who.z, '#cfe08a', 0.3); },
  freezing: (particles, who) => { for (let i = 0; i < 8; i++) particles.steam(who.x, 1.2, who.z, '#d8f0ff', 0.25); },
  standeeAmbush: (particles, who) => particles.confetti(who.x, 1.6, who.z, 30),
  spilledBin: (particles, who, at) => particles.papers(at.x, 0.6, at.z, 14),
  disco: (particles) => { for (const x of [7.2, 9.6, 12]) { const place = inOffice(x, 18.4); particles.confetti(place.x, 2.6, place.z, 40); } },
};
