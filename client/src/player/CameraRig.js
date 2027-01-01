import * as THREE from 'three';
import { clamp, lerpAngle } from '../../../shared/geometry.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';

/** Camera positions the view button switches between. */
const VIEWS = [
  { name: 'Follow', distance: 3.9, pitch: 0.34 },
  { name: 'Close', distance: 2.5, pitch: 0.2 },
  { name: 'From above', distance: 9.5, pitch: 1.02 },
];
const LOWEST = -0.12;
const HIGHEST = 1.25;
const EYE_HEIGHT = 1.38;

/** The camera behind the player's shoulder. */
export class CameraRig {
  constructor(camera, collision) {
    this.camera = camera;
    this.collision = collision;
    /** Direction the camera looks: 0 is +z, as for characters. */
    this.yaw = Math.PI;
    this.pitch = VIEWS[0].pitch;
    this.view = 0;
    this.wantedDistance = VIEWS[0].distance;
    this.distance = this.wantedDistance;
    this.focus = new THREE.Vector3(0, EYE_HEIGHT, 0);
    /** Extra tilt while a wall is in the way: the camera climbs and looks over it. */
    this.climb = 0;
    /** How far walls in between are taken away, 0-1. */
    this.openness = 0;
    this.shake = 0;
    this.sensitivity = 1;
    this.invert = false;
  }

  /**
   * Start of a game: look towards the goal, from a side where the camera has enough room.
   * @param {{x:number,z:number}|null} goal
   */
  snapTo(position, yaw, goal = null) {
    this.focus.set(position.x, EYE_HEIGHT, position.z);
    this.distance = this.wantedDistance;
    this.climb = 0;
    const wanted = goal ? Math.atan2(goal.x - position.x, goal.z - position.z) : yaw;
    let best = -Infinity;
    for (let step = 0; step < 24; step++) {
      const angle = (step / 24) * Math.PI * 2;
      // Three lines instead of one, so that the camera does not end up right beside a wall.
      const room = Math.min(...[-0.24, 0, 0.24].map((aside) => this.collision.rayToWall(position.x, position.z, -Math.sin(angle + aside), -Math.cos(angle + aside), this.wantedDistance + 0.4)));
      const score = room + Math.cos(angle - wanted) * 1.6;
      if (score > best) { best = score; this.yaw = angle; }
    }
  }

  nextView() {
    this.view = (this.view + 1) % VIEWS.length;
    this.wantedDistance = VIEWS[this.view].distance;
    this.pitch = VIEWS[this.view].pitch;
    return VIEWS[this.view].name;
  }

  turn(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch = clamp(this.pitch + dy * this.sensitivity * (this.invert ? -1 : 1), LOWEST, HIGHEST);
  }

  zoom(amount) { this.wantedDistance = clamp(this.wantedDistance * (1 + amount), 1.6, 12); }

  /** Slowly swing behind the player while walking, for people who only use one thumb. */
  drift(dt, walkingYaw, strength) {
    if (strength <= 0) return;
    const gap = Math.abs(Math.atan2(Math.sin(walkingYaw - this.yaw), Math.cos(walkingYaw - this.yaw)));
    if (gap > 2.4) return;
    this.yaw = lerpAngle(this.yaw, walkingYaw, 1 - Math.exp(-dt * strength));
  }

  update(dt, position, { crouching = false, isPortrait = false } = {}) {
    const height = EYE_HEIGHT - (crouching ? 0.3 : 0);
    const follow = 1 - Math.exp(-dt * 16);
    this.focus.x += (position.x - this.focus.x) * follow;
    this.focus.z += (position.z - this.focus.z) * follow;
    this.focus.y += (height - this.focus.y) * (1 - Math.exp(-dt * 7));

    const wanted = this.wantedDistance * (isPortrait ? 1.18 : 1);
    const back = { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    const lookOver = Math.asin(clamp((CEILING_HEIGHT + 0.35 - this.focus.y) / wanted, 0, 1));
    const reach = wanted * Math.cos(this.pitch);
    const free = this.collision.rayToWall(this.focus.x, this.focus.z, back.x, back.z, reach + 0.3);
    const isBlocked = free < reach + 0.25;
    // Below the ceiling the camera has to stay in the room. No room: climb above the wall.
    const climb = isBlocked && this.pitch < lookOver ? lookOver - this.pitch : 0;
    this.climb += (climb - this.climb) * (1 - Math.exp(-dt * 7));
    this.openness += ((isBlocked ? 1 : 0) - this.openness) * (1 - Math.exp(-dt * 8));
    const tilt = this.pitch + this.climb;
    const [sinPitch, cosPitch] = [Math.sin(tilt), Math.cos(tilt)];
    this.distance += (wanted - this.distance) * (1 - Math.exp(-dt * 8));

    this.shake = Math.max(0, this.shake - dt * 2.4);
    const jolt = this.shake * this.shake * 0.09;
    const time = performance.now() / 1000;
    this.camera.position.set(
      this.focus.x + back.x * this.distance * cosPitch + Math.sin(time * 61) * jolt,
      Math.max(0.35, this.focus.y + this.distance * sinPitch + Math.sin(time * 47) * jolt),
      this.focus.z + back.z * this.distance * cosPitch,
    );
    this.camera.lookAt(this.focus.x, this.focus.y - this.distance * 0.02, this.focus.z);
    const wantedFov = isPortrait ? 70 : 58;
    if (Math.abs(this.camera.fov - wantedFov) > 0.1) { this.camera.fov = wantedFov; this.camera.updateProjectionMatrix(); }
  }
}
