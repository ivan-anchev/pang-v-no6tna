import { grown, partWay } from '../geometry/capsule';
import type { Vec3 } from '../geometry/sdf';
import { blend, normalize } from '../geometry/vec';
import { firstContact, wayOf, type Contact, type Moving } from './contact';
import { CORNERS, across, type Corner, type Force, type Height, type Pair, type Presence, type Strike, type Zone } from './presence';

/** Who hit whom, where, how hard, and which way it was going. */
export interface Hit {
  by: Corner;
  on: Corner;
  zone: Zone;
  force: Force;
  height: Height;
  /** The way the fist or foot was going, one metre long. */
  way: Vec3;
  /** Where on the stage it landed. */
  at: Vec3;
}

/** What happened between two looks. */
export interface Landing {
  /** How much of the time between them had passed by the first hit, from 0 to 1. */
  share: number;
  /** More than one when both land between the same two looks: neither was first. */
  hits: readonly Hit[];
}

/** One strike reaching one zone. */
interface Reached {
  zone: Zone;
  contact: Contact;
  limb: Moving;
}

/**
 * Says what hits. It only remembers which attacks have landed, so that each hits once. Shown the same men in the same places
 * it always says the same.
 */
export class Referee {
  private readonly landed: [number | null, number | null] = [null, null];

  /** Looks at everything on the way from where the two men were to where they are. */
  watch(were: Pair<Presence>, are: Pair<Presence>): Landing | null {
    const landings = CORNERS.flatMap((by) => {
      const { strike } = are[by];
      if (!strike || slips(are[across(by)], strike)) return [];
      const reached = this.reachedBy(by, were, are);
      return reached ? [{ share: reached.contact.share, id: strike.id, hit: hitFrom(by, strike, reached) }] : [];
    });
    if (landings.length === 0) return null;
    for (const { id, hit } of landings) this.landed[hit.by] = id;
    return { share: Math.min(...landings.map(({ share }) => share)), hits: landings.map(({ hit }) => hit) };
  }

  /** Whose attacks have got to a man that such a one glances off. That is the end of those. */
  glances(were: Pair<Presence>, are: Pair<Presence>): readonly Corner[] {
    const glancing = CORNERS.filter((by) => {
      const { strike } = are[by];
      return strike && slips(are[across(by)], strike) && this.reachedBy(by, were, are);
    });
    for (const by of glancing) this.landed[by] = are[by].strike!.id;
    return glancing;
  }

  /** What an attack that hasn't landed yet has got to, if anything. */
  private reachedBy(by: Corner, were: Pair<Presence>, are: Pair<Presence>): Reached | null {
    const { strike } = are[by];
    return strike?.live && are[across(by)].canBeHit && this.landed[by] !== strike.id ? firstReached(were, are, by, strike) : null;
  }
}

const slips = (man: Presence, { height }: Strike) => man.slips === height;

/** The zone it reaches first; of those it was in already, the one it is deepest in. */
function firstReached(were: Pair<Presence>, are: Pair<Presence>, by: Corner, strike: Strike): Reached | null {
  const before = were[by].strike;
  const limbs = strike.shapes.map((shape) => grown(shape, strike.further)).map((is, i): Moving => ({ was: before?.id === strike.id ? before.shapes[i]! : is, is }));
  const [stood, stands] = [were[across(by)].targets, are[across(by)].targets];
  const reached = stands.flatMap(({ zone, shape }, i) => limbs.flatMap((limb): Reached[] => {
    const contact = firstContact(limb, { was: stood[i]?.shape ?? shape, is: shape });
    return contact ? [{ zone, contact, limb }] : [];
  }));
  if (reached.length === 0) return null;
  return reached.reduce((first, one) => (sooner(one.contact, first.contact) ? one : first));
}

const sooner = (one: Contact, other: Contact) => one.share < other.share || (one.share === other.share && one.deep > other.deep);

function hitFrom(by: Corner, { force, height }: Strike, { zone, contact, limb }: Reached): Hit {
  const there = partWay(limb.was, limb.is, contact.share);
  return { by, on: across(by), zone, force, height, way: normalize(wayOf(limb, contact.along)), at: blend(there.from, there.to, contact.along) };
}
