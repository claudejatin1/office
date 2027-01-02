import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { LINES, MOODS } from '../shared/dialogue.js';
import { EFFECTS } from '../shared/effects.js';
import { BUBBLE_STAYS, PAUSE, STRANGER, clipName, fill, phrasesOf, secondsToSay } from '../shared/speech.js';
import { speakersOf, victimsOf, writeScript } from '../tools/voices/script.js';

const folder = new URL('../client/voices/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', folder)));
const cast = JSON.parse(readFileSync(new URL('../tools/voices/cast.json', import.meta.url)));
const script = writeScript();

test('a sentence with a name in it is recorded separately', () => {
  assert.deepEqual(phrasesOf('{name}! Is the report done?'), ['{name}!', 'Is the report done?']);
  assert.deepEqual(phrasesOf('Sir! Somebody is up to something! {name}! In {place}!'), ['Sir! Somebody is up to something!', '{name}!', 'In {place}!']);
  assert.deepEqual(phrasesOf('Hmm. Must have been the wind. Indoors.'), ['Hmm. Must have been the wind. Indoors.']);
  assert.equal(clipName(fill('In {place}!', { place: 'the café' })), 'in-the-cafe');
});

test('every line belongs to somebody with a voice', () => {
  for (const group of Object.keys(LINES)) assert.ok(speakersOf(group).length > 0, `nobody says "${group}"`);
  for (const { name, trigger } of Object.values(EFFECTS)) assert.ok(victimsOf(trigger).length > 0, `nobody reacts to "${name}"`);
  for (const group of Object.keys(MOODS)) assert.ok(LINES[group], `there are no lines for the mood of "${group}"`);
  for (const voice of script.keys()) assert.ok(cast[voice], `"${voice}" is not in cast.json`);
});

test('every phrase is recorded, and there is nothing else', () => {
  for (const [voice, phrases] of script) {
    const wanted = new Map([...phrases.keys()].map((phrase) => [clipName(phrase), phrase]));
    assert.equal(wanted.size, phrases.size, `two phrases of "${voice}" would be the same file`);
    const files = new Set(readdirSync(new URL(`${voice}/`, folder)));
    for (const [clip, phrase] of wanted) {
      assert.ok(index[voice]?.[clip] > 0.15, `"${phrase}" is missing in the index for "${voice}"`);
      assert.ok(files.has(`${clip}.mp3`), `"${phrase}" was never recorded for "${voice}"`);
    }
    for (const file of files) assert.ok(wanted.has(file.replace('.mp3', '')), `nobody needs ${voice}/${file}`);
  }
  assert.deepEqual(Object.keys(index).sort(), [...script.keys()].sort());
  assert.ok(existsSync(new URL('boss/jatin.mp3', folder)), 'the boss knows common names');
});

test('a speech bubble stays until the voice has finished', () => {
  const words = { name: 'Siddharth', place: 'the small meeting room' };
  // Not everybody knows the same names, so take the first one that was recorded.
  const secondsOf = (voice, phrase) => [words.name, STRANGER, 'Harish'].map((name) => index[voice][clipName(fill(phrase, { ...words, name }))]).find(Boolean);
  for (const [group, lines] of Object.entries(LINES)) {
    for (const voice of speakersOf(group)) {
      for (const line of lines) {
        const phrases = phrasesOf(line);
        const real = phrases.reduce((sum, phrase) => sum + secondsOf(voice, phrase), (phrases.length - 1) * PAUSE.phrases);
        const planned = secondsToSay(fill(line, words));
        assert.ok(real < planned + BUBBLE_STAYS, `${voice} needs ${real.toFixed(1)} s for "${line}", planned are ${planned.toFixed(1)} s`);
      }
    }
  }
});
