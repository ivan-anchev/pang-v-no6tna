import type { Object3D } from 'three';
import type { Fighter } from '../character';
import { CORNERS, type Pair } from '../fight/presence';
import { Listener } from '../match/happenings';
import type { MatchView } from '../match/match';
import { Air } from './air';
import { Condition } from './condition';
import { Scuffs } from './scuffs';
import { SkinMarks } from './skin-marks';

/** What the fight leaves in the air and on the men: sweat, dust, skin that shows where it was hit, and clothes that show where he lay. It reads the match and never changes it. */
export class Effects {
  private readonly air = new Air();
  private readonly marks: Pair<SkinMarks>;
  private readonly scuffs: Pair<Scuffs>;
  private readonly listener = new Listener();
  private match: MatchView | null = null;
  private conditions: Pair<Condition> = freshMen();

  /** Before anybody has been drawn, as it adds to what their skin and their clothes are made of. */
  constructor(fighters: Pair<Fighter>) {
    this.marks = [new SkinMarks(fighters[0]), new SkinMarks(fighters[1])];
    this.scuffs = [new Scuffs(fighters[0]), new Scuffs(fighters[1])];
  }

  /** All of it that is in the air, to stand on the stage. */
  get object(): Object3D {
    return this.air.object;
  }

  /** How tired each of them is, from 0 to 1. */
  get tired(): Pair<number> {
    return [this.conditions[0].tired, this.conditions[1].tired];
  }

  /** Shows what has happened in the match since it was last asked, `seconds` of the men's own time ago. A blow that freezes them doesn't hold up the air, for which `passed` seconds went by. */
  follow(match: MatchView, seconds: number, passed: number): void {
    if (match !== this.match) this.startOver(match);
    const news = this.listener.hear(match);
    this.air.advance(passed);
    for (const each of news) {
      if (each.what === 'landed') this.marks[each.on].strike(each.at, each.zone, each.force);
      if (each.what === 'hit-the-floor') this.scuffs[each.by].hitTheFloor(each.zone, each.speed);
      this.air.stir(each, 'on' in each ? this.conditions[each.on].wet : 0);
    }
    for (const corner of CORNERS) {
      const condition = this.conditions[corner];
      condition.advance(seconds, news, match.health[corner]);
      this.marks[corner].advance(seconds, condition.wet);
    }
  }

  private startOver(match: MatchView): void {
    this.match = match;
    this.conditions = freshMen();
    this.air.clear();
    for (const each of [...this.marks, ...this.scuffs]) each.clear();
  }
}

const freshMen = (): Pair<Condition> => [new Condition(0), new Condition(1)];
