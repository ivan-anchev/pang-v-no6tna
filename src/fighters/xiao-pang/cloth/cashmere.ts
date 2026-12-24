import { Color, DoubleSide, type Texture } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  abs, atan, attribute, clamp, color, cos, cross, dFdx, dFdy, diffuseColor, dot, float, frontFacing, fwidth, length, materialColor, max, mix, normalView,
  normalize, positionViewDirection, sign, sin, smoothstep, sqrt, step, vec2, vec3, vec4,
} from 'three/tsl';
import { SLEEVE_LEAN } from '../outfit/patterns';
import { reflected } from '../../../character/materials/lighting';
import { reliefHeight, tiltBySlope, triplanar, valueNoise } from '../../../character/materials/surface';
import { KNIT } from '../../../character/materials/textures';

/** A warm brown with purple in it. The key lamp is warm and the light round him cool, so the shadows bring the purple out. */
const CASHMERE_COLOUR = new Color(0x5f4d4d);
const FUZZ_COLOUR = new Color(0xbda69f);
const NAP_COLOUR = new Color(0x8d7774);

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
    .mul(rib.groove.mul(0.38).add(seams.groove.mul(0.42)).add(seams.hole.mul(0.3)).add(seams.stitching.mul(-0.22)).oneMinus())
    .mul(mix(1, 0.35, cut.inside));
  material.colorNode = vec4(mix(mix(wool, vec3(0.1, 0.075, 0.082), zip.tape), zip.metal, zip.tooth), 1);

  // The nap stands over the stitches, so its halo follows the cloth and not each of them.
  const fuzz = zip.tape.oneMinus().mul(clamp(abs(dot(normalView, positionViewDirection)), 0, 1).oneMinus().pow(2.6));
  material.normalNode = tiltBySlope(normalView, cut.flat, yarn.slope.add(rib.slope), seams.relief);
  material.setupLightingModel = () => new WoolLighting(fuzz, foldDepth, cut);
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
  const { flat, inside, parted } = readCut();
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

/** How much cloth one pixel covers, in metres. */
const pixelOf = (flat: Node<'vec3'>) => length(vec2(length(dFdx(flat)), length(dFdy(flat))));

/** Pixels as small as the first show every stitch; from the second on only the nap is seen, smooth and matt. */
const STITCHES = { distinct: 0.0002, gone: 0.0005 };
/** What the relief map's height comes to over a whole tile. */
const LEVEL = 0.5;

/** Stitches from close by, under a nap that hides them from further off. */
function knitted(knit: Texture, { flat, across, down }: Cut) {
  // Which way the cloth faced before it was draped: a fold turns the cloth, but not the stitches in it.
  const facing = normalize(cross(dFdx(flat), dFdy(flat)));
  const onPanel = (v: Node<'vec3'>) => vec3(dot(v, across), dot(v, down), v.z);
  const panel = onPanel(flat).div(KNIT.tile);
  const relief = triplanar(knit, panel, onPanel(facing), 6);
  const { x: side, y: top, z: front, weights } = relief;
  const pixel = pixelOf(flat).toVar();
  const [cloud, lumps] = [valueNoise(flat.mul(120)).toVar(), valueNoise(flat.mul(190)).toVar()];
  const near = smoothstep(STITCHES.distinct, STITCHES.gone, pixel).oneMinus().toVar();
  // The nap felts into tufts, the size of what is still seen of it across a room.
  const tufts = valueNoise(flat.mul(vec3(520, 430, 520))).sub(0.5).mul(smoothstep(0.0006, 0.0016, pixel).oneMinus()).toVar();
  const clump = vec2(lumps, cloud).sub(0.5);
  const slope = across.mul(top.r.sub(0.5).mul(weights.y).add(front.r.sub(0.5).mul(weights.z)))
    .add(down.mul(side.g.sub(0.5).mul(weights.x).add(front.g.sub(0.5).mul(weights.z))))
    .add(vec3(0, 0, 1).mul(side.r.sub(0.5).mul(weights.x).add(top.g.sub(0.5).mul(weights.y))));
  return {
    shade: cloud.add(lumps).mul(0.06).add(0.94).mul(tufts.mul(0.13).add(1)).mul(mix(LEVEL, reliefHeight(relief), near).mul(0.56).add(0.71)),
    slope: slope.mul(near).mul(1.5).sub(across.mul(clump.x).add(down.mul(clump.y)).mul(0.14)),
  };
}

function ribbing({ rib, round, across }: Cut) {
  const turn = round.mul(RIBS_ROUND);
  return {
    groove: rib.mul(smoothstep(-0.9, 0.1, cos(turn)).oneMinus()),
    slope: across.mul(sin(turn).mul(-0.42).mul(rib)),
  };
}

/** The two sides of a seam pull down into it, and a row of stitches holds each of them flat a little further out. */
const SEAM = { depth: 0.0013, width: 0.0017, plump: 0.0007, topstitch: 0.0062, stitch: 0.0036 };

function sewing({ seam, rib, flat }: Cut) {
  // Signed distance crosses zero cleanly on a seam; where the nearest seam changes it jumps, faster than distance can.
  const [stepX, stepY] = [dFdx(seam), dFdy(seam)];
  const pixel = pixelOf(flat);
  const jump = smoothstep(1.2, 1.5, length(vec2(stepX, stepY)).div(max(pixel, 1e-6)));
  const from = abs(seam).add(jump);
  // Further off than a stitch is long, single stitches would only flicker.
  const near = smoothstep(0.0018, 0.0007, pixel).mul(rib.oneMinus());

  const bump = (at: number, width: number) => {
    const off = from.sub(at).div(width);
    const height = off.mul(off).negate().exp();
    return { height, slope: height.mul(off).mul(-2 / width) };
  };
  const [groove, plump, held] = [bump(0, SEAM.width), bump(0.0036, 0.0018), bump(SEAM.topstitch, 0.0011)];
  const along = flat.x.add(flat.y).add(flat.z.mul(0.7)).div(SEAM.stitch);
  const thread = smoothstep(0.62, 0.5, abs(along.fract().sub(0.5)).mul(2)).mul(near);
  const yarn = bump(SEAM.topstitch, 0.0005);
  const steepness = groove.slope.mul(-SEAM.depth).add(plump.slope.mul(SEAM.plump)).add(held.slope.mul(-0.0006)).add(yarn.slope.mul(thread).mul(0.00045));
  return {
    groove: groove.height,
    stitching: yarn.height.mul(thread),
    hole: held.height.mul(thread.oneMinus()).mul(near),
    relief: { screen: vec2(stepX, stepY).mul(sign(seam)).mul(steepness), steepness: abs(steepness) },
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
