import { DataTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RGBAFormat, RepeatWrapping, Vector3 } from 'three';
import { MeshLambertNodeMaterial, type NodeMaterial } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, cos, float, length, mix, positionGeometry, screenSize, sin, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { noise3 } from '../geometry/noise';
import { clamp, smoothstep as eased } from '../geometry/sdf';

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
  /** How much of the light that falls on it comes off again. */
  colour: readonly [number, number, number];
  opacity: number;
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
}

/** The air over the square is never quite still. In metres a second. */
const BREEZE = new Vector3(0.13, 0.012, -0.05);

/** Moves the air in some place: changes the velocity of a puff there. */
export type Stirs = (at: Vector3, velocity: Vector3, seconds: number) => void;

/** Smoke or dust in the air of the stage. It goes where it is thrown, is stopped by the air, drifts off with it, spreads, and thins until it is gone. The sun and the sky light it. */
export class Puffs {
  readonly object: Mesh;
  private readonly puffs: Puff[] = [];
  private readonly placed: InstancedBufferAttribute;
  private readonly faded: InstancedBufferAttribute;
  private readonly geometry = new InstancedBufferGeometry();

  constructor(private readonly look: PuffLook, private readonly random: () => number) {
    this.placed = new InstancedBufferAttribute(new Float32Array(look.most * 4), 4);
    this.faded = new InstancedBufferAttribute(new Float32Array(look.most * 3), 3);
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.geometry.setAttribute('normal', quad.getAttribute('normal'));
    this.geometry.setAttribute('aPuff', this.placed);
    this.geometry.setAttribute('aFade', this.faded);
    this.geometry.instanceCount = 0;
    this.object = new StaysOnStage(this.geometry, createPuffMaterial(look));
    this.object.frustumCulled = false;
    this.object.renderOrder = 10;
  }

  /** Lets one go, `ago` seconds back. */
  add(at: Vector3, velocity: Vector3, { seed = this.random() * 100, thick = 1, ago = 0, stirs }: { seed?: number; thick?: number; ago?: number; stirs?: Stirs } = {}): void {
    if (this.puffs.length >= this.look.most) return;
    const [least, most] = this.look.lasts;
    const puff = { at: at.clone(), velocity: velocity.clone(), age: 0, life: least + (most - least) * this.random(), seed, thick };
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
    this.puffs.forEach(({ at, age, life, seed, thick }, i) => {
      this.placed.setXYZW(i, at.x, at.y, at.z, from + grows * (1 - Math.exp(-perSecond * age)));
      this.faded.setXYZ(i, age / life, seed, thick);
    });
    this.placed.needsUpdate = this.faded.needsUpdate = true;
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

/** A mesh whose vertices are where they are on the stage, whoever it is part of. */
class StaysOnStage extends Mesh {
  override updateMatrixWorld(): void {
    this.matrixWorld.identity();
  }

  override updateWorldMatrix(): boolean {
    this.matrixWorld.identity();
    return false;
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
function createPuffMaterial({ colour, opacity }: PuffLook): NodeMaterial {
  const material = new MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
  const [puff, fade] = [attribute('aPuff', 'vec4'), attribute('aFade', 'vec3')];
  const [age, seed, thick] = [varying(fade.x), fade.y, varying(fade.z)];
  const corner = positionGeometry.xy;
  const centre = cameraViewMatrix.mul(vec4(puff.xyz, 1));
  const pixelsPerMetre = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).div(centre.z.negate().mul(2));
  const radius = puff.w.max(pixelsPerMetre.reciprocal().mul(LEAST_PIXELS));
  const pixels = varying(radius.mul(pixelsPerMetre));
  const fainter = varying(puff.w.div(radius).pow(2));
  const height = varying(puff.y.add(cameraViewMatrix.transpose().mul(vec4(corner.mul(radius), 0, 0)).y));
  material.positionNode = puff.xyz;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(corner.mul(radius)), centre.zw));

  // Each is one of four clouds, turned its own way, and goes on turning.
  const turn = varying(seed.mul(2.4).add(fade.x.mul(sin(seed.mul(7.1))).mul(0.9)));
  const [across, up] = [vec2(cos(turn), sin(turn)), vec2(sin(turn).negate(), cos(turn))];
  const at = varying(corner);
  const turned = vec2(at.dot(across), at.dot(up));
  const tile = varying(vec2(seed.mul(3.7).floor().mod(2), seed.mul(5.3).floor().mod(2)));
  const cloud = texture(clouds(), turned.mul(0.5).add(0.5).add(tile).mul(0.5));
  // Where it bulges towards the light it is bright, and its far side lies in its own shade.
  const bulge = cloud.xy.mul(2).sub(1);
  const facing = across.mul(bulge.x).add(up.mul(bulge.y)).mul(0.9);
  material.normalNode = vec3(facing, float(1).sub(facing.dot(facing)).max(0.05).sqrt()).normalize();

  const edge = smoothstep(0.55, 1, length(at)).oneMinus();
  const eaten = age.mul(0.42);
  const wisps = smoothstep(eaten, eaten.add(0.75), cloud.b).mul(cloud.a.mul(0.35).add(0.75));
  const cover = mix(float(EVEN).mul(smoothstep(0, 1, length(at)).oneMinus()), wisps.mul(edge), smoothstep(WISPS_SHOW.from, WISPS_SHOW.to, pixels));
  const thinning = smoothstep(0, 0.05, age).mul(age.oneMinus().pow(1.5));
  material.colorNode = vec4(vec3(...colour), cover.mul(thinning).mul(fainter).mul(thick).mul(opacity).mul(smoothstep(0, MEETS_FLOOR, height)));
  return material;
}

/** Pixels across one cloud, with four of them in the picture. */
const CLOUD = 128;
let drawn: DataTexture | null = null;

/** Four clouds side by side: which way each part of them bulges, how thick it is, and how fine it is there. */
function clouds(): DataTexture {
  if (drawn) return drawn;
  const pixels = new Uint8Array(CLOUD * CLOUD * 16);
  for (let y = 0; y < CLOUD * 2; y++) for (let x = 0; x < CLOUD * 2; x++) {
    const which = Math.floor(x / CLOUD) + 2 * Math.floor(y / CLOUD);
    const [u, v] = [((x % CLOUD) + 0.5) / CLOUD * 2 - 1, ((y % CLOUD) + 0.5) / CLOUD * 2 - 1];
    const thick = thickness(u, v, which);
    const step = 4 / CLOUD;
    const slope = [thickness(u + step, v, which) - thickness(u - step, v, which), thickness(u, v + step, which) - thickness(u, v - step, which)].map((rise) => clamp(-rise * 1.5, -1, 1));
    const fine = noise3(u * 9 + which * 7, v * 9, 3) * 0.5 + 0.5;
    pixels.set([slope[0]! * 127 + 128, slope[1]! * 127 + 128, thick * 255, fine * 255], (y * CLOUD * 2 + x) * 4);
  }
  drawn = new DataTexture(pixels, CLOUD * 2, CLOUD * 2, RGBAFormat);
  [drawn.minFilter, drawn.magFilter] = [LinearMipmapLinearFilter, LinearFilter];
  drawn.wrapS = drawn.wrapT = RepeatWrapping;
  drawn.generateMipmaps = true;
  drawn.needsUpdate = true;
  return drawn;
}

/** How much smoke there is behind one point of a cloud, from 0 to 1: billows in billows, pulled about by each other. */
function thickness(u: number, v: number, which: number): number {
  const own = which * 11.3;
  const [pullX, pullY] = [noise3(u * 1.6 + own, v * 1.6, 1), noise3(u * 1.6, v * 1.6 + own, 5)];
  const [x, y] = [u + pullX * 0.35, v + pullY * 0.35];
  const billow = (size: number, layer: number) => noise3(x * size + own, y * size, layer) * 0.5 + 0.5;
  const billows = billow(1.7, 11) * 0.62 + billow(3.6, 17) * 0.27 + billow(7.5, 23) * 0.11;
  const round = 1 - eased(0.15, 1, Math.hypot(u, v));
  return clamp(round * (billows * 1.9 - 0.25), 0, 1);
}
