import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import type { Texture } from 'three';
import {
  attribute, clamp, diffuseColor, dot, dFdx, dFdy, float, luminance, max, mix, normalGeometry, normalView, normalViewGeometry, normalWorldGeometry, normalize, positionGeometry,
  positionLocal, positionPrevious, positionView, positionViewDirection, pow, roughness, smoothstep, texture, uv, vec2, vec3, vec4, vertexColor,
} from 'three/tsl';
import { reliefHeight, reliefSlope, tiltBySlope, triplanar, valueNoise } from './surface';
import type { BodyHair } from './body-hair';
import type { HandMarks } from './hands';
import { isLamp, litShare, reflected, shineOff, untinted } from './lighting';
import { movedFrom, type Moving } from './moved-from';

/** What every material of his skin is called, for whoever marks it. */
export const SKIN = 'skin';

/** Tiles of pore relief per metre of skin. */
const PORE_SCALE = 34;

/** What share of a lamp's light his skin takes, and how much of its colour is left. The light of an ember is the colour of skin already, and all of it would paint him orange. */
const LAMPLIGHT = { share: 0.66, colour: 0.5 };

const NAIL_ROUGHNESS = 0.36;

/** About how many metres of his face the relief map covers from edge to edge, and how far it can rise from one of its pixels to the next, in metres. */
const RELIEF = { spans: 0.4, step: 0.00006, pixels: [4096, 2048] } as const;

/** How much rougher his body is in one place than in another: skin is dry here and has a little sweat on it there. */
const UNEVEN_SHINE = 0.24;

/** Skin rougher than `dry` has no oil on it; from `wet` down it has all it gets. */
const OILY = { dry: 0.66, wet: 0.55 } as const;

/** As much light as comes through any part of his face, whatever the heads say: lips and the tip of a nose are thicker than an ear, and glow like embers with more. */
const COMES_THROUGH = 0.04;

/** What the sunlit paving throws up at skin in shade, as a share of the light from all round: all of it reaches skin that faces straight down, and half of it skin that stands upright. */
const OFF_THE_PAVING = 0.8;

/** Photographed skin, looked up by `uv`, on cheeks that lag behind his head. */
interface Face {
  cheeks: Moving;
  /** How freely the skin gives at a point of the bind pose, from 0 to 1. */
  gives: (at: Node<'vec3'>) => Node<'float'>;

  /** How much smoother oil makes the skin where it is smoothest already, as roughness from 0. */
  oil: number;
  albedo: Texture;
  /** Red and green: how the skin rises across and down the map. Blue: how open its pores and lines are, 0.5 where it is level. */
  relief: Texture;
}

/** What a stretch of skin is like. Modelled skin keeps it in `aSurface` and its colour, photographed skin in `_surface`. */
interface SkinTraits {
  tone: Node<'vec3'>;
  roughness: Node<'float'>;
  /** How much light from all round reaches it, from 0 to 1. */
  open: Node<'float'>;
  translucency: Node<'float'>;
  pores: Node<'float'>;
}

/**
 * Skin that lets light in: red light carries furthest past the shadow line, thin ears glow when lit
 * from behind, and two highlights (oily film over rough skin) break up over pore relief.
 */
export function createSkinMaterial(relief: Texture, { face, hair, hands }: { face?: Face; hair?: BodyHair; hands?: HandMarks } = {}): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ name: SKIN, roughness: 1, metalness: 0, ior: 1.4 });
  const traits = face ? photographed(face) : modelled();
  const { pitted, depth } = face ? faceRelief(face, relief, traits.pores) : bodyRelief(relief, traits.pores, hands?.height);
  const plain = traits.tone.mul(depth.mul(-0.42).add(1));
  const bare = hands ? plain.mul(hands.tint) : plain;
  material.colorNode = vec4(hair ? mix(bare, hair.colour, hair.cover) : bare, 1);
  const rough = traits.roughness.add(depth.mul(0.25));
  material.roughnessNode = clamp(hands ? mix(rough, float(NAIL_ROUGHNESS), hands.nail) : rough, 0.2, 1);
  material.normalNode = pitted;
  if (face) material.positionNode = lagging(face);
  material.setupLightingModel = () => new SkinLighting(traits, face ? 0 : OFF_THE_PAVING);
  return material;
}

/** Skin with its pores and lines in it, and how deep in one of them a point lies. */
interface Relief {
  pitted: Node<'vec3'>;
  depth: Node<'float'>;
}

/** What the map says of his face, and under it the crossed lines that only show from very near. */
function faceRelief({ relief }: Face, grain: Texture, pores: Node<'float'>): Relief {
  const at = uv().mul(vec2(RELIEF.spans, RELIEF.spans / 2));
  const [own, fine] = [texture(relief, uv()), texture(grain, at.mul(PORE_SCALE))];
  const rise = vec2(RELIEF.pixels[0], RELIEF.pixels[1] * 2).mul(RELIEF.step / RELIEF.spans);
  const slope = own.rg.mul(2).sub(1).mul(rise).add(fine.rg.sub(0.5).mul(pores));
  return {
    // Seen from the side, the near wall of every pore hides the far one.
    pitted: tiltBySlope(normalViewGeometry, vec3(at, 0), vec3(slope.mul(smoothstep(0.05, 0.6, dot(normalViewGeometry, positionViewDirection))), 0)),
    depth: float(0.75).sub(fine.b).mul(pores).mul(0.6).add(own.b.oneMinus().sub(0.5).mul(0.7)),
  };
}

function bodyRelief(grain: Texture, amount: Node<'float'>, raised?: Node<'float'>): Relief {
  const pores = triplanar(grain, positionGeometry.mul(PORE_SCALE), normalize(normalGeometry), 4);
  return {
    pitted: tiltBySlope(raised ? embossed(normalViewGeometry, raised) : normalViewGeometry, positionGeometry, reliefSlope(pores).mul(1.6).mul(amount)),
    depth: float(0.75).sub(reliefHeight(pores)).mul(amount),
  };
}

/** The bones have already placed the skin; the cheeks trail behind that. */
function lagging({ cheeks, gives }: Face): Node<'vec3'> {
  const share = gives(positionGeometry).toVar();
  return movedFrom(positionPrevious.add(cheeks.before.mul(share)), positionLocal.add(cheeks.now.mul(share)));
}

function modelled(): SkinTraits {
  const [surface, colour] = [attribute('aSurface', 'vec4'), vertexColor()];
  const dry = valueNoise(positionGeometry.mul(vec3(60, 40, 60)).add(23)).sub(0.5);
  return { tone: colour.rgb.mul(blotches()), roughness: surface.x.add(dry.mul(UNEVEN_SHINE)), open: colour.a, translucency: surface.z, pores: surface.w };
}

/** How modelled skin differs from place to place, more finely than its vertices can say: blood nearer the surface here than there, and a few freckles. */
function blotches(): Node<'vec3'> {
  const blood = valueNoise(positionGeometry.mul(95)).mul(0.6).add(valueNoise(positionGeometry.mul(270)).mul(0.4)).sub(0.5);
  const [broad, along] = [valueNoise(positionGeometry.mul(vec3(34, 22, 34)).add(11)), valueNoise(positionGeometry.mul(14).add(3))];
  const flushed = broad.mul(0.6).add(along.mul(0.4)).sub(0.5);
  const freckles = smoothstep(0.8, 1, valueNoise(positionGeometry.mul(850).add(31))).mul(smoothstep(0.5, 0.8, valueNoise(positionGeometry.mul(24).add(7))));
  return vec3(1).sub(vec3(0.05, 0.26, 0.24).mul(blood)).sub(vec3(0.09, 0.27, 0.25).mul(flushed)).sub(vec3(0.12, 0.18, 0.2).mul(freckles));
}

function photographed({ albedo, oil }: Face): SkinTraits {
  const [surface, tone] = [attribute('_surface', 'vec4'), texture(albedo, uv()).rgb.toVar()];
  // Where hair covers his skin the map is as dark as the hair, and hardly any light gets down to it.
  const uncovered = smoothstep(0.015, 0.09, luminance(tone));
  const roughness = surface.x.sub(smoothstep(OILY.dry, OILY.wet, surface.x).mul(oil));
  return { tone, roughness, open: surface.y.mul(uncovered), translucency: surface.z.min(COMES_THROUGH), pores: surface.w };
}

/** Tilts `normal` by how `height`, in metres, changes from one pixel to the next. */
function embossed(normal: Node<'vec3'>, height: Node<'float'>): Node<'vec3'> {
  const [acrossX, acrossY] = [dFdx(positionView), dFdy(positionView)];
  const [alongX, alongY] = [acrossY.cross(normal), normal.cross(acrossX)];
  const area = dot(acrossX, alongX);
  return normalize(area.abs().mul(normal).sub(alongX.mul(dFdx(height)).add(alongY.mul(dFdy(height))).mul(area.sign())));
}

/** Light that enters skin comes out again a little way off, red furthest. */
class SkinLighting extends PhysicalLightingModel {
  /** His face has its own shadows to be known by, and takes nothing `offPaving`. */
  constructor(private readonly traits: SkinTraits, private readonly offPaving: number) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const { directDiffuse, directSpecular } = reflected(input);
    const toLight = input.lightDirection as Node<'vec3'>;
    const light = scattered(input);
    const [grain, broad] = [dot(normalView, toLight), dot(normalViewGeometry, toLight)];
    // Blue stops at the surface; red spreads under it and softens both relief and shadow edges.
    const facing = vec3(mix(grain, broad, 0.85), mix(grain, broad, 0.5), mix(grain, broad, 0.3));
    // Skin stretched over bone, as it is where hair covers it, lets it spread less far.
    const wrap = vec3(0.2, 0.12, 0.09).mul(smoothstep(0.3, 0.8, this.traits.open));
    const lit = clamp(facing.add(wrap).div(wrap.add(1)), 0, 1);
    directDiffuse.addAssign(light.mul(lit).mul(lit).mul(wrap.add(1)).mul(diffuseColor.rgb).mul(1 / Math.PI));

    const straightThrough = pow(clamp(dot(positionViewDirection, normalize(toLight.add(normalViewGeometry.mul(0.35))).negate()), 0, 1), 2.5);
    const through = straightThrough.add(clamp(broad.negate(), 0, 1).mul(0.25));
    directDiffuse.addAssign(light.mul(through).mul(this.traits.translucency).mul(this.traits.open).mul(vec3(0.5, 0.09, 0.045)));

    const highlight = (rough: Node<'float'>) => shineOff(normalView, toLight, rough);
    const oily = max(roughness.mul(0.6), 0.27);
    const shine = highlight(roughness).mul(0.72).add(highlight(oily).mul(0.28));
    directSpecular.addAssign(reaching(input).mul(clamp(grain, 0, 1)).mul(shine));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { directDiffuse, directSpecular, indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const { open } = this.traits;
    // What little light finds its way into a crease has been through skin, and comes out red.
    const bounce = mix(vec3(open), vec3(1), vec3(0.25, 0.175, 0.155).mul(open.oneMinus()));
    indirectDiffuse.assign(mix(indirectDiffuse, untinted(indirectDiffuse), 0.7).mul(bounce));
    indirectDiffuse.mulAssign(inShade(directDiffuse, indirectDiffuse).mul(facingFloor()).mul(this.offPaving).add(1));
    directDiffuse.mulAssign(mix(vec3(1), bounce, 0.45));
    indirectSpecular.mulAssign(open.mul(open));
    directSpecular.mulAssign(smoothstep(0.38, 0.8, open));
  }
}

/** 1 where only light from all round falls, and 0 where the sun gives nearly as much as that or more. */
function inShade(sun: Node<'vec3'>, allRound: Node<'vec3'>): Node<'float'> {
  return smoothstep(0, 0.8, luminance(sun).div(max(luminance(allRound), 1e-4))).oneMinus();
}

/** 1 for skin that faces straight down, and 0 for what faces the sky. */
function facingFloor(): Node<'float'> {
  return normalWorldGeometry.y.oneMinus().mul(0.5);
}

/** What of a light reaches his skin. */
function reaching(input: LightingModelDirectInput): Node<'vec3'> {
  const light = input.lightColor as Node<'vec3'>;
  return isLamp(input) ? mix(vec3(luminance(light)), light, LAMPLIGHT.colour).mul(LAMPLIGHT.share) : light;
}

/** The light that reaches skin, with a warm edge to every shadow: under the skin, red light carries on past it. A lamp throws none. */
function scattered(input: LightingModelDirectInput): Node<'vec3'> {
  if (isLamp(input)) return reaching(input);
  const share = litShare(input);
  return reaching(input).mul(vec3(pow(share, -0.055), 1, pow(share, 0.03)));
}
