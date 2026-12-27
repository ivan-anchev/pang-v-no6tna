import { Vector3 } from 'three';
import type { Spot } from '../../character/motion/stroll';
import { BREATHER } from '../../match/rules';
import { eased, towards, type Shot } from '../shot';

/** How near it goes and how high, in metres, what height it looks at and how much it takes in, in degrees. */
const AFTER_HIM = { near: 4.9, height: 1.05, at: 1.08, lens: 30 };
/** When it sets off and how long it takes, there and back, in seconds. */
const EASES = { in: { from: 1.2, takes: 2.6 }, out: { takes: 2.7 } };
/** How far to either side of its middle they may be, and how far apart the man who waits and the pillar have to be, for him not to hide the other one there: metres across for each metre off. */
const FITS = { within: 0.385, apart: 0.19 };
/** How far it looks for a place from where it can see all that, and how finely, in metres. */
const LOOKS = { within: 2.4, every: 0.1 };

type Place = Pick<Spot, 'along' | 'near'>;

/** As the fight is filmed from the `side`, and in between a little after him who goes, with both men in the picture: one shot, from the fight's own side. */
export function shotOf(side: Shot, { stays, goes, pillar }: { stays: Place; goes: Place; pillar: Place }): (time: number) => Shot {
  const { near, height, at, lens } = AFTER_HIM;
  const middle = middleFor([stays, goes, pillar], near);
  const after: Shot = { from: new Vector3(middle, height, near), at: new Vector3(middle, at, 0), lens, aperture: 0 };
  return (time) => towards(side, after, eased(time - EASES.in.from, EASES.in.takes) * (1 - eased(time - BREATHER.lasts + EASES.out.takes, EASES.out.takes)));
}

/** Where along the stage it goes from the middle between the two, no further than it has to, to see whoever `stays`, where the other one is back in the end, and him at the pillar. */
function middleFor([stays, goes, pillar]: readonly [Place, Place, Place], near: number): number {
  const between = (stays.along + goes.along) / 2;
  const steps = Math.round(LOOKS.within / LOOKS.every);
  const all = Array.from({ length: 2 * steps + 1 }, (_, i) => between + (i - steps) * LOOKS.every);
  const missesBy = (middle: number) => {
    const [one, other, there] = [stays, goes, pillar].map((place) => (place.along - middle) / (near - place.near)) as [number, number, number];
    const outside = Math.max(0, ...[one, other, there].map((each) => Math.abs(each) - FITS.within));
    return 10 * outside + Math.max(0, FITS.apart - Math.abs(one - there)) + 0.001 * Math.abs(middle - between);
  };
  return all.reduce((best, each) => (missesBy(each) < missesBy(best) ? each : best));
}
