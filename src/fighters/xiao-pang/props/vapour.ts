import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { MeshBasicNodeMaterial, type NodeMaterial } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, length, modelViewMatrix, positionGeometry, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { createRandom } from '../../../geometry/noise';
import type { Follower, Stance } from '../../../character/following';
import { LIPS, headToCharacter } from '../../../character/head/head-space';
import { valueNoise } from '../../../character/materials/surface';
import { BONE_INDEX } from '../../../character/rig/skeleton';
import { Wind } from './wind';

/** Puffs in the air at once, and how many he lets go each second at a full breath. */
const MOST_PUFFS = 160;
const PUFFS_PER_SECOND = 95;
const BREATH_SPEED = 1.25;
/** How quickly still air stops a puff, per second. */
const DRAG = 3.4;

interface Puff {
  at: Vector3;
  velocity: Vector3;
  age: number;
  life: number;
  seed: number;
}

/**
 * What he breathes out after a draw: thin aerosol that slows, spreads and is gone in about a second. It stays
 * where it was blown until he moves through it.
 */
export class Vapour implements Follower {
  readonly object: Mesh;
  private readonly puffs: Puff[] = [];
  private readonly random = createRandom(23);
  private readonly placed = new InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 4), 4);
  private readonly faded = new InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 2), 2);
  private readonly geometry = new InstancedBufferGeometry();
  private readonly wind = new Wind();
  private due = 0;

  constructor() {
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.geometry.setAttribute('aPuff', this.placed);
    this.geometry.setAttribute('aFade', this.faded);
    this.geometry.instanceCount = 0;
    this.object = new Mesh(this.geometry, createVapourMaterial());
    this.object.frustumCulled = false;
    this.object.renderOrder = 10;
  }

  settle(stance: Stance): void {
    this.puffs.length = 0;
    this.wind.settle(stance);
    this.show();
  }

  advance(seconds: number, stance: Stance): void {
    this.wind.advance(seconds, stance);
    for (const puff of this.puffs) this.drift(puff, seconds);
    this.puffs.splice(0, this.puffs.length, ...this.puffs.filter(({ age, life }) => age < life));
    this.due += seconds * PUFFS_PER_SECOND * stance.pose.mouth[2];
    for (; this.due >= 1; this.due--) if (this.puffs.length < MOST_PUFFS) this.puffs.push(this.breatheOut(stance));
    this.show();
  }

  /** From between his lips, straight ahead of his face and a little down. */
  private breatheOut({ matrices, pose: { mouth: [, , strength] } }: Stance): Puff {
    const head = matrices[BONE_INDEX.head]!;
    const scatter = () => (this.random() - 0.5) * 0.2;
    const direction = new Vector3(0, -0.12, 1).transformDirection(head).add(new Vector3(scatter(), scatter(), scatter())).normalize();
    const velocity = direction.multiplyScalar(BREATH_SPEED * (0.6 + 0.4 * strength) * (0.75 + 0.5 * this.random()));
    return { at: new Vector3(...headToCharacter(LIPS)).applyMatrix4(head), velocity, age: 0, life: 0.7 + 0.6 * this.random(), seed: this.random() * 100 };
  }

  private drift(puff: Puff, seconds: number): void {
    puff.age += seconds;
    puff.velocity.multiplyScalar(Math.exp(-DRAG * seconds));
    this.wind.blow(puff.at, puff.velocity, seconds);
    puff.at.addScaledVector(puff.velocity, seconds);
    // Warm breath rises a little and curls as it goes.
    puff.at.y += 0.06 * seconds;
    puff.at.x += 0.05 * Math.sin(puff.seed + puff.age * 5) * seconds;
    puff.at.z += 0.05 * Math.cos(puff.seed * 1.7 + puff.age * 4) * seconds;
  }

  private show(): void {
    this.puffs.forEach(({ at, age, life, seed }, i) => {
      const radius = 0.006 + 0.085 * (1 - Math.exp(-2.4 * age));
      this.placed.setXYZW(i, at.x, at.y, at.z, radius);
      this.faded.setXY(i, age / life, seed);
    });
    this.placed.needsUpdate = this.faded.needsUpdate = true;
    this.geometry.instanceCount = this.puffs.length;
  }
}

/** Quads that face the camera, each with a wisp of noise that opens up and thins out as it ages. */
function createVapourMaterial(): NodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const [puff, fade] = [attribute('aPuff', 'vec4'), attribute('aFade', 'vec2')];
  const [age, seed] = [varying(fade.x), varying(fade.y)];
  const corner = positionGeometry.xy;
  const centre = modelViewMatrix.mul(vec4(puff.xyz, 1));
  material.positionNode = puff.xyz;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(corner.mul(puff.w)), centre.zw));

  const at = varying(corner);
  const edge = smoothstep(0, 1, length(at)).oneMinus();
  const curl = at.mul(1.6).add(seed);
  const wisp = valueNoise(vec3(curl.mul(1.4), 0)).mul(0.65).add(valueNoise(vec3(curl.mul(3.4).add(age.mul(1.5)), 7)).mul(0.35));
  const thinning = smoothstep(0, 0.06, age).mul(age.oneMinus().pow(1.6));
  material.colorNode = vec4(vec3(0.86, 0.88, 0.9), edge.mul(edge).mul(smoothstep(0.18, 0.85, wisp)).mul(thinning).mul(0.2));
  return material;
}
