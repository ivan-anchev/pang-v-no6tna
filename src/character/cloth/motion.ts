import { Matrix4, Vector2, Vector4 } from 'three';
import type { ComputeNode, Node, UniformArrayNode } from 'three/webgpu';
import {
  Fn, If, Loop, abs, clamp, dot, exp, float, instanceIndex, length, log, max, min, mix, select, smoothstep, tanh, uint, uniform, uniformArray, vec3, vec4,
} from 'three/tsl';
import type { FleshPart } from '../body/body-part';
import type { Fist } from '../holdable';
import { OFF_THE_FLOOR } from '../outfit/contact';
import { BONE_NAMES } from '../rig/skeleton';
import { BodyShapes, PER_PART } from './body-shapes';
import type { ClothMemory, Fours, Vectors, WholeFours } from './buffers';
import type { ClothLayout, HangingLayout } from './layout';

/** Even, because each pass writes where the next one reads. */
const PULLS = 6;
/** How far past the average of what its links want a vertex goes, which gets there in fewer passes. */
const EAGERNESS = 1.1;
/**
 * Cloth that was draped squeezed to this share of its length, in the bend of an elbow say, lies in folds too fine for this
 * mesh. It no longer pushes back there, or it would push through itself.
 */
const CRUSHED = { wholly: 0.75, notAtAll: 0.97 };
/** How much still air slows the cloth, per second. */
const AIR = 1.1;
/** Cloth that moves slower than this against him rubs itself to a stop, so that its folds don't quiver as he breathes, in metres a second. */
const STICKS_BELOW = 0.08;
/** Thickness of the cloth against his own limb, and against another, which wears a sleeve or a leg of its own, in metres. */
const CLEARANCE = { own: 0.005, other: 0.014 };
/**
 * Cloth squeezed between his arm and his side hangs closer to both than it would like to, and settled for that when it was
 * draped. It is let that close again here, up to this many metres, or the two would push it to and fro.
 */
const SQUEEZED = 0.035;
/**
 * His trunk is a stack of round shapes with valleys in between. Cloth is kept off them as if they were filled in, over about
 * this many metres, or a jacket he throws himself into would show every one of them.
 */
const VALLEYS = 0.02;
/** Furthest a vertex is moved out of his body at once: one that is deep inside is eased out, not thrown. */
const EASED_OUT = 0.02;
/** A fist gathers the cloth round it from this far, in metres, and what is right under it so much of the way, from 0 to 1. More would crease it where the hand doesn't hide it. */
const GATHERS = { from: 0.08, share: 0.7 };
/** Nothing he wears moves faster than this, in metres a second. */
const FASTEST = 30;

/** Where his body is, for the cloth to follow. */
export interface Wearer {
  /** From the bind pose to where each bone is now, in the space the clothes are drawn in. */
  matrices: readonly Matrix4[];
  /** For each garment, how close he is to each of the poses it was draped in: shares of 1. */
  closeness: readonly (readonly number[])[];
  /** The other man's hand on them, in the same space, if it is there. */
  heldBy: Fist | null;
}

/** The drapes a garment is blended from now: the first `count` of `each`, as which of them it is and its share. */
interface Blend {
  each: Vector2[];
  count: ReturnType<typeof uniform<'uint', number>>;
}

/** The part of a frame one step covers, from 0 to 1. */
interface Step {
  from: ReturnType<typeof share>;
  to: ReturnType<typeof share>;
  passes: ComputeNode[];
}

const share = () => uniform(0);

/** Moves the coarse cloth. Every pass runs once for each of its vertices. */
export class ClothMotion {
  /** Where each vertex is, and 1 where it is free to move or 0 where it is sewn on. */
  readonly at: Vectors;
  readonly spans: WholeFours;
  readonly links: Fours;

  private readonly spare: Vectors;
  private readonly started: Vectors;
  private readonly velocity: Vectors;
  /** Where each vertex would hang if he stood still, now and at the start of the frame. */
  private readonly hanging: Vectors;
  private readonly hungBefore: Vectors;
  private readonly traits: Fours;

  private readonly matrices = BONE_NAMES.map(() => new Matrix4());
  private readonly bones = uniformArray<'mat4'>(this.matrices, 'mat4');
  private readonly body: BodyShapes;
  private readonly bodyNow: UniformArrayNode<'vec4'>;
  private readonly bodyBefore: UniformArrayNode<'vec4'>;
  /** One for each garment. */
  private readonly blends: Blend[];
  /** Where the other man's fist is, and how far it has closed. */
  private readonly fist = uniform(new Vector4());
  private readonly frame = uniform(1 / 60);
  private readonly follow: ComputeNode[];
  private readonly drop: ComputeNode;
  private readonly steps: Step[] = [];

  constructor(hanging: readonly HangingLayout[], private readonly cloth: ClothLayout, wearerBody: readonly FleshPart[], memory: ClothMemory) {
    const { count } = cloth;
    this.body = new BodyShapes(wearerBody);
    [this.bodyNow, this.bodyBefore] = [uniformArray<'vec4'>(this.body.now, 'vec4'), uniformArray<'vec4'>(this.body.before, 'vec4')];
    [this.at, this.spare, this.started, this.velocity] = [memory.vectors(count), memory.vectors(count), memory.vectors(count), memory.vectors(count)];
    [this.hanging, this.hungBefore] = [memory.vectors(count), memory.vectors(count)];
    [this.traits, this.links, this.spans] = [memory.fours(cloth.traits), memory.fours(cloth.links), memory.wholeFours(cloth.spans)];
    this.blends = hanging.map(({ drapes }) => ({ each: Array.from({ length: drapes }, () => new Vector2()), count: uniform(0, 'uint') }));
    this.follow = hanging.map((garment, g) => this.followBody(garment, g, memory));
    this.drop = this.dropInPlace();
  }

  /** The passes that move the cloth on by `seconds`, in `count` steps. Run them before asking again. */
  advance(wearer: Wearer, seconds: number, count: number): ComputeNode[] {
    this.lookAt(wearer);
    return [...this.follow, ...this.goOn(seconds, count)];
  }

  /** The passes that hang the cloth still on him where he is now, however he got there. */
  hangStill(wearer: Wearer): ComputeNode[] {
    this.lookAt(wearer);
    this.body.settle();
    return [...this.follow, this.drop];
  }

  /** The passes that move the cloth on by `seconds`, in `count` steps. */
  goOn(seconds: number, count: number): ComputeNode[] {
    while (this.steps.length < count) this.steps.push(this.createStep());
    this.frame.value = seconds;
    return this.steps.slice(0, count).flatMap((step, i) => {
      step.from.value = i / count;
      step.to.value = (i + 1) / count;
      return step.passes;
    });
  }

  /** Every pass that up to `count` steps at once take, to have them made ready. Until he is settled, what they do to the cloth means nothing. */
  everyPass(count: number): ComputeNode[] {
    return [...this.follow, this.drop, ...this.goOn(1, count)];
  }

  private lookAt({ matrices, closeness, heldBy }: Wearer): void {
    matrices.forEach((matrix, i) => this.matrices[i]!.copy(matrix));
    closeness.forEach((shares, g) => {
      const { each, count } = this.blends[g]!;
      count.value = 0;
      shares.forEach((value, drape) => {
        if (value > 0) each[count.value++]!.set(drape, value);
      });
    });
    if (heldBy) this.fist.value.set(...heldBy.at.toArray(), heldBy.share);
    else this.fist.value.w = 0;
    this.body.follow(matrices);
  }

  private createStep(): Step {
    const [from, to] = [share(), share()];
    const pulls = Array.from({ length: PULLS / 2 }, () => [this.pullTogether(this.at, this.spare), this.pullTogether(this.spare, this.at)]);
    return { from, to, passes: [this.swing(from, to), ...pulls.flat(), this.keepOffBody(from, to)] };
  }

  /** Where a garment would hang if he had always stood like this: its drapes blended by how close he is to each pose, carried by his bones, and gathered by the hand that has hold of it. */
  private followBody({ count, places, bones: carriers, shares }: HangingLayout, g: number, memory: ClothMemory): ComputeNode {
    const [drapeAt, weightOf, boneOf] = [memory.fours(places), memory.fours(shares), memory.wholeFours(carriers)];
    const blend = this.blends[g]!;
    const drapes = uniformArray<'vec2'>(blend.each, 'vec2');
    return Fn(() => {
      const inBind = vec3(0).toVar();
      Loop({ start: uint(0), end: blend.count, type: 'uint' }, ({ i }) => {
        const drape = drapes.element(i).toVar();
        inBind.addAssign(drapeAt.element(uint(drape.x).mul(uint(count)).add(instanceIndex)).xyz.mul(drape.y));
      });
      const [bones, weights] = [boneOf.element(instanceIndex), weightOf.element(instanceIndex)];
      const carriedBy = (bone: Node<'uint'>, weight: Node<'float'>) => this.bones.element(bone).mul(vec4(inBind, 1)).xyz.mul(weight);
      const placed = carriedBy(bones.x, weights.x).add(carriedBy(bones.y, weights.y)).add(carriedBy(bones.z, weights.z)).add(carriedBy(bones.w, weights.w)).toVar();
      const slot = instanceIndex.add(uint(this.cloth.starts[g]!));
      this.hungBefore.element(slot).assign(this.hanging.element(slot));
      this.hanging.element(slot).assign(vec4(placed.add(this.gathered(placed, this.traits.element(slot).w)), 1));
    })().compute(count);
  }

  /** How far the other man's fist draws cloth on `limb` out of its place. Only what covers his trunk: a sleeve that comes near is not in that hand. */
  private gathered(place: Node<'vec3'>, limb: Node<'float'>): Node<'vec3'> {
    const toFist = this.fist.xyz.sub(place);
    const under = smoothstep(0, GATHERS.from, length(toFist)).oneMinus();
    return toFist.mul(select(limb.lessThan(0.5), under.mul(this.fist.w).mul(GATHERS.share), 0));
  }

  /** Puts the cloth where it hangs, at rest. */
  private dropInPlace(): ComputeNode {
    return Fn(() => {
      const hangs = this.hanging.element(instanceIndex).xyz;
      const free = this.traits.element(instanceIndex).z.greaterThan(1e-4).select(float(1), float(0));
      this.hungBefore.element(instanceIndex).assign(vec4(hangs, 1));
      this.at.element(instanceIndex).assign(vec4(hangs, free));
      this.velocity.element(instanceIndex).assign(vec4(0));
    })().compute(this.cloth.count);
  }

  /** Lets each vertex go on the way it was going, drawn towards where it hangs. */
  private swing(from: Node<'float'>, to: Node<'float'>): ComputeNode {
    return Fn(() => {
      const seconds = this.frame.mul(to.sub(from)).toVar();
      const here = this.at.element(instanceIndex).toVar();
      const [before, now] = [this.hungBefore.element(instanceIndex).xyz, this.hanging.element(instanceIndex).xyz];
      const carried = now.sub(before).div(this.frame).toVar();
      const { x: pull, y: drag } = this.traits.element(instanceIndex);
      const drift = this.velocity.element(instanceIndex).xyz.sub(carried).toVar();
      drift.mulAssign(smoothstep(0, STICKS_BELOW, length(drift)));
      const short = mix(before, now, to).sub(here.xyz.add(carried.mul(seconds)));
      // Solved for the end of the step, so that no spring is ever too stiff for it.
      const swung = drift.add(short.mul(pull).mul(seconds)).div(seconds.mul(drag).add(seconds.mul(seconds).mul(pull)).add(1));
      const next = carried.add(swung).sub(carried.add(drift).mul(seconds.mul(AIR)));
      this.started.element(instanceIndex).assign(here);
      this.at.element(instanceIndex).assign(vec4(here.xyz.add(next.mul(seconds)), here.w));
    })().compute(this.cloth.count);
  }

  /** Moves each vertex towards where all its links would have it, reading from one buffer and writing to the other. */
  private pullTogether(source: Vectors, result: Vectors): ComputeNode {
    return Fn(() => {
      const here = source.element(instanceIndex).toVar();
      const hangs = this.hanging.element(instanceIndex).xyz.toVar();
      const span = this.spans.element(instanceIndex);
      const [wanted, strength] = [vec3(0).toVar(), float(0).toVar()];
      Loop({ start: span.x, end: span.z, type: 'uint' }, ({ i }) => {
        const link = this.links.element(i).toVar();
        const there = source.element(uint(link.x)).toVar();
        const across = there.xyz.sub(here.xyz).toVar();
        const apart = max(length(across), 1e-6).toVar();
        const hangsApart = length(this.hanging.element(uint(link.x)).xyz.sub(hangs)).toVar();
        // Drawn back to the lengths it was cut to instead, it would ripple wherever it was draped smoother than that.
        const excess = apart.sub(hangsApart).toVar();
        const roomToPush = smoothstep(CRUSHED.wholly, CRUSHED.notAtAll, hangsApart.div(link.y));
        const stiffness = select(excess.greaterThan(0), link.z, link.w.mul(roomToPush)).toVar();
        // Whatever is sewn on stays put, so its neighbour goes the whole way.
        const portion = float(1).div(there.w.add(1));
        wanted.addAssign(across.mul(excess.div(apart).mul(stiffness).mul(portion)));
        strength.addAssign(stiffness);
      });
      const moved = here.xyz.add(wanted.mul(here.w).mul(EAGERNESS).div(max(strength, 1)));
      result.element(instanceIndex).assign(vec4(moved, here.w));
    })().compute(this.cloth.count);
  }

  /** One round shape of his body at a moment of the frame, for cloth on `limb` with `underneath` tenths of a millimetre of clothes below it. */
  private shapeAt(i: Node<'uint'>, moment: Node<'float'>, underneath: Node<'uint'>, limb: Node<'float'>) {
    const slot = i.mul(PER_PART).toVar();
    const endAt = (offset: number) => mix(this.bodyBefore.element(slot.add(offset)), this.bodyNow.element(slot.add(offset)), moment).toVar();
    const [start, end] = [endAt(0), endAt(1)];
    const { x: partLimb, y: underTrousers, z: sparesLegs, w: toLimb } = this.bodyNow.element(slot.add(2));
    const axis = end.xyz.sub(start.xyz).toVar();
    const own = min(abs(partLimb.sub(limb)), abs(toLimb.sub(limb))).lessThan(0.5);
    const clearance = select(own, float(CLEARANCE.own), float(CLEARANCE.other)).add(underTrousers.mul(float(underneath)).mul(1e-4));
    const from = (point: Node<'vec3'>): Contact => {
      const along = clamp(dot(point.sub(start.xyz), axis).div(dot(axis, axis)), 0, 1).toVar();
      const out = point.sub(start.xyz.add(axis.mul(along))).toVar();
      const distance = max(length(out), 1e-5).toVar();
      return { way: out.div(distance), inside: mix(start.w, end.w, along).add(clearance).sub(distance) };
    };
    return { from, minded: sparesLegs.lessThan(0.5).or(limb.lessThan(2.5)) };
  }

  /** Keeps each vertex within its garment's give, outside his body and off the floor, and notes how fast it got there. */
  private keepOffBody(from: Node<'float'>, to: Node<'float'>): ComputeNode {
    return Fn(() => {
      const here = this.at.element(instanceIndex).toVar();
      const { z: give, w: limb } = this.traits.element(instanceIndex);
      const hangs = mix(this.hungBefore.element(instanceIndex).xyz, this.hanging.element(instanceIndex).xyz, to).toVar();
      const place = hangs.add(withinGive(here.xyz.sub(hangs).toVar(), give)).toVar();
      If(here.w.greaterThan(0.5), () => {
        const shapeAt = (i: Node<'uint'>) => this.shapeAt(i, to, this.spans.element(instanceIndex).w, limb);
        const pushOut = ({ way, inside }: Contact, hangsInside: () => Node<'float'>) => {
          If(inside.greaterThan(0), () => {
            const squeezed = clamp(hangsInside(), 0, SQUEEZED);
            place.addAssign(way.mul(clamp(inside.sub(squeezed), 0, EASED_OUT)));
          });
        };
        const trunkFrom = (point: Node<'vec3'>) => filledIn((each) => Loop(this.body.trunk, ({ i }) => {
          const { from: outFrom, minded } = shapeAt(uint(i));
          each(outFrom(point), minded);
        }));
        pushOut(trunkFrom(place), () => trunkFrom(hangs).inside);
        Loop({ start: uint(this.body.trunk), end: uint(this.body.count), type: 'uint' }, ({ i }) => {
          const { from: outFrom } = shapeAt(i);
          pushOut(outFrom(place), () => outFrom(hangs).inside);
        });
      });
      place.y.assign(max(place.y, OFF_THE_FLOOR));
      const speed = place.sub(this.started.element(instanceIndex).xyz).div(this.frame.mul(to.sub(from))).toVar();
      this.velocity.element(instanceIndex).assign(vec4(speed.mul(min(1, float(FASTEST).div(max(length(speed), 1e-6)))), 0));
      this.at.element(instanceIndex).assign(vec4(place, here.w));
    })().compute(this.cloth.count);
  }
}

/** How deep in his body a place is, less than 0 outside it, and which way is out. */
interface Contact {
  way: Node<'vec3'>;
  inside: Node<'float'>;
}

/** Several round shapes as one, without the valleys where they meet. `visit` gives each of them, and whether it counts. */
function filledIn(visit: (each: (contact: Contact, counts: Node<'bool'>) => void) => void): Contact {
  const [out, total] = [vec3(0).toVar(), float(1e-20).toVar()];
  visit(({ way, inside }, counts) => {
    const share = select(counts, exp(inside.div(VALLEYS)), 0).toVar();
    out.addAssign(way.mul(share));
    total.addAssign(share);
  });
  return { way: out.div(max(length(out), 1e-20)), inside: log(total).mul(VALLEYS).toVar() };
}

/** Shortens how far cloth has strayed, gently from half its give on, so that it never quite reaches all of it. */
function withinGive(strayed: Node<'vec3'>, give: Node<'float'>): Node<'vec3'> {
  const far = max(length(strayed), 1e-6);
  const half = max(give.mul(0.5), 1e-6);
  // On some cards tanh of a large number isn't a number, and it is 1 long before that.
  const beyond = tanh(min(far.sub(half).div(half), 8));
  return strayed.mul(select(far.lessThan(half), far, half.add(half.mul(beyond))).div(far));
}
