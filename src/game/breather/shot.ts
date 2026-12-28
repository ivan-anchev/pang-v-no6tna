import { Vector3 } from 'three';
import type { Spot } from '../../character/motion/stroll';
import { BREATHER } from '../../match/rules';
import { looksOutBehind } from '../../stage/kostnitsa/onlookers';
import { eased, towards, type Shot } from '../shot';

/** How near it goes, how far off it stays at most, and how high, in metres, what height it looks at and how much it takes in, in degrees. */
const AFTER_HIM = { near: 4.9, furthest: 7.1, height: 1.05, at: 1.08, lens: 30 };
/** When it sets off and how long it takes, there and back, in seconds. */
const EASES = { in: { from: 1.2, takes: 2.6 }, out: { takes: 2.7 } };
/** How far to either side of its middle they may be, and how far apart the man who waits and the pillar have to be, for him not to hide the other one there: metres across for each metre off. */
const FITS = { within: 0.395, apart: 0.19 };
/** How far along the stage it looks for a place from where it can see all that, and how finely, there and further off, in metres. */
const LOOKS = { within: 2.4, every: 0.1, back: 0.2 };
/** What it minds, each for as much as a metre across for each metre off: somebody who isn't seen or hides another, somebody who watches and looks out from behind one of them, and going further along or off than it has to. */
const MINDS = { missing: 10, behindThem: 20, along: 0.001, off: 0.01 };

type Place = Pick<Spot, 'along' | 'near'>;

/** As the fight is filmed from the `side`, and in between a little after him who goes, with both men in the picture: one shot, from the fight's own side. */
export function shotOf(side: Shot, { stays, goes, pillar }: { stays: Place; goes: Place; pillar: Place }): (time: number) => Shot {
  const { height, at, lens } = AFTER_HIM;
  const { along: middle, near } = placeFor([stays, goes, pillar]);
  const after: Shot = { from: new Vector3(middle, height, near), at: new Vector3(middle, at, 0), lens, aperture: 0 };
  return (time) => towards(side, after, eased(time - EASES.in.from, EASES.in.takes) * (1 - eased(time - BREATHER.lasts + EASES.out.takes, EASES.out.takes)));
}

/** Where it goes from the middle between the two, no further than it has to, to see whoever `stays`, where the other one is back in the end, and him at the pillar, with nobody who watches right behind either of them. */
function placeFor([stays, goes, pillar]: readonly [Place, Place, Place]): Place {
  const between = (stays.along + goes.along) / 2;
  const misses = (from: Place): number => {
    const [one, other, there] = [across(stays, from), across(goes, from), across(pillar, from)];
    const outside = Math.max(0, ...[one, other, there].map((each) => Math.abs(each) - FITS.within));
    const hidden = Math.max(0, FITS.apart - Math.abs(one - there));
    const behindThem = looksOutBehind(stays, from) + looksOutBehind(pillar, from);
    return MINDS.missing * (outside + hidden) + MINDS.behindThem * behindThem + MINDS.along * Math.abs(from.along - between) + MINDS.off * (from.near - AFTER_HIM.near);
  };
  return placesRound(between).map((place) => ({ place, by: misses(place) })).reduce((best, each) => (each.by < best.by ? each : best)).place;
}

/** How far across the picture something is from its middle, for each metre it is off. */
const across = (place: Place, from: Place): number => (place.along - from.along) / (from.near - place.near);

/** Everywhere it could film from. */
function placesRound(middle: number): Place[] {
  const { near, furthest } = AFTER_HIM;
  const alongs = upTo(2 * LOOKS.within, LOOKS.every).map((far) => middle - LOOKS.within + far);
  return upTo(furthest - near, LOOKS.back).flatMap((back) => alongs.map((along) => ({ along, near: near + back })));
}

const upTo = (most: number, every: number): number[] => Array.from({ length: Math.round(most / every) + 1 }, (_, i) => i * every);
