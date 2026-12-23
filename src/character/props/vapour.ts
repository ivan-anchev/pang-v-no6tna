import {
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three';
import { createRandom } from '../../geometry/noise';

/** Puffs in the air at once, and how many he lets go each second at a full breath. */
const MOST_PUFFS = 160;
const PUFFS_PER_SECOND = 95;
const BREATH_SPEED = 1.25;
/** How quickly still air stops a puff, per second. */
const DRAG = 3.4;

/** One breath's worth of air: where it leaves his lips, which way, and how strongly, from 0 to 1. */
export interface Breath {
  from: Vector3;
  towards: Vector3;
  strength: number;
}

interface Puff {
  at: Vector3;
  velocity: Vector3;
  age: number;
  life: number;
  seed: number;
}

/**
 * What he breathes out after a draw: thin aerosol that slows, spreads and is gone in about a second. It stays
 * where it was blown, so its positions are in the space he was put in, not the one that moves with him.
 */
export class Vapour {
  readonly object: Mesh;
  private readonly puffs: Puff[] = [];
  private readonly random = createRandom(23);
  private readonly placed = new InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 4), 4);
  private readonly faded = new InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 2), 2);
  private readonly geometry = new InstancedBufferGeometry();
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

  clear(): void {
    this.puffs.length = 0;
    this.show();
  }

  update(deltaSeconds: number, breath: Breath): void {
    for (const puff of this.puffs) this.drift(puff, deltaSeconds);
    this.puffs.splice(0, this.puffs.length, ...this.puffs.filter(({ age, life }) => age < life));
    this.due += deltaSeconds * PUFFS_PER_SECOND * breath.strength;
    for (; this.due >= 1; this.due--) if (this.puffs.length < MOST_PUFFS) this.puffs.push(this.breatheOut(breath));
    this.show();
  }

  private breatheOut({ from, towards, strength }: Breath): Puff {
    const scatter = () => (this.random() - 0.5) * 0.2;
    const direction = towards.clone().add(new Vector3(scatter(), scatter(), scatter())).normalize();
    const velocity = direction.multiplyScalar(BREATH_SPEED * (0.6 + 0.4 * strength) * (0.75 + 0.5 * this.random()));
    return { at: from.clone(), velocity, age: 0, life: 0.7 + 0.6 * this.random(), seed: this.random() * 100 };
  }

  private drift(puff: Puff, seconds: number): void {
    puff.age += seconds;
    puff.velocity.multiplyScalar(Math.exp(-DRAG * seconds));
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

function createVapourMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    vertexShader: `
      attribute vec4 aPuff; // where it is, and its radius
      attribute vec2 aFade; // age from 0 to 1, seed
      varying vec2 vAt;
      varying vec2 vFade;
      void main() {
        vAt = position.xy;
        vFade = aFade;
        vec4 centre = modelViewMatrix * vec4(aPuff.xyz, 1.0);
        centre.xy += position.xy * aPuff.w;
        gl_Position = projectionMatrix * centre;
      }`,
    fragmentShader: `
      varying vec2 vAt;
      varying vec2 vFade;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float edge = 1.0 - smoothstep(0.0, 1.0, length(vAt));
        vec2 at = vAt * 1.6 + vFade.y;
        float wisp = 0.65 * noise(at * 1.4) + 0.35 * noise(at * 3.4 + vFade.x * 1.5);
        float alpha = edge * edge * smoothstep(0.18, 0.85, wisp) * smoothstep(0.0, 0.06, vFade.x) * pow(1.0 - vFade.x, 1.6);
        gl_FragColor = vec4(vec3(0.86, 0.88, 0.9), alpha * 0.2);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
