/*
 * Sines, powers and the like, worked out with nothing but + - * / and square roots, which every browser rounds alike. A browser's own may
 * differ in the last digit from another's, and two fights that differ there soon are two different fights.
 *
 * The polynomials and the way arguments are cut down to where they hold are those of FDLIBM, by Sun Microsystems, which gave everybody
 * leave to use, copy, modify and distribute it as long as this notice stays: Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 */

/** The two halves of a number, to read and set its exponent by. The high one is the second wherever a browser runs. */
const number = new Float64Array(1);
const halves = new Uint32Array(number.buffer);

/** 2 to the power of a whole number from -1022 to 1023. */
function twoTo(power: number): number {
  halves[0] = 0;
  halves[1] = (power + 1023) << 20;
  return number[0]!;
}

/** `x` times 2 to the power of a whole number, in two goes where one can't hold it. */
function scaled(x: number, power: number): number {
  const half = power >> 1;
  return x * twoTo(half) * twoTo(power - half);
}

/** `coefficients[0]` + `coefficients[1]` x + … */
function polynomial(x: number, coefficients: readonly number[]): number {
  let sum = 0;
  for (let i = coefficients.length - 1; i >= 0; i--) sum = sum * x + coefficients[i]!;
  return sum;
}

const HALF_PI = { inverse: 6.36619772367581382433e-1, high: 1.57079632673412561417, middle: 6.0771005063039659766e-11, low: 2.02226624879595063154e-21 };
/** Up to here `high` and `middle` can be taken off so many times without being rounded. Further out there is no saying how far round it is to the last digit, so whole turns come off as they are. */
const FAR_ROUND = 1e6;
const SINE_FIRST = -1.66666666666666324348e-1;
const SINE = [8.33333333332248946124e-3, -1.98412698298579493134e-4, 2.75573137070700676789e-6, -2.50507602534068634195e-8, 1.58969099521155010221e-10];
const COSINE = [4.16666666666666019037e-2, -1.38888888888741095749e-3, 2.48015872894767294178e-5, -2.75573143513906633035e-7, 2.0875723212981748279e-9, -1.13596475577881948265e-11];

/** The sine of `x` a number of quarter turns on: the cosine is one. */
function turned(x: number, quarters: number): number {
  const near = Math.abs(x) < FAR_ROUND ? x : x % (2 * Math.PI);
  const nearest = Math.round(near * HALF_PI.inverse);
  const most = near - nearest * HALF_PI.high;
  const middle = nearest * HALF_PI.middle;
  const angle = most - middle;
  /** What rounding has taken from it. */
  const rest = most - angle - middle - nearest * HALF_PI.low;
  // Not a number has no quarter either, and comes out as it went in.
  const quarter = (nearest + quarters) & 3;
  const value = quarter & 1 ? cosineNearZero(angle, rest) : sineNearZero(angle, rest);
  return quarter & 2 ? -value : value;
}

function sineNearZero(x: number, rest: number): number {
  const z = x * x;
  const cubed = z * x;
  return x - (z * (0.5 * rest - cubed * polynomial(z, SINE)) - rest - cubed * SINE_FIRST);
}

function cosineNearZero(x: number, rest: number): number {
  const z = x * x;
  const half = 0.5 * z;
  const one = 1 - half;
  return one + (1 - one - half + (z * z * polynomial(z, COSINE) - x * rest));
}

export const sin = (x: number): number => (x === 0 ? x : turned(x, 0));
export const cos = (x: number): number => turned(x, 1);
export const tan = (x: number): number => (x === 0 ? x : turned(x, 0) / turned(x, 1));

const ARC = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.1111110405462355788e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.6531572744216915527e-2, 1.62858201153657823623e-2];
/** From where on an angle is taken from a known one, how its tangent then goes, and that one in two parts. */
const KNOWN_ANGLES: readonly { from: number; tangent: (x: number) => number; high: number; low: number }[] = [
  { from: 2.4375, tangent: (x) => -1 / x, high: 1.570796326794896558, low: 6.12323399573676603587e-17 },
  { from: 1.1875, tangent: (x) => (x - 1.5) / (1 + 1.5 * x), high: 9.82793723247329054082e-1, low: 1.39033110312309984516e-17 },
  { from: 0.6875, tangent: (x) => (x - 1) / (x + 1), high: 7.85398163397448278999e-1, low: 3.06161699786838301793e-17 },
  { from: 0.4375, tangent: (x) => (2 * x - 1) / (2 + x), high: 4.63647609000806093515e-1, low: 2.26987774529616870924e-17 },
];

export function atan(x: number): number {
  if (x < 0) return -atan(-x);
  const known = KNOWN_ANGLES.find(({ from }) => x >= from);
  const near = known ? known.tangent(x) : x;
  const z = near * near;
  const less = near * z * polynomial(z, ARC);
  return known ? known.high - (less - known.low - near) : near - less;
}

const PI_LOW = 1.2246467991473531772e-16;

export function atan2(y: number, x: number): number {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  const isBehind = x < 0 || Object.is(x, -0);
  const up = Math.abs(y);
  if (up === 0) return isBehind ? withSignOf(y, Math.PI) : y;
  const slope = up === Infinity && Math.abs(x) === Infinity ? 1 : up / Math.abs(x);
  const angle = atan(slope);
  return withSignOf(y, isBehind ? Math.PI - (angle - PI_LOW) : angle);
}

const withSignOf = (sign: number, value: number): number => (sign < 0 || Object.is(sign, -0) ? -value : value);

export const asin = (x: number): number => (x === 0 ? x : atan2(x, Math.sqrt((1 - x) * (1 + x))));
export const acos = (x: number): number => 2 * atan2(Math.sqrt(1 - x), Math.sqrt(1 + x));

const LN2 = { inverse: 1.442695040888963387, high: 6.9314718036912381649e-1, low: 1.90821492927058770002e-10 };
const EXPONENT = [1.66666666666666019037e-1, -2.77777777770155933842e-3, 6.61375632143793436117e-5, -1.6533902205465251539e-6, 4.13813679705723846039e-8];
/** Past these there is only infinity, and nothing. */
const EXPONENTS = { most: 709.782712893383973096, least: -745.13321910194110842 };

export function exp(x: number): number {
  if (Number.isNaN(x)) return x;
  if (x > EXPONENTS.most) return Infinity;
  if (x < EXPONENTS.least) return 0;
  const doublings = Math.round(x * LN2.inverse);
  const [high, low] = [x - doublings * LN2.high, doublings * LN2.low];
  const near = high - low;
  const z = near * near;
  const c = near - z * polynomial(z, EXPONENT);
  return scaled(1 - (low - (near * c) / (2 - c) - high), doublings);
}

const LOGARITHM = [6.66666666666673513e-1, 3.999999999940941908e-1, 2.857142874366239149e-1, 2.222219843214978396e-1, 1.818357216161805012e-1, 1.531383769920937332e-1, 1.479819860511658591e-1];
/** Anything smaller has fewer digits, until it is this many times as large. */
const SMALLEST_NORMAL = 2.2250738585072014e-308;
const LIFTS = { by: 18014398509481984, doublings: 54 };

export function log(x: number): number {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN;
  if (x === Infinity) return x;
  if (x < SMALLEST_NORMAL) return log(x * LIFTS.by) - LIFTS.doublings * Math.LN2;
  number[0] = x;
  let doublings = (halves[1]! >>> 20) - 1023;
  halves[1] = (halves[1]! & 0xfffff) | (1023 << 20);
  // Between the root of a half and that of two, for what is left to be near nothing.
  if (number[0] > Math.SQRT2) [number[0], doublings] = [number[0] / 2, doublings + 1];
  const f = number[0] - 1;
  const half = 0.5 * f * f;
  const s = f / (2 + f);
  const z = s * s;
  return doublings * LN2.high - (half - (s * (half + z * polynomial(z, LOGARITHM)) + doublings * LN2.low) - f);
}

/** Up to this whole power it is multiplied out. */
const MULTIPLIED = 64;

export function pow(base: number, power: number): number {
  if (power === 0) return 1;
  if (Number.isInteger(power) && Math.abs(power) <= MULTIPLIED) return power > 0 ? multiplied(base, power) : 1 / multiplied(base, -power);
  if (power === 0.5 && base > 0) return Math.sqrt(base);
  const isWhole = Number.isInteger(power);
  if (Math.abs(base) === 1 && Math.abs(power) === Infinity) return NaN;
  if (base < 0 && !isWhole && Number.isFinite(base) && Number.isFinite(power)) return NaN;
  const value = exp(power * log(Math.abs(base)));
  return (base < 0 || Object.is(base, -0)) && isWhole && power % 2 !== 0 ? -value : value;
}

function multiplied(base: number, power: number): number {
  let [product, square] = [1, base];
  for (let left = power; left > 0; left >>= 1) {
    if (left & 1) product *= square;
    square *= square;
  }
  return product;
}

/** For lengths in metres and the like: it doesn't mind squares too large or too small to be written down. */
export function hypot(...sides: number[]): number {
  let sum = 0;
  for (const side of sides) sum += side * side;
  return Math.sqrt(sum);
}

export function log1p(x: number): number {
  const u = 1 + x;
  if (u === 1 || u === Infinity) return x;
  if (u === 0) return -Infinity;
  // What rounding has taken from 1 + x is put back.
  return log(u) - (u - 1 - x) / u;
}

export function expm1(x: number): number {
  const u = exp(x);
  if (u === 1) return x;
  if (u - 1 === -1) return -1;
  return u === Infinity ? u : ((u - 1) * x) / log(u);
}

export function tanh(x: number): number {
  if (Math.abs(x) > 22) return Math.sign(x);
  const twice = expm1(2 * x);
  return twice / (twice + 2);
}
