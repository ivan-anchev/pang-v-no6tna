import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Facing } from '../../character/facing';
import type { BodyBone } from '../../character/rig/skeleton';
import { across, type Corner } from '../../fight/presence';
import { MEN, isAt, matchOf, playing, toRound, until } from '../matches';
import { no6tna, xiaoPang, type Man } from '../men';
import { MOVES as NO6TNAS } from '../no6tna/motion';
import { MOVES as XIAO_PANGS } from '../xiao-pang/motion';
import { throwing } from './at-grips';

const GOES = 0.3;
/** How far the arm his clothes are draped on may be from the one in a match, in metres: his hand closes on a man who is up to this much further off than the throw would have him. */
const CATCHES_WITHIN = 0.05;
/** He is looked at so long before a hand lets go of something, in seconds. */
const LETS_GO_IN = 0.04;

const BOTH = [{ man: xiaoPang, moves: XIAO_PANGS }, { man: no6tna, moves: NO6TNAS }] as const;
const atGrips = ({ man, moves }: (typeof BOTH)[number]) => ({ moves, guards: man.rig.guards, stature: man.rig.stature });

/** Where the arm is that he holds the other man with, in the space he is posed in. */
function holdingArm({ rig }: Pick<Man, 'rig'>): Vector3[] {
  const side = rig.guards === 'L' ? 'R' : 'L';
  return ([`upperArm${side}`, `forearm${side}`, `hand${side}`] satisfies BodyBone[]).map((bone) => new Vector3().setFromMatrixPosition(rig.placement(bone)));
}

describe.each(Object.entries(MEN))('%s, his hand on the other man', (_, corner: Corner) => {
  const [thrower, thrown] = [BOTH[corner], BOTH[across(corner)]];

  it.each((['left', 'right'] satisfies Facing[]).flatMap((side) => [0, thrower.moves.throws.grips.at(-1)!.until - LETS_GO_IN].map((seconds) => ({ side, seconds }))))('has his arm where a match has it, from the $side of him after $seconds s', ({ side, seconds }) => {
    const match = matchOf(corner, playing((time) => ({ presses: isAt(time, GOES) ? ['light', 'heavy'] : [] })));
    toRound(match, corner, { apart: thrower.moves.throws.apart, side });
    until(match, () => match.happenings.some(({ what }) => what === 'grabbed'), 1);
    const grabbed = match.phase.time;
    until(match, () => match.phase.time - grabbed >= seconds, 3);

    const inMatch = holdingArm(thrower.man);
    const { rig } = thrower.man;
    rig.apply(throwing(atGrips(thrower), atGrips(thrown), seconds, thrower.man.facing));
    const draped = holdingArm({ rig });

    for (const [i, joint] of draped.entries()) expect(joint.distanceTo(inMatch[i]!)).toBeLessThan(CATCHES_WITHIN);
  });
});
