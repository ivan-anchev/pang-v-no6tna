import type { Layer } from './dressed';

/** What a pixel shows: nothing, the outside of his clothes, their inside, him, or what is in the way of all that. */
export const SHOWS = { nothing: 0, cloth: 1, lining: 2, him: 3, inTheWay: 4 } as const;

/** Where he is looked at from, in degrees: round him from straight ahead towards his left, and up. */
export interface From {
  yaw: number;
  pitch: number;
}

/** What a picture takes in: so many metres from a point on, and how many of them there are to a pixel. */
export interface Frame {
  middle: readonly [number, number, number];
  half: number;
  grain: number;
}

/** What each pixel of a picture has in it, seen or not. */
export interface Picture {
  size: number;
  shows: Uint8Array;
  /** How far up his clothes what there is of him belongs, in metres. */
  hidden: Float32Array;
  /** How far in front of him the outside of his clothes is, in metres: less than 0 for behind him. */
  ahead: Float32Array;
  /** How far from that place on him that place on his clothes was cut to be, in metres. */
  apart: Float32Array;
  /** How much light falls there, from 0 to 1. */
  lit: Float32Array;
}

/** Draws him from far off. What is set back is seen where it is, only deeper. */
export function draw(layers: readonly Layer[], { yaw, pitch }: From, { middle, half, grain }: Frame): Picture {
  const size = Math.ceil((2 * half) / grain);
  const blank = (value: number) => new Float32Array(size * size).fill(value);
  const [shows, hidden, lit, ahead, apart] = [new Uint8Array(size * size), blank(NaN), blank(0), blank(NaN), blank(Infinity)];
  const [seen, him, cloth] = [blank(-Infinity), blank(-Infinity), blank(-Infinity)];
  // Whose corner each pixel has, of him and of his clothes: its layer's number and its own.
  const [ofHim, ofCloth] = [new Uint32Array(size * size), new Uint32Array(size * size)];
  const towards = facing(yaw, pitch);
  const [, [, up], [, out]] = towards;
  const height = (pixel: number, depth: number) => middle[1] + (half - Math.floor(pixel / size) * grain) * up + depth * out;
  layers.forEach((layer, number) => {
    const { positions, indices, setBack } = layer;
    const [across, down, near] = projected(positions, towards, middle, half, grain);
    const [outermost, corners] = layer.as === 'him' ? [him, ofHim] : [cloth, ofCloth];
    eachPixel(size, indices, across, down, near, (pixel, depth, corner, outside, slopeAcross, slopeDown) => {
      // Only cloth has an inside to be seen, and nothing is seen below the floor.
      if ((layer.as !== 'clothes' && !outside) || height(pixel, depth) < 0) return;
      if (outside && layer.as !== 'in the way' && depth > outermost[pixel]!) {
        outermost[pixel] = depth;
        corners[pixel] = number * LAYER + corner;
        if (layer.as === 'him') hidden[pixel] = layer.hidden[corner]!;
      }
      const shown = depth - setBack[corner]!;
      if (shown <= seen[pixel]!) return;
      seen[pixel] = shown;
      shows[pixel] = layer.as === 'clothes' ? SHOWS[outside ? 'cloth' : 'lining'] : SHOWS[layer.as === 'him' ? 'him' : 'inTheWay'];
      lit[pixel] = light(slopeAcross, slopeDown, grain);
    });
  });
  for (let pixel = 0; pixel < ahead.length; pixel++) {
    if (him[pixel] === -Infinity || cloth[pixel] === -Infinity) continue;
    ahead[pixel] = cloth[pixel]! - him[pixel]!;
    apart[pixel] = between(layers, ofHim[pixel]!, ofCloth[pixel]!);
  }
  return { size, shows, hidden, ahead, apart, lit };
}

/** More than any layer has vertices. */
const LAYER = 2 ** 24;

function between(layers: readonly Layer[], one: number, other: number): number {
  const [a, b] = [one, other].map((corner) => ({ from: (corner % LAYER) * 3, at: layers[Math.floor(corner / LAYER)]!.asCut })) as [{ from: number; at: Float32Array }, { from: number; at: Float32Array }];
  return Math.hypot(a.at[a.from]! - b.at[b.from]!, a.at[a.from + 1]! - b.at[b.from + 1]!, a.at[a.from + 2]! - b.at[b.from + 2]!);
}

type Way = readonly [number, number, number];

/** The three ways of a picture: to its right, up in it, and out of it. */
function facing(yaw: number, pitch: number): readonly [Way, Way, Way] {
  const [cy, sy, cp, sp] = [yaw, pitch].flatMap((degrees) => [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]) as [number, number, number, number];
  return [[cy, 0, -sy], [-sp * sy, cp, -sp * cy], [cp * sy, sp, cp * cy]];
}

/** Where each point is in the picture, in pixels, and how near, in metres. */
function projected(positions: Float32Array, [right, up, out]: readonly [Way, Way, Way], middle: Frame['middle'], half: number, grain: number): readonly [Float32Array, Float32Array, Float32Array] {
  const count = positions.length / 3;
  const [across, down, near] = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]! - middle[0], positions[v * 3 + 1]! - middle[1], positions[v * 3 + 2]! - middle[2]];
    across[v] = (x * right[0] + y * right[1] + z * right[2] + half) / grain;
    down[v] = (half - x * up[0] - y * up[1] - z * up[2]) / grain;
    near[v] = x * out[0] + y * out[1] + z * out[2];
  }
  return [across, down, near];
}

type Visit = (pixel: number, depth: number, corner: number, outside: boolean, slopeAcross: number, slopeDown: number) => void;

/** Every pixel that has its middle in a triangle, with how near that is there and one of its corners. */
function eachPixel(size: number, indices: Uint32Array, across: Float32Array, down: Float32Array, near: Float32Array, visit: Visit): void {
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]!, b = indices[t + 1]!, c = indices[t + 2]!;
    const ax = across[a]!, ay = down[a]!, bx = across[b]! - ax, by = down[b]! - ay, cx = across[c]! - ax, cy = down[c]! - ay;
    const twice = bx * cy - by * cx;
    if (twice === 0) continue;
    const top = Math.max(0, Math.ceil(ay + Math.min(0, by, cy))), bottom = Math.min(size - 1, Math.floor(ay + Math.max(0, by, cy)));
    const left = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx))), right = Math.min(size - 1, Math.floor(ax + Math.max(0, bx, cx)));
    if (top > bottom || left > right) continue;
    const toB = near[b]! - near[a]!, toC = near[c]! - near[a]!;
    const slopeAcross = (toB * cy - toC * by) / twice, slopeDown = (toC * bx - toB * cx) / twice;
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const v = ((x - ax) * cy - (y - ay) * cx) / twice, w = ((y - ay) * bx - (x - ax) * by) / twice;
        if (v >= 0 && w >= 0 && v + w <= 1) visit(y * size + x, near[a]! + slopeAcross * (x - ax) + slopeDown * (y - ay), a, twice < 0, slopeAcross, slopeDown);
      }
  }
}

/** From above and a little to one side. */
function light(across: number, down: number, grain: number): number {
  const [x, y] = [-across / grain, down / grain];
  return Math.max(0.15, (0.6 - 0.35 * x + 0.7 * y) / Math.hypot(1, x, y));
}
