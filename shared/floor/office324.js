/**
 * Our own office: unit 324 with the boss's cabin, the meeting room and the training room,
 * measured from the photos. It is newer than the plan of the floor, so it is a little bigger
 * there than the unit that used to be in this place.
 */

/** Distance from a desk to the chair in front of it. */
const SEAT_GAP = 0.55;

/** Coworkers' computers: desk → owner (see roster.js). */
const DESK_COMPUTERS = { n1: 'arvind', n3: 'pinky', s1: 'bunty', v1: 'kavya', s3: 'harish', r3: 'joy', w2: 'nitin', side: 'usha', r1: 'rehan', a1: 'tara' };

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawOffice324(drawing) {
  drawRooms(drawing);
  drawDesks(drawing);
  drawFurniture(drawing);
  drawObjects(drawing);
  drawPlaces(drawing);
}

function drawRooms({ wall, door, zone }) {
  wall('solid', 'softGrey', [6.05, 20.9], [6.35, 20.9]);
  door('door324', 'blackGlass', [6.35, 20.9], [7.3, 20.9], { opaque: false, swing: -1, sign: '324' });
  wall('solid', 'frameWall', [7.3, 20.9], [11.2, 20.9]);
  wall('solid', 'royalBlue', [6.15, 20.9], [6.15, 11.85]);
  wall('solid', 'valuesBlue', [11.2, 22.65], [14.45, 22.65]);
  wall('window', 'window', [14.45, 22.65], [14.45, 18.05]);
  wall('solid', 'white', [14.45, 18.05], [14.45, 17.1]);
  wall('window', 'window', [14.45, 17.1], [14.45, 11.85]);
  wall('solid', 'softGrey', [6.15, 11.85], [14.45, 11.85]);

  // The boss's small cabin
  wall('solid', 'cabin', [8.1, 20.9], [8.1, 23.1], [11.2, 23.1], [11.2, 22.65]);
  door('bossDoor', 'frosted', [11.2, 20.97], [11.2, 21.87], { swing: -1, sign: 'BOSS' });
  wall('frosted', 'film', [11.2, 21.87], [11.2, 22.65]);

  // Meeting room and training room
  wall('solid', 'white', [6.15, 15.25], [6.65, 15.25]);
  wall('frosted', 'film', [6.65, 15.25], [8.36, 15.25]);
  door('meetingDoor', 'frosted', [9.36, 15.25], [8.36, 15.25], { sign: 'MEETING ROOM' });
  wall('solid', 'white', [9.36, 15.25], [9.54, 15.25]);
  wall('frosted', 'film', [9.54, 15.25], [12.55, 15.25]);
  door('trainingDoor', 'frosted', [13.45, 15.25], [12.55, 15.25], { sign: 'TRAINING ROOM' });
  wall('frosted', 'film', [13.45, 15.25], [14.45, 15.25]);
  wall('solid', 'colourSquares', [9.47, 15.25], [9.47, 11.85]);

  const carpet = { floor: 'carpet', unit: 324 };
  zone('bossCabin', "Boss's cabin", { ...carpet, lights: 'cabin', floorColour: '#b9a48f', ceilingColour: '#fff6e6' }, [8.1, 20.9, 11.2, 23.1]);
  zone('meetingRoom', 'Meeting room', carpet, [6.15, 11.85, 9.47, 15.25]);
  zone('trainingRoom', 'Training room', carpet, [9.47, 11.85, 14.45, 15.25]);
  zone('office', 'Office 324', carpet, [6.15, 15.25, 14.45, 20.9], [11.2, 20.9, 14.45, 22.65]);
}

/** `face` is the way the person at the desk looks. */
function drawDesks({ place, seat }) {
  const desk = (id, x, y, w, d, face, divider) => place('desk', x, y, { w, d, h: 0.75, face, divider, id });

  [8.06, 9.28, 10.49].forEach((x, i) => {
    desk(`a${i + 1}`, x, 20.55, 1.2, 0.56, 'N', ['yellow', 'grey', 'yellow'][i]);
    seat(`a${i + 1}`, 'desk', x, 20.55 - SEAT_GAP, 'N');
  });
  [11.86, 12.73, 13.6].forEach((x, i) => {
    desk(`v${i + 1}`, x, 22.31, 0.87, 0.56, 'N', ['grey', 'yellow', 'grey'][i]);
    seat(`v${i + 1}`, 'desk', x, 22.31 - SEAT_GAP, 'N');
  });
  [19.94, 18.73].forEach((y, i) => {
    desk(`w${i + 1}`, 13.72, y, 0.58, 1.2, 'E', ['yellow', 'grey'][i]);
    seat(`w${i + 1}`, 'desk', 13.72 - SEAT_GAP, y, 'E');
  });
  [6.86, 8.06, 9.26, 10.46].forEach((x, i) => {
    desk(`n${i + 1}`, x, 18.2, 1.2, 0.6, 'S', ['yellow', 'grey', 'yellow', 'grey'][i]);
    seat(`n${i + 1}`, 'desk', x, 18.2 + SEAT_GAP + 0.02, 'S');
    desk(`s${i + 1}`, x, 17.6, 1.2, 0.6, 'N', null);
    seat(`s${i + 1}`, 'desk', x, 17.6 - SEAT_GAP - 0.02, 'N');
  });
  [[6.78, 'grey'], [7.78, 'yellow'], [10.34, 'yellow'], [11.5, 'grey']].forEach(([x, divider], i) => {
    desk(`r${i + 1}`, x, 15.6, i < 2 ? 1.0 : 1.16, 0.55, 'S', divider);
    seat(`r${i + 1}`, 'desk', x, 15.6 + SEAT_GAP, 'S');
  });
  desk('side', 13.4, 16.48, 0.6, 1.05, 'E', null);
  seat('side', 'desk', 13.4 - SEAT_GAP, 16.48, 'E');
}

function drawFurniture({ place, seat }) {
  place('endTable', 11.44, 17.9, { w: 0.76, d: 1.2, h: 0.75 });
  place('pillar', 13.75, 17.58, { w: 1.4, d: 0.95, h: 3 });
  place('ledge', 14.24, 20.2, { w: 0.34, d: 4.2, h: 0.72 });
  place('printer', 11.52, 20.54, { w: 0.52, d: 0.56, h: 1.15, face: 'S' });
  place('plant', 12.36, 15.52, { w: 0.32, d: 0.32, h: 0.9 });
  place('dustbin', 12.0, 17.25, { w: 0.3, d: 0.3, h: 0.6 });

  place('bossDesk', 9.66, 22.33, { w: 0.62, d: 1.36, h: 0.76, face: 'E' });
  seat('boss', 'boss', 9.05, 22.33, 'E', { approach: [8.55, 22.2], chair: 'boss' });
  place('filingCabinet', 8.38, 22.85, { w: 0.4, d: 0.4, h: 1.1, face: 'E' });
  seat('visitor', 'visitor', 10.62, 22.6, 'W', { approach: [10.75, 21.95], chair: 'visitor' });

  place('meetingTable', 7.78, 13.68, { w: 1.1, d: 1.84, h: 0.75 });
  [13.1, 13.68, 14.26].forEach((y, i) => {
    seat(`meetW${i + 1}`, 'meeting', 6.95, y, 'E', { chair: 'meeting' });
    seat(`meetE${i + 1}`, 'meeting', 8.61, y, 'W', { chair: 'meeting' });
  });
  place('hrDesk', 13.35, 12.7, { w: 0.6, d: 1.3, h: 0.75, face: 'W' });
  seat('hr', 'hr', 13.9, 12.7, 'W', { approach: [13.95, 13.65] });
  place('supplyShelf', 11.5, 12.06, { w: 2.2, d: 0.36, h: 1.95, face: 'N' });
  [[10.75, 13.0], [10.75, 13.7], [10.75, 14.4], [11.6, 13.35], [11.6, 14.05]].forEach(([x, y], i) =>
    seat(`train${i + 1}`, 'training', x, y, 'W', { chair: 'training' }));
}

function drawObjects({ plan, object }) {
  object('bossComputer', 'bossComputer', 9.72, 22.42, 1.05);
  object('bossMug', 'bossMug', 9.62, 21.98, 0.85);
  object('bossPhone', 'bossPhone', 9.8, 21.8, 0.85);
  object('bossFiles', 'bossFiles', 9.8, 22.86, 0.9);
  object('bossChair', 'bossChair', 9.02, 22.25, 0.7);
  object('bossDrawer', 'bossDrawer', 8.55, 22.7, 0.9);
  object('acPanel', 'acPanel', 10.35, 20.98, 1.45, { face: 'N' });
  object('awardShelf', 'awardShelf', 10.1, 23.03, 1.6, { face: 'S' });
  object('bossTv', 'bossTv', 8.17, 21.75, 1.7, { face: 'E' });
  object('bossNameplate', 'bossNameplate', 11.27, 22.25, 1.6, { face: 'E' });
  object('bossDoorway', 'bossDoorway', 11.65, 21.42, 1.1);

  object('printer', 'printer', 11.52, 20.4, 1.2);
  object('wallClock', 'wallClock', 7.75, 20.82, 2.2, { face: 'S' });
  object('noticeboard', 'noticeboard', 6.23, 16.2, 1.6, { face: 'E' });
  object('lightSwitch', 'lightSwitch', 7.42, 20.8, 1.3, { face: 'S' });
  object('speaker', 'speaker', 12.95, 17.58, 1.7, { face: 'W' });
  object('whiteboard', 'whiteboard', 11.33, 22.25, 1.1, { face: 'E' });
  object('officeBin', 'dustbin', 12.0, 17.25, 0.7);
  object('tree', 'tree', 11.44, 17.9, 1.5);
  object('deskPhoneA', 'deskPhone', 13.62, 18.35, 0.9);
  object('deskPhoneB', 'deskPhone', 7.95, 15.62, 0.9);
  object('deskPhoneC', 'deskPhone', 12.45, 22.35, 0.9);
  object('meetingTv', 'meetingTv', 7.78, 11.93, 1.5, { face: 'N' });
  object('supplyShelf', 'supplyShelf', 11.5, 12.2, 1.2);

  for (const [deskId, owner] of Object.entries(DESK_COMPUTERS)) {
    const table = plan.furniture.find((item) => item.type === 'desk' && item.id === deskId);
    plan.objects.push({ id: `pc-${owner}`, type: 'deskComputer', owner, desk: deskId, x: table.x, z: table.z, y: 1.05 });
  }
}

function drawPlaces({ plan, at, spot }) {
  spot('printer', 11.5, 19.9);
  spot('noticeboard', 6.65, 16.55);
  spot('windowView', 12.75, 21.15);
  spot('bossDoor', 11.75, 21.42);
  spot('bossVisitor', 10.45, 21.75);
  spot('officeEntry', 6.85, 20.1);
  spot('officeMiddle', 12.35, 18.4);
  spot('officeRear', 9.05, 16.62);
  spot('supplyShelf', 11.5, 12.6);
  spot('meetingFront', 7.78, 12.3);

  /** Where the boss walks on his rounds. The last two stops are in the corridor outside. */
  plan.patrol = [[7.0, 19.42], [9.0, 19.42], [10.9, 19.42], [12.4, 19.0], [12.3, 16.6], [9.05, 16.62], [6.75, 23.6], [6.2, 27.6]]
    .map((position) => at(...position));
}
