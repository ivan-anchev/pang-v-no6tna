import { Color, DoubleSide, type Texture } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  abs, atan, attribute, clamp, color, cos, cross, dFdx, dFdy, diffuseColor, dot, float, frontFacing, length, materialColor, max, mix, normalView,
  normalize, positionViewDirection, sign, sin, smoothstep, sqrt, step, vec2, vec3, vec4,
} from 'three/tsl';
import { SLEEVE_LEAN } from '../outfit/patterns';
import { reflected } from './lighting';
import { reliefHeight, tiltBySlope, triplanar, valueNoise } from './surface';
import { KNIT } from './textures';

/** Dusty mauve-brown, between purple and brown. */
const CASHMERE_COLOUR = new Color(0x665359);
const FUZZ_COLOUR = color(0xbea5a3);

const RIBS_ROUND = 58;
const ZIP_TEETH_PER_METRE = 3400;

/** Makes the material for a surface that knows how deep in a fold each point lies. */
export type CashmereMaker = (foldDepth: Node<'float'>) => MeshPhysicalNodeMaterial;

/** Matte knit wool: no shine, light wrapping softly round folds, and a halo of fibre at grazing angles. `foldDepth` is how deep in a fold a point lies, in metres. */
export function createCashmereMaterial(knit: Texture, foldDepth: Node<'float'>): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: CASHMERE_COLOUR, roughness: 1, metalness: 0, specularIntensity: 0.25, side: DoubleSide });
  const cut = readCut();
  const yarn = knitted(knit, cut);
  const rib = ribbing(cut);
  const seams = sewing(cut);
  const zip = zipper(cut);

  // The folded-in edge only shows through its own opening, never through the cloth in front of it.
  material.maskNode = frontFacing.not().and(cut.inside.greaterThan(0.34)).or(cut.parted.greaterThan(0)).not();
  const wool = materialColor.rgb
    .mul(yarn.shade)
    .mul(rib.groove.mul(0.38).add(seams.groove.mul(0.5)).add(seams.stitching.mul(0.12)).oneMinus())
    .mul(mix(1, 0.35, cut.inside))
    // Little light finds its way inside.
    .mul(frontFacing.select(float(1), float(0.35)));
  material.colorNode = vec4(mix(mix(wool, vec3(0.1, 0.075, 0.082), zip.tape), zip.metal, zip.tooth), 1);

  // The nap stands over the stitches, so its halo follows the cloth and not each of them.
  const fuzz = zip.tape.oneMinus().mul(clamp(abs(dot(normalView, positionViewDirection)), 0, 1).oneMinus().pow(2.6));
  material.normalNode = tiltBySlope(normalView, cut.flat, yarn.slope.add(rib.slope));
  material.setupLightingModel = () => new WoolLighting(fuzz, foldDepth, cut);
  return material;
}

/** Where a point lies on the garment as it was cut out, before it was draped. */
interface Cut {
  flat: Node<'vec3'>;
  /** Across the knit's columns, and down along them. */
  across: Node<'vec3'>;
  down: Node<'vec3'>;
  /** Signed distance to the nearest seam. */
  seam: Node<'float'>;
  rib: Node<'float'>;
  /** Which way round a cuff or a hem the point is. */
  round: Node<'float'>;
  /** How far inside the garment the turned-in edge has got, from 0 to 1. */
  inside: Node<'float'>;
  /** Distance across from the middle of the zip, and into the opening above it. */
  zip: Node<'float'>;
  parted: Node<'float'>;
}

function readCut(): Cut {
  const [cloth, finish, rib, zip] = [attribute('aCloth', 'vec4'), attribute('aFinish', 'vec3'), attribute('aRib', 'vec2'), attribute('aZip', 'vec2')];
  // Knit runs down each panel: straight down the body and legs, along the arm on sleeves.
  const sleeve = abs(cloth.w).greaterThan(SLEEVE_LEAN / 2).select(sign(cloth.w).mul(SLEEVE_LEAN), float(0));
  const down = vec3(sleeve, sqrt(sleeve.mul(sleeve).oneMinus()).negate(), 0);
  return {
    flat: cloth.xyz, across: vec3(down.y.negate(), down.x, 0), down,
    seam: finish.x, rib: finish.y, round: atan(rib.y, rib.x), inside: finish.z, zip: zip.x, parted: zip.y,
  };
}

function knitted(knit: Texture, { flat, across, down }: Cut) {
  // Which way the cloth faced before it was draped: a fold turns the cloth, but not the stitches in it.
  const facing = normalize(cross(dFdx(flat), dFdy(flat)));
  const onPanel = (v: Node<'vec3'>) => vec3(dot(v, across), dot(v, down), v.z);
  const panel = onPanel(flat).div(KNIT.tile);
  const relief = triplanar(knit, panel, onPanel(facing), 6);
  const { x: side, y: top, z: front, weights } = relief;
  const cloud = valueNoise(flat.mul(90)).mul(0.6).add(valueNoise(flat.mul(260)).mul(0.4));
  const heather = valueNoise(panel.mul(vec3(9, 2.2, 9)));
  const clump = vec2(valueNoise(flat.mul(160)), valueNoise(flat.mul(160).add(31))).sub(0.5);
  const slope = across.mul(top.r.sub(0.5).mul(weights.y).add(front.r.sub(0.5).mul(weights.z)))
    .add(down.mul(side.g.sub(0.5).mul(weights.x).add(front.g.sub(0.5).mul(weights.z))))
    .add(vec3(0, 0, 1).mul(side.r.sub(0.5).mul(weights.x).add(top.g.sub(0.5).mul(weights.y))));
  return {
    shade: cloud.mul(0.12).add(0.94).mul(heather.mul(0.12).add(0.94)).mul(reliefHeight(relief).mul(0.56).add(0.66)),
    slope: slope.mul(1.5).sub(across.mul(clump.x).add(down.mul(clump.y)).mul(0.14)),
  };
}

function ribbing({ rib, round, across }: Cut) {
  const turn = round.mul(RIBS_ROUND);
  return {
    groove: rib.mul(smoothstep(-0.9, 0.1, cos(turn)).oneMinus()),
    slope: across.mul(sin(turn).mul(-0.42).mul(rib)),
  };
}

function sewing({ seam, rib, flat }: Cut) {
  // Signed distance crosses zero cleanly on a seam; where the nearest seam changes it jumps, faster than distance can.
  const pixel = length(vec2(length(dFdx(flat)), length(dFdy(flat))));
  const jump = length(vec2(dFdx(seam), dFdy(seam))).div(max(pixel, 1e-6));
  const from = abs(seam).add(smoothstep(1.7, 2.4, jump));
  return {
    groove: smoothstep(0.0004, 0.0022, from).oneMinus(),
    stitching: smoothstep(0.0004, 0.0011, abs(from.sub(0.0052))).oneMinus().mul(rib.oneMinus()),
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
    const halo = FUZZ_COLOUR.mul(this.fuzz).mul(clamp(facing.add(0.45), 0, 1)).mul(behind).mul(0.5);
    reflected(input).directDiffuse.addAssign((input.lightColor as Node<'vec3'>).mul(wool.add(halo)).mul(1 / Math.PI));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { directDiffuse, indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const inFold = smoothstep(-0.001, 0.0075, this.foldDepth).mul(0.62).oneMinus();
    const open = inFold.mul(this.cut.inside.mul(-0.6).add(1));
    indirectDiffuse.mulAssign(open);
    indirectDiffuse.addAssign(indirectDiffuse.div(max(diffuseColor.rgb, 0.02)).mul(FUZZ_COLOUR).mul(this.fuzz).mul(0.3));
    directDiffuse.mulAssign(mix(1, open, 0.6));
    indirectSpecular.mulAssign(open.mul(0.15));
  }
}
