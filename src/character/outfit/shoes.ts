import { length, clamp, lerp, roundedBox, smax, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import { ambientLight } from '../../geometry/occlusion';
import { fbm3 } from '../../geometry/noise';
import { cross, dot } from '../../geometry/vec';
import { meshSdf } from '../../geometry/surface-nets';
import { BIND_JOINTS, BONE_INDEX, type Side } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';

/** Shoe space: metres, y up from the ground, z forward from the ankle, x outward from the foot's middle. */
const SHOE_CELL = 0.0023;
const LACE_CELL = 0.00095;
const HEEL = -0.098;
const TOE = 0.214;

interface Extent {
  min: Vec3;
  max: Vec3;
  cell: number;
}

/** The sock is for a man with no ankle of his own: it fills the shoe and goes on up his shin. */
type ShoePiece = 'upper' | 'midsole' | 'outsole' | 'laces' | 'sock';
const SHAPES: Record<ShoePiece, Sdf> = { upper, midsole, outsole, laces, sock };
const WHOLE = { min: [-0.08, -0.012, -0.125], max: [0.08, 0.22, 0.24], cell: SHOE_CELL } satisfies Extent;
/** How far up the sock goes, in metres: further than the leg of his trousers ever slides up. */
const SOCK_TOP = 0.4;
const EXTENTS: Record<ShoePiece, Extent> = { upper: WHOLE, midsole: WHOLE, outsole: WHOLE, laces: { min: [-0.05, 0.06, -0.01], max: [0.05, 0.17, 0.125], cell: LACE_CELL }, sock: { min: [-0.1, 0.01, -0.09], max: [0.1, SOCK_TOP + 0.01, 0.09], cell: 0.004 } };
/** Where each stops going along with the foot and goes with the shin, in metres from the ground. The sock bends at the ankle, inside the collar, which stays with the foot. */
const BENDS = { shoe: { from: 0.125, to: 0.18 }, sock: { from: 0.085, to: 0.165 } };
const wholeShoe: Sdf = (x, y, z) => Math.min(upper(x, y, z), midsole(x, y, z), outsole(x, y, z));

/** How a shoe sits on a foot: how long it is against the one modelled here, and how much further forward, in metres. */
export interface ShoeFit {
  long: number;
  forward: number;
}
const AS_MODELLED: ShoeFit = { long: 1, forward: 0 };

export function buildShoe(side: Side, piece: ShoePiece, { long, forward } = AS_MODELLED): SkinnedPart {
  const ankle = BIND_JOINTS[`foot${side}`];
  const mirror = side === 'L' ? 1 : -1;
  const shape = SHAPES[piece];
  const bend = piece === 'sock' ? BENDS.sock : BENDS.shoe;
  const sdf: Sdf = (x, y, z) => shape(x * mirror, y, z);
  const { min, max, cell } = EXTENTS[piece];
  const { positions, normals, indices } = meshSdf(sdf, { min, max }, cell);
  const count = positions.length / 3;
  const colour = new Float32Array(count * 3);
  const panel = new Float32Array(count);
  const ambient = ambientLight((x, y, z) => wholeShoe(x * mirror, y, z), positions, normals, 0.02);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const placed = new Float32Array(positions.length);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    placed.set([x + ankle[0], y, z * long + forward + ankle[2]], v * 3);
    colour.set(wornTint(piece, x, y, z).map((share) => share * ambient[v]!), v * 3);
    panel[v] = panels(x, y, z);
    const onToes = smoothstep(0.115, 0.165, z);
    const onShin = smoothstep(bend.from, bend.to, y);
    skinIndices.set([BONE_INDEX[`foot${side}`], BONE_INDEX[`toes${side}`], BONE_INDEX[`shin${side}`], 0], v * 4);
    skinWeights.set([(1 - onToes) * (1 - onShin), onToes * (1 - onShin), onShin, 0], v * 4);
  }
  const extras: SkinnedPart['extras'] = { color: { array: colour, size: 3 }, ...(piece === 'upper' && { aPanel: { array: panel, size: 1 } }) };
  return { positions: placed, normals, indices, extras, skinIndices, skinWeights, morphs: [] };
}

/** What wear has done to the colour of a shoe: street dirt low on the foam and round the toe, dust in the tread and on the knit. */
function wornTint(piece: ShoePiece, x: number, y: number, z: number): Vec3 {
  const blotches = clamp(0.5 + 1.1 * fbm3(x * 70, y * 110, z * 70, 3), 0, 1);
  const low = smoothstep(0.022, 0.007, y - ground(z));
  const atEnds = smoothstep(0.15, TOE, z) + 0.6 * smoothstep(-0.06, HEEL, z);
  if (piece === 'midsole') return mixed([1, 1, 1], [0.5, 0.42, 0.33], 0.12 + 0.5 * blotches * clamp(low + 0.5 * atEnds, 0, 1));
  if (piece === 'outsole') return wornTread(x, y, z, blotches);
  if (piece === 'upper') return mixed([1, 1, 1], [1.45, 1.38, 1.26], 0.45 * blotches * smoothstep(0.085, 0.045, y));
  return [1, 1, 1];
}

/** Where he stands on it the rubber is scuffed pale, and dirt stays in its grooves. */
function wornTread(x: number, y: number, z: number, blotches: number): Vec3 {
  const scuffed = mixed([1, 1, 1], [1.55, 1.46, 1.34], clamp(0.35 * blotches + 0.65 * worn(x, z), 0, 1));
  const inGroove = smoothstep(0.0008, 0.0022, y - ground(z)) * smoothstep(0.0045, 0.0036, y - ground(z));
  return mixed(scuffed, [0.42, 0.35, 0.27], inGroove * (0.55 + 0.45 * blotches));
}

function mixed(from: Vec3, to: Vec3, share: number): Vec3 {
  return [lerp(from[0], to[0], share), lerp(from[1], to[1], share), lerp(from[2], to[2], share)];
}

/** Distance from the outline of the foot seen from above: a round heel, a narrow arch, and a wide toe box turned slightly in. */
function footprint(x: number, z: number, grow: number): number {
  const t = clamp((z - HEEL) / (TOE - HEEL), 0, 1);
  const middle = 0.007 * Math.sin(t * Math.PI) - 0.01 * t * t;
  const half = 0.037 + 0.016 * smoothstep(0.32, 0.7, t) - 0.003 * Math.sin(clamp(t * 2.2, 0, 1) * Math.PI);
  const heelCentre = HEEL + 0.036;
  const toeCentre = TOE - 0.062;
  if (z < heelCentre) return superellipse(x - middle, half, heelCentre - z, heelCentre - HEEL) - grow;
  if (z > toeCentre) return superellipse(x - middle, half, z - toeCentre, TOE - toeCentre) - grow;
  return Math.abs(x - middle) - half - grow;
}

const FULLNESS = 2.5;

/** The rounded end of a shoe, fuller than an ellipse. */
function superellipse(x: number, halfWidth: number, z: number, length: number): number {
  const reach = (Math.abs(x / halfWidth) ** FULLNESS + Math.abs(z / length) ** FULLNESS) ** (1 / FULLNESS);
  return (reach - 1) * Math.min(halfWidth, length);
}

/** Underside of the shoe: flat under the ball, curling up at the toe and a touch at the heel. */
function ground(z: number): number {
  return 0.02 * smoothstep(0.115, TOE + 0.012, z) ** 1.6 + 0.007 * smoothstep(-0.055, HEEL - 0.006, z) ** 2;
}

/** Where the white foam meets the upper: high round the heel, dipping at the arch, wrapping up over the toe. */
function foamTop(z: number): number {
  return 0.0245 + 0.01 * smoothstep(-0.02, HEEL, z) + 0.0135 * smoothstep(0.13, TOE, z);
}

/** Where the dark rubber stops and the foam starts: a thin tread that climbs at the toe. */
function rubberTop(z: number): number {
  return ground(z) + 0.0058 + 0.0045 * smoothstep(0.1, 0.19, z) + 0.0025 * smoothstep(-0.05, HEEL, z);
}

function midsole(x: number, y: number, z: number): number {
  const bottom = rubberTop(z) - 0.001;
  const top = foamTop(z);
  const up = clamp((y - bottom) / (top - bottom), 0, 1);
  // Flared at the ground and pinched under the upper, with a scooped wall through the arch.
  const scoop = 0.004 * smoothstep(0.075, 0.02, Math.abs(z - 0.03)) * Math.sin(up * Math.PI);
  const flare = 0.0066 - 0.0032 * up ** 1.5 - scoop;
  const body = smax(footprint(x, z, flare), Math.max(bottom - y, y - top), 0.0035);
  // A line pressed into the wall sweeps from the heel down to the ball of the foot.
  const line = length(footprint(x, z, flare + 0.0014), y - top + 0.0062 + 0.004 * smoothstep(0.02, 0.12, z)) - 0.0012;
  return smax(body, -line, 0.0018);
}

function outsole(x: number, y: number, z: number): number {
  return smax(footprint(x, z, 0.0062), Math.max(ground(z) - y + grooves(x, z), y - rubberTop(z)), 0.002);
}

/** How far from one lug of the tread to the next, and how deep the grooves between them are when new, in metres. */
const TREAD = { pitch: 0.0135, deep: 0.0036 };

/** How deep the tread is cut at a place: arrows across the sole, a groove down the middle to bend round, and a rim left whole. */
function grooves(x: number, z: number): number {
  const across = smoothstep(0.25, 0.7, Math.cos(((z + 0.55 * Math.abs(x)) * 2 * Math.PI) / TREAD.pitch));
  const down = smoothstep(0.0032, 0.0016, Math.abs(x)) * smoothstep(-0.03, -0.01, z);
  return TREAD.deep * Math.max(across, down) * smoothstep(-0.0015, -0.004, footprint(x, z, 0)) * (1 - 0.6 * worn(x, z));
}

/** How worn the sole is, from 0 to 1: under the ball, and on the outside of the heel, where he lands. */
function worn(x: number, z: number): number {
  const ball = smoothstep(0.036, 0.008, length((x + 0.008) * 0.9, z - 0.115));
  const heel = smoothstep(0.034, 0.008, length(x - 0.022, (z + 0.078) * 0.8));
  return Math.max(ball, heel);
}

/** Top of the foot above the ground: a rounded toe box climbing to the tongue. */
function instepHeight(z: number): number {
  return 0.07 + 0.058 * smoothstep(0.16, 0.012, z) - 0.008 * smoothstep(0.17, TOE, z);
}

/** The knitted upper without the seams and openings cut into it. `drawnIn` is how much narrower it is at the top. */
function lastShape(x: number, y: number, z: number, drawnIn = 0.02): number {
  const roof = y - instepHeight(z) - 0.008 * smoothstep(-0.02, -0.08, z);
  const lean = footprint(x, z, -0.0005 - drawnIn * smoothstep(0.05, 0.13, y));
  // The knit creases across the ball, where the toes bend.
  const crease = 0.0011 * Math.sin((z + 0.25 * Math.abs(x)) * 420) * smoothstep(0.028, 0.012, Math.abs(z - 0.128)) * smoothstep(0.045, 0.06, y);
  return smax(smax(lean, roof + 7 * x * x, 0.03), 0.02 - y, 0.004) - crease;
}

/** Negative on the suede panels sewn over the knit, by how far from their edge: a rand round the toe, a heel counter and the eyestay. */
function panels(x: number, y: number, z: number): number {
  const rand = y - 0.042 - 0.016 * smoothstep(0.15, TOE, z);
  const counter = z + 0.026 + (y - 0.05) * 0.55 + 0.012 * Math.sin(clamp((y - 0.04) / 0.07, 0, 1) * Math.PI);
  const eyestay = Math.max(Math.abs(x) - 0.03 - 0.004 * smoothstep(0.05, 0.1, z), 0.05 - y, z - 0.112 + 6 * x * x, 0.002 - z);
  return Math.min(rand, counter, eyestay);
}

/** Wide enough at the heel for an ankle. */
const roomyLast: Sdf = (x, y, z) => lastShape(x, y, z - heelCurve(y, z), lerp(0.012, 0.02, smoothstep(-0.02, 0.01, z)));

/** Hollow, and padded round the edge, which dips under the ankle bones. */
function upper(x: number, y: number, z: number): number {
  const last = roomyLast(x, y, z);
  const top = collarLine(z) - y;
  const padded = last - 0.0035 * smoothstep(0.034, 0.012, top) * smoothstep(0.045, 0.02, z);
  const hollow = Math.max(last + 0.0045, 0.045 - y, z - 0.05);
  const wall = smax(smax(sewn(padded, x, y, z), -hollow, 0.003), -Math.max(top, z - 0.042), 0.007);
  return Math.min(wall, wideTongue(x, y, z));
}

/** How much further forward its heel is than lower down: it curves in over the heel bone to hold the ankle. */
const heelCurve = (y: number, z: number) => 0.021 * smoothstep(0.055, 0.115, y) * smoothstep(-0.01, -0.06, z);

/** Height of its edge: up the heel, down under the ankle bones, and up again to the laces. */
function collarLine(z: number): number {
  return 0.083 + 0.034 * smoothstep(-0.045, -0.092, z) + 0.032 * smoothstep(-0.008, 0.036, z);
}

/** Bent round the front of his ankle. */
function wideTongue(x: number, y: number, z: number): number {
  const lean = z - 0.047 + (y - 0.115) * 0.42 + 12 * x * x;
  return roundedBox(x, y - 0.121, lean, 0.026, 0.024, 0.0038, 0.0034);
}

/** Panels sewn over a plain upper, which is `d` away, and the opening for the tongue cut into it. */
function sewn(d: number, x: number, y: number, z: number): number {
  const layered = Math.min(d, smax(Math.abs(d) - 0.0018, panels(x, y, z), 0.0016));
  const throat = roundedBox(x, y - 0.1, z - 0.052, 0.0125, 0.06, 0.05, 0.011);
  return smax(layered, -Math.max(throat, -layered - 0.004), 0.002);
}

/** How far under the outside of a shoe all that is in it stays, in metres. */
const IN_SHOE = 0.0035;

/** How far out of a shoe a place is that lies lower than its edge, in metres. Above the edge there is ever more room, or its last, which closes at the top, would shut an ankle in. */
const outOfShoe: Sdf = (x, y, z) => roomyLast(x, y, z) + IN_SHOE - 1.5 * Math.max(y - collarLine(z), 0);

/** The same for the shoe on a foot in the bind pose. */
export function outOfWornShoe({ long, forward }: ShoeFit): Sdf {
  const [footX, , footZ] = BIND_JOINTS.footL;
  return (x, y, z) => outOfShoe(Math.abs(x) - footX, y, (z - forward - footZ) / long);
}

/** A sock up his ankle and his shin, for when the trouser leg rides up. It fills the collar of the shoe back to his heel, and is thinner than the body his trousers are kept off. */
function sock(x: number, y: number, z: number): number {
  const onAnkle = taperedCapsule(x, y, z, 0, 0.06, -0.018, -0.0105, 0.2, 0.005, 0.034, 0.036);
  const overHeel = taperedCapsule(x, y, z, 0, 0.05, -0.036, -0.0105, 0.22, -0.002, 0.032, 0.031);
  const onShin = taperedCapsule(x, y, z, -0.0105, 0.2, 0.005, -0.033, 0.42, 0.024, 0.036, 0.052);
  return Math.max(smax(smin(smin(onAnkle, overHeel, 0.008), onShin, 0.006), y - SOCK_TOP, 0.004), outOfShoe(x, y, z));
}

/** Half as wide and half as thick as a lace is. */
const LACE = { width: 0.0027, thickness: 0.0013 };
const EYELETS = [0.1, 0.079, 0.058, 0.037, 0.016];
/** How far to either side of the middle the eyelets are. */
const EYELET_OUT = 0.0215;

/** Flat laces, pulled snug over the tongue and crossed from eyelet to eyelet, one always over the other, tied in a loose bow. */
const KNOT = onUpper(0, 0.012, 0.0058);

const LACED = laceRuns().map(curved).flatMap((run) => run.slice(1).map((to, i) => ribbon(run[i]!, to)));

function laces(x: number, y: number, z: number): number {
  const [kx, ky, kz] = KNOT;
  const tied = length((x - kx) / 1.25, y - ky, (z - kz) / 1.1) - 0.0046;
  return LACED.reduce((near, piece) => Math.min(near, piece(x, y, z)), tied);
}

function laceRuns(): Vec3[][] {
  const across = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((share) => onUpper(share * EYELET_OUT, EYELETS[0]!, tucked(share)));
  const crossings = EYELETS.slice(1).flatMap((to, i) => [-1, 1].map((side) =>
    [-1, -0.7, -0.4, -0.15, 0.15, 0.4, 0.7, 1].map((share) =>
      onUpper(side * share * EYELET_OUT, lerp(EYELETS[i]!, to, (share + 1) / 2), tucked(share) + (side > 0 ? 0.0021 * smoothstep(0.5, 0.15, Math.abs(share)) : 0)))));
  const bow = [-1, 1].flatMap((side) => [
    [KNOT, onUpper(side * 0.011, 0.02, 0.006), onUpper(side * 0.023, 0.034, 0.007), onUpper(side * 0.029, 0.045, 0.005), onUpper(side * 0.0255, 0.052, 0.0028), onUpper(side * 0.017, 0.043, 0.0032), onUpper(side * 0.008, 0.026, 0.0034), KNOT],
    [KNOT, onUpper(side * 0.007, 0.03, 0.0056), onUpper(side * 0.014, 0.05, 0.0044), onUpper(side * 0.0235, 0.066, 0.0034), onUpper(side * 0.0305, 0.074, 0.0022)],
  ]);
  return [across, ...crossings, ...bow];
}

/** The same way without corners: each corner is cut off a quarter of the way along to the next (Chaikin). */
function curved(run: Vec3[]): Vec3[] {
  const cut = run.slice(1).flatMap((to, i) => [mixed(run[i]!, to, 0.25), mixed(run[i]!, to, 0.75)]);
  return [run[0]!, ...cut, run.at(-1)!];
}

/** How high a lace lies on its way across, by its share of the way out: it dives under the eyestay at the eyelets. */
function tucked(share: number): number {
  return lerp(0.0012, -0.003, smoothstep(0.86, 1, Math.abs(share)));
}

/** The point \`above\` the upper there, seen from straight above. */
function onUpper(x: number, z: number, above: number): Vec3 {
  let [low, high] = [0.03, 0.2];
  for (let step = 0; step < 18; step++) {
    const middle = (low + high) / 2;
    if (lastShape(x, middle, z) - 0.0018 > 0) high = middle;
    else low = middle;
  }
  return [x, low + above, z];
}

/** A length of flat lace from one point to the next, lying face up. */
function ribbon(from: Vec3, to: Vec3): Sdf {
  const run: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const long = Math.hypot(...run);
  const along = scaled(run, 1 / long);
  // Flat on a shoe that slopes down towards the toe and off to the sides.
  const middle = (from[0] + to[0]) / 2;
  const across = cross(along, [16 * middle, 1, 0.45]);
  const side = scaled(across, 1 / Math.hypot(...across));
  const up = cross(side, along);
  return (x, y, z) => {
    const at: Vec3 = [x - from[0], y - from[1], z - from[2]];
    const t = dot(at, along);
    return roundedBox(t - long / 2, dot(at, up), dot(at, side), long / 2 + LACE.thickness, LACE.thickness, LACE.width, LACE.thickness * 0.9);
  };
}

function scaled([x, y, z]: Vec3, by: number): Vec3 {
  return [x * by, y * by, z * by];
}
