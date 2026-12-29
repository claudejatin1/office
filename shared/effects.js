/**
 * What a prank does once it has been set up.
 *
 *   trigger     the moment it goes off, e.g. 'sit' when somebody uses the boss's chair.
 *               'now' means it happens straight away.
 *   irritation  how much it annoys the boss (0-100 scale)
 *   points      mischief points for the prankster when it goes off
 *   pose        animation the victim plays
 *   lines       what the victim says
 *   lasts       seconds before an untouched prank fades away (default: stays armed)
 *   cancels     other effects on the same object that this one replaces
 */
export const EFFECTS = Object.freeze({
  // Boss's desk
  wallpaper: { name: 'Goat wallpaper', trigger: 'computer', irritation: 12, points: 120, pose: 'shocked', lines: ['Why is there a goat on my desktop? Why is it wearing MY tie?', 'This is not the company wallpaper. This is a goat.'] },
  flippedScreen: { name: 'Upside-down screen', trigger: 'computer', irritation: 14, points: 140, pose: 'confused', lines: ['Why is Excel hanging from the ceiling?!', 'Everything is upside down. Even the profits!'] },
  swappedKeys: { name: 'Swapped keys', trigger: 'computer', irritation: 12, points: 130, pose: 'facepalm', lines: ['I typed "Regards" and it says "Pickles"!', 'Who moved my letter E? I NEED MY E!'] },
  reversedMouse: { name: 'Reversed mouse', trigger: 'computer', irritation: 10, points: 110, pose: 'confused', lines: ['I go left, it goes right. Just like my team!', 'Even the mouse does not listen to me.'] },
  squeakyChair: { name: 'Squeaky chair', trigger: 'sit', irritation: 10, points: 100, pose: 'shocked', sound: 'squeak', lines: ['EEEK! Who said that?', 'The chair is squeaking. I bought it with my OWN budget!'] },
  lowChair: { name: 'Sinking chair', trigger: 'sit', irritation: 12, points: 120, pose: 'confused', sound: 'slideDown', lines: ['Why am I shorter than my own desk?', 'I am sinking. Is this a metaphor?'] },
  whoopee: { name: 'Whoopee cushion', trigger: 'sit', irritation: 18, points: 180, pose: 'shocked', sound: 'whoopee', lines: ['THAT WAS THE CHAIR! THE CHAIR!', 'Nobody heard that. NOBODY.'] },
  saltyDrink: { name: 'Salty tea', trigger: 'drink', irritation: 16, points: 160, pose: 'spit', sound: 'spit', lines: ['PFFFT! Is this tea or the Arabian Sea?', 'Who puts salt in tea?! WHO?!'] },
  sweetDrink: { name: 'Sugar bomb', trigger: 'drink', irritation: 9, points: 100, pose: 'jitter', sound: 'boing', lines: ['One sip and I can see sounds!', 'My teeth just filed a complaint.'] },
  coldDrink: { name: 'Stone-cold coffee', trigger: 'drink', irritation: 10, points: 110, pose: 'spit', lines: ['This coffee has given up on life.', 'Did this come from the fridge or from Antarctica?'] },
  bitterDrink: { name: 'Bitter gourd juice', trigger: 'drink', irritation: 15, points: 150, pose: 'spit', sound: 'spit', lines: ['BITTER! Like my own appraisal letters!', 'My tongue has resigned.'] },
  weirdDrink: { name: 'Mystery coffee', trigger: 'drink', irritation: 14, points: 150, pose: 'spit', sound: 'spit', lines: ['Why does this coffee taste like a Monday?', 'Is that... toothpaste?'] },
  chickenRing: { name: 'Chicken ringtone', trigger: 'ring', irritation: 14, points: 140, pose: 'shocked', sound: 'chicken', lines: ['Why is my phone a CHICKEN?!', 'Not now, chicken, I am in a meeting!'] },
  tapedPhone: { name: 'Taped phone', trigger: 'ring', irritation: 13, points: 130, pose: 'confused', lines: ['Hello? HELLO? Why is it still ringing?!', 'I am answering! Why are you not being answered?!'] },
  shuffledFiles: { name: 'Shuffled files', trigger: 'files', irritation: 11, points: 120, pose: 'facepalm', lines: ['Page 1, page 47, a pizza menu...', 'Who filed the budget under "Birthdays"?'] },
  comicReport: { name: 'Comic report', trigger: 'files', irritation: 14, points: 150, pose: 'shocked', lines: ['Quarterly report: "KAPOW". What is KAPOW?!', 'Why does our balance sheet have a cape?'] },
  missingPen: { name: 'Missing pen', trigger: 'drawer', irritation: 13, points: 140, pose: 'search', lines: ['My golden pen! It was a gift! From me!', 'Nobody leaves until I find my pen!'] },
  duckDrawer: { name: 'Duck in the drawer', trigger: 'drawer', irritation: 12, points: 130, pose: 'shocked', sound: 'quack', lines: ['Why is there a duck? Why is it judging me?', 'QUACK? In MY drawer?'] },
  freezing: { name: 'Arctic cabin', trigger: 'climate', irritation: 10, points: 110, pose: 'shiver', cancels: ['boiling'], lines: ['I can see my own breath!', 'Is this a cabin or an ice-cream truck?'] },
  boiling: { name: 'Tandoor cabin', trigger: 'climate', irritation: 10, points: 110, pose: 'sweat', cancels: ['freezing'], lines: ['Is this a cabin or a tandoor?', 'I am being slow-cooked!'] },
  backwardAwards: { name: 'Backward awards', trigger: 'awards', irritation: 9, points: 100, pose: 'confused', lines: ['Even my trophies have turned their backs on me.'] },
  spoonAward: { name: 'Spoon trophy', trigger: 'awards', irritation: 13, points: 140, pose: 'shocked', lines: ['"World\'s Best Spoon"? I won BEST MANAGER!', 'Where is my award? And why a spoon?!'] },
  cartoons: { name: 'Cartoon channel', trigger: 'tv', irritation: 11, points: 120, pose: 'shocked', sound: 'cartoon', lines: ['The stock market is... a singing potato?', 'Who watches cartoons in MY cabin? Turn it... wait, is that a new episode?'] },
  renamedBoss: { name: 'New nameplate', trigger: 'nameplate', irritation: 15, points: 160, pose: 'angry', lines: ['"Chief Samosa Officer"?! WHO DID THIS?', 'My name is NOT "Boss Baby"!'] },
  standeeAmbush: { name: 'Standee ambush', trigger: 'doorway', irritation: 15, points: 160, pose: 'scared', sound: 'scream', lines: ['AAAAH! ...Oh. It is cardboard.', 'I almost gave that thing a promotion!'] },

  // Office floor
  funnyPrint: { name: 'Moustache prints', trigger: 'printer', irritation: 10, points: 110, pose: 'confused', lines: ['Why has the printer made forty pictures of my moustache?', 'I do not remember approving this portrait.'] },
  paperStorm: { name: 'Paper storm', trigger: 'printer', irritation: 14, points: 150, pose: 'angry', sound: 'printer', noisy: 9, lines: ['STOP PRINTING! SAVE THE TREES!', 'One hundred copies of a BLANK PAGE?!'] },
  jammed: { name: 'Paper jam', trigger: 'printer', irritation: 9, points: 100, pose: 'facepalm', lines: ['"PC LOAD LETTER"? What does that even mean?!', 'Jammed. Like the traffic. Like my life.'] },
  clockFast: { name: 'Fast clock', trigger: 'clock', irritation: 10, points: 110, pose: 'confused', cancels: ['clockSlow'], lines: ['Lunch time already? I just had breakfast!', 'Where did my morning go?'] },
  clockSlow: { name: 'Slow clock', trigger: 'clock', irritation: 10, points: 110, pose: 'confused', cancels: ['clockFast'], lines: ['It is still nine? It has been nine for an HOUR.', 'Has time stopped? Did somebody approve this?'] },
  fakeNotice: { name: 'Pyjama Day notice', trigger: 'notice', irritation: 12, points: 140, pose: 'angry', lines: ['"Friday is Pyjama Day"? I never approved pyjamas!', 'Whose signature is this? It is just a drawing of a cat!'] },
  jumbledNotices: { name: 'Jumbled notices', trigger: 'notice', irritation: 8, points: 90, pose: 'confused', lines: ['"In case of fire, submit your leave form." Wait, what?'] },
  lightsOff: { name: 'Lights out', trigger: 'now', irritation: 9, points: 60, pose: 'confused', noisy: 9, lasts: 25, lines: ['Who turned off the lights?', 'Did we not pay the bill? Oh no. I was supposed to pay the bill.'] },
  disco: { name: 'Disco lights', trigger: 'now', irritation: 15, points: 130, pose: 'angry', noisy: 12, lasts: 20, lines: ['This is an office, NOT a wedding!', 'Who booked a nightclub?!'] },
  loudSong: { name: 'Surprise song', trigger: 'now', irritation: 14, points: 130, pose: 'angry', sound: 'song', noisy: 16, lasts: 14, lines: ['Turn that off! ...Good beat. TURN IT OFF!', 'WHO IS THE DJ?!'] },
  doodle: { name: 'Boss doodle', trigger: 'whiteboard', irritation: 12, points: 130, pose: 'shocked', lines: ['Is that supposed to be ME? My nose is NOT that big!', 'Who gave me horns? And why do they suit me?'] },
  spilledBin: { name: 'Spilled bin', trigger: 'now', irritation: 4, points: 40, pose: 'confused', sound: 'crash', noisy: 8, lasts: 40, lines: ['Is this a bin or a modern art display?'] },
  singingTree: { name: 'Singing tree', trigger: 'now', irritation: 10, points: 100, pose: 'confused', sound: 'jingle', noisy: 10, lasts: 14, lines: ['The tree is singing. Nobody told me the tree could sing.'] },
  wrongSlides: { name: 'Cat presentation', trigger: 'meeting', irritation: 18, points: 200, pose: 'shocked', lines: ['And here are our sales... why is it a cat in a tie?', 'Next slide! NEXT SLIDE! WHY ARE THERE MORE CATS?!'] },
  burpingWater: { name: 'Burping dispenser', trigger: 'water', irritation: 9, points: 100, pose: 'shocked', sound: 'burp', noisy: 6, lines: ['Excuse me?! ...It was the water machine! I swear!'] },

  // Pantry
  gurgling: { name: 'Haunted coffee machine', trigger: 'now', irritation: 8, points: 80, pose: 'scared', sound: 'gurgle', noisy: 9, lasts: 15, lines: ['The coffee machine is speaking. In a deep voice.'] },
  swappedJars: { name: 'Salt and sugar swap', trigger: 'brew', irritation: 0, points: 60, pose: 'think', lines: ['Two spoons of sugar for sir. Funny, it looks extra shiny today.'] },
  swappedCups: { name: 'Swapped cups', trigger: 'serve', irritation: 0, points: 60, pose: 'think', lines: ['This cup is for... hmm. This one? Yes. Probably.'] },
  sugarBomb: { name: 'Extra sugar', trigger: 'serve', irritation: 0, points: 60, pose: 'think', lines: ['The spoon is standing up by itself in this cup...'] },
  missingTray: { name: 'Missing tray', trigger: 'tray', irritation: 7, points: 120, pose: 'search', lines: ['My tray! Twenty years I have had that tray!', 'Trays do not walk. I walk. The tray sits.'] },
  missingCups: { name: 'Missing cups', trigger: 'cups', irritation: 6, points: 110, pose: 'search', lines: ['No cups! Shall I serve tea in their hands?'] },
  fridgeTetris: { name: 'Fridge Tetris', trigger: 'fridge', irritation: 4, points: 90, pose: 'confused', lines: ['Why is my lunch behind the lunch that is behind the lunch?', 'Somebody has alphabetised the curd.'] },
  popcorn: { name: 'Popcorn storm', trigger: 'now', irritation: 9, points: 90, pose: 'shocked', sound: 'popcorn', noisy: 11, lasts: 15, lines: ['Is somebody running a CINEMA in my pantry?'] },
  rubberBreakfast: { name: 'Rubber breakfast', trigger: 'breakfast', irritation: 14, points: 150, pose: 'confused', sound: 'boing', lines: ['This samosa is... bouncing.', 'I bit it and it bit back!'] },
  turboDryer: { name: 'Turbo hand dryer', trigger: 'now', irritation: 6, points: 70, pose: 'shocked', sound: 'dryer', noisy: 8, lasts: 10, lines: ['Is that a hand dryer or a helicopter?'] },

  // Coworkers' desks
  fakeNotification: { name: 'Fake notification', trigger: 'coworkerComputer', irritation: 4, points: 90, pose: 'cheer', lines: ['"You have won the Golden Stapler"?! I KNEW IT!', 'I am Employee of the Century! It says so here!'] },
  coworkerWallpaper: { name: 'Coworker wallpaper', trigger: 'coworkerComputer', irritation: 2, points: 70, pose: 'laugh', lines: ['Why is my wallpaper a dancing potato? ...I am keeping it.', 'Very funny. Who did this? VERY funny.'] },
  stickyWrapped: { name: 'Sticky-note desk', trigger: 'coworkerComputer', irritation: 5, points: 120, pose: 'shocked', lines: ['My desk is... yellow. All of it. Even the mouse!', 'I found a note. It says "note".'] },
  chirping: { name: 'Hidden cricket', trigger: 'coworkerComputer', irritation: 3, points: 90, pose: 'search', sound: 'cricket', lines: ['Do you hear that? Chirp. Chirp. It KNOWS my name.', 'Either there is a cricket or I need a holiday.'] },
  missingStapler: { name: 'Missing stapler', trigger: 'coworkerComputer', irritation: 4, points: 90, pose: 'search', lines: ['My stapler! We have been together since 2014!', 'First the stapler, then what? My CHAIR?'] },
  framedCoworker: { name: 'Planted stapler', trigger: 'coworkerComputer', irritation: 6, points: 110, pose: 'confused', lines: ['Whose stapler is this? I am innocent!', 'I did not take it! It followed me!'] },
});
