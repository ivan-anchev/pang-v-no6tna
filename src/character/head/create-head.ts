import {
  BufferAttribute, Group, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry, type Material,
} from 'three';
import { smoothstep } from '../../geometry/sdf';
import { ribbons } from '../hair/strands';
import { createHairMaterial } from '../materials/hair';
import { createEyeball } from '../props/eyes';
import { BONE_INDEX } from '../rig/skeleton';
import { CENTIMETRE, HEAD_ORIGIN } from './head-space';
import type { HairRegion, Likeness } from './load-likeness';

/** Eyes, mouth, beard and hair: everything on the head that isn't skin, in head space. */
export function createHeadFittings(likeness: Likeness): Group {
  const fittings = new Group();
  const hair = createHairMaterial('hair', { shine: 1.7 });
  const beard = createHairMaterial('beard', { shine: 0.35 });
  fittings.add(
    ...likeness.eyes.map(placeEyeball),
    new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: 0xcfc2a8, roughness: 0.3 })),
    new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
    createHair(likeness, 'scalp', hair),
    createHair(likeness, 'loose', hair),
    createHair(likeness, 'beard', beard),
    createHair(likeness, 'brows', beard),
  );
  return fittings;
}

/** The tied end of his hair, in head space, kept apart because it swings. */
export function createTail(likeness: Likeness): Mesh {
  return createHair(likeness, 'tail', createHairMaterial('hair', { shine: 1.7 }));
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

/** Moves the skin into character space and shares its neck between the head, neck and chest bones. */
export function bindSkin(skin: BufferGeometry): BufferGeometry {
  const geometry = skin.clone();
  const at = geometry.getAttribute('position');
  const bones = new Uint16Array(at.count * 4);
  const weights = new Float32Array(at.count * 4);
  for (let v = 0; v < at.count; v++) {
    const [y, z] = [at.getY(v), at.getZ(v)];
    const onHead = smoothstep(-15, -8.5, y + z * 0.35);
    const onChest = smoothstep(-15, -20, y);
    bones.set([BONE_INDEX.head, BONE_INDEX.neck, BONE_INDEX.chest, 0], v * 4);
    weights.set([onHead, (1 - onHead) * (1 - onChest), (1 - onHead) * onChest, 0], v * 4);
  }
  geometry.setAttribute('skinIndex', new BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry.scale(CENTIMETRE, CENTIMETRE, CENTIMETRE).translate(...HEAD_ORIGIN);
}
