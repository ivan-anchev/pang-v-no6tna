import { Group, Vector3 } from 'three';
import type { Fighter } from '../../character';
import { SIDES } from '../../character/rig/skeleton';
import type { Corner } from '../../fight/presence';
import { createRandom } from '../../geometry/noise';
import type { Happening } from '../../match/happenings';
import { Embers } from '../embers';
import { Charge } from './charge';
import { Limb, armOf, legOf } from './limb';
import { Shroud } from './shroud';

/** From between his eyes, in metres. */
const EYES_TO_LIPS = new Vector3(0, -0.085, 0);

/** The smoke of tobacco and of an IQOS alike, once it is all round him: thick enough to be seen from where a fight is filmed. */
const SMOKE = { thick: 0.55, colour: [0.86, 0.91, 0.97] } as const;

/** How many of the wisps are left where there is hardly time for any of what is fine, as a share of them all. */
const LEAST = 0.4;
/** How brightly it burns while he is charged, how many embers a blow knocks off it and how many go along in the smoke that bursts, and how fast they fly on the way of the blow and any other way, in metres a second. */
const BURNS = { glow: 0.75, knockedOff: 7, inTheSmoke: 11, onwards: 5, astray: 1.5 };

/** What there is to see of one man's next blow being charged: the smoke that stays with him until he has spent it. */
export class ChargeSmoke {
  private readonly charge: Charge;
  private readonly shroud: Shroud;
  private readonly embers: Embers;
  readonly object = new Group();
  private readonly random: () => number;

  constructor(corner: Corner, private readonly him: Fighter) {
    this.random = createRandom(77 + corner);
    this.charge = new Charge(corner);
    const shapes = [...SIDES.map(armOf), ...(him.figure.kicks ? SIDES.map(legOf) : [])];
    this.shroud = new Shroud(SMOKE, shapes.map((shape) => new Limb(him, shape)), () => him.eyes.add(EYES_TO_LIPS), this.random);
    this.embers = new Embers(this.random);
    this.object.add(this.shroud.object, this.embers.object);
  }

  /** Says how much of what is fine there is time to draw, as a share of all of it. */
  set care(share: number) {
    this.shroud.wispiness = LEAST + (1 - LEAST) * share;
  }

  clear(): void {
    this.charge.lose();
    this.shroud.clear();
    this.embers.clear();
    this.him.burning?.stoke(0);
  }

  /** Hears what has happened over so many `seconds` of the match. The air goes on for as many as `passed`, also while a blow holds both men still. */
  follow(news: readonly Happening[], seconds: number, passed: number): void {
    const spentOn = this.charge.follow(seconds, news);
    this.shroud.advance(passed, this.charge.smoke);
    this.embers.advance(passed);
    this.him.burning?.stoke(BURNS.glow * this.charge.smoke);
    if (!spentOn) return;
    this.shroud.burst(spentOn.at, spentOn.way, spentOn.what === 'guarded' ? 'guarded' : 'through');
    if (!this.him.burning) return;
    const way = new Vector3(...spentOn.way);
    this.scatter(BURNS.knockedOff, this.him.burning.at, way);
    this.scatter(BURNS.inTheSmoke, new Vector3(...spentOn.at), way);
  }

  private scatter(embers: number, at: Vector3, way: Vector3): void {
    const anyWay = () => (this.random() * 2 - 1) * BURNS.astray;
    for (let i = 0; i < embers; i++) this.embers.add(at, new Vector3(anyWay(), anyWay() + BURNS.astray * 0.5, anyWay()).addScaledVector(way, BURNS.onwards * (0.3 + 0.7 * this.random())));
  }
}
