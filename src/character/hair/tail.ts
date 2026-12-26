import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Node } from 'three/webgpu';
import { clamp, dot, floor, int, mix, smoothstep as eased, uniformArray, vec3, vec4 } from 'three/tsl';
import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import type { Follower, Stance } from '../following';
import { CENTIMETRE, type HeadSpace } from '../head/head-space';
import type { Carry } from '../materials/hair';
import { BIND_JOINTS, BONE_INDEX } from '../rig/skeleton';

/** Long hair tied together that hangs free from there. */
export interface TailShape {
  /** That of the head it hangs from. */
  space: HeadSpace;
  /** Its middle line at rest in head space, from where it is tied to its end, each point equally far along `AWAY` from the one before. */
  middle: readonly Vec3[];
  /** How far the body keeps the middle line off itself, in metres, at the tie and at the end. */
  thickness: readonly [number, number];
  /** What it rests on and never goes through, in the bind pose. */
  body: readonly BodyPart[];
}

/** Down and backwards, the way a ponytail leaves the head, in head space. How far along it a hair is says which points carry it. */
const AWAY: Vec3 = [0, -0.8, -0.6];
const away = (point: Vec3) => point[0] * AWAY[0] + point[1] * AWAY[1] + point[2] * AWAY[2];
/** The longest it goes without looking where it is pulled, in seconds. */
const LONGEST_STEP = 1 / 240;
/** The furthest his head goes in one of those steps, in metres. A blow throws it back a foot in one frame, and taken in a few leaps his neck would fold the hair in two. */
const FURTHEST_STEP = 0.02;
/** How often it swings a second when left alone, at the tie and at the end, and how soon it stops: at 1 it never swings past. */
const SWINGS = { tied: 7, free: 1.35, damping: 0.5 };
/** The share of his way over the ground that it goes along with instead of trailing after: a fighter's steps are far quicker than his hair was tied for. */
const GOES_ALONG = 0.82;
/** How much of it hangs straight down however he holds his head. The rest goes along with the head. */
const HANGS = 0.85;
/** How strongly its middle line keeps the curve it has at rest, from 0 to 1, so that it lies over his back instead of folding up. */
const STIFFNESS = 0.25;
/** So much hair never folds in two: how much nearer than along it two points either side of a bend are as it starts to spring open, and as it does so at once. */
const FOLDED = { from: 0.1, to: 0.3 };
/** The share of its speed along him that hair loses each step it lies on him. */
const RUBS = 0.06;

/** What has swung round to the front of his neck slips back over his shoulder this fast, in metres a second. */
const SLIPS_BACK = 0.8;

/** A ponytail: a chain that swings from the back of his head, and takes every hair in it along. */
export class Tail implements Follower {
  private readonly rest: Vector3[];
  private readonly points: Point[];
  private readonly lengths: number[];
  private readonly now: Matrix4[];
  private readonly before: Matrix4[];
  private readonly uniforms;
  private head = new Matrix4();
  private solids: Solid[] = [];

  constructor(private readonly shape: TailShape) {
    this.rest = shape.middle.map((point) => new Vector3(...shape.space.toCharacter(point)));
    this.points = this.rest.map((at) => ({ at: at.clone(), velocity: new Vector3() }));
    this.lengths = this.rest.slice(1).map((at, i) => at.distanceTo(this.rest[i]!));
    this.now = this.rest.map(() => new Matrix4());
    this.before = this.rest.map(() => new Matrix4());
    this.uniforms = { now: uniformArray<'mat4'>(this.now, 'mat4'), before: uniformArray<'mat4'>(this.before, 'mat4') };
  }

  /** Each point of a hair goes with the two points of the middle line it is between, easing from one to the other so that it never kinks. */
  readonly carry: Carry = (at, _along, frame) => {
    const { middle } = this.shape;
    const [tie, end] = [away(middle[0]!), away(middle.at(-1)!)];
    const place = clamp(dot(at, vec3(...AWAY)).sub(tie).div(end - tie).mul(middle.length - 1), 0, middle.length - 1.001).toVar();
    const above = int(floor(place)).toVar();
    const carriedBy = (point: Node<'int'>) => this.uniforms[frame].element(point).mul(vec4(at, 1)).xyz;
    return mix(carriedBy(above), carriedBy(above.add(1)), eased(0, 1, place.sub(floor(place))));
  };

  /** Its middle line where he is, from the tie to the end. */
  get middle(): Vector3[] {
    return this.points.map(({ at }) => at.clone());
  }

  settle(stance: Stance): void {
    this.head = headIn(stance).clone();
    const goals = this.goals(this.head);
    this.points.forEach(({ at, velocity }, i) => {
      at.copy(goals[i]!);
      velocity.set(0, 0, 0);
    });
    this.solids = this.solidsIn(stance);
    for (let i = 0; i < 40; i++) this.keepTogether(goals, this.solids);
    // Twice, so that the frame before this one also shows it here.
    this.show();
    this.show();
  }

  advance(seconds: number, stance: Stance): void {
    const [from, to] = [this.head, headIn(stance).clone()];
    const [bodyFrom, bodyTo] = [this.solids, this.solidsIn(stance)];
    [this.head, this.solids] = [to, bodyTo];
    if (seconds > 0) {
      const [start, end] = [this.goals(from), this.goals(to)];
      const steps = Math.ceil(Math.max(seconds / LONGEST_STEP, start[0]!.distanceTo(end[0]!) / FURTHEST_STEP) - 1e-6);
      const taken = end[0]!.clone().sub(start[0]!).setY(0).multiplyScalar(GOES_ALONG / steps);
      const front = frontOf(stance);
      for (let step = 1; step <= steps; step++) {
        for (const { at } of this.points) at.add(taken);
        const by = step / steps;
        // His body goes along step by step too: jumping ahead of the hair, it would fling it.
        this.step(seconds / steps, start.map((goal, i) => goal.clone().lerp(end[i]!, by)), bodyFrom.map((solid, i) => between(solid, bodyTo[i]!, by)), front);
      }
    }
    this.show();
  }

  /** Where it would hang if he kept still. */
  private goals(head: Matrix4): Vector3[] {
    const acrossHim = new Vector3(1, 0, 0).transformDirection(head);
    const upright = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-acrossHim.z, acrossHim.x));
    const tie = this.rest[0]!.clone().applyMatrix4(head);
    return this.laidOnFloor(this.rest.map((at, i) => {
      const hanging = at.clone().sub(this.rest[0]!).applyQuaternion(upright).add(tie);
      return at.clone().applyMatrix4(head).lerp(hanging, HANGS * smoothstep(0, 0.45, this.share(i)));
    }), new Vector3(0, 0, -1).applyQuaternion(upright));
  }

  /** Whatever would hang through the floor lies along it instead, away behind him. */
  private laidOnFloor(line: readonly Vector3[], behind: Vector3): Vector3[] {
    const laid = [line[0]!];
    line.slice(1).forEach((at, i) => {
      const [above, floor] = [laid[i]!, this.thickness(i + 1)];
      const hanging = at.clone().sub(line[i]!).add(above);
      if (hanging.y >= floor) return laid.push(hanging);
      const drop = Math.min(Math.max(above.y - floor, 0), this.lengths[i]!);
      return laid.push(above.clone().addScaledVector(behind, Math.sqrt(this.lengths[i]! ** 2 - drop ** 2)).setY(Math.max(above.y - drop, floor)));
    });
    return laid;
  }

  private step(seconds: number, goals: readonly Vector3[], solids: readonly Solid[], front: Front): void {
    const from = this.points.map(({ at }) => at.clone());
    this.points.forEach(({ at, velocity }, i) => {
      const pace = 2 * Math.PI * lerp(SWINGS.tied, SWINGS.free, smoothstep(0, 0.6, this.share(i)));
      const pull = goals[i]!.clone().sub(at).multiplyScalar(pace ** 2);
      velocity.addScaledVector(pull, seconds).multiplyScalar(Math.exp(-2 * SWINGS.damping * pace * seconds));
      at.addScaledVector(velocity, seconds);
      at.addScaledVector(front.way, -Math.min(Math.max(at.clone().sub(front.from).dot(front.way), 0), SLIPS_BACK * seconds));
    });
    this.points[0]!.at.copy(goals[0]!);
    const touching = this.keepTogether(goals, solids);
    this.points.forEach(({ at, velocity }, i) => {
      velocity.copy(at).sub(from[i]!).divideScalar(seconds);
      if (touching[i]) velocity.multiplyScalar(1 - RUBS);
    });
  }

  /** Keeps its length and its curve, and keeps it out of him. Says which points lie on him. */
  private keepTogether(goals: readonly Vector3[], solids: readonly Solid[]): boolean[] {
    const touching = this.points.map(() => false);
    for (let round = 0; round < 4; round++) {
      this.lengths.forEach((length, i) => {
        const [above, below] = [this.points[i]!.at, this.points[i + 1]!.at];
        const apart = below.clone().sub(above);
        apart.multiplyScalar(1 - length / apart.length());
        above.addScaledVector(apart, i === 0 ? 0 : 0.5);
        below.addScaledVector(apart, i === 0 ? -1 : -0.5);
      });
      this.keepCurve(goals);
      this.points.forEach(({ at }, i) => {
        if (i > 1 && this.keepOut(at, i, solids)) touching[i] = true;
      });
    }
    this.takeUpStretch(solids);
    return touching;
  }

  /** Draws each point between two others to where it belongs from the middle of them, and straightens what is about to fold. */
  private keepCurve(goals: readonly Vector3[]): void {
    const middleOf = (a: Vector3, b: Vector3) => a.clone().add(b).multiplyScalar(0.5);
    for (let i = 1; i < this.points.length - 1; i++) {
      const bulge = goals[i]!.clone().sub(middleOf(goals[i - 1]!, goals[i + 1]!));
      const [above, { at }, below] = [this.points[i - 1]!.at, this.points[i]!, this.points[i + 1]!.at];
      at.lerp(middleOf(above, below).add(bulge), STIFFNESS);
      const folded = 1 - above.distanceTo(below) / (this.lengths[i - 1]! + this.lengths[i]!);
      at.lerp(middleOf(above, below), smoothstep(FOLDED.from, FOLDED.to, folded));
    }
  }

  /** From the tie down, draws each point back to its length from the one above, sliding it over him where it lies on him. */
  private takeUpStretch(solids: readonly Solid[]): void {
    this.lengths.forEach((length, i) => {
      const [above, below] = [this.points[i]!.at, this.points[i + 1]!.at];
      for (let slide = 0; slide < 3; slide++) {
        below.sub(above).setLength(length).add(above);
        if (i === 0 || !this.keepOut(below, i + 1, solids)) return;
      }
    });
  }

  private keepOut(at: Vector3, i: number, solids: readonly Solid[]): boolean {
    const off = this.thickness(i);
    const pushed = pushOut(at, solids, off);
    if (at.y >= off) return pushed;
    at.y = off;
    return true;
  }

  private thickness(i: number): number {
    return lerp(...this.shape.thickness, this.share(i));
  }

  private solidsIn({ matrices }: Stance): Solid[] {
    return this.shape.body.map(({ bone, from, to, fromRadius, toRadius }) => {
      const matrix = matrices[BONE_INDEX[bone]]!;
      return { from: new Vector3(...from).applyMatrix4(matrix), to: new Vector3(...to).applyMatrix4(matrix), fromRadius, toRadius };
    });
  }

  /** Hands the graphics card how each point of the middle line has moved and turned, in head space. */
  private show(): void {
    this.now.forEach((matrix, i) => this.before[i]!.copy(matrix));
    const inverse = this.head.clone().invert();
    const placed = this.points.map(({ at }) => at.clone().applyMatrix4(inverse));
    const origin = new Vector3(...this.shape.space.origin);
    placed.forEach((at, i) => {
      const turned = new Quaternion().setFromUnitVectors(directionAt(this.rest, i), directionAt(placed, i));
      const [restInHead, atInHead] = [new Vector3(...this.shape.middle[i]!), at.clone().sub(origin).divideScalar(CENTIMETRE)];
      this.now[i]!.makeRotationFromQuaternion(turned).setPosition(atInHead.sub(restInHead.applyQuaternion(turned)));
    });
  }

  private share(i: number): number {
    return i / (this.rest.length - 1);
  }
}

interface Point {
  at: Vector3;
  velocity: Vector3;
}

/** A round-ended piece of his body where it is right now. */
interface Solid {
  from: Vector3;
  to: Vector3;
  fromRadius: number;
  toRadius: number;
}

const between = (a: Solid, b: Solid, by: number): Solid => ({ ...b, from: a.from.clone().lerp(b.from, by), to: a.to.clone().lerp(b.to, by) });

/** Where the front of him starts: at the middle of his neck, and which way it is from there. */
interface Front {
  from: Vector3;
  way: Vector3;
}

function frontOf({ matrices }: Stance): Front {
  const chest = matrices[BONE_INDEX.chest]!;
  return { from: new Vector3(...BIND_JOINTS.neck).applyMatrix4(chest), way: new Vector3(0, 0, 1).transformDirection(chest) };
}

const headIn = ({ matrices }: Stance): Matrix4 => matrices[BONE_INDEX.head]!;

function directionAt(line: readonly Vector3[], i: number): Vector3 {
  return line[Math.min(i + 1, line.length - 1)]!.clone().sub(line[Math.max(i - 1, 0)]!).normalize();
}

/** Moves a point to `thickness` off anything it is closer to, and says whether it was. */
function pushOut(at: Vector3, solids: readonly Solid[], thickness: number): boolean {
  let pushed = false;
  for (const { from, to, fromRadius, toRadius } of solids) {
    const axis = to.clone().sub(from);
    const along = Math.min(Math.max(at.clone().sub(from).dot(axis) / axis.lengthSq(), 0), 1);
    const out = at.clone().sub(from.clone().addScaledVector(axis, along));
    const [distance, wanted] = [out.length(), lerp(fromRadius, toRadius, along) + thickness];
    if (distance >= wanted) continue;
    at.addScaledVector(out, (wanted - distance) / distance);
    pushed = true;
  }
  return pushed;
}
