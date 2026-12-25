import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import { atan, attribute, clamp, diffuseColor, dot, float, length, mix, normalView, positionGeometry, positionViewDirection, pow, sin, smoothstep, vec2, vec3 } from 'three/tsl';
import { reflected } from '../../../character/materials/lighting';
import { scored } from '../scored';
import { depthOf, type Crease } from './creases';
import type { HeadLook } from '../../../character/definition';
import type { Vec3 } from '../../../geometry/sdf';
import { paintOf, vivid } from '../../drawing/colours';

/** His own skin as somebody paints it. */
export interface SkinPaint {
  /** What his bare skin comes out as on the whole. His hands and arms are this. */
  skin: number;
  /** How much richer than on his photos its colours are. */
  richer: number;
  /** The hue of his lips. */
  lips: number;
  /** How much of the shade in his photos is left in his sockets, from 0 to 1. */
  shade: number;
  /** Where skin shows between his hairs, from 0 to 1. */
  bare?: (at: Vec3) => number;
  /** How broadly the patches of his skin are brushed into each other: 40 leaves only what is big. */
  strokes?: number;
  /** How rosy he is at a place, from 0 to 1. */
  blush?: (at: Vec3) => number;
  /** The few lines his face is drawn with. */
  creases?: readonly Crease[];
}

/** What a face is painted with is kept in `aPaint`, and in `aTone` whether it is lips, how much light from all round reaches it, which is none inside his nose and mouth, and how much comes through. */
export function faceMaterial({ richer, creases = [] }: SkinPaint, { space }: HeadLook): MeshPhysicalNodeMaterial {
  const [paint, tone] = [attribute<'vec3'>('aPaint', 'vec3'), attribute<'vec3'>('aTone', 'vec3')];
  const deep = depthOf(creases, space.fromCharacter(positionGeometry)).toVar();
  const material = softSkin(vivid(paint, mix(float(IN_THE_SHADE), float(1), smoothstep(0.2, 0.9, tone.y)).mul(richer)).mul(mix(vec3(1), IN_A_CREASE, deep)), tone.z, smoothstep(0, 0.2, tone.y));
  if (creases.length > 0) material.normalNode = scored(normalView, deep.mul(-CREASE_DEPTH));
  material.roughnessNode = mix(0.66, 0.56, tone.x);
  // Dark skin is the ground his hair grows on, and hair hides its shine.
  material.specularIntensityNode = smoothstep(0.02, 0.12, paint.g);
  material.aoNode = tone.y;
  return material;
}

/** How much of its colour skin keeps where little light reaches it. With all of it, shade would glow orange. */
const IN_THE_SHADE = 0.72;

/** What the colour of skin is multiplied with at the bottom of a crease, and how deep one is, in centimetres. */
const IN_A_CREASE = vec3(0.8, 0.7, 0.68);
const CREASE_DEPTH = 0.05;

/** Skin that light sinks into. `thin` is how much of it comes through from behind, and `reached` how much of the lamps' light gets there, from 0 to 1. */
export function softSkin(colour: Node<'vec3'>, thin: Node<'float'>, reached: Node<'float'> = float(1), material = new MeshPhysicalNodeMaterial()): MeshPhysicalNodeMaterial {
  Object.assign(material, { metalness: 0, roughness: 0.56, ior: 1.36, colorNode: colour });
  material.setupLightingModel = () => new SunkLight(thin, reached);
  return material;
}

/** What the light from all round is multiplied with on skin. */
const OPEN_SHADE = vec3(1.02, 1.38, 1.52);

/** Light runs on past the edge of the shade, reddest last, and a little of it comes through from behind. */
class SunkLight extends PhysicalLightingModel {
  constructor(private readonly thin: Node<'float'>, private readonly reached: Node<'float'>) {
    super();
  }

  override direct(...[input, builder]: Parameters<PhysicalLightingModel['direct']>): void {
    const { lightDirection, lightColor: whole } = input as LightingModelDirectInput & { lightDirection: Node<'vec3'>; lightColor: Node<'vec3'> };
    const lightColor = whole.mul(this.reached);
    super.direct({ ...input, lightColor }, builder);
    const facing = dot(normalView, lightDirection);
    const wrap = vec3(0.21, 0.2, 0.195);
    const wrapped = clamp(facing.add(wrap).div(wrap.add(1)), 0, 1).sub(clamp(facing, 0, 1)).max(0);
    const through = pow(clamp(dot(positionViewDirection, lightDirection).negate(), 0, 1), 2).add(0.25).mul(clamp(facing.negate(), 0, 1)).mul(this.thin);
    const { directDiffuse } = reflected(input);
    directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(wrapped.add(vec3(0.5, 0.26, 0.2).mul(through))).mul(1 / Math.PI));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { indirectDiffuse, indirectSpecular } = reflected(builder.context);
    // Rich colours would turn all skin in the shade orange.
    indirectDiffuse.mulAssign(OPEN_SHADE);
    indirectSpecular.mulAssign(0.45);
  }
}

export interface EyePaint {
  /** The iris at its brightest, below, and round its rim. */
  iris: number;
  rim: number;
  /** How much of an eyeball the iris and the pupil take up, as shares of its radius. */
  irisSize: number;
  pupilSize: number;
}

class WithoutTheRoom extends PhysicalLightingModel {
  override indirectSpecular(): void {}
}

/** An eye with a big clear iris that is dark at the rim and under the lid and glows at the bottom. */
export function eyeMaterial(radius: number, { iris, rim, irisSize, pupilSize }: EyePaint): MeshPhysicalNodeMaterial {
  const at = positionGeometry.xy.div(radius);
  const from = length(at);
  const round = atan(at.y, at.x);
  const spokes = sin(round.mul(23)).mul(0.6).add(sin(round.mul(41).add(from.mul(9))).mul(0.4)).mul(0.1).add(0.95);
  const glow = smoothstep(irisSize * 0.7, -irisSize * 0.8, at.y);
  const inIris = mix(paintOf(rim), paintOf(iris).mul(glow.mul(1.1).add(0.45)).mul(spokes), smoothstep(irisSize * 0.98, irisSize * 0.72, from));
  const white = mix(vec3(0.5, 0.47, 0.45), vec3(0.42, 0.27, 0.23), smoothstep(0.5, 0.9, from));
  const ball = mix(mix(white, inIris, smoothstep(irisSize * 1.04, irisSize * 0.97, from)), vec3(0.003), smoothstep(pupilSize * 1.06, pupilSize * 0.94, from));
  // The lid keeps the light off the top of it.
  const shaded = ball.mul(mix(1, 0.35, smoothstep(-0.05, 0.4, at.y)));
  const glint = (x: number, y: number, size: number) => smoothstep(size, size * 0.75, length(at.sub(vec2(x, y))));
  const material = new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 0.12 });
  // Lamps glint in it, but the room they stand in would only be a grid of windows.
  material.setupLightingModel = () => new WithoutTheRoom(true);
  return Object.assign(material, { colorNode: shaded, emissiveNode: vec3(1.5).mul(glint(irisSize * 0.42, irisSize * 0.4, irisSize * 0.2)).add(vec3(0.5).mul(glint(-irisSize * 0.4, -irisSize * 0.42, irisSize * 0.11))) });
}
