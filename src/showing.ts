import type { PerspectiveCamera, Scene } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Fighter } from './character';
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
    this.wardrobe.dress(this.scene, look);
    this.stage.relight(look.lighting);
    for (const fighter of fighters) fighter.takeShape(look.shape);
    this.shown = this.pictures.get(look) ?? this.newPicture(look);
  }

  /** Call when the canvas has changed size. */
  resize(): void {
    for (const picture of this.pictures.values()) picture.resize();
  }

  /** Lets go of what was made to draw a fighter in each look. Call before he is disposed of. */
  forget(fighter: Fighter): void {
    this.wardrobe.undress(fighter.object);
  }

  private newPicture(look: Look): Picture {
    const picture = look.takePictures(this.renderer, this.scene, this.camera);
    picture.resize();
    this.pictures.set(look, picture);
    return picture;
  }
}
