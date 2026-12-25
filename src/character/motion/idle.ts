import { clamp, lerp, smoothstep } from '../../geometry/sdf';
import { addPose, combinePoses, type PartialPose, type Pose } from '../rig/pose';

/** Seconds until an idle repeats exactly. */
export const IDLE_LOOP = 4.8;

/** Small movements to add on top of any pose, for a time in seconds. They repeat every `IDLE_LOOP`. */
export type Sway = (time: number) => PartialPose;

/** Goes from -1 to 1 and back a whole number of times in every loop. */
export function wave(time: number, cyclesPerLoop: number, phase = 0): number {
  return Math.sin((time / IDLE_LOOP) * cyclesPerLoop * 2 * Math.PI + phase);
}

/** How long he takes to hold still for a strike, and to sway again after it, in seconds. */
const SETTLES = 0.08;
const STIRS = 0.4;

/** The sway of a man who is never quite still, except as he strikes: otherwise a blow would reach further or less far with every breath. */
export class Idling {
  private time = 0;
  /** From 0, holding still as when he starts to sway, to 1. */
  private stirring = 1;

  constructor(private readonly sway: Sway) {}

  /** `pose` with the sway on top. A man who has been knocked off his feet lies still. */
  apply(pose: Pose): Pose {
    const share = smoothstep(0, 1, this.stirring) * (1 - pose.kick[2]);
    return combinePoses([addPose(pose, this.sway(0)), addPose(pose, this.sway(this.time))], (still, swaying) => lerp(still, swaying, share));
  }

  seek(time: number, striking: boolean): void {
    this.time = time;
    this.stirring = striking ? 0 : 1;
  }

  advance(deltaSeconds: number, striking: boolean): void {
    this.time += deltaSeconds;
    this.stirring = clamp(this.stirring + (striking ? -deltaSeconds / SETTLES : deltaSeconds / STIRS), 0, 1);
  }

  /** Undoes the end of the last `advance`. How still he holds is left as it is, as that hardly shows. */
  takeBack(seconds: number): void {
    this.time -= seconds;
  }
}
