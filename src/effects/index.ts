import { Group, type Object3D } from 'three';
import type { Fighter } from '../character';
import { CORNERS, type Pair } from '../fight/presence';
import { Listener } from '../match/happenings';
import type { MatchView } from '../match/match';
import { Air, type Struck } from './air';
import { ChargeSmoke } from './charge';
import { clothColours } from './cloth-of';
import { Condition } from './condition';
import { Scuffs } from './scuffs';
import { SkinMarks } from './skin-marks';

/** What it needs of the men, and of their match. */
type Marked = Pick<Fighter, 'object' | 'figure' | 'headSpace' | 'burning'>;
type Watched = Pick<MatchView, 'happenings' | 'charged' | 'health'>;

/** What the fight leaves in the air and on the men: sweat, dust, skin that shows where it was hit, and clothes that show where he lay. It reads the match and never changes it. */
export class Effects {
  /** All of it that is in the air, to stand on the stage. */
  readonly object: Object3D;
  private readonly air = new Air();
  private readonly charges: Pair<ChargeSmoke>;
  private readonly marks: Pair<SkinMarks>;
  private readonly scuffs: Pair<Scuffs>;
  private readonly wears: Pair<Struck['wears']>;
  private readonly listener = new Listener();
  private match: Watched | null = null;
  private conditions: Pair<Condition> = freshMen();

  /** Before anybody has been drawn, as it adds to what their skin and their clothes are made of. */
  constructor(fighters: Pair<Marked>) {
    this.marks = [new SkinMarks(fighters[0]), new SkinMarks(fighters[1])];
    this.wears = [clothColours(fighters[0]), clothColours(fighters[1])];
    this.scuffs = [new Scuffs(fighters[0]), new Scuffs(fighters[1])];
    this.charges = [new ChargeSmoke(0, fighters[0]), new ChargeSmoke(1, fighters[1])];
    this.object = new Group().add(this.air.object, ...this.charges.map(({ object }) => object));
  }

  /** How tired each of them is, from 0 to 1. */
  get tired(): Pair<number> {
    return [this.conditions[0].tired, this.conditions[1].tired];
  }

  /** Says how much of what is fine there is time to draw, as a share of all of it. */
  set care(share: number) {
    for (const charge of this.charges) charge.care = share;
  }

  /** Shows what has happened in the match since it was last asked, `seconds` of the men's own time ago. A blow that freezes them doesn't hold up the air, for which `passed` seconds went by. */
  follow(match: Watched, seconds: number, passed: number): void {
    if (match !== this.match) this.startOver(match);
    const news = this.listener.hear(match);
    this.air.advance(passed);
    for (const corner of CORNERS) this.charges[corner].follow(match.charged[corner], news, passed);
    for (const each of news) {
      if (each.what === 'landed') this.marks[each.on].strike(each.at, each.zone, each.force);
      if (each.what === 'hit-the-floor') this.scuffs[each.by].hitTheFloor(each.zone, each.speed);
      if (each.what === 'landed' || each.what === 'guarded' || each.what === 'knocked-out') this.air.strike(each, { wet: this.conditions[each.on].wet, wears: this.wears[each.on] });
      if (each.what === 'came-down' || each.what === 'hit-the-floor') this.air.comeDown(each);
      if (each.what === 'scraped') this.air.scrape(each);
    }
    for (const corner of CORNERS) {
      const condition = this.conditions[corner];
      condition.advance(seconds, news, match.health[corner]);
      this.marks[corner].advance(seconds, condition.wet);
    }
  }

  private startOver(match: Watched): void {
    this.match = match;
    this.conditions = freshMen();
    this.air.clear();
    for (const each of [...this.charges, ...this.marks, ...this.scuffs]) each.clear();
  }
}

const freshMen = (): Pair<Condition> => [new Condition(0), new Condition(1)];
