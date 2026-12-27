import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Stance } from '../../character/following';
import { Tail } from '../../character/hair/tail';
import { AT_REST, Animator, type Press } from '../../character/motion/animator';
import { BLOWS } from '../../character/testing/blows';
import { CALM } from '../../character/head/face-moves';
import { asWritten } from '../../character/rig/pose';
import { BONE_INDEX } from '../../character/rig/skeleton';
import { REELS_FROM_IT } from '../../fight/exchange';
import { NECK_AND_SHOULDERS, PONYTAIL } from './head';
import { standingBody } from './body/standing';
import { createCharacterRig } from './rig';
import { MOVES } from './motion';

const FRAME = 1 / 60;
const rig = createCharacterRig(standingBody().hands);

function stanceOf(animator: Animator): Stance {
  const pose = animator.pose();
  rig.apply(asWritten(pose));
  const forward = new Matrix4().makeTranslation(0, 0, animator.place);
  return { pose, smoke: 0, expression: CALM, gaze: null, heldBy: null, matrices: rig.skinMatrices().map((matrix) => matrix.premultiply(forward)) };
}

interface During {
  /** A blow that lands `later` seconds into it. */
  struck?: { blow: keyof typeof BLOWS; later: number };
  walk?: 'forward' | 'back';
  /** How long each frame takes, in seconds. */
  frame?: number;
}

/** Plays a move from rest and returns the middle line of his ponytail in every frame. */
function play(press: Press | null, seconds: number, { struck, walk, frame = FRAME }: During = {}) {
  const [animator, tail] = [new Animator(MOVES), new Tail(PONYTAIL)];
  animator.seek(AT_REST);
  tail.settle(stanceOf(animator));
  if (press) animator.press(press);
  if (walk) animator.steer({ walk, crouch: false });
  return Array.from({ length: Math.round(seconds / frame) }, (_, i) => {
    if (struck && i === Math.round(struck.later / frame)) animator.take(BLOWS[struck.blow], REELS_FROM_IT);
    animator.advance(frame);
    const stance = stanceOf(animator);
    tail.advance(frame, stance);
    return { line: tail.middle, head: stance.matrices[BONE_INDEX.head]!, matrices: stance.matrices };
  });
}

/** How far inside his neck, back or shoulders the middle of the ponytail gets, in metres. */
function deepest(frames: ReturnType<typeof play>): number {
  return Math.max(...frames.flatMap(({ line, matrices }) => NECK_AND_SHOULDERS.flatMap(({ bone, from, to, fromRadius, toRadius }) => {
    const [a, b] = [from, to].map((point) => new Vector3(...point).applyMatrix4(matrices[BONE_INDEX[bone]]!)) as [Vector3, Vector3];
    const axis = b.clone().sub(a);
    // Its first points are held by the tie, right against his head.
    return line.slice(2).map((at) => {
      const along = Math.min(Math.max(at.clone().sub(a).dot(axis) / axis.lengthSq(), 0), 1);
      return fromRadius + (toRadius - fromRadius) * along - at.distanceTo(a.clone().addScaledVector(axis, along));
    });
  })));
}

/** The sharpest bend between two pieces of it, in degrees. */
const sharpestBend = (line: readonly Vector3[]) => {
  const pieces = line.slice(1).map((at, i) => at.clone().sub(line[i]!));
  return Math.max(...pieces.slice(1).map((piece, i) => piece.angleTo(pieces[i]!) * (180 / Math.PI)));
};
const lengthOf = (line: readonly Vector3[]) => line.slice(1).reduce((sum, at, i) => sum + at.distanceTo(line[i]!), 0);
/** Where its end is as seen from his head. */
const tipIn = ({ line, head }: ReturnType<typeof play>[number]) => line.at(-1)!.clone().applyMatrix4(head.clone().invert());

/** The furthest it moves from one frame to the next, in metres. */
const fastest = (tips: readonly Vector3[]) => Math.max(...tips.slice(1).map((tip, i) => tip.distanceTo(tips[i]!)));

describe('his ponytail', () => {
  it.each(['light', 'heavy', 'jump'] as const)('stays out of his neck, back and shoulders and keeps its length through a %s', (press) => {
    const frames = play(press, 1.6);
    expect(deepest(frames)).toBeLessThan(0);
    const resting = lengthOf(frames[0]!.line);
    for (const { line } of frames) expect(Math.abs(lengthOf(line) / resting - 1)).toBeLessThan(0.05);
  });

  it.each([null, 'light', 'heavy', 'jump'] as const)('lies over his back in a curve and never folds up, playing %s', (press) => {
    for (const { line } of play(press, 1.6)) expect(sharpestBend(line)).toBeLessThan(75);
  });

  it.each([
    ['swept', null, { blow: 'at his legs from his right, heavy', later: 0 }],
    ['hit in a jump', 'jump', { blow: 'straight at his head, heavy', later: 0.25 }],
  ] as const)('lies along the floor when he is %s, and never goes through it or folds up', (_, press, struck) => {
    const frames = play(press, 1.9, { struck });
    expect(Math.min(...frames.flatMap(({ line }) => line.slice(2).map(({ y }) => y)))).toBeGreaterThan(0);
    expect(deepest(frames)).toBeLessThan(0);
    // It leaves the tie towards his neck, so on his back it turns round right there, under his head.
    for (const { line } of frames) expect(sharpestBend(line.slice(2))).toBeLessThan(90);
  });

  it.each([
    ['forward', 1 / 60], ['back', 1 / 60], ['forward', 1 / 30], ['back', 1 / 30],
  ] as const)('swings behind him when he walks %s in frames of %f s, and never up to his head or round to his face', (walk, frame) => {
    const tips = play(null, 2, { walk, frame }).map(tipIn);
    const [tieHeight, neck] = [PONYTAIL.space.toCharacter(PONYTAIL.middle[0]!)[1], PONYTAIL.space.origin[2]];
    expect(Math.max(...tips.map(({ y }) => y))).toBeLessThan(tieHeight);
    expect(Math.max(...tips.map(({ z }) => z))).toBeLessThan(neck);
    expect(Math.max(...tips.map((tip) => tip.distanceTo(tips[0]!)))).toBeGreaterThan(0.02);
  });

  it.each(['light', 'heavy', 'jump'] as const)('hangs down his back again after a %s, however it swung round him', (press) => {
    const { line, matrices } = play(press, 1.6).at(-1)!;
    const seenFromChest = matrices[BONE_INDEX.chest]!.clone().invert();
    const [tie, tip] = [line[0]!, line.at(-1)!].map((at) => at.clone().applyMatrix4(seenFromChest)) as [Vector3, Vector3];
    expect(tip.z).toBeLessThan(tie.z);
  });

  it('swings when he jumps, and two seconds after landing moves no more than when he never jumped', () => {
    const [standing, jumping] = [play(null, 3), play('jump', 3)].map((frames) => frames.map(tipIn));
    const strays = jumping!.map((tip) => tip.distanceTo(standing![0]!));
    expect(Math.max(...strays)).toBeGreaterThan(0.05);
    expect(fastest(jumping!.slice(-20))).toBeLessThan(1.65 * fastest(standing!));
  });
});
