import { AddEquation, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, type Vector3 } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cross, float, length, max, mix, normalize, positionGeometry, screenSize, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
import { FLYING, unhidden } from '../stage/air';
import { StaysOnStage } from './in-the-air';

/** The least half of one's thickness takes up on the screen, in pixels. A finer one is drawn that thick and as much fainter, or it would come and go between the pixels. */
const LEAST_PIXELS = 0.7;
/** How much fainter: 2 for as little of it as there is, less for what shines. */
const FAINTER = 1;

/** One spot of a sliver, for whoever says what it is made of. */
export interface Spot {
  /** Which way the surface faces there, as the camera sees it. */
  facing: Node<'vec3'>;
  /** Half its thickness, in pixels. */
  pixels: Node<'float'>;
  /** How far along it the spot is, from 0 to 1, and how many times as long as thick it is. */
  along: Node<'float'>;
  slender: Node<'float'>;
  /** What the sliver has been told about itself. */
  own: Node<'vec4'>;
}

/** Many thin round things in the air, each from one point to another, drawn without a jagged edge. */
export class Slivers extends StaysOnStage {
  private readonly from: InstancedBufferAttribute;
  private readonly along: InstancedBufferAttribute;
  private readonly own: InstancedBufferAttribute;

  /** `look` gives the light that comes off a spot, and how much it hides of what is behind it. */
  constructor(most: number, look: (spot: Spot) => Node<'vec4'>) {
    const geometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(2, 2);
    geometry.setIndex(quad.getIndex());
    for (const name of ['position', 'normal']) geometry.setAttribute(name, quad.getAttribute(name));
    const [from, along, own] = Array.from({ length: 3 }, () => new InstancedBufferAttribute(new Float32Array(most * 4), 4)) as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    geometry.setAttribute('aFrom', from).setAttribute('aAlong', along).setAttribute('aOwn', own);
    geometry.instanceCount = 0;
    super(geometry, createSliverMaterial(look), FLYING);
    [this.from, this.along, this.own] = [from, along, own];
  }

  /** Puts one from `from` as far as `along` goes, half as thick as `radius` at its ends and `waist` times that between them. */
  put(i: number, from: Vector3, along: Vector3, { radius, waist, own }: { radius: number; waist: number; own: readonly [number, number, number, number] }): void {
    this.from.setXYZW(i, from.x, from.y, from.z, radius);
    this.along.setXYZW(i, along.x, along.y, along.z, waist);
    this.own.setXYZW(i, ...own);
  }

  /** Has the next picture show the first `count` of them. */
  show(count: number): void {
    (this.geometry as InstancedBufferGeometry).instanceCount = count;
    for (const each of [this.from, this.along, this.own]) {
      each.clearUpdateRanges();
      each.addUpdateRange(0, count * 4);
      each.needsUpdate = true;
    }
  }
}

function createSliverMaterial(look: (spot: Spot) => Node<'vec4'>): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false });
  // The light it gives off comes on top of what it lets through.
  Object.assign(material, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const [from, along, own] = [attribute('aFrom', 'vec4'), attribute('aAlong', 'vec4'), attribute('aOwn', 'vec4')];
  const long = length(along.xyz);
  const towards = normalize(along.xyz.add(vec3(0, 1e-6, 0)));
  const across = normalize(cross(towards, cameraPosition.sub(from.xyz)));
  const pixel = length(cameraPosition.sub(from.xyz)).mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y));
  const radius = max(from.w, pixel.mul(LEAST_PIXELS));
  const reach = radius.add(pixel);
  const corner = positionGeometry.xy;
  const [aside, ahead] = [corner.x.mul(reach), mix(reach.negate(), long.add(reach), corner.y.mul(0.5).add(0.5))];
  material.positionNode = from.xyz.add(across.mul(aside)).add(towards.mul(ahead));

  const [at, size] = [varying(vec2(aside, ahead)), varying(vec4(radius, long, along.w, pixel))];
  const [sideways, upwards] = [varying(cameraViewMatrix.transformDirection(across)), varying(cameraViewMatrix.transformDirection(towards))];
  const told = varying(own);
  const fainter = varying(from.w.div(radius).pow(FAINTER));
  material.colorNode = Fn(() => {
    const nearest = at.y.clamp(0, size.y);
    const share = nearest.div(size.y.max(1e-6));
    const waist = mix(float(1), size.z, sin(share.mul(Math.PI)).max(0));
    const thick = size.x.mul(waist);
    const off = vec2(at.x, at.y.sub(nearest));
    const covered = smoothstep(size.w.mul(0.6), size.w.mul(-0.6), length(off).sub(thick));
    const out = off.div(thick.max(1e-6));
    const flat = sideways.mul(out.x).add(upwards.mul(out.y)).xy;
    const facing = vec3(flat, float(1).sub(flat.dot(flat)).max(0).sqrt());
    return look({ facing, pixels: thick.div(size.w), along: share, slender: size.y.div(size.x), own: told }).mul(covered).mul(fainter).mul(waist.min(1)).mul(unhidden());
  })();
  return material;
}
