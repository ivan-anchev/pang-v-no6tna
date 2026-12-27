import { Group, Vector3 } from 'three';
import type { Fighter } from '../../character';
import { SIDES } from '../../character/rig/skeleton';
import type { Corner, Pair } from '../../fight/presence';
import { createRandom } from '../../geometry/noise';
import { showing, type Charge } from '../../match/charge';
import type { Happening } from '../../match/happenings';
import { Embers } from '../embers';
import { Limb, armOf, legOf } from './limb';
import { Flash } from './flash';
import { Fumes, type BREATHS } from './fumes';
import { Glimmer } from './glimmer';

/** The smoke of tobacco and of an IQOS alike. */
const SMOKE = { thick: 0.55, colour: [0.86, 0.91, 0.97] } as const;

/** How soon it goes up from his fists in full, in seconds. */
const COMES = 0.7;
/** How each breathes it out. */
const MANNERS: Pair<keyof typeof BREATHS> = ['cloud', 'jet'];
/** How many of the wisps are left where there is hardly time for any of what is fine, as a share of them all. */
const LEAST = 0.4;
/** How brightly what he smokes glows while he is charged, from the least to the most, how long it takes from one time to the next, in seconds, and how brightly it lights up the smoke that comes off it. */
const PULSES = { least: 0.25, most: 1, every: 1.15, lightsUp: 0.5 };
/** How many embers a blow knocks off what he smokes and how many fly from where it lands, and how fast they go on the way of the blow and any other way, in metres a second. */
const BURNS = { knockedOff: 9, whereItLands: 30, onwards: 8, astray: 2.6 };

/** What there is to see of one man's next blow being charged: the smoke that stays with him until he has spent it. */
export class ChargeSmoke {
  private readonly fumes: Fumes;
  private readonly embers: Embers;
  private readonly flash = new Flash();
  private readonly glimmer = new Glimmer();
  readonly object = new Group();
  private readonly random: () => number;
  /** How much smoke there is on him, from 0 to 1. */
  private smoke = 0;
  /** For how long he has been charged, in seconds. */
  private charged = 0;

  constructor(private readonly corner: Corner, private readonly him: Pick<Fighter, 'figure' | 'smoked'>) {
    this.random = createRandom(77 + corner);
    const shapes = [...SIDES.map(armOf), ...(him.figure.kicks ? SIDES.map(legOf) : [])];
    this.fumes = new Fumes(SMOKE, shapes.map((shape) => new Limb(him, shape)), this.random);
    this.embers = new Embers(this.random);
    this.object.add(this.fumes.object, this.embers.object, this.flash.object, this.glimmer.object);
  }

  /** Says how much of what is fine there is time to draw, as a share of all of it. */
  set care(share: number) {
    this.fumes.wispiness = LEAST + (1 - LEAST) * share;
  }

  clear(): void {
    this.smoke = this.charged = 0;
    this.fumes.clear();
    this.embers.clear();
    this.flash.clear();
    this.glimmer.clear();
    this.him.smoked.stoke(0);
  }

  /** Shows the charge he has now, and what has become of it. `passed` seconds have gone by for the air, also while a blow holds both men still. */
  follow(charge: Charge | null, news: readonly Happening[], passed: number): void {
    this.smoke = Math.min(showing(charge), this.smoke + passed / COMES);
    this.charged = charge ? this.charged + passed : 0;
    const { figure, smoked } = this.him;
    if (charge) this.fumes.breathe(passed, MANNERS[this.corner], figure.breathesOut, figure.whereIs('lips'), figure.towards);
    const glow = pulseAt(this.charged) * this.smoke;
    smoked.stoke(glow);
    this.glimmer.shine(smoked.glowsAt, glow);
    this.fumes.smoulder(passed, smoked.at, this.smoke, glow * PULSES.lightsUp);
    this.fumes.advance(passed, this.smoke);
    this.embers.advance(passed);
    this.flash.advance(passed);
    for (const each of news) if (each.what === 'charge-spent' && each.by === this.corner) this.burst(each);
  }

  private burst({ at, way, guarded }: Extract<Happening, { what: 'charge-spent' }>): void {
    this.fumes.burst(at, way, guarded ? 'guarded' : 'through');
    this.flash.burst(at, way);
    const onwards = new Vector3(...way);
    this.scatter(BURNS.whereItLands, new Vector3(...at), onwards);
    if (this.him.smoked.burns) this.scatter(BURNS.knockedOff, this.him.smoked.at, onwards);
  }

  private scatter(embers: number, at: Vector3, way: Vector3): void {
    const anyWay = () => (this.random() * 2 - 1) * BURNS.astray;
    for (let i = 0; i < embers; i++) this.embers.add(at, new Vector3(anyWay(), anyWay() + BURNS.astray * 0.5, anyWay()).addScaledVector(way, BURNS.onwards * (0.12 + 0.88 * this.random() ** 1.6)));
  }
}

/** How brightly it glows after so many seconds, from 0 to 1. */
const pulseAt = (seconds: number): number => PULSES.least + (PULSES.most - PULSES.least) * (0.5 - 0.5 * Math.cos((2 * Math.PI * seconds) / PULSES.every)) ** 1.5;
