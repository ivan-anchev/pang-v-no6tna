import type { BufferGeometry, Material } from 'three';
import { NodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import {
  float, fwidth, length, min, mix, positionGeometry, positionWorld, screenCoordinate, screenSize, smoothstep, vec2, vec3,
} from 'three/tsl';
import { drawFewer, type HairRegion } from '../../character/materials/hair';
import { substanceOf } from '../../substance';
import { outlined } from '../drawing/drawn-picture';
import { planFace } from '../drawing/face-plan';
import { plainColour, shadeBroadly, shapedLike } from '../drawing/same-shape';
import { DrawnLight } from '../drawing/shading';
import { paintOf, vivid } from '../drawing/colours';

/** What the ink is laid on: a place's colour in the light and in the shade. */
interface Tones {
  light: Node<'vec3'>;
  shade: Node<'vec3'>;
}

const SHADE = vec3(0.4, 0.3, 0.52);
const inShade = (colour: Node<'vec3'>): Tones => ({ light: colour, shade: colour.mul(SHADE) });
const INK = vec3(0.02, 0.014, 0.025);

/** Draws everything in flat colours, two tones each. */
export function drawFlat(made: Material, geometry: BufferGeometry, renderer: WebGPURenderer): Material | null {
  const what = substanceOf(made);
  switch (what?.kind) {
    case 'face': {
      const { skin, hairColour, hair, lips, blush, lines } = planFace(renderer, what.albedo);
      const bare = mix(mix(vivid(skin, 1.25, 1.35), vivid(skin, 1.7, 1.15), smoothstep(0.55, 0.62, blush).mul(0.5)), vivid(skin, 1.9, 0.62), lips);
      const shaved = mix(bare, vivid(hairColour, 1.3, 0.55), smoothstep(0.35, 0.65, hair));
      const inkedIn = smoothstep(0.45, 0.8, lines).max(smoothstep(0.3, 0.16, what.open));
      return outlined(lit(shadeBroadly(shapedLike(made, new NodeMaterial()), geometry), inShade(mix(shaved, INK, inkedIn))), float(0.8));
    }
    case 'skin': return outlined(lit(shapedLike(made, new NodeMaterial()), inShade(vivid(what.colour, 1.25, 1.35))), float(0.85));
    case 'cloth': {
      const { seam, groove } = what.sewn;
      const sewn = smoothstep(0.0022, 0.0012, seam).max(groove.mul(0.75));
      return outlined(lit(shapedLike(made, new NodeMaterial()), inShade(mix(vivid(what.colour, 2.1, 1.3), INK, sewn.mul(0.8)))), float(1));
    }
    case 'hair': return drawHair(made, what);
    case 'eye': return drawEye(made, what);
    case 'glass': return drawGlass(made);
    case 'smoke': return drawSmoke(made, what.cover);
    case 'fuzz': return null;
    case 'set': return drawSet(made, what.piece);
    case 'scenery': return lit(shapedLike(made, new NodeMaterial()), inShade(vivid(what.colour, 1.35, 1.35)));
    case 'sky': return made;
    case 'thing':
    case undefined: return outlined(lit(shapedLike(made, new NodeMaterial()), inShade(vivid(what?.colour ?? plainColour(made), 1.3, 1.15))), float(0.45));
  }
}

/** How squarely a surface has to face the lamp to be in the light. */
const TURNS_DARK = 0.34;

function lit(material: NodeMaterial, { light, shade }: Tones): NodeMaterial {
  material.lights = true;
  material.setupLightingModel = () => new DrawnLight({
    key: (facing, reaches) => {
      const sharp = fwidth(facing).clamp(0.01, 0.2);
      const reached = smoothstep(0.35, 0.65, reaches);
      const bright = smoothstep(float(TURNS_DARK).sub(sharp), float(TURNS_DARK).add(sharp), facing).mul(reached);
      // Dots carry the light a little way into the shade.
      const fading = smoothstep(TURNS_DARK - 0.42, TURNS_DARK, facing).mul(0.62).mul(reached.mul(0.6).add(0.4));
      return mix(mix(shade, light, dots(fading).mul(0.55)), light, bright);
    },
    rim: () => vec3(0),
  });
  return material;
}

/** Pixels from one printed dot to the next in a picture 1080 pixels high. */
const DOTS_APART = 6;

/** Dots in rows aslant over the page, that cover that `share` of it. */
function dots(share: Node<'float'>): Node<'float'> {
  const place = screenCoordinate.xy.div(screenSize.y.div(1080).mul(DOTS_APART));
  const aslant = vec2(place.x.add(place.y), place.y.sub(place.x)).mul(Math.SQRT1_2);
  const from = length(aslant.fract().sub(0.5));
  const radius = share.mul(0.62);
  return smoothstep(radius.add(0.1), radius.sub(0.1), from);
}

type Hair = Extract<ReturnType<typeof substanceOf>, { kind: 'hair' }>;

/** How much wider than itself a hair is drawn, and the share of them that then does. Those that only soften the edge of the others are left out. */
const LOCKS: Record<HairRegion, { wider: number; kept: number } | null> = {
  loose: null, frizz: null, ends: { wider: 4, kept: 0.5 },
  scalp: { wider: 5, kept: 0.5 }, bun: { wider: 5, kept: 0.5 }, tail: { wider: 6, kept: 0.6 }, beard: { wider: 3, kept: 0.6 }, brows: { wider: 3.4, kept: 1 },
};

const BEARD = vec3(0.022, 0.014, 0.012);

/** One dark shape, with a few strokes of light where it shines. */
function drawHair(made: Material, { region, ribbon }: Hair): Material | null {
  const lock = LOCKS[region];
  if (!lock) return null;
  const { wider, kept } = lock;
  const { position, vertex, fibre, tint, lot, normal } = ribbon(wider);
  const material = shapedLike(made, new NodeMaterial());
  Object.assign(material, { positionNode: position, vertexNode: vertex, maskNode: null, normalNode: fibre.massNormal });
  // Single hairs of another colour would only be specks at this size.
  const dark = min(vivid(tint, 1.3, 0.5), region === 'beard' ? BEARD : vec3(1));
  const isStroke = region === 'beard' ? float(0) : smoothstep(0.86, 0.9, lot).mul(smoothstep(0.75, 0.9, normal.y.add(0.35)));
  drawFewer(material, kept);
  return outlined(lit(material, { light: mix(dark, vivid(tint, 1.5, 3.2), isStroke), shade: dark.mul(0.6) }), float(region === 'brows' || region === 'beard' ? 0 : 0.8));
}

type Eye = Extract<ReturnType<typeof substanceOf>, { kind: 'eye' }>;

function drawEye(made: Material, { iris, irisRadius, pupilRadius }: Eye): Material {
  const from = length(positionGeometry.xy);
  const ring = smoothstep(irisRadius * 0.98, irisRadius * 0.9, from);
  const pupil = smoothstep(pupilRadius * 1.35, pupilRadius * 1.2, from);
  const glint = smoothstep(0.13, 0.1, length(positionGeometry.xy.sub(vec2(0.17, 0.2))));
  const white = mix(vec3(0.86, 0.84, 0.82), INK, smoothstep(irisRadius * 1.1, irisRadius * 1.02, from));
  const drawn = mix(mix(mix(white, vivid(iris, 1, 1.1), ring), INK, pupil), vec3(1), glint);
  return lit(shapedLike(made, new NodeMaterial()), { light: drawn, shade: drawn.mul(0.75) });
}

/** Black, with a slanting streak of light across it. */
function drawGlass(made: Material): Material {
  const across = positionGeometry.x.abs().add(positionGeometry.y.mul(0.75));
  const streak = smoothstep(3.1, 3.2, across).mul(smoothstep(4.1, 4.0, across)).max(smoothstep(4.5, 4.6, across).mul(smoothstep(4.95, 4.85, across)));
  return outlined(lit(shapedLike(made, new NodeMaterial()), { light: mix(vec3(0.02, 0.025, 0.045), vec3(0.35, 0.5, 0.75), streak), shade: vec3(0.015, 0.015, 0.03) }), float(0.5));
}

function drawSmoke(made: Material, cover: Node<'float'>): Material {
  const material = shapedLike(made, new NodeMaterial());
  material.maskNode = cover.greaterThan(0.045);
  material.colorNode = vec3(0.93, 0.95, 1);
  return material;
}

/** A page in one warm colour, with a darker floor. */
function drawSet(made: Material, piece: 'floor' | 'wall' | 'marks'): Material {
  const [wall, ground] = [paintOf(0xf4b33d), paintOf(0xd9853b)];
  const dotted = mix(wall, paintOf(0xe8913a), dots(smoothstep(2.6, 0.2, positionWorld.y).mul(0.75)));
  const colour = { wall: mix(ground, dotted, smoothstep(0.28, 0.3, positionWorld.y)), floor: ground, marks: paintOf(0x5a2c2a) }[piece];
  const material = shapedLike(made, new NodeMaterial());
  material.lights = true;
  material.setupLightingModel = () => new DrawnLight({
    // Too big and plain to be shaded by which way it faces: only he throws a shadow on it.
    key: (_facing, reaches) => colour.mul(mix(vec3(0.42, 0.26, 0.4), vec3(1), smoothstep(0.35, 0.65, reaches))),
    rim: () => vec3(0),
  });
  return material;
}
