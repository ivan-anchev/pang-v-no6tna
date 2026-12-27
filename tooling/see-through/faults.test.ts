import { describe, expect, it } from 'vitest';
import type { Layer } from './dressed';
import { faultsIn } from './faults';
import { draw, type Frame } from './picture';

const FRAME: Frame = { middle: [0, 1, 0], half: 0.3, grain: 0.004 };
const [ROUND, UP] = [48, 40];
const [TOP, BOTTOM] = [1.2, 0.8];
const SLEEVE_ENDS = 0.95;

/** A tube round the upright through the origin: its radius at a height and an angle, and which of its squares there are. */
function tube(radius: (y: number, angle: number) => number, from: number, to: number, isThere: (y: number, angle: number) => boolean = () => true) {
  const at = (row: number, column: number) => [from + ((to - from) * row) / UP, (2 * Math.PI * column) / ROUND] as const;
  const positions = Float32Array.from(Array.from({ length: (UP + 1) * ROUND }, (_, v) => {
    const [y, angle] = at(Math.floor(v / ROUND), v % ROUND);
    return [Math.sin(angle) * radius(y, angle), y, Math.cos(angle) * radius(y, angle)];
  }).flat());
  const indices = Uint32Array.from(Array.from({ length: UP * ROUND }, (_, square) => {
    const [row, column] = [Math.floor(square / ROUND), square % ROUND];
    const [a, b] = [square, row * ROUND + ((column + 1) % ROUND)];
    return isThere(...at(row, column)) ? [a, b, a + ROUND, b, b + ROUND, a + ROUND] : [];
  }).flat());
  return { positions, indices, asCut: positions, setBack: new Float32Array(positions.length / 3) };
}

/** An arm that belongs in a sleeve down to where that ends. */
function arm(radius: (y: number, angle: number) => number = () => 0.04): Layer {
  const limb = tube(radius, BOTTOM, TOP);
  return { ...limb, as: 'him', hidden: Float32Array.from({ length: limb.setBack.length }, (_, v) => limb.positions[v * 3 + 1]! - SLEEVE_ENDS) };
}
const sleeve = (from = SLEEVE_ENDS, isThere?: (y: number, angle: number) => boolean): Layer => ({ ...tube(() => 0.05, from, TOP, isThere), as: 'clothes' });

const wrongWith = (...layers: Layer[]) => faultsIn(draw(layers, { yaw: 0, pitch: 0 }, FRAME), FRAME).filter(({ area }) => area > 1).map(({ fault }) => fault);
/** Straight ahead of him, half-way up the sleeve. */
const inFront = (y: number, angle: number) => Math.abs(y - 1.08) < 0.03 && Math.cos(angle) > 0.75;

describe('looking for skin through clothes', () => {
  it('passes an arm in its sleeve', () => {
    expect(wrongWith(arm(), sleeve())).toEqual([]);
  });

  it('passes a sleeve that has slid up a little', () => {
    expect(wrongWith(arm(), sleeve(SLEEVE_ENDS + 0.015))).toEqual([]);
  });

  it('finds an arm that comes through its sleeve', () => {
    expect(wrongWith(arm((y, angle) => (inFront(y, angle) ? 0.06 : 0.04)), sleeve())).toContain('through');
  });

  it('finds an opening where there is none in the sleeve', () => {
    expect(wrongWith(arm(), sleeve(SLEEVE_ENDS, (y, angle) => !inFront(y, angle)))).toEqual(['opening']);
  });

  it('passes an opening with something else in it', () => {
    const plug: Layer = { ...tube(() => 0.045, BOTTOM, TOP), as: 'in the way' };
    expect(wrongWith(arm(), plug, sleeve(SLEEVE_ENDS, (y, angle) => !inFront(y, angle)))).toEqual([]);
  });

  it('says how large it looks', () => {
    const [hole] = faultsIn(draw([arm(), sleeve(SLEEVE_ENDS, (y, angle) => !inFront(y, angle))], { yaw: 0, pitch: 0 }, FRAME), FRAME);
    expect(hole!.area).toBeGreaterThan(20);
    expect(hole!.area).toBeLessThan(60);
  });
});
