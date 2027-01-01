import * as THREE from 'three';

const MOST_PEOPLE = 200;
const SIZE = 0.78;
const matrix = new THREE.Matrix4();

/** The soft dark spot under everybody's feet. All of them are drawn in one go. */
export class FootShades {
  constructor(parent, materials) {
    const spot = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2).translate(0, 0.018, 0);
    // The round spot is the left half of its picture.
    const { uv } = spot.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
    this.mesh = new THREE.InstancedMesh(spot, materials.get('shade'), MOST_PEOPLE);
    this.mesh.name = 'foot shades';
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  /** @param {Character[]} characters  everybody who is drawn in this frame */
  draw(characters) {
    const shown = characters.slice(0, MOST_PEOPLE);
    shown.forEach(({ group, height }, index) => {
      matrix.makeScale(height, 1, height).setPosition(group.position.x, 0, group.position.z);
      this.mesh.setMatrixAt(index, matrix);
    });
    this.mesh.count = shown.length;
    this.mesh.visible = shown.length > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
