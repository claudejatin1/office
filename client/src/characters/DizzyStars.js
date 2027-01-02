import * as THREE from 'three';

const STARS_EACH = 5;
const MOST_PEOPLE = 16;
const COLOURS = ['#ffd83d', '#ffffff', '#ffb52e', '#ffd83d', '#8fe3ff'];

const head = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const colour = new THREE.Color();

/** The stars that fly around a head after it has met the toy hammer. All of them are drawn in one go. */
export class DizzyStars {
  constructor(parent) {
    const material = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.mesh = new THREE.InstancedMesh(createStar(), material, STARS_EACH * MOST_PEOPLE);
    this.mesh.name = 'dizzy stars';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < STARS_EACH * MOST_PEOPLE; i++) this.mesh.setColorAt(i, colour.set(COLOURS[i % COLOURS.length]));
    parent.add(this.mesh);
  }

  /** @param {Character[]} characters  everybody who sees stars right now */
  draw(characters) {
    const shown = characters.slice(0, MOST_PEOPLE);
    this.mesh.visible = shown.length > 0;
    if (shown.length === 0) return;
    let index = 0;
    for (const character of shown) {
      character.topOfHead(head);
      // They come out of the head one after the other and then go round and round.
      const grown = Math.min(1, character.animTime * 4);
      for (let i = 0; i < STARS_EACH; i++) {
        const angle = character.animTime * 4.4 + (i / STARS_EACH) * Math.PI * 2;
        const reach = 0.3 * grown * character.height;
        place.set(head.x + Math.cos(angle) * reach, head.y + 0.03 + Math.sin(angle * 2 + i) * 0.035, head.z + Math.sin(angle) * reach);
        turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, angle * 1.7 + i);
        this.mesh.setMatrixAt(index++, matrix.compose(place, turn, size.setScalar(0.062 * grown)));
      }
    }
    this.mesh.count = index;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

/** A flat star with five points, one unit from the middle to a point. */
function createStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const reach = i % 2 ? 0.46 : 1;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15);
}
