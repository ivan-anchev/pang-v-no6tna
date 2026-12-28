import { readParts } from '../../src/character/build/parts-file';
import type { Rig } from '../../src/character/rig/rig';
import type { Facing } from '../../src/character/facing';
import { dressed } from './dressed';
import { FAULTS, faultsIn, type Patch } from './faults';
import { MEN } from './men';
import { momentsOf } from './moments';
import { draw, type Frame, type From } from './picture';

/** The worst of one kind that shows at one moment, from whichever side it shows most. */
export interface Seen extends Patch {
  name: string;
  facing: Facing;
  from: From;
}

/** From all round him, a little from above. */
const ROUND: readonly From[] = Array.from({ length: 8 }, (_, i) => ({ yaw: i * 45, pitch: 4 }));
/** All of him, however he stands or lies, in enough detail for what anybody would notice, in metres. */
const TAKES_IN = { half: 1.2, grain: 0.007 };

/** What is wrong with a man's clothes in every `of`th moment of what he does, counted from `first`. */
export async function look(fighter: string, pack: Uint8Array<ArrayBuffer>, first: number, of: number): Promise<{ moments: number; seen: Seen[] }> {
  const { man, other } = MEN[fighter]!;
  const wearer = man.dressedIn(await readParts(pack));
  const inClothes = dressed(wearer);
  const moments = momentsOf(man, other).filter((_, i) => i % of === first);
  const seen = moments.flatMap(({ name, facing, posture }) => {
    const { him, underneath } = inClothes(posture);
    const frame = { ...TAKES_IN, middle: hipsOf(wearer.rig) };
    const all = ROUND.flatMap((from) => {
      const underIt = faultsIn(draw(underneath, from, frame), frame).filter(({ fault }) => fault !== 'over');
      return [...faultsIn(draw(him, from, frame), frame), ...underIt].map((patch) => ({ ...patch, name, facing, from }));
    });
    return FAULTS.flatMap((fault) => all.filter((each) => each.fault === fault).sort((a, b) => b.area - a.area).slice(0, 1));
  });
  return { moments: moments.length, seen };
}

function hipsOf(rig: Rig): Frame['middle'] {
  const { elements } = rig.placement('hips');
  return [elements[12]!, elements[13]!, elements[14]!];
}
