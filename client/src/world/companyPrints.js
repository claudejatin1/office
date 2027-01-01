import { COMPANIES } from '../../../shared/floor/companies.js';

/**
 * Signs of the other companies. They have a print sheet of their own, because the big one is full.
 * Same format as PRINTS: name → [width, height, draw].
 */
const INK = '#23262f';
const WHITE = '#ffffff';

const companySign = ({ unit, name, colours }) => [240, 88, (pen, w, h) => {
  pen.rounded(WHITE, 0, 0, w, h, 12).rounded(colours.wall, 0, 0, 74, h, 12).fill(colours.wall, 50, 0, 24, h);
  pen.text(String(unit), 37, h / 2, 34, INK, { max: 62 });
  const words = name.split(' ');
  const half = Math.ceil(words.length / 2);
  const lines = name.length > 12 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [name];
  lines.forEach((line, i) => pen.text(line, 82 + (w - 90) / 2, lines.length === 1 ? h / 2 : h * (0.32 + i * 0.37), lines.length === 1 ? 34 : 30, INK, { max: w - 94 }));
  pen.outline('rgba(35,38,47,0.35)', 2, 2, w - 4, h - 4, { line: 3, radius: 10 });
}];

const key = (label, colour) => [104, 104, (pen, w, h) => {
  pen.fill(colour, 0, 0, w, h).text(label, w / 2, h / 2, 40, WHITE, { max: w - 14 });
}];

/** Sticker for a glass door or wall. */
const plate = (label, small, colour) => [240, 88, (pen, w, h) => {
  pen.rounded(colour, 0, 0, w, h, 12).outline('rgba(255,255,255,0.7)', 5, 5, w - 10, h - 10, { line: 3, radius: 9 });
  pen.text(label, w / 2, h * 0.4, 32, WHITE, { max: w - 24 }).text(small, w / 2, h * 0.74, 18, WHITE, { max: w - 24, weight: 700 });
}];

const poster = (title, small, ground, ink) => [135, 180, (pen, w, h) => {
  pen.fill(ground, 0, 0, w, h).outline(ink, 6, 6, w - 12, h - 12, { line: 3 });
  pen.lines(title, w / 2, 66, 27, ink, { max: w - 24 }).lines(small, w / 2, h - 34, 13, ink, { max: w - 20, weight: 700 });
}];

export const COMPANY_PRINTS = {
  ...Object.fromEntries(COMPANIES.map((company) => [`company${company.unit}`, companySign(company)])),
  keyCtrl: key('Ctrl', '#4d535e'),
  keyAlt: key('Alt', '#4d535e'),
  keyDelete: key('Del', '#e5533d'),
  signConference: plate('CONFERENCE', 'This could have been an email', '#3f5f92'),
  signHuddle: plate('SMALL MEETING', 'Small table, big ideas', '#1f9e93'),
  signReception: plate('THE BEEHIVE', 'Third floor · 28 companies', INK),
  motto1: poster(['THINK', 'OUTSIDE', 'THE BOX'], ['(The box is', 'in meeting room 2)'], '#f5b81c', INK),
  motto2: poster(['MOVE', 'FAST'], ['and please close', 'the door'], '#58b4e8', INK),
  motto3: poster(['TEAM', 'WORK'], ['so you can blame', 'someone else'], '#f7f6f1', '#c2325b'),
  motto4: poster(['DREAM', 'BIG'], ['but book the', 'small room'], '#1f9e93', WHITE),
};
export const COMPANY_SHEET_SIZE = 1024;
