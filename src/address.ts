import { Vector3 } from 'three';
import { AT_REST, HANDS, LEGS, REELS, type Facing, type Moment } from './character';
import { ROSTER, type Cast, type Contender } from './fighters';
import { LOOKS, type LookChoice } from './looks';
import { VIEWS, type View } from './stage/cameras';
import { PLACES, type PlaceChoice } from './stage/places';

/** The exact picture the page's address asks for. */
export interface Address {
  cast: Cast;
  look: LookChoice;
  /** Where they are, if it says so. */
  place: PlaceChoice | null;
  /** Which of them the keys go to. */
  played: Contender;
  /** Which way a man who is alone faces, where it isn't his own side's. */
  facing: Facing | null;
  view: View;
  /** Where the camera stands instead, what it looks at, and how much it takes in from top to bottom, in degrees. */
  camera: { from: Vector3; at: Vector3; lens: number | undefined } | null;
  sunglasses: boolean;
  bounce: boolean;
  /** Whether it shows where the men can be hit and what they strike with. */
  hitboxes: boolean;
  /** The moment whoever has the keys is held in. */
  still: Moment | null;
}

/** What the address calls the two of them together. */
const BOTH = 'both';

/**
 * `#fighter=xiao-pang` picks who, `#fighter=both&played=no6tna` has both on with the keys going to one, `#facing=left` turns one who is alone, `#view=face` opens on another camera, and `#still=crouch:0.4+heavy:0.33` holds him that far into each. `#still=crouch+head-light:0.05` holds him that far into reeling from a blow, by the reaction's name: see `REELS`.
 * `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere else, `#look=comic` draws it all another way, `#sunglasses=off` takes them off, `#bounce=off` stops surfaces lighting each other, and `#hitboxes=on` shows where the men can be hit.
 * `#stage=studio` puts them in the grey studio, and `#lens=50` lets a camera that was put somewhere take in more.
 */
export function readAddress(): Address {
  const query = new URLSearchParams(location.hash.slice(1));
  const named = (key: string) => ROSTER.find(({ name }) => name === query.get(key)) ?? ROSTER[0];
  const together = query.get('fighter') === BOTH;
  const played = named(together ? 'played' : 'fighter');
  const facing = query.get('facing');
  const [from, at, still, lens] = [query.get('from'), query.get('at'), query.get('still'), query.get('lens')];
  return {
    cast: together ? ROSTER : [played],
    look: LOOKS.find(({ name }) => name === query.get('look')) ?? LOOKS[0],
    place: PLACES.find(({ name }) => name === query.get('stage')) ?? null,
    played,
    facing: facing === 'left' || facing === 'right' ? facing : null,
    view: VIEWS.find((name) => name === query.get('view')) ?? 'side',
    camera: from && at ? { from: parsePoint(from), at: parsePoint(at), lens: lens ? Number(lens) : undefined } : null,
    sunglasses: query.get('sunglasses') !== 'off',
    bounce: query.get('bounce') !== 'off',
    hitboxes: query.get('hitboxes') === 'on',
    still: still === null ? null : parseMoment(still, played),
  };
}

/** Keeps the address on whoever is shown, so that a reload brings them back. */
export const noteCast = (cast: Cast): void => note('fighter', cast.length > 1 ? BOTH : cast[0].name);
/** Keeps it on the look they are shown in. */
export const noteLook = ({ name }: LookChoice): void => note('look', name);

function note(key: string, value: string): void {
  const query = new URLSearchParams(location.hash.slice(1));
  query.set(key, value);
  history.replaceState(null, '', `#${query}`);
}

/** Reads `legs:seconds`, `hands:seconds` or `reel:seconds`, or some of them joined by a plus. His own trick goes by what he calls it, as in `smoke:0.4`. */
function parseMoment(text: string, { trick }: Contender): Moment {
  return text.split(/[+ ]/).reduce<Moment>((moment, part) => {
    const [name, time] = part.split(':');
    const legs = LEGS.find((known) => known === name);
    const hands = name === trick.toLowerCase() ? 'trick' : HANDS.find((known) => known === name);
    const reel = REELS.find((known) => known === name);
    if (legs) return { ...moment, legs, legsTime: Number(time ?? 0) };
    if (reel) return { ...moment, reel: { name: reel, time: Number(time ?? 0) } };
    return hands ? { ...moment, hands, handsTime: Number(time ?? 0) } : moment;
  }, AT_REST);
}

function parsePoint(text: string): Vector3 {
  const [x = 0, y = 0, z = 0] = text.split(',').map(Number);
  return new Vector3(x, y, z);
}
