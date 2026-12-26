import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../geometry/sdf';
import { Listener, type Happening } from '../match/happenings';
import type { MatchView } from '../match/match';

/** How far a blow pushes the camera along, in metres, and how far it turns it the same way, in radians, at most. */
interface Kick { metres: number; radians: number }
const KICKS = {
  light: { metres: 0.003, radians: 0.0005 },
  medium: { metres: 0.014, radians: 0.0024 },
  heavy: { metres: 0.028, radians: 0.0046 },
  last: { metres: 0.04, radians: 0.007 },
  none: { metres: 0, radians: 0 },
} as const satisfies Record<string, Kick>;
/** How much of it is left when the blow is guarded. */
const GUARDED = 0.3;
/** What a man's back on the paving does to it, as a share of a heavy blow, for each metre a second he comes down with, and at most. */
const THUD = { perSpeed: 0.16, most: 0.6 };

/** It goes out and once back past where it was: how long both take, and how quickly it is over, in seconds. */
const SWINGS = { takes: 0.16, dies: 0.045 };
const TURNS = (2 * Math.PI) / SWINGS.takes;
/** How far it would get at most if nothing were made of that. */
const FURTHEST = swingAt(Math.atan(TURNS * SWINGS.dies) / TURNS);

function swingAt(time: number): number {
  return Math.sin(time * TURNS) * Math.exp(-time / SWINGS.dies);
}

/** What the blows of a match do to the camera: each one hard enough shoves it the way it was going, and it is back within a fifth of a second. */
export class Recoil {
  private readonly listener = new Listener();
  private kick: Kick = KICKS.none;
  private readonly way = new Vector3();
  private time = 0;

  stop(): void {
    this.kick = KICKS.none;
  }

  /** Whatever has hit somebody in the last `seconds` kicks it, unless something harder still does. */
  feel(match: MatchView, seconds: number): void {
    this.time += seconds;
    for (const news of this.listener.hear(match)) {
      const { share, of, way } = kickOf(news);
      if (share * of.metres <= this.kick.metres * Math.exp(-this.time / SWINGS.dies)) continue;
      this.kick = { metres: of.metres * share, radians: of.radians * share };
      this.way.set(...way);
      this.time = 0;
    }
  }

  /** Moves a camera that has just been put in its place by as much as it is off now. */
  push(camera: PerspectiveCamera): void {
    const swing = swingAt(this.time) / FURTHEST;
    camera.updateMatrixWorld();
    const [right, up] = [0, 1].map((axis) => new Vector3().setFromMatrixColumn(camera.matrixWorld, axis).dot(this.way)) as [number, number];
    camera.position.addScaledVector(this.way, this.kick.metres * swing);
    camera.rotateY(-right * this.kick.radians * swing);
    camera.rotateX(up * this.kick.radians * swing);
  }
}

const DOWN: Vec3 = [0, -1, 0];

function kickOf(news: Happening): { share: number; of: Kick; way: Vec3 } {
  switch (news.what) {
    case 'landed': return { share: 1, of: KICKS[news.force], way: news.way };
    case 'guarded': return { share: GUARDED, of: KICKS[news.force], way: news.way };
    case 'knocked-out': return { share: 1, of: KICKS.last, way: news.way };
    case 'hit-the-floor': return { share: news.zone === 'chest' || news.zone === 'belly' ? Math.min(THUD.most, THUD.perSpeed * news.speed) : 0, of: KICKS.heavy, way: DOWN };
    default: return { share: 0, of: KICKS.none, way: DOWN };
  }
}
