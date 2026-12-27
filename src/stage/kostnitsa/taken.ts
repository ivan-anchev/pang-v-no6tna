import { Vector3 } from 'three';
import { vec2 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import written from './taken/taken.json';

/** A pair of numbers that JSON can only call a list. */
const pair = ([a, b]: readonly number[]): readonly [number, number] => [a!, b!];

/** Part of the view all round: which way its middle looks, in radians to the right of ahead, and how far it reaches. */
export interface Region {
  name: string;
  towards: number;
  eitherSide: number;
  /** How much further than that it was photographed, on either side. */
  spare: number;
  lowest: number;
  highest: number;
  /** How many patches across and down the distances of its layers are kept for, and that of whatever is in front. */
  patches: readonly [number, number];
  fronts: readonly [number, number];
}

/** A picture of level ground taken from straight above. The edges are in metres, along x and z. */
export interface Sheet {
  name: string;
  left: number;
  right: number;
  back: number;
  front: number;
}

const patchesOf: Record<string, number[]> = written.patches;
const frontsOf: Record<string, number[]> = written.fronts;
const [x, y, z] = written.centre as [number, number, number];

/** Where Blender took everything far off from. Its y runs ahead and its z up. */
export const CENTRE = new Vector3(x, z, -y);
/** How high the square round the platform is, from the floor of the fight. */
export const GROUND = written.ground;
/** What the brightest colour in a picture stands for. */
export const WHITE = written.white;
export const REGIONS: readonly Region[] = written.regions.map(({ name, towards, either_side, spare, lowest, highest }) => ({ name, towards, eitherSide: either_side, spare, lowest, highest, patches: pair(patchesOf[name]!), fronts: pair(frontsOf[name]!) }));
export const PROBE = pair(written.probe);
export const SKY = pair(written.sky);

/** How wide the tile of slabs is that the square is paved with, and what the average of it was kept as. */
export const PAVING = written.paving;
export const GRAIN_METRES = written.grain;
/** The edges of the platform, along x and z, and how wide the stones along them are. */
export const PLATFORM = { left: written.platform.left, right: written.platform.right, back: -written.platform.back, front: -written.platform.front, coping: written.coping };

const [across, ahead, up] = written.sun.towards as [number, number, number];
/** The sun stands `towards` there. `radiance` is what a white stone square to it throws back. */
export const SUN = {
  towards: new Vector3(across, up, -ahead),
  strength: written.sun.strength,
  colour: written.sun.colour as [number, number, number],
  radiance: written.sun.colour.map((each) => (each * written.sun.strength) / Math.PI) as [number, number, number],
};

/** Stones that the game draws in full. `texel` is how much stone one pixel of their picture shows, in metres. */
export type Stones = (typeof written.stones)[number];
export const STONES: readonly Stones[] = written.stones;
export type Plants = (typeof written.plants)[number];
export const PLANTS: readonly Plants[] = written.plants;
/** Petals, bits of leaves and small stones that lie about on the platform. */
export const LITTER = written.litter;
/** The lamps and flagpoles, and the heads of the poles that carry flags. */
export const POSTS = written.posts;
export const FLAGPOLES = written.flags.poles.map(([right, before, high]) => new Vector3(right, high, -before!));

/** Somebody on the square, or two together: where their picture hangs, where each of them stands, where on the film its first moment is and how far apart the others are, and what they do. */
export type Person = (typeof written.people)[number];
export const PEOPLE: readonly Person[] = written.people;

/** The sheet of that name. */
export function sheet(name: string): Sheet {
  const found = written.sheets.find((each) => each.name === name);
  if (!found) throw new Error(`Nothing called ${name} was photographed from above`);
  return { name, left: found.left, right: found.right, back: -found.back, front: -found.front };
}

/** Where a sheet shows a point, from 0 to 1 across and from front to back. */
export const placeOn = ({ left, right, back, front }: Sheet, at: Node<'vec3'>): Node<'vec2'> => vec2(at.x.sub(left).div(right - left), at.z.sub(front).div(back - front));
