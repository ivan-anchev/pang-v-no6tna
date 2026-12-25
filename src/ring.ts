import { Timer } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Address } from './address';
import { AT_REST, FLOOR_LIMIT, nearestApart, type Facing, type Fighter, type Moment, type Press, type Steering } from './character';
import { sameCast, type Cast, type Contender } from './fighters';
import { StageCamera, type View } from './stage/cameras';
import type { Hud } from './stage/hud';
import type { LookChoice } from './looks';
import { Showing } from './showing';
import { createStage } from './stage/stage';

const MAX_PIXEL_RATIO = 2;
/** Longest step the animation takes after a stall, so a hidden tab never skips through a punch. */
const LONGEST_FRAME = 0.1;
/** How far apart two men start, and the furthest they get, in metres. */
const APART = { start: 1.8, most: 3.4 };

const NOTHING_HELD: Steering = { walk: null, crouch: false };

/** Someone who is on. */
interface Entrant {
  contender: Contender;
  fighter: Fighter;
}

/** What is being shown. */
interface Bill {
  cast: Cast;
  look: LookChoice;
}

/** The studio with one fighter in it or two, filmed for as long as they are there. The keys go to one of them. */
export class Ring {
  private readonly stage;
  private readonly view: StageCamera;
  private readonly showing: Showing;
  /** Who is on and in which look, once somebody is. */
  private bill: Bill | null = null;
  private readonly timer = new Timer();
  /** Everyone who is dressed, so that he is back at once the next time. */
  private readonly dressed = new Map<Contender, Fighter>();
  private on: readonly Entrant[] = [];
  /** Who the keys go to, out of those. */
  private played = 0;
  /** The moment whoever has the keys is held in, if he is. */
  private still: Moment | null = null;

  constructor(private readonly renderer: WebGPURenderer, private readonly hud: Hud) {
    this.stage = createStage(renderer, FLOOR_LIMIT);
    this.view = new StageCamera(renderer.domElement);
    this.showing = new Showing(renderer, this.stage, this.view.camera);
    this.timer.connect(document);
    this.fitToWindow();
    addEventListener('resize', () => this.fitToWindow());
  }

  /** Shows exactly what the address asks for. */
  async show({ cast, played, facing, view, camera, sunglasses, bounce, still, look }: Address): Promise<void> {
    await this.bring({ cast, look }, () => {
      this.takePlaces(facing);
      this.play(Math.max(0, cast.indexOf(played)));
      this.hold(still);
      this.lookFrom(view);
      if (camera) this.view.look(camera.from, camera.at);
      for (const { fighter } of this.on) fighter.wearsSunglasses = sunglasses;
      this.hud.showSunglasses(sunglasses);
      this.showing.picture.bounce = bounce;
    });
  }

  /** Brings others on in place of whoever is there, seen from the same side. */
  async bringOn(cast: Cast): Promise<void> {
    if (!this.bill) return;
    await this.bring({ ...this.bill, cast }, () => {
      this.takePlaces(null);
      this.play(0);
      this.lookFrom(this.view.shown);
      this.still = null;
    });
  }

  /** Draws everything another way, right where it is. */
  async wear(look: LookChoice): Promise<void> {
    if (!this.bill) return;
    await this.bring({ ...this.bill, look }, () => this.still && this.holdStill(this.still));
  }

  lookFrom(view: View): void {
    this.view.show(view);
    this.hud.showView(view);
  }

  press(press: Press): void {
    this.player?.press(press);
  }

  steer(held: Steering): void {
    this.player?.steer(held);
  }

  toggleSunglasses(): void {
    if (!this.player) return;
    this.player.wearsSunglasses = !this.player.wearsSunglasses;
    this.hud.showSunglasses(this.player.wearsSunglasses);
  }

  /** Hands the keys to the other man, if there is one. */
  switchPlayer(): void {
    if (this.on.length < 2) return;
    this.player?.steer(NOTHING_HELD);
    this.play((this.played + 1) % this.on.length);
    this.lookFrom(this.view.shown);
  }

  private get player(): Fighter | undefined {
    return this.on[this.played]?.fighter;
  }

  private get opponent(): Fighter | null {
    return this.on.find((_, i) => i !== this.played)?.fighter ?? null;
  }

  private play(index: number): void {
    this.played = index;
    const { contender, fighter } = this.on[index]!;
    this.view.film(fighter, this.opponent);
    this.hud.showPlayer(contender, fighter.facing);
    this.hud.showSunglasses(fighter.wearsSunglasses);
  }

  /** `arrange` puts everything in place before they are filmed. Whoever is on already stays on screen until the others are dressed. */
  private async bring(bill: Bill, arrange: () => void): Promise<void> {
    const { cast, look } = bill;
    if (look === this.bill?.look && sameCast(cast, this.bill.cast)) return arrange();
    this.hud.busy();
    const how = await look.load();
    const newcomers = cast.filter((contender) => !this.dressed.has(contender));
    for (const contender of newcomers) {
      this.hud.showLoading(`Dressing ${contender.title}…`);
      this.dressed.set(contender, await contender.create(this.renderer));
    }
    this.renderer.setAnimationLoop(null);
    this.clear(cast);
    this.on = cast.map((contender) => ({ contender, fighter: this.dressed.get(contender)! }));
    this.bill = bill;
    for (const { fighter } of this.on) this.stage.scene.add(fighter.object);
    this.showing.putOn(how, this.on.map(({ fighter }) => fighter));
    this.hud.showLook(look);
    this.hud.showCast(cast, this.on.filter(({ fighter }) => !fighter.hasHead).map(({ contender }) => contender));
    arrange();
    if (newcomers.length > 0) this.hud.showLoading('Setting up the light…');
    await this.warmUp();
    this.renderer.setAnimationLoop((now) => this.film(now));
    this.hud.ready();
  }

  /** Takes everyone off. Who leaves a pair behind gives back all he took up, as two are a lot to keep. */
  private clear(next: Cast): void {
    const wasPair = this.on.length > 1;
    for (const { contender, fighter } of this.on) {
      fighter.object.removeFromParent();
      if (!wasPair || next.includes(contender)) continue;
      this.showing.forget(fighter);
      fighter.dispose();
      this.dressed.delete(contender);
    }
  }

  /** One man stands in the middle, and two stand up to each other. `facing` turns a man who is alone. */
  private takePlaces(facing: Facing | null): void {
    const side = this.on.length > 1 ? APART.start / 2 : 0;
    for (const { contender, fighter } of this.on) {
      const faces = side > 0 ? contender.faces : (facing ?? contender.faces);
      fighter.takePlace(faces === 'right' ? -side : side, faces);
    }
    this.keepApart();
    this.stage.light(this.on.map(({ fighter }) => fighter.facing));
  }

  /** Neither may walk into the other's guard, nor so far off that one picture can't hold both. */
  private keepApart(): void {
    for (const [i, { fighter }] of this.on.entries()) {
      const opponent = this.on[1 - i]?.fighter;
      if (!opponent) {
        fighter.keepWithin(-FLOOR_LIMIT, FLOOR_LIMIT);
        continue;
      }
      const [other, least] = [opponent.place, nearestApart(fighter.guardReach, opponent.guardReach)];
      if (fighter.facing === 'right') fighter.keepWithin(Math.max(-FLOOR_LIMIT, other - APART.most), other - least);
      else fighter.keepWithin(other + least, Math.min(FLOOR_LIMIT, other + APART.most));
    }
  }

  /** Holds whoever has the keys at one moment, and the other where he stands. */
  private hold(moment: Moment | null): void {
    this.still = moment;
    if (moment) this.holdStill(moment);
  }

  private holdStill(moment: Moment): void {
    this.opponent?.seek(AT_REST);
    this.player?.seek(moment);
  }

  private async warmUp(): Promise<void> {
    this.view.update();
    for (const { fighter } of this.on) {
      fighter.update(0);
      // With all his detail out, so the first look close up doesn't wait for its shaders.
      fighter.seenFrom(0);
    }
    await this.showing.picture.prepare(this.view.distance);
  }

  private film(now: number): void {
    this.timer.update(now);
    const elapsed = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    this.keepApart();
    if (!this.still) for (const { fighter } of this.on) fighter.update(elapsed);
    this.view.follow(elapsed);
    this.stage.follow(this.view.middle);
    if (this.player) this.hud.showDoing(this.player.doing, this.player.facing);
    this.view.update();
    for (const { fighter } of this.on) fighter.seenFrom(this.view.distanceTo(fighter.place));
    this.showing.picture.take(this.view.distance);
  }

  private fitToWindow(): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(innerWidth, innerHeight);
    this.showing.resize();
    this.view.resize(innerWidth, innerHeight, this.hud.coveredHeight());
  }
}
