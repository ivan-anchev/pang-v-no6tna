import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { BodyPart } from '../body/body-part';
import type { Side } from '../rig/skeleton';
import { closeParts, takeApart } from './apart';
import { TouchedBody } from './body';
import { keepInSight } from './in-sight';
import { broughtBy, foresee, placeOf, type Coming, type Landing } from './landing';
import { bring, keepOn, type Both } from './reach';
import { SNAPS, snap } from './snap';
import type { Taken, Touchable } from './touchable';

/*
 * What the fight knows of two men is where each would be if the other weren't there. For a picture they are brought together: a blow to the
 * place it lands on, an arm to the blow it stops, a head along with what hits it, and whatever is inside the other man out of him. The fight
 * itself never sees any of it, so nobody hits any sooner, harder or from further off for it.
 */

/** Nothing goes further than this between two looks at both, in metres, and no picture takes more looks than so many. */
const STEP = { most: 0.05, looks: 8 };
/** How often each look goes over all that touches. */
const ROUNDS = 6;
/** What is still too deep after that is taken out by itself, again and again, until it is no more than so many metres. */
const STILL_DEEP = { most: 0.015, rounds: 14 };
/** How long he takes to be most of the way back in his pose once nothing keeps him out of it, in seconds. */
const LETS_GO = 0.07;
/** How long a blow stays on what it hit once it doesn't hold them any more, in seconds. */
const STAYS_ON = 0.05;
/** How near to where it was going to land, in metres, a blow that lands is still brought there, even if what it met first was something else. */
const GETS_THERE = 0.3;
/** How readily the trunk of a man who has just landed a blow, and hasn't been hit himself, gives, next to the other man's. */
const STANDS_HIS_GROUND = 0.15;
/** What a man lands with who goes in with all of him. */
const HIS_SHOULDER = /^clavicle/;

/** A blow that has landed, and for how long now, and since it stopped holding them, in seconds. */
interface Landed {
  landing: Landing;
  since: number;
  letGoFor: number;
}

/** All of him that is hard: the hand he strikes with is as thick as its knuckles. */
function solidNow({ solid, strikesWith }: Touchable): readonly BodyPart[] {
  const hand = strikesWith?.find(({ bone }) => bone.startsWith('hand'))?.bone;
  return hand ? [...solid.filter(({ bone }) => bone !== hand), ...strikesWith!] : solid;
}

const each = <T>(make: (corner: Corner) => T): [T, T] => [make(0), make(1)];

export class Touch {
  private readonly both: Both;
  /** What has landed on each of them last, for as long as it can be seen, and what is about to land on either. */
  private landed: [Landed | null, Landed | null] = [null, null];
  private coming: Landing | null = null;
  private seen: Pair<Taken | null>;

  constructor(private readonly men: Pair<Touchable>) {
    this.both = { bodies: each((corner) => new TouchedBody(men[corner].rig)), meant: each((corner) => new TouchedBody(men[corner].rig)) };
    this.seen = each((corner) => men[corner].taken);
    this.settle();
  }

  /** Both have been put where they are in one jump. */
  settle(): void {
    this.forget();
    for (const corner of CORNERS) {
      this.men[corner].forThePicture();
      this.both.bodies[corner].reset();
      this.takeIn(corner, 1);
    }
  }

  /** The fight goes on from where it has them. Nothing that a picture shows of them counts there. */
  release(): void {
    for (const man of this.men) man.backInTheFight();
  }

  /** Has both as they are to be seen after so many more seconds. */
  follow(seconds: number): void {
    // At grips, or acting, one is where the other or the scene has him.
    const isOff = this.men.some(({ isGivenOver }) => isGivenOver);
    // Which blow lands is the fight's to say, and where that is seen to, the picture's.
    const foreseen = isOff ? null : foresee(this.men);
    for (const man of this.men) man.forThePicture();
    if (isOff) this.forget();
    else this.watch(seconds, foreseen);
    const looks = this.looksNeeded();
    for (let look = 0; look < looks; look++) {
      for (const corner of CORNERS) {
        this.takeIn(corner, 1 / (looks - look));
        this.both.bodies[corner].relax(1 - Math.exp(-seconds / looks / LETS_GO));
      }
      if (!isOff) this.bringTogether();
    }
    for (const corner of CORNERS) if (this.both.bodies[corner].isMoved) this.both.bodies[corner].show(this.men[corner].rig, this.men[corner].toStage);
  }

  private forget(): void {
    [this.landed, this.coming] = [[null, null], null];
    this.seen = each((corner) => this.men[corner].taken);
  }

  private takeIn(corner: Corner, share: number): void {
    const { rig, toStage } = this.men[corner];
    for (const body of [this.both.bodies[corner], this.both.meant[corner]]) body.pose(rig, toStage, share);
  }

  private looksNeeded(): number {
    const furthest = Math.max(...CORNERS.map((corner) => this.both.meant[corner].furthestFrom(this.men[corner].rig, this.men[corner].toStage)));
    return Math.min(STEP.looks, Math.max(1, Math.ceil(furthest / STEP.most)));
  }

  /** Takes note of what has landed since the last picture, and of what is about to. */
  private watch(seconds: number, foreseen: Coming | null): void {
    this.landed = each((corner) => {
      const { taken } = this.men[corner];
      return taken && taken !== this.seen[corner] ? this.landsNow(taken) : this.staysOn(corner, seconds);
    });
    this.seen = each((corner) => this.men[corner].taken);
    // Once it is there it doesn't look for another place any more.
    if (!foreseen || foreseen.left > 0 || !this.wasComing(foreseen)) this.coming = foreseen && this.meeting(foreseen);
  }

  private landsNow({ hit, onGuard }: Taken): Landed | null {
    const now = { hit, onGuard, left: 0 };
    const landing = this.wasComing(now) && this.getsThere(this.coming!) ? { ...this.coming!, ...now } : this.meeting(now);
    return landing && { landing, since: 0, letGoFor: 0 };
  }

  /** Whether that is the blow that was about to land in the last picture. */
  private wasComing({ hit: { by }, onGuard }: Coming): boolean {
    return this.coming?.hit.by === by && this.coming.onGuard === onGuard;
  }

  /** Whether a blow is as good as where it was about to land. */
  private getsThere({ hit: { by, on }, with: spot, on: struck }: Landing): boolean {
    const { bodies } = this.both;
    return bodies[by].whereIs(spot).distanceTo(bodies[on].whereIs(struck)) < GETS_THERE;
  }

  private staysOn(corner: Corner, seconds: number): Landed | null {
    const landed = this.landed[corner];
    if (!landed) return null;
    const letGoFor = landed.letGoFor + (this.men[corner].isHeld ? 0 : seconds);
    return letGoFor < SNAPS.out ? { ...landed, since: landed.since + seconds, letGoFor } : null;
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

  private bringTogether(): void {
    const { both, both: { bodies }, landed, coming } = this;
    for (const corner of CORNERS) {
      bodies[corner].onHisToes = 0;
      bodies[corner].braces = this.goesInWith(corner);
      const on = landed[corner];
      if (on) snap(bodies[corner], on.landing, on.since, on.letGoFor);
    }
    const close = closeParts(bodies, each((corner) => solidNow(this.men[corner])));
    // He who has just hit the other man stands his ground, and that one makes way.
    const trunks = each((corner) => (landed[across(corner)] && !landed[corner] ? STANDS_HIS_GROUND : 1));
    for (let round = 0; round < ROUNDS; round++) {
      for (const on of landed) {
        if (!on) continue;
        const holds = Math.exp(-on.letGoFor / STAYS_ON);
        keepOn(both, on.landing, holds, trunks);
        this.keepHisHeadInSight(on.landing, holds);
      }
      if (coming) {
        bring(both, coming);
        this.keepHisHeadInSight(coming, broughtBy(coming.left, 'blow'));
      }
      takeApart(bodies, close, trunks);
    }
    for (let round = 0; round < STILL_DEEP.rounds && takeApart(bodies, close, trunks) > STILL_DEEP.most; round++);
  }

  /** The side of the shoulder he goes in with, if he does. */
  private goesInWith(corner: Corner): Side | null {
    const landing = this.landed[across(corner)]?.landing ?? (this.coming?.hit.by === corner ? this.coming : null);
    return landing && HIS_SHOULDER.test(landing.with.bone) ? (landing.with.bone.at(-1) as Side) : null;
  }

  /** He who goes in with all of him has his head right next to the other man, whose arms come over it. */
  private keepHisHeadInSight({ hit: { by, on }, with: { bone } }: Landing, share: number): void {
    if (HIS_SHOULDER.test(bone)) keepInSight(this.both.bodies[by], this.men[by].partsIn('head'), this.both.bodies[on], this.men[on].solid, share);
  }
}
