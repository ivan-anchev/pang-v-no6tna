import type { Take } from '../place';
import { PEOPLE, type Person } from './taken';

/** Somewhere on the platform, in metres along the stage and near the camera. */
interface Spot {
  along: number;
  near: number;
}

/** How far a man reaches to either side of where he stands, how much of that hides whoever is behind him from head to foot, how far they reach, and how much is to be seen between him and them, in metres. */
const WIDE = { man: 0.45, body: 0.18, onlooker: 0.28, between: 0.1 };

const spotsOf = ({ stand }: Person): readonly Spot[] => stand.map(([along, ahead]) => ({ along: along!, near: -ahead! }));
const SPOTS = PEOPLE.flatMap(spotsOf);

/** How much of those who watch looks out from behind a man, as seen `from` there: 0 while each of them is clear of him or hidden. As an angle, and of each of them only as much as it takes to be one or the other. */
export const looksOutBehind = (man: Spot, from: Spot): number => SPOTS.reduce((sum, spot) => sum + looksOut(spot, man, from), 0);

/** Whether somebody on that picture would look out from behind a man at any time of the `take`. */
export const isInTheWay = (person: Person, { from, men }: Take): boolean =>
  spotsOf(person).some((spot) => from.some(({ x, z }) => men.some((along) => looksOut(spot, { along, near: 0 }, { along: x, near: z }) > 0)));

function looksOut(onlooker: Spot, man: Spot, from: Spot): number {
  const [one, other] = [seen(onlooker, from), seen(man, from)];
  const apart = Math.abs(one.towards - other.towards);
  const toHide = apart - WIDE.body / other.off + WIDE.onlooker / one.off;
  const toClear = WIDE.man / other.off + (WIDE.onlooker + WIDE.between) / one.off - apart;
  return Math.max(0, Math.min(toHide, toClear));
}

/** Which way something is, in radians to the right of straight ahead, and how far off. */
function seen({ along, near }: Spot, from: Spot): { towards: number; off: number } {
  const [right, ahead] = [along - from.along, from.near - near];
  return { towards: Math.atan2(right, ahead), off: Math.hypot(right, ahead) };
}
