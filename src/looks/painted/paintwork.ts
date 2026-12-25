import type { BufferGeometry, Material } from 'three';
import { NodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import { abs, diffuseColor, dot, float, length, mix, normalView, positionGeometry, positionViewDirection, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';
import { drawFewer, type HairRegion } from '../../character/materials/hair';
import { valueNoise } from '../../character/materials/surface';
import { substanceOf } from '../../substance';
import { paintOf, vivid } from '../drawing/colours';
import { planFace } from '../drawing/face-plan';
import { plainColour, shadeBroadly, shapedLike } from '../drawing/same-shape';
import { DrawnLight } from '../drawing/shading';

/** Something to be painted. */
interface Subject {
  colour: Node<'vec3'>;
  /** Where the strokes on it lie, in metres on the thing itself, so that they move with it. */
  at: Node<'vec3'>;
  /** How much it shines, from 0 to 1. */
  shine: Node<'float'>;
  /** How much one stroke differs from the next, from 0 to 1. */
  loose?: number;
}

/** Paints everything in broad strokes that stay on it as it moves. */
export function drawPainted(made: Material, geometry: BufferGeometry, renderer: WebGPURenderer): Material | null {
  const what = substanceOf(made);
  const material = shapedLike(made, new NodeMaterial());
  const at = positionGeometry;
  switch (what?.kind) {
    case 'face': {
      const { skin, hairColour, hair, lips, blush, lines } = planFace(renderer, what.albedo);
      const flushed = mix(vivid(skin, 1.15, 1.1), vivid(skin, 1.75, 0.95), blush.mul(0.75));
      const lipped = mix(flushed, vivid(skin, 1.9, 0.6), lips.mul(0.85));
      const creased = lipped.mul(mix(vec3(1), vec3(0.42, 0.28, 0.3), lines.mul(0.8).max(smoothstep(0.55, 0.2, what.open).mul(0.8))));
      return paint(shadeBroadly(material, geometry), { colour: mix(creased, vivid(hairColour, 1.2, 0.8), hair.mul(0.9)), at, shine: hair.oneMinus().mul(0.5) });
    }
    case 'skin': return paint(material, { colour: vivid(what.colour, 1.2, 1.1), at, shine: float(0.4) });
    case 'cloth': {
      const { seam, groove, flat } = what.sewn;
      const sewn = smoothstep(0.004, 0.0015, seam).mul(0.45).max(groove.mul(0.4));
      return paint(material, { colour: vivid(what.colour, 1.35, 1.1).mul(sewn.oneMinus()), at: flat, shine: float(0.1), loose: 0.55 });
    }
    case 'hair': return paintHair(material, what);
    case 'eye': return paintEye(material, what);
    case 'glass': return paint(material, { colour: vec3(0.012, 0.016, 0.03), at: at.mul(0.01), shine: float(1.6) });
    case 'smoke': {
      Object.assign(material, { transparent: true, depthWrite: false, opacityNode: smoothstep(0, 0.35, what.cover).mul(0.75) });
      material.colorNode = vec3(0.85, 0.88, 0.95);
      return material;
    }
    case 'fuzz': return null;
    case 'set': return paintSet(material, what.piece);
    case 'scenery': return paint(material, { colour: vivid(what.colour, 1.15, 1.1), at: positionWorld, shine: float(0) });
    case 'sky': return made;
    case 'thing':
    case undefined: return paint(material, { colour: vivid(what?.colour ?? plainColour(made), 1.2, 1.05), at, shine: float(0.25) });
  }
}

/** The lamp is warm, and what it doesn't reach takes on the blue of the room. */
const [WARM, HALF, COOL] = [vec3(1.18, 1.04, 0.86), vec3(0.7, 0.58, 0.58), vec3(0.24, 0.26, 0.42)];
const EDGE_LIGHT = vec3(0.62, 0.74, 0.95);

/** Strokes run mostly downwards: this many to a metre, that much shorter across than along. */
const strokes = (at: Node<'vec3'>, many: number): Node<'float'> => valueNoise(at.mul(vec3(many, many * 0.34, many)).add(valueNoise(at.mul(many * 0.3)).mul(1.4)));

function paint(material: NodeMaterial, { colour, at, shine, loose = 1 }: Subject): NodeMaterial {
  const [broad, fine] = [strokes(at, 26).toVar(), strokes(at.add(3.1), 85).toVar()];
  const uneven = broad.mul(0.65).add(fine.mul(0.35)).sub(0.5).mul(loose).toVar();
  // No two strokes come off the palette quite alike.
  material.colorNode = colour.mul(uneven.mul(0.26).add(1)).mul(mix(vec3(1.06, 1, 0.92), vec3(0.93, 0.98, 1.08), broad.sub(0.5).mul(loose).add(0.5)));
  const mixed = diffuseColor.rgb;
  material.lights = true;
  material.setupLightingModel = () => new DrawnLight({
    key: (facing, reaches) => {
      const light = facing.mul(smoothstep(0.1, 0.9, reaches).mul(0.8).add(0.2)).add(uneven.mul(0.24)).toVar();
      const step = (from: number) => smoothstep(from - 0.05, from + 0.05, light);
      const toned = mix(mix(mixed.mul(COOL), mixed.mul(HALF), step(0.2)), mix(mixed.mul(WARM), mixed.mul(WARM).mul(1.28), step(0.84)), step(0.52));
      const mirrored = smoothstep(0.93, 0.965, dot(normalView, positionViewDirection.add(vec3(0.25, 0.7, 0.3)).normalize()).add(uneven.mul(0.05)));
      return toned.add(vec3(0.5, 0.46, 0.4).mul(mirrored).mul(shine).mul(reaches));
    },
    rim: (facing) => {
      const edge = abs(dot(normalView, positionViewDirection)).oneMinus();
      return EDGE_LIGHT.mul(smoothstep(0.52, 0.66, edge.add(uneven.mul(0.16)))).mul(smoothstep(0.05, 0.3, facing)).mul(mixed.sqrt().mul(0.8).add(0.12));
    },
  });
  return material;
}

type Hair = Extract<ReturnType<typeof substanceOf>, { kind: 'hair' }>;

/** How much wider than itself a hair is painted, and the share of them that then does. Those too fine to paint are left out. */
const TUFTS: Record<HairRegion, { wider: number; kept: number } | null> = {
  loose: null, ends: { wider: 5, kept: 0.4 }, scalp: { wider: 6, kept: 0.45 }, bun: { wider: 6, kept: 0.45 }, tail: { wider: 7, kept: 0.5 }, frizz: { wider: 5, kept: 0.05 }, beard: { wider: 2.6, kept: 0.5 }, brows: { wider: 3, kept: 0.9 },
};

function paintHair(material: NodeMaterial, { region, ribbon }: Hair): NodeMaterial | null {
  const tuft = TUFTS[region];
  if (!tuft) return null;
  const { wider, kept } = tuft;
  const { position, vertex, fibre, tint, lot } = ribbon(wider);
  Object.assign(material, { positionNode: position, vertexNode: vertex, maskNode: null, normalNode: fibre.massNormal });
  drawFewer(material, kept);
  return paint(material, { colour: vivid(tint, 1.35, 1.15).mul(lot.mul(0.9).add(0.5)), at: vec3(lot.mul(3), fibre.along.mul(0.06), lot), shine: float(region === 'beard' || region === 'brows' ? 0 : 0.22) });
}

type Eye = Extract<ReturnType<typeof substanceOf>, { kind: 'eye' }>;

function paintEye(material: NodeMaterial, { iris, irisRadius, pupilRadius }: Eye): NodeMaterial {
  const from = length(positionGeometry.xy);
  const white = vec3(0.6, 0.55, 0.52).mul(smoothstep(0.75, -0.1, positionGeometry.y));
  const ring = mix(vivid(iris, 1, 0.4), vivid(iris, 1.1, 1.2), smoothstep(irisRadius, irisRadius * 0.4, from).mul(smoothstep(0.4, -0.3, positionGeometry.y)));
  const seen = mix(mix(white, ring, smoothstep(irisRadius * 1.04, irisRadius * 0.92, from)), vec3(0.01), smoothstep(pupilRadius * 1.3, pupilRadius, from));
  const glint = smoothstep(0.12, 0.07, length(positionGeometry.xy.sub(vec2(0.16, 0.18))));
  material.colorNode = mix(seen, vec3(0.95), glint);
  return material;
}

/** A loosely painted backdrop: warm where the lamp falls on it, blue-green further out. */
function paintSet(material: NodeMaterial, piece: 'floor' | 'wall' | 'marks'): NodeMaterial {
  const at = positionWorld;
  const sweep = strokes(at.mul(vec3(1, 1.6, 1)), 1.7).mul(0.6).add(strokes(at.add(9), 6).mul(0.4)).toVar();
  const glow = smoothstep(4.2, 0.3, length(vec2(at.x.mul(0.62), at.y.sub(1.2)))).add(sweep.sub(0.5).mul(0.5));
  const wall = mix(mix(paintOf(0x23404a), paintOf(0x4d7272), smoothstep(0.05, 0.45, glow)), paintOf(0xc9a878), smoothstep(0.5, 1.0, glow).mul(0.75));
  const ground = mix(paintOf(0x4d3f3c), paintOf(0x9a7a5c), sweep.add(smoothstep(4, 0, length(at.xz)).mul(0.4)).sub(0.1).clamp(0, 1));
  const colour = { wall: mix(ground, wall, smoothstep(0.1, 0.7, at.y.add(sweep.mul(0.4)))), floor: ground, marks: paintOf(0x2e2624) }[piece];
  material.lights = true;
  material.setupLightingModel = () => new DrawnLight({
    key: (_facing, reaches) => colour.mul(mix(vec3(0.3, 0.3, 0.46), vec3(1), smoothstep(0.2, 0.75, reaches.add(sweep.sub(0.5).mul(0.35))))),
    rim: () => vec3(0),
  });
  return material;
}
