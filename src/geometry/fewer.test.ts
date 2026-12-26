import { expect, test } from 'vitest';
import { fewerTriangles } from './fewer';
import type { Vec3 } from './sdf';
import { collectEdges } from './topology';

/** Squares along each side of the sheet of cloth that is tried here, a centimetre each. */
const SIDE = 20;
const vertices = Array.from({ length: (SIDE + 1) ** 2 }, (_, v) => [v % (SIDE + 1), Math.floor(v / (SIDE + 1))] as const);
const sheet = Uint32Array.from(vertices.flatMap(([x, y], v) => (x < SIDE && y < SIDE ? [v, v + 1, v + SIDE + 2, v, v + SIDE + 2, v + SIDE + 1] : [])));
const bent = (place: (x: number, y: number) => Vec3) => Float32Array.from(vertices.flatMap(([x, y]) => place(x / 100, y / 100)));

const flat = bent((x, y) => [x, y, 0]);
/** Creased across the middle like a roof. */
const creased = bent((x, y) => [x, y, -Math.abs(x - 0.1)]);

const used = (indices: Uint32Array) => [...new Set(indices)].map((v) => vertices[v]!);

test('flat cloth needs next to no triangles and keeps its corners', () => {
  const [few] = fewerTriangles(sheet, [flat], [2]);
  expect(few).toHaveLength(6);
  expect(used(few!)).toEqual(expect.arrayContaining([[0, 0], [SIDE, 0], [0, SIDE], [SIDE, SIDE]]));
});

test('a crease that only one of the shapes has is kept', () => {
  const [few] = fewerTriangles(sheet, [flat, flat, creased], [4]);
  expect(used(few!)).toEqual(expect.arrayContaining([[SIDE / 2, 0], [SIDE / 2, SIDE]]));
});

test('there are no more triangles than asked for, and no holes or doubled ones among them', () => {
  const wavy = bent((x, y) => [x, y, 0.01 * Math.sin(x * 60) * Math.cos(y * 45)]);
  const sets = fewerTriangles(sheet, [wavy, creased], [300, 80]);
  // Closing up an edge takes the two beside it.
  expect(sets.map(({ length }, i) => [300, 80][i]! - length / 3)).toEqual([expect.toBeOneOf([0, 1]), expect.toBeOneOf([0, 1])]);
  for (const indices of sets) {
    const edges = [...collectEdges(indices).values()];
    expect(Math.max(...edges.map(({ opposite }) => opposite.length))).toBe(2);
    // What is open still goes round the outside and nowhere else.
    for (const { a, b, opposite } of edges) if (opposite.length === 1) expect([0, SIDE]).toContain([0, 1].map((axis) => (vertices[a]![axis] === vertices[b]![axis] ? vertices[a]![axis] : -1)).find((at) => at === 0 || at === SIDE));
  }
});

test('each set is made of vertices of the one before', () => {
  const crumpled = bent((x, y) => [x, y, 0.01 * Math.sin(x * 130) * Math.cos(y * 170)]);
  const [more, fewer, fewest] = fewerTriangles(sheet, [crumpled], [400, 200, 60]);
  expect([...new Set(more)]).toEqual(expect.arrayContaining([...new Set(fewer)]));
  expect([...new Set(fewer)]).toEqual(expect.arrayContaining([...new Set(fewest)]));
});
