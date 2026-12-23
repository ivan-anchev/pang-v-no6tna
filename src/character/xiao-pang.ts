import {
  DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, type BufferGeometry, type Material,
} from 'three';
import { buildParts } from './build/build-parts';
import type { Parts } from './build/parts';
import { createCharacterRig } from './character-rig';
import { bindSkin, createHeadFittings } from './head/create-head';
import { inHeadSpace } from './head/head-space';
import { loadLikeness, type Likeness } from './head/load-likeness';
import { createCashmereMaterial } from './materials/cashmere';
import { createSkinMaterial } from './materials/skin';
import { createTrainerKnitMaterial } from './materials/trainer-knit';
import { knitRelief, skinRelief } from './materials/textures';
import { Animator, type Action } from './motion/animator';
import type { Attack } from './motion/attacks';
import { createIqos } from './props/iqos';
import { BONE_NAMES } from './rig/skeleton';
import { DrapeBlend, garmentsOf } from './outfit/drape-blend';
import { toBufferGeometry, toSkinnedGeometry } from './to-buffer-geometry';

/** A character the stage can place, light and drive without knowing how he is made. */
export interface Fighter {
  /** Stands on y = 0 at its origin, facing +z. */
  readonly object: Object3D;
  readonly action: Action;
  /** False when this copy of the project lacks the private files his head is made from; he then has no head. */
  readonly hasHead: boolean;
  wearsSunglasses: boolean;
  /** Starts an attack; ignored, returning false, while another is still playing. */
  attack: (attack: Attack) => boolean;
  update: (deltaSeconds: number) => void;
  /** Jumps to an exact moment of an action, for stills and frame-by-frame checks. */
  seek: (action: Action, time: number) => void;
}

export async function createXiaoPang(onProgress: (share: number) => void = () => {}): Promise<Fighter> {
  const [parts, likeness] = await Promise.all([buildParts(onProgress), loadLikeness()]);
  return assemble(parts, likeness);
}

function assemble(parts: Parts, likeness: Likeness | null): Fighter {
  const rig = createCharacterRig();
  const object = new Group();
  object.name = 'xiao-pang';
  object.add(rig.root);
  object.updateMatrixWorld(true);
  const skeleton = new Skeleton(BONE_NAMES.map((name) => rig.bones[name]));
  const materials = createMaterials();

  const wear = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  for (const hand of [parts.handL, parts.handR]) wear(toSkinnedGeometry(hand), materials.skin);
  const drapes = garmentsOf(parts).map((garment) => {
    const mesh = wear(toSkinnedGeometry(garment.part), materials.cashmere);
    return new DrapeBlend(mesh, garment, rig);
  });
  wear(toSkinnedGeometry(parts.collar), materials.cashmere);
  wear(toSkinnedGeometry(parts.zipSlider), materials.zip);
  wear(toSkinnedGeometry(parts.tShirt), materials.cotton);
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wear(toSkinnedGeometry(upper), materials.trainerKnit);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wear(toSkinnedGeometry(laces), materials.laces);
  for (const foam of [parts.shoeMidsoleL, parts.shoeMidsoleR]) wear(toSkinnedGeometry(foam), materials.foam);
  for (const rubber of [parts.shoeOutsoleL, parts.shoeOutsoleR]) wear(toSkinnedGeometry(rubber), materials.rubber);
  rig.bones.handL.add(createIqos());

  const sunglasses = createSunglasses(parts, materials);
  if (likeness) {
    wear(bindSkin(likeness.skin), createSkinMaterial(skinRelief(), likeness));
    rig.bones.head.add(inHeadSpace('head').add(createHeadFittings(likeness), sunglasses));
  }

  const animator = new Animator();
  const show = () => {
    rig.apply(animator.pose());
    for (const drape of drapes) drape.update();
  };
  show();
  return {
    object,
    hasHead: likeness !== null,
    get wearsSunglasses() {
      return sunglasses.visible;
    },
    set wearsSunglasses(worn) {
      sunglasses.visible = worn;
    },
    get action() {
      return animator.action;
    },
    attack: (attack) => animator.attack(attack),
    update: (deltaSeconds) => {
      animator.advance(deltaSeconds);
      show();
    },
    seek: (action, time) => {
      animator.seek(action, time);
      show();
    },
  };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials() {
  return {
    skin: createSkinMaterial(skinRelief()),
    cashmere: createCashmereMaterial(knitRelief()),
    zip: new MeshStandardMaterial({ color: 0xb9b6b0, roughness: 0.32, metalness: 1 }),
    cotton: new MeshStandardMaterial({ color: 0xd8d4cb, roughness: 0.95, vertexColors: true, side: DoubleSide }),
    trainerKnit: createTrainerKnitMaterial(),
    laces: new MeshStandardMaterial({ color: 0x17181b, roughness: 0.9, vertexColors: true }),
    foam: new MeshStandardMaterial({ color: 0xe2ded6, roughness: 0.7, vertexColors: true }),
    rubber: new MeshStandardMaterial({ color: 0x2f3035, roughness: 0.85, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    lens: new MeshPhysicalMaterial({ color: 0x06070a, roughness: 0.03, ior: 2.2, envMapIntensity: 2.2, transparent: true, opacity: 0.97 }),
  };
}

function createSunglasses(parts: Parts, materials: Materials): Object3D {
  const frame = new Mesh(toBufferGeometry(parts.frame), materials.frame);
  frame.castShadow = frame.receiveShadow = true;
  return new Group().add(frame, new Mesh(toBufferGeometry(parts.lenses), materials.lens));
}
