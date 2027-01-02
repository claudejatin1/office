/**
 * The other companies on the floor. All of them are invented.
 *
 *   unit      number on the door
 *   does      what they say when somebody asks what they do
 *   colours   paint on their walls and the colour of their carpet
 *   mascot    the silly thing that stands in their office (see client/src/world/mascots.js)
 */
export const COMPANIES = [
  { unit: 301, name: 'Pixel Pakoda', does: 'We design apps. And snacks. Mostly snacks.', colours: { wall: '#ff8a5c', carpet: '#b98a72' }, mascot: 'pakoda' },
  { unit: 302, name: 'Nimbus Naps', does: 'We make an app that tells you to rest. We test it ourselves. A lot.', colours: { wall: '#9db8f2', carpet: '#7f8db8' }, mascot: 'bed' },
  { unit: 303, name: 'Left Sock Labs', does: 'We find lost socks with artificial intelligence. Only the left ones.', colours: { wall: '#f2a7c3', carpet: '#a8788c' }, mascot: 'socks' },
  { unit: 304, name: 'Mango Metrics', does: 'We measure mangoes. Somebody has to.', colours: { wall: '#ffc845', carpet: '#b59a5a' }, mascot: 'mangoes' },
  { unit: 305, name: 'Cactus Care', does: 'Counselling for cacti. Please do not hug the clients.', colours: { wall: '#8fd3a0', carpet: '#6f9a7c' }, mascot: 'cacti' },
  { unit: 306, name: 'Turbo Tiffin', does: 'Lunch boxes that arrive before you are hungry.', colours: { wall: '#ff6f61', carpet: '#9c6a63' }, mascot: 'tiffins' },
  { unit: 307, name: 'Monday Movers', does: 'We move your Monday to Tuesday. For a small fee.', colours: { wall: '#6fc3df', carpet: '#5f8796' }, mascot: 'boxes' },
  { unit: 308, name: 'Bubble Wrap Bank', does: 'We keep your money safe. Pop. Pop. Pop.', colours: { wall: '#7fd1c7', carpet: '#5f8f8a' }, mascot: 'safe' },
  { unit: 309, name: 'Echo and Echo', does: 'We repeat what other companies say. What other companies say.', colours: { wall: '#c3a6f0', carpet: '#8a78a8' }, mascot: 'megaphones' },
  { unit: 310, name: 'Quiet Drums', does: 'Drums for people with neighbours. Shhh. Boom.', colours: { wall: '#f4b183', carpet: '#9a7d66' }, mascot: 'drums' },
  { unit: 311, name: 'Paper Plane Airways', does: 'The cheapest airline in the building. Please fold your own seat.', colours: { wall: '#8ec9ff', carpet: '#6b86a6' }, mascot: 'planes' },
  { unit: 312, name: 'Slow Mail', does: 'Emails that arrive next week. Very relaxing.', colours: { wall: '#b5d99c', carpet: '#7f9470' }, mascot: 'snail' },
  { unit: 313, name: 'Umbrella Weather', does: 'We always forecast rain. We also sell umbrellas.', colours: { wall: '#7aa7e8', carpet: '#657a9c' }, mascot: 'umbrellas' },
  { unit: 314, name: 'Coconut Telecom', does: 'Unlimited calls. Limited coconuts.', colours: { wall: '#d9b38c', carpet: '#94806a' }, mascot: 'coconuts' },
  { unit: 315, name: 'Tiny Elephants', does: 'We make small things look important.', colours: { wall: '#b9c4d6', carpet: '#7d8796' }, mascot: 'elephant' },
  { unit: 316, name: 'Ctrl Alt Delight', does: 'Have you tried switching it off and on again? That is the whole business.', colours: { wall: '#67d0b0', carpet: '#5c8a7c' }, mascot: 'keys' },
  { unit: 317, name: 'Three Chairs', does: 'Three chairs. Three visions. One kettle.', colours: { wall: '#ffd27f', carpet: '#a68f66' }, mascot: 'kettle' },
  { unit: 318, name: 'Left Turn Maps', does: 'Our maps only turn left. You always arrive. In the end.', colours: { wall: '#ff9f6b', carpet: '#9c7a66' }, mascot: 'signpost' },
  { unit: 319, name: 'Samosa Capital', does: 'We invest in triangles.', colours: { wall: '#e9c46a', carpet: '#9a8757' }, mascot: 'samosa' },
  { unit: 320, name: 'Yoga for Printers', does: 'Your printer is not broken. It is stressed.', colours: { wall: '#a8e0c8', carpet: '#749a8a' }, mascot: 'yogaPrinter' },
  { unit: 321, name: 'Rubber Duck Legal', does: 'You explain the problem. We listen. The duck nods.', colours: { wall: '#ffe066', carpet: '#a89a58' }, mascot: 'duck' },
  { unit: 322, name: 'Glitter Logistics', does: 'We deliver everywhere. You will find it for years.', colours: { wall: '#f08fd0', carpet: '#9c6f8c' }, mascot: 'glitter' },
  { unit: 323, name: 'Moustache Motors', does: 'Cars with personality. Mostly moustaches.', colours: { wall: '#d98f6c', carpet: '#8c7060' }, mascot: 'car' },
  { unit: 325, name: 'Goat Cloud', does: 'Cloud storage, run by goats. Your files are safe. Do not ask about the paper ones.', colours: { wall: '#a9d6f5', carpet: '#76909f' }, mascot: 'goat' },
  { unit: 326, name: 'Confetti Consulting', does: 'We celebrate your problems until they go away.', colours: { wall: '#ff8fb1', carpet: '#a07082' }, mascot: 'balloons' },
  { unit: 327, name: 'Pigeon Post 2.0', does: 'Fast. Free. Feathered.', colours: { wall: '#b7c0cf', carpet: '#7c8492' }, mascot: 'pigeons' },
  { unit: 328, name: 'Extra Chutney', does: 'We add extra chutney to software.', colours: { wall: '#8ed081', carpet: '#6c8a66' }, mascot: 'jars' },
];

export const findCompany = (unit) => COMPANIES.find((company) => company.unit === unit) ?? null;

/** What somebody from this company says when you meet them for the first time. */
export const introductionOf = (company) => `Hi! ${company.name}. ${company.does}`;
