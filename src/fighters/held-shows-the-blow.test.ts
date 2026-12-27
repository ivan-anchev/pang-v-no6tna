import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import { BIND_JOINTS, type BodyBone } from '../character/rig/skeleton';
import { across, type Corner } from '../fight/presence';
import { ASKED, RANGES, played, type BlowName, type RangeName, type Scene } from './landings';
import { MEN } from './matches';
import { FRAME, no6tna, xiaoPang, type Man } from './men';

/*
 * The pause at a hard blow shows what it does. One that goes into his belly or his ribs has folded him over it by the end of that: he doesn't
 * stand there in his guard as if nothing had touched him.
 */

const BY_CORNER = [xiaoPang, no6tna] as const;
/** The hard ones that go into his body and not up under his chin. */
const INTO_HIS_BODY: readonly BlowName[] = ['heavy', 'heavy from the air', 'special on the spot', 'special going in'];
/** How much further forward he is bent by the end of the pause than just before the blow, in degrees. */
const FOLDS = 5;

const at = (man: Man, bone: BodyBone): Vector3 => new Vector3(...man.onStage(bone, BIND_JOINTS[bone]));

/** How far forward he is bent, in degrees: the way from his hips to his neck, off upright, towards the other man. */
function bentBy(man: Man, other: Man): number {
  const up = at(man, 'neck').sub(at(man, 'hips'));
  return (Math.atan2(up.x * Math.sign(other.place - man.place), up.y) * 180) / Math.PI;
}

/** How much further a clean blow into his body has bent him by the end of the pause at it, or nothing if it isn't one. */
function foldsHim(scene: Scene): number | null {
  const { goOn, stop, landed } = played(scene);
  const [me, him] = [BY_CORNER[scene.corner], BY_CORNER[across(scene.corner)]];
  let before = 0;
  for (let time = 0; !landed() && time < ASKED + 1.4; time += FRAME) {
    before = bentBy(him, me);
    goOn();
  }
  const blow = landed();
  const intoHisBody = blow && !blow.guarded && (blow.zone === 'belly' || blow.zone === 'chest');
  let now = before;
  while (intoHisBody && him.isHeld) {
    now = bentBy(him, me);
    goOn();
  }
  stop();
  return intoHisBody ? now - before : null;
}

describe.each(Object.entries(MEN) as [string, Corner][])('what %s hits a standing man in the body with', (_, corner) => {
  it('has folded him over it before the pause at it is over', () => {
    const folds = INTO_HIS_BODY.flatMap((blow) => (Object.keys(RANGES) as RangeName[]).flatMap((range) => FACINGS.flatMap((side) => {
      const by = foldsHim({ corner, blow, state: 'standing', range, side });
      return by === null ? [] : [{ what: `${blow}, ${range}, from the ${side}`, by }];
    })));
    expect(folds.length).toBeGreaterThan(0);
    expect(folds.filter(({ by }) => by < FOLDS)).toEqual([]);
  }, 60_000);
});
