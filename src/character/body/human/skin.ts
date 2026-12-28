import { fbm3 } from '../../../geometry/noise';
import { ambientLightOfMesh } from '../../../geometry/occlusion';
import { clamp, lerp, smoothstep, type Sdf, type Vec3 } from '../../../geometry/sdf';
import { compact, vertexNormals } from '../../../geometry/topology';
import { BIND_JOINTS, FINGERS, SIDES } from '../../rig/skeleton';
import { pickWeights } from '../../rig/skinning';
import type { SkinnedPart } from '../../skinned-part';
import { fingerPlaces } from './fingers';
import type { Hands, StandingBody } from './stand';

/** How far out his hands are in the bind pose, in metres: their skin is the most uneven in tone. */
const HANDS_FROM = 0.54;

/** How far off another part of him still takes light away, in metres. */
const SHADED_WITHIN = 0.035;

export interface Complexion {
  /** Linear colours: where his skin is palest, and where blood shows through. */
  pale: Vec3;
  flushed: Vec3;
  /** How thickly hair grows, from 0 to 1. */
  hairy: Sdf;
}

/** What clothes do to the skin under them. */
export interface Dressed {
  /** Positive where they never let it show, and there need be none. */
  covered: Sdf;
  /** How far it is set back when it is drawn, in metres, where they lie over it: then it never comes through them. */
  under: Sdf;
  /** How far it is drawn in, in metres, where one ends lying close on it. */
  drawnIn: Sdf;
}

/** The skin of a body, as far as it can show. */
export function buildSkin(body: StandingBody, complexion: Complexion, { covered, under, drawnIn }: Dressed): SkinnedPart {
  const normals = vertexNormals(body.positions, body.indices);
  const open = ambientLightOfMesh({ ...body, normals }, SHADED_WITHIN);
  const at = (v: number): Vec3 => [body.positions[v * 3]!, body.positions[v * 3 + 1]!, body.positions[v * 3 + 2]!];
  const hidden = (v: number) => covered(...at(v)) > 0;
  const pressed = body.positions.map((value, i) => value - normals[i]! * drawnIn(...at((i / 3) | 0)));
  const { positions, indices, source } = compact({ positions: pressed, indices: body.indices }, (a, b, c) => !(hidden(a) && hidden(b) && hidden(c)));
  const skin = pickWeights(body.skin, source);
  const fingers = fingerPlaces(body);
  return {
    positions, indices,
    normals: Float32Array.from(source.flatMap((v) => [...normals.subarray(v * 3, v * 3 + 3)])),
    skinIndices: skin.indices,
    skinWeights: skin.weights,
    morphs: [],
    extras: {
      ...describeSkin(positions, source.map((v) => open[v]!), bloodNear(body.hands), complexion),
      aFinger: { array: Float32Array.from(source.flatMap((v) => [...fingers.subarray(v * 3, v * 3 + 3)])), size: 3 },
      aUnder: { array: Float32Array.from(source, (v) => under(...at(v))), size: 1 },
    },
  };
}

function describeSkin(positions: Float32Array, open: readonly number[], blood: Sdf, { pale, flushed, hairy }: Complexion): SkinnedPart['extras'] {
  const hair = new Float32Array(open.length);
  const colour = new Float32Array(open.length * 4);
  const surface = new Float32Array(open.length * 4);
  open.forEach((light, v) => {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const mottled = fbm3(x * 26, y * 26, z * 26, 3) + (Math.abs(x) > HANDS_FROM ? 0.5 * fbm3(x * 80 + 9, y * 80, z * 80, 2) : 0);
    const flush = clamp(0.3 + 0.6 * mottled + 0.6 * blood(x, y, z), 0, 1);
    const shade = 1 - 0.13 * worn(x, y, z) + 0.1 * fbm3(x * 9 + 40, y * 9, z * 9, 2) + 0.07 * fbm3(x * 45, y * 45 + 7, z * 45, 2);
    colour.set([...pale.map((share, i) => shade * lerp(share, flushed[i]!, flush)), light], v * 4);
    surface.set([0.78, 1, 0.05, 0.62], v * 4);
    hair[v] = hairy(x, y, z);
  });
  return { color: { array: colour, size: 4 }, aSurface: { array: surface, size: 4 }, aHair: { array: hair, size: 1 } };
}

/** A place round a joint, and how much of what is special to it there is in the middle. */
interface Spot {
  at: Vec3;
  reach: number;
  most: number;
}

const ELBOWS_AND_KNEES: readonly Spot[] = SIDES.flatMap((side) => [
  { at: BIND_JOINTS[`forearm${side}`], reach: 0.06, most: 0.95 },
  { at: BIND_JOINTS[`shin${side}`], reach: 0.085, most: 1.1 },
]);

/** What he leans on and kneels on is darker, too. */
const worn = nearest(ELBOWS_AND_KNEES);

/** Skin is reddest where it lies close over bone: his knuckles, elbows and knees. */
function bloodNear({ fingers }: Hands): Sdf {
  const knuckles = SIDES.flatMap((side) => FINGERS.flatMap((finger) => fingers[side][finger].map((at, joint): Spot => ({ at, reach: 0.02, most: joint === 3 ? 0.9 : 0.6 }))));
  return nearest([...ELBOWS_AND_KNEES, ...knuckles]);
}

function nearest(spots: readonly Spot[]): Sdf {
  return (x, y, z) => spots.reduce((share, { at, reach, most }) => (
    Math.max(share, most * smoothstep(reach, reach * 0.35, Math.hypot(x - at[0], y - at[1], z - at[2])))
  ), 0);
}
