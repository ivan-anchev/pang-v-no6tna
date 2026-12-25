import { describe, expect, it } from 'vitest';
import { TOWARDS } from '../character/facing';
import { Countenance } from '../character/head/countenance';
import type { FaceMove } from '../character/head/face-moves';
import type { Effect } from '../fight/exchange';
import type { Hit } from '../fight/referee';
import { FRAME, no6tna, xiaoPang, type Man } from './men';

const AT_HIS_HEAD: Pick<Hit, 'zone' | 'force' | 'height'> = { zone: 'head', force: 'heavy', height: 'high' };
const AT_HIS_BELLY: Pick<Hit, 'zone' | 'force' | 'height'> = { zone: 'belly', force: 'heavy', height: 'high' };

/** What his face does over `seconds` of something, frame by frame. */
function watch(man: Man, seconds: number, start: (man: Man) => void) {
  man.takePlace(0, 'right');
  const countenance = new Countenance();
  countenance.settle(man);
  start(man);
  const frames = Array.from({ length: Math.round(seconds / FRAME) }, () => {
    man.advance(FRAME);
    countenance.advance(FRAME, man);
    return countenance.expression;
  });
  return {
    most: (move: FaceMove) => Math.max(...frames.map((expression) => expression[move])),
    least: (move: FaceMove) => Math.min(...frames.map((expression) => expression[move])),
    last: frames.at(-1)!,
    at: (time: number) => frames[Math.round(time / FRAME)]!,
  };
}

const struck = (blow: Pick<Hit, 'zone' | 'force' | 'height'>, effect: Effect, across = 0) => (man: Man) =>
  man.take({ by: 0, on: 1, ...blow, way: [-TOWARDS.right, 0, across], at: [0, 0, 0] }, effect);

describe.each([xiaoPang, no6tna])('the face of $name', (man) => {
  it('bares his teeth more in a heavy blow than in a light one, and is calm again soon after', () => {
    const [light, heavy] = [watch(man, 2, () => man.press('light')), watch(man, 2, () => man.press('heavy'))];
    expect(heavy.most('clench')).toBeGreaterThan(0.6);
    expect(light.most('clench')).toBeLessThan(0.5 * heavy.most('clench'));
    expect(heavy.last.clench).toBeLessThan(0.05);
  });

  it('winces at a blow to his head at once, and lets go of it more slowly', () => {
    const hit = watch(man, 1.2, struck(AT_HIS_HEAD, { kind: 'reels' }));
    expect(hit.at(0.1).wince).toBeGreaterThan(0.6);
    expect(hit.at(0.3).wince).toBeGreaterThan(0.15);
    expect(hit.last.wince).toBeLessThan(0.1);
  });

  it('gasps at a blow to his belly, more than at one to his head', () => {
    const [head, belly] = [watch(man, 0.6, struck(AT_HIS_HEAD, { kind: 'reels' })), watch(man, 0.6, struck(AT_HIS_BELLY, { kind: 'reels' }))];
    expect(belly.most('gasp')).toBeGreaterThan(0.5);
    expect(belly.most('gasp')).toBeGreaterThan(2 * head.most('gasp'));
    expect(belly.most('wince')).toBeLessThan(head.most('wince'));
  });

  it('has its jaw knocked the way the blow was going', () => {
    // Facing right he has the camera on his right: what comes from there goes to his left.
    expect(watch(man, 0.3, struck(AT_HIS_HEAD, { kind: 'reels' }, -0.6)).most('aside')).toBeGreaterThan(0.3);
    expect(watch(man, 0.3, struck(AT_HIS_HEAD, { kind: 'reels' }, 0.6)).least('aside')).toBeLessThan(-0.3);
  });

  it('goes slack when he is knocked out, with his eyes shut, and stays so', () => {
    const { last } = watch(man, 3, struck(AT_HIS_HEAD, { kind: 'beaten' }));
    expect(last.slack).toBeGreaterThan(0.95);
    expect(last.blink).toBeGreaterThan(0.9);
    expect(Math.max(last.wince, last.clench, last.strain, last.gasp)).toBeLessThan(0.05);
  });

  it('draws in its cheeks on the smoke, then blows it out through pursed lips', () => {
    const smoke = watch(man, 2.5, () => man.press('trick'));
    expect(smoke.most('hollow')).toBeGreaterThan(0.6);
    expect(smoke.least('hollow')).toBeLessThan(-0.1);
    expect(smoke.most('pursed')).toBeGreaterThan(0.6);
  });
});
