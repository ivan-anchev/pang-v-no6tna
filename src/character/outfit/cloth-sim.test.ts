import { describe, expect, it } from 'vitest';
import { linkCloth } from './cloth-links';
import { ClothSim } from './cloth-sim';

const [ACROSS, DOWN, CELL] = [12, 14, 0.0135];
const PER_SHEET = ACROSS * DOWN;

/** How far off the floor the top of a sheet is, in metres. */
const UP = 1;

/** Two sheets side by side, the front of each towards the other, like the inside of a sleeve and the side of a jacket. */
function facingSheets(apart: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [sheet, z] of [0, apart].entries())
    for (let row = 0; row < DOWN; row++)
      for (let i = 0; i < ACROSS; i++) {
        positions.push(i * CELL, UP - row * CELL, z);
        if (row === DOWN - 1 || i === ACROSS - 1) continue;
        const a = sheet * PER_SHEET + row * ACROSS + i;
        const quad = [a, a + ACROSS, a + 1, a + 1, a + ACROSS, a + ACROSS + 1];
        indices.push(...(sheet === 0 ? quad : quad.reverse()));
      }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

describe('cloth being draped', () => {
  it('comes to lie on the floor', () => {
    const sheets = facingSheets(0.05);
    const sim = new ClothSim({ ...sheets, links: linkCloth(sheets, { slack: () => 1, firmness: () => 0.3 }), hold: new Float32Array(PER_SHEET * 2), limb: new Uint8Array(PER_SHEET * 2) });
    for (let i = 0; i < 400; i++) sim.step(sheets.positions, []);
    const heights = sim.positions.filter((_, i) => i % 3 === 1);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
    expect(heights.toSorted()[0]).toBeLessThan(0.01);
  });

  it('goes back to its own side of other cloth when a quick bend has carried it through', () => {
    const sheets = facingSheets(0.05);
    const sim = new ClothSim({
      ...sheets,
      links: linkCloth(sheets, { slack: () => 1, firmness: () => 0.3 }),
      hold: new Float32Array(PER_SHEET * 2),
      limb: new Uint8Array(PER_SHEET * 2),
    });
    const nearerBy = (distance: number) => sim.carry(sheets.positions.map((value, i) => (i % 3 === 2 && i >= PER_SHEET * 3 ? value - distance : value)), sheets.positions);
    const settle = (steps: number) => {
      for (let i = 0; i < steps; i++) sim.step(sheets.positions, []);
    };
    nearerBy(0.036);
    settle(3);
    nearerBy(0.022);
    settle(60);
    const between = (row: number, i: number) => sim.positions[(PER_SHEET + row * ACROSS + i) * 3 + 2]! - sim.positions[(row * ACROSS + i) * 3 + 2]!;
    for (let row = 0; row < DOWN; row++) for (let i = 0; i < ACROSS; i++) expect(between(row, i)).toBeGreaterThan(0.004);
  });
});
