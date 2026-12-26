import { BufferAttribute, BufferGeometry, Mesh, Quaternion, Vector3 } from 'three';
import type { Burning } from '../../../character/definition';
import type { Follower, Stance } from '../../../character/following';
import { seatInHand } from '../../../character/hands/placement';
import { drawsOn } from '../../../character/lungs';
import { Ember, createJointMaterial } from '../../../character/materials/joint';
import { createRandom } from '../../../geometry/noise';
import { lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';

/** Rolled by hand and partly smoked. Its own space is in centimetres: z from the end for his lips to the burning one, 0 where he pinches it. */
const [FROM, BURNT_TO, ASH_END] = [-2.4, 4.0, 4.75];
/** It widens from one end to the other. */
const RADIUS = { atLips: 0.25, burning: 0.4 };

/** Between the pads of his thumb and his index finger, in hand space, and which ways it points there: past his index finger, with the end for his lips clear of his thumb. */
const PINCHED_AT: Vec3 = [11.25, -6.97, 3.56];
const [ALONG, ACROSS]: [Vec3, Vec3] = [[0.954, 0.293, 0.06], [-0.293, 0.956, 0]];

/** A point on it, so far along from where he pinches it, in hand space. */
export const alongJoint = (from: number): Vec3 => [PINCHED_AT[0] + ALONG[0] * from, PINCHED_AT[1] + ALONG[1] * from, PINCHED_AT[2] + ALONG[2] * from];

/** The end for his lips, and where it burns, in hand space. */
export const LIP_END = alongJoint(FROM);
export const EMBER = alongJoint(BURNT_TO);

/** How far it tips as he taps the ash off it, in radians, and what about. */
const TIPS = 0.22;
const ACROSS_IT = new Vector3(0, 1, 0);

/** The joint, in his right hand: white paper twisted round a slip of card, with a stub of ash on its end. */
export class Joint implements Follower, Burning {
  readonly object: Mesh;
  private readonly ember = new Ember();
  private readonly held: Quaternion;
  private stoked = 0;

  constructor() {
    this.object = new Mesh(roll(), createJointMaterial({ lipEnd: FROM, burntTo: BURNT_TO, ember: this.ember }));
    this.object.name = 'joint';
    this.object.castShadow = this.object.receiveShadow = true;
    seatInHand(this.object, 'R', PINCHED_AT, ACROSS, ALONG);
    this.held = this.object.quaternion.clone();
  }

  get at(): Vector3 {
    this.object.updateWorldMatrix(true, false);
    return this.object.localToWorld(new Vector3(0, 0, BURNT_TO));
  }

  stoke(glow: number): void {
    this.stoked = glow;
  }

  settle(stance: Stance): void {
    this.tap(stance);
    this.ember.settle(this.glowIn(stance));
  }

  /** It flares up while he draws on it. */
  advance(seconds: number, stance: Stance): void {
    this.tap(stance);
    this.ember.advance(seconds, this.glowIn(stance));
  }

  private glowIn({ pose }: Stance): number {
    return Math.max(this.stoked, drawsOn(pose));
  }

  /** It tips up as his finger lets go of it, and down again as that comes back. */
  private tap({ pose: { stickToLips: [, tapped] } }: Stance): void {
    this.object.quaternion.copy(this.held).multiply(new Quaternion().setFromAxisAngle(ACROSS_IT, TIPS * tapped));
  }
}

const [ROUND, RINGS] = [40, 72];

function roll(): BufferGeometry {
  // Closed at both ends: the first and the last ring are a point.
  const rings = Array.from({ length: RINGS + 1 }, (_, i) => ringAt(i / RINGS));
  const positions = rings.flatMap(({ z, radius, off }) => Array.from({ length: ROUND + 1 }, (_, n) => {
    const angle = (n / ROUND) * 2 * Math.PI;
    const r = radius(angle);
    return [off[0] + r * Math.cos(angle), off[1] + r * Math.sin(angle), z];
  }).flat());
  const indices = Array.from({ length: RINGS }, (_, i) => Array.from({ length: ROUND }, (_, n) => {
    const [a, b] = [i * (ROUND + 1) + n, (i + 1) * (ROUND + 1) + n];
    return [a, a + 1, b, a + 1, b + 1, b];
  }).flat()).flat();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const LUMPS = lumps();

/** One of its rings, `share` of the way along: what is rolled in it makes it a little uneven, and never quite straight. */
function ringAt(share: number) {
  // The end for his lips is cut off flat: its first ring closes the second.
  const z = lerp(FROM, ASH_END, Math.max(0, share - 1 / RINGS) / (1 - 1 / RINGS));
  const along = (z - FROM) / (BURNT_TO - FROM);
  const ash = smoothstep(BURNT_TO, ASH_END, z);
  const full = lerp(RADIUS.atLips, RADIUS.burning, Math.min(1, along) ** 0.8) * Math.sqrt(Math.max(0, 1 - ash ** 5)) * lerp(1, 0.9, smoothstep(BURNT_TO, BURNT_TO + 0.12, z));
  const closed = share === 0 || share === 1 ? 0 : 1;
  const uneven = 0.02 + 0.045 * smoothstep(BURNT_TO, BURNT_TO + 0.3, z);
  const off: [number, number] = [0.05 * Math.sin(along * 2.6), 0.035 * Math.sin(along * 3.9 + 1)];
  return { z, off, radius: (angle: number) => closed * (full + uneven * LUMPS(angle, z) * Math.min(1, full / 0.2)) };
}

/** A few slow waves round it and along it, from -1 to 1. */
function lumps(): (angle: number, z: number) => number {
  const random = createRandom(11);
  const waves = Array.from({ length: 7 }, (_, i) => ({ round: 1 + (i % 4), along: 1.5 + 5 * random(), from: random() * 7 }));
  return (angle, z) => waves.reduce((sum, { round, along, from }) => sum + Math.sin(round * angle + along * z + from), 0) / 3.5;
}
