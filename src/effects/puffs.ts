import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { MeshLambertNodeMaterial, type NodeMaterial } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, float, length, mix, positionGeometry, screenSize, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
import { flowingRound, inFront, type Paints } from '../stage/air';
import { cloudAt } from './clouds';
import { BREEZE, StaysOnStage, type Stirs } from './in-the-air';

/** Red, green and blue. */
export type Colour = readonly [number, number, number];

/** What something thin in the air is like. Distances are in metres. */
export interface PuffLook {
  /** Puffs in the air at once. */
  most: number;
  /** How quickly the air has a puff going along with it, per second. */
  drag: number;
  /** How fast it rises. Dust sinks. */
  rises: number;
  /** How fast it wanders sideways as it curls. */
  wanders: number;
  /** The least and the most seconds a puff lasts. */
  lasts: readonly [number, number];
  /** Size of a puff when it is let go, how much bigger it gets, and how soon, per second. */
  size: { from: number; grows: number; perSecond: number };
  /** How high it is for its width: less than 1 for what rolls along the floor. */
  high: number;
  /** How much of the light that falls on it comes off again, unless a puff is told otherwise. */
  colour: Colour;
  opacity: number;
  /** What it does near whoever is there if it goes round him. Else he only cuts it off. */
  round?: Paints;
}

interface Puff {
  at: Vector3;
  velocity: Vector3;
  age: number;
  life: number;
  /** Puffs with much the same number curl the same way. */
  seed: number;
  /** How thick it is, as a share of what is usual. */
  thick: number;
  colour: Colour;
}

/** Dust in the air of the stage, or a thread of smoke. It goes where it is thrown, is stopped by the air, drifts off with it, spreads, and thins until it is gone. The sun and the sky light it. */
export class Puffs {
  readonly object: Mesh;
  private readonly puffs: Puff[] = [];
  private readonly placed: InstancedBufferAttribute;
  private readonly faded: InstancedBufferAttribute;
  private readonly coloured: InstancedBufferAttribute;
  private readonly geometry = new InstancedBufferGeometry();

  constructor(private readonly look: PuffLook, private readonly random: () => number) {
    this.placed = new InstancedBufferAttribute(new Float32Array(look.most * 4), 4);
    this.faded = new InstancedBufferAttribute(new Float32Array(look.most * 3), 3);
    this.coloured = new InstancedBufferAttribute(new Float32Array(look.most * 3), 3);
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.geometry.setAttribute('normal', quad.getAttribute('normal'));
    this.geometry.setAttribute('aPuff', this.placed);
    this.geometry.setAttribute('aFade', this.faded);
    this.geometry.setAttribute('aColour', this.coloured);
    this.geometry.instanceCount = 0;
    this.object = new StaysOnStage(this.geometry, createPuffMaterial(look));
  }

  /** Lets one go, `ago` seconds back. */
  add(at: Vector3, velocity: Vector3, { seed = this.random() * 100, thick = 1, colour = this.look.colour, ago = 0, stirs }: { seed?: number; thick?: number; colour?: Colour; ago?: number; stirs?: Stirs } = {}): void {
    if (this.puffs.length >= this.look.most) return;
    const [least, most] = this.look.lasts;
    const puff = { at: at.clone(), velocity: velocity.clone(), age: 0, life: least + (most - least) * this.random(), seed, thick, colour };
    this.drift(puff, ago, stirs);
    this.puffs.push(puff);
  }

  clear(): void {
    this.puffs.length = 0;
    this.show();
  }

  advance(seconds: number, stirs?: Stirs): void {
    for (const puff of this.puffs) this.drift(puff, seconds, stirs);
    let kept = 0;
    for (const puff of this.puffs) if (puff.age < puff.life) this.puffs[kept++] = puff;
    this.puffs.length = kept;
  }

  /** Has the next picture show them as they are now. */
  show(): void {
    const { from, grows, perSecond } = this.look.size;
    this.puffs.forEach(({ at, age, life, seed, thick, colour }, i) => {
      this.placed.setXYZW(i, at.x, at.y, at.z, from + grows * (1 - Math.exp(-perSecond * age)));
      this.faded.setXYZ(i, age / life, seed, thick);
      this.coloured.setXYZ(i, ...colour);
    });
    this.placed.needsUpdate = this.faded.needsUpdate = this.coloured.needsUpdate = true;
    this.geometry.instanceCount = this.puffs.length;
  }

  private drift(puff: Puff, seconds: number, stirs?: Stirs): void {
    const { drag, rises, wanders } = this.look;
    puff.age += seconds;
    puff.velocity.lerp(BREEZE, 1 - Math.exp(-drag * seconds));
    stirs?.(puff.at, puff.velocity, seconds);
    puff.at.addScaledVector(puff.velocity, seconds);
    puff.at.y += rises * seconds;
    puff.at.x += wanders * Math.sin(puff.seed + puff.age * 5) * seconds;
    puff.at.z += wanders * Math.cos(puff.seed * 1.7 + puff.age * 4) * seconds;
  }
}

/** The least a puff's radius takes up on the screen, in pixels. A smaller one is drawn that big and as much fainter, or it would twinkle. */
const LEAST_PIXELS = 2.5;
/** From how many pixels to how many a puff's wisps come out. In fewer they are finer than the pixels, and come out as grain. */
const WISPS_SHOW = { from: 5, to: 28 };
/** How much of a puff its wisps cover all in all. */
const EVEN = 0.4;
/** From this high over the floor a puff goes on down into it without an edge, in metres. */
const MEETS_FLOOR = 0.07;

/** Quads that face the camera, each with a cloud that opens up and thins out as it ages. */
function createPuffMaterial({ opacity, high, round }: PuffLook): NodeMaterial {
  const material = new MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
  const [puff, fade] = [attribute('aPuff', 'vec4'), attribute('aFade', 'vec3')];
  const [age, seed, thick] = [varying(fade.x), fade.y, varying(fade.z)];
  const corner = positionGeometry.xy;
  const centre = cameraViewMatrix.mul(vec4(puff.xyz, 1));
  const pixelsPerMetre = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).div(centre.z.negate().mul(2));
  const radius = puff.w.max(pixelsPerMetre.reciprocal().mul(LEAST_PIXELS));
  const pixels = varying(radius.mul(pixelsPerMetre));
  const fainter = varying(puff.w.div(radius).pow(2));
  const reach = corner.mul(vec2(1, high)).mul(radius);
  const height = varying(puff.y.add(cameraViewMatrix.transpose().mul(vec4(reach, 0, 0)).y));
  material.positionNode = puff.xyz;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(reach), centre.zw));

  // Each goes on turning.
  const { cloud, facing } = cloudAt(corner, seed, fade.x.mul(sin(seed.mul(7.1))).mul(0.9));
  material.normalNode = vec3(facing, float(1).sub(facing.dot(facing)).max(0.05).sqrt()).normalize();

  const at = varying(corner);
  const edge = smoothstep(0.55, 1, length(at)).oneMinus();
  const eaten = age.mul(0.42);
  const wisps = smoothstep(eaten, eaten.add(0.75), cloud.b).mul(cloud.a.mul(0.35).add(0.75));
  const cover = mix(float(EVEN).mul(smoothstep(0, 1, length(at)).oneMinus()), wisps.mul(edge), smoothstep(WISPS_SHOW.from, WISPS_SHOW.to, pixels));
  const thinning = smoothstep(0, 0.05, age).mul(age.oneMinus().pow(1.5));
  material.colorNode = vec4(varying(attribute('aColour', 'vec3')), cover.mul(thinning).mul(fainter).mul(thick).mul(opacity).mul(smoothstep(0, MEETS_FLOOR, height)).mul(round ? flowingRound(round) : inFront()));
  return material;
}
