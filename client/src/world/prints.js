import { BRAND, BUILDING } from './brand.js';
import { createDice } from './canvas.js';

const { yellow, ink, blue, teal, cream, white } = BRAND.colours;

/**
 * Every picture, sign and screen in the office: [width, height, draw].
 * They are all drawn onto one big sheet by PrintSheet, so they cost one texture together.
 */
export const PRINTS = {
  // ---- Large murals -----------------------------------------------------------------------
  muralBlue: [1000, 220, drawMuralBlue],
  city: [1000, 230, drawCity],
  valuesWall: [560, 250, drawValuesWall],
  circuitMural: [560, 250, drawCircuitMural],
  colourSquares: [340, 300, drawColourSquares],
  pillarMural: [220, 440, drawPillarMural],

  // ---- Signs ---------------------------------------------------------------------------------
  receptionLogo: [420, 170, (pen, w, h) => {
    pen.fill('#f7f4ec', 0, 0, w, h);
    honeycomb(pen, 66, h / 2, 30, [yellow, ink, yellow, '#ffd966', ink, '#ffd966', yellow]);
    pen.text(BUILDING, 262, h * 0.42, 52, ink, { max: 280 }).text('BUSINESS CENTRE', 262, h * 0.72, 24, '#8b8574', { max: 270, weight: 700 });
  }],
  roundSign: [256, 256, (pen, w, h) => {
    pen.circle(yellow, w / 2, h / 2, 126);
    pen.outline(ink, 22, 22, w - 44, h - 44, { line: 5, radius: 110 });
    pen.lines(['WORK', 'HARD.', 'SNACK', 'HARDER.'], w / 2, h / 2, 38, ink, { max: 150 });
  }],
  cafeMenu: [200, 270, (pen, w, h) => {
    pen.rounded('#2a2d33', 0, 0, w, h, 6).outline('#b57a43', 4, 4, w - 8, h - 8, { line: 8 });
    pen.text('TODAY', w / 2, 38, 34, yellow);
    ['Chai .......... 10', 'Strong chai .. 10', 'Weak excuse . 0', 'Samosa ....... 15', 'Deadline ..... free'].forEach((line, i) => pen.text(line, 20, 88 + i * 32, 21, cream, { align: 'left', weight: 700, max: w - 40 }));
    cup(pen, w - 46, h - 32, 18, white);
  }],
  signPantry: sign('PANTRY', (pen, x, y) => cup(pen, x, y, 22, white), teal),
  signLadies: sign('LADIES', (pen, x, y) => person(pen, x, y, true), '#c2477c'),
  signGents: sign('GENTS', (pen, x, y) => person(pen, x, y, false), '#2c6fb3'),
  signStairs: sign('STAIRS', (pen, x, y) => pen.line(white, [[x - 24, y + 18], [x - 12, y + 18], [x - 12, y + 6], [x, y + 6], [x, y - 6], [x + 12, y - 6], [x + 12, y - 18], [x + 24, y - 18]], 6), '#4d5563'),
  signMeeting: sign('MEETING ROOM', null, ink, 300),
  signTraining: sign('TRAINING ROOM', null, ink, 300),
  sign324: [120, 90, (pen, w, h) => { pen.rounded(yellow, 0, 0, w, h, 12).text('324', w / 2, h * 0.42, 56, ink).text(BRAND.name.toUpperCase(), w / 2, h * 0.8, 17, ink, { max: w - 16 }); }],
  signExit: [130, 60, (pen, w, h) => { pen.rounded('#12803c', 0, 0, w, h, 8).text('EXIT', w * 0.62, h / 2, 34, white); person(pen, 28, h / 2, false, 0.62); }],
  nameplateBoss: [280, 96, (pen, w, h) => { pen.rounded('#d9a441', 0, 0, w, h, 8).rounded('#22252d', 6, 6, w - 12, h - 12, 6).text('MR. KHURANA', w / 2, h * 0.38, 34, '#ffe09a', { max: w - 40 }).text('GENERAL MANAGER OF EVERYTHING', w / 2, h * 0.72, 18, white, { max: w - 36, weight: 700 }); }],
  nameplateRenamed: [280, 96, (pen, w, h) => { pen.rounded('#d9a441', 0, 0, w, h, 8).rounded('#fff8d8', 6, 6, w - 12, h - 12, 6).text('BOSS BABY', w / 2, h * 0.36, 42, '#e03131', { turn: -0.04, max: w - 40 }).text('Chief Samosa Officer', w / 2, h * 0.74, 26, '#2f6fd6', { turn: 0.02, max: w - 40, weight: 700 }); }],
  fireSign: [60, 80, (pen, w, h) => { pen.rounded('#d62828', 0, 0, w, h, 6).rounded(white, w * 0.38, 22, 15, 40, 6).line(white, [[w * 0.5, 20], [w * 0.5, 12], [w * 0.75, 14]], 5); }],
  banner: [200, 460, (pen, w, h) => {
    pen.gradient(yellow, '#f08a24', 0, 0, w, h).shape(white, [[0, h * 0.62], [w, h * 0.5], [w, h], [0, h]]);
    pen.lines(['JOIN OUR', 'TEAM!'], w / 2, 60, 42, ink).lines(['We have tea.', 'And chairs.'], w / 2, 140, 26, ink, { weight: 700 });
    mascot(pen, w / 2, 262, 1.05);
    pen.text(BRAND.fullName, w / 2, h - 62, 26, ink, { max: w - 30 }).text(BRAND.slogan, w / 2, h - 34, 15, '#6b6f78', { max: w - 24, weight: 700 });
  }],
  standee: [250, 500, (pen, w, h) => {
    pen.context.clearRect(0, 0, w, h);
    pen.ellipse(white, w / 2, h - 24, 92, 20);
    mascot(pen, w / 2, h * 0.47, 1.75, { outline: true, legs: true });
    pen.rounded(yellow, w / 2 - 84, h - 118, 168, 58, 14).outline(white, w / 2 - 84, h - 118, 168, 58, { line: 6, radius: 14 }).lines(['TEA-M', 'PLAYER!'], w / 2, h - 88, 25, ink);
  }],

  // ---- Posters ------------------------------------------------------------------------------------
  poster1: poster('#1f3a5f', '#f5b81c', ['TEAMWORK'], 'Because blaming one person\nis not enough.', (pen, x, y) => { for (const dx of [-34, 0, 34]) person(pen, x + dx, y, dx === 0, 1); }),
  poster2: poster('#0f6e64', '#ffffff', ['PERSIST'], 'The printer can smell fear.', (pen, x, y) => { pen.rounded('#dfe5e8', x - 34, y - 14, 68, 40, 6).fill('#ffffff', x - 22, y - 36, 44, 28).fill('#ff6b57', x + 18, y + 2, 8, 8); }),
  poster3: poster('#b5382a', '#ffe3a8', ['SYNERGY'], 'Nobody knows. Keep nodding.', (pen, x, y) => { pen.circle('rgba(255,227,168,0.9)', x - 18, y, 30).circle('rgba(255,255,255,0.55)', x + 18, y, 30); }),
  poster4: poster('#5a3e8e', '#ffd8f0', ['FOCUS'], 'Is that cake?', (pen, x, y) => { pen.rounded('#ffd8f0', x - 34, y - 6, 68, 34, 6).fill('#ff7eb6', x - 34, y + 8, 68, 7).fill('#ffffff', x - 3, y - 26, 6, 20).ellipse('#ffb703', x, y - 31, 5, 8); }),
  poster5: poster('#23262f', '#f5b81c', ['KEEP CALM'], 'and look busy.', (pen, x, y) => { cup(pen, x, y, 30, '#f5b81c'); }),
  poster6: poster('#f0ece1', '#23262f', ['HANG IN', 'THERE'], "It's almost Friday.\n(It is Monday.)", (pen, x, y) => { pen.line('#23262f', [[x - 50, y - 30], [x + 50, y - 30]], 5).circle('#f08a24', x, y, 20).line('#f08a24', [[x - 10, y - 14], [x - 10, y - 30]], 7).line('#f08a24', [[x + 10, y - 14], [x + 10, y - 30]], 7).circle(ink, x - 7, y - 3, 2.6).circle(ink, x + 7, y - 3, 2.6); }),
  art1: art(['#f5b81c', '#23262f', '#fbf3e2'], 1),
  art2: art(['#2f6fd6', '#fbf3e2', '#f08a24'], 2),
  art3: art(['#1f9e93', '#fbf3e2', '#23262f'], 3),
  art4: art(['#e5533d', '#ffd8b1', '#23262f'], 4),

  // ---- Screens -----------------------------------------------------------------------------------------
  screenSheet: screen((pen, w, h) => {
    pen.fill('#ffffff', 0, 0, w, h).fill('#1d7a46', 0, 0, w, 22).text('budget_FINAL_final_v7.xls', 8, 12, 14, white, { align: 'left' });
    for (let row = 0; row < 9; row++) for (let column = 0; column < 6; column++) pen.outline('#cfd8d2', column * 44, 24 + row * 16, 44, 16, { line: 1 });
    for (let row = 0; row < 8; row++) pen.fill(['#9ad0ae', '#e8b524', '#f29b9b'][row % 3], 48 + (row % 5) * 40, 28 + row * 16, 34, 9);
  }),
  screenMail: screen((pen, w, h) => {
    pen.fill('#f5f7fb', 0, 0, w, h).fill('#2f6fd6', 0, 0, w, 24).text('Inbox (4,217)', 10, 13, 16, white, { align: 'left' });
    ['RE: RE: RE: Tea', 'URGENT: not urgent', 'Per my last email', 'Who took my lunch?', 'FW: funny cat (7)'].forEach((line, i) => { pen.fill(i % 2 ? '#ffffff' : '#e8eefa', 0, 28 + i * 25, w, 25).circle(['#f5b81c', '#e5533d', '#1f9e93'][i % 3], 16, 41 + i * 25, 7).text(line, 32, 41 + i * 25, 15, ink, { align: 'left', weight: 700 }); });
  }),
  screenCode: screen((pen, w, h) => {
    const dice = createDice(8);
    pen.fill('#1b1e27', 0, 0, w, h);
    for (let row = 0; row < 11; row++) { let x = 12 + (row % 4) * 14; for (let k = 0; k < 4; k++) { const width = dice.range(16, 52); pen.rounded(dice.pick(['#7cc7ff', '#f5b81c', '#ff8a80', '#a5e075', '#c0a5ff']), x, 10 + row * 14, width, 6, 3); x += width + 8; if (x > w - 50) break; } }
  }),
  screenSlides: screen((pen, w, h) => {
    pen.fill('#fbf3e2', 0, 0, w, h).text('Q4: IT IS FINE', w / 2, 30, 26, ink);
    [38, 62, 50, 84, 30].forEach((size, i) => pen.rounded([blue, yellow, teal, '#e5533d', '#8f949b'][i], 40 + i * 38, h - 18 - size, 26, size, 4));
  }),
  screenLogin: screen((pen, w, h) => { pen.gradient('#3a7bd5', '#8fd3f4', 0, 0, w, h).circle('rgba(255,255,255,0.9)', w / 2, 62, 26).circle('#3a7bd5', w / 2, 54, 9).ellipse('#3a7bd5', w / 2, 76, 15, 9).rounded(white, w / 2 - 50, 104, 100, 20, 10).text('* * * * * *', w / 2, 114, 14, ink); }),
  screenPotato: screen((pen, w, h) => {
    pen.gradient('#7b2ff7', '#f107a3', 0, 0, w, h);
    for (const [x, turn] of [[56, -0.3], [w / 2, 0.05], [w - 56, 0.35]]) { pen.context.save(); pen.context.translate(x, h * 0.56); pen.context.rotate(turn); potato(pen); pen.context.restore(); }
    pen.text('DANCE!', w / 2, 24, 30, '#ffe066');
  }),
  screenWon: screen((pen, w, h) => {
    pen.fill('#1b1e27', 0, 0, w, h).rounded(yellow, 22, 22, w - 44, h - 44, 12).outline(white, 28, 28, w - 56, h - 56, { line: 4, radius: 8 }).lines(['YOU WON A', 'GOLDEN', 'STAPLER!'], w / 2, h / 2, 30, '#c1121f');
  }),
  screenBoss: screen((pen, w, h) => {
    pen.gradient('#20304f', '#3b5b8c', 0, 0, w, h);
    pen.circle('#e5533d', w / 2, h / 2, 46); pen.context.fillStyle = yellow; pen.context.beginPath(); pen.context.moveTo(w / 2, h / 2); pen.context.arc(w / 2, h / 2, 46, -1.57, 1.2); pen.context.fill();
    pen.text('Beautiful pie chart', w / 2, 18, 15, white, { weight: 700 });
    for (let i = 0; i < 4; i++) pen.rounded('rgba(255,255,255,0.75)', 10, 28 + i * 30, 20, 20, 4);
  }),
  screenGoat: screen((pen, w, h) => { pen.gradient('#7ed0ff', '#c8f1c0', 0, 0, w, h).fill('#6cbf4d', 0, h * 0.74, w, h * 0.26); goat(pen, w / 2, h * 0.52, 1); }),
  tvStocks: screen((pen, w, h) => {
    pen.fill('#0e1726', 0, 0, w, h).text('MARKET TODAY', w / 2, 20, 18, '#8fd3f4');
    pen.line('#3ddc84', [[14, 120], [50, 98], [84, 106], [120, 70], [150, 82], [186, 48], [220, 58], [244, 30]], 5).fill('#c1121f', 0, h - 24, w, 24).text('BREAKING: line goes up, then down', w / 2, h - 12, 15, white, { max: w - 12 });
  }),
  tvCartoon: screen((pen, w, h) => {
    pen.gradient('#ffd6e8', '#ffef9f', 0, 0, w, h);
    for (let i = 0; i < 12; i++) { const angle = (i / 12) * Math.PI * 2; pen.shape(i % 2 ? 'rgba(255,107,138,0.35)' : 'rgba(255,255,255,0.4)', [[w / 2, h / 2], [w / 2 + Math.cos(angle) * 220, h / 2 + Math.sin(angle) * 220], [w / 2 + Math.cos(angle + 0.5) * 220, h / 2 + Math.sin(angle + 0.5) * 220]]); }
    pen.context.save(); pen.context.translate(w / 2, h * 0.54); pen.context.scale(1.7, 1.7); potato(pen, true); pen.context.restore();
    pen.text('LA LA LAAA', w / 2, 20, 24, '#e03131', { turn: -0.05 });
  }),
  slidesGood: screen((pen, w, h) => { pen.fill(white, 0, 0, w, h).fill(yellow, 0, 0, w, 10).text('Quarterly Synergy Update', w / 2, 34, 21, ink, { max: w - 20 }).text('Slide 1 of 42', w / 2, h - 14, 13, '#8b8f98', { weight: 700 }); ['More of everything', 'Less of everything else', 'Tea'].forEach((line, i) => pen.circle(blue, 30, 66 + i * 26, 5).text(line, 44, 66 + i * 26, 18, ink, { align: 'left', weight: 700 })); }),
  slidesCats: screen((pen, w, h) => { pen.fill('#ffe3ec', 0, 0, w, h).text('OUR NEW LEADERSHIP TEAM', w / 2, 20, 18, '#c2325b', { max: w - 16 }); [['#f08a24', 58], ['#4a4d57', w / 2], ['#d9cbb8', w - 58]].forEach(([colour, x], i) => { cat(pen, x, 88, colour); pen.text(['CEO', 'CFO', 'Nap'][i], x, h - 14, 17, ink); }); }),
  acNormal: display('24°', '#9be7ff'),
  acCold: display('16°', '#6bb8ff'),
  acHot: display('30°', '#ff9d5c'),
  microwaveClock: display('1:30', '#7dffb0'),
  microwavePopcorn: display('9:99', '#ff6b57'),
  printerPanel: [90, 60, (pen, w, h) => { pen.rounded('#1b2a3a', 0, 0, w, h, 6).text('READY-ISH', w / 2, 20, 15, '#9be7ff').rounded('#3ddc84', 10, 36, 20, 14, 4).rounded('#f5b81c', 36, 36, 20, 14, 4).rounded('#e5533d', 62, 36, 20, 14, 4); }],

  // ---- Boards and paper ------------------------------------------------------------------------------------
  whiteboardPlan: [360, 240, (pen, w, h) => { board(pen, w, h); pen.text('SPRINT PLAN', w / 2, 30, 26, blue); pen.rounded('#ffe28a', 26, 60, 84, 60, 4).rounded('#ffc9c2', 138, 60, 84, 60, 4).rounded('#c5f0d0', 250, 60, 84, 60, 4); ['TO DO', 'TO DO', 'TO DO'].forEach((line, i) => pen.text(line, 68 + i * 112, 90, 20, ink)); pen.line('#e5533d', [[30, 200], [120, 160], [200, 184], [320, 140]], 4).text('(this is us)', 280, 200, 17, '#e5533d', { weight: 700 }); }],
  whiteboardDoodle: [360, 240, (pen, w, h) => { board(pen, w, h); bossDoodle(pen, w * 0.36, h * 0.52, 1.25); pen.lines(['"MORE', 'TYPING!"'], w * 0.76, h * 0.36, 32, '#e03131', { turn: 0.06 }).line(ink, [[w * 0.62, h * 0.5], [w * 0.52, h * 0.58]], 4); }],
  noticeNormal: [340, 250, (pen, w, h) => { cork(pen, w, h); note(pen, 20, 24, 90, 110, white, ['LOST:', 'my will', 'to print']); note(pen, 126, 18, 92, 78, '#ffe28a', ['Lunch', '13:00']); note(pen, 234, 26, 88, 118, white, ['RULES', '1. Tea', '2. Work', '3. Tea']); note(pen, 124, 116, 96, 112, '#c5e8ff', ['FOR SALE', 'chair,', 'squeaks']); note(pen, 24, 152, 84, 76, '#ffc9c2', ['Yoga?', 'No.']); note(pen, 236, 162, 84, 64, '#d9f5c5', ['CAKE 4PM']); }],
  noticeFake: [340, 250, (pen, w, h) => { cork(pen, w, h); note(pen, 14, 30, 72, 90, white, ['LOST:', 'will to', 'print']); note(pen, 254, 30, 74, 90, '#ffe28a', ['Lunch', '13:00']); note(pen, 92, 20, 156, 208, white, ['OFFICIAL', 'PYJAMA DAY', 'TOMORROW', '(yes, really)', '- The Boss']); note(pen, 16, 146, 66, 70, '#ffc9c2', ['Yoga?']); note(pen, 258, 146, 66, 70, '#d9f5c5', ['CAKE']); }],
  noticeJumbled: [340, 250, (pen, w, h) => { cork(pen, w, h); const dice = createDice(4); ['LOST: lunch', 'Yoga 13:00', 'CAKE for sale', 'Chair? No.', 'Rules: squeaks', 'print TEA'].forEach((line, i) => { pen.context.save(); pen.context.translate(66 + (i % 3) * 104, 70 + Math.floor(i / 3) * 112); pen.context.rotate(dice.range(-0.7, 0.7) + (i === 4 ? Math.PI : 0)); note(pen, -44, -42, 88, 84, ['#ffffff', '#ffe28a', '#c5e8ff', '#ffc9c2', '#d9f5c5'][i % 5], line.split(' ')); pen.context.restore(); }); }],
  paper: [96, 128, (pen, w, h) => { pen.fill('#fdfdfb', 0, 0, w, h).fill('#9aa3ad', 12, 14, 46, 6); for (let i = 0; i < 8; i++) pen.fill('#cfd4da', 12, 32 + i * 11, i % 3 === 2 ? 40 : 72, 4); }],
  report: [96, 128, (pen, w, h) => { pen.fill('#fffdf5', 0, 0, w, h).fill(blue, 0, 0, w, 18).text('REPORT', w / 2, 10, 13, white); [28, 44, 20, 52].forEach((size, i) => pen.fill([yellow, teal, '#e5533d', blue][i], 14 + i * 18, 96 - size, 13, size)); pen.fill('#cfd4da', 12, 106, 72, 4); }],
  comic: [96, 128, (pen, w, h) => { pen.fill('#ff4d4d', 0, 0, w, h); const points = Array.from({ length: 20 }, (_, i) => { const angle = (i / 20) * Math.PI * 2; const radius = i % 2 ? 24 : 42; return [w / 2 + Math.cos(angle) * radius, 70 + Math.sin(angle) * radius]; }); pen.shape('#ffe066', points).text('KAPOW!', w / 2, 70, 21, '#c1121f', { turn: -0.15 }).text('CAPTAIN CUPPA', w / 2, 16, 13, white, { max: w - 8 }); }],
  moustache: [96, 128, (pen, w, h) => { pen.fill('#fdfdfb', 0, 0, w, h); pen.ellipse(ink, w / 2 - 17, 66, 19, 9, -0.25).ellipse(ink, w / 2 + 17, 66, 19, 9, 0.25).circle(ink, w / 2 - 14, 42, 4).circle(ink, w / 2 + 14, 42, 4); }],
  blankPage: [48, 64, (pen, w, h) => pen.fill('#fdfdfb', 0, 0, w, h)],
  keyboard: [170, 60, (pen, w, h) => { pen.rounded('#2b2e36', 0, 0, w, h, 5); for (let row = 0; row < 4; row++) for (let column = 0; column < 13; column++) pen.rounded('#4a4f5b', 6 + column * 12.3, 6 + row * 12, 10.3, 10, 2); pen.rounded('#4a4f5b', 42, 48, 78, 8, 2); }],
  calendar: [80, 90, (pen, w, h) => { pen.rounded(white, 0, 0, w, h, 5).rounded('#e5533d', 0, 0, w, 24, 5).text('MONDAY', w / 2, 13, 16, white).text('again', w / 2, 56, 24, ink); }],
  stickyYellow: sticky('#ffe066', ['do it', 'later']),
  stickyPink: sticky('#ff9ecd', ['more', 'tea']),
  stickyBlue: sticky('#9bdcff', ['call', 'mum']),
  fridgeNotes: [170, 240, (pen, w, h) => { pen.context.clearRect(0, 0, w, h); note(pen, 14, 16, 78, 82, '#ffe28a', ['Harish:', 'NOT YOUR', 'YOGHURT'], false); note(pen, 88, 90, 74, 84, white, ['Label', 'your food.', 'Or else.'], false); pen.circle('#e5533d', 54, 14, 7).circle(teal, 126, 90, 7).circle(yellow, 40, 142, 14).circle(blue, 58, 186, 11); }],
  snackA: box('#f5b81c', 'OAT', 'FLAKES', '#c1121f'),
  snackB: box('#2f6fd6', 'BISCUIT', 'BITES', '#ffffff'),
  snackC: box('#1f9e93', 'GREEN', 'TEA', '#fff3c4'),
  snackD: box('#e5533d', 'NOODLE', 'NOW', '#ffe066'),
  clockOffice: [180, 180, (pen, w) => clock(pen, w, '#ffffff', ink)],
  clockBrick: [220, 220, (pen, w) => clock(pen, w, '#f7f0df', '#2b2b2b', true)],
  toiletArt: [120, 150, (pen, w, h) => { pen.fill('#f7f4ec', 0, 0, w, h).outline(ink, 6, 6, w - 12, h - 12, { line: 4 }).lines(['PLEASE', 'WASH', 'YOUR', 'KEYBOARD'], w / 2, h / 2, 24, ink, { max: w - 20 }); }],
  liftPanel: [60, 110, (pen, w, h) => { pen.rounded('#c9ced4', 0, 0, w, h, 6).rounded('#15181e', 9, 8, w - 18, 26, 4).text('3', w / 2, 22, 22, '#ff6b57').circle('#f5b81c', w / 2, 58, 11).circle('#8f949b', w / 2, 88, 11); }],
};

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

function screen(draw) { return [256, 160, draw]; }

function display(value, colour) {
  return [96, 60, (pen, w, h) => pen.rounded('#12161d', 0, 0, w, h, 6).text(value, w / 2, h / 2, 38, colour)];
}

function sign(label, icon, colour, width = 230) {
  return [width, 80, (pen, w, h) => {
    pen.rounded(colour, 0, 0, w, h, 14).outline('rgba(255,255,255,0.7)', 5, 5, w - 10, h - 10, { line: 3, radius: 10 });
    icon?.(pen, 42, h / 2);
    pen.text(label, icon ? (w + 66) / 2 : w / 2, h / 2, 36, white, { max: icon ? w - 90 : w - 30 });
  }];
}

function poster(ground, colour, title, small, picture) {
  return [170, 236, (pen, w, h) => {
    pen.fill(ground, 0, 0, w, h).outline(colour, 8, 8, w - 16, h - 16, { line: 3 });
    picture(pen, w / 2, 74);
    pen.lines(title, w / 2, title.length > 1 ? 150 : 146, 34, colour, { max: w - 30 });
    pen.lines(small.split('\n'), w / 2, 198, 16, colour, { max: w - 24, weight: 700 });
  }];
}

function art([a, b, c], seed) {
  return [150, 150, (pen, w, h) => {
    const dice = createDice(seed * 91);
    pen.fill(b, 0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const size = dice.range(22, 52);
      if (dice.next() > 0.5) pen.circle(dice.pick([a, c]), dice.range(20, w - 20), dice.range(20, h - 20), size * 0.7);
      else pen.fill(dice.pick([a, c]), dice.range(0, w - 50), dice.range(0, h - 50), size, size * 1.6);
    }
    pen.arc(c, w / 2, h / 2, 44, dice.range(0, 3), dice.range(4, 6), 7);
  }];
}

function sticky(colour, words) {
  return [64, 64, (pen, w, h) => pen.fill(colour, 0, 0, w, h).fill('rgba(0,0,0,0.07)', 0, 0, w, 12).lines(words, w / 2, h * 0.58, 19, ink, { weight: 700 })];
}

function box(colour, first, second, accent) {
  return [90, 124, (pen, w, h) => { pen.fill(colour, 0, 0, w, h).ellipse('rgba(255,255,255,0.9)', w / 2, h * 0.62, 34, 28); cup(pen, w / 2, h * 0.62, 15, accent === '#ffffff' ? blue : accent); pen.lines([first, second], w / 2, 26, 21, accent, { max: w - 12 }); }];
}

// ---------------------------------------------------------------------------
// Little drawings
// ---------------------------------------------------------------------------

function cup(pen, x, y, size, colour) {
  pen.arc(colour, x + size * 0.75, y + size * 0.05, size * 0.38, -1.4, 1.4, size * 0.2);
  pen.shape(colour, [[x - size * 0.8, y - size * 0.4], [x + size * 0.8, y - size * 0.4], [x + size * 0.52, y + size * 0.65], [x - size * 0.52, y + size * 0.65]]);
  for (const dx of [-0.35, 0.05, 0.45]) pen.line(colour, [[x + dx * size, y - size * 0.62], [x + (dx + 0.12) * size, y - size * 0.84], [x + (dx - 0.05) * size, y - size * 1.06]], size * 0.11);
}

function person(pen, x, y, skirt, scale = 1) {
  pen.circle(white, x, y - 22 * scale, 8 * scale);
  if (skirt) pen.shape(white, [[x, y - 14 * scale], [x + 17 * scale, y + 12 * scale], [x - 17 * scale, y + 12 * scale]]);
  else pen.rounded(white, x - 10 * scale, y - 12 * scale, 20 * scale, 25 * scale, 6 * scale);
  pen.rounded(white, x - 8 * scale, y + 10 * scale, 6.5 * scale, 17 * scale, 2).rounded(white, x + 1.5 * scale, y + 10 * scale, 6.5 * scale, 17 * scale, 2);
}

function honeycomb(pen, x, y, radius, colours) {
  const hexagon = (cx, cy, r, colour) => pen.shape(colour, Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * r, cy + Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * r]));
  const step = radius * 0.62;
  hexagon(x, y, step * 0.92, colours[0]);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    hexagon(x + Math.cos(angle) * step * 1.75, y + Math.sin(angle) * step * 1.75, step * 0.92, colours[i + 1]);
  }
}

/** Captain Cuppa, the company's teacup. */
function mascot(pen, x, y, scale, { outline = false, legs = false } = {}) {
  const { context } = pen;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  if (outline) {
    pen.line(white, [[-50, -46], [50, -46], [38, 34], [-38, 34]], 26, true).ellipse(white, 52, -8, 30, 32).shape(white, [[-62, -52], [62, -52], [66, 60], [-66, 60]]);
    if (legs) pen.line(white, [[-16, 36], [-20, 84]], 30).line(white, [[16, 36], [22, 84]], 30);
    pen.line(white, [[-46, -10], [-68, -40]], 26);
  }
  pen.shape('#c1121f', [[-40, -34], [40, -34], [62, 54], [22, 44], [0, 58], [-22, 44], [-62, 54]]);
  if (legs) pen.line('#23262f', [[-16, 32], [-20, 78]], 9).line('#23262f', [[16, 32], [22, 78]], 9).ellipse('#f08a24', -25, 84, 15, 8).ellipse('#f08a24', 28, 84, 15, 8);
  pen.line('#23262f', [[-44, -8], [-66, -38]], 9).circle('#ffffff', -67, -42, 9).outline('#23262f', -76, -51, 18, 18, { line: 3, radius: 9 });
  pen.arc('#f5b81c', 48, -6, 20, -1.5, 1.5, 11);
  pen.shape('#f5b81c', [[-50, -44], [50, -44], [36, 34], [-36, 34]]).ellipse('#ffd966', 0, -44, 50, 12).ellipse('#8a4b2a', 0, -44, 42, 8);
  pen.fill('rgba(255,255,255,0.3)', -36, -26, 8, 42);
  pen.circle(white, -15, -14, 11).circle(white, 15, -14, 11).circle(ink, -12, -12, 5.5).circle(ink, 18, -12, 5.5);
  pen.arc(ink, 1, 2, 15, 0.25, Math.PI - 0.25, 5).circle('rgba(229,83,61,0.5)', -27, 4, 6).circle('rgba(229,83,61,0.5)', 29, 4, 6);
  context.restore();
}

function potato(pen, singing = false) {
  pen.ellipse('#c98f56', 0, 0, 24, 31, 0.15).ellipse('#e0b27c', -6, -8, 9, 13, 0.3);
  pen.circle(white, -8, -8, 6).circle(white, 9, -8, 6).circle(ink, -7, -7, 3).circle(ink, 10, -7, 3);
  if (singing) pen.ellipse('#7a1f2b', 1, 11, 8, 10).ellipse('#ff8fa3', 1, 16, 5, 4);
  else pen.arc(ink, 1, 6, 8, 0.2, Math.PI - 0.2, 3);
  pen.line('#8a5a2b', [[-22, 0], [-36, -14]], 4).line('#8a5a2b', [[24, 0], [36, 12]], 4).line('#8a5a2b', [[-8, 30], [-12, 42]], 4).line('#8a5a2b', [[9, 30], [16, 40]], 4);
}

function goat(pen, x, y, scale) {
  const { context } = pen;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  pen.ellipse('#f4f1ea', 26, 18, 44, 26).fill('#e2ddd0', 0, 34, 8, 26).fill('#e2ddd0', 48, 34, 8, 26);
  pen.ellipse('#f4f1ea', -26, -8, 22, 27, 0.1).ellipse('#e2ddd0', -50, -18, 13, 6, 0.4).ellipse('#e2ddd0', -4, -20, 13, 6, -0.4);
  pen.line('#8a7a5c', [[-34, -32], [-42, -50], [-36, -58]], 6).line('#8a7a5c', [[-18, -32], [-10, -50], [-14, -58]], 6);
  pen.circle(ink, -33, -14, 3.4).circle(ink, -18, -14, 3.4).ellipse('#f3b6b0', -26, 5, 9, 6).arc(ink, -26, 8, 6, 0.3, 2.8, 2.5);
  pen.shape('#f4f1ea', [[-34, 14], [-18, 14], [-26, 34]]).shape('#c1121f', [[-30, 20], [-20, 20], [-25, 28]]).shape('#c1121f', [[-25, 26], [-16, 52], [-25, 62], [-33, 52]]);
  context.restore();
}

function cat(pen, x, y, colour) {
  pen.shape(colour, [[x - 27, y - 12], [x - 23, y - 40], [x - 5, y - 24]]).shape(colour, [[x + 27, y - 12], [x + 23, y - 40], [x + 5, y - 24]]);
  pen.ellipse(colour, x, y, 30, 26).circle('#d9f99d', x - 11, y - 4, 7).circle('#d9f99d', x + 11, y - 4, 7).ellipse(ink, x - 11, y - 4, 2.4, 6).ellipse(ink, x + 11, y - 4, 2.4, 6);
  pen.shape('#ff8fa3', [[x - 4, y + 6], [x + 4, y + 6], [x, y + 11]]);
  for (const side of [-1, 1]) for (const dy of [-2, 5]) pen.line('rgba(30,30,30,0.6)', [[x + side * 9, y + 10], [x + side * 34, y + 8 + dy]], 1.6);
  pen.shape(ink, [[x - 8, y + 27], [x + 8, y + 27], [x, y + 34]]);
}

function bossDoodle(pen, x, y, scale) {
  const { context } = pen;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  pen.outline(ink, -44, -44, 88, 92, { line: 5, radius: 40 }).arc(ink, -18, -10, 9, 0, 6.28, 4).arc(ink, 18, -10, 9, 0, 6.28, 4).circle(ink, -18, -8, 3).circle(ink, 18, -8, 3);
  pen.line(ink, [[-32, -30], [-8, -22]], 5).line(ink, [[32, -30], [8, -22]], 5).arc('#e03131', 0, 32, 13, 3.5, 5.9, 6).ellipse(ink, 0, 33, 8, 5);
  // Hair, combed back from the parting to both sides.
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) pen.line(ink, [[0, -42], [side * 11, -52 - i * 6], [side * (27 + i * 3), -51 - i * 5], [side * (40 + i * 4), -38 - i * 4], [side * (46 + i * 4), -20 - i * 3]], 3.5);
  pen.line('#e03131', [[58, -40], [66, -56]], 4).line('#e03131', [[64, -30], [82, -36]], 4);
  context.restore();
}

function board(pen, w, h) {
  pen.fill('#fbfcfd', 0, 0, w, h).fill('rgba(130,150,170,0.08)', 20, h * 0.6, w * 0.5, 20);
}

function cork(pen, w, h) {
  const dice = createDice(17);
  pen.fill('#c79a62', 0, 0, w, h).noise(dice, 0, 0, w, h, 1400, ['#b5864e', '#d8b07b', '#a87842'], 3);
}

function note(pen, x, y, w, h, colour, words, pin = true) {
  pen.fill('rgba(0,0,0,0.18)', x + 3, y + 4, w, h).fill(colour, x, y, w, h);
  pen.lines(words, x + w / 2, y + h * 0.54, Math.min(20, (h - 20) / words.length), ink, { max: w - 10, weight: 700 });
  if (pin) pen.circle('#e5533d', x + w / 2, y + 7, 5).circle('rgba(255,255,255,0.7)', x + w / 2 - 1.5, y + 5.5, 1.6);
}

function clock(pen, size, face, colour, big = false) {
  const middle = size / 2;
  pen.context.clearRect(0, 0, size, size);
  pen.circle(colour, middle, middle, middle - 1).circle(face, middle, middle, middle - (big ? 14 : 9));
  for (let hour = 1; hour <= 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2 - Math.PI / 2;
    const radius = middle - (big ? 36 : 28);
    if (big || hour % 3 === 0) pen.text(String(hour), middle + Math.cos(angle) * radius, middle + Math.sin(angle) * radius, big ? 25 : 24, colour);
    else pen.circle(colour, middle + Math.cos(angle) * radius, middle + Math.sin(angle) * radius, 3);
  }
}

// ---------------------------------------------------------------------------
// Murals
// ---------------------------------------------------------------------------

function drawMuralBlue(pen, w, h) {
  const dice = createDice(3);
  pen.gradient('#1b46b8', '#2559d8', 0, 0, w, h);
  const line = 'rgba(255,255,255,0.92)';
  const soft = 'rgba(255,255,255,0.4)';
  for (let i = 0; i < 26; i++) pen.circle('rgba(255,255,255,0.12)', dice.range(0, w), dice.range(0, h), dice.range(2, 7));
  // A city made of stationery.
  let x = 14;
  while (x < w - 60) {
    const width = dice.range(36, 78);
    const height = dice.range(56, 160);
    pen.outline(dice.next() > 0.4 ? line : soft, x, h - height, width, height + 8, { line: 3, radius: 5 });
    for (let wy = h - height + 14; wy < h - 14; wy += 20) for (let wx = x + 9; wx < x + width - 12; wx += 16) if (dice.next() > 0.3) pen.fill(dice.next() > 0.82 ? yellow : 'rgba(255,255,255,0.55)', wx, wy, 7, 9);
    x += width + dice.range(5, 22);
  }
  pen.arc(line, 160, 48, 24, 0, 6.28, 4).line(line, [[150, 76], [170, 76]], 4).line(line, [[152, 84], [168, 84]], 4).line(yellow, [[160, 10], [160, 2]], 4).line(yellow, [[196, 26], [206, 18]], 4).line(yellow, [[124, 26], [114, 18]], 4);
  for (const [cx, cy, r] of [[420, 52, 26], [458, 78, 16], [790, 44, 22]]) {
    pen.arc(line, cx, cy, r, 0, 6.28, 4).arc(line, cx, cy, r * 0.4, 0, 6.28, 3);
    for (let i = 0; i < 8; i++) pen.line(line, [[cx + Math.cos(i * 0.785) * r, cy + Math.sin(i * 0.785) * r], [cx + Math.cos(i * 0.785) * (r + 7), cy + Math.sin(i * 0.785) * (r + 7)]], 6);
  }
  pen.line(yellow, [[560, 90], [604, 60], [640, 72], [700, 26]], 6).line(yellow, [[680, 24], [702, 24], [702, 46]], 6);
  cup(pen, 910, 62, 34, line);
}

function drawCity(pen, w, h) {
  const dice = createDice(19);
  pen.gradient('#7fc4f2', '#e8f5fc', 0, 0, w, h);
  pen.circle('rgba(255,247,214,0.95)', w * 0.72, 44, 22);
  for (let i = 0; i < 7; i++) { const [x, y] = [dice.range(20, w - 60), dice.range(20, 80)]; for (let k = 0; k < 4; k++) pen.ellipse('rgba(255,255,255,0.75)', x + k * 17, y + dice.range(-5, 5), 20, 10); }
  for (const [colour, low, high] of [['#a9c7dc', 60, 120], ['#86a8c2', 40, 96], ['#6b8fa9', 20, 66]]) {
    for (let x = -10; x < w; x += dice.range(28, 60)) {
      const [width, height] = [dice.range(26, 58), dice.range(low, high)];
      pen.fill(colour, x, h - height, width, height);
      for (let wy = h - height + 7; wy < h - 6; wy += 10) for (let wx = x + 5; wx < x + width - 6; wx += 9) if (dice.next() > 0.45) pen.fill('rgba(255,255,255,0.4)', wx, wy, 4, 5);
    }
  }
  for (let x = 0; x < w; x += 16) pen.circle(dice.pick(['#4f8f4a', '#5fa556', '#3f7d3f']), x, h - 3, dice.range(9, 16));
}

function drawValuesWall(pen, w, h) {
  pen.gradient('#2456c9', '#1b3f9c', 0, 0, w, h);
  pen.text('OUR VALUES', w * 0.27, 46, 44, white, { max: w * 0.46 });
  [['BE CURIOUS', yellow], ['SHARE SNACKS', '#8ee3d9'], ['REPLY ALL (RARELY)', '#ffb4a2'], ['REFILL THE KETTLE', '#ffffff']].forEach(([line, colour], i) => {
    pen.rounded(colour, 34, 88 + i * 38, 20, 20, 5).text(line, 68, 99 + i * 38, 26, white, { align: 'left', weight: 700, max: w * 0.46 });
  });
  mascot(pen, w * 0.78, h * 0.52, 1.6);
}

function drawCircuitMural(pen, w, h) {
  const dice = createDice(27);
  pen.gradient('#0c4f8f', '#1877c4', 0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    let [x, y] = [dice.range(0, w), dice.range(0, h)];
    const points = [[x, y]];
    for (let k = 0; k < dice.int(2, 4); k++) {
      const length = dice.range(24, 90);
      const turn = dice.int(0, 7) * (Math.PI / 4);
      x += Math.cos(turn) * length; y += Math.sin(turn) * length;
      points.push([x, y]);
    }
    const colour = dice.pick(['rgba(255,255,255,0.75)', 'rgba(143,211,244,0.8)', 'rgba(245,184,28,0.85)']);
    pen.line(colour, points, 2.6);
    for (const [px, py] of [points[0], points.at(-1)]) pen.circle(colour, px, py, 5).circle('#0c4f8f', px, py, 2.2);
  }
}

function drawColourSquares(pen, w, h) {
  const dice = createDice(37);
  const colours = ['#f5b81c', '#f08a24', '#e5533d', '#c2477c', '#7a4fb5', '#2f6fd6', '#1f9e93', '#7cb342', '#ffffff', '#23262f'];
  const cell = 34;
  pen.fill('#f4f1ea', 0, 0, w, h);
  for (let x = 0; x < w; x += cell) for (let y = 0; y < h; y += cell) if (dice.next() > 0.16) pen.rounded(dice.pick(colours), x + 2, y + 2, cell - 4, cell - 4, 5);
}

function drawPillarMural(pen, w, h) {
  const dice = createDice(51);
  pen.gradient('#ffd9a0', '#ff9b73', 0, 0, w, h);
  pen.circle('#fff3cf', w * 0.64, h * 0.24, 34);
  for (const [colour, top, rough] of [['#b9698c', 0.42, 34], ['#7f4f86', 0.54, 40], ['#4d3b77', 0.68, 36], ['#2b2857', 0.82, 26]]) {
    const points = [[0, h]];
    for (let x = 0; x <= w; x += w / 6) points.push([x, h * top + dice.range(-rough, rough)]);
    points.push([w, h]);
    pen.shape(colour, points);
  }
  pen.lines(['AIM', 'HIGH.'], w / 2, h * 0.78, 40, white).text('(or near the window)', w / 2, h * 0.92, 17, white, { max: w - 20, weight: 700 });
}
