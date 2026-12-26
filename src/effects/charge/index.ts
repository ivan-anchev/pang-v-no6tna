import type { Fighter } from '../../character';
import { SIDES } from '../../character/rig/skeleton';
import type { Corner } from '../../fight/presence';
import { createRandom } from '../../geometry/noise';
import type { Happening } from '../../match/happenings';
import { Charge } from './charge';
import { Limb, armOf, legOf } from './limb';
import { Shroud } from './shroud';

/** The smoke of tobacco and of an IQOS alike, once it is all round him: thick enough to be seen from where a fight is filmed. */
const SMOKE = { thick: 0.55, colour: [0.86, 0.91, 0.97] } as const;

/** What there is to see of one man's next blow being charged: the smoke that stays with him until he has spent it. */
export class ChargeSmoke {
  private readonly charge: Charge;
  private readonly shroud: Shroud;

  constructor(corner: Corner, him: Fighter) {
    this.charge = new Charge(corner);
    const shapes = [...SIDES.map(armOf), ...(him.figure.kicks ? SIDES.map(legOf) : [])];
    this.shroud = new Shroud(SMOKE, shapes.map((shape) => new Limb(him, shape)), createRandom(77 + corner));
  }

  get object() {
    return this.shroud.object;
  }

  clear(): void {
    this.charge.lose();
    this.shroud.clear();
  }

  /** Hears what has happened over so many `seconds` of the match. The air goes on for as many as `passed`, also while a blow holds both men still. */
  follow(news: readonly Happening[], seconds: number, passed: number): void {
    const spentOn = this.charge.follow(seconds, news);
    this.shroud.advance(passed, this.charge.smoke);
    if (spentOn) this.shroud.burst(spentOn.at, spentOn.way, spentOn.what === 'guarded' ? 'guarded' : 'through');
  }
}
