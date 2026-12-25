import { InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry } from 'three';
import type { NodeMaterial } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, length, mix, positionGeometry, sign, sin, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { createRandom } from '../../geometry/noise';
import { lerp, smoothstep as eased } from '../../geometry/sdf';
import { cloudAt } from '../clouds';
import { StaysOnStage, type Stirs } from '../in-the-air';
import { PER_SECOND, type Carried, type Jet, type Mouthful } from './jet';
import { createSmokeMaterial, fromNear, type SmokeLook } from './smoke-material';

/** How big each billow of a mouthful gets against how wide the jet is there. Big and small ones lie over each other. */
const SIZES = [1.25, 0.8, 0.55, 0.36];
/** Mouthfuls in the air at once. */
const MOST = 170;
/** How big one is as it leaves his lips, in metres, how much bigger it gets for each metre it goes, and in air that is all but still, each second. */
const SIZE = { from: 0.011, perMetre: 0.15, perSecond: 0.035 };
/** How much sooner one thins out than it grows. */
const THINS = 1.6;
/** Smoke leaves his lips as an even stream. By when that comes apart into billows that each look like themselves, in seconds. */
const APART = { from: 0.04, to: 0.36 };
/** How much of what is behind it an even one covers, against the middle of a cloud. */
const EVEN = 0.62;

/** The billows of a mouthful. */
interface Billowing extends Carried {
  strength: number;
  /** Which cloud each looks like, and how much of the smoke it has. */
  seeds: number[];
  shares: number[];
}

/** Smoke that is breathed out, from near: billows of all sizes over each other, thick at his lips, that grow, thin out and come apart. */
export class Billows {
  private readonly random = createRandom(41);
  private readonly mouthfuls: Billowing[] = [];
  private readonly geometry = new InstancedBufferGeometry();
  private readonly placed = perBillow(4);
  private readonly faded = perBillow(3);
  private readonly faces = perBillow(3);
  readonly object: StaysOnStage;

  constructor(private readonly look: SmokeLook) {
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    for (const [name, attribute] of [['position', quad.getAttribute('position')], ['normal', quad.getAttribute('normal')], ['aBillow', this.placed], ['aFade', this.faded], ['aFaces', this.faces]] as const) this.geometry.setAttribute(name, attribute);
    this.geometry.instanceCount = 0;
    this.object = new StaysOnStage(this.geometry, createBillowMaterial(look));
  }

  clear(): void {
    this.mouthfuls.length = 0;
  }

  add({ lips, velocity, speed, side, up, opens, strength }: Mouthful): void {
    if (this.mouthfuls.length >= MOST) return;
    const outwards = SIZES.map(() => {
      const [round, far] = [this.random() * 2 * Math.PI, 0.85 * Math.sqrt(this.random())];
      return side.clone().multiplyScalar(Math.cos(round) * far).addScaledVector(up, Math.sin(round) * far);
    });
    this.mouthfuls.push({
      // Spread over the way to the next one, or they would come out as beads.
      places: outwards.map((out) => lips.clone().addScaledVector(out, SIZE.from * 0.5).addScaledVector(velocity, this.random() / PER_SECOND)),
      velocities: outwards.map((out) => velocity.clone().multiplyScalar(speed * (1.12 - 0.3 * out.length()))),
      outwards: outwards.map((out) => out.multiplyScalar(opens)),
      seeds: SIZES.map(() => this.random() * 100), shares: SIZES.map(() => 0.25 + 1.5 * this.random() ** 2),
      age: 0, gone: 0, strength,
    });
  }

  advance(seconds: number, jet: Jet, stirs: Stirs): void {
    for (const mouthful of this.mouthfuls) jet.carry(mouthful, seconds, stirs);
    while (this.mouthfuls[0] && this.mouthfuls[0].age > this.look.lasts) this.mouthfuls.shift();
  }

  /** Has the next picture show them as they are now. */
  show(): void {
    this.mouthfuls.forEach(({ places, outwards, seeds, shares, age, gone, strength }, row) => SIZES.forEach((size, i) => {
      const share = lerp(1, shares[i]!, eased(APART.from, APART.to, age));
      const billow = row * SIZES.length + i;
      const [place, out] = [places[i]!, outwards[i]!];
      const radius = SIZE.from + size * (SIZE.perMetre * gone + SIZE.perSecond * age);
      this.placed.setXYZW(billow, place.x, place.y, place.z, radius);
      this.faded.setXYZ(billow, age / this.look.lasts, seeds[i]!, strength * share * (SIZE.from / radius) ** THINS);
      this.faces.setXYZ(billow, out.x, out.y, out.z);
    }));
    for (const attribute of [this.placed, this.faded, this.faces]) attribute.needsUpdate = true;
    this.geometry.instanceCount = this.mouthfuls.length * SIZES.length;
  }
}

function perBillow(numbers: number): InstancedBufferAttribute {
  return new InstancedBufferAttribute(new Float32Array(MOST * SIZES.length * numbers), numbers);
}

/** Quads that face the camera, each with a cloud that is eaten away from its thinnest parts on as it ages. */
function createBillowMaterial({ billowThick, colour, lasts }: SmokeLook): NodeMaterial {
  const [billow, fade] = [attribute('aBillow', 'vec4'), attribute('aFade', 'vec3')];
  const [age, seed, smoke] = [varying(fade.x), fade.y, varying(fade.z)];
  const corner = positionGeometry.xy;
  const centre = cameraViewMatrix.mul(vec4(billow.xyz, 1));
  const near = fromNear(centre.z.negate());
  // From far off none of them shows, so nothing is drawn.
  const radius = billow.w.mul(sign(near));
  const { cloud, facing } = cloudAt(corner, seed, fade.x.mul(sin(seed.mul(7.1))).mul(1.4));

  const fromMiddle = length(varying(corner));
  const eaten = age.mul(0.5);
  const ragged = smoothstep(eaten, eaten.add(0.6), cloud.b).mul(cloud.a.mul(0.5).add(0.7)).mul(smoothstep(0.35, 1, fromMiddle).oneMinus());
  const even = smoothstep(0, 1, fromMiddle).oneMinus().mul(EVEN);
  const holds = mix(even, ragged, varying(smoothstep(APART.from, APART.to, fade.x.mul(lasts))));
  const gone = age.oneMinus().pow(1.5);
  const outwards = varying(cameraViewMatrix.mul(vec4(attribute('aFaces', 'vec3'), 0)).xyz).add(vec3(facing, 0).mul(0.6));

  const material = createSmokeMaterial(colour, { depth: holds.mul(smoke).mul(gone).mul(varying(near)).mul(billowThick), outwards, shades: 0.45 });
  material.positionNode = billow.xyz;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(corner.mul(radius)), centre.zw));
  return material;
}
