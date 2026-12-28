import type { Facing } from '../character/facing';
import { across, type Corner, type Pair } from '../fight/presence';
import type { Contestant } from './contestant';
import { FISTS_PASS, FURTHEST_APART, OVER } from './rules';

/** What the stage gives two men to stand on. */
export interface Floor {
  /** How far either way from its middle they may go, in metres. */
  limit: number;
  /** How near the two can get to each other before they touch, in metres. */
  nearest: number;
  /** How far beyond either end a man may go who won't get up again, as nobody has to get at him there, in metres. */
  clearBeyond: Readonly<Record<Facing, number>>;
}

/** Where he counts as standing: a man on his way over the other already has his place on the far side. */
const standing = (man: Contestant): number => man.landsAt ?? man.place;

/** Which side of the other man he is on: 1 to the right of him, -1 to the left. */
export function sideOf(corner: Corner, men: Pair<Contestant>): 1 | -1 {
  const [mine, others] = [men[corner], men[across(corner)]].map((man) => standing(man!)) as [number, number];
  if (mine === others) return corner === 0 ? -1 : 1;
  return mine > others ? 1 : -1;
}

/** Room there is behind him before the stage ends. */
export function roomBehind(corner: Corner, men: Pair<Contestant>, { limit }: Floor): number {
  return Math.max(0, limit - sideOf(corner, men) * men[corner].place);
}

/** How much further he may go if he won't get up again. */
export const clearBehind = (corner: Corner, men: Pair<Contestant>, { clearBeyond }: Floor): number => clearBeyond[sideOf(corner, men) === 1 ? 'right' : 'left'];

/** The place he leaves to the other man: his own, or where the step he is on takes him, or half as far back as a blow is still knocking him, or a string would fall short of him. */
function givesUp(man: Contestant): number {
  if (man.landsAt !== null) return man.landsAt;
  return man.isReeling && !man.isDown ? (man.place + man.headsFor) / 2 : man.stepsTo;
}

/** How near he can be got to while a heavy of his is on its way: no nearer than it has room for. */
const takesUp = ({ thrown, headsFor }: Contestant, side: 1 | -1): number => (thrown?.coming && !thrown.landed ? side * headsFor + thrown.needs : -Infinity);

/** Lets neither man walk into the other, nor too far off, nor off the stage, and has each know where the other is and whether he can jump over him. Two who set off at each other at once get half the way each. */
export function keepPlaces(men: Pair<Contestant>, floor: Floor, both: 'as they are' | 'dash in'): void {
  const [middle, apart] = [(men[0].place + men[1].place) / 2, floor.nearest + FISTS_PASS];
  men.forEach((man, i) => {
    const corner = i as Corner;
    const other = men[across(corner)];
    const [side, at] = [sideOf(corner, men), standing(other)];
    const left = both === 'dash in' ? side * middle + apart / 2 : side * givesUp(other) + apart;
    const [near, far] = [side * Math.max(left, takesUp(other, side)), side * Math.min(floor.limit, side * at + FURTHEST_APART)];
    man.keepWithin(Math.min(near, far), Math.max(near, far), { place: at, headsFor: other.landsAt ?? other.headsFor }, landingBeyond(man, other, side, floor));
  });
}

/** Where a jump would take him over the other man, who has to be near and on the floor, with room behind him. */
function landingBeyond(man: Contestant, other: Contestant, side: 1 | -1, { nearest, limit }: Floor): number | undefined {
  if (other.isAloft || other.isDown || Math.abs(man.place - other.place) > OVER.from) return undefined;
  const lands = other.place - side * (nearest + FISTS_PASS + OVER.room);
  return Math.abs(lands) <= limit ? lands : undefined;
}
