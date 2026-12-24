import { MOVES } from '..';
import type { Animator } from '../../../../character/motion/animator';
import { Performer, type Input } from '../../../../character/testing/performance';
import { createCharacterRig } from '../../rig';

const performer = new Performer(MOVES, createCharacterRig());

/** Left as `jointsOf` last posed it. */
export const { rig } = performer;
export const jointsOf = (animator: Animator) => performer.jointsOf(animator);
export const perform = (inputs: readonly Input[], seconds: number) => performer.perform(inputs, seconds);
