import {
  BufferAttribute, Group, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry, type Material,
} from 'three';
import { bindNeck } from '../body/neck';
import { ribbons } from '../hair/strands';
import { createHairMaterial } from '../materials/hair';
import { createEyeball } from '../props/eyes';
import { CENTIMETRE, HEAD_ORIGIN } from './head-space';
import type { HairRegion, Likeness } from './load-likeness';

/** Eyes, mouth, beard and hair: everything on the head that isn't skin, in head space. */
export function createHeadFittings(likeness: Likeness): Group {
  const fittings = new Group();
  const hair = createHairMaterial('hair', { shine: 1.1 });
  const beard = createHairMaterial('beard', { shine: 0.35 });
  fittings.add(
    ...likeness.eyes.map(placeEyeball),
    new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: 0xcfc2a8, roughness: 0.3 })),
    new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
    createHair(likeness, 'scalp', hair),
    createHair(likeness, 'loose', hair),
    createHair(likeness, 'bun', hair),
    createHair(likeness, 'beard', beard),
    createHair(likeness, 'brows', beard),
  );
  return fittings;
}

function createHair(likeness: Likeness, region: HairRegion, material: Material): Mesh {
  const mesh = new Mesh(ribbons(likeness.strands[region]), material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function placeEyeball(anchor: Object3D): Mesh {
  const eye = createEyeball(anchor.userData['radius']);
  eye.position.copy(anchor.position);
  return eye;
}

/** Moves the skin into character space and ties it to the bones. */
export function bindSkin(skin: BufferGeometry): BufferGeometry {
  const geometry = skin.clone().scale(CENTIMETRE, CENTIMETRE, CENTIMETRE).translate(...HEAD_ORIGIN);
  const { indices, weights } = bindNeck(geometry.getAttribute('position').array);
  geometry.setAttribute('skinIndex', new BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry;
}
