import {
  Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, TorusGeometry, type Material,
} from 'three';
import { buildParts } from './build/build-parts';
import type { Parts } from './build/parts';
import { characterFingerJoints } from './hands/build-hand';
import { BUN } from './hair/bun';
import { CENTIMETRE, HEAD_ORIGIN } from './head/build-head';
import { createCashmereMaterial } from './materials/cashmere';
import { createHairMaterial } from './materials/hair';
import { createSkinMaterial } from './materials/skin';
import { knitRelief, skinRelief } from './materials/textures';
import { Animator, type Action } from './motion/animator';
import type { Attack } from './motion/attacks';
import { DRAPE_POSES } from './motion/drape-poses';
import { createEyes } from './props/eyes';
import { createIqos } from './props/iqos';
import { PoseProximity } from './rig/pose-proximity';
import { Rig } from './rig/rig';
import { BIND_JOINTS, BONE_NAMES, type BodyBone } from './rig/skeleton';
import type { SkinnedPart } from './skinned-part';
import { toBufferGeometry, toSkinnedGeometry } from './to-buffer-geometry';

/** A character the stage can place, light and drive without knowing how he is made. */
export interface Fighter {
  /** Stands on y = 0 at its origin, facing +z. */
  readonly object: Object3D;
  readonly action: Action;
  /** Starts an attack; ignored, returning false, while another is still playing. */
  attack: (attack: Attack) => boolean;
  update: (deltaSeconds: number) => void;
  /** Jumps to an exact moment of an action, for stills and frame-by-frame checks. */
  seek: (action: Action, time: number) => void;
}

export async function createXiaoPang(onProgress: (share: number) => void = () => {}): Promise<Fighter> {
  return assemble(await buildParts(onProgress));
}

function assemble(parts: Parts): Fighter {
  const rig = new Rig(characterFingerJoints());
  const object = new Group();
  object.name = 'xiao-pang';
  object.add(rig.root);
  object.updateMatrixWorld(true);
  const skeleton = new Skeleton(BONE_NAMES.map((name) => rig.bones[name]));
  const materials = createMaterials();

  const wear = (part: SkinnedPart, material: Material) => {
    const mesh = new SkinnedMesh(toSkinnedGeometry(part), material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  for (const skin of [parts.head, parts.handL, parts.handR]) wear(skin, materials.skin);
  const clothes = [wear(parts.hoodie, materials.cashmere), wear(parts.trousers, materials.cashmere)];
  wear(parts.hood, materials.cashmere);
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wear(upper, materials.leather);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wear(laces, materials.laces);
  for (const sole of [parts.shoeSoleL, parts.shoeSoleR]) wear(sole, materials.sole);

  rig.bones.head.add(createHeadFittings(parts, materials));
  rig.bones.bun.add(createBun(parts, materials));
  rig.bones.handL.add(createIqos());

  const drape = new PoseProximity(DRAPE_POSES, rig);
  const animator = new Animator();
  const show = () => {
    rig.apply(animator.pose());
    const weights = drape.weights();
    for (const garment of clothes) weights.slice(1).forEach((weight, i) => (garment.morphTargetInfluences![i] = weight));
  };
  show();
  return {
    object,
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
    hair: createHairMaterial('scalp', { root: new Color(0x1a110b), tip: new Color(0x4b3323), shine: 1 }),
    beard: createHairMaterial('beard', { root: new Color(0x140d09), tip: new Color(0x402a1e), shine: 0.5 }),
    leather: new MeshPhysicalMaterial({ color: 0x19191c, roughness: 0.72, vertexColors: true }),
    laces: new MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.95, vertexColors: true }),
    sole: new MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.62, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    lens: new MeshPhysicalMaterial({ color: 0x06070a, roughness: 0.03, ior: 2.2, envMapIntensity: 2.2, transparent: true, opacity: 0.97 }),
    hairCore: new MeshStandardMaterial({ color: 0x0b0705, roughness: 1 }),
  };
}

/** Everything that rides rigidly on the skull, modelled in head space. */
function createHeadFittings(parts: Parts, materials: Materials): Object3D {
  const fittings = inHeadSpace('head');
  const solid = (mesh: Mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  fittings.add(
    createEyes(),
    solid(new Mesh(toBufferGeometry(parts.frame), materials.frame)),
    new Mesh(toBufferGeometry(parts.lenses), materials.lens),
    strands(parts.hair, materials.hair),
    strands(parts.beard, materials.beard),
    strands(parts.eyebrows, materials.beard),
  );
  return fittings;
}

function createBun(parts: Parts, materials: Materials): Object3D {
  const bun = inHeadSpace('bun');
  const core = new Mesh(new TorusGeometry(1.05, 1.0, 16, 32), materials.hairCore);
  core.position.set(...BUN);
  core.castShadow = true;
  bun.add(core, strands(parts.bun, materials.hair));
  return bun;
}

function strands(part: Parts['hair'], material: Material): Mesh {
  const mesh = new Mesh(toBufferGeometry(part), material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** A group whose children are in head space (centimetres), to hang on a bone that has no bind rotation. */
function inHeadSpace(bone: BodyBone): Group {
  const group = new Group();
  const joint = BIND_JOINTS[bone];
  group.position.set(HEAD_ORIGIN[0] - joint[0], HEAD_ORIGIN[1] - joint[1], HEAD_ORIGIN[2] - joint[2]);
  group.scale.setScalar(CENTIMETRE);
  return group;
}
