/**
 * Things a player can carry. Only one at a time.
 *   shady  how odd it looks when somebody sees you with it (0 = normal)
 *   drink  can be served to the boss or a coworker
 *   treat  coworkers accept it as a small bribe
 *   heavy  slows you down unless a teammate walks beside you
 */
export const ITEMS = Object.freeze({
  tea: { name: 'Cup of tea', drink: 'normal', treat: true },
  coffee: { name: 'Cup of coffee', drink: 'normal', treat: true },
  coldCoffee: { name: 'Stone-cold coffee', drink: 'coldDrink' },
  weirdCoffee: { name: 'Mystery coffee', drink: 'weirdDrink' },
  karelaJuice: { name: 'Bitter gourd juice', drink: 'bitterDrink' },
  samosa: { name: 'Hot samosa', treat: true },
  rubberSamosa: { name: 'Rubber samosa', shady: 0.4 },
  saltJar: { name: 'Salt jar', shady: 0.4 },
  sugarJar: { name: 'Sugar jar', shady: 0.3 },
  tape: { name: 'Sticky tape' },
  marker: { name: 'Marker pen' },
  stickyNotes: { name: 'Sticky notes' },
  whoopeeCushion: { name: 'Whoopee cushion', shady: 0.8 },
  rubberDuck: { name: 'Rubber duck', shady: 0.4 },
  comicBook: { name: 'Comic book', shady: 0.2 },
  spoonTrophy: { name: '"World\'s Best Spoon" trophy', shady: 0.5 },
  cricketToy: { name: 'Chirping cricket toy', shady: 0.5 },
  stapler: { name: 'Coworker\'s stapler', shady: 0.6 },
  bossPen: { name: "Boss's golden pen", shady: 1 },
  /** Whoever has it wears it. It is as good against a toy hammer as it was for him. */
  helmet: { name: "Boss's helmet", shady: 0.6 },
  fakeNotice: { name: 'Fake notice', shady: 0.5 },
  teaTray: { name: 'Tea tray', shady: 0.8 },
  cups: { name: 'Stack of cups', shady: 0.7 },
  standee: { name: 'Cardboard standee', shady: 0.6, heavy: true },
});

/** What the supply shelf in the training room has in stock. */
export const SUPPLIES = [
  'whoopeeCushion', 'rubberDuck', 'marker', 'tape', 'stickyNotes', 'comicBook', 'spoonTrophy', 'cricketToy', 'rubberSamosa',
];
