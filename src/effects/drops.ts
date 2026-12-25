import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { MeshBasicNodeMaterial, type NodeMaterial } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cross, length, max, mix, normalize, positionGeometry, screenSize, sin, varying, vec3, vec4 } from 'three/tsl';
import { movedFrom } from '../character/materials/moved-from';

const MOST = 160;
/** How fast they fall, in metres a second each second, and how quickly air stops them, per second: it is thick for something so small. */
const [GRAVITY, DRAG] = [9.8, 1.9];
/** For how long the camera's eye is open, in seconds. Something fast is as long in the picture as it flies in that. */
const SHUTTER = 1 / 320;
const LASTS = 0.9;
/** The least half of one's thickness takes up on the screen, in pixels. Thinner ones would come and go between the pixels. */
const LEAST_PIXELS = 0.6;

interface Drop {
  at: Vector3;
  velocity: Vector3;
  /** Half as thick as it is, in metres. */
  radius: number;
  age: number;
  /** How it tumbles, and so when it catches the sun. */
  seed: number;
}

/** Drops of sweat and spit in the air, each a few millimetres of water with the sun in it. */
export class Drops {
  readonly object: Mesh;
  private drops: Drop[] = [];
  private readonly geometry = new InstancedBufferGeometry();
  private readonly placed = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly before = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private readonly flies = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);

  constructor() {
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    for (const name of ['position', 'normal']) this.geometry.setAttribute(name, quad.getAttribute(name));
    this.geometry.setAttribute('aDrop', this.placed);
    this.geometry.setAttribute('aBefore', this.before);
    this.geometry.setAttribute('aFlies', this.flies);
    this.geometry.instanceCount = 0;
    this.object = new Mesh(this.geometry, createDropMaterial());
    this.object.frustumCulled = false;
  }

  add(at: Vector3, velocity: Vector3, radius: number, seed: number): void {
    if (this.drops.length < MOST) this.drops.push({ at: at.clone(), velocity: velocity.clone(), radius, seed, age: 0 });
  }

  clear(): void {
    this.drops = [];
  }

  /** Lets them fly for so many seconds, and has the next picture show them. */
  advance(seconds: number): void {
    this.drops = this.drops.filter(({ at, age }) => at.y > 0 && age < LASTS);
    this.drops.forEach((drop, i) => {
      this.before.setXYZ(i, ...drop.at.toArray());
      drop.age += seconds;
      drop.velocity.y -= GRAVITY * seconds;
      drop.velocity.multiplyScalar(Math.exp(-DRAG * seconds));
      drop.at.addScaledVector(drop.velocity, seconds);
      const { at, velocity, radius, seed, age } = drop;
      this.placed.setXYZW(i, at.x, at.y, at.z, radius);
      this.flies.setXYZW(i, velocity.x * SHUTTER, velocity.y * SHUTTER, velocity.z * SHUTTER, seed + age * 55);
    });
    for (const each of [this.placed, this.before, this.flies]) each.needsUpdate = true;
    this.geometry.instanceCount = this.drops.length;
  }
}

/** The shade a drop lets through, and the sun in it when it is turned the right way. */
const WATER = { dull: [0.42, 0.46, 0.5], sunlit: [3.4, 3.2, 2.9] } as const;

/** Slivers that face the camera, as long as each drop flies while its eye is open. */
function createDropMaterial(): NodeMaterial {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  const [drop, before, flies] = [attribute('aDrop', 'vec4'), attribute('aBefore', 'vec3'), attribute('aFlies', 'vec4')];
  const long = max(length(flies.xyz), 1e-5);
  const along = flies.xyz.div(long);
  const across = normalize(cross(along, cameraPosition.sub(drop.xyz)));
  const corner = positionGeometry.xy;
  const pixel = length(cameraPosition.sub(drop.xyz)).mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y));
  const radius = max(drop.w, pixel.mul(LEAST_PIXELS));
  const shape = along.mul(corner.y.mul(radius.add(long.mul(0.5)))).add(across.mul(corner.x.mul(radius)));
  material.positionNode = movedFrom(before.add(shape), drop.xyz.add(shape));
  const glints = varying(sin(flies.w).mul(0.5).add(0.5).pow(3));
  material.colorNode = mix(vec3(...WATER.dull), vec3(...WATER.sunlit), glints);
  return material;
}
