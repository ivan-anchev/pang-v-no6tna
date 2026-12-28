import { InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, Vector3 } from 'three';
import type { NodeMaterial } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, length, mix, positionGeometry, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
import { cloudAt } from '../clouds';
import { flowingRound, type Paints } from '../../stage/air';
import { StaysOnStage } from '../in-the-air';
import { createSmokeMaterial, type SmokeLook } from './smoke-material';

/** A little smoke that is drawn out lengthwise. */
export interface Wisp {
  at: Vector3;
  velocity: Vector3;
  /** How far it is drawn out each way, in metres. */
  streak: Vector3;
  /** Which way out of the smoke is, for the light. */
  outwards: Vector3;
  /** Half as wide as it was let go, and how much wider it gets, in metres. */
  from: number;
  grows: number;
  age: number;
  life: number;
  /** Which cloud it looks like. */
  seed: number;
  /** How much smoke is in it, as a share of what is usual. */
  smoke: number;
  /** How brightly it glows by itself, from 0 for a wisp that only the sun lights to 1 for one with embers in it. */
  glows: number;
  /** How round its ends are if it is drawn out, from 0 for a point to 1. */
  round: number;
}

/** There is so much smoke in a blow's that it has to be further in front of a man than a breath, or it would still show on his clothes. */
const PAINTS: Paints = { from: 0.6, all: 1.2 };
/** How soon one gets as wide as it does, per second. */
const WIDENS = 2.6;
/** What light embers give the smoke round them. */
const GLOW = [2.6, 1.35, 0.4] as const;
/** How much sooner one thins out than it grows. */
const THINS = 1.35;

/** Draws up to `most` wisps of smoke: from far off they run into each other as threads and folds. */
export class Wisps {
  readonly object: StaysOnStage;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly placed: InstancedBufferAttribute;
  private readonly drawnOut: InstancedBufferAttribute;
  private readonly faded: InstancedBufferAttribute;
  private readonly faces: InstancedBufferAttribute;

  constructor(look: Pick<SmokeLook, 'thick' | 'colour'>, most: number) {
    const perWisp = (numbers: number) => new InstancedBufferAttribute(new Float32Array(most * numbers), numbers);
    [this.placed, this.drawnOut, this.faded, this.faces] = [perWisp(4), perWisp(4), perWisp(3), perWisp(4)];
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    for (const [name, attribute] of [['position', quad.getAttribute('position')], ['normal', quad.getAttribute('normal')], ['aWisp', this.placed], ['aStreak', this.drawnOut], ['aFade', this.faded], ['aFaces', this.faces]] as const) this.geometry.setAttribute(name, attribute);
    this.geometry.instanceCount = 0;
    this.object = new StaysOnStage(this.geometry, createWispMaterial(look));
  }

  show(wisps: readonly Wisp[]): void {
    wisps.forEach(({ at, streak, outwards, from, grows, age, life, seed, smoke, glows, round }, i) => {
      const radius = from + grows * (1 - Math.exp(-WIDENS * age));
      this.placed.setXYZW(i, at.x, at.y, at.z, radius);
      this.drawnOut.setXYZW(i, streak.x, streak.y, streak.z, glows * (1 - age / life) ** 2);
      this.faded.setXYZ(i, age / life, seed, smoke * (from / radius) ** THINS);
      this.faces.setXYZW(i, outwards.x, outwards.y, outwards.z, round);
    });
    for (const attribute of [this.placed, this.drawnOut, this.faded, this.faces]) attribute.needsUpdate = true;
    this.geometry.instanceCount = wisps.length;
  }
}

/** Quads that face the camera, as long as the wisp is drawn out against the eye, each with a cloud that is eaten away from its thinnest parts on as it ages. */
function createWispMaterial({ thick, colour }: Pick<SmokeLook, 'thick' | 'colour'>): NodeMaterial {
  const [wisp, fade] = [attribute('aWisp', 'vec4'), attribute('aFade', 'vec3')];
  const [age, seed, smoke] = [varying(fade.x), fade.y, varying(fade.z)];
  const corner = positionGeometry.xy;
  const centre = cameraViewMatrix.mul(vec4(wisp.xyz, 1));
  const [drawnOut, faces] = [attribute('aStreak', 'vec4'), attribute('aFaces', 'vec4')];
  const streak = cameraViewMatrix.mul(vec4(drawnOut.xyz, 0)).xy;
  const long = length(streak);
  const way = streak.add(vec2(1e-5, 0)).div(long.add(1e-5));
  const across = vec2(way.y.negate(), way.x);
  const reach = way.mul(corner.x.mul(long.add(wisp.w))).add(across.mul(corner.y.mul(wisp.w)));

  const inWidths = varying(vec3(corner.x.mul(long.div(wisp.w).add(1)), corner.y, long.div(wisp.w)));
  const fromMiddle = mix(length(varying(corner)), length(vec2(inWidths.x.abs().sub(inWidths.z).max(0), inWidths.y)), varying(faces.w));

  const { cloud, facing } = cloudAt(corner, seed, fade.x.mul(sin(seed.mul(7.1))).mul(1.2));
  const eaten = age.mul(0.5);
  const ragged = smoothstep(eaten, eaten.add(0.6), cloud.b).mul(cloud.a.mul(0.5).add(0.7)).mul(smoothstep(0.3, 1, fromMiddle).oneMinus());
  const shows = smoothstep(0, 0.008, age).mul(age.oneMinus().pow(1.4));
  const bulges = varying(way).mul(facing.x).add(varying(across).mul(facing.y));
  const outwards = varying(cameraViewMatrix.mul(vec4(faces.xyz, 0)).xyz).add(vec3(bulges, 0).mul(0.7));

  const material = createSmokeMaterial(colour, { depth: ragged.mul(smoke).mul(shows).mul(thick), outwards, shades: 1.05, shows: flowingRound(PAINTS) });
  material.emissiveNode = vec3(...GLOW).mul(varying(drawnOut.w)).mul(ragged);
  material.positionNode = wisp.xyz;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(reach), centre.zw));
  return material;
}
