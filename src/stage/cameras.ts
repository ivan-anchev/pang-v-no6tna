import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TOWARDS, type Facing } from '../character';

export const VIEWS = ['side', 'front', 'three-quarter', 'face'] as const;
export type View = (typeof VIEWS)[number];

/** Where a camera stands and what it looks at, from a spot on the floor. */
export interface Placement {
  from: Vector3;
  at: Vector3;
  /** How much it takes in from the top of the picture to the bottom, in degrees, where that isn't the usual. */
  lens?: number;
}

/** For a man who faces +x: the game's side camera looks along -z. The whole-body views leave room for a jump above him and the controls below. */
const PLACEMENTS: Record<View, Placement> = {
  side: { from: new Vector3(0.12, 1.1, 5.6), at: new Vector3(0.12, 0.93, 0) },
  front: { from: new Vector3(5.6, 1.24, 0), at: new Vector3(0, 0.93, 0) },
  'three-quarter': { from: new Vector3(3.66, 1.41, 3.88), at: new Vector3(0.05, 0.93, 0) },
  face: { from: new Vector3(0.8, 1.65, 0.62), at: new Vector3(0.1, 1.615, 0.0) },
};

/** With someone up against him: past the other's shoulder, or with both in the picture. Those two are from the middle between them. */
const FACING_SOMEONE: Partial<Record<View, Placement>> = {
  side: { from: new Vector3(0, 1.1, 5.6), at: new Vector3(0, 0.93, 0) },
  front: { from: new Vector3(4.1, 1.5, 1.55), at: new Vector3(0.45, 1.0, 0.08) },
  'three-quarter': { from: new Vector3(3.3, 1.5, 4.4), at: new Vector3(0, 0.93, 0) },
};
const SHOWS_BOTH: ReadonlySet<View> = new Set(['side', 'three-quarter']);

/** Share of the picture the whole-body views leave empty below his feet. */
const FLOOR_BELOW = 0.09;

/** What a camera takes in from top to bottom unless told otherwise, in degrees. */
const LENS = 26;
/** How a place is filmed. */
export interface Filming {
  /** Where the camera stands for two men, where that isn't where it usually does. */
  views: Partial<Record<View, Placement>>;
  /** How far off it can be moved, in metres. */
  furthest: number;
}
const USUAL: Filming = { views: {}, furthest: 6.4 };
/** How low it can be turned, as an angle from straight above. */
const LOWEST = Math.PI * 0.52;
const DOWN = new Vector3(0, -1, 0);
/** How far it sees, in metres. */
const FURTHEST = 1200;

/** Seconds the camera takes to close most of the distance to him, along the stage and upwards. */
const FOLLOW_DELAY = { along: 0.2, up: 0.06 };
/** How high he can go before the camera goes up with him, in metres. */
const HEADROOM = 0.1;

/** Someone in the picture. */
interface Filmed {
  readonly facing: Facing;
  /** Metres along the stage and above where he stands. */
  readonly place: number;
  readonly rise: number;
  /** Metres along the stage to the end of him that is furthest from the other man, as when he lies on his back. */
  readonly farEnd: number;
}

export class StageCamera {
  readonly camera = new PerspectiveCamera(LENS, 1, 0.05, FURTHEST);
  private readonly controls: OrbitControls;
  private readonly followed = { along: 0, up: 0 };
  private man: Filmed = { facing: 'right', place: 0, rise: 0, farEnd: 0 };
  private opponent: Filmed | null = null;
  private view: View = 'side';
  private filming: Filming = USUAL;

  constructor(canvas: HTMLCanvasElement) {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = USUAL.furthest;
    this.show('side');
  }

  /** How far off what it looks at is, in metres. */
  get distance(): number {
    return this.controls.getDistance();
  }

  /** The camera it was last put on, wherever it has been turned to since. */
  get shown(): View {
    return this.view;
  }

  /** The middle of whoever is in the picture, along the stage. */
  get middle(): number {
    return this.opponent ? (this.man.farEnd + this.opponent.farEnd) / 2 : this.man.place;
  }

  /** How far off someone is who is `place` metres along the stage, no nearer than what it looks at. */
  distanceTo(place: number): number {
    const { x, z } = this.camera.position;
    return this.opponent ? Math.max(this.distance, Math.hypot(x - place, z)) : this.distance;
  }

  /** Films the way a place wants it, from the next `show` on. */
  filmAs(filming: Filming = USUAL): void {
    this.filming = filming;
    this.controls.maxDistance = filming.furthest;
  }

  /** Follows `man` from now on, with or without someone in front of him. */
  film(man: Filmed, opponent: Filmed | null): void {
    [this.man, this.opponent] = [man, opponent];
  }

  show(view: View): void {
    this.view = view;
    const { from, at, lens } = (this.opponent && (this.filming.views[view] ?? FACING_SOMEONE[view])) || PLACEMENTS[view];
    const turned = new Vector3(TOWARDS[this.man.facing], 1, 1);
    this.followed.along = this.focus;
    this.followed.up = this.height;
    const moved = new Vector3(this.followed.along, this.followed.up, 0);
    this.look(from.clone().multiply(turned).add(moved), at.clone().multiply(turned).add(moved), lens);
  }

  look(from: Vector3, at: Vector3, lens = LENS): void {
    // No lower than it stands, or it could be turned to see from under the floor.
    this.controls.maxPolarAngle = Math.max(LOWEST, at.clone().sub(from).normalize().angleTo(DOWN));
    this.camera.fov = lens;
    this.camera.updateProjectionMatrix();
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

  /** Glides along with whoever it films, a little behind them, wherever it has been turned to. */
  follow(deltaSeconds: number): void {
    const glide = (from: number, to: number, delay: number) => (to - from) * (1 - Math.exp(-deltaSeconds / delay));
    const along = glide(this.followed.along, this.focus, FOLLOW_DELAY.along);
    const up = glide(this.followed.up, this.height, FOLLOW_DELAY.up);
    this.followed.along += along;
    this.followed.up += up;
    for (const point of [this.camera.position, this.controls.target]) point.add(new Vector3(along, up, 0));
  }

  update(): void {
    this.controls.update();
  }

  /** What it goes along with. */
  private get focus(): number {
    return SHOWS_BOTH.has(this.view) ? this.middle : this.man.place;
  }

  /** How far up it goes with him. */
  private get height(): number {
    return Math.max(0, this.man.rise - HEADROOM);
  }
}
