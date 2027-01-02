import { AGENT } from '../constants.js';
import { distance } from '../geometry.js';
import { FLOORPLAN } from '../floorplan.js';
import { PEON } from '../roster.js';
import { ITEMS } from '../items.js';
import { Agent } from './Agent.js';

const { spots } = FLOORPLAN;

/**
 * Shankar, the peon.
 *
 * His round: brew tea → load the tray → walk to the office → serve the boss → serve a few
 * desks → collect empty cups → walk back → wash up → short break. Players can tamper with
 * almost every step, and he really does walk the whole way.
 */
export class PeonAI extends Agent {
  constructor(sim) {
    super(sim, PEON, spots.teaCounter);
    this.kind = 'peon';
    this.state = 'brewing';
    this.round = 0;
    /** Coworker ids a player told him to serve first. */
    this.wrongOrder = null;
    this.nextWarningAt = 0;
    // Twenty years in this office. Nothing stops him, and he does not spill a drop.
    this.hitsToPassOut = Infinity;
  }

  get isFree() { return this.state === 'break' || this.state === 'brewing'; }

  *routine() {
    for (;;) {
      this.round++;
      yield* this.brewTea();
      yield* this.loadTray();
      yield* this.serveOffice();
      yield* this.collectCups();
      yield* this.washUp();
      yield* this.takeBreak();
    }
  }

  /** Put him at a useful point of his round when a mission starts. */
  setScene(scene) {
    if (scene === 'away') {
      this.leaveSeat();
      Object.assign(this, spots.officeEntry);
      this.batch = { drink: 'normal', by: null };
      this.held = 'teaTray';
      this.start(this.finishRoundThenContinue());
    } else if (scene === 'pantry') {
      this.leaveSeat();
      Object.assign(this, spots.cafeC);
      this.held = null;
      this.start(this.breakThenContinue());
    }
  }

  *finishRoundThenContinue() {
    yield* this.serveOffice();
    yield* this.collectCups();
    yield* this.washUp();
    yield* this.takeBreak();
  }

  *breakThenContinue() {
    this.state = 'break';
    this.mutter('peonBreak', 1);
    yield* this.wait(22, 'drink');
  }

  *brewTea() {
    this.state = 'brewing';
    yield* this.walkTo(spots.teaCounter);
    this.yaw = spots.teaCounter.yaw;
    this.sim.playSound('kettle', this);
    this.mutter('peonBrew', 0.7);
    this.batch = { drink: 'normal', by: null };
    const swapped = this.sim.triggerPranks('brew', this)[0];
    if (swapped) this.batch = { drink: 'saltyDrink', by: swapped.by };
    yield* this.wait(this.round === 1 ? 4 : 9, 'press');
  }

  *loadTray() {
    this.state = 'loading';
    yield* this.walkTo(spots.trayCounter);
    this.yaw = spots.trayCounter.yaw;
    while (this.sim.isArmed('cups')) {
      this.sim.triggerPranks('cups', this);
      yield* this.wait(5, 'search');
    }
    if (this.sim.isArmed('tray')) {
      this.sim.triggerPranks('tray', this);
      yield* this.wait(6, 'search');
      yield* this.walkTo(spots.pantryChatC);
      yield* this.wait(3, 'search');
      yield* this.walkTo(spots.trayCounter);
    }
    yield* this.wait(3, 'press');
    // The cups are on the tray from here on, so tampering is over.
    for (const prank of this.sim.triggerPranks('serve', this)) {
      this.batch = { drink: prank.id === 'sugarBomb' ? 'sweetDrink' : 'weirdDrink', by: prank.by };
      yield* this.wait(1.5, 'think');
    }
    this.sim.emit('trayLeaves', {});
    this.held = 'teaTray';
  }

  *serveOffice() {
    this.state = 'serving';
    const deliveries = [];
    if (this.wrongOrder) {
      deliveries.push(this.sim.coworker(this.wrongOrder));
      this.sim.emit('teaMisdelivered', { npcId: this.wrongOrder });
      this.wrongOrder = null;
    } else {
      deliveries.push(this.sim.boss);
    }
    const hungry = this.sim.random.shuffle(this.sim.coworkers.filter((person) => person.place?.id === 'office' || (person.seat && person.state !== 'washroom')));
    deliveries.push(...hungry.slice(0, 4));
    for (const person of deliveries) {
      if (person) yield* this.serve(person);
    }
  }

  *serve(person) {
    const isBoss = person === this.sim.boss;
    const getSpot = () => {
      if (isBoss && person.isInCabin) return spots.bossVisitor;
      return person.seat ? person.seat.approach : person;
    };
    const reached = yield* this.chase(getSpot, { speed: AGENT.walkSpeed * 1.05, near: 0.95, seconds: 75, anim: 'walk' });
    if (!reached) return;
    yield* this.face(person);
    if (isBoss) {
      this.say('peonBoss');
      const drink = this.batch.drink === 'normal' ? ITEMS.tea : { drink: this.batch.drink };
      person.receiveDrink(drink, this.batch.by);
      if (this.round % 2 === 1) {
        person.breakfastWaiting = true;
        this.sim.moveBreakfastToBoss();
        this.mutter('peonBreakfast', 1);
      }
      this.sim.emit('bossServed', {});
    } else {
      this.say('peonServe');
      if (person.isFree && person.seat) person.interrupt(person.wait(4, 'drinkSit'));
    }
    this.sim.playSound('cup', this);
    yield* this.wait(2, 'serve');
    this.#warnFriends();
  }

  *collectCups() {
    this.state = 'collecting';
    const visited = this.sim.random.shuffle(this.sim.coworkers.filter((person) => person.seat && person.state !== 'washroom')).slice(0, 2);
    for (const person of visited) {
      yield* this.chase(() => (person.seat ? person.seat.approach : person), { speed: AGENT.walkSpeed, near: 0.9, seconds: 20, anim: 'walk' });
      this.mutter('peonCollect', 0.7);
      this.sim.playSound('cup', this);
      yield* this.wait(1.6, 'serve');
    }
  }

  *washUp() {
    this.state = 'returning';
    yield* this.walkTo(spots.sink);
    this.held = null;
    this.yaw = spots.sink.yaw;
    this.sim.playSound('tap', this);
    yield* this.wait(5, 'wash');
  }

  *takeBreak() {
    this.state = 'break';
    yield* this.walkTo(this.sim.random.pick([spots.pantryChatA, spots.cafeA, spots.cafeC]));
    this.mutter('peonBreak', 0.9);
    this.held = 'tea';
    yield* this.wait(this.sim.random.range(6, 11), 'drink');
    this.held = null;
  }

  /** He likes people who are nice to him and drops a hint when the boss is close. */
  #warnFriends() {
    if (this.sim.time < this.nextWarningAt) return;
    for (const player of this.sim.players.values()) {
      if (player.peonFriend && distance(player, this) < 5 && distance(this.sim.boss, player) < 7) {
        this.nextWarningAt = this.sim.time + 20;
        this.say('peonWarn');
        return;
      }
    }
  }

  *holdHead(by) {
    yield* this.wait(0.7, 'bonked');
    yield* this.face(by);
    yield* this.wait(this.say('peonHit'), this.held ? 'idle' : 'shrug');
  }

  /** A player tells him to serve somebody else first. */
  misdirect(coworkerId) {
    this.wrongOrder = coworkerId;
    this.say('peonMisled', { name: this.sim.coworker(coworkerId).name });
    this.interrupt(this.wait(1.6, this.held ? 'idle' : 'think'));
  }
}
