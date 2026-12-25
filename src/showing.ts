import type { PerspectiveCamera, Scene } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { AS_HE_IS, type Fighter } from './character';
import type { Look } from './looks';
import { Wardrobe } from './looks/wardrobe';
import type { Picture } from './stage/picture';
import type { Stage } from './stage/stage';

/** Shows the stage, and whoever is on it, in one look at a time. */
export class Showing {
  private readonly wardrobe: Wardrobe;
  /** One for each look that has been on. */
  private readonly pictures = new Map<Look, Picture>();
  private readonly scene: Scene;
  private shown: Picture | null = null;

  constructor(private readonly renderer: WebGPURenderer, private readonly stage: Stage, private readonly camera: PerspectiveCamera) {
    this.wardrobe = new Wardrobe(renderer);
    this.scene = stage.scene;
  }

  /** What takes the pictures in the look that is on. */
  get picture(): Picture {
    if (!this.shown) throw new Error('No look has been put on yet');
    return this.shown;
  }

  /** Puts a look on everything on the stage. They show it from their next `update` or `seek`. */
  putOn(look: Look, fighters: readonly Fighter[]): void {
    const figures = new Map(fighters.map((fighter) => [fighter.object, look.men?.[fighter.object.name] ?? look]));
    // Before they are drawn, as a look may give a man parts of its own.
    for (const fighter of fighters) fighter.takeShape(figures.get(fighter.object)!.shape);
    for (const thing of this.scene.children) this.wardrobe.dress(thing, (figures.get(thing) ?? look).draw);
    this.stage.relight(look.lighting);
    this.shown = this.pictures.get(look) ?? this.newPicture(look);
  }

  /** Call when the canvas has changed size. */
  resize(): void {
    for (const picture of this.pictures.values()) picture.resize();
  }

  /** Lets go of what was made to draw a fighter in each look. Call before he is disposed of. */
  forget(fighter: Fighter): void {
    // First his own head back, which was drawn in other looks too.
    fighter.takeShape(AS_HE_IS);
    this.wardrobe.undress(fighter.object);
  }

  private newPicture(look: Look): Picture {
    const picture = look.takePictures(this.renderer, this.scene, this.camera);
    picture.resize();
    this.pictures.set(look, picture);
    return picture;
  }
}
