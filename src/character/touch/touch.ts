import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { Side } from '../rig/skeleton';
import { TouchedBody } from './body';
import { foresee, isOnIt, placeOf, type Coming, type Landing } from './landing';
import { Pace } from './pace';
import { SNAPS } from './snap';
import { Together, each, lingers, type Landed } from './together';
import type { Taken, Touchable } from './touchable';

/*
 * What the fight knows of two men is where each would be if the other weren't there. For a picture they are brought together: a blow to the
 * place it lands on, an arm to the blow it stops, a head along with what hits it, and whatever is inside the other man out of him. The fight
 * itself never sees any of it, so nobody hits any sooner, harder or from further off for it.
 */

/** Nothing goes further than this between two looks at both, in metres, and no picture takes more looks than so many. */
const STEP = { most: 0.05, looks: 8 };
/** How long he takes to be most of the way back in his pose once nothing keeps him out of it, in seconds. */
const LETS_GO = 0.07;
/** Two blows land together if they do within so many seconds. */
const AT_ONCE = 1 / 60;
/** How near to where it was going to land, in metres, a blow that lands is still brought there, even if what it met first was something else. */
const GETS_THERE = 0.3;
/** Once a blow has landed the two hardly move any more for as long as it holds them, next to how fast they do otherwise. */
const SETTLES = 0.25;
/** A kick that lands with the leg still bent so far, in radians, got him from too near for it to open. */
const TOO_NEAR_TO_OPEN = 1.9;
/** So far ahead they are looked at for what they will run into, when no blow lands sooner, in seconds. */
const LOOKS_AHEAD = 0.1;

/** How much of the way back in his pose he goes in so many seconds. */
const goesBackIn = (seconds: number): number => 1 - Math.exp(-seconds / LETS_GO);

/** Whether a low blow gets to him before his own lands: that arm would be under the knee he raises, and in its way as it comes down again. */
const isUndercut = (corner: Corner, foreseen: Pair<Coming | null>): boolean => {
  const [his, others] = [foreseen[corner], foreseen[across(corner)]];
  return his !== null && others?.hit.height === 'low' && others.left < his.left;
};

export class Touch {
  private readonly now: Together;
  /** The two in some later picture: from now on they go there bit by bit, or they would jump when it comes. */
  private readonly later: Together;
  private readonly pace: Pair<Pace>;
  private seen: Pair<Taken | null>;

  constructor(private readonly men: Pair<Touchable>) {
    [this.now, this.later] = [new Together(men), new Together(men)];
    this.pace = each((corner) => new Pace(this.now.both.bodies[corner], this.now.both.meant[corner]));
    this.seen = each((corner) => men[corner].taken);
    this.settle();
  }

  /** Both have been put where they are in one jump. */
  settle(): void {
    this.forget();
    for (const corner of CORNERS) {
      this.men[corner].forThePicture();
      this.now.both.bodies[corner].reset();
      this.now.pose(corner, 1);
      this.pace[corner].startOver();
    }
  }

  /** The fight goes on from where it has them. Nothing that a picture shows of them counts there. */
  release(): void {
    for (const man of this.men) man.backInTheFight();
  }

  /** Has both as they are to be seen after so many more seconds. */
  follow(seconds: number): void {
    this.release();
    // At grips, or acting, one is where the other or the scene has him.
    const isOff = this.men.some(({ isGivenOver }) => isGivenOver);
    // Which blow lands is the fight's to say, and where that is seen to, the picture's.
    const foreseen = isOff ? null : foresee(this.men);
    if (foreseen) for (const corner of CORNERS) this.men[corner].makesDoWithHisKnee(isUndercut(corner, foreseen) ? null : foreseen[corner], seconds);
    for (const man of this.men) man.forThePicture();
    if (foreseen) this.watch(seconds, foreseen);
    else this.forget();
    const { bodies } = this.now.both;
    const goal = isOff ? null : this.lookAhead(seconds);
    const looks = this.looksNeeded();
    for (const body of bodies) body.hasHad(seconds);
    for (let look = 0; look < looks; look++) {
      for (const corner of CORNERS) {
        this.now.pose(corner, 1 / (looks - look));
        if (goal) bodies[corner].goTowards(goal.bodies[corner], 1 - (1 - goal.share) ** (1 / looks));
        else bodies[corner].relax(goesBackIn(seconds / looks));
      }
      if (!isOff) this.now.bringTogether();
    }
    this.ease(seconds);
    this.now.settleForWhereItGot();
    for (const corner of CORNERS) bodies[corner].folded = this.staysFolded(corner);
    for (const corner of CORNERS) if (bodies[corner].isMoved) bodies[corner].show(this.men[corner].rig, this.men[corner].toStage);
  }

  /** How the two will be out of their poses when the next blow lands, or a moment from now, and how much of the way there they go in this picture. While a blow holds them they stay where they are. */
  private lookAhead(seconds: number): { bodies: Pair<TouchedBody>; share: number } | null {
    if (this.men.some(({ isHeld }) => isHeld)) return null;
    const first = this.landsFirst();
    const ahead = first.length > 0 ? Math.min(...first.map(({ left }) => left)) : LOOKS_AHEAD;
    const { bodies } = this.later.both;
    for (const corner of CORNERS) {
      bodies[corner].takeAfter(this.now.both.bodies[corner]);
      bodies[corner].hasHad(ahead);
      bodies[corner].relax(goesBackIn(ahead));
      this.men[corner].foreseen(ahead, () => this.later.pose(corner, 1));
    }
    this.later.landed = each((corner) => {
      const lands = first.find(({ hit: { on } }) => on === corner);
      if (lands) return { landing: lands, since: 0, letGoFor: 0, off: { blow: lands.short, arm: lands.arm?.short ?? lands.short } };
      const on = this.now.landed[corner];
      return on && { ...on, since: on.since + ahead, letGoFor: on.letGoFor + ahead };
    });
    if (first.length === 0 && this.later.closeNow().length === 0) return null;
    this.later.bringTogether();
    this.later.bringNearest();
    return { bodies, share: 1 / Math.max(1, Math.ceil(ahead / seconds)) };
  }

  private forget(): void {
    for (const body of this.now.both.bodies) body.folded = null;
    [this.now.landed, this.now.coming] = [[null, null], [null, null]];
    this.seen = each((corner) => this.men[corner].taken);
  }

  private looksNeeded(): number {
    const furthest = Math.max(...CORNERS.map((corner) => this.now.both.meant[corner].furthestFrom(this.men[corner].rig, this.men[corner].toStage)));
    return Math.min(STEP.looks, Math.max(1, Math.ceil(furthest / STEP.most)));
  }

  /** Takes note of what has landed since the last picture, and of what is about to. */
  private watch(seconds: number, foreseen: Pair<Coming | null>): void {
    this.now.landed = each((corner) => {
      const { taken } = this.men[corner];
      return taken && taken !== this.seen[corner] ? this.landsNow(taken) : this.staysOn(corner, seconds);
    });
    this.seen = each((corner) => this.men[corner].taken);
    this.now.coming = each((corner) => {
      const [now, before] = [foreseen[corner], this.now.coming[corner]];
      // Once it is there it doesn't look for another place any more.
      return now && (now.left > 0 || before?.onGuard !== now.onGuard) ? this.meeting(now) : now && before;
    });
  }

  private landsNow({ hit, onGuard }: Taken): Landed | null {
    const now = { hit, onGuard, left: 0 };
    const coming = this.now.coming[hit.by];
    const landing = coming?.onGuard === onGuard && isOnIt(coming, this.men) && this.getsThere(coming) ? { ...coming, ...now } : this.meeting(now);
    return landing && { landing, since: 0, letGoFor: 0, off: { blow: landing.short, arm: landing.arm?.short ?? landing.short } };
  }

  /** Whether a blow is as good as where it was about to land. */
  private getsThere({ hit: { by, on }, with: spot, on: struck }: Landing): boolean {
    const { bodies } = this.now.both;
    return bodies[by].whereIs(spot).distanceTo(bodies[on].whereIs(struck)) < GETS_THERE;
  }

  private staysOn(corner: Corner, seconds: number): Landed | null {
    const landed = this.now.landed[corner];
    if (!landed) return null;
    const letGoFor = landed.letGoFor + (this.men[corner].isHeld ? 0 : seconds);
    return letGoFor < lingers(landed.landing) + SNAPS.out ? { ...landed, since: landed.since + seconds, letGoFor } : null;
  }

  /** The leg he has kicked with from too near, until he draws it back himself: there is no room for it to open in. */
  private staysFolded(corner: Corner): TouchedBody['folded'] {
    const { thrown, strikesWith } = this.men[corner];
    const body = this.now.both.bodies[corner];
    const foot = strikesWith?.find(({ bone }) => bone.startsWith('foot'))?.bone;
    if (!foot || !thrown) return null;
    const side = foot.at(-1) as Side;
    const { now, posed } = body.legBend(side);
    if (this.now.landed[across(corner)]?.since === 0) return now > TOO_NEAR_TO_OPEN ? { side, by: now, wouldBeOpen: false } : null;
    const { folded } = body;
    if (!folded) return null;
    const opens = posed < folded.by;
    return folded.wouldBeOpen && !opens ? null : { ...folded, wouldBeOpen: opens };
  }

  /** Where that blow meets him, by how the fight will have both of them then. */
  private meeting(coming: Coming): Landing | null {
    const then = each((corner) => {
      const man = this.men[corner];
      const body = new TouchedBody(man.rig);
      man.foreseen(coming.left, () => body.pose(man.rig, man.toStage, 1));
      return body;
    });
    return placeOf(coming, this.men, then);
  }

  /** What is about to land, without what comes too late: what lands before it breaks that off. */
  private landsFirst(): Landing[] {
    const coming = this.now.coming.filter((blow) => blow !== null);
    const first = Math.min(...coming.map(({ left }) => left));
    return coming.filter(({ left }) => left <= first + AT_ONCE);
  }

  /** Neither jerks or jumps: where it would take that to be at the other man or out of him, they are only nearly so. */
  private ease(seconds: number): void {
    const settles = this.now.landed.some((on) => on && on.since > 0 && on.letGoFor === 0) ? SETTLES : 1;
    for (const pace of this.pace) pace.ease(seconds * settles);
    this.now.bringNearest();
    for (const pace of this.pace) pace.keepTrunk(seconds);
    // What their trunks didn't get to do, their limbs do.
    this.now.bringNearest(true);
    for (const pace of this.pace) {
      pace.keepLimbs(seconds);
      pace.remember();
    }
  }
}
