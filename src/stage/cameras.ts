import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const VIEWS = ['side', 'front', 'three-quarter', 'face'] as const;
export type View = (typeof VIEWS)[number];

/** The fighter faces +x on the stage, so the game's side camera looks along -z. */
const PLACEMENTS: Record<View, { from: Vector3; at: Vector3 }> = {
  side: { from: new Vector3(0.12, 1.08, 4.9), at: new Vector3(0.12, 0.93, 0) },
  front: { from: new Vector3(4.9, 1.2, 0), at: new Vector3(0, 0.93, 0) },
  'three-quarter': { from: new Vector3(3.2, 1.35, 3.4), at: new Vector3(0.05, 0.93, 0) },
  face: { from: new Vector3(1.0, 1.65, 0.62), at: new Vector3(0.09, 1.655, 0.02) },
};

export class StageCamera {
  readonly camera = new PerspectiveCamera(26, 1, 0.05, 60);
  private readonly controls: OrbitControls;

  constructor(canvas: HTMLCanvasElement) {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 5.4;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.show('side');
  }

  show(view: View): void {
    const { from, at } = PLACEMENTS[view];
    this.look(from, at);
  }

  look(from: Vector3, at: Vector3): void {
    this.camera.position.copy(from);
    this.controls.target.copy(at);
    this.controls.update();
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(): void {
    this.controls.update();
  }
}
