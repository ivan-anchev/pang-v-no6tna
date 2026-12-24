import {
  DoubleSide, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, type BufferGeometry, type Material,
} from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { vertexColor } from 'three/tsl';
import { Flesh } from './body/flesh';
import { loadParts } from './build/load-parts';
import type { Parts } from './build/parts';
import { createCharacterRig } from './character-rig';
import { Clothes, ZIP_METAL } from './cloth/clothes';
import type { Follower, Stance } from './following';
import { Blinking } from './head/blinking';
import { cheekShare } from './head/cheeks';
import { bindSkin, coarserSkin, createHeadFittings } from './head/create-head';
import { Face } from './head/face';
import { characterToHead, inHeadSpace } from './head/head-space';
import { HeadSway } from './head/head-sway';
import { loadLikeness, type Likeness } from './head/load-likeness';
import { createCashmereMaterial, type CashmereMaker } from './materials/cashmere';
import { Moving } from './materials/moved-from';
import { createSkinMaterial } from './materials/skin';
import { knitRelief, skinRelief } from './materials/textures';
import { createTrainerKnitMaterial } from './materials/trainer-knit';
import { AT_REST, Animator, type Doing, type Moment, type Press } from './motion/animator';
import type { Held } from './motion/legs';
import { Zip } from './outfit/zip';
import { createIqos } from './props/iqos';
import { Vapour } from './props/vapour';
import type { Pose } from './rig/pose';
import { BONE_NAMES } from './rig/skeleton';
import type { SkinnedPart } from './skinned-part';
import { Detail } from './detail';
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
  /** Says how far off he is looked at from, in metres: some of him is too fine to draw from far away. */
  seenFrom: (distance: number) => void;
  /** Puts him at an exact moment, for stills and frame-by-frame checks. */
  seek: (moment: Moment) => void;
}

/** From further off than this, in metres, his finest detail is smaller than a pixel. */
const CLOSE = 2.4;

export async function createXiaoPang(renderer: WebGPURenderer): Promise<Fighter> {
  const [parts, likeness] = await Promise.all([loadParts(), loadLikeness()]);
  return assemble(renderer, parts, likeness);
}

function assemble(renderer: WebGPURenderer, parts: Parts, likeness: Likeness | null): Fighter {
  const rig = createCharacterRig();
  const object = new Group();
  object.name = 'xiao-pang';
  const body = new Group();
  object.add(body);
  body.add(rig.root);
  object.updateMatrixWorld(true);
  const skeleton = new Skeleton(BONE_NAMES.map((name) => rig.bones[name]));
  const materials = createMaterials();
  const knit = knitRelief();
  const createCashmere: CashmereMaker = (foldDepth) => createCashmereMaterial(knit, foldDepth);

  const wear = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  };
  const onlyClose: Object3D[] = [];
  const details: Detail[] = [];
  const wearPart = (part: SkinnedPart, material: Material) => {
    const mesh = wear(toSkinnedGeometry(part), material);
    if (part.coarseIndices) details.push(new Detail(mesh.geometry, part.coarseIndices));
    return mesh;
  };
  wearPart(parts.handL, materials.skin);
  const fist = wearPart(parts.handR, materials.skin);
  wearPart(parts.collar, createCashmere(vertexColor().a));
  wearPart(parts.tShirt, materials.cotton);
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wearPart(upper, materials.trainerKnit);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wearPart(laces, materials.laces);
  for (const foam of [parts.shoeMidsoleL, parts.shoeMidsoleR]) wearPart(foam, materials.foam);
  for (const rubber of [parts.shoeOutsoleL, parts.shoeOutsoleR]) wearPart(rubber, materials.rubber);
  rig.bones.handL.add(createIqos());

  const [clothes, zip, vapour] = [new Clothes(renderer, parts, rig, createCashmere), new Zip(parts.zipSlider, materials.zip), new Vapour()];
  object.add(clothes.object, zip.object, vapour.object);
  const followers: Follower[] = [clothes, zip, vapour];

  const sunglasses = createSunglasses(parts, materials);
  if (likeness) {
    const { object: fittings, eyes, insideMouth, hair, beard } = createHeadFittings(likeness);
    rig.bones.head.add(inHeadSpace('head').add(fittings, sunglasses));
    onlyClose.push(insideMouth);
    const cheeks = new Moving();
    const skin = wear(bindSkin(likeness.skin), createSkinMaterial(skinRelief('face'), { ...likeness, cheeks, gives: (at) => cheekShare(characterToHead(at)) }));
    details.push(new Detail(skin.geometry, coarserSkin(skin.geometry)));
    followers.push(new Face({ skin, eyes }), new HeadSway({ hair, beard, cheeks }));
  }

  const flesh = new Flesh(rig);
  const animator = new Animator();
  const blinking = new Blinking();
  const show = (): Pose => {
    const pose = animator.pose();
    rig.apply(pose);
    body.position.z = animator.place;
    fist.morphTargetInfluences = [pose.openR[0]];
    return pose;
  };
  const stance = (pose: Pose): Stance => {
    const forward = new Matrix4().makeTranslation(body.position);
    const { mouth: [aroundStick, pursed], face: [strain, lids] } = pose;
    const expression = { aroundStick, pursed, blink: lids + (1 - lids) * blinking.closed, strain };
    return { pose, expression, matrices: rig.skinMatrices().map((matrix) => matrix.premultiply(forward)) };
  };
  const seek = (moment: Moment) => {
    animator.seek(moment);
    blinking.settle();
    const pose = show();
    flesh.settle(animator.place);
    const now = stance(pose);
    for (const follower of followers) follower.settle(now);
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
    seenFrom: (distance) => {
      const close = distance < CLOSE;
      clothes.seenClose(close);
      for (const object of onlyClose) object.visible = close;
      for (const detail of details) detail.show(close);
    },
    update: (deltaSeconds) => {
      animator.advance(deltaSeconds);
      blinking.advance(deltaSeconds);
      const pose = show();
      flesh.advance(deltaSeconds, animator.place);
      const now = stance(pose);
      for (const follower of followers) follower.advance(deltaSeconds, now);
    },
    seek,
  };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials() {
  return {
    skin: createSkinMaterial(skinRelief('hands')),
    zip: new MeshStandardMaterial(ZIP_METAL),
    cotton: new MeshStandardMaterial({ color: 0xd8d4cb, roughness: 0.95, vertexColors: true, side: DoubleSide }),
    trainerKnit: createTrainerKnitMaterial(),
    laces: new MeshStandardMaterial({ color: 0x0f0f11, roughness: 0.9, vertexColors: true }),
    foam: new MeshStandardMaterial({ color: 0xe0dace, roughness: 0.78, vertexColors: true }),
    rubber: new MeshStandardMaterial({ color: 0x232223, roughness: 0.85, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    lens: new MeshPhysicalMaterial({ color: 0x06070a, roughness: 0.03, ior: 2.2, envMapIntensity: 2.2, transparent: true, opacity: 0.97 }),
  };
}

function createSunglasses(parts: Parts, materials: Materials): Object3D {
  const frame = new Mesh(toBufferGeometry(parts.frame), materials.frame);
  frame.castShadow = frame.receiveShadow = true;
  return new Group().add(frame, new Mesh(toBufferGeometry(parts.lenses), materials.lens));
}
