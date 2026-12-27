import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { no6tna, standUp, xiaoPang } from '../../fighters/men';
import { CORNERS, across, type Corner } from '../../fight/presence';
import { BREATHER } from '../../match/rules';
import type { Cue } from '../../sound/cues';
import { Ear } from '../../sound/ear';
import { BreatherScene } from '.';

const FRAME = 1 / 60;
const MEN = [xiaoPang, no6tna] as const;
const SIDE = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32, aperture: 0 };

/** Listens to as much of a breather as there is until `ends`: what is heard when, and from when until when the stream is. */
function listen(by: Corner, ends: number = BREATHER.lasts) {
  for (const man of MEN) man.act(null);
  standUp(MEN[by], MEN[across(by)], 'right', 1.5);
  const [scene, ear] = [new BreatherScene(MEN), new Ear(() => 0)];
  const heard: (Cue & { heardAt: number })[] = [];
  const stream: number[] = [];
  for (let time = 0; time < ends; time += FRAME) {
    scene.follow({ by, time, isBack: false }, () => SIDE);
    heard.push(...ear.hear(scene, FRAME, [0, 0]).map((cue) => ({ ...cue, heardAt: time })));
    if (ear.lasting.some(({ what }) => what === 'stream')) stream.push(time);
  }
  return { ear, scene, heard, stream };
}

describe.each(CORNERS)('what is heard as man %i walks off to the pillar', (by) => {
  const { heard, stream } = listen(by);
  const when = (sound: Cue['sound']) => heard.filter((cue) => cue.sound === sound).map(({ heardAt }) => heardAt);

  it('there is a stream, he sighs into it, it stops but for the last drops, and he does himself up', () => {
    const [sigh, drops, zip] = [when(by === 0 ? 'sigh-xiao-pang' : 'sigh-no6tna'), when('last-drops'), when('zip')];
    expect([sigh, drops, zip].map(({ length }) => length)).toEqual([1, 1, 1]);
    const [from, until] = [stream[0]!, stream.at(-1)!];
    const order = [from, sigh[0]!, until, drops[0]!, zip[0]!];
    expect(order).toEqual(order.toSorted((one, other) => one - other));
    expect(stream).toHaveLength(Math.round((until - from) / FRAME) + 1);
  });

  it('he is heard to run there and back, and to stand still in between', () => {
    const steps = when(by === 0 ? 'step-xiao-pang' : 'step-no6tna');
    const during = (from: number, until: number) => steps.filter((at) => at > from && at < until).length;
    expect(during(0.9, 4.7)).toBeGreaterThan(6);
    expect(during(stream[0]!, stream.at(-1)!)).toBe(0);
    expect(during(7.7, 11.7)).toBeGreaterThan(6);
  });
});

it('one that is cut short leaves nothing behind that goes on or is still to come', () => {
  const { ear, scene } = listen(0, 6.95);
  expect(ear.lasting).toHaveLength(1);
  scene.end();
  ear.hush();
  expect(ear.lasting).toEqual([]);
  expect(ear.hear(scene, FRAME, [0, 0])).toEqual([]);
});
