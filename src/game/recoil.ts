import { Vector3, type PerspectiveCamera } from 'three';
import { smoothstep, type Vec3 } from '../geometry/sdf';
import { Listener, type Happening } from '../match/happenings';
import type { MatchView } from '../match/match';
import { impactOf, type Weight } from './impact';

/** How far a blow shoves the camera along, in metres, and how soon a third of that is left, in seconds: later than the blow lets go of the men, so that it is seen. */
interface Kick { metres: number; dies: number }
const KICKS: Record<Weight, Kick> = {
  light: { metres: 0.01, dies: 0.08 },
  medium: { metres: 0.03, dies: 0.1 },
  heavy: { metres: 0.05, dies: 0.12 },
  big: { metres: 0.08, dies: 0.15 },
  last: { metres: 0.1, dies: 0.2 },
};
const STILL: Kick = { metres: 0, dies: 1 };
/** What a man's back on the paving does to it, as a share of a heavy blow, for each metre a second he comes down with, and at most. */
const THUD = { perSpeed: 0.1, most: 0.4 };

/** How far it turns the way it is shoved, in radians for each metre. */
const TURNS = 0.1;
/** It is where the blow shoves it at once, and swings back and past that every so many seconds. Up and down it shakes by so much of that, at a pace of its own, or it would go to and fro like a pendulum. */
const SWINGS = { every: 0.16, shakes: { share: 0.35, every: 0.105 } };

/** How much nearer it goes for a big blow, as a share of how far off it is, in how many seconds, until when it stays there and how long it takes back. */
const LEANS_IN = { nearer: 0.06, takes: 0.07, until: 0.35, back: 0.3 };

/** What the blows of a match do to the camera: each shoves it the way it was going, in the very picture that shows it land, and it shakes until that has died away. For a big one it also leans in. */
export class Recoil {
  private readonly listener = new Listener();
  private kick = STILL;
  private readonly way = new Vector3();
  /** Seconds since it was last shoved, and since the last big blow. */
  private time = 0;
  private sinceBig = Infinity;

  stop(): void {
    [this.kick, this.sinceBig] = [STILL, Infinity];
  }

  /** Whatever has happened in the last `seconds` shoves it, unless something harder still does. */
  feel(match: MatchView, seconds: number): void {
    this.time += seconds;
    this.sinceBig += seconds;
    for (const news of this.listener.hear(match)) {
      if (impactOf(news)?.weight === 'big') this.sinceBig = 0;
      const shove = shoveOf(news);
      if (!shove || shove.kick.metres <= this.kick.metres * this.left) continue;
      this.kick = shove.kick;
      this.way.set(...shove.way);
      this.time = 0;
    }
  }

  /** How much nearer than usual it is to be now, as a share of how far off it is. */
  get nearer(): number {
    const { nearer, takes, until, back } = LEANS_IN;
    return nearer * smoothstep(0, takes, this.sinceBig) * (1 - smoothstep(until, until + back, this.sinceBig));
  }

  /** Moves a camera that has just been put in its place by as much as it is off now. */
  push(camera: PerspectiveCamera): void {
    const { every, shakes } = SWINGS;
    const off = this.kick.metres * this.left;
    const swung = this.way.clone().multiplyScalar(off * Math.cos((2 * Math.PI * this.time) / every));
    swung.y += off * shakes.share * Math.sin((2 * Math.PI * this.time) / shakes.every);
    camera.updateMatrixWorld();
    const [right, up] = [0, 1].map((axis) => new Vector3().setFromMatrixColumn(camera.matrixWorld, axis).dot(swung)) as [number, number];
    camera.position.add(swung);
    camera.rotateY(-right * TURNS);
    camera.rotateX(up * TURNS);
  }

  /** The share of the last shove that hasn't died away. */
  private get left(): number {
    return Math.exp(-this.time / this.kick.dies);
  }
}

const DOWN: Vec3 = [0, -1, 0];

function shoveOf(news: Happening): { kick: Kick; way: Vec3 } | null {
  const by = ({ metres, dies }: Kick, share: number): Kick => ({ metres: metres * share, dies });
  const impact = impactOf(news);
  if (impact) return { kick: by(KICKS[impact.weight], impact.share), way: impact.way };
  if (news.what !== 'hit-the-floor' || (news.zone !== 'chest' && news.zone !== 'belly')) return null;
  return { kick: by(KICKS.heavy, Math.min(THUD.most, THUD.perSpeed * news.speed)), way: DOWN };
}
