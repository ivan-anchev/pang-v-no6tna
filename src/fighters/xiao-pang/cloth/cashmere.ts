import { Color, DoubleSide, type Texture } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  abs, clamp, color, diffuseColor, dot, float, frontFacing, fwidth, length, materialColor, max, mix, normalView,
  positionViewDirection, sin, smoothstep, step, vec2, vec3, vec4,
} from 'three/tsl';
import { SLEEVE_LEAN } from '../outfit/patterns';
import { readCut, ribbing, sewing, type Cut } from '../../../character/materials/cut';
import { creasing, type Hang } from '../../../character/materials/creases';
import { threadsOf } from '../../../character/materials/fabric';
import { reflected } from '../../../character/materials/lighting';
import { tiltBySlope, valueNoise } from '../../../character/materials/surface';

/** A warm brown with purple in it. The key lamp is warm and the light round him cool, so the shadows bring the purple out. */
const CASHMERE_COLOUR = new Color(0x5f4d4d);
const FUZZ_COLOUR = new Color(0xbda69f);
const NAP_COLOUR = new Color(0x8d7774);

/** How sharp creases are in so thick a knit, against thin cloth's 1. */
const PLUMP = 0.5;

const ZIP_TEETH_PER_METRE = 3400;

/** Makes the material for cloth that hangs as `hang` says. */
export type CashmereMaker = (hang: Hang) => MeshPhysicalNodeMaterial;

/** Matte knit wool: no shine, light wrapping softly round folds, and a halo of fibre at grazing angles. */
export function createCashmereMaterial(scan: Texture, hang: Hang): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: CASHMERE_COLOUR, roughness: 1, metalness: 0, specularIntensity: 0.25, side: DoubleSide });
  const cut = readCut(SLEEVE_LEAN);
  const yarn = knitted(scan, cut);
  const creases = creasing(hang, cut);
  const rib = ribbing(cut);
  const seams = sewing(cut);
  const zip = zipper(cut);

  // The folded-in edge only shows through its own opening, never through the cloth in front of it.
  material.maskNode = frontFacing.not().and(cut.inside.greaterThan(0.34)).or(cut.parted.greaterThan(0)).not();
  const wool = materialColor.rgb
    .mul(yarn.shade)
    .mul(rib.groove.mul(0.38).add(seams.groove.mul(0.42)).add(seams.hole.mul(0.3)).add(seams.stitching.mul(-0.22)).oneMinus())
    .mul(mix(1, 0.35, cut.inside));
  material.colorNode = vec4(mix(mix(wool, vec3(0.1, 0.075, 0.082), zip.tape), zip.metal, zip.tooth), 1);

  // The nap stands over the stitches, so its halo follows the cloth and not each of them.
  const fuzz = zip.tape.oneMinus().mul(clamp(abs(dot(normalView, positionViewDirection)), 0, 1).oneMinus().pow(2.6));
  material.normalNode = tiltBySlope(normalView, cut.flat, yarn.slope.add(rib.slope).add(creases.slope.mul(PLUMP)), seams.relief);
  material.setupLightingModel = () => new WoolLighting(fuzz, hang.foldDepth.add(creases.depth.mul(0.008)), cut);
  return material;
}

/** Height the nap stands over the knit, in metres. */
const NAP = 0.0021;

/**
 * One layer of the fibres that stand off the yarn, `level` of the way out, seen where the cloth turns away and
 * they line up against what is behind him. See-through, because a fibre is far finer than a pixel.
 */
export function createNapMaterial(level: number): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: NAP_COLOUR, roughness: 1, metalness: 0, specularIntensity: 0, transparent: true, depthWrite: false });
  const { flat, inside, parted } = readCut(SLEEVE_LEAN);
  // Fibres lie every way, longer than they are thick; from far off only how many there are can be seen.
  const fibre = valueNoise(flat.mul(vec3(2600, 900, 1700))).mul(valueNoise(flat.mul(vec3(800, 2300, 1300)).add(17)));
  const distinct = smoothstep(0.0003, 0.0012, length(fwidth(flat))).oneMinus();
  const tufts = smoothstep(0.3, 0.7, valueNoise(flat.mul(140))).mul(0.7).add(0.45);
  const strands = mix(float(0.45), smoothstep(mix(0.18, 0.34, level), 0.62, fibre).mul(1.5), distinct);
  const edgeOn = smoothstep(0.62, 0.12, abs(dot(normalView, positionViewDirection)));
  material.opacityNode = clamp(strands.mul(tufts).mul(edgeOn).mul(mix(0.42, 0.13, level)), 0, 1);
  material.maskNode = edgeOn.greaterThan(0.02).and(inside.lessThan(0.1)).and(parted.lessThan(0)).and(frontFacing);
  return material;
}

/** How far out that layer stands, in metres. */
export const napHeight = (level: number): number => level * NAP;

/** Stitches under a nap, which clumps into tufts and lies a little darker here and lighter there. */
function knitted(scan: Texture, cut: Cut) {
  const threads = threadsOf(scan, cut);
  const [cloud, lumps] = [valueNoise(cut.flat.mul(26)).toVar(), valueNoise(cut.flat.mul(170)).toVar()];
  const clump = vec2(lumps, cloud).sub(0.5);
  return {
    shade: threads.shade.mul(cloud.sub(0.5).mul(0.12).add(lumps.sub(0.5).mul(0.08)).add(1)),
    slope: threads.slope.mul(0.75).sub(cut.across.mul(clump.x).add(cut.down.mul(clump.y)).mul(0.14)),
  };
}

/** A woven tape either side of a row of metal teeth. */
function zipper({ zip, flat }: Cut) {
  const from = abs(zip);
  const bite = smoothstep(-0.35, 0.35, sin(flat.y.mul(ZIP_TEETH_PER_METRE).add(step(0, zip).mul(Math.PI))));
  return {
    tape: smoothstep(0.0064, 0.0072, from).oneMinus(),
    tooth: smoothstep(0.0023, 0.0029, from).oneMinus(),
    metal: mix(vec3(0.05), vec3(0.3, 0.29, 0.28), bite),
  };
}

/** Light sinks into the nap and comes back out past the shadow line. */
class WoolLighting extends PhysicalLightingModel {
  constructor(private readonly fuzz: Node<'float'>, private readonly foldDepth: Node<'float'>, private readonly cut: Cut) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const toLight = input.lightDirection as Node<'vec3'>;
    const facing = dot(normalView, toLight);
    const lit = clamp(facing.add(0.18).div(1.18), 0, 1);
    const wool = diffuseColor.rgb.mul(lit).mul(lit).mul(1.12);
    const behind = clamp(dot(positionViewDirection, toLight).negate(), 0, 1).mul(0.5).add(0.5);
    const halo = color(FUZZ_COLOUR).mul(this.fuzz).mul(clamp(facing.add(0.45), 0, 1)).mul(behind).mul(0.5);
    reflected(input).directDiffuse.addAssign((input.lightColor as Node<'vec3'>).mul(wool.add(halo)).mul(1 / Math.PI));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { directDiffuse, indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const inFold = smoothstep(-0.001, 0.0075, this.foldDepth).mul(0.36).oneMinus();
    const open = inFold.mul(this.cut.inside.mul(-0.6).add(1));
    indirectDiffuse.mulAssign(open);
    indirectDiffuse.addAssign(indirectDiffuse.div(max(diffuseColor.rgb, 0.02)).mul(color(FUZZ_COLOUR)).mul(this.fuzz).mul(0.3));
    directDiffuse.mulAssign(mix(1, open, 0.35));
    indirectSpecular.mulAssign(open.mul(0.15));
  }
}
