import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Force } from '../fight/presence';
import type { MatchView } from '../match/match';
import { Sway } from './sway';

const PLACES = [-0.6, 0.6] as const;
const HELD = 0.2;
const PICTURE = 1 / 60;

/** Man 0 hits the other. How far each has gone the way of the blow, in centimetres at his chest and at his feet, in every picture of half a second from the one it lands in. */
function swayed({ force = 'heavy', guarded = false, big = false, calm = false, towards = 1 }: { force?: Force; guarded?: boolean; big?: boolean; calm?: boolean; towards?: number } = {}) {
  const sway = new Sway(calm);
  const match = {
    men: PLACES.map((place) => ({ place })),
    happenings: [{ time: 0, what: guarded ? 'guarded' : 'landed', by: 0, on: 1, zone: 'chest', force, height: 'high', at: [0.5, 1.3, 0], way: [towards, 0, 0], damage: 5, guarded, inARow: 1, held: HELD, big }],
  } as unknown as MatchView;
  const gone = (corner: 0 | 1, height: number) => {
    const { position, quaternion } = sway.stands[corner];
    return (new Vector3(PLACES[corner], height, 0).applyQuaternion(quaternion).add(position).x - PLACES[corner]) * towards * 100;
  };
  return Array.from({ length: 30 }, (_, i) => {
    sway.follow(match, i === 0 ? 0 : PICTURE);
    return { struck: gone(1, 1.3), strikes: gone(0, 1.3), feet: Math.max(Math.abs(gone(0, 0)), Math.abs(gone(1, 0))) };
  });
}
type Swayed = ReturnType<typeof swayed>;

const pictures = Math.round(HELD / PICTURE);
const most = (men: Swayed) => Math.max(...men.map(({ struck }) => struck));

describe('two men whom a blow holds', () => {
  it.each([1, -1])('he who took it trembles off what struck him, less and less, until they move again, whichever way it went: %i', (towards) => {
    const men = swayed({ towards });
    expect(most(men.slice(0, 4))).toBeGreaterThan(1.9);
    expect(most(men)).toBeLessThan(2.5);
    expect(most(men.slice(pictures / 2))).toBeLessThan(1.25);
    expect(most(men.slice(pictures + 1))).toBeLessThan(0.01);
    // He comes back again and again, or he would only lean.
    expect(men.filter(({ struck }, i) => i > 0 && i < pictures && struck < men[i - 1]!.struck && struck < men[i + 1]!.struck).length).toBeGreaterThan(1);
  });

  it('it never gets deeper into him than where it landed, and there it is in the picture that shows it land', () => {
    const men = swayed({ big: true });
    expect(men[0]!.struck).toBeCloseTo(0, 5);
    expect(Math.min(...men.map(({ struck }) => struck))).toBeGreaterThan(-1e-6);
  });

  it('he who struck is left to what he does himself, and neither slides on the floor', () => {
    const men = swayed({ big: true });
    expect(Math.max(...men.map(({ strikes }) => Math.abs(strikes)))).toBe(0);
    expect(Math.max(...men.map(({ feet }) => feet))).toBeLessThan(0.01);
  });

  it('trembles more the harder it was, and less behind his guard or for whoever wants less motion', () => {
    const [guarded, light, heavy, big, calm] = [swayed({ guarded: true }), swayed({ force: 'light' }), swayed(), swayed({ big: true }), swayed({ calm: true })].map(most) as [number, number, number, number, number];
    expect(guarded).toBeLessThan(light);
    expect(light).toBeLessThan(heavy);
    expect(heavy).toBeLessThan(big);
    expect(calm).toBeLessThan(heavy / 2);
  });
});
