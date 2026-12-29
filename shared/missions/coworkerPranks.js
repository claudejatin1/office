import { bring, deliver, follow, hide, lookInnocent, prank, rumour, take, talk, tour, trigger } from './steps.js';

const DESKS = ['pc-arvind', 'pc-pinky', 'pc-bunty', 'pc-kavya', 'pc-harish', 'pc-joy', 'pc-nitin', 'pc-usha', 'pc-rehan', 'pc-tara'];

/** Category B: friendly fun with the coworkers. */
export const COWORKER_PRANKS = [
  {
    id: 'golden-stapler', name: 'You Won a Golden Stapler!', difficulty: 1, timeLimit: 220, reward: 140,
    description: 'Kavya wants to win everything. Let her win something imaginary.',
    needs: ["Kavya's desk"],
    steps: [
      prank('Send Kavya a "You won!" pop-up', 'pc-kavya', 'notification'),
      trigger('Wait until she reads it', 'fakeNotification'),
    ],
    npcs: 'Kavya cheers. Everyone else rolls their eyes.',
    boss: 'Wonders why there is cheering.',
    fail: 'She has to come back to her desk.',
  },
  {
    id: 'wallpaper-wednesday', name: 'Wallpaper Wednesday', difficulty: 2, timeLimit: 300, reward: 220,
    description: 'Three coworkers, three dancing potatoes. Wait until each desk is empty.',
    needs: ['Three coworker desks'],
    steps: [
      prank('Set potato wallpaper on 3 empty desks', DESKS, 'wallpaper', { count: 3, different: true, when: 'ownerAway' }),
      trigger('Let two of them find out', 'coworkerWallpaper', { count: 2 }),
    ],
    npcs: 'Most of them keep the wallpaper.',
    boss: 'Sees a potato on every screen during inspection.',
    fail: 'It only counts when the owner is away.',
  },
  {
    id: 'framed-stapler', name: 'The Stapler Affair', difficulty: 3, timeLimit: 280, reward: 260,
    description: "Kavya's stapler goes missing. Bunty's desk has a new stapler. What a coincidence.",
    needs: ["Kavya's stapler", "Bunty's desk"],
    steps: [
      prank("Borrow Kavya's stapler", 'pc-kavya', 'takeStapler'),
      prank("Plant it on Bunty's desk", 'pc-bunty', 'plantStapler'),
      trigger('Wait for Kavya to notice', 'missingStapler'),
      trigger('Wait for Bunty to find it', 'framedCoworker'),
    ],
    npcs: 'Kavya searches. Bunty swears it followed him.',
    boss: 'Asks why his team is arguing about a stapler.',
    fail: 'Do not get caught with the evidence in your hand.',
  },
  {
    id: 'sticky-situation', name: 'Sticky Situation', difficulty: 3, timeLimit: 320, reward: 280,
    description: 'Turn Arvind\'s perfectly tidy desk completely yellow while he is away.',
    needs: ['Sticky notes', "Arvind's desk"],
    steps: [
      take('Get sticky notes from the supply shelf', 'stickyNotes', 'supplyShelf'),
      prank("Cover Arvind's desk while he is away", 'pc-arvind', 'wrap', { when: 'ownerAway' }),
      trigger('Wait until he finds his desk', 'stickyWrapped'),
    ],
    npcs: 'Arvind hardly ever leaves. Ask Pinky to talk to him or wait for his print jobs.',
    boss: 'Wants to know the budget for sticky notes.',
    fail: 'He notices at once if he is sitting there.',
  },
  {
    id: 'ghost-cricket', name: 'The Ghost Cricket', difficulty: 2, timeLimit: 280, reward: 210,
    description: 'Harish can sleep through anything. Can he sleep through a cricket?',
    needs: ['Cricket toy', "Harish's desk"],
    steps: [
      take('Get the cricket toy from the supply shelf', 'cricketToy', 'supplyShelf'),
      prank('Hide it at Harish\'s desk', 'pc-harish', 'hideCricket'),
      lookInnocent('Sit at a desk so nobody suspects you'),
      trigger('Chirp', 'chirping'),
    ],
    npcs: 'Harish is sure the cricket knows his name.',
    boss: 'Hears nothing. This time.',
    fail: 'Carrying a chirping toy past people is risky.',
  },
  {
    id: 'crossed-wires', name: 'Crossed Wires', difficulty: 2, timeLimit: 240, reward: 200,
    description: 'Tell two coworkers that somebody is looking for them. Each will think it was the other.',
    needs: ['Two coworkers'],
    steps: [
      talk('Tell two different coworkers "Somebody is looking for you"', ['arvind', 'pinky', 'bunty', 'kavya', 'harish', 'joy', 'nitin', 'usha', 'rehan', 'tara'], 'wires', 2),
      lookInnocent('Sit down and watch the confusion'),
    ],
    npcs: 'They meet and have the most confusing talk of the year.',
    boss: 'Asks both of them to stop talking about talking.',
    fail: 'You need two different people.',
  },
  {
    id: 'rumour-mill', name: 'Rumour Mill', difficulty: 2, timeLimit: 320, reward: 220,
    description: 'Tell Pinky that the boss sings in the lift. Then simply wait.',
    needs: ['Pinky'],
    steps: [
      talk('Tell Pinky the rumour', 'pinky', 'rumour'),
      rumour('Let it reach 4 people', 4),
    ],
    npcs: 'Pinky walks from desk to desk. The story grows each time.',
    boss: 'Notices people humming when he walks past.',
    fail: 'Rumours need time. Do not interrupt her.',
  },
  {
    id: 'official-tour', name: 'The Totally Official Tour', difficulty: 2, timeLimit: 420, reward: 270,
    description: 'Tara is new and lost. Show her the most useless places in the office.',
    needs: ['Tara'],
    steps: [
      talk('Offer Tara a tour', 'tara', 'tour'),
      tour('Lead her to the side corridor, the café and the pantry', ['sideCorridor', 'cafe', 'pantry']),
    ],
    npcs: 'Tara writes everything down.',
    boss: 'Asks who approved a pantry tour.',
    fail: 'If you run too far ahead she gets lost again.',
  },
  {
    id: 'shadow-the-overachiever', name: 'Shadow of the Overachiever', difficulty: 2, timeLimit: 240, reward: 190,
    description: 'Follow Kavya closely for a while. If anyone asks, you are "learning from the best".',
    needs: ['Kavya'],
    steps: [
      follow('Stay 1 to 6 m from Kavya', 'kavya', 25),
      deliver('Bring her a cup of tea to apologise', 'tea', 'kavya'),
    ],
    npcs: 'Kavya thinks you are a fan.',
    boss: 'Praises your sudden interest in work.',
    fail: 'Too close is strange. Too far does not count.',
  },
  {
    id: 'samosa-diplomacy', name: 'Samosa Diplomacy', difficulty: 2, timeLimit: 330, reward: 230,
    description: 'Arvind reports everybody. Nobody can resist a hot samosa. Not even Arvind.',
    needs: ['Samosa', 'Arvind'],
    steps: [
      take('Take a samosa from the breakfast shelf', 'samosa', 'snackShelf'),
      bring('Carry it to the office while it is hot', 'samosa', 'office'),
      deliver('Offer it to Arvind', 'samosa', 'arvind'),
      prank('Now test his loyalty: jam the printer', 'printer', 'jam'),
    ],
    npcs: 'Arvind suddenly has something in his eye. Both eyes.',
    boss: 'Smells samosas. Gets no samosa. Gets angry.',
    fail: 'Anyone else you give it to will also take it.',
  },
  {
    id: 'evidence-disposal', name: 'Evidence Disposal', difficulty: 3, timeLimit: 260, reward: 240, maxWitnesses: 3,
    description: 'Collect two staplers from two desks and make them vanish in the dustbin.',
    needs: ['Two staplers', 'Dustbin'],
    steps: [
      prank("Borrow Nitin's stapler", 'pc-nitin', 'takeStapler'),
      hide('Hide it in the dustbin', 'stapler'),
      prank("Borrow Usha's stapler", 'pc-usha', 'takeStapler'),
      hide('Hide that one too', 'stapler'),
      trigger('Wait for the first scream', 'missingStapler'),
    ],
    npcs: 'More than three witnesses and it is over.',
    boss: 'Orders new staplers. With locks.',
    fail: 'You can only carry one thing at a time.',
  },
];
