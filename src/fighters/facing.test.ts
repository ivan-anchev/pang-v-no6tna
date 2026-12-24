import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LEADING_FOOT, TOWARDS, type Facing } from '../character/facing';
import { AT_REST, Animator, type Moment } from '../character/motion/animator';
import type { Pose } from '../character/rig/pose';
import type { Rig } from '../character/rig/rig';
import type { BodyBone } from '../character/rig/skeleton';
import { switchFeet } from '../character/rig/switched';
import { standingBody } from './no6tna/body/standing';
import { carry } from './no6tna/motion/carriage';
import { createCharacterRig as createNo6tnasRig } from './no6tna/rig';
import { MOVES } from './xiao-pang/motion';
import { createCharacterRig as createXiaoPangsRig } from './xiao-pang/rig';

/** Both men, and the hand each of them holds something in. */
const MEN: { name: string; rig: Rig; carriage: (pose: Pose) => Pose }[] = [
  { name: 'Xiao Pang', rig: createXiaoPangsRig(), carriage: (pose) => pose },
  { name: 'No6tna', rig: createNo6tnasRig(standingBody().hands), carriage: carry },
];
const WAYS: Facing[] = ['left', 'right'];

describe.each(MEN.flatMap((man) => WAYS.map((facing) => ({ ...man, facing }))))('$name facing $facing', ({ rig, carriage, facing }) => {
  function stand(moment: Partial<Moment> = {}): void {
    const animator = new Animator(MOVES);
    animator.seek({ ...AT_REST, ...moment });
    const pose = carriage(animator.pose());
    rig.apply(LEADING_FOOT[facing] === rig.guards ? pose : switchFeet(pose, carriage(MOVES.guard)), pose);
  }
  /** On the stage: x along it, z towards the side camera. */
  const onStage = ({ x, y, z }: Vector3) => new Vector3(TOWARDS[facing] * z, y, -TOWARDS[facing] * x);
  const joint = (bone: BodyBone) => onStage(new Vector3().setFromMatrixPosition(rig.placement(bone)));
  const looksTowards = (bone: BodyBone) => onStage(new Vector3(0, 0, 1).transformDirection(rig.placement(bone)));
  /** How far ahead of him something is. */
  const ahead = (bone: BodyBone) => joint(bone).x * TOWARDS[facing];
  const free = rig.guards === 'L' ? 'R' : 'L';

  it('opens his chest to the side camera and looks at whoever is in front of him', () => {
    stand();
    expect(looksTowards('chest').z).toBeGreaterThan(0.4);
    expect(looksTowards('head').x * TOWARDS[facing]).toBeGreaterThan(0.9);
    expect(looksTowards('head').z).toBeGreaterThan(-0.05);
  });

  it('puts the foot away from the camera in front', () => {
    stand();
    const [front, back] = LEADING_FOOT[facing] === 'L' ? ['footL', 'footR'] as const : ['footR', 'footL'] as const;
    expect(ahead(front) - ahead(back)).toBeGreaterThan(0.3);
    expect(joint(front).z).toBeLessThan(joint(back).z);
  });

  it('punches ahead with his free hand, further than he keeps the other', () => {
    stand();
    const guarding = ahead(`hand${free}`);
    stand({ hands: 'light', handsTime: 0.16 });
    expect(ahead(`hand${free}`)).toBeGreaterThan(guarding + 0.25);
    expect(ahead(`hand${free}`)).toBeGreaterThan(ahead(`hand${rig.guards}`) + 0.15);
    // Straight ahead, not off to the side.
    expect(Math.abs(joint(`hand${free}`).z)).toBeLessThan(0.3);
  });

  it('keeps his hands in front of his chest when he is down', () => {
    stand({ legs: 'crouch', legsTime: 1 });
    for (const side of ['L', 'R'] as const) expect(ahead(`hand${side}`)).toBeGreaterThan(ahead('chest') + 0.12);
  });
});
