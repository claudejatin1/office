import * as THREE from 'three';
import { Character } from './Character.js';
import { HeldItems } from './heldItems.js';
import { FootShades } from './FootShades.js';
import { DizzyStars } from './DizzyStars.js';
import { createBody } from './CharacterFactory.js';
import { findCharacter } from '../../../shared/roster.js';
import { findSeat, zoneAt } from '../../../shared/floorplan.js';
import { NEIGHBOUR_LOOKS } from '../../../shared/neighbours.js';

const FAR_METRES = 16;
/** Only people close to the camera cast a real shadow. The others have the soft spot under their feet. */
const SHADOW_METRES = 10;
/** Milliseconds per frame for making new people. Whoever does not fit in appears in the next frame. */
const MAKING_TIME = 3;
/** Moods in which somebody looks at the player they are dealing with. */
const WATCHING = new Set(['listen', 'suspicious', 'scold', 'scoldSmall']);

/** Creates, moves and removes the visible characters. */
export class CharacterManager {
  constructor({ scene, materials, quality, office }) {
    this.root = new THREE.Group();
    this.root.name = 'people';
    scene.add(this.root);
    this.materials = materials;
    this.quality = quality;
    this.office = office;
    /** People from other companies are drawn a little simpler, because there are so many of them. */
    this.simpleQuality = { ...quality, detail: Math.max(0, quality.detail - 1) };
    this.heldItems = new HeldItems(materials);
    this.footShades = new FootShades(this.root, materials);
    this.dizzyStars = new DizzyStars(this.root);
    this.characters = new Map();
    this.frame = 0;
    this.prepared = 0;
  }

  get(id) { return this.characters.get(id) ?? null; }

  /** Make one of the shared bodies ahead of time. Called while the menu is open. */
  prepare() {
    const next = NEIGHBOUR_LOOKS[this.prepared];
    if (!next) return;
    this.prepared++;
    createBody(next.id, { ...next.look, washroom: next.washroom }, this.simpleQuality.detail);
  }

  #create(person, world) {
    const profile = person.profile ?? findCharacter(world.playerInfo(person.id)?.characterId);
    const character = new Character({
      // People from other companies share a few dozen bodies.
      id: profile.body ?? profile.id, look: { ...profile.look, washroom: profile.washroom },
      quality: person.kind === 'neighbour' ? this.simpleQuality : this.quality, materials: this.materials, heldItems: this.heldItems,
    });
    this.root.add(character.group);
    this.characters.set(person.id, character);
    return character;
  }

  /**
   * @param {WorldState} world
   * @param {PlayerController} [controller]  moves the own character without waiting for the host
   * @param {ShowCamera} [show]  the camera of a scene. It can turn the star and leave people out of the picture.
   */
  update(dt, world, camera, controller = null, show = null) {
    this.frame++;
    for (const id of this.characters.keys()) {
      if (!world.people.has(id)) { this.characters.get(id).dispose(); this.characters.delete(id); }
    }
    const own = controller && world.myself;
    const ownPlace = own ? controller.position : null;
    let index = 0;
    const startedAt = performance.now();
    let hasCreated = false;
    const shown = [];
    for (const person of world.people.values()) {
      const isOwn = person === own;
      const place = isOwn ? ownPlace : person;
      const gap = Math.hypot(camera.position.x - place.x, camera.position.z - place.z);
      const isVisible = (isOwn || this.#isInView(person, gap, camera)) && !show?.isInTheWay(person, camera);
      let character = this.characters.get(person.id);
      if (!character) {
        if (!isVisible || (person.kind === 'neighbour' && hasCreated && performance.now() - startedAt > MAKING_TIME)) continue;
        hasCreated = true;
        character = this.#create(person, world);
      }
      const anim = isOwn ? controller.anim : person.anim;
      if (isOwn) Object.assign(person, { shownX: ownPlace.x, shownZ: ownPlace.z });
      const seatId = isOwn ? world.me.seatId : person.seatId;
      // What the own player carries is known at once, except for the hammer, which comes out of a pocket.
      const held = isOwn && person.held !== 'toyHammer' ? world.me.held : person.held;
      character.setState({ anim, held: held === 'helmet' ? null : held, hat: person.hat, isSeated: Boolean(seatId) && !findSeat(seatId).isStanding });
      const yaw = isOwn ? controller.yaw : person.yaw;
      const shownYaw = show ? show.turn(person, yaw) : yaw;
      if (seatId && shownYaw !== yaw) this.office.chairs.swivel(seatId, shownYaw);
      character.setPlace(place.x, place.z, shownYaw, seatId ? this.office.chairs.dropOf(seatId) : 0);
      character.lookTarget = ownPlace && !isOwn && WATCHING.has(anim) ? ownPlace : null;

      const isFar = gap > FAR_METRES;
      character.group.visible = isVisible;
      if (isVisible) shown.push(character);
      character.mesh.castShadow = this.quality.shadows > 0 && gap < SHADOW_METRES;
      // Far-away people are animated every third frame.
      character.skipped = (character.skipped ?? 0) + dt;
      if (!character.group.visible || (isFar && (this.frame + index) % 3 !== 0)) { index++; continue; }
      character.update(Math.min(0.1, character.skipped), { isFar });
      character.skipped = 0;
      index++;
    }
    this.footShades.draw(shown);
    this.dizzyStars.draw(shown.filter((character) => character.seesStars));
  }

  #isInView(person, gap, camera) {
    if (person.kind === 'neighbour' && gap > this.quality.peopleDistance) return false;
    return this.office.isInView(person, zoneAt(person), camera);
  }

  dispose() {
    for (const character of this.characters.values()) character.dispose();
    this.characters.clear();
    this.footShades.dispose();
    this.dizzyStars.dispose();
    this.root.removeFromParent();
  }
}
