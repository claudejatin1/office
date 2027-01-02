import { AGENT, BOSS_SENSES, SHOW_SECONDS } from '../constants.js';
import { clamp, distance, headingTo, isBehind, turnTowards } from '../geometry.js';
import { FLOORPLAN, findSeat } from '../floorplan.js';
import { BOSS } from '../roster.js';
import { EFFECTS } from '../effects.js';
import { BIG_BLOW } from '../HammerSystem.js';
import { Agent } from './Agent.js';
import { visitWashroom } from './washroom.js';

const { spots, patrol } = FLOORPLAN;

/** How often a round through the office ends in the washroom. It is far away, so not too often. */
const WASHROOM_CHANCE = 0.18;

/** After a bonk players have this long to run away. Then he wears a helmet for a while, and from the second bonk on all day. */
const TIME_TO_RUN = 1.8;
const HELMET_SECONDS = 60;
/** When somebody has taken it, he first enjoys the cool breeze. Then he notices. */
const BREEZE_SECONDS = 4;
const FEELS_COLD_AFTER = 9;

/**
 * Mr. Khurana.
 *
 * He works in his cabin, goes on rounds, talks to people, follows strange noises and hunts
 * for whoever pranked him. Whether he notices a player is decided by SuspicionSystem;
 * this class decides what he does about it.
 */
export class BossAI extends Agent {
  constructor(sim) {
    super(sim, BOSS, sim.options.bossStartsInside ? spots.bossVisitor : spots.corridorMid);
    this.kind = 'boss';
    this.seatAtDesk = findSeat('boss');
    this.state = 'arriving';
    /** While this lasts he is actively looking for the culprit. */
    this.alertUntil = 0;
    this.hasDrink = false;
    this.breakfastWaiting = false;
    this.teaDueAt = 60;
    this.arrived = false;
    /** The player he is listening to, if any. */
    this.listeningTo = null;
    /** Somebody with a hammer stands behind him. Until then nothing may distract him. */
    this.heldUntil = 0;
    this.startNewDay();
  }

  startNewDay() {
    /** 0 calm … 100 about to explode. This is the score of the whole office. */
    this.irritation = 0;
    /** Grows with every incident and makes him more careful for the rest of the day. */
    this.wariness = 0;
    /** How often he was hit from behind today, and until when he wears a helmet because of it. */
    this.bonks = 0;
    this.helmetUntil = 0;
    /** When he notices that his helmet is gone. */
    this.enjoysBreezeUntil = 0;
    this.feelsColdAt = Infinity;
  }

  update(dt) {
    super.update(dt);
    if (this.sim.time < this.feelsColdAt || this.isOccupied) return;
    this.feelsColdAt = Infinity;
    this.start(this.missHelmet());
  }

  get isAlert() { return this.sim.time < this.alertUntil; }
  get isInCabin() { return this.place?.id === 'bossCabin'; }
  /** Nothing else gets through to him right now. */
  get isOccupied() { return ['scolding', 'meeting', 'dizzy'].includes(this.state) || this.sim.time < this.heldUntil; }
  get hat() { return this.sim.time < this.helmetUntil ? 'hardHat' : null; }

  /** He is easier to fool while his attention is somewhere else. */
  get attention() {
    if (this.sim.time < this.enjoysBreezeUntil) return 0.3;
    if (this.state === 'phone') return 0.55;
    if (this.state === 'listening') return 0.5;
    if (this.state === 'relaxing') return 0.6;
    if (this.state === 'working' || this.state === 'reading') return 0.8;
    return this.isAlert ? 1.5 : 1;
  }

  // ---- Daily routine -------------------------------------------------------------

  *routine() {
    if (!this.arrived) {
      this.state = 'arriving';
      if (!this.isInCabin) {
        yield* this.walkTo(spots.officeEntry);
        yield* this.wait(this.say('bossArrives'), 'talk');
      }
      this.arrived = true;
    }
    for (;;) {
      yield* this.workInCabin();
      yield* this.doRounds();
    }
  }

  /** Where he is when a mission starts. 'away' gives players a first chance to visit his cabin. */
  setScene(scene) {
    if (scene !== 'away') return;
    this.leaveSeat();
    Object.assign(this, spots.officeEntry);
    this.arrived = true;
    this.start(this.startWithRounds());
  }

  *startWithRounds() {
    this.state = 'patrol';
    yield* this.doRounds([spots.corridorShort, spots.corridorTurn]);
  }

  /** A session at the desk made of a few small tasks. */
  *workInCabin() {
    this.state = 'walking';
    if (distance(this, spots.bossDoor) < 14) yield* this.checkWhileWalking('nameplate', spots.bossDoor);
    yield* this.sitAtDesk();
    const tasks = this.sim.random.int(3, 5);
    for (let done = 0; done < tasks; done++) {
      const choices = [
        [this.useComputer, 5, 'computer'],
        [this.makeCall, 3, 'ring'],
        [this.readFiles, 3, 'files'],
        [this.openDrawer, 1.5, 'drawer'],
        [this.relax, 1.5, 'awards', 'tv'],
        [this.drink, this.hasDrink ? 6 : 0, 'drink'],
        [this.eatBreakfast, this.breakfastWaiting ? 8 : 0, 'breakfast'],
      ];
      // A prank that is ready should not have to wait all day.
      const weighted = choices.map(([task, weight, ...triggers]) =>
        [task, weight > 0 && triggers.some((trigger) => this.sim.isArmed(trigger)) ? weight + 14 : weight]);
      yield* this.sim.random.weighted(weighted).call(this);
      if (this.sim.isArmed('climate')) this.sim.triggerPranks('climate', this);
      yield* this.wait(0.8, 'sit');
    }
    if (!this.hasDrink && this.sim.time > this.teaDueAt) {
      this.teaDueAt = this.sim.time + 70;
      yield* this.wait(this.say('bossNoTea'), 'talkSit');
    }
  }

  *sitAtDesk() {
    this.state = 'walking';
    const seated = yield* this.sitAt(this.seatAtDesk);
    if (!seated) {
      // Somebody is in HIS chair.
      const culprit = this.sim.playerById(this.sim.seatOccupants.get('boss'));
      if (culprit) { this.sim.catchPlayer(culprit, 'sitting in his chair'); return; }
    }
    this.state = 'working';
    this.sim.triggerPranks('sit', this);
    yield* this.wait(0.6, 'sit');
  }

  *useComputer() {
    this.state = 'working';
    yield* this.wait(1.6, 'type');
    this.sim.triggerPranks('computer', this);
    this.mutter('bossWork');
    yield* this.wait(this.sim.random.range(5, 9), 'type');
  }

  *makeCall() {
    this.state = 'phone';
    this.sim.playSound('phoneRing', this.sim.objectAt('bossPhone'));
    yield* this.wait(1.4, 'sit');
    this.sim.triggerPranks('ring', this);
    this.say('bossPhone');
    yield* this.wait(4.5, 'phoneSit');
    this.mutter('bossPhone', 0.8);
    yield* this.wait(this.sim.random.range(4, 7), 'phoneSit');
    this.state = 'working';
  }

  *readFiles() {
    this.state = 'reading';
    yield* this.wait(1.8, 'read');
    this.sim.triggerPranks('files', this);
    this.mutter('bossFiles', 0.6);
    yield* this.wait(this.sim.random.range(4, 7), 'read');
    this.state = 'working';
  }

  *openDrawer() {
    yield* this.wait(1.6, 'reachSit');
    this.sim.triggerPranks('drawer', this);
    yield* this.wait(1.6, 'sit');
  }

  *relax() {
    this.state = 'relaxing';
    this.sim.triggerPranks('awards', this);
    this.sim.triggerPranks('tv', this);
    this.mutter('bossRelax', 0.7);
    yield* this.wait(this.sim.random.range(4, 6), 'relax');
    this.state = 'working';
  }

  *drink() {
    this.state = 'drinking';
    yield* this.wait(1.3, 'drinkSit');
    const pranks = this.sim.triggerPranks('drink', this);
    if (pranks.length === 0) this.mutter('bossDrink', 0.8);
    yield* this.wait(2.4, pranks.length ? 'sit' : 'drinkSit');
    this.hasDrink = false;
    this.sim.touchObject('bossMug');
    this.state = 'working';
  }

  *eatBreakfast() {
    this.state = 'drinking';
    yield* this.wait(1.4, 'drinkSit');
    this.sim.triggerPranks('breakfast', this);
    yield* this.wait(2, 'drinkSit');
    this.breakfastWaiting = false;
    this.state = 'working';
  }

  /** Walk around the office and have a look at everybody. */
  *doRounds(firstStops = []) {
    this.state = 'patrol';
    this.mutter('bossPatrol', 0.9);
    this.sim.warnOffice();
    const stops = [...firstStops, ...this.sim.random.shuffle(patrol).slice(0, this.sim.random.int(2, 4))];
    for (const [trigger, spot] of [
      ['printer', spots.printer], ['clock', spots.officeEntry], ['notice', spots.noticeboard],
      ['whiteboard', spots.windowView], ['water', spots.waterDispenser],
    ]) {
      if (this.sim.isArmed(trigger)) stops.unshift({ ...spot, trigger });
    }
    for (const stop of stops) {
      yield* this.checkWhileWalking('doorway', stop);
      this.state = 'patrol';
      if (stop.trigger) {
        yield* this.wait(0.7, 'idle');
        this.sim.triggerPranks(stop.trigger, this);
        yield* this.wait(1.2, 'idle');
      }
      yield* this.lookAround(this.sim.random.range(2, 3.5));
      if (this.sim.random.chance(0.45)) yield* this.talkToSomeone();
    }
    if (this.sim.random.chance(WASHROOM_CHANCE)) yield* visitWashroom(this);
  }

  /** Walk somewhere and set off pranks that wait beside the cabin door. */
  *checkWhileWalking(trigger, target) {
    const watcher = this.#passingDoor();
    const walk = this.walkTo(target);
    for (;;) {
      const dt = yield;
      if (watcher()) this.sim.triggerPranks('doorway', this);
      const { done } = walk.next(dt);
      if (done) break;
    }
    if (distance(this, spots.bossDoor) < 1.5) this.sim.triggerPranks(trigger, this);
  }

  #passingDoor() {
    return () => distance(this, spots.bossDoor) < 1.6 && this.sim.isArmed('doorway');
  }

  *lookAround(seconds) {
    const start = this.yaw;
    let time = 0;
    while (time < seconds) {
      const dt = yield;
      time += dt;
      this.anim = 'look';
      this.yaw = turnTowards(this.yaw, start + Math.sin((time / seconds) * Math.PI * 2) * 1.3, 3 * dt);
    }
    this.anim = 'idle';
  }

  *talkToSomeone() {
    const nearby = this.sim.coworkers
      .filter((coworker) => distance(coworker, this) < 6 && coworker.isFree)
      .sort((a, b) => distance(a, this) - distance(b, this))[0];
    if (!nearby) return;
    this.state = 'talking';
    yield* this.chase(() => nearby, { speed: AGENT.walkSpeed, near: 1.25, seconds: 5, anim: 'walk' });
    yield* this.face(nearby);
    const seconds = this.say('bossTalk', { name: nearby.name }) + 0.5;
    nearby.interrupt(nearby.listenTo(this, seconds));
    yield* this.wait(seconds, 'talk');
    this.state = 'patrol';
  }

  // ---- Reactions ---------------------------------------------------------------------

  /** A prank went off. The angrier he gets, the more likely he starts hunting. */
  onPrank(effect) {
    this.irritation = clamp(this.irritation + effect.irritation, 0, 100);
    this.wariness = clamp(this.wariness + 3, 0, 60);
    this.interrupt(this.reactAndMaybeHunt(effect));
  }

  *reactAndMaybeHunt(effect) {
    yield* this.reactOnTheSpot(effect);
    const anger = 0.25 + this.irritation / 160 + this.wariness / 200;
    if (this.sim.random.chance(anger)) this.start(this.huntForPrankster());
  }

  /** Something made a noise. Loudness is 0-1. */
  hear(noise, loudness) {
    if (this.isOccupied || loudness < 0.12) return;
    if (this.state === 'investigating' && this.sim.random.chance(0.5)) return;
    if (this.state === 'phone' && loudness < 0.45) return;
    if (noise.kind === 'footsteps' && loudness < 0.4) return;
    this.start(this.investigate(noise));
  }

  *investigate(place, { hurry = false, playerId = null } = {}) {
    this.state = 'investigating';
    this.alertUntil = Math.max(this.alertUntil, this.sim.time + 10);
    this.say('bossInvestigate');
    if (!this.seat) yield* this.face(place, 0.5);
    yield* this.walkTo(place, { speed: hurry ? AGENT.hurrySpeed : AGENT.walkSpeed * 1.25, near: 0.9 });
    this.sim.emit('bossArrivedAt', { zone: this.place?.id });
    yield* this.lookAround(3.2);
    const suspect = playerId && this.sim.playerById(playerId);
    if (suspect && distance(suspect, this) < 6) yield* this.lookAround(1.5);
    this.mutter('bossNothing', 0.9);
    yield* this.wait(1);
  }

  *huntForPrankster() {
    this.state = 'searching';
    this.alertUntil = this.sim.time + 22;
    yield* this.wait(this.say('bossHunt'), 'angry');
    yield* this.walkTo(spots.bossDoor, { speed: AGENT.hurrySpeed, anim: 'run' });
    yield* this.lookAround(2.4);
    yield* this.searchOffice();
  }

  /** First where he last saw somebody odd, then anywhere. */
  *searchOffice() {
    const suspect = this.sim.suspicion.mostSuspected();
    const stops = this.sim.random.shuffle(patrol.slice(0, 6)).slice(0, 2);
    if (suspect) stops.unshift({ x: suspect.lastSeenX, z: suspect.lastSeenZ });
    for (const stop of stops) {
      yield* this.walkTo(stop, { speed: AGENT.walkSpeed * 1.35, near: 0.8 });
      yield* this.lookAround(2.2);
    }
  }

  /** Somebody told on a player. */
  receiveReport(player, place) {
    if (this.isOccupied) return;
    this.wariness = clamp(this.wariness + 5, 0, 60);
    this.start(this.investigate(place, { hurry: true, playerId: player.id }));
  }

  /** The suspicion meter crossed the first warning. */
  growSuspicious(player) {
    if (this.sim.time - this.lastSpoke > 4) this.say('bossSuspicious', { name: player.name });
    this.alertUntil = Math.max(this.alertUntil, this.sim.time + 8);
    if (!this.seat && (this.state === 'patrol' || this.state === 'talking')) {
      this.interrupt(this.stareAt(player));
    }
  }

  *stareAt(player) {
    let left = 1.6;
    while (left > 0) {
      const dt = yield;
      left -= dt;
      this.anim = 'suspicious';
      this.yaw = turnTowards(this.yaw, headingTo(this, player), 6 * dt);
    }
  }

  /**
   * @param {object} details
   *   excuse    seconds the player needs for an excuse. He lets them finish, just about.
   *   line      what he says, if it is something special
   *   isBonked  he needs a moment first, because of the stars
   */
  scold(player, details = {}) {
    this.start(this.scoldScript(player, details));
  }

  *scoldScript(player, { excuse = 0, line = null, isBonked = false }) {
    const mySpeechBegins = this.sim.time + excuse;
    this.state = 'scolding';
    if (isBonked) yield* this.wait(1.1, this.starPose);
    this.leaveSeat();
    const again = this.sim.suspicion.offences(player.id) > 1;
    yield* this.chase(() => player, { near: 1.2, seconds: 3.5 });
    yield* this.face(player, 0.25);
    if (this.sim.time < mySpeechBegins) yield* this.wait(mySpeechBegins - this.sim.time, 'angry');
    const seconds = this.say(line ?? (again ? 'bossRepeat' : 'bossCatch'), { name: player.name });
    this.sim.keepCaught(player, seconds);
    yield* this.wait(Math.max(3, seconds), 'scold');
    this.alertUntil = this.sim.time + 6;
    this.wariness = clamp(this.wariness + 4, 0, 60);
  }

  // ---- The toy hammer ------------------------------------------------------------------------

  /** Can this player hit him without being seen? From behind, or in the dark. Not twice in a row. */
  suspectsNothing(player) {
    if (this.hat || this.state === 'dizzy') return false;
    return isBehind(this, player) || this.sim.isDark(this);
  }

  wearHelmet(seconds = Infinity) {
    this.helmetUntil = this.sim.time + seconds;
    this.feelsColdAt = Infinity;
  }

  /** A player has taken it off his head. */
  loseHelmet() {
    this.helmetUntil = 0;
    this.enjoysBreezeUntil = this.sim.time + BREEZE_SECONDS;
    this.feelsColdAt = this.sim.time + FEELS_COLD_AFTER;
  }

  *missHelmet() {
    this.state = 'searching';
    this.alertUntil = this.sim.time + 18;
    yield* this.wait(this.say('bossHelmetGone'), this.isSitting ? 'talkSit' : 'shocked');
    yield* this.searchOffice();
  }

  holdStill(seconds) {
    this.heldUntil = this.sim.time + seconds + 0.2;
    super.holdStill(seconds);
  }

  getHit(player, isSurprise) {
    if (!isSurprise) {
      if (this.state === 'dizzy') return;
      this.irritation = clamp(this.irritation + 12, 0, 100);
      this.sim.catchPlayer(player, 'hitting the boss', { line: this.hat ? 'bossHelmet' : 'bossWasHit', isBonked: !this.hat });
      return;
    }
    this.bonks++;
    this.feelsColdAt = Infinity;
    this.irritation = clamp(this.irritation + 22, 0, 100);
    this.wariness = clamp(this.wariness + 6, 0, 60);
    this.sim.endlessMeter = Math.min(100, this.sim.endlessMeter + 35);
    // A meeting goes on, whatever happens.
    if (this.state === 'meeting') this.interrupt(this.countStars());
    else this.start(this.countStarsAndHunt(player));
    this.anim = this.starPose;
  }

  /** He would not even notice a fire drill now. */
  *countStars() {
    const before = this.state;
    const speechless = 0.6;
    this.state = 'dizzy';
    try {
      yield* this.wait(speechless, this.starPose);
      this.say(this.sim.missions.finale ?? 'bossBonked');
      const restOfScene = SHOW_SECONDS - BIG_BLOW.lands - speechless;
      yield* this.wait(restOfScene + TIME_TO_RUN, this.starPose);
    } finally {
      this.state = before;
    }
  }

  /** Whoever did it should be gone by the time the helmet is on. */
  *countStarsAndHunt({ x, z }) {
    yield* this.countStars();
    this.state = 'searching';
    this.alertUntil = this.sim.time + 24;
    const isFirst = this.bonks <= 1;
    this.wearHelmet(isFirst ? HELMET_SECONDS : Infinity);
    this.sim.playSound('helmet', this);
    yield* this.wait(this.say(isFirst ? 'bossHelmetOn' : 'bossHelmetStays'), this.isSitting ? 'talkSit' : 'angry');
    if (this.seat) yield* this.standUp();
    yield* this.face({ x, z }, 0.5);
    const suspect = this.#whoIsThere();
    if (suspect) { this.sim.catchPlayer(suspect, 'standing right behind him', { line: 'bossWasHit' }); return; }
    yield* this.lookAround(2.4);
    yield* this.searchOffice();
  }

  /** The nearest player he can see. People who are typing do not hit anybody. */
  #whoIsThere() {
    const { players, suspicion } = this.sim;
    return [...players.values()]
      .filter((player) => player.anim !== 'type' && distance(player, this) < 6 && suspicion.canSee(this, player, BOSS_SENSES, this.attention))
      .sort((a, b) => distance(a, this) - distance(b, this))[0] ?? null;
  }

  // ---- Conversations with players ----------------------------------------------------------

  /** A player asks a pointless question. He has to listen. */
  beDistracted(player, seconds) {
    this.start(this.listenPolitely(player, seconds));
  }

  *listenPolitely(player, seconds) {
    const wasSeated = Boolean(this.seat);
    this.state = 'listening';
    this.listeningTo = this.sim.players.has(player.id) ? player.id : null;
    this.say('bossListen');
    let left = seconds;
    try {
      while (left > 0) {
        const dt = yield;
        left -= dt;
        this.state = 'listening';
        if (!wasSeated) this.yaw = turnTowards(this.yaw, headingTo(this, player), 7 * dt);
        this.anim = wasSeated ? 'talkSit' : 'listen';
        if (distance(this, player) > 3.4) break;
      }
    } finally {
      this.listeningTo = null;
    }
    yield* this.wait(this.say('bossListenEnd'), wasSeated ? 'talkSit' : 'talk');
  }

  /** A player or the peon hands him something to drink. */
  receiveDrink(item, by) {
    this.hasDrink = true;
    this.teaDueAt = this.sim.time + 150;
    if (EFFECTS[item.drink]) this.sim.arm('bossMug', item.drink, by);
    this.sim.touchObject('bossMug');
  }

  /** The phone on his desk rings, so he hurries back to it. */
  *answerPhone() {
    this.state = 'walking';
    const seated = yield* this.sitAt(this.seatAtDesk);
    if (!seated) return;
    this.sim.triggerPranks('sit', this);
    this.state = 'phone';
    yield* this.wait(0.8, 'phoneSit');
    this.sim.emit('callAnswered', {});
    this.say('bossPhoneTrick');
    this.sim.triggerPranks('ring', this);
    yield* this.wait(4, 'phoneSit');
    this.irritation = clamp(this.irritation + 4, 0, 100);
    this.state = 'working';
  }

  // ---- Office events -----------------------------------------------------------------------------

  /** Walk from desk to desk and check what is on every screen. */
  *inspectScreens() {
    this.state = 'patrol';
    this.alertUntil = this.sim.time + 30;
    yield* this.wait(this.say('bossInspection'), 'point');
    for (const stop of this.sim.random.shuffle(patrol.slice(0, 6)).slice(0, 4)) {
      yield* this.checkWhileWalking('doorway', stop);
      this.state = 'patrol';
      yield* this.lookAround(3);
      this.mutter('bossPatrol', 0.6);
    }
  }

  *joinDrill(point, seconds) {
    this.state = 'patrol';
    this.say('drill');
    yield* this.walkTo(point, { speed: AGENT.walkSpeed * 1.3 });
    yield* this.wait(seconds, 'idle');
  }

  *holdMeeting(seconds = 30) {
    this.state = 'meeting';
    this.say('bossMeeting');
    yield* this.wait(1.4, 'talk');
    yield* this.walkTo(spots.meetingFront, { speed: AGENT.walkSpeed * 1.2 });
    this.yaw = Math.PI;
    yield* this.wait(5, 'talk');
    this.sim.emit('meetingStarted', {});
    this.sim.triggerPranks('meeting', this);
    let left = seconds;
    while (left > 0) {
      this.state = 'meeting';
      this.mutter('bossMeetingTalk', 0.9);
      const pause = this.sim.random.range(4, 6);
      yield* this.wait(pause, 'present');
      left -= pause;
    }
    this.sim.emit('meetingEnded', {});
  }
}
