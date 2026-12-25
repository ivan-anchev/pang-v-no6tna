import { Matrix4, Vector3 } from 'three';
import { PAVING, spot, type Seen } from '../layout';
import type { Paint, Solids } from '../solid/solids';

const STEEL: Paint = { colour: 0xb4b7bb, roughness: 0.45 };
const DARK: Paint = { colour: 0x33373a, roughness: 0.6 };
const UNDERNEATH: Paint = { colour: 0x4a4644 };
const POLE: Paint = { colour: 0xe3e3e0, roughness: 0.5 };

/** The tall lamp with its ring of discs, and the flagpoles. */
export function buildStreet(solids: Solids): void {
  buildLamp(solids, [19.25, 54]);
  for (const lamp of LAMPS) buildSmallLamp(solids, lamp);
  for (const pole of POLES) buildPole(solids, pole);
}

/** Smaller ones along the avenue on the left, and on the right. */
const LAMPS: readonly Seen[] = [[-42, 38], [-41, 24], [-40, 11], [-39, -2], [-38, -16], [44, 18], [44, 2], [44, -14]];

/** Bare ones in front of the white hall, and three with flags by the tower. */
export const FLAGGED: readonly Seen[] = [[-36.5, 82], [-34.9, 81], [-33.3, 80]];
const POLES: readonly Seen[] = [[20.4, 50], [21.9, 49.4], [23.4, 48.8], ...FLAGGED];
export const POLE_TOP = 9.2;

const upright = (at: Seen): Matrix4 => new Matrix4().setPosition(spot(at, 0));
/** Stands wheels on edge flat, so that they lie. */
const lying = (at: Seen, up: number): Matrix4 => new Matrix4().makeRotationX(-Math.PI / 2).setPosition(spot(at, up));
/** The same, but they show their faces to whoever stands below. */
const hanging = (at: Seen, up: number): Matrix4 => new Matrix4().makeRotationX(Math.PI / 2).setPosition(spot(at, up));

function buildPole(solids: Solids, at: Seen): void {
  solids.box(upright(at), [-0.045, 0.045], [PAVING, POLE_TOP], [-0.045, 0.045], POLE);
}

/** A post with a white globe on either side. */
function buildSmallLamp(solids: Solids, at: Seen): void {
  const top = PAVING + 4.6;
  solids.box(upright(at), [-0.07, 0.07], [PAVING, top], [-0.07, 0.07], DARK).box(upright(at), [-0.05, 0.05], [top - 0.1, top], [-0.6, 0.6], DARK);
  for (const side of [-0.6, 0.6]) solids.ring(lying([at[0], at[1] - side], top), [0, 0], [0, 0.22], [0, 0.4], { colour: 0xe4e0d4 }, 14);
}

/** Eight discs in a ring round the head of a post, each in two tiers and dark underneath. */
const LAMP = { top: 17.95, ring: 1.82, discs: 8, tiers: [{ radius: 0.52, from: 0, to: 0.29 }, { radius: 0.56, from: 0.31, to: 0.6 }] } as const;

function buildLamp(solids: Solids, at: Seen): void {
  const { top, ring, discs, tiers } = LAMP;
  solids.box(upright(at), [-0.13, 0.13], [PAVING, top], [-0.13, 0.13], STEEL);
  for (let i = 0; i < discs; i++) {
    const turn = (i / discs) * 2 * Math.PI;
    const disc: Seen = [at[0] + Math.cos(turn) * ring, at[1] - Math.sin(turn) * ring];
    for (const { radius, from, to } of tiers) solids.ring(lying(disc, top - to), [0, 0], [0, radius], [0, to - from], STEEL, 20);
    solids.ring(hanging(disc, top - 0.6), [0, 0], [0, 0.56], [0, 0.005], UNDERNEATH, 20);
    const arm = new Matrix4().makeBasis(new Vector3(Math.cos(turn), 0, Math.sin(turn)), new Vector3(0, 1, 0), new Vector3(-Math.sin(turn), 0, Math.cos(turn))).setPosition(spot(at, 0));
    solids.box(arm, [0, ring], [top - 0.12, top - 0.02], [-0.04, 0.04], STEEL);
  }
}
