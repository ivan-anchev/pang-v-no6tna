import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import { bearingOf, posed } from './bearing';
import type { Performance } from './performance';

/** Something that stands still in front of a man, for him to lean on with the hand he guards with. */
interface Support {
  /** Where his wrist is as he does, in metres of his poses. */
  at: Vec3;
  /** From when until when he does, and how long his hand takes to get there and to leave, in seconds. */
  from: number;
  until: number;
  takes: number;
}

/** What he does, with that hand where he leans on it however he moves behind it meanwhile. */
export function leaningOn(does: Performance, { at, from, until, takes }: Support): Performance {
  return (time) => {
    const bearing = does(time);
    const share = smoothstep(from - takes, from, time) * (1 - smoothstep(until, until + takes, time));
    if (share === 0) return bearing;
    const pose = posed(bearing);
    const { upper, lower } = bearingOf({ ...pose, wristL: blend(pose.wristL, at, share) }).arms.L;
    return { ...bearing, arms: { ...bearing.arms, L: { ...bearing.arms.L, upper, lower } } };
  };
}
