import { Timer } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Address } from './address';
import { FLOOR_LIMIT, type Fighter, type Held, type Press } from './character';
import type { Contender } from './fighters';
import { StageCamera, type View } from './stage/cameras';
import type { Hud } from './stage/hud';
import { Picture } from './stage/picture';
import { createStage } from './stage/stage';

const MAX_PIXEL_RATIO = 2;
/** Longest step the animation takes after a stall, so a hidden tab never skips through a punch. */
const LONGEST_FRAME = 0.1;

/** The studio with one fighter in it, filmed for as long as he is there. */
export class Ring {
  private readonly stage;
  private readonly view: StageCamera;
  private readonly picture: Picture;
  private readonly timer = new Timer();
  /** Everyone who has been on, so that he is back at once the next time. */
  private readonly dressed = new Map<Contender, Fighter>();
  private fighter: Fighter | undefined;
  /** Whether he is held at one moment. */
  private still = false;

  constructor(private readonly renderer: WebGPURenderer, private readonly hud: Hud) {
    this.stage = createStage(renderer, FLOOR_LIMIT);
    this.view = new StageCamera(renderer.domElement);
    this.picture = new Picture(renderer, this.stage.scene, this.view.camera);
    this.timer.connect(document);
    this.fitToWindow();
    addEventListener('resize', () => this.fitToWindow());
  }

  /** Shows exactly what the address asks for. */
  async show({ contender, view, camera, sunglasses, bounce, still }: Address): Promise<void> {
    await this.swap(contender, (fighter) => {
      this.lookFrom(view);
      if (camera) this.view.look(camera.from, camera.at);
      this.wearSunglasses(fighter, sunglasses);
      this.picture.bounce = bounce;
      this.still = still !== null;
      if (still) fighter.seek(still);
    });
  }

  /** Brings someone on in place of whoever is there, seen from the same side. */
  async bringOn(contender: Contender): Promise<void> {
    const worn = this.fighter?.wearsSunglasses ?? true;
    await this.swap(contender, (fighter) => {
      this.still = false;
      this.wearSunglasses(fighter, worn);
    });
  }

  lookFrom(view: View): void {
    this.view.show(view);
    this.hud.showView(view);
  }

  press(press: Press): void {
    this.fighter?.press(press);
  }

  steer(held: Held): void {
    this.fighter?.steer(held);
  }

  toggleSunglasses(): void {
    if (this.fighter) this.wearSunglasses(this.fighter, !this.fighter.wearsSunglasses);
  }

  /** `arrange` puts everything else in place before he is filmed. */
  private async swap(contender: Contender, arrange: (fighter: Fighter) => void): Promise<void> {
    const known = this.dressed.get(contender);
    if (known && known === this.fighter) return arrange(known);
    this.renderer.setAnimationLoop(null);
    const fighter = known ?? (await this.dress(contender));
    this.fighter?.object.removeFromParent();
    this.fighter = fighter;
    this.stage.scene.add(fighter.object);
    this.hud.showFighter(contender, fighter.hasHead);
    arrange(fighter);
    if (!known) await this.warmUp(fighter);
    this.renderer.setAnimationLoop((now) => this.film(fighter, now));
    this.hud.ready();
  }

  private async dress(contender: Contender): Promise<Fighter> {
    this.hud.showLoading('Dressing him…');
    const fighter = await contender.create(this.renderer);
    // He faces along the stage, so his way forward is the camera's right.
    fighter.object.rotation.y = Math.PI / 2;
    this.dressed.set(contender, fighter);
    return fighter;
  }

  private async warmUp(fighter: Fighter): Promise<void> {
    this.hud.showLoading('Setting up the light…');
    this.view.update();
    fighter.update(0);
    // With all his detail out, so the first look close up doesn't wait for its shaders.
    fighter.seenFrom(0);
    await this.picture.prepare(this.view.distance);
  }

  private film(fighter: Fighter, now: number): void {
    this.timer.update(now);
    const elapsed = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    if (!this.still) fighter.update(elapsed);
    this.view.follow(fighter.place, fighter.rise, elapsed);
    this.stage.follow(fighter.place);
    this.hud.showDoing(fighter.doing);
    this.view.update();
    fighter.seenFrom(this.view.distance);
    this.picture.take(this.view.distance);
  }

  private wearSunglasses(fighter: Fighter, worn: boolean): void {
    fighter.wearsSunglasses = worn;
    this.hud.showSunglasses(worn);
  }

  private fitToWindow(): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(innerWidth, innerHeight);
    this.picture.resize();
    this.view.resize(innerWidth, innerHeight, this.hud.coveredHeight());
  }
}
