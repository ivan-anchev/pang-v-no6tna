import type { Force, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import { STRAIGHT_AT_HIM, type Blow, type ReelName } from './motion/reel';

/** A blow he hasn't got over yet. */
export interface Suffered extends Omit<Blow, 'height'> {
  /** The way it was going, one metre long: to his own left, up, and the way he faces. */
  way: Vec3;
  /** How long ago it landed, in seconds. */
  ago: number;
  /** Whether it knocked him out. */
  isOut: boolean;
}

/** About what blow each way of reeling is from, for when he is put into the middle of it. The ones on his guard don't hurt. */
const BEHIND: Partial<Record<ReelName, [Zone, Force]>> = {
  'head-light': ['head', 'light'], 'head-heavy': ['head', 'heavy'], 'body-light': ['belly', 'light'], 'body-heavy': ['belly', 'heavy'],
  'legs-light': ['legs', 'light'], sweep: ['legs', 'heavy'], aloft: ['head', 'heavy'],
  'knockout-high': ['head', 'heavy'], 'knockout-body': ['belly', 'heavy'], 'knockout-low': ['legs', 'heavy'], 'knockout-aloft': ['head', 'heavy'],
};

export function sufferedIn({ name, time }: { name: ReelName; time: number }): Suffered | null {
  const blow = BEHIND[name];
  return blow ? { zone: blow[0], force: blow[1], way: STRAIGHT_AT_HIM, ago: time, isOut: name.startsWith('knockout-') } : null;
}
