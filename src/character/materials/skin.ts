import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import type { Texture } from 'three';
import {
  BRDF_GGX, attribute, clamp, diffuseColor, dot, dFdx, dFdy, float, max, mix, normalGeometry, normalView, normalize, positionGeometry,
  positionLocal, positionPrevious, positionView, positionViewDirection, pow, roughness, smoothstep, specularColor, specularF90, texture, uv, vec3, vec4, vertexColor,
} from 'three/tsl';
import { reliefHeight, reliefSlope, tiltBySlope, triplanar } from './surface';
import type { BodyHair } from './body-hair';
import type { HandMarks } from './hands';
import { describe } from '../../substance';
import { litShare, reflected } from './lighting';
import { movedFrom, type Moving } from './moved-from';

/** Tiles of pore relief per metre of skin. */
const PORE_SCALE = 34;

const NAIL_ROUGHNESS = 0.36;

/** How much skin mirrors where it is seen edge-on, for the lamps behind him: fine down and pores break up what a bare surface would. */
const AT_THE_EDGE = 0.3;

/** Metres between the lowest and highest point the relief map can hold. */
const RELIEF_DEPTH = 0.0008;

/** Skin on cheeks that lag behind his head. */
export interface Sagging {
  cheeks: Moving;
  /** How freely the skin gives at a point of the bind pose, from 0 to 1. */
  gives: (at: Node<'vec3'>) => Node<'float'>;
}

/** Photographed skin, looked up by `uv`. */
interface Face extends Sagging {
  albedo: Texture;
  /** Fine height, 0.5 where the skin is level. */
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
  const material = new MeshPhysicalNodeMaterial({ roughness: 1, metalness: 0, ior: 1.4 });
  const traits = face ? photographed(face) : modelled();
  const pores = triplanar(relief, positionGeometry.mul(PORE_SCALE), normalize(normalGeometry), 4);
  const poreDepth = float(0.75).sub(reliefHeight(pores)).mul(traits.pores);
  const raised = face ? texture(face.relief, uv()).r.mul(RELIEF_DEPTH) : hands?.height;
  const pitted = tiltBySlope(raised ? embossed(normalView, raised) : normalView, positionGeometry, reliefSlope(pores).mul(2.2).mul(traits.pores));
  const plain = traits.tone.mul(poreDepth.mul(-0.42).add(1));
  const bare = hands ? plain.mul(hands.tint) : plain;
  material.colorNode = vec4(hair ? mix(bare, hair.colour, hair.cover) : bare, 1);
  const rough = traits.roughness.add(poreDepth.mul(0.25));
  material.roughnessNode = clamp(hands ? mix(rough, float(NAIL_ROUGHNESS), hands.nail) : rough, 0.2, 1);
  if (face) material.positionNode = lagging(face);
  material.setupLightingModel = () => new SkinLighting(traits, pitted);
  return describe(material, face ? { kind: 'face', albedo: face.albedo, open: traits.open } : { kind: 'skin', colour: traits.tone });
}

/** The bones have already placed the skin; the cheeks trail behind that. */
export function lagging({ cheeks, gives }: Sagging): Node<'vec3'> {
  const share = gives(positionGeometry).toVar();
  return movedFrom(positionPrevious.add(cheeks.before.mul(share)), positionLocal.add(cheeks.now.mul(share)));
}

function modelled(): SkinTraits {
  const [surface, colour] = [attribute('aSurface', 'vec4'), vertexColor()];
  return { tone: colour.rgb, roughness: surface.x, open: colour.a, translucency: surface.z, pores: surface.w };
}

function photographed({ albedo }: Face): SkinTraits {
  const surface = attribute('_surface', 'vec4');
  return { tone: texture(albedo, uv()).rgb, roughness: surface.x, open: surface.y, translucency: surface.z, pores: surface.w };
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
  constructor(private readonly traits: SkinTraits, private readonly pitted: Node<'vec3'>) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const { directDiffuse, directSpecular } = reflected(input);
    const toLight = input.lightDirection as Node<'vec3'>;
    const light = scattered(input);
    const [grain, broad] = [dot(this.pitted, toLight), dot(normalView, toLight)];
    // Blue stops at the surface; red spreads under it and softens both relief and shadow edges.
    const facing = vec3(mix(grain, broad, 0.85), mix(grain, broad, 0.5), mix(grain, broad, 0.3));
    const wrap = vec3(0.17, 0.12, 0.1);
    const lit = clamp(facing.add(wrap).div(wrap.add(1)), 0, 1);
    directDiffuse.addAssign(light.mul(lit).mul(lit).mul(wrap.add(1)).mul(diffuseColor.rgb).mul(1 / Math.PI));

    const straightThrough = pow(clamp(dot(positionViewDirection, normalize(toLight.add(normalView.mul(0.35))).negate()), 0, 1), 2.5);
    const through = straightThrough.add(clamp(broad.negate(), 0, 1).mul(0.25));
    directDiffuse.addAssign(light.mul(through).mul(this.traits.translucency).mul(vec3(0.34, 0.1, 0.06)));

    const highlight = (rough: Node<'float'>) => shineOff(this.pitted, toLight, rough);
    const oily = max(roughness.mul(0.6), 0.27);
    const shine = highlight(roughness).mul(0.72).add(highlight(oily).mul(0.28));
    directSpecular.addAssign((input.lightColor as Node<'vec3'>).mul(clamp(grain, 0, 1)).mul(shine));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { directDiffuse, directSpecular, indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const { open } = this.traits;
    // What little light finds its way into a crease has been through skin, and comes out a little warmer.
    const bounce = mix(vec3(open), vec3(1), vec3(0.14, 0.14, 0.14).mul(open.oneMinus()));
    indirectDiffuse.mulAssign(bounce);
    directDiffuse.mulAssign(mix(vec3(1), bounce, 0.45));
    indirectSpecular.mulAssign(open.mul(open));
    directSpecular.mulAssign(smoothstep(0.38, 0.8, open));
  }
}

/** The light that reaches skin, with a warm edge to every shadow: under the skin, red light carries on past it. */
function scattered(input: LightingModelDirectInput): Node<'vec3'> {
  const share = litShare(input);
  return (input.lightColor as Node<'vec3'>).mul(vec3(pow(share, -0.07), 1, pow(share, 0.03)));
}

/** Three.js takes the normal to shine off, but its types leave it out. */
function shineOff(normal: Node<'vec3'>, lightDirection: Node<'vec3'>, rough: Node<'float'>): Node<'vec3'> {
  const input: Parameters<typeof BRDF_GGX>[0] & { normalView: Node<'vec3'> } = { lightDirection, f0: specularColor, f90: specularF90.mul(AT_THE_EDGE), roughness: rough, normalView: normal };
  return BRDF_GGX(input) as unknown as Node<'vec3'>;
}
