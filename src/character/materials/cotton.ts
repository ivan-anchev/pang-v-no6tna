import { DoubleSide, type ColorRepresentation } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type NodeBuilder } from 'three/webgpu';
import { frontFacing, materialColor, mix, normalView, smoothstep, vec3, vec4 } from 'three/tsl';
import { readCut, ribbing, sewing } from './cut';
import { creasing, lightBetweenFolds, type Hang } from './creases';
import { threadsOf, type Fabric } from './fabric';
import { reflected, untinted } from './lighting';
import { tiltBySlope, valueNoise } from './surface';

/** How steep creases stay in washed cotton, against cloth that would hold every one of them. */
const CREASED = 0.5;

export interface CottonLook {
  colour: ColorRepresentation;
  /** How much its threads stand out, 1 as they were scanned. */
  coarse: number;
  /** How much paler it has been washed where it rubs, along its seams and edges, from 0 to 1. */
  washed: number;
  /** How far its seams and ribs stand out, from next to 0 on a thin T-shirt to 1. */
  sewn: number;
  /** How much of the light on its outside comes through it, from 0 to 1: a thin T-shirt's inside is never quite dark. */
  sheer: number;
  sleeveLean: number;
}

/** Plain cotton cloth, matt and a little worn, sewn from a real one. */
export function createCottonMaterial({ scan, creases: relief }: Fabric, { colour, coarse, washed, sewn, sheer, sleeveLean }: CottonLook, hang: Hang): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: colour, roughness: 0.92, metalness: 0, specularIntensity: 0.12, side: DoubleSide });
  const cut = readCut(sleeveLean);
  const { foldDepth } = hang;
  const creases = creasing(relief, hang, cut);
  const [threads, rib, seams] = [threadsOf(scan, cut), ribbing(cut, sewn), sewing(cut, sewn)];
  // The turned-in edge only shows through its own opening, never through the cloth in front of it.
  material.maskNode = frontFacing.not().and(cut.inside.greaterThan(0.34)).not();
  const rubbed = smoothstep(0.012, 0.001, seams.away).mul(0.6).add(valueNoise(cut.flat.mul(38)).sub(0.5).mul(0.5)).add(smoothstep(0.004, -0.004, foldDepth).mul(0.25));
  const dye = mix(materialColor.rgb, materialColor.rgb.mul(0.72).add(vec3(0.24)), rubbed.mul(washed).clamp(0, 1));
  const threadShade = threads.shade.sub(1).mul(coarse).add(1);
  const worn = rib.groove.mul(0.22).add(seams.groove.mul(0.36)).add(seams.hole.mul(0.22)).add(seams.stitching.mul(-0.12)).oneMinus();
  const open = lightBetweenFolds(foldDepth).mul(creases.depth.mul(0.9).oneMinus().clamp(0.4, 1)).mul(mix(1, 0.4, cut.inside));
  material.colorNode = vec4(dye.mul(threadShade).mul(worn).mul(mix(1, open, 0.35)), 1);
  material.aoNode = open;
  material.emissiveNode = frontFacing.select(vec3(0), dye.mul(threadShade).mul(worn).mul(open).mul(sheer));
  material.setupLightingModel = () => new CottonLighting();
  material.normalNode = tiltBySlope(normalView, cut.flat, threads.slope.mul(coarse).add(rib.slope.mul(0.8)).add(creases.slope.mul(CREASED)), seams.relief);
  return material;
}

/** Folds light each other, and dyed cloth would come out of it glowing in its own colour. */
class CottonLighting extends PhysicalLightingModel {
  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { indirectDiffuse } = reflected(builder.context);
    indirectDiffuse.assign(mix(indirectDiffuse, untinted(indirectDiffuse), 0.8));
  }
}
