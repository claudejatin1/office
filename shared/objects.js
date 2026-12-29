import { ITEMS, SUPPLIES } from './items.js';

/**
 * What can be done with every kind of object.
 *
 * Action fields:
 *   label      text on the button
 *   game       mini-game: hold | mash | timing | sequence | dial | memory | instant
 *   seconds    how long it takes (also the minimum the server accepts)
 *   suspicion  0 innocent … 3 outrageous, if somebody is watching
 *   effect     prank left behind (see effects.js)
 *   needs      item that must be in your hand (used up unless `keeps`)
 *   gives      item you end up holding
 *   noise      how many metres away it can be heard
 *   special    extra behaviour handled by InteractionManager
 *   target     what the dial must show
 */
export const OBJECT_TYPES = Object.freeze({
  // ---- Boss's cabin -------------------------------------------------------
  bossComputer: {
    name: "Boss's computer",
    actions: {
      wallpaper: { label: 'Change wallpaper', game: 'sequence', seconds: 2.5, suspicion: 3, effect: 'wallpaper' },
      flipScreen: { label: 'Flip the screen', game: 'dial', target: '180°', seconds: 2, suspicion: 3, effect: 'flippedScreen' },
      swapKeys: { label: 'Swap the keys', game: 'memory', seconds: 3, suspicion: 3, effect: 'swappedKeys' },
      reverseMouse: { label: 'Reverse the mouse', game: 'timing', seconds: 1.5, suspicion: 3, effect: 'reversedMouse' },
    },
  },
  bossChair: {
    name: "Boss's chair",
    actions: {
      squeak: { label: 'Loosen it until it squeaks', game: 'mash', seconds: 2, suspicion: 3, effect: 'squeakyChair' },
      lower: { label: 'Make it sink', game: 'timing', seconds: 1.5, suspicion: 3, effect: 'lowChair' },
      cushion: { label: 'Hide the whoopee cushion', game: 'hold', seconds: 2, suspicion: 3, needs: 'whoopeeCushion', effect: 'whoopee' },
    },
  },
  bossMug: {
    name: "Boss's mug",
    actions: {
      salt: { label: 'Add salt', game: 'timing', seconds: 1.5, suspicion: 3, needs: 'saltJar', effect: 'saltyDrink' },
      sugar: { label: 'Add ALL the sugar', game: 'mash', seconds: 2, suspicion: 2, needs: 'sugarJar', effect: 'sweetDrink' },
      cold: { label: 'Swap in cold coffee', game: 'hold', seconds: 1.5, suspicion: 2, needs: 'coldCoffee', effect: 'coldDrink' },
      bitter: { label: 'Swap in gourd juice', game: 'hold', seconds: 1.5, suspicion: 3, needs: 'karelaJuice', effect: 'bitterDrink' },
      mystery: { label: 'Swap in mystery coffee', game: 'hold', seconds: 1.5, suspicion: 2, needs: 'weirdCoffee', effect: 'weirdDrink' },
    },
  },
  bossPhone: {
    name: "Boss's phone",
    actions: {
      ringtone: { label: 'Set a chicken ringtone', game: 'sequence', seconds: 2.5, suspicion: 3, effect: 'chickenRing' },
      tapeReceiver: { label: 'Tape down the receiver', game: 'hold', seconds: 2, suspicion: 3, needs: 'tape', effect: 'tapedPhone' },
    },
  },
  bossFiles: {
    name: "Boss's files",
    actions: {
      shuffle: { label: 'Shuffle the pages', game: 'memory', seconds: 3, suspicion: 3, effect: 'shuffledFiles' },
      swapReport: { label: 'Swap report for comic', game: 'hold', seconds: 2, suspicion: 3, needs: 'comicBook', effect: 'comicReport' },
    },
  },
  bossDrawer: {
    name: "Boss's drawers",
    actions: {
      takePen: { label: 'Take the golden pen', game: 'timing', seconds: 1.5, suspicion: 3, gives: 'bossPen', effect: 'missingPen', unlessEffect: 'missingPen' },
      hideDuck: { label: 'Hide the rubber duck', game: 'hold', seconds: 1.5, suspicion: 3, needs: 'rubberDuck', effect: 'duckDrawer' },
    },
  },
  acPanel: {
    name: 'AC controls',
    actions: {
      freeze: { label: 'Set to 16°', game: 'dial', target: '16°', seconds: 2, suspicion: 2, effect: 'freezing' },
      heat: { label: 'Set to 30°', game: 'dial', target: '30°', seconds: 2, suspicion: 2, effect: 'boiling' },
    },
  },
  awardShelf: {
    name: 'Award shelf',
    actions: {
      turnAround: { label: 'Turn the awards around', game: 'hold', seconds: 2.5, suspicion: 2, effect: 'backwardAwards' },
      swapTrophy: { label: 'Swap in the spoon trophy', game: 'timing', seconds: 1.5, suspicion: 3, needs: 'spoonTrophy', effect: 'spoonAward' },
    },
  },
  bossTv: {
    name: "Boss's TV",
    actions: { cartoon: { label: 'Switch to cartoons', game: 'dial', target: 'CH 7', seconds: 2, suspicion: 2, noise: 4, effect: 'cartoons' } },
  },
  bossNameplate: {
    name: "Boss's nameplate",
    actions: { rename: { label: 'Give him a new title', game: 'mash', seconds: 2.5, suspicion: 3, needs: 'marker', keeps: true, effect: 'renamedBoss' } },
  },
  bossDoorway: {
    name: 'Outside the cabin door',
    hiddenUnless: 'standee',
    actions: { ambush: { label: 'Stand the standee here', game: 'hold', seconds: 1.5, suspicion: 2, needs: 'standee', effect: 'standeeAmbush' } },
  },

  // ---- Office floor -------------------------------------------------------
  printer: {
    name: 'Printer',
    actions: {
      funnyPrint: { label: 'Print moustache portraits', game: 'sequence', seconds: 2.5, suspicion: 2, noise: 5, effect: 'funnyPrint' },
      hundredCopies: { label: 'Print 100 blank pages', game: 'timing', seconds: 1.5, suspicion: 2, noise: 8, effect: 'paperStorm' },
      jam: { label: 'Jam the paper', game: 'mash', seconds: 2, suspicion: 2, noise: 4, effect: 'jammed' },
      printNotice: { label: 'Print a fake notice', game: 'hold', seconds: 2.5, suspicion: 1, noise: 4, gives: 'fakeNotice' },
    },
  },
  wallClock: {
    name: 'Wall clock',
    actions: {
      fastForward: { label: 'Turn it to lunch time', game: 'dial', target: '1:00', seconds: 2, suspicion: 2, effect: 'clockFast' },
      rewind: { label: 'Turn it back to nine', game: 'dial', target: '9:00', seconds: 2, suspicion: 2, effect: 'clockSlow' },
    },
  },
  noticeboard: {
    name: 'Noticeboard',
    actions: {
      pinNotice: { label: 'Pin the fake notice', game: 'hold', seconds: 2, suspicion: 2, needs: 'fakeNotice', effect: 'fakeNotice' },
      rearrange: { label: 'Mix up the notices', game: 'memory', seconds: 3, suspicion: 2, effect: 'jumbledNotices' },
    },
  },
  lightSwitch: {
    name: 'Light switches',
    actions: {
      lightsOff: { label: 'Lights off', game: 'instant', seconds: 0.4, suspicion: 2, effect: 'lightsOff', unlessEffect: 'lightsOff' },
      lightsOn: { label: 'Lights on', game: 'instant', seconds: 0.4, suspicion: 0, special: 'lightsOn', onlyIfEffect: 'lightsOff' },
      disco: { label: 'Disco mode!', game: 'mash', seconds: 2, suspicion: 3, effect: 'disco', unlessEffect: 'disco' },
    },
  },
  speaker: {
    name: 'Office speaker',
    actions: { playSong: { label: 'Play a party song', game: 'sequence', seconds: 2.5, suspicion: 2, effect: 'loudSong', unlessEffect: 'loudSong' } },
  },
  whiteboard: {
    name: 'Whiteboard',
    actions: { doodle: { label: 'Draw the boss', game: 'sequence', seconds: 2.5, suspicion: 3, needs: 'marker', keeps: true, effect: 'doodle' } },
  },
  dustbin: {
    name: 'Dustbin',
    actions: {
      hideItem: { label: 'Hide what you are holding', game: 'hold', seconds: 1.2, suspicion: 1, special: 'hideItem', needs: 'any' },
      knockOver: { label: 'Knock it over', game: 'instant', seconds: 0.5, suspicion: 2, effect: 'spilledBin', unlessEffect: 'spilledBin' },
    },
  },
  tree: {
    name: 'Christmas tree',
    actions: { sing: { label: 'Make it sing', game: 'sequence', seconds: 2.5, suspicion: 2, effect: 'singingTree', unlessEffect: 'singingTree' } },
  },
  deskPhone: {
    name: 'Desk phone',
    actions: { prankCall: { label: "Call the boss's phone", game: 'hold', seconds: 2, suspicion: 1, special: 'callBoss', cooldown: 12 } },
  },
  meetingTv: {
    name: 'Presentation screen',
    actions: { wrongSlides: { label: 'Load the cat slides', game: 'sequence', seconds: 3, suspicion: 2, effect: 'wrongSlides' } },
  },
  supplyShelf: {
    name: 'Supply shelf',
    actions: Object.fromEntries(SUPPLIES.map((item) => [
      `take-${item}`, { label: ITEMS[item].name, game: 'instant', seconds: 0.5, suspicion: 0, gives: item },
    ])),
  },
  deskComputer: {
    name: "Coworker's desk",
    actions: {
      notification: { label: 'Send "You won!" pop-up', game: 'sequence', seconds: 2.5, suspicion: 2, effect: 'fakeNotification' },
      wallpaper: { label: 'Set potato wallpaper', game: 'timing', seconds: 1.5, suspicion: 2, effect: 'coworkerWallpaper' },
      wrap: { label: 'Cover it in sticky notes', game: 'mash', seconds: 3, suspicion: 2, needs: 'stickyNotes', effect: 'stickyWrapped' },
      hideCricket: { label: 'Hide the cricket toy', game: 'hold', seconds: 1.5, suspicion: 2, needs: 'cricketToy', effect: 'chirping' },
      takeStapler: { label: 'Borrow the stapler', game: 'timing', seconds: 1.2, suspicion: 2, gives: 'stapler', effect: 'missingStapler', unlessEffect: 'missingStapler' },
      plantStapler: { label: 'Plant the stapler here', game: 'hold', seconds: 1.2, suspicion: 2, needs: 'stapler', effect: 'framedCoworker' },
    },
  },

  // ---- Corridors and reception ----------------------------------------------
  waterDispenser: {
    name: 'Water dispenser',
    actions: {
      burp: { label: 'Make it burp', game: 'timing', seconds: 1.5, suspicion: 1, effect: 'burpingWater' },
      drink: { label: 'Drink water', game: 'hold', seconds: 1.5, suspicion: 0, special: 'drinkWater' },
    },
  },
  standee: {
    name: 'Cardboard standee',
    actions: { carry: { label: 'Pick up the standee', game: 'hold', seconds: 1.2, suspicion: 1, gives: 'standee', special: 'takeStandee' } },
  },
  football: {
    name: 'Footballs',
    actions: { kick: { label: 'Kick it at the wall', game: 'timing', seconds: 1, suspicion: 1, noise: 45, special: 'kickBall', cooldown: 8 } },
  },
  receptionBell: {
    name: 'Reception bell',
    actions: { ring: { label: 'DING DING DING', game: 'mash', seconds: 1.5, suspicion: 1, noise: 80, special: 'ringBell', cooldown: 8 } },
  },
  receptionMic: {
    name: 'Announcement mic',
    actions: { announce: { label: 'Make an announcement', game: 'sequence', seconds: 3, suspicion: 2, special: 'announce', cooldown: 25 } },
  },

  // ---- Pantry and washrooms --------------------------------------------------
  coffeeMachine: {
    name: 'Coffee machine',
    actions: {
      brewCoffee: { label: 'Make coffee', game: 'hold', seconds: 2, suspicion: 0, gives: 'coffee' },
      weirdBrew: { label: 'Invent a mystery coffee', game: 'sequence', seconds: 2.5, suspicion: 1, gives: 'weirdCoffee' },
      gurgle: { label: 'Make it gurgle', game: 'mash', seconds: 2, suspicion: 1, effect: 'gurgling', unlessEffect: 'gurgling' },
    },
  },
  teaStation: {
    name: 'Tea station',
    actions: {
      brewTea: { label: 'Make tea', game: 'hold', seconds: 2, suspicion: 0, gives: 'tea' },
      swapJars: { label: 'Swap salt and sugar', game: 'timing', seconds: 1.5, suspicion: 2, effect: 'swappedJars' },
    },
  },
  jars: {
    name: 'Salt and sugar',
    actions: {
      takeSalt: { label: 'Take the salt', game: 'instant', seconds: 0.5, suspicion: 0, gives: 'saltJar' },
      takeSugar: { label: 'Take the sugar', game: 'instant', seconds: 0.5, suspicion: 0, gives: 'sugarJar' },
    },
  },
  teaTray: {
    name: 'Tea tray',
    actions: {
      swapCups: { label: "Swap the boss's cup", game: 'timing', seconds: 1.5, suspicion: 2, effect: 'swappedCups' },
      extraSugar: { label: 'Ten sugars for the boss', game: 'mash', seconds: 2, suspicion: 2, needs: 'sugarJar', effect: 'sugarBomb' },
      takeTray: { label: 'Take the tray', game: 'hold', seconds: 1.2, suspicion: 2, gives: 'teaTray', effect: 'missingTray', unlessEffect: 'missingTray' },
      returnTray: { label: 'Put the tray back', game: 'hold', seconds: 1, suspicion: 0, needs: 'teaTray', special: 'returnTray' },
    },
  },
  fridge: {
    name: 'Refrigerator',
    actions: {
      rearrange: { label: 'Rearrange everything', game: 'memory', seconds: 3, suspicion: 2, effect: 'fridgeTetris' },
      takeColdCoffee: { label: 'Take cold coffee', game: 'hold', seconds: 1, suspicion: 0, gives: 'coldCoffee' },
      takeKarela: { label: 'Take gourd juice', game: 'hold', seconds: 1, suspicion: 0, gives: 'karelaJuice' },
    },
  },
  cupShelf: {
    name: 'Cup shelf',
    actions: { takeCups: { label: 'Take a stack of cups', game: 'timing', seconds: 1.2, suspicion: 2, gives: 'cups', special: 'takeCups' } },
  },
  microwave: {
    name: 'Microwave',
    actions: { popcorn: { label: 'Start a popcorn storm', game: 'dial', target: '9:99', seconds: 2, suspicion: 1, effect: 'popcorn', unlessEffect: 'popcorn' } },
  },
  snackShelf: {
    name: 'Breakfast shelf',
    actions: {
      takeSamosa: { label: 'Take a samosa', game: 'hold', seconds: 1, suspicion: 0, gives: 'samosa' },
      swapBreakfast: { label: "Swap the boss's breakfast", game: 'hold', seconds: 2, suspicion: 2, needs: 'rubberSamosa', effect: 'rubberBreakfast' },
    },
  },
  handDryer: {
    name: 'Hand dryer',
    actions: { turbo: { label: 'Turbo mode', game: 'mash', seconds: 1.5, suspicion: 1, effect: 'turboDryer', unlessEffect: 'turboDryer' } },
  },
});

/** Is this action possible right now? */
export function isActionAvailable(action, objectState, heldItem) {
  const effects = objectState?.effects ?? {};
  if (action.unlessEffect && effects[action.unlessEffect]) return false;
  if (action.onlyIfEffect && !effects[action.onlyIfEffect]) return false;
  if (action.effect && effects[action.effect]) return false;
  if (action.needs === 'any') return Boolean(heldItem);
  if (action.needs) return heldItem === action.needs;
  if (action.gives) return !heldItem;
  return true;
}
