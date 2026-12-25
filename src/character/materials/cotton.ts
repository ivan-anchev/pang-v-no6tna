import { DoubleSide, type ColorRepresentation } from 'three';
import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { frontFacing, materialColor, mix, normalView, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import { describe } from '../../substance';
import { pixelOf, readCut, ribbing, sewing, type Cut } from './cut';
import { tiltBySlope, valueNoise } from './surface';

export interface CottonLook {
  colour: ColorRepresentation;
  /** Stockinette stitches, or the slanting ridges of a twill. */
  weave: 'jersey' | 'twill';
  /** How much paler it has been washed where it rubs, along its seams and edges, from 0 to 1. */
  washed: number;
  /** How far its seams and ribs stand out, from next to 0 on a thin T-shirt to 1. */
  sewn: number;
  /** How much of the light on its outside comes through it, from 0 to 1: a thin T-shirt's inside is never quite dark. */
  sheer: number;
  sleeveLean: number;
}

/** Threads to a metre, and how steep the relief they make is. */
const WEAVES = { jersey: { across: 1500, down: 1100, steep: 0.22 }, twill: { across: 1700, down: 850, steep: 0.3 } };
/** Pixels up to the first size show every thread; from the second on they run together, in metres. */
const THREADS = { distinct: 0.00012, gone: 0.0004 };

/** Plain cotton cloth, matt and a little worn. `foldDepth` is how deep in a fold a point lies, in metres. */
export function createCottonMaterial({ colour, weave, washed, sewn, sheer, sleeveLean }: CottonLook, foldDepth: Node<'float'>): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: colour, roughness: 0.92, metalness: 0, specularIntensity: 0.35, side: DoubleSide });
  const cut = readCut(sleeveLean);
  const [threads, rib, seams] = [woven(cut, WEAVES[weave], weave), ribbing(cut, sewn), sewing(cut, sewn)];
  // The turned-in edge only shows through its own opening, never through the cloth in front of it.
  material.maskNode = frontFacing.not().and(cut.inside.greaterThan(0.34)).not();
  const rubbed = smoothstep(0.012, 0.001, seams.away).mul(0.6).add(valueNoise(cut.flat.mul(38)).sub(0.5).mul(0.5)).add(smoothstep(0.004, -0.004, foldDepth).mul(0.25));
  const dye = mix(materialColor.rgb, materialColor.rgb.mul(0.72).add(vec3(0.24)), rubbed.mul(washed).clamp(0, 1));
  const worn = rib.groove.mul(0.22).add(seams.groove.mul(0.36)).add(seams.hole.mul(0.22)).add(seams.stitching.mul(-0.12)).oneMinus();
  const open = smoothstep(-0.001, 0.007, foldDepth).mul(0.4).oneMinus().mul(mix(1, 0.4, cut.inside));
  material.colorNode = vec4(dye.mul(threads.shade).mul(worn).mul(mix(1, open, 0.35)), 1);
  material.aoNode = open;
  material.emissiveNode = frontFacing.select(vec3(0), dye.mul(threads.shade).mul(worn).mul(sheer));
  material.normalNode = tiltBySlope(normalView, cut.flat, threads.slope.add(rib.slope.mul(0.8)), seams.relief);
  return describe(material, { kind: 'cloth', colour: materialColor.rgb, sewn: { flat: cut.flat, seam: seams.away, groove: rib.groove } });
}

function woven({ flat, across, down }: Cut, { across: columns, down: rows, steep }: (typeof WEAVES)['jersey'], weave: CottonLook['weave']) {
  const near = smoothstep(THREADS.distinct, THREADS.gone, pixelOf(flat)).oneMinus();
  const [side, along] = [flat.dot(across).add(flat.z).mul(columns * 2 * Math.PI), flat.dot(down).mul(rows * 2 * Math.PI)];
  const ridge = weave === 'twill' ? side.add(along) : side;
  const slub = valueNoise(flat.mul(vec3(900, 160, 900))).sub(0.5);
  return {
    shade: sin(ridge).mul(near).mul(0.07).add(slub.mul(0.045)).add(1),
    slope: across.mul(sin(ridge.add(Math.PI / 2))).add(down.mul(sin(along)).mul(0.6)).mul(near).mul(steep),
  };
}
