import {
  BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry, type Material,
} from 'three';
import { bindNeck } from '../body/neck';
import { ribbons } from '../hair/strands';
import { createHairMaterial } from '../materials/hair';
import { createEyeball } from '../props/eyes';
import { CENTIMETRE, HEAD_ORIGIN } from './head-space';
import type { HairRegion, Likeness } from './load-likeness';

/** Teeth as they look in the shade of a mouth that hardly opens. */
const BEHIND_HIS_LIPS = 0x4a3a30;

/** Everything on the head that isn't skin, in head space. The beard moves with the mouth it grows round. */
export interface HeadFittings {
  object: Group;
  beard: Mesh;
}

export function createHeadFittings(likeness: Likeness): HeadFittings {
  const object = new Group();
  const hair = createHairMaterial('hair', { shine: 0.85, cover: 2, body: 'mass' });
  const fine = createHairMaterial('fine-hair', { shine: 0.9, cover: 1, body: 'wisps' });
  const coarse = createHairMaterial('beard', { shine: 0.35, cover: 1, body: 'wisps' });
  const beard = createHair(likeness, 'beard', coarse);
  object.add(
    ...likeness.eyes.map(placeEyeball),
    new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: BEHIND_HIS_LIPS, roughness: 0.5, envMapIntensity: 0.2 })),
    new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
    createHair(likeness, 'scalp', hair),
    createHair(likeness, 'loose', fine),
    createHair(likeness, 'bun', hair),
    beard,
    createHair(likeness, 'brows', coarse),
  );
  return { object, beard };
}

function createHair(likeness: Likeness, region: HairRegion, material: Material): Mesh {
  const mesh = new Mesh(ribbons(likeness.strands[region]), material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // See-through hair goes before the lenses in front of it.
  if (material.transparent) mesh.renderOrder = -1;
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
  for (const morphs of Object.values(geometry.morphAttributes))
    for (const morph of morphs) (morph as BufferAttribute).applyMatrix4(new Matrix4().makeScale(CENTIMETRE, CENTIMETRE, CENTIMETRE));
  geometry.setAttribute('skinIndex', new BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry;
}
