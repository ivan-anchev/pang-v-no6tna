import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const VIEWS = ['side', 'front', 'three-quarter', 'face'] as const;
export type View = (typeof VIEWS)[number];

/** The fighter faces +x on the stage, so the game's side camera looks along -z. The whole-body views leave room for a jump above him and the controls below. */
const PLACEMENTS: Record<View, { from: Vector3; at: Vector3 }> = {
  side: { from: new Vector3(0.12, 1.1, 5.6), at: new Vector3(0.12, 0.93, 0) },
  front: { from: new Vector3(5.6, 1.24, 0), at: new Vector3(0, 0.93, 0) },
  'three-quarter': { from: new Vector3(3.66, 1.41, 3.88), at: new Vector3(0.05, 0.93, 0) },
  face: { from: new Vector3(0.8, 1.65, 0.62), at: new Vector3(0.1, 1.615, 0.0) },
};

/** Share of the picture the whole-body views leave empty below his feet. */
const FLOOR_BELOW = 0.09;

/** Seconds the camera takes to close most of the distance to him. */
const FOLLOW_DELAY = 0.35;

export class StageCamera {
  readonly camera = new PerspectiveCamera(26, 1, 0.05, 60);
  private readonly controls: OrbitControls;
  private followed = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 6.4;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.show('side');
  }

  show(view: View): void {
    const { from, at } = PLACEMENTS[view];
    this.look(from.clone().setX(from.x + this.followed), at.clone().setX(at.x + this.followed));
  }

  look(from: Vector3, at: Vector3): void {
    this.camera.position.copy(from);
    this.controls.target.copy(at);
    this.controls.update();
  }

  /** Fits the picture to a window whose lowest `covered` pixels are behind the controls, so that those never hide his feet. */
  resize(width: number, height: number, covered: number): void {
    const framed = Math.min(height, (height - covered) / (1 - FLOOR_BELOW));
    this.camera.aspect = width / framed;
    // The picture fills the framed part, and carries on below it behind the controls.
    this.camera.setViewOffset(width, framed, 0, 0, width, height);
  }

  /** Glides sideways with whoever is `x` metres along the stage, a little behind them, wherever it has been turned to. */
  follow(x: number, deltaSeconds: number): void {
    const glide = (x - this.followed) * (1 - Math.exp(-deltaSeconds / FOLLOW_DELAY));
    this.followed += glide;
    this.camera.position.x += glide;
    this.controls.target.x += glide;
  }

  update(): void {
    this.controls.update();
  }
}
