import {
  DoubleSide, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Material,
} from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { varying, vertexColor, vertexIndex } from 'three/tsl';
import { loadParts } from './build/load-parts';
import type { Parts } from './build/parts';
import { LiveCloth } from './cloth/live-cloth';
import { showCloth } from './cloth/wear';
import { wornGarments } from './cloth/worn';
import { Paunch } from './body/paunch';
import { createCharacterRig } from './character-rig';
import { bindSkin, createHeadFittings } from './head/create-head';
import { LIPS, headToCharacter, inHeadSpace } from './head/head-space';
import { loadLikeness, type Likeness } from './head/load-likeness';
import { createCashmereMaterial } from './materials/cashmere';
import type { HairMotion } from './materials/hair';
import { createSkinMaterial } from './materials/skin';
import { createTrainerKnitMaterial } from './materials/trainer-knit';
import { knitRelief, skinRelief } from './materials/textures';
import { AT_REST, Animator, type Doing, type Moment, type Press } from './motion/animator';
import type { Held } from './motion/legs';
import { createIqos } from './props/iqos';
import { Vapour, type Breath } from './props/vapour';
import type { Pose } from './rig/pose';
import type { Rig } from './rig/rig';
import { BIND_JOINTS, BONE_NAMES } from './rig/skeleton';
import { PoseProximity } from './rig/pose-proximity';
import { toBufferGeometry, toSkinnedGeometry } from './to-buffer-geometry';

/** A character the stage can place, light and drive without knowing how he is made. */
export interface Fighter {
  /** Stands on y = 0 at its origin, facing +z. He walks about inside it. */
  readonly object: Object3D;
  /** What his legs and his upper body are up to. */
  readonly doing: Doing;
  /** How far forward of the object's origin he is, in metres. */
  readonly place: number;
  /** How far he is above where he stands in his guard, in metres; negative when he is down. */
  readonly rise: number;
  /** False when this copy of the project lacks the private files his head is made from; he then has no head. */
  readonly hasHead: boolean;
  wearsSunglasses: boolean;
  /** Starts a move that plays once, or remembers it for a moment when it comes a little too early. */
  press: (press: Press) => void;
  /** Says what is held: he walks or stays down for as long as it is. */
  steer: (held: Held) => void;
  update: (deltaSeconds: number) => void;
  /** Puts him at an exact moment, for stills and frame-by-frame checks. */
  seek: (moment: Moment) => void;
}

export async function createXiaoPang(renderer: WebGPURenderer): Promise<Fighter> {
  const [parts, likeness] = await Promise.all([loadParts(), loadLikeness()]);
  return assemble(renderer, parts, likeness);
}

function assemble(renderer: WebGPURenderer, parts: Parts, likeness: Likeness | null): Fighter {
  const rig = createCharacterRig();
  const object = new Group();
  object.name = 'xiao-pang';
  const body = new Group();
  const vapour = new Vapour();
  object.add(body, vapour.object);
  body.add(rig.root);
  object.updateMatrixWorld(true);
  const skeleton = new Skeleton(BONE_NAMES.map((name) => rig.bones[name]));
  const materials = createMaterials();
  const knit = knitRelief();

  const wear = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  };
  wear(toSkinnedGeometry(parts.handL), materials.skin);
  const fist = wear(toSkinnedGeometry(parts.handR), materials.skin);
  const { jacket, trousers } = wornGarments(parts);
  const cloth = new LiveCloth(renderer, [jacket, trousers]);
  object.add(showCloth(cloth, createCashmereMaterial(knit, varying(cloth.surface.facing.element(vertexIndex).w))));
  const closeness = [jacket, trousers].map(({ poses, movedBy }) => new PoseProximity(poses, movedBy, rig));
  const wearer = () => ({
    matrices: rig.skinMatrices().map((matrix) => matrix.premultiply(new Matrix4().makeTranslation(body.position))),
    closeness: closeness.map((proximity) => proximity.weights()),
  });
  wear(toSkinnedGeometry(parts.collar), createCashmereMaterial(knit, vertexColor().a));
  wear(toSkinnedGeometry(parts.zipSlider), materials.zip);
  wear(toSkinnedGeometry(parts.tShirt), materials.cotton);
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wear(toSkinnedGeometry(upper), materials.trainerKnit);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wear(toSkinnedGeometry(laces), materials.laces);
  for (const foam of [parts.shoeMidsoleL, parts.shoeMidsoleR]) wear(toSkinnedGeometry(foam), materials.foam);
  for (const rubber of [parts.shoeOutsoleL, parts.shoeOutsoleR]) wear(toSkinnedGeometry(rubber), materials.rubber);
  rig.bones.handL.add(createIqos());

  const sunglasses = createSunglasses(parts, materials);
  let face: Mesh | undefined;
  let hair: HairMotion | undefined;
  if (likeness) {
    const fittings = createHeadFittings(likeness);
    rig.bones.head.add(inHeadSpace('head').add(fittings.object, sunglasses));
    face = wear(bindSkin(likeness.skin), createSkinMaterial(skinRelief(), likeness));
    hair = fittings.hair;
  }

  const paunch = new Paunch(rig);
  const animator = new Animator();
  const show = () => {
    const pose = animator.pose();
    rig.apply(pose);
    body.position.z = animator.place;
    fist.morphTargetInfluences = [pose.openR[0]];
    const [aroundStick, pursed] = pose.mouth;
    if (face) face.morphTargetInfluences = [aroundStick, pursed];
    hair?.move([aroundStick, pursed], new Vector3());
    return pose;
  };
  const seek = (moment: Moment) => {
    animator.seek(moment);
    show();
    paunch.settle(animator.place);
    cloth.settle(wearer());
    vapour.clear();
  };
  seek(AT_REST);
  return {
    object,
    hasHead: likeness !== null,
    get wearsSunglasses() {
      return sunglasses.visible;
    },
    set wearsSunglasses(worn) {
      sunglasses.visible = worn;
    },
    get doing() {
      return animator.doing;
    },
    get place() {
      return animator.whereabouts;
    },
    get rise() {
      return animator.rise;
    },
    press: (press) => animator.press(press),
    steer: (held) => animator.steer(held),
    update: (deltaSeconds) => {
      animator.advance(deltaSeconds);
      const pose = show();
      paunch.update(deltaSeconds, animator.place);
      cloth.advance(deltaSeconds, wearer());
      vapour.update(deltaSeconds, breathOf(rig, pose, animator.place));
    },
    seek,
  };
}

/** The breath leaving his lips, straight ahead of his face and a little down. */
function breathOf(rig: Rig, { mouth }: Pose, place: number): Breath {
  const head = rig.placement('head');
  const joint = new Vector3(...BIND_JOINTS.head);
  const from = new Vector3(...headToCharacter(LIPS)).sub(joint).applyMatrix4(head);
  from.z += place;
  return { from, towards: new Vector3(0, -0.12, 1).transformDirection(head), strength: mouth[2] };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials() {
  return {
    skin: createSkinMaterial(skinRelief()),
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
