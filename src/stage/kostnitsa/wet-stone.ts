import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, type Object3D } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { float, mix, normalWorld, positionWorld, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { valueNoise } from '../../character/materials/surface';
import { PILLAR } from './pillar';

/** Where on the pillar it gets wet, along the stage and up from the floor of the fight, and how far round that, in metres. */
const HIT = { along: 2.47, up: 0.8, round: 0.085 };
/** How far it runs from there, down the stone, over the one it stands on and onto the floor, in metres. */
const RUNS = 2.3;
/** How much further its quickest runs have got than its slowest, in metres, and how much they part from each other, from 0 on. */
const [FINGERS, PARTS] = [0.4, 1.9];
/** How wide it is either side of its middle, by how far it has run: down the pillar, spread out on the flat, together again over the edge, and spread out on the floor. */
const WIDTHS = [[0, 0.1], [0.5, 0.17], [0.95, 0.3], [1.45, 0.24], [1.62, 0.28], [1.9, 0.52]] as const;
/** How much of its light a wet stone keeps to itself, and how much of the sky it throws back. */
const [DARKENS, SHINES] = [0.7, [0.008, 0.009, 0.011]] as const;
/** What of the stones can get wet: everything within so many metres. */
const NEAR = { left: 2.0, right: 3.0, top: 1.1, back: -10.3 };
/** The piece of the floor before the pillar that it runs out on, in metres. */
const POOL = { wide: 1.5, deep: 0.95 };

/** Stone that gets wet and stays so. */
export interface WetStone {
  object: Object3D;
  /** Shows it as wet as that, from 0, dry, to 1. */
  wet: (share: number) => void;
}

/** A layer of water over the pillar, the stone it stands on and the floor in front of that. Dry, it isn't drawn at all. */
export function createWetStone(monument: Mesh): WetStone {
  const share = uniform(0);
  const material = createWater(share);
  const layers = [new Mesh(facesNearPillar(monument.geometry), material), new Mesh(layPool(), material)];
  // Its shader is built with all the others, wherever the camera looks by then. Left to when it first gets wet, the picture stands still for that.
  for (const layer of layers) layer.frustumCulled = false;
  const object = new Group().add(...layers);
  return {
    object,
    wet: (now) => {
      share.value = now;
      object.visible = now > 0;
    },
  };
}

function createWater(share: Node<'float'>): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  // The light it gives off comes on top of what it lets through.
  Object.assign(material, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const isWet = wetness(share);
  material.colorNode = vec4(vec3(...SHINES), DARKENS).mul(isWet);
  return material;
}

/** How wet the stone is here, from 0 to 1. */
function wetness(share: Node<'float'>): Node<'float'> {
  const from = positionWorld.sub(vec3(HIT.along, HIT.up, PILLAR.face(HIT.along)));
  const onFlat = vec2(from.x, from.z);
  const [aside, out] = [onFlat.dot(vec2(...PILLAR.across)), onFlat.dot(vec2(...PILLAR.out))];
  // Water runs down the stone, out over the next one, down that and out again, so this is how far it has come wherever it is.
  const run = out.max(0).sub(from.y);
  // Down a face it parts into runs. On the flat it goes every way alike.
  const isFlat = smoothstep(0.02, 0.1, out).mul(smoothstep(-0.02, 0.02, normalWorld.y.sub(0.7)));
  const wanders = aside.add(valueNoise(vec3(aside.mul(9), run.mul(7), 5)).sub(0.5).mul(0.05));
  const runs = valueNoise(vec3(wanders.mul(34), run.mul(mix(float(1.7), float(12), isFlat)), 3)).mul(0.7).add(valueNoise(vec3(wanders.mul(85), run.mul(mix(float(4), float(30), isFlat)), 7)).mul(0.3)).sub(0.5);
  const spreads = share.mul(3).min(1).sqrt();
  const within = float(0.75).sub(wanders.div(widthAt(run).mul(spreads).max(0.01)).pow2()).add(runs.mul(PARTS));
  const fingers = valueNoise(vec3(wanders.mul(30), 0.5, 11)).mul(FINGERS);
  const reached = share.mul(RUNS + FINGERS).sub(fingers).sub(run);
  const ran = smoothstep(0, 0.22, within).mul(smoothstep(0, 0.03, reached)).mul(smoothstep(-0.04, 0.03, run));
  const hit = vec2(aside, from.y.mul(1.2)).length().div(spreads.mul(HIT.round).max(0.001));
  return ran.max(smoothstep(0, 0.25, float(1).sub(hit).add(runs)).mul(smoothstep(0.1, 0.05, out)));
}

function widthAt(run: Node<'float'>): Node<'float'> {
  const [[, first], ...rest] = WIDTHS;
  return rest.reduce<{ width: Node<'float'>; from: number; was: number }>(
    ({ width, from, was }, [to, wide]) => ({ width: width.add(smoothstep(from, to, run).mul(wide - was)), from: to, was: wide }),
    { width: float(first), from: 0, was: first },
  ).width;
}

/** The faces of the stones near the pillar, just where they are. */
function facesNearPillar(stones: BufferGeometry): BufferGeometry {
  const [places, corners] = [stones.getAttribute('position'), stones.getIndex()!];
  const isNear = (i: number) => {
    const [x, y, z] = [places.getX(i), places.getY(i), places.getZ(i)];
    return x > NEAR.left && x < NEAR.right && y < NEAR.top && z > NEAR.back;
  };
  const kept: number[] = [];
  for (let i = 0; i < corners.count; i += 3) {
    const face = [corners.getX(i), corners.getX(i + 1), corners.getX(i + 2)];
    if (face.some(isNear)) kept.push(...face);
  }
  const faces = new BufferGeometry();
  for (const name of ['position', 'normal']) faces.setAttribute(name, stones.getAttribute(name));
  return faces.setIndex(new BufferAttribute(new Uint32Array(kept), 1));
}

/** Flat on the floor, up to the stone in front of the pillar. */
const layPool = (): BufferGeometry => new PlaneGeometry(POOL.wide, POOL.deep).rotateX(-Math.PI / 2).translate(HIT.along, 0, PILLAR.edge(HIT.along) + POOL.deep / 2 - 0.15);
