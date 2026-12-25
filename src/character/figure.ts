import { Matrix4, Vector3 } from 'three';
import type { Combatant } from '../fight/exchange';
import type { Force, Presence, Strike } from '../fight/presence';
import type { Hit } from '../fight/referee';
import type { Capsule } from '../geometry/capsule';
import type { Vec3 } from '../geometry/sdf';
import type { BodyPart } from './body/body-part';
import { targetsOn, type TargetPart } from './body/targets';
import { LEADING_FOOT, TOWARDS, postureFacing, type Facing } from './facing';
import { AT_REST, Animator, type Doing, type Moment, type Press } from './motion/animator';
import type { MoveSet } from './motion/move-set';
import type { Pose } from './rig/pose';
import type { Rig } from './rig/rig';
import type { BoneName } from './rig/skeleton';
import { blowsFacing, type Blows } from './striking';

/** What is being held down right now, as the side camera sees it. */
export interface Steering {
  walk: Facing | null;
  crouch: boolean;
}

/** A man as he moves about the stage, without anything there is to see of him: his skeleton, what it does, and what can hit and be hit. */
export class Figure implements Combatant {
  private readonly animator: Animator;
  private readonly targets: readonly TargetPart[];
  private readonly blows = new Map<Facing, Record<Force, Blows>>();
  private faces: Facing;
  /** Where along the stage he was put, in metres. */
  private stood = 0;

  constructor(readonly rig: Rig, private readonly moves: MoveSet, private readonly body: readonly BodyPart[]) {
    this.animator = new Animator(moves);
    this.targets = targetsOn(body);
    this.faces = LEADING_FOOT.right === rig.guards ? 'right' : 'left';
    this.takePlace(0, this.faces);
  }

  get doing(): Doing {
    return this.animator.doing;
  }

  get facing(): Facing {
    return this.faces;
  }

  /** Where along the stage he is, in metres. */
  get place(): number {
    return this.stood + TOWARDS[this.faces] * this.animator.whereabouts * this.rig.stature;
  }

  /** Where along the stage the end of him is that is furthest from the other man, in metres: his feet's place, or his head's once he is taken off them. */
  get farEnd(): number {
    if (!this.animator.isDown) return this.place;
    const { z } = new Vector3().setFromMatrixPosition(this.rig.placement('head'));
    return this.stood + TOWARDS[this.faces] * (this.ahead + z) * this.rig.stature;
  }

  /** How far he is above where he stands in his guard, in metres; negative when he is down. */
  get rise(): number {
    return this.animator.rise * this.rig.stature;
  }

  /** How far forward his rig has to be put from where he was, before he is scaled to his stature, in metres. */
  get ahead(): number {
    return this.animator.place;
  }

  get pose(): Pose {
    return this.animator.pose();
  }

  /** Where he can be hit and what he strikes with, as he is posed. */
  get presence(): Presence {
    const placed = this.placing();
    return { targets: this.targets.map(({ zone, part }) => ({ zone, shape: placed(part) })), canBeHit: !this.animator.isDown, strike: this.strikeAs(placed) };
  }

  /** Where he can be hit as he stands ready in the middle of the stage, and as he crouches there. He is left like that. */
  outlines(facing: Facing): readonly (readonly Capsule[])[] {
    this.takePlace(0, facing);
    return (['stand', 'crouch'] as const).map((legs) => {
      this.seek({ ...AT_REST, legs });
      return this.presence.targets.map(({ shape }) => shape);
    });
  }

  /** Stands him ready somewhere along the stage. */
  takePlace(place: number, facing: Facing): void {
    [this.stood, this.faces] = [place, facing];
    if (!this.blows.has(facing)) this.blows.set(facing, blowsFacing(facing, this.rig, this.moves, this.body));
    this.seek(AT_REST);
  }

  /** Starts a move that plays once, or remembers it for a moment when it comes a little too early. */
  press(press: Press): void {
    this.animator.press(press);
  }

  /** Says what is held: he walks or stays down for as long as it is. */
  steer({ walk, crouch }: Steering): void {
    this.animator.steer({ walk: walk && (walk === this.faces ? 'forward' : 'back'), crouch });
  }

  /** Says between which two places along the stage he has to stay, and where the other man is, if he has one in front of him. */
  keepWithin(least: number, most: number, other?: number): void {
    const forward = (place: number) => ((place - this.stood) * TOWARDS[this.faces]) / this.rig.stature;
    const [a, b] = [forward(least), forward(most)];
    this.animator.keepWithin([Math.min(a, b), Math.max(a, b)], other === undefined ? Infinity : forward(other));
  }

  /** Puts him at an exact moment, where he was put. */
  seek(moment: Moment): void {
    this.animator.seek(moment);
    this.applyPose();
  }

  advance(seconds: number): void {
    this.animator.advance(seconds);
    this.applyPose();
  }

  takeBack(seconds: number): void {
    this.animator.takeBack(seconds);
    this.applyPose();
  }

  land(): void {
    const { hands, stance, time } = this.animator.underway;
    if (hands !== 'light' && hands !== 'heavy') return;
    this.animator.pullBack(this.blows.get(this.faces)![hands].when[stance].backFrom(time));
    this.applyPose();
  }

  take({ zone, force, way }: Hit): void {
    this.animator.take({ zone, force, way: this.asHisPosesSee(way) });
    this.applyPose();
  }

  private applyPose(): void {
    this.rig.apply(postureFacing(this.faces, this.rig.guards, this.pose, this.moves.guard));
  }

  private strikeAs(placed: (part: BodyPart) => Capsule): Strike | null {
    const { hands, stance, time, id } = this.animator.underway;
    if (hands !== 'light' && hands !== 'heavy') return null;
    const { parts, when } = this.blows.get(this.faces)![hands];
    const { from, until } = when[stance];
    return { id, force: hands, live: time >= from && time <= until, shapes: parts.map(placed) };
  }

  /** Takes parts of him from the bind pose to where they are on the stage. */
  private placing(): (part: BodyPart) => Capsule {
    const towards = TOWARDS[this.faces];
    const onStage = new Matrix4().makeBasis(new Vector3(0, 0, -towards), new Vector3(0, 1, 0), new Vector3(towards, 0, 0))
      .scale(new Vector3().setScalar(this.rig.stature)).multiply(new Matrix4().makeTranslation(0, 0, this.ahead)).premultiply(new Matrix4().makeTranslation(this.stood, 0, 0));
    const carried = new Map<BoneName, Matrix4>();
    const carriedBy = (bone: BoneName): Matrix4 => {
      const matrix = carried.get(bone) ?? this.rig.carriedBy(bone).premultiply(onStage);
      carried.set(bone, matrix);
      return matrix;
    };
    return ({ bone, from, to, fromRadius, toRadius }) => {
      const matrix = carriedBy(bone);
      const at = (point: Vec3): Vec3 => new Vector3(...point).applyMatrix4(matrix).toArray();
      const scale = matrix.getMaxScaleOnAxis();
      return { from: at(from), to: at(to), fromRadius: fromRadius * scale, toRadius: toRadius * scale };
    };
  }

  /** Turns a way on the stage into one his poses are written in: the rig mirrors them for a man who guards with his right, and again when his feet are switched. */
  private asHisPosesSee([along, up, near]: Vec3): Vec3 {
    const mirrored = this.rig.guards === 'R' ? -1 : 1;
    const switched = LEADING_FOOT[this.faces] === this.rig.guards ? 1 : -1;
    const towards = TOWARDS[this.faces];
    return [-towards * near * mirrored * switched, up, towards * along];
  }
}
