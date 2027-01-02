import { MODES } from '../../../shared/constants.js';
import { CATEGORIES, STORY_DAYS, findMission } from '../../../shared/missions/index.js';
import { PLAYABLE_CHARACTERS } from '../../../shared/roster.js';
import { MAX_NAME_LENGTH, ROOM_CODE_LENGTH, cleanName, cleanRoomCode } from '../../../shared/protocol.js';
import { QUALITY, QUALITY_LEVELS } from '../core/quality.js';
import { clockText, el } from './dom.js';
import { icon } from './icons.js';
import { FloorMap } from './FloorMap.js';
import { DIFFICULTY, button, folder, select, slider, stars, tabs, toggle } from './parts.js';

/**
 * All menu screens. Each function gets the game and returns an element.
 * `ui.open(name, options)` shows another one.
 */
export const SCREENS = {
  // ---- Main menu --------------------------------------------------------------------------------------------
  menu({ game, ui }) {
    const next = findMission(game.saves.nextStoryMission());
    const entry = (iconName, title, text, onclick) => el('button', { type: 'button', onclick }, [icon(iconName, 30), el('b', {}, [title]), el('small', {}, [text])]);
    return el('div.screen', {}, [
      el('div.menu', {}, [
        el('div.menu-column', {}, [
          el('h1.title', {}, [el('span', {}, ['OFFICE']), el('span', {}, ['MAYHEM'])]),
          el('p.tape.red', {}, ['The boss is coming!']),
          el('nav.menu-list', { 'aria-label': 'Game modes' }, [
            entry('book', game.saves.totalStars > 0 ? 'Continue story' : 'Start story', `Next: ${next.name}`, () => game.startSolo({ mode: MODES.STORY, missionId: next.id })),
            entry('people', 'Play with friends', game.canPlayOnline ? 'Team missions or a prank contest, up to 8 players' : 'Not available on this page', () => ui.open('online')),
            entry('folder', 'Missions', 'Story days and 50+ single pranks', () => ui.open('missions')),
            entry('loop', 'Endless mischief', game.saves.data.bestEndless ? `Longest day: ${clockText(game.saves.data.bestEndless)}` : 'Keep the boss annoyed as long as you can', () => game.startSolo({ mode: MODES.ENDLESS })),
            entry('cup', 'Sandbox', 'No rules. Try everything.', () => game.startSolo({ mode: MODES.SANDBOX })),
          ]),
          el('div.menu-row', {}, [
            button('Character', () => ui.open('characters'), { iconName: 'badge' }),
            button('Settings', () => ui.open('settings'), { iconName: 'gear' }),
            button('How to play', () => ui.open('help'), { iconName: 'help' }),
          ]),
        ]),
      ]),
    ]);
  },

  // ---- Missions ------------------------------------------------------------------------------------------------
  missions({ game, ui }, { tab = 'story', selected = null, forRoom = false } = {}) {
    const sheet = el('div');
    const list = el('div.mission-list');
    const categories = CATEGORIES;
    let current = selected;

    const showSheet = (mission) => {
      const isTeam = mission.players > 1;
      const start = () => {
        if (forRoom) game.startOnline({ mode: MODES.COOP, missionId: mission.id });
        else game.startSolo({ mode: tab === 'story' ? MODES.STORY : MODES.MISSION, missionId: mission.id });
      };
      sheet.replaceChildren(el('article.mission-sheet', {}, [
        el('h3', {}, [mission.name]),
        el('div.mission-facts', {}, [
          el('span.tape', {}, [DIFFICULTY[mission.difficulty]]),
          el('span.tape.blue', {}, [`${clockText(mission.timeLimit)} min`]),
          el('span.tape.green', {}, [`${mission.reward} points`]),
          isTeam && el('span.tape.red', {}, [`${mission.players}+ players`]),
        ]),
        el('p', {}, [mission.description]),
        el('ol', {}, mission.steps.map((step) => el('li', {}, [step.label]))),
        el('dl', {}, [
          el('dt', {}, ['You need']), el('dd', {}, [mission.needs.join(', ')]),
          el('dt', {}, ['Coworkers']), el('dd', {}, [mission.npcs]),
          el('dt', {}, ['Boss']), el('dd', {}, [mission.boss]),
          el('dt', {}, ['Careful']), el('dd', {}, [mission.fail]),
        ]),
        isTeam && !forRoom
          ? el('div.row.mission-start', {}, [button('Play with friends', () => ui.open('online'), { kind: 'main' })])
          : el('div.row.mission-start', {}, [button(forRoom ? 'Start for everybody' : 'Start mission', start, { kind: 'main' })]),
      ]));
    };

    const item = (mission, isOpen = true) => {
      const node = el('button.mission-item', { type: 'button', disabled: !isOpen, 'aria-pressed': String(mission.id === current), onclick: () => {
        current = mission.id;
        for (const other of list.querySelectorAll('.mission-item')) other.setAttribute('aria-pressed', String(other === node));
        showSheet(mission);
        sheet.firstChild.scrollTo(0, 0);
        if (matchMedia('(max-width: 720px)').matches) sheet.closest('.folder-body').scrollTo({ top: 0, behavior: 'smooth' });
      } }, [el('b', {}, [mission.name]), isOpen ? stars(game.saves.starsFor(mission.id), 18) : icon('lock', 20), el('small', {}, [isOpen ? `${DIFFICULTY[mission.difficulty]} · ${mission.reward} points` : 'Finish the one before it first'])]);
      return node;
    };

    const fill = () => {
      if (tab === 'story' && !forRoom) {
        list.replaceChildren(...STORY_DAYS.map((day) => el('section.day', {}, [el('h3', {}, [day.name]), ...day.missions.map((id) => item(findMission(id), game.saves.isStoryOpen(id)))])));
      } else {
        list.replaceChildren(...categories.find((category) => category.id === tab).missions.map((mission) => item(findMission(mission.id))));
      }
      const first = current ? findMission(current) : tab === 'story' && !forRoom ? findMission(game.saves.nextStoryMission()) : findMission(categories.find((category) => category.id === tab).missions[0].id);
      current = first.id;
      for (const node of list.querySelectorAll('.mission-item')) node.setAttribute('aria-pressed', String(node.querySelector('b').textContent === first.name));
      showSheet(first);
    };
    if (forRoom && tab === 'story') tab = 'team';
    const entries = [...(forRoom ? [] : [['story', 'Story']]), ...(forRoom ? [...categories].reverse() : categories).map((category) => [category.id, category.name])];
    fill();
    return folder('Missions', { onclose: () => ui.back(), closeIcon: 'back' }, [
      el('div.stack', {}, [
        tabs(entries, tab, (id) => ui.replace('missions', { tab: id, forRoom })),
        el('div.missions', {}, [list, sheet]),
      ]),
    ]);
  },

  // ---- Characters -------------------------------------------------------------------------------------------------
  characters({ game, ui }) {
    const badges = PLAYABLE_CHARACTERS.map((character) => {
      const badge = el('button.badge', { type: 'button', 'aria-pressed': String(character.id === game.saves.data.characterId), onclick: () => {
        game.saves.set({ characterId: character.id });
        for (const other of badges) other.setAttribute('aria-pressed', String(other === badge));
        game.audio.play('good');
      } }, [
        el('img', { src: game.portraits.get(character.id), alt: '' }),
        el('b', {}, [character.name]), el('i', {}, [character.title]), el('small', {}, [character.perk]),
      ]);
      return badge;
    });
    return folder('Choose your employee badge', { onclose: () => ui.back(), closeIcon: 'back' }, [
      el('div.stack', {}, [
        el('label.field', { style: { maxWidth: '20rem' } }, [
          el('span', {}, ['Name on the badge']),
          el('input', { type: 'text', maxlength: MAX_NAME_LENGTH, value: game.saves.data.name, placeholder: 'Your nickname', autocomplete: 'off', oninput: (event) => game.saves.set({ name: event.target.value }) }),
        ]),
        el('div.badges', {}, badges),
        game.isPlaying && el('p.hint', {}, ['A new character starts work with the next game.']),
      ]),
    ]);
  },

  // ---- Online --------------------------------------------------------------------------------------------------------
  online({ game, ui }, { code = '', message = '' } = {}) {
    const status = el('p', { role: 'status' }, [message]);
    const codeInput = el('input.code-input', { type: 'text', maxlength: ROOM_CODE_LENGTH + 1, value: code, placeholder: 'ABCDE', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Room code' });
    const buttons = [];
    const run = async (text, action) => {
      setText(text);
      for (const node of buttons) node.disabled = true;
      try {
        await action();
      } catch (error) {
        setText(error.message);
        for (const node of buttons) node.disabled = false;
      }
    };
    const setText = (text) => { status.textContent = text; };
    const join = () => {
      const clean = cleanRoomCode(codeInput.value);
      if (!clean) { setText(`A room code has ${ROOM_CODE_LENGTH} letters or digits.`); codeInput.focus(); return; }
      run('Joining…', () => game.joinRoom(clean));
    };
    codeInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') join(); });
    const make = (label, onclick, options) => { const node = button(label, onclick, options); buttons.push(node); return node; };

    if (!game.canPlayOnline) {
      return folder('Play with friends', { onclose: () => ui.back(), closeIcon: 'back', width: '34rem' }, [
        el('div.stack', {}, [el('p', {}, ['This page does not allow connections to other players. Everything else works here.']), el('p', {}, ['Open the game from its own website to play together.'])]),
      ]);
    }
    return folder('Play with friends', { onclose: () => ui.back(), closeIcon: 'back' }, [
      el('div.stack', {}, [
        el('label.field', { style: { maxWidth: '20rem' } }, [
          el('span', {}, ['Your name']),
          el('input', { type: 'text', maxlength: MAX_NAME_LENGTH, value: game.saves.data.name, placeholder: 'Your nickname', autocomplete: 'off', oninput: (event) => game.saves.set({ name: event.target.value }) }),
        ]),
        el('div.online', {}, [
          el('section.slip', {}, [el('h3', {}, ['Start a room']), el('p', {}, ['You get a code. Friends enter it to join you.']), make('Create room', () => run('Opening the office…', () => game.createRoom()), { kind: 'main' })]),
          el('section.slip', {}, [el('h3', {}, ['Join a friend']), codeInput, make('Join room', join, { kind: 'main' })]),
          game.hasServer && el('section.slip', {}, [el('h3', {}, ['Quick match']), el('p', {}, ['Play with whoever is around.']), make('Find a room', () => run('Looking for a room…', () => game.quickJoin()))]),
        ]),
        status,
        !game.hasServer && el('p.hint', {}, ['The room runs on the phone or computer that creates it. Keep the game open there while you play.']),
      ]),
    ]);
  },

  /** Inside an online room: who is here, and what to play. */
  room({ game, ui }) {
    const { hud } = game.world;
    const isHost = hud.hostId === game.world.playerId;
    const link = game.inviteLink;
    const share = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Office Mayhem', text: `Join my office! Room ${game.roomCode}`, url: link });
        else { await navigator.clipboard.writeText(link); ui.hud.note('Invitation link copied.', 'good'); }
      } catch {
        // Closing the share sheet is not an error.
      }
    };
    return folder('Your office', { onclose: () => ui.closeAll() }, [
      el('div.stack', {}, [
        el('div.online', {}, [
          el('section.slip', {}, [
            el('h3', {}, ['Room code']), el('p.code', {}, [game.roomCode]),
            el('p.hint', {}, ['Friends enter this code under "Play with friends".']),
            link && button('Invite', share, { iconName: 'copy' }),
          ]),
          el('section.slip', {}, [
            el('h3', {}, [`Players (${hud.players.length} of 8)`]),
            el('ul.roster', {}, hud.players.map((player) => el('li', {}, [
              el('img', { src: game.portraits.get(player.characterId), alt: '' }), player.name,
              el('span', {}, [player.id === hud.hostId ? 'Host' : '', player.id === game.world.playerId ? ' (you)' : '']),
            ]))),
          ]),
        ]),
        isHost ? el('section.slip', {}, [
          el('h3', {}, ['What shall we play?']),
          el('div.row', {}, [
            button('Team mission', () => ui.open('missions', { tab: 'team', forRoom: true }), { kind: 'main' }),
            button('Prank contest (6 min)', () => game.startOnline({ mode: MODES.COMPETE }), { kind: 'main' }),
            button('Endless mischief', () => game.startOnline({ mode: MODES.ENDLESS })),
            button('Sandbox', () => game.startOnline({ mode: MODES.SANDBOX })),
          ]),
        ]) : el('p', {}, ['The host chooses the game. Look around while you wait.']),
      ]),
    ]);
  },

  // ---- Settings and help -------------------------------------------------------------------------------------------------
  settings({ game, ui }) {
    const { settings } = game.saves;
    const set = (name) => (value) => { game.saves.setSetting(name, value); game.applySettings(name); };
    return folder('Settings', { onclose: () => ui.back(), closeIcon: 'back', width: '46rem' }, [
      el('div.stack', {}, [
        el('div.settings', {}, [
          select('Graphics', settings.quality, [['auto', `Automatic (now ${QUALITY[game.qualityName].name})`], ...QUALITY_LEVELS.map((level) => [level, QUALITY[level].name])], set('quality')),
          slider('Camera speed', settings.sensitivity, { min: 0.4, max: 2.2, step: 0.1 }, set('sensitivity')),
          slider('Sound effects', settings.effectsVolume, {}, set('effectsVolume')),
          slider('Voices', settings.voiceVolume, {}, set('voiceVolume')),
          slider('Music', settings.musicVolume, {}, set('musicVolume')),
          el('div', {}, [
            toggle('Camera follows by itself', settings.cameraDrift, set('cameraDrift')),
            toggle('Swap camera up and down', settings.invertCamera, set('invertCamera')),
            toggle('Names above people', settings.showNames, set('showNames')),
            toggle('Show pranks full screen', settings.prankScenes, set('prankScenes')),
          ]),
        ]),
        game.canGoFullscreen
          ? el('div.row', {}, [button('Full screen on or off', () => game.toggleFullscreen(), { iconName: 'full' })])
          : el('p.hint', {}, ['Full screen on an iPhone: share button, then "Add to Home Screen".']),
      ]),
    ]);
  },

  help({ game, ui }) {
    const key = (name, text) => el('li', {}, [el('span.key', {}, [name]), ` ${text}`]);
    const touch = game.input.hasTouch;
    return folder('How to play', { onclose: () => ui.back(), closeIcon: 'back' }, [
      el('div.help', {}, [
        el('section', {}, [el('h3', {}, ['Your job']), el('ul', {}, [
          el('li', {}, ['Follow the card in the top left corner. Yellow arrows show where to go.']),
          el('li', {}, ['Set up a prank, then wait. You get most points when somebody falls for it.']),
          el('li', {}, ['Finish a mission early and unseen for three stars.']),
        ])]),
        el('section', {}, [el('h3', {}, ['The third floor']), el('ul', {}, [
          el('li', {}, ['The map shows the whole floor, the boss and a dotted line to your next step.']),
          el('li', {}, ['27 other companies work here too. Say hello, or ask if they have seen your boss.']),
          el('li', {}, ['They do not tell on you. It is not their boss.']),
        ])]),
        el('section', {}, [el('h3', {}, ['Do not get caught']), el('ul', {}, [
          el('li', {}, ['The eye meter fills when the boss sees you doing something odd.']),
          el('li', {}, ['Crouch to hide behind desks. Do not run near him.']),
          el('li', {}, ['Sit at a desk to look innocent. The meter drops faster.']),
          el('li', {}, ['A coworker is walking to the boss? Offer tea or a samosa.']),
          el('li', {}, ['Three strikes and the mission is over.']),
        ])]),
        el('section', {}, [el('h3', {}, ['The toy hammer']), el('ul', {}, [
          el('li', {}, ['It lights up when somebody is close enough. Bonk! It hurts nobody.']),
          el('li', {}, ['Some people hit back, some tell the boss. Three quick hits, and they forget everything.']),
          el('li', {}, ['The boss sees you coming from the front. From behind he sees stars. Then run!']),
          el('li', {}, ['Afterwards he wears a helmet for a minute. After the second time he keeps it on.']),
          el('li', {}, ['Sneak up from behind and take the helmet. You wear it then, and it protects you.']),
          el('li', {}, ['A friend was caught? Hit the boss, and your friend is free.']),
        ])]),
        touch ? el('section', {}, [el('h3', {}, ['Controls']), el('ul', {}, [
          el('li', {}, ['Left thumb: walk. Push further to run.']), el('li', {}, ['Right thumb: look around. Pinch to zoom.']),
          el('li', {}, ['Tap the buttons at the bottom to use things.']), el('li', {}, ['Round buttons: toy hammer, run and crouch.']),
        ])]) : el('section', {}, [el('h3', {}, ['Controls']), el('ul', {}, [
          key('W A S D', 'walk'), key('Shift', 'run'), key('C', 'crouch'), key('E', 'use'), key('Q', 'choose another action'), key('G', 'put down'), key('Space', 'toy hammer, or click'),
          key('M', 'map'), key('V', 'change view'), key('F', 'emotes'), key('R', 'quick chat'), key('T', 'chat'), key('Esc', 'pause'),
        ])]),
        el('section', {}, [el('h3', {}, ['Together']), el('ul', {}, [
          el('li', {}, ['One asks the boss a pointless question, the other visits his cabin.']),
          el('li', {}, ['Hand things over, carry the standee together, or blame each other.']),
          el('li', {}, ['Quick chat warns everybody: "BOSS IS COMING!"']),
        ])]),
      ]),
    ]);
  },

  // ---- Pause and results ------------------------------------------------------------------------------------------------------
  pause({ game, ui }) {
    const mission = game.world.hud?.mission;
    const isOnline = game.session.isOnline;
    return folder(isOnline ? 'Menu' : 'Tea break', { onclose: () => game.resume(), width: '26rem' }, [
      el('div.stack', {}, [
        button('Back to work', () => game.resume(), { kind: 'main' }),
        button('Map of the floor', () => ui.open('map')),
        isOnline && button('Room and players', () => ui.open('room')),
        !isOnline && mission && button('Restart mission', () => game.restart()),
        !isOnline && button('Missions', () => ui.open('missions')),
        button('Settings', () => ui.open('settings')),
        button('How to play', () => ui.open('help')),
        button(isOnline ? 'Leave the room' : 'Go home', () => game.leave(), { kind: 'quiet' }),
      ]),
    ]);
  },

  /** The whole floor from above. */
  map({ game, ui }) {
    return el('div.screen', {}, [new FloorMap(game, () => ui.back()).node]);
  },

  result({ game, ui }, result) {
    const { mission } = game.world.hud;
    const isOnline = game.session.isOnline;
    const isHost = !isOnline || game.world.hud.hostId === game.world.playerId;
    const next = !isOnline && game.lastStart?.mode === MODES.STORY ? game.saves.nextStoryMission(mission.id) : null;
    return folder(mission.name, { width: '30rem' }, [
      el('div.result', {}, [
        el(`p.stamp.${result.won ? 'good' : 'bad'}`, {}, [result.won ? 'APPROVED' : 'REJECTED']),
        result.won ? stars(result.stars, 44) : el('p', { style: { textAlign: 'center', fontWeight: 700 } }, [result.reason]),
        result.won && el('ul.bill', {}, [...result.bonuses.map(([label, points]) => el('li', {}, [label, el('span', {}, [`+${points}`])])), el('li', {}, ['Total', el('span', {}, [result.total])])]),
        el('div.row.end', {}, [
          button(isOnline ? 'Look around' : 'Go home', () => (isOnline ? ui.closeAll() : game.leave()), { kind: 'quiet' }),
          isHost && !isOnline && button('Try again', () => game.restart(), { kind: result.won ? '' : 'main' }),
          isOnline && isHost && button('Choose next game', () => ui.open('room'), { kind: 'main' }),
          result.won && next && button('Next mission', () => game.startSolo({ mode: MODES.STORY, missionId: next }), { kind: 'main' }),
          result.won && !next && !isOnline && button('More missions', () => ui.open('missions'), { kind: 'main' }),
        ]),
      ]),
    ]);
  },

  roundEnd({ game, ui }, { ranking, reason, seconds, isBest }) {
    const isOnline = game.session.isOnline;
    const isHost = !isOnline || game.world.hud.hostId === game.world.playerId;
    const [winner] = ranking;
    const isContest = game.world.hud.mode === MODES.COMPETE;
    return folder(isContest ? 'Prank contest: final score' : 'End of the working day', { width: '34rem' }, [
      el('div.result', {}, [
        el('p.stamp.good', {}, [isContest ? `${winner?.name ?? 'Nobody'} WINS` : clockText(seconds ?? 0)]),
        reason && el('p', { style: { textAlign: 'center', fontWeight: 700 } }, [isBest ? `${reason} Your longest day so far!` : reason]),
        el('ul.roster', {}, ranking.map((player) => el('li', {}, [
          el('img', { src: game.portraits.get(player.characterId), alt: '' }),
          el('span', {}, [player.name, el('small.hint', {}, [` · ${player.pranks} pranks, caught ${player.caught}×`])]), el('b', {}, [player.points]),
        ]))),
        el('div.row.end', {}, [
          button(isOnline ? 'Look around' : 'Go home', () => (isOnline ? ui.closeAll() : game.leave()), { kind: 'quiet' }),
          isHost && button(isOnline ? 'Choose next game' : 'Try again', () => (isOnline ? ui.open('room') : game.restart()), { kind: 'main' }),
        ]),
      ]),
    ]);
  },

  /** The connection is gone for good. */
  disconnected({ game }, { reason }) {
    return folder('Connection lost', { width: '26rem' }, [el('div.stack', {}, [el('p', {}, [reason]), button('Back to the menu', () => game.leave(), { kind: 'main' })])]);
  },
};

export const suggestedName = (saves) => cleanName(saves.data.name, PLAYABLE_CHARACTERS.find((character) => character.id === saves.data.characterId)?.name ?? 'Player');
