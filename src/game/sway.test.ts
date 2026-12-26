import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Force } from '../fight/presence';
import type { MatchView } from '../match/match';
import { Sway } from './sway';

const PLACES = [-0.6, 0.6] as const;
const HELD = 0.2;
const PICTURE = 1 / 60;

/** Man 0 hits the other. How far each has gone the way of the blow, in centimetres at his chest and at his feet, in every picture of half a second. */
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
/** How far he is from where the blow has him by then. */
const trembles = (men: Swayed) => men.map(({ struck, strikes }) => Math.abs(struck - strikes));

describe('two men whom a blow holds', () => {
  it.each([1, -1])('he who took it trembles from the first picture on, less and less, until they move again, whichever way it went: %i', (towards) => {
    const off = trembles(swayed({ towards }));
    expect(off[0]).toBeCloseTo(2.5, 1);
    expect(Math.max(...off.slice(pictures / 2))).toBeLessThan(off[0]! * 0.55);
    expect(Math.max(...off.slice(pictures + 1))).toBeLessThan(0.01);
    // It goes both ways, or he would only lean.
    const men = swayed({ towards });
    expect(men.some(({ struck, strikes }) => struck < strikes - 1)).toBe(true);
  });

  it('he who struck leans on into it, further and further, and has let go of it a moment later', () => {
    const leans = swayed().map(({ strikes }) => strikes);
    for (let i = 1; i < pictures; i++) expect(leans[i]).toBeGreaterThan(leans[i - 1]!);
    expect(leans[pictures]).toBeGreaterThan(1);
    expect(Math.abs(leans.at(-1)!)).toBeLessThan(0.1);
  });

  it('neither slides on the floor', () => {
    expect(Math.max(...swayed({ big: true }).map(({ feet }) => feet))).toBeLessThan(0.01);
  });

  it('trembles more the harder it was, and less behind his guard or for whoever wants less motion', () => {
    const [guarded, light, heavy, big, calm] = [swayed({ guarded: true }), swayed({ force: 'light' }), swayed(), swayed({ big: true }), swayed({ calm: true })].map((men) => trembles(men)[0]!);
    expect(guarded).toBeLessThan(light!);
    expect(light).toBeLessThan(heavy!);
    expect(heavy).toBeLessThan(big!);
    expect(calm).toBeLessThan(heavy! / 2);
  });
});
