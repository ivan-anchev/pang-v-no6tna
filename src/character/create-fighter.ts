import { Group, Matrix4, Object3D, Skeleton, SkinnedMesh, type BufferGeometry, type Material } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { Flesh } from './body/flesh';
import { loadParts } from './build/load-parts';
import type { FighterDefinition } from './definition';
import { Detail } from './detail';
import { disposeOf } from './dispose-of';
import { LEADING_FOOT, TOWARDS, postureFacing, type Facing } from './facing';
import type { Stance } from './following';
import { Blinking } from './head/blinking';
import { Smiling } from './head/smiling';
import { createHead } from './head/create-head';
import { loadLikeness, type Likeness } from './head/load-likeness';
import { AT_REST, Animator, type Doing, type Moment, type Press } from './motion/animator';
import type { Pose } from './rig/pose';
import { BONE_NAMES } from './rig/skeleton';
import type { Shape } from './shape';
import type { SkinnedPart } from './skinned-part';
import { letPageDraw } from './let-page-draw';
import { guardReach } from './standing-apart';
import { toSkinnedGeometry } from './to-buffer-geometry';

/** A character the stage can place, light and drive without knowing how he is made. */
export interface Fighter {
  /** Stands on y = 0. */
  readonly object: Object3D;
  /** What his legs and his upper body are up to. */
  readonly doing: Doing;
  readonly facing: Facing;
  /** Where along the stage he is, in metres. */
  readonly place: number;
  /** How far he is above where he stands in his guard, in metres; negative when he is down. */
  readonly rise: number;
  /** How far in front of him his hands and what they hold come while he keeps his guard, on his feet or down, in metres. */
  readonly guardReach: number;
  /** False when this copy of the project lacks the private files his head is made from; he then has no head. */
  readonly hasHead: boolean;
  wearsSunglasses: boolean;
  /** Starts a move that plays once, or remembers it for a moment when it comes a little too early. */
  press: (press: Press) => void;
  /** Says what is held: he walks or stays down for as long as it is. */
  steer: (held: Steering) => void;
  /** Stands him ready somewhere along the stage. */
  takePlace: (place: number, facing: Facing) => void;
  /** Says between which two places along the stage he has to stay. */
  keepWithin: (least: number, most: number) => void;
  update: (deltaSeconds: number) => void;
  /** Says how far off he is looked at from, in metres: some of him is too fine to draw from far away. */
  seenFrom: (distance: number) => void;
  /** Puts him at an exact moment, for stills and frame-by-frame checks. */
  seek: (moment: Moment) => void;
  /** Gives him his proportions, his head and the way his clothes lie. He has no head before that. It shows from the next `update` or `seek`. */
  takeShape: (shape: Shape) => void;
  /** Gives back what he takes up on the graphics card. He can't be shown again. */
  dispose: () => void;
}

/** What is being held down right now, as the side camera sees it. */
export interface Steering {
  walk: Facing | null;
  crouch: boolean;
}

/** From further off than this, in metres, his finest detail is smaller than a pixel. */
const CLOSE = 2.4;

export async function createFighter<Parts>(renderer: WebGPURenderer, definition: FighterDefinition<Parts>): Promise<Fighter> {
  const [parts, likeness] = await Promise.all([loadParts<Parts>(definition.partsUrl), loadLikeness(definition.name)]);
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
  const details: Detail[] = [];
  const bind = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material);
    // Whatever pose he is in by now, it was made for the one his bones were made in.
    mesh.bind(skeleton, new Matrix4());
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

  const { loose, followers: worn, sunglasses, seenClose, calmFolds } = definition.dress(parts, { renderer, rig, wear });
  for (const each of loose) object.add(each);
  await letPageDraw();
  const head = likeness && createHead(likeness, definition.head, bind);
  if (head) {
    rig.bones.head.add(head.object);
    head.object.add(sunglasses);
  }
  const followers = [...worn, ...(head?.followers ?? [])];

  const flesh = new Flesh(rig, definition.flesh);
  const animator = new Animator(definition.moves);
  const blinking = new Blinking();
  const smiling = new Smiling();
  let facing: Facing = LEADING_FOOT.right === rig.guards ? 'right' : 'left';
  let stood = 0;
  /** Along the stage, for so many metres ahead of where he was put. */
  const alongStage = (ahead: number) => stood + TOWARDS[facing] * ahead;
  const ahead = (place: number) => (place - stood) * TOWARDS[facing];
  const show = (): Pose => {
    const pose = animator.pose();
    rig.apply(postureFacing(facing, rig.guards, pose, definition.moves.guard));
    body.position.z = animator.place;
    return pose;
  };
  const stance = (pose: Pose): Stance => {
    const forward = new Matrix4().makeTranslation(body.position);
    const { mouth: [aroundStick, pursed], face: [strain, lids] } = pose;
    const grin = smiling.shown * (1 - Math.max(aroundStick, pursed));
    const expression = { aroundStick, pursed, blink: lids + (1 - lids) * blinking.closed, strain, grin };
    return { pose, expression, matrices: rig.skinMatrices().map((matrix) => matrix.premultiply(forward)) };
  };
  const seek = (moment: Moment) => {
    animator.seek(moment);
    blinking.settle();
    const pose = show();
    smiling.settle(pose.face[2]);
    flesh.settle(animator.place);
    const now = stance(pose);
    for (const follower of followers) follower.settle(now);
  };
  const takePlace = (place: number, now: Facing) => {
    [stood, facing] = [place, now];
    object.position.x = place;
    object.rotation.y = (TOWARDS[facing] * Math.PI) / 2;
    seek(AT_REST);
  };
  const reach = guardReach(rig, definition.moves);
  await letPageDraw();
  takePlace(stood, facing);
  return {
    object,
    takePlace,
    guardReach: reach,
    hasHead: head !== null,
    get wearsSunglasses() {
      return sunglasses.visible;
    },
    set wearsSunglasses(worn) {
      sunglasses.visible = worn;
    },
    get doing() {
      return animator.doing;
    },
    get facing() {
      return facing;
    },
    get place() {
      return alongStage(animator.whereabouts);
    },
    get rise() {
      return animator.rise;
    },
    press: (press) => animator.press(press),
    steer: ({ walk, crouch }) => animator.steer({ walk: walk && (walk === facing ? 'forward' : 'back'), crouch }),
    keepWithin: (least, most) => {
      const [a, b] = [ahead(least), ahead(most)];
      animator.keepWithin([Math.min(a, b), Math.max(a, b)]);
    },
    seenFrom: (distance) => {
      const close = distance < CLOSE;
      seenClose(close);
      head?.seenClose(close);
      for (const detail of details) detail.show(close);
    },
    update: (deltaSeconds) => {
      animator.advance(deltaSeconds);
      blinking.advance(deltaSeconds);
      const pose = show();
      smiling.advance(deltaSeconds, pose.face[2]);
      flesh.advance(deltaSeconds, animator.place);
      const now = stance(pose);
      for (const follower of followers) follower.advance(deltaSeconds, now);
    },
    seek,
    takeShape: (shape) => {
      object.scale.y = shape.tall;
      rig.resize(shape);
      head?.model(shape.remodel ?? null);
      calmFolds(shape.calmFolds);
    },
    dispose: () => {
      for (const follower of followers) follower.dispose?.();
      head?.dispose();
      disposeOf(object);
    },
  };
}
