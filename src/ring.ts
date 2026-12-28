import { Timer } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Address } from './address';
import { FLOOR_LIMIT, TOWARDS, Touch, keepApart, meetEyes, nearestApart, opposite, type Fighter, type Figure, type Moment, type Press, type Steering } from './character';
import { LONGEST_FRAME } from './frame';
import { sameCast, type Cast, type Contender } from './fighters';
import { Exchange, REELS_FROM_IT, type Verdict } from './fight/exchange';
import type { Pair } from './fight/presence';
import type { Hit } from './fight/referee';
import { StageCamera, type View } from './stage/cameras';
import type { Hud } from './stage/hud';
import { Picture } from './stage/picture';
import { usualPlace, type PlaceChoice } from './stage/places';
import { createStage } from './stage/stage';
import { ZonesOverlay } from './stage/zones-overlay';

/** How far apart two men start, and the furthest they get, in metres. */
const APART = { start: 1.6, most: 3.4 };

/** In a throw that is held still they start this far apart, and get to it in steps of so many seconds. */
const THROWS = { from: 1.1, step: 1 / 240 };
/** Nobody runs out of floor here. */
const ROOM = { behind: 1, behindHim: 1, beatsHim: false };

const NOTHING_HELD: Steering = { walk: null, crouch: false };

/** Someone who is on. */
interface Entrant {
  contender: Contender;
  fighter: Fighter;
}

/** What is being shown. */
interface Bill {
  cast: Cast;
  /** Nothing where nobody has picked one: then they are where that many men usually are. */
  place: PlaceChoice | null;
}

const placeOf = ({ place, cast }: Bill): PlaceChoice => place ?? usualPlace(cast.length);

/** Two men who stand up to each other. */
interface Bout {
  men: Pair<Figure>;
  exchange: Exchange;
  /** What brings the two together for a picture. */
  touch: Touch;
  /** How near they can get to each other, in metres. */
  least: number;
}

/** A place with one fighter in it or two, filmed for as long as they are there. The keys go to one of them. */
export class Ring {
  private readonly stage;
  private readonly view: StageCamera;
  private readonly picture: Picture;
  private readonly zones: ZonesOverlay;
  /** Who is on and where, once somebody is. */
  private bill: Bill | null = null;
  private readonly timer = new Timer();
  /** Everyone who is dressed, so that he is back at once the next time. */
  private readonly dressed = new Map<Contender, Fighter>();
  private on: readonly Entrant[] = [];
  /** The two men and the blows between them, when they are two. */
  private bout: Bout | null = null;
  /** Who the keys go to, out of those. */
  private played = 0;
  /** Whether they are held at one moment. */
  private still = false;

  constructor(private readonly renderer: WebGPURenderer, private readonly hud: Hud) {
    this.stage = createStage(renderer, FLOOR_LIMIT);
    this.view = new StageCamera(renderer.domElement);
    this.picture = new Picture(renderer, this.stage, this.view.camera);
    this.zones = new ZonesOverlay(renderer, this.view.camera);
    this.timer.connect(document);
    this.fitToWindow();
    addEventListener('resize', () => this.fitToWindow());
  }

  /** Shows exactly what the address asks for. */
  async show({ cast, played, facing, view, camera, sunglasses, bounce, hitboxes, still, thrownFor, place }: Address): Promise<void> {
    await this.bring({ cast, place }, () => {
      const player = Math.max(0, cast.indexOf(played));
      this.takePlaces(facing !== null && facing !== cast[player]!.faces);
      this.play(player);
      if (thrownFor === null) this.hold(still);
      else this.holdThrow(thrownFor);
      this.lookFrom(view);
      if (camera) this.view.look(camera.from, camera.at, camera.lens);
      for (const { fighter } of this.on) fighter.wearsSunglasses = sunglasses;
      this.hud.showSunglasses(sunglasses);
      this.picture.bounce = bounce;
      this.showZones(hitboxes);
    });
  }

  /** Brings others on in place of whoever is there, seen from the same side. */
  async bringOn(cast: Cast): Promise<void> {
    await this.bring({ cast, place: this.bill?.place ?? null }, () => {
      this.takePlaces(false);
      this.play(0);
      this.lookFrom(this.view.shown);
      this.still = false;
    });
  }

  lookFrom(view: View): void {
    this.view.show(view);
    this.hud.showView(view);
  }

  press(press: Press): void {
    this.player?.figure.press(press);
  }

  steer(held: Steering): void {
    this.player?.figure.steer(held);
  }

  toggleSunglasses(): void {
    if (!this.player) return;
    this.player.wearsSunglasses = !this.player.wearsSunglasses;
    this.hud.showSunglasses(this.player.wearsSunglasses);
  }

  /** Shows or hides where the men can be hit and what they strike with. */
  toggleZones(): void {
    this.showZones(!this.zones.visible);
  }

  /** Hands the keys to the other man, if there is one. Who crouches as they leave him stays down until he has them back, so that he can be hit there. */
  switchPlayer(): void {
    if (!this.player || this.on.length < 2) return;
    const { figure } = this.player;
    figure.steer({ ...NOTHING_HELD, crouch: figure.doing.legs === 'crouch' });
    this.play((this.played + 1) % this.on.length);
    this.player.figure.steer(NOTHING_HELD);
    this.lookFrom(this.view.shown);
  }

  private get player(): Fighter | undefined {
    return this.on[this.played]?.fighter;
  }

  private get opponent(): Fighter | null {
    return this.on.find((_, i) => i !== this.played)?.fighter ?? null;
  }

  private showZones(shown: boolean): void {
    this.zones.visible = shown;
    this.hud.showHitboxes(shown);
  }

  private play(index: number): void {
    this.played = index;
    const { contender, fighter } = this.on[index]!;
    this.view.film(fighter.figure, this.opponent?.figure ?? null);
    this.hud.showPlayer(contender, fighter.figure.facing);
    this.hud.showSunglasses(fighter.wearsSunglasses);
  }

  /** `arrange` puts everything in place before they are filmed. Whoever is on already stays on screen until the others are dressed. */
  private async bring(bill: Bill, arrange: () => void): Promise<void> {
    const { cast } = bill;
    const [before, choice] = [this.bill, placeOf(bill)];
    const isMoving = !before || placeOf(before) !== choice;
    if (!isMoving && sameCast(cast, before.cast)) {
      this.bill = bill;
      return arrange();
    }
    const newcomers = cast.filter((contender) => !this.dressed.has(contender));
    for (const contender of newcomers) {
      this.hud.showLoading(`Dressing ${contender.title}…`);
      this.dressed.set(contender, await contender.create(this.renderer));
    }
    if (isMoving) this.hud.showLoading('Setting the stage…');
    const place = await choice.load();
    this.renderer.setAnimationLoop(null);
    await this.stage.moveTo(place);
    this.view.filmAs(place.filming);
    this.clear(cast);
    this.on = cast.map((contender) => ({ contender, fighter: this.dressed.get(contender)! }));
    this.bill = bill;
    for (const { fighter } of this.on) this.stage.scene.add(fighter.object);
    this.hud.showCast(cast, this.on.filter(({ fighter }) => !fighter.hasHead).map(({ contender }) => contender));
    arrange();
    if (newcomers.length > 0 || isMoving) await this.warmUp();
    this.renderer.setAnimationLoop((now) => this.film(now));
    this.hud.ready();
  }

  /** Takes everyone off. Who leaves a pair behind gives back all he took up, as two are a lot to keep. */
  private clear(next: Cast): void {
    const wasPair = this.on.length > 1;
    for (const { contender, fighter } of this.on) {
      fighter.object.removeFromParent();
      if (!wasPair || next.includes(contender)) continue;
      fighter.dispose();
      this.dressed.delete(contender);
    }
  }

  /** One man stands in the middle, and two stand up to each other, each facing his own way or, if they are turned, the other. */
  private takePlaces(areTurned: boolean): void {
    const [one, other] = this.on.map(({ fighter }) => fighter.figure);
    const least = one && other ? nearestApart(one, other) : 0;
    const side = this.on.length > 1 ? APART.start / 2 : 0;
    for (const { contender, fighter } of this.on) {
      const faces = areTurned ? opposite(contender.faces) : contender.faces;
      fighter.takePlace(faces === 'right' ? -side : side, faces);
      fighter.figure.steer(NOTHING_HELD);
    }
    if (one && other) {
      one.meets(other);
      other.meets(one);
    }
    this.bout = one && other ? { men: [one, other], least, exchange: new Exchange([one, other], (hit) => this.judge(hit)), touch: new Touch([one, other]) } : null;
    this.keepInPlace();
    this.stage.light(this.on.map(({ fighter }) => fighter.figure.facing));
  }

  /** Here a blow does all it can, and nobody is ever beaten. */
  private judge({ on, zone }: Hit): Verdict {
    this.zones.flash(on, zone);
    return REELS_FROM_IT;
  }

  /** Neither may walk into the other, nor so far off that one picture can't hold both, nor off the floor. */
  private keepInPlace(): void {
    if (this.bout) keepApart(this.bout.men, { least: this.bout.least, most: APART.most, floor: FLOOR_LIMIT });
    else for (const { fighter } of this.on) fighter.figure.keepWithin(-FLOOR_LIMIT, FLOOR_LIMIT);
  }

  /** Holds whoever has the keys at one moment, and the other where he stands. */
  private hold(moment: Moment | null): void {
    this.still = moment !== null;
    if (!moment) return;
    this.player?.seek(moment);
    this.showAsTheyAre();
  }

  /** Holds both so many seconds into the throw of whoever has the keys. */
  private holdThrow(seconds: number): void {
    const [thrower, other] = [this.player!.figure, this.opponent!.figure];
    this.still = true;
    const both = [thrower, other];
    for (const figure of both) figure.takePlace(-TOWARDS[figure.facing] * (THROWS.from / 2), figure.facing);
    const pass = () => both.forEach((figure) => figure.advance(THROWS.step));
    thrower.press('grab');
    while (!thrower.reachesHim) pass();
    const { floor } = thrower.throwDown(ROOM);
    for (let time = 0; time < seconds; time += THROWS.step) {
      pass();
      if (time < floor && time + THROWS.step >= floor) other.hitTheFloor(false);
    }
    for (const { fighter } of this.on) fighter.settle();
    this.showAsTheyAre();
  }

  private showAsTheyAre(): void {
    meetEyes(this.on.map(({ fighter }) => fighter));
    for (const { fighter } of this.on) fighter.show(0);
  }

  private async warmUp(): Promise<void> {
    this.hud.showLoading('Setting up the light…');
    this.view.update();
    for (const { fighter } of this.on) {
      fighter.show(0);
      // With all his detail out, so the first look close up doesn't wait for its shaders.
      fighter.seenFrom(0);
    }
    await this.picture.prepare({ distance: this.view.distance, aperture: 0 });
  }

  private film(now: number): void {
    this.timer.update(now);
    const elapsed = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    if (!this.still) this.goOn(elapsed);
    this.view.follow(elapsed);
    this.stage.follow({ along: this.view.middle });
    if (this.player) this.hud.showDoing(this.player.figure.doing, this.player.figure.facing);
    this.view.update();
    for (const { fighter } of this.on) fighter.seenFrom(this.view.distanceTo(fighter.figure.place));
    this.picture.take({ distance: this.view.distance, aperture: 0 });
    this.zones.draw(this.on.map(({ fighter }) => fighter.figure.presence), elapsed);
  }

  /** Lets `seconds` go by. Two men stand still for some of it when a blow lands, and so does all that hangs on them. */
  private goOn(seconds: number): void {
    this.bout?.touch.release();
    this.keepInPlace();
    if (!this.bout) for (const { fighter } of this.on) fighter.figure.advance(seconds);
    for (const { fighter } of this.on) if (fighter.figure.reachesHim) fighter.figure.throwDown(ROOM);
    const moved = this.bout?.exchange.advance(seconds) ?? seconds;
    // A blow that holds them stops their moves, but they still give way to it.
    this.bout?.touch.follow(seconds);
    meetEyes(this.on.map(({ fighter }) => fighter));
    for (const { fighter } of this.on) fighter.show(moved);
  }

  private fitToWindow(): void {
    this.picture.resize(innerWidth, innerHeight);
    this.view.resize(innerWidth, innerHeight, this.hud.coveredHeight());
  }
}
