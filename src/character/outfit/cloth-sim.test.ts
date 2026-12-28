import { describe, expect, it } from 'vitest';
import { lerp, type Vec3 } from '../../geometry/sdf';
import { linkCloth } from './cloth-links';
import { ClothSim, type Collider } from './cloth-sim';

const [ACROSS, DOWN, CELL] = [12, 14, 0.0135];
const PER_SHEET = ACROSS * DOWN;

/** Two sheets side by side, their tops `up` metres off the floor, the front of each towards the other, like the inside of a sleeve and the side of a jacket. */
function facingSheets(apart: number, up = 1) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [sheet, z] of [0, apart].entries())
    for (let row = 0; row < DOWN; row++)
      for (let i = 0; i < ACROSS; i++) {
        positions.push(i * CELL, up - row * CELL, z);
        if (row === DOWN - 1 || i === ACROSS - 1) continue;
        const a = sheet * PER_SHEET + row * ACROSS + i;
        const quad = [a, a + ACROSS, a + 1, a + 1, a + ACROSS, a + ACROSS + 1];
        indices.push(...(sheet === 0 ? quad : quad.reverse()));
      }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

const [AROUND, LONG] = [32, 20];

/** A tube of cloth hanging round the vertical through the origin, from 1 m up. Each row starts in front. */
function trouserLeg() {
  const radius = (AROUND * CELL) / (2 * Math.PI);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < LONG; row++)
    for (let i = 0; i < AROUND; i++) {
      const turn = (i / AROUND) * 2 * Math.PI;
      positions.push(radius * Math.sin(turn), 1 - row * CELL, radius * Math.cos(turn));
      if (row === LONG - 1) continue;
      const [a, b] = [row * AROUND + i, row * AROUND + ((i + 1) % AROUND)];
      indices.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

/** As far from him as a loose sleeve gets, in metres. */
const STRAYS = 0.18;

describe('cloth being draped', () => {
  it('comes to lie on the floor', () => {
    const sheets = facingSheets(0.05, 0.3);
    const sim = new ClothSim({ ...sheets, links: linkCloth(sheets, { slack: () => 1, firmness: () => 0.3 }), hold: new Float32Array(PER_SHEET * 2), limb: new Uint8Array(PER_SHEET * 2), strays: STRAYS });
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
      strays: STRAYS,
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

  it('never comes off him, even where nothing holds it', () => {
    const sheets = facingSheets(0.05);
    const sim = new ClothSim({ ...sheets, links: linkCloth(sheets, { slack: () => 1, firmness: () => 0.3 }), hold: new Float32Array(PER_SHEET * 2), limb: new Uint8Array(PER_SHEET * 2), strays: STRAYS });
    for (let i = 0; i < 200; i++) sim.step(sheets.positions, []);
    sim.positions.forEach((value, i) => expect(Math.abs(value - sheets.positions[i]!)).toBeLessThan(0.2));
  });

  it('stays round a leg that his belly squeezes it against', () => {
    const LEG = 3;
    const tube = trouserLeg();
    const sim = new ClothSim({
      ...tube,
      links: linkCloth(tube, { slack: () => 1, firmness: () => 0.3 }),
      hold: Float32Array.from({ length: AROUND * LONG }, (_, v) => (v < AROUND ? 1 : 0)),
      limb: new Uint8Array(AROUND * LONG).fill(LEG),
      strays: STRAYS,
    });
    const post = (from: Vec3, to: Vec3, radius: number, limb: number): Collider => ({ from: Float64Array.from(from), to: Float64Array.from(to), fromRadius: radius, toRadius: radius, limbs: [limb, limb], pushes: () => true, padding: 0 });
    const leg = post([0, 1.2, 0], [0, 0.6, 0], 0.05, LEG);
    const belly = (z: number) => post([-0.3, 0.86, z], [0.3, 0.86, z], 0.1, 0);
    // It comes from the front until it reaches right through the leg.
    for (let i = 0; i < 40; i++) sim.step(tube.positions, [leg, belly(lerp(0.2, 0.04, Math.min(1, i / 25)))]);
    for (let i = 0; i < 40; i++) sim.step(tube.positions, [leg]);
    for (const row of [6, 10, 14]) expect(sim.positions[row * AROUND * 3 + 2]).toBeGreaterThan(0);
  });
});
