import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { handToCharacter } from '../../../character/hands/placement';
import { standingBody } from '../body/standing';
import { alongJoint } from './joint';

it('is pinched between the tips of his thumb and his index finger, and by nothing else', () => {
  const { hands } = standingBody();
  const middle = new Vector3(...handToCharacter('R', alongJoint(0)));
  const from = (finger: 'thumb' | 'index' | 'middle' | 'ring' | 'little') => new Vector3(...hands.fingers.R[finger][3]).distanceTo(middle);
  for (const finger of ['thumb', 'index'] as const) expect(from(finger)).toBeLessThan(0.018);
  for (const finger of ['middle', 'ring', 'little'] as const) expect(from(finger)).toBeGreaterThan(0.035);
});
