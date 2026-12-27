import { describe, expect, it } from 'vitest';
import * as exact from './maths';

/** As worked out by hand to twenty digits, not by any browser. */
const KNOWN: readonly [string, number, number][] = [
  ['sin 1', exact.sin(1), 0.84147098480789650665], ['sin -100', exact.sin(-100), 0.50636564110975879366], ['cos 2', exact.cos(2), -0.41614683654714238700],
  ['tan 0.5', exact.tan(0.5), 0.54630248984379051326], ['asin 0.3', exact.asin(0.3), 0.30469265401539750797], ['acos 0.3', exact.acos(0.3), 1.26610367277949911126],
  ['atan 2', exact.atan(2), 1.10714871779409050302], ['atan2 -1 -1', exact.atan2(-1, -1), -2.35619449019234492885], ['exp 1', exact.exp(1), Math.E], ['exp -7.5', exact.exp(-7.5), 0.00055308437014783358],
  ['log 10', exact.log(10), Math.LN10], ['pow 3 5', exact.pow(3, 5), 243], ['pow 2 0.1', exact.pow(2, 0.1), 1.07177346253629316421], ['pow -2 3', exact.pow(-2, 3), -8],
  ['hypot 3 4 12', exact.hypot(3, 4, 12), 13], ['log1p 0.001', exact.log1p(0.001), 0.00099950033308353317], ['expm1 0.001', exact.expm1(0.001), 0.00100050016670834166], ['tanh 0.5', exact.tanh(0.5), 0.46211715726000975850],
];

describe('sines and powers', () => {
  it.each(KNOWN)('%s is right to the fifteenth digit', (_, value, known) => {
    expect(Math.abs(value - known)).toBeLessThanOrEqual(Math.abs(known) * 1e-15);
  });

  it('are the ones in use, also where a power is written with a sign', () => {
    expect(Math.sin).toBe(exact.sin);
    const [base, power] = [1.1, 7.3];
    expect(base ** power).toBe(exact.pow(base, power));
    expect(-((base + 1) ** (power - 1) ** 0.3)).toBe(-exact.pow(base + 1, exact.pow(power - 1, 0.3)));
  });

  it('have nothing to say of what is no number, and stop at infinity', () => {
    for (const each of [exact.sin, exact.cos, exact.atan, exact.exp, exact.log]) expect(each(NaN)).toBeNaN();
    expect([exact.exp(1000), exact.exp(-1000), exact.log(0), exact.pow(-1.5, 0.5), exact.pow(0, 0)]).toEqual([Infinity, 0, -Infinity, NaN, 1]);
  });
});
