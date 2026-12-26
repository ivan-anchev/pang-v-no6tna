import { Group, Vector3 } from 'three';
import type { Fighter } from '../../character';
import { SIDES } from '../../character/rig/skeleton';
import type { Corner, Pair } from '../../fight/presence';
import { createRandom } from '../../geometry/noise';
import { showing, type Charge } from '../../match/charge';
import type { Happening } from '../../match/happenings';
import { Embers } from '../embers';
import { Limb, armOf, legOf } from './limb';
import { Shroud, type BREATHS } from './shroud';

/** The smoke of tobacco and of an IQOS alike, once it is all round him: thick enough to be seen from where a fight is filmed. */
const SMOKE = { thick: 0.55, colour: [0.86, 0.91, 0.97] } as const;

/** How soon the smoke is all round what he strikes with, in seconds. */
const COMES = 0.7;
/** How each breathes it out, and how much of it stays on him: against dark cloth it shows the most. */
const MANNERS: Pair<{ breathes: keyof typeof BREATHS; clings: number }> = [{ breathes: 'cloud', clings: 0.65 }, { breathes: 'jet', clings: 0.9 }];
/** How many of the wisps are left where there is hardly time for any of what is fine, as a share of them all. */
const LEAST = 0.4;
/** How brightly it burns while he is charged, how many embers a blow knocks off it and how many go along in the smoke that bursts, and how fast they fly on the way of the blow and any other way, in metres a second. */
const BURNS = { glow: 0.75, knockedOff: 7, inTheSmoke: 11, onwards: 5, astray: 1.5 };

/** What there is to see of one man's next blow being charged: the smoke that stays with him until he has spent it. */
export class ChargeSmoke {
  private readonly shroud: Shroud;
  private readonly embers: Embers;
  readonly object = new Group();
  private readonly random: () => number;
  /** How much smoke there is on him, from 0 to 1. */
  private smoke = 0;

  constructor(private readonly corner: Corner, private readonly him: Pick<Fighter, 'figure' | 'burning'>) {
    this.random = createRandom(77 + corner);
    const shapes = [...SIDES.map(armOf), ...(him.figure.kicks ? SIDES.map(legOf) : [])];
    this.shroud = new Shroud(SMOKE, shapes.map((shape) => new Limb(him, shape)), MANNERS[corner].clings, () => new Vector3(...him.figure.whereIs('lips')), this.random);
    this.embers = new Embers(this.random);
    this.object.add(this.shroud.object, this.embers.object);
  }

  /** Says how much of what is fine there is time to draw, as a share of all of it. */
  set care(share: number) {
    this.shroud.wispiness = LEAST + (1 - LEAST) * share;
  }

  clear(): void {
    this.smoke = 0;
    this.shroud.clear();
    this.embers.clear();
    this.him.burning?.stoke(0);
  }

  /** Shows the charge he has now, and what has become of it. `passed` seconds have gone by for the air, also while a blow holds both men still. */
  follow(charge: Charge | null, news: readonly Happening[], passed: number): void {
    this.smoke = Math.min(showing(charge), this.smoke + passed / COMES);
    const { breathesOut, towards } = this.him.figure;
    if (charge) this.shroud.breathe(passed, MANNERS[this.corner].breathes, breathesOut, towards);
    this.shroud.advance(passed, this.smoke);
    this.embers.advance(passed);
    this.him.burning?.stoke(BURNS.glow * this.smoke);
    for (const each of news) if (each.what === 'charge-spent' && each.by === this.corner) this.burst(each);
  }

  private burst({ at, way, guarded }: Extract<Happening, { what: 'charge-spent' }>): void {
    this.shroud.burst(at, way, guarded ? 'guarded' : 'through');
    if (!this.him.burning) return;
    const onwards = new Vector3(...way);
    this.scatter(BURNS.knockedOff, this.him.burning.at, onwards);
    this.scatter(BURNS.inTheSmoke, new Vector3(...at), onwards);
  }

  private scatter(embers: number, at: Vector3, way: Vector3): void {
    const anyWay = () => (this.random() * 2 - 1) * BURNS.astray;
    for (let i = 0; i < embers; i++) this.embers.add(at, new Vector3(anyWay(), anyWay() + BURNS.astray * 0.5, anyWay()).addScaledVector(way, BURNS.onwards * (0.3 + 0.7 * this.random())));
  }
}
