import { Group, Matrix4, Mesh, Object3D, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { Flesh } from './body/flesh';
import { LeftOut } from './body/left-out';
import { loadParts } from './build/load-pack';
import type { FighterDefinition, Smoked } from './definition';
import { Detail } from './detail';
import type { Facing } from './facing';
import { Figure } from './figure';
import type { Follower, Stance } from './following';
import { Countenance } from './head/countenance';
import { createHead } from './head/create-head';
import { eyesOf } from './head/face';
import type { HeadSpace } from './head/head-space';
import { loadLikeness, type Likeness } from './head/load-likeness';
import type { Fist } from './holdable';
import type { Moment } from './motion/animator';
import { ContactShadow } from './outfit/contact-shadow';
import { BONE_INDEX, BONE_NAMES } from './rig/skeleton';
import type { SkinnedPart } from './skinned-part';
import { letPageDraw } from './let-page-draw';
import { toSkinnedGeometry } from './to-buffer-geometry';

/** A character the stage can place, light and drive without knowing how he is made. */
export interface Fighter {
  /** Stands on y = 0. */
  readonly object: Object3D;
  /** How he moves and where he is. What there is to see of him is at `show`. */
  readonly figure: Figure;
  /** Where his face is as he was modelled, for whoever marks it. */
  readonly headSpace: HeadSpace;
  /** False when this copy of the project lacks the private files his head is made from; he then has no head. */
  readonly hasHead: boolean;
  wearsSunglasses: boolean;
  /** Between his eyes as he was last shown, in the world. */
  readonly eyes: Vector3;
  /** Puts his eyes on a point in the world from the next time he is shown, or straight ahead. */
  lookAt: (point: Vector3 | null) => void;
  /** What he smokes. */
  readonly smoked: Smoked;
  /** Stands him ready somewhere along the stage. */
  takePlace: (place: number, facing: Facing) => void;
  /** Shows him where his figure has been put in one jump, with nothing left of what came before. */
  settle: () => void;
  /** Shows him as his figure is now, `seconds` after he was last shown: his clothes, hair and face take that long to follow. */
  show: (seconds: number) => void;
  /** Says how far off he is looked at from, in metres: some of him is too fine to draw from far away. From there only this share of his `hairs` is drawn, or all that show, and his clothes can be `sparse`: a third of the triangles, for computers that are too slow for more. */
  seenFrom: (distance: number, hairs?: number, sparse?: boolean) => void;
  /** Puts him at an exact moment, for stills and frame-by-frame checks. */
  seek: (moment: Moment) => void;
  /** Gives back what he takes up on the graphics card. He can't be shown again. */
  dispose: () => void;
}

/** From further off than this, in metres, his finest detail is smaller than a pixel. */
const CLOSE = 2.4;

export async function createFighter<Parts>(renderer: WebGPURenderer, definition: FighterDefinition<Parts>): Promise<Fighter> {
  const [parts, likeness] = await Promise.all([loadParts<Parts>(definition.partsUrls), loadLikeness(definition.name)]);
  return assemble(renderer, definition, parts, likeness);
}

/** He is put together piece by piece, as others may be on screen meanwhile. */
async function assemble<Parts>(renderer: WebGPURenderer, definition: FighterDefinition<Parts>, parts: Parts, likeness: Likeness | null): Promise<Fighter> {
  const rig = definition.createRig(parts);
  const object = new Group();
  object.name = definition.name;
  const body = new Group().add(rig.root);
  object.add(body);
  object.updateMatrixWorld(true);
  const skeleton = new Skeleton(BONE_NAMES.map((name) => rig.bones[name]));
  // Only now, or his skin would be bound as big as he is and not grow with his clothes, his eyes and his hair.
  object.scale.setScalar(rig.stature);
  const details: Detail[] = [];
  const bind = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  };
  const wear = (part: SkinnedPart, material: Material) => {
    const mesh = bind(toSkinnedGeometry(part), material);
    if (part.coarseIndices) details.push(new Detail(mesh.geometry, part.coarseIndices));
    return mesh;
  };

  const [{ loose, followers: worn, sunglasses, smoked, showAt }, head] = await Promise.all([
    definition.dress(parts, { renderer, rig, wear }),
    likeness && createHead(likeness, definition.head, bind),
  ]);
  for (const each of loose) object.add(each);
  const contact = new ContactShadow(definition.body);
  object.add(contact.object);
  if (head) {
    rig.bones.head.add(definition.head.space.groupOn('head').add(head.fittings, sunglasses));
    details.push(head.detail);
  }
  const followers: readonly Follower[] = [new LeftOut(object, [body, ...loose]), contact, ...worn, ...(head?.followers ?? [])];

  const figure = new Figure(rig, definition.moves, definition.body);
  await figure.learnBlows(letPageDraw);
  const flesh = new Flesh(() => figure.rig, definition.flesh);
  const countenance = new Countenance(definition.head.atRest);
  const eyes = new Vector3();
  let gaze: Vector3 | null = null;
  const heldBy = (): Fist | null => {
    const fist = figure.heldBy;
    return fist && { ...fist, at: object.worldToLocal(fist.at) };
  };
  const stance = (): Stance => {
    const { pose } = figure;
    const forward = new Matrix4().makeTranslation(body.position);
    const matrices = figure.rig.skinMatrices().map((matrix) => matrix.premultiply(forward));
    eyes.copy(eyesOf(matrices[BONE_INDEX.head]!));
    return { pose, smoke: figure.smokes, expression: countenance.expression, matrices, gaze, heldBy: heldBy() };
  };
  const goWhereHeIs = () => {
    const { along, near, up, heading } = figure.ground;
    object.position.set(along, up, near);
    object.rotation.y = heading;
    body.position.z = figure.ahead;
  };
  /** Shows him where he has been put in one jump. */
  const settle = () => {
    countenance.settle(figure);
    goWhereHeIs();
    flesh.settle(figure.ahead);
    const now = stance();
    for (const follower of followers) follower.settle(now);
  };
  const takePlace = (place: number, facing: Facing) => {
    figure.takePlace(place, facing);
    settle();
  };
  await letPageDraw();
  takePlace(0, figure.facing);
  return {
    object,
    figure,
    headSpace: definition.head.space,
    takePlace,
    settle,
    smoked,
    hasHead: head !== null,
    get eyes() {
      return object.localToWorld(eyes.clone());
    },
    lookAt: (point) => {
      gaze = point && object.worldToLocal(point.clone());
    },
    get wearsSunglasses() {
      return sunglasses.visible;
    },
    set wearsSunglasses(worn) {
      sunglasses.visible = worn;
    },
    seenFrom: (distance, hairs = 1, sparse = false) => {
      const close = distance < CLOSE;
      showAt(close ? 'close' : sparse ? 'sparse' : 'afar');
      for (const detail of details) detail.show(close);
      head?.thinHair(close ? 1 : hairs);
    },
    show: (seconds) => {
      countenance.advance(seconds, figure);
      goWhereHeIs();
      flesh.advance(seconds, figure.ahead);
      const now = stance();
      for (const follower of followers) follower.advance(seconds, now);
    },
    seek: (moment) => {
      figure.seek(moment);
      settle();
    },
    dispose: () => {
      for (const follower of followers) follower.dispose?.();
      object.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        // Whatever else hangs on to memory there goes with these, once nothing refers to it any more.
        part.geometry.dispose();
        for (const material of [part.material].flat()) material.dispose();
      });
    },
  };
}
