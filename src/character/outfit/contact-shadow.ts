import { Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { clamp, dot, exp, length, max, mix, positionWorld, smoothstep, uniform, vec2 } from 'three/tsl';
import type { Follower, Stance } from '../following';
import { BIND_JOINTS, BONE_INDEX, SIDES, type BodyBone, type Side } from '../rig/skeleton';

/** What of a sole can stand on the floor: how far along the foot each place is, in the bind pose, which bone carries it, and half how wide the sole is there, in metres. */
const TREADS = [
  { bone: 'foot', along: -0.055, half: 0.05 },
  { bone: 'foot', along: 0.1, half: 0.062 },
  { bone: 'toes', along: 0.15, half: 0.058 },
] as const;

/** How dark the floor gets where a sole stands on it, from 0 to 1. */
const DARKEST = 0.9;
/** So high over the floor a sole shades it about a third as much, in metres. */
const FADES_OVER = 0.022;
/** How far the shade reaches past the edge of a sole that stands on the floor, and how much further for each metre that is off it. */
const SPREAD = { least: 0.032, perMetre: 1.6 };
/** Just clear of the floor, and of any unevenness in it. */
const OVER_THE_FLOOR = 0.004;

type Spot = ReturnType<typeof uniform<'vec3', Vector3>>;

/**
 * The dark line where shoes meet the floor. Hardly any light gets in there, over a width too small for what the picture
 * works out about light between surfaces, and without it a man seems to hover.
 */
export class ContactShadow implements Follower {
  readonly object = new Group();
  private readonly feet = SIDES.map((side) => ({ side, spots: TREADS.map(() => uniform(new Vector3())) }));

  constructor() {
    const shade = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createShade(this.feet.map(({ spots }) => spots)));
    shade.frustumCulled = false;
    this.object.add(shade);
  }

  advance(_seconds: number, stance: Stance): void {
    this.settle(stance);
  }

  settle({ matrices }: Stance): void {
    const [shade] = this.object.children;
    const all = this.feet.flatMap(({ side, spots }) => TREADS.map((tread, i) => {
      const at = onSole(side, tread.bone, tread.along).applyMatrix4(matrices[BONE_INDEX[`${tread.bone}${side}`]]!);
      spots[i]!.value.copy(this.object.localToWorld(at.clone()));
      return at;
    }));
    // Just big enough for both feet and what they shade.
    const [low, high] = [new Vector3(Infinity, 0, Infinity), new Vector3(-Infinity, 0, -Infinity)];
    for (const at of all) [low.min(at), high.max(at)];
    shade!.position.set((low.x + high.x) / 2, OVER_THE_FLOOR, (low.z + high.z) / 2);
    shade!.scale.set(high.x - low.x + 0.3, 1, high.z - low.z + 0.3);
    shade!.visible = Math.min(...all.map(({ y }) => y)) < 4 * FADES_OVER;
  }
}

const onSole = (side: Side, bone: 'foot' | 'toes', along: number) => new Vector3(BIND_JOINTS[`${bone}${side}` satisfies BodyBone][0], 0, along + BIND_JOINTS[`foot${side}`][2]);

function createShade(feet: readonly (readonly Spot[])[]): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ color: 0x000000, transparent: true, depthWrite: false });
  const under = feet.flatMap((spots) => spots.slice(1).map((to, i) => shadeOf(spots[i]!, to, TREADS[i]!.half, TREADS[i + 1]!.half)));
  material.opacityNode = under.reduce((darkest, one) => max(darkest, one)).mul(DARKEST);
  return material;
}

/** How much a stretch of sole shades the floor under it, from 0 to 1. */
function shadeOf(from: Spot, to: Spot, wideFrom: number, wideTo: number): Node<'float'> {
  const [at, run] = [vec2(positionWorld.xz).sub(from.xz), to.xz.sub(from.xz)];
  const share = clamp(dot(at, run).div(max(dot(run, run), 1e-5)), 0, 1);
  const height = max(mix(from.y, to.y, share), 0);
  const outside = length(at.sub(run.mul(share))).sub(mix(wideFrom, wideTo, share));
  const spread = height.mul(SPREAD.perMetre).add(SPREAD.least);
  return smoothstep(spread, spread.mul(-0.25), outside).mul(exp(height.div(FADES_OVER).negate()));
}
