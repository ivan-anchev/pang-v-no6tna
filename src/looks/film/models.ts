import type { BufferGeometry, Material } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type WebGPURenderer } from 'three/webgpu';
import { clamp, cross, diffuseColor, dot, length, min, mix, normalView, normalize, positionGeometry, positionViewDirection, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';
import { drawFewer } from '../../character/materials/hair';
import { reflected } from '../../character/materials/lighting';
import { substanceOf } from '../../substance';
import { paintOf, vivid } from '../drawing/colours';
import { planFace } from '../drawing/face-plan';
import { plainColour, shadeBroadly, shapedLike } from '../drawing/same-shape';

/** Remakes everything in smooth, clean materials. */
export function drawModelled(made: Material, geometry: BufferGeometry, renderer: WebGPURenderer): Material | null {
  const what = substanceOf(made);
  const material = shapedLike(made, new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.6 }));
  switch (what?.kind) {
    case 'face': {
      const { skin, hairColour, hair, lips, blush, lines } = planFace(renderer, what.albedo);
      const flushed = mix(vivid(skin, 1.2, 0.9), vivid(skin, 1.7, 0.8), blush.mul(0.7));
      const lipped = mix(flushed, vivid(skin, 1.75, 0.58), lips.mul(0.8));
      const creased = lipped.mul(mix(vec3(1), vec3(0.55, 0.38, 0.36), lines.mul(0.55)));
      material.aoNode = smoothstep(0.1, 0.8, what.open);
      return soft(shadeBroadly(material, geometry), mix(creased, vivid(hairColour, 1.2, 0.9), hair.mul(0.92)));
    }
    case 'skin': return soft(material, vivid(what.colour, 1.2, 0.9));
    case 'cloth': {
      const { seam, groove } = what.sewn;
      const sewn = smoothstep(0.0035, 0.0015, seam).mul(0.4).max(groove.mul(0.35));
      Object.assign(material, { roughness: 0.88, sheen: 0.35, sheenRoughness: 0.6, colorNode: vivid(what.colour, 1.45, 1.2).mul(sewn.oneMinus()) });
      return material;
    }
    case 'hair': return modelHair(material, what);
    case 'eye': return modelEye(material, what);
    case 'glass': return Object.assign(material, { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4, colorNode: vec3(0.008, 0.009, 0.014) });
    case 'smoke': return Object.assign(material, { lights: false, transparent: true, depthWrite: false, fog: false, colorNode: vec3(0.8, 0.84, 0.9), opacityNode: smoothstep(0, 0.4, what.cover).mul(0.4) });
    case 'fuzz': return null;
    case 'set': return modelSet(material, what.piece);
    case 'thing':
    case undefined: return Object.assign(material, { roughness: 0.55, colorNode: vivid(what?.colour ?? plainColour(made), 1.25, 1.1) });
  }
}

/** Skin like that of a vinyl figure lit from within. */
function soft(material: MeshPhysicalNodeMaterial, colour: Node<'vec3'>): MeshPhysicalNodeMaterial {
  Object.assign(material, { roughness: 0.48, ior: 1.38, sheen: 0.25, sheenRoughness: 0.5, colorNode: colour });
  material.setupLightingModel = () => new WarmedLight();
  return material;
}

/** Light runs past the edge of the shade, reddest last. */
class WarmedLight extends PhysicalLightingModel {
  override direct(...[input, builder]: Parameters<PhysicalLightingModel['direct']>): void {
    super.direct(input, builder);
    const { lightDirection, lightColor } = input as LightingModelDirectInput & { lightDirection: Node<'vec3'>; lightColor: Node<'vec3'> };
    const facing = dot(normalView, lightDirection);
    const wrap = vec3(0.42, 0.2, 0.14);
    const wrapped = clamp(facing.add(wrap).div(wrap.add(1)), 0, 1).sub(clamp(facing, 0, 1)).max(0);
    reflected(input).directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(wrapped).mul(1 / Math.PI));
  }
}

type Hair = Extract<ReturnType<typeof substanceOf>, { kind: 'hair' }>;

/** How much wider than itself a hair is modelled, and the share of them that then does. */
const CLUMPS: Record<string, { wider: number; kept: number }> = {
  scalp: { wider: 24, kept: 0.16 }, bun: { wider: 24, kept: 0.18 }, tail: { wider: 34, kept: 0.16 }, beard: { wider: 7, kept: 0.22 }, brows: { wider: 4, kept: 0.8 },
};
const STRAYS = new Set(['loose', 'frizz']);

/** No hair of a beard is lighter than this: single ones would only be specks. */
const BEARD = vec3(0.075, 0.042, 0.03);

/** Locks as thick as string, each round and shining by itself. */
function modelHair(material: MeshPhysicalNodeMaterial, { region, ribbon }: Hair): MeshPhysicalNodeMaterial | null {
  if (STRAYS.has(region)) return null;
  const { wider, kept } = CLUMPS[region]!;
  const { position, vertex, fibre, tint, lot } = ribbon(wider);
  const across = cross(fibre.tangent, positionViewDirection);
  const round = normalize(fibre.massNormal.add(across.mul(fibre.side).mul(0.75)));
  const groove = smoothstep(1, 0.55, fibre.side.abs()).mul(0.55).add(0.45);
  const colour = vivid(tint, 1.3, 1.4).mul(lot.mul(0.3).add(0.8));
  drawFewer(material, kept);
  return Object.assign(material, {
    positionNode: position, vertexNode: vertex, maskNode: null, normalNode: round, roughness: 0.55,
    colorNode: (region === 'beard' ? min(colour, BEARD) : colour).mul(groove),
  });
}

type Eye = Extract<ReturnType<typeof substanceOf>, { kind: 'eye' }>;

function modelEye(material: MeshPhysicalNodeMaterial, { iris, irisRadius, pupilRadius }: Eye): MeshPhysicalNodeMaterial {
  const [wideIris, widePupil] = [irisRadius * 1.15, pupilRadius * 1.25];
  const from = length(positionGeometry.xy);
  const ring = mix(vivid(iris, 1.1, 0.3), vivid(iris, 1.1, 1.2), smoothstep(wideIris * 0.95, wideIris * 0.45, from).mul(smoothstep(0.45, -0.35, positionGeometry.y)));
  const seen = mix(mix(vec3(0.72, 0.69, 0.67), ring, smoothstep(wideIris * 1.03, wideIris * 0.95, from)), vec3(0.004), smoothstep(widePupil * 1.12, widePupil * 0.96, from));
  const glint = smoothstep(0.11, 0.08, length(positionGeometry.xy.sub(vec2(0.17, 0.2))));
  return Object.assign(material, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02, colorNode: seen, emissiveNode: vec3(1.4).mul(glint) });
}

/** A smooth studio in two soft colours. */
function modelSet(material: MeshPhysicalNodeMaterial, piece: 'floor' | 'wall' | 'marks'): MeshPhysicalNodeMaterial {
  const up = smoothstep(0.2, 4.2, positionWorld.y);
  const ground = paintOf(0x9fb3b4);
  const wall = mix(ground, mix(paintOf(0x6fa6ad), paintOf(0x2c5c74), up), smoothstep(0, 1.4, positionWorld.y));
  return Object.assign(material, { roughness: 0.9, colorNode: { wall, floor: ground, marks: paintOf(0xf2ede0) }[piece] });
}
