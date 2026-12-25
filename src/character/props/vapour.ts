import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { MeshBasicNodeMaterial, type NodeMaterial } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, float, length, mix, modelViewMatrix, positionGeometry, screenSize, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { createRandom } from '../../geometry/noise';
import type { Follower, Stance } from '../following';
import { valueNoise } from '../materials/surface';
import { describe } from '../../substance';
import { Wind } from './wind';

/** What it is like. Distances are in metres. */
export interface VapourLook {
  /** Puffs in the air at once, and how many are let go each second at full strength. */
  most: number;
  perSecond: number;
  /** How quickly still air stops a puff, per second. */
  drag: number;
  /** How fast it rises. */
  rises: number;
  /** How fast it wanders sideways as it curls. */
  wanders: number;
  /** The least and the most seconds a puff lasts. */
  lasts: readonly [number, number];
  /** Size of a puff when it is let go, how much bigger it gets, and how soon, per second. */
  size: { from: number; grows: number; perSecond: number };
  colour: readonly [number, number, number];
  opacity: number;
}

/** What lets it go. */
export interface VapourSource {
  /** How much, from 0 to 1. */
  strength: (stance: Stance) => number;
  /** Where puffs start. */
  from: (stance: Stance) => Vector3;
  /** How fast one is let go, and which way. `random` goes from 0 to 1. */
  velocity: (stance: Stance, random: () => number) => Vector3;
  /** Sets which way a puff wanders. Puffs with much the same number stay together. */
  seed: (random: () => number) => number;
}

interface Puff {
  at: Vector3;
  velocity: Vector3;
  age: number;
  life: number;
  seed: number;
  /** How far it was let go from the one before it, in metres. */
  apart: number;
}

/** Something thin in the air that slows, spreads and is gone after a while. It stays where it was let go until he moves through it. */
export class Vapour implements Follower {
  readonly object: Mesh;
  private readonly puffs: Puff[] = [];
  private readonly random = createRandom(23);
  private readonly placed: InstancedBufferAttribute;
  private readonly faded: InstancedBufferAttribute;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly wind = new Wind();
  private due = 0;
  /** Where the last picture had them start. */
  private startedAt = new Vector3();

  constructor(private readonly look: VapourLook, private readonly source: VapourSource) {
    this.placed = new InstancedBufferAttribute(new Float32Array(look.most * 4), 4);
    this.faded = new InstancedBufferAttribute(new Float32Array(look.most * 3), 3);
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.geometry.setAttribute('aPuff', this.placed);
    this.geometry.setAttribute('aFade', this.faded);
    this.geometry.instanceCount = 0;
    this.object = new Mesh(this.geometry, createVapourMaterial(look));
    this.object.frustumCulled = false;
    this.object.renderOrder = 10;
  }

  settle(stance: Stance): void {
    this.puffs.length = 0;
    this.startedAt = this.source.from(stance);
    this.wind.settle(stance);
    this.show();
  }

  advance(seconds: number, stance: Stance): void {
    this.wind.advance(seconds, stance);
    for (const puff of this.puffs) this.drift(puff, seconds);
    this.puffs.splice(0, this.puffs.length, ...this.puffs.filter(({ age, life }) => age < life));
    this.letGo(seconds, stance);
    this.show();
  }

  /** Lets go of what is due, spread evenly over the time and the way since the last picture. All at once, it would come in clumps. */
  private letGo(seconds: number, stance: Stance): void {
    const perPicture = seconds * this.look.perSecond * this.source.strength(stance);
    const now = this.source.from(stance);
    const apart = perPicture > 0 ? now.distanceTo(this.startedAt) / perPicture : 0;
    this.due += perPicture;
    for (; this.due >= 1; this.due--) {
      if (this.puffs.length >= this.look.most) continue;
      const ago = Math.min(1, (this.due - 1) / perPicture);
      const puff = this.puffAt(now.clone().lerp(this.startedAt, ago), apart, stance);
      this.drift(puff, seconds * ago);
      this.puffs.push(puff);
    }
    this.startedAt = now;
  }

  private puffAt(at: Vector3, apart: number, stance: Stance): Puff {
    const [least, most] = this.look.lasts;
    return { at, velocity: this.source.velocity(stance, this.random), age: 0, life: least + (most - least) * this.random(), seed: this.source.seed(this.random), apart };
  }

  private drift(puff: Puff, seconds: number): void {
    puff.age += seconds;
    puff.velocity.multiplyScalar(Math.exp(-this.look.drag * seconds));
    this.wind.blow(puff.at, puff.velocity, seconds);
    puff.at.addScaledVector(puff.velocity, seconds);
    // It is warm, so it rises, and curls as it goes.
    const { rises, wanders } = this.look;
    puff.at.y += rises * seconds;
    puff.at.x += wanders * Math.sin(puff.seed + puff.age * 5) * seconds;
    puff.at.z += wanders * Math.cos(puff.seed * 1.7 + puff.age * 4) * seconds;
  }

  private show(): void {
    const { from, grows, perSecond } = this.look.size;
    this.puffs.forEach(({ at, age, life, seed, apart }, i) => {
      const radius = from + grows * (1 - Math.exp(-perSecond * age));
      this.placed.setXYZW(i, at.x, at.y, at.z, radius);
      this.faded.setXYZ(i, age / life, seed, apart);
    });
    this.placed.needsUpdate = this.faded.needsUpdate = true;
    this.geometry.instanceCount = this.puffs.length;
  }
}

/** The least a puff's radius takes up on the screen, in pixels. A smaller one is drawn that big and as much fainter, or it would twinkle. */
const LEAST_PIXELS = 2.5;
/** From how many pixels to how many a puff's wisps come out. In fewer they are finer than the pixels, and come out as grain. */
const WISPS_SHOW = { from: 5, to: 28 };
/** How much of a puff its wisps cover all in all. */
const EVEN = 0.48;

/** Quads that face the camera, each with a wisp of noise that opens up and thins out as it ages. */
function createVapourMaterial({ colour, opacity }: VapourLook): NodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const [puff, fade] = [attribute('aPuff', 'vec4'), attribute('aFade', 'vec3')];
  const [age, seed] = [varying(fade.x), varying(fade.y)];
  const corner = positionGeometry.xy;
  const centre = modelViewMatrix.mul(vec4(puff.xyz, 1));
  const pixelsPerMetre = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).div(centre.z.negate().mul(2));
  const radius = puff.w.max(pixelsPerMetre.reciprocal().mul(LEAST_PIXELS));
  const pixels = varying(radius.mul(pixelsPerMetre));
  const fainter = varying(puff.w.div(radius).pow(2));
  material.positionNode = puff.xyz;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(corner.mul(radius)), centre.zw));

  const at = varying(corner);
  const edge = smoothstep(0, 1, length(at)).oneMinus();
  const curl = at.mul(1.6).add(seed);
  const wisp = valueNoise(vec3(curl.mul(1.4), 0)).mul(0.65).add(valueNoise(vec3(curl.mul(3.4).add(age.mul(1.5)), 7)).mul(0.35));
  const cover = mix(float(EVEN), smoothstep(0.18, 0.85, wisp), smoothstep(WISPS_SHOW.from, WISPS_SHOW.to, pixels));
  const thinning = smoothstep(0, 0.06, age).mul(age.oneMinus().pow(1.6));
  const thick = edge.mul(edge).mul(cover).mul(thinning).mul(fainter);
  material.colorNode = vec4(vec3(...colour), thick.mul(opacity));
  return describe(material, { kind: 'smoke', cover: thick, puff: { at: puff.xyz, radius: puff.w, age: fade.x, seed: fade.y, apart: fade.z } });
}
