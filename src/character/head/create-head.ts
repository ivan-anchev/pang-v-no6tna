import {
  BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry, type Material, type SkinnedMesh,
} from 'three';
import { bindNeck } from '../body/neck';
import type { HeadLook } from '../definition';
import { Detail } from '../detail';
import type { Follower } from '../following';
import { createHair } from '../hair/create-hair';
import { letPageDraw } from '../let-page-draw';
import { HairOnFace } from '../materials/hair';
import { paintEyes } from '../materials/eye-paint';
import { createTearMaterial } from '../materials/tear';
import { createSkinMaterial } from '../materials/skin';
import { skinRelief } from '../materials/textures';
import { cheekShare } from './cheeks';
import { Eye } from './eye';
import { Face } from './face';
import { CENTIMETRE } from './head-space';
import type { Likeness } from './load-likeness';
import { Swing } from './swing';

/** Teeth as they look in the shade of a mouth that hardly opens. */
const BEHIND_HIS_LIPS = 0x4a3a30;

export interface Head {
  /** Everything on the head that isn't skin, in head space. */
  fittings: Group;
  /** Teeth, gums and tongue, which only show from close by. */
  insideMouth: Object3D;
  detail: Detail;
  followers: readonly Follower[];
}

/** Puts a head together, piece by piece so that the page never stands still for long. `wear` ties its skin to his bones. */
export async function createHead(likeness: Likeness, look: HeadLook, wear: (skin: BufferGeometry, material: Material) => SkinnedMesh): Promise<Head> {
  const [grain, paint] = await Promise.all([skinRelief('face'), paintEyes(look.eyes)]);
  const cheeks = new Swing(look.space, look.cheeks);
  const skin = wear(await bindSkin(likeness.skin, look), createSkinMaterial(grain, {
    face: { ...likeness, oil: look.oil, cheeks: cheeks.offset, gives: (at) => cheekShare(look.space.fromCharacter(at)) },
  }));
  const detail = new Detail(skin.geometry, likeness.fromAfar);
  const eyes = likeness.eyes.map((anchor) => new Eye(anchor, look.eyes.lids, paint));
  await letPageDraw();
  const insideMouth = new Group().add(
    new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: BEHIND_HIS_LIPS, roughness: 0.5, envMapIntensity: 0.2 })),
    new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
  );
  const { regions, worn, followers } = look.createHair(cheeks);
  const onFace = new HairOnFace();
  const hair: Mesh[] = [];
  for (const [region, hairLook] of Object.entries(regions)) {
    const strands = likeness.strands[region];
    if (!strands?.inSight) throw new Error(`hair.pack has no "${region}", or an older one; run \`pnpm pack-hair\` again`);
    hair.push(createHair(strands, hairLook, onFace));
    await letPageDraw();
  }
  return {
    fittings: new Group().add(...eyes.map(({ object }) => object), new Mesh(likeness.tears, createTearMaterial()), insideMouth, ...hair, ...worn),
    insideMouth,
    detail,
    followers: [new Face({ skin, eyes }), cheeks, onFace, ...followers],
  };
}

/** Moves the skin into character space and ties it to the bones. */
async function bindSkin(geometry: BufferGeometry, { space, neck }: HeadLook): Promise<BufferGeometry> {
  geometry.scale(CENTIMETRE, CENTIMETRE, CENTIMETRE);
  await letPageDraw();
  geometry.translate(...space.origin);
  await letPageDraw();
  const { indices, weights } = bindNeck(geometry.getAttribute('position').array, neck);
  for (const morph of Object.values(geometry.morphAttributes).flat()) {
    await letPageDraw();
    (morph as BufferAttribute).applyMatrix4(new Matrix4().makeScale(CENTIMETRE, CENTIMETRE, CENTIMETRE));
  }
  geometry.setAttribute('skinIndex', new BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry;
}
