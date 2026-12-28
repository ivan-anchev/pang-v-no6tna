import { describe, expect, it } from 'vitest';
import { evenHems, pressFlat } from './finishing';

const [ACROSS, DOWN, CELL] = [41, 41, 0.01];

/** A flat sheet whose threads don't run quite evenly, as in any cloth cut out round a body. */
function unevenSheet() {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < DOWN; row++)
    for (let i = 0; i < ACROSS; i++) {
      positions.push((i + 0.12 * Math.sin(i * 2.1 + row * 3.7)) * CELL, (row + 0.12 * Math.sin(i * 4.3 + row * 1.9)) * CELL, 0);
      if (row === DOWN - 1 || i === ACROSS - 1) continue;
      const a = row * ACROSS + i;
      indices.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
    }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

const SHEET = unevenSheet();
const HANGING_FREE = { hold: () => 0, pressed: () => 8 };

/** The sheet with folds of one breadth across it, a centimetre deep. */
const folded = (breadth: number) => SHEET.positions.map((value, i) => (i % 3 === 2 ? 0.01 * Math.sin((SHEET.positions[i - 2]! / breadth) * 2 * Math.PI) : value));
/** Its vertices well away from the open edges. */
const inside = Array.from({ length: ACROSS * DOWN }, (_, v) => v).filter((v) => v % ACROSS > 10 && v % ACROSS < 30 && v / ACROSS > 10 && v / ACROSS < 30);
const depth = (positions: Float32Array, among: readonly number[] = inside) => Math.max(...among.map((v) => Math.abs(positions[v * 3 + 2]!)));

describe('pressing draped cloth', () => {
  it('takes out small ripples and leaves broad folds', () => {
    expect(depth(pressFlat(folded(0.035), SHEET, HANGING_FREE))).toBeLessThan(0.003);
    expect(depth(pressFlat(folded(0.15), SHEET, HANGING_FREE))).toBeGreaterThan(0.0085);
  });

  it('leaves every thread at its place in the cloth, so that seams stay straight', () => {
    const pressed = pressFlat(SHEET.positions, SHEET, HANGING_FREE);
    const slid = inside.map((v) => Math.hypot(pressed[v * 3]! - SHEET.positions[v * 3]!, pressed[v * 3 + 1]! - SHEET.positions[v * 3 + 1]!));
    expect(Math.max(...slid)).toBeLessThan(0.001);
  });

  it('leaves the folds where none are to be pressed out', () => {
    const crinkled = folded(0.035);
    const middle = ((ACROSS - 1) * CELL) / 2;
    const pressed = pressFlat(crinkled, SHEET, { hold: () => 0, pressed: (x) => (x < middle ? 8 : 0) });
    const across = (v: number) => SHEET.positions[v * 3]!;
    expect(depth(pressed, inside.filter((v) => across(v) < middle - 2 * CELL))).toBeLessThan(0.003);
    const left = inside.filter((v) => across(v) > middle);
    expect(depth(pressed, left)).toBe(depth(crinkled, left));
  });

  it('leaves alone what is sewn on', () => {
    const crinkled = folded(0.035);
    expect(pressFlat(crinkled, SHEET, { ...HANGING_FREE, hold: () => 1 })).toEqual(crinkled);
  });
});

describe('evening the hems of draped cloth', () => {
  const rippled = folded(0.035);
  const row = (row: number) => Array.from({ length: 21 }, (_, i) => row * ACROSS + i + 10);
  const ripple = (positions: Float32Array, vertices: readonly number[]) => Math.max(...vertices.map((v) => Math.abs(positions[v * 3 + 2]!)));

  it('lays them flat, along the edge and in the doubled cloth next to it', () => {
    const evened = evenHems(rippled, SHEET, { hold: () => 0, mesh: CELL });
    expect(ripple(evened, row(0))).toBeLessThan(0.001);
    expect(ripple(evened, row(1))).toBeLessThan(0.003);
  });

  it('leaves the folds above them as they fell', () => {
    const evened = evenHems(rippled, SHEET, { hold: () => 0, mesh: CELL });
    expect(ripple(evened, inside)).toBe(ripple(rippled, inside));
  });
});
