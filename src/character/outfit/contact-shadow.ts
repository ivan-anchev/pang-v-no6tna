import { Group, Mesh, PlaneGeometry, Vector2, Vector3, Vector4, type Matrix4 } from 'three';
import { ShadowNodeMaterial, type Node } from 'three/webgpu';
import { Fn, Loop, clamp, dot, exp, float, length, max, mix, positionWorld, uniform, uniformArray, vec2, vec3 } from 'three/tsl';
import { smoothstep } from '../../geometry/sdf';
import { bothSides, endsOf, part, type BodyPart } from '../body/body-part';
import type { Follower, Stance } from '../following';
import { BIND_JOINTS, bindHandFrame } from '../rig/skeleton';

/** Something of him that can stand or lie on the floor. */
interface Shape extends BodyPart {
  /** How far it is flat underneath to either side, in metres. What is flat at all has far less round edges than what isn't. */
  flat: number;
}

/** His shoes, in the bind pose, from heel to ball and on to the toes: as thick as they are over the sole, so that they come down to the floor. */
const SHOES: readonly Shape[] = bothSides((side) => {
  const [x, , z] = BIND_JOINTS[`foot${side.name}`];
  const along = (from: number) => side.at(Math.abs(x), 0.042, z + from);
  return [
    { ...part(`foot${side.name}`, along(-0.055), along(0.1), 0.042, 0.042), flat: 0.042 },
    { ...part(`toes${side.name}`, along(0.1), along(0.15), 0.042, 0.042), flat: 0.052 },
  ];
});

/** The palms of his hands, which nothing else needs to know the shape of. */
const PALMS: readonly Shape[] = bothSides(({ name }) => {
  const wrist = new Vector3(...BIND_JOINTS[`hand${name}`]);
  const knuckles = wrist.clone().addScaledVector(bindHandFrame(name).out, 0.1);
  return [{ ...part(`hand${name}`, wrist.toArray(), knuckles.toArray(), 0.022, 0.022), flat: 0.02 }];
});

/** How much of its roundness something flat loses at most, as a share. */
const SQUARE = 0.75;
/** Under what touches the floor it is as dark as this, from 0 to 1, and a third of that so many metres away from it. */
const TOUCHED = { darkest: 0.96, fadesOver: 0.018 };
/** How much of the light from all round is gone where something hides half the sky. Where the sun gets to, that light is only a small part of all there is. */
const HIDDEN = { inTheSun: 0.3, inTheShade: 1.25 };
/** So little of the sky hidden is as good as none: the shade has to end somewhere. */
const HARDLY = 0.03;
/** What is lower than the first height counts in full, and from the second on not at all, in metres. */
const NEAR = { full: 0.12, none: 0.45 };
/** How far round what is near the floor its shade is drawn, in metres. */
const REACH = 0.4;
/** Just clear of the floor, and of any unevenness in it. */
const OVER_THE_FLOOR = 0.004;

/**
 * The shade he throws on the floor by being so close to it: next to black where he touches it, gone a hand's breadth further. Hardly any light
 * gets in there, over a width too small for what the picture works out about light between surfaces, and without it a man seems to hover.
 */
export class ContactShadow implements Follower {
  readonly object = new Group();
  private readonly shapes: readonly Shape[];
  /** Both ends of all that is near the floor, in the world, each with how thick it is there, then how flat it is and how much it counts. */
  private readonly from: Vector4[];
  private readonly to: Vector4[];
  private readonly rest: Vector2[];
  private readonly count = uniform(0, 'int');
  private readonly shade: Mesh;

  /** `body` is all of him in round shapes. */
  constructor(body: readonly BodyPart[]) {
    this.shapes = [...SHOES, ...PALMS, ...body.filter(({ bone }) => !/^(foot|toes)/.test(bone)).map((each) => ({ ...each, flat: 0 }))];
    this.from = this.shapes.map(() => new Vector4());
    this.to = this.shapes.map(() => new Vector4());
    this.rest = this.shapes.map(() => new Vector2());
    this.shade = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.createShade());
    this.shade.frustumCulled = false;
    this.shade.receiveShadow = true;
    this.object.add(this.shade);
  }

  advance(_seconds: number, stance: Stance): void {
    this.settle(stance);
  }

  settle({ matrices }: Stance): void {
    this.count.value = this.gatherWhatIsNear(matrices);
    this.shade.visible = this.count.value > 0;
    if (this.shade.visible) this.layRoundThem();
  }

  /** Returns how many of his shapes are near the floor. */
  private gatherWhatIsNear(matrices: readonly Matrix4[]): number {
    this.object.updateWorldMatrix(true, false);
    const stature = this.object.matrixWorld.getMaxScaleOnAxis();
    let count = 0;
    for (const shape of this.shapes) {
      const [from, to] = endsOf(shape, matrices).map((end) => this.object.localToWorld(end)) as [Vector3, Vector3];
      const [fromRadius, toRadius] = [shape.fromRadius * stature, shape.toRadius * stature];
      const counts = 1 - smoothstep(NEAR.full, NEAR.none, Math.min(from.y - fromRadius, to.y - toRadius));
      if (counts === 0) continue;
      this.from[count]!.set(from.x, from.y, from.z, fromRadius);
      this.to[count]!.set(to.x, to.y, to.z, toRadius);
      this.rest[count]!.set(shape.flat * stature, counts);
      count++;
    }
    return count;
  }

  /** Makes the ground that is shaded just big enough. */
  private layRoundThem(): void {
    const ends = [this.from, this.to].flatMap((each) => each.slice(0, this.count.value)).map(({ x, y, z }) => this.object.worldToLocal(new Vector3(x, y, z)));
    const [xs, zs] = [ends.map(({ x }) => x), ends.map(({ z }) => z)];
    const [left, right, back, front] = [Math.min(...xs) - REACH, Math.max(...xs) + REACH, Math.min(...zs) - REACH, Math.max(...zs) + REACH];
    this.shade.position.set((left + right) / 2, OVER_THE_FLOOR, (back + front) / 2);
    this.shade.scale.set(right - left, 1, front - back);
  }

  private createShade(): ShadowNodeMaterial {
    const material = new ShadowNodeMaterial({ color: 0x000000, depthWrite: false });
    const { touched, hidden } = this.nearness();
    const left = (sun: Node<'float'>) => touched.mul(TOUCHED.darkest).oneMinus().mul(hidden.mul(mix(HIDDEN.inTheShade, HIDDEN.inTheSun, sun)).oneMinus().max(0));
    // It draws whatever it takes for a shadow, so what it is given instead is how much light is left. Three.js types leave out what it hands over.
    material.receivedShadowNode = ((sun: Node<'float'>) => left(float(sun))) as never;
    // Three.js takes two materials that differ only in what they do to a shadow for the same one, and would draw both men's shade round one man's feet.
    material.customProgramCacheKey = () => this.object.uuid;
    return material;
  }

  /** How near the closest of his shapes is to this spot of the floor, from 0 to 1 for touching it, and how much of the sky over it he hides. */
  private nearness(): { touched: Node<'float'>; hidden: Node<'float'> } {
    const [froms, tos, rests] = [uniformArray<'vec4'>(this.from, 'vec4'), uniformArray<'vec4'>(this.to, 'vec4'), uniformArray<'vec2'>(this.rest, 'vec2')];
    const both = Fn(() => {
      const most = vec2(0).toVar();
      Loop({ start: 0, end: this.count, type: 'int' }, ({ i }) => {
        const [from, to, rest] = [froms.element(i).toVar(), tos.element(i).toVar(), rests.element(i).toVar()];
        const [spot, run] = [vec3(positionWorld.x, 0, positionWorld.z).sub(from.xyz).toVar(), to.xyz.sub(from.xyz).toVar()];
        const share = clamp(dot(spot, run).div(max(dot(run, run), 1e-6)), 0, 1).toVar();
        const [radius, off] = [mix(from.w, to.w, share), run.mul(share).sub(spot).toVar()];
        const beside = max(length(off.xz).sub(rest.x), 0).toVar();
        const lower = rest.x.min(radius.mul(SQUARE)).toVar();
        const gap = length(vec2(beside, max(off.y.sub(lower), 0))).sub(radius.sub(lower));
        const touched = exp(max(gap, 0).div(TOUCHED.fadesOver).negate());
        const away = length(vec2(beside, off.y)).toVar();
        // What a ball hides of the light that falls on level ground.
        const hidden = radius.div(max(away, radius)).pow2().mul(max(off.y, 0).div(max(away, 1e-4)).min(1));
        most.assign(max(most, vec2(touched, hidden).mul(rest.y)));
      });
      return most;
    })().toVar();
    return { touched: both.x, hidden: both.y.sub(HARDLY).max(0) };
  }
}
