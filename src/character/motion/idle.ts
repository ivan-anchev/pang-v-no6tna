import { clamp, smoothstep } from '../../geometry/sdf';
import { addPose, mixed, type PartialPose, type Pose } from '../rig/pose';

/** Seconds until an idle repeats exactly. */
export const IDLE_LOOP = 4.8;

/** Small movements to add on top of any pose, for a time in seconds. They repeat every `IDLE_LOOP`. */
export type Sway = (time: number) => PartialPose;

/** How a man stands ready: with all his strength, and with none left. */
export interface Idle {
  /** How he holds himself while he keeps still. His blows and his falls are fitted to it. */
  still: PartialPose;
  fresh: Sway;
  weary: Sway;
}

/** Goes from -1 to 1 and back a whole number of times in every loop. */
export function wave(time: number, cyclesPerLoop: number, phase = 0): number {
  return Math.sin((time / IDLE_LOOP) * cyclesPerLoop * 2 * Math.PI + phase);
}

/** How long he takes to hold still for a strike, and to sway again after it, in seconds. */
const SETTLES = 0.08;
const STIRS = 0.4;
/** How long it takes to show how weary he has become, in seconds. */
const TIRES_OVER = 0.8;

/** The sway of a man who is never quite still, except as he strikes: otherwise a blow would reach further or less far with every breath. */
export class Idling {
  private time = 0;
  /** From 0, holding still, to 1. */
  private stirring = 1;
  /** How weary he is, from 0 to 1, and how much of that shows. */
  private weariness = 0;
  private shows = 0;

  constructor(private readonly idle: Idle) {}

  /** How freely he moves of his own accord, from 0 as he holds still for a strike to 1. */
  get freely(): number {
    return smoothstep(0, 1, this.stirring);
  }

  /** `pose` with the sway on top. A man who has been knocked off his feet lies still. */
  apply(pose: Pose): Pose {
    const share = this.freely * (1 - pose.kick[2]);
    const { still, fresh, weary } = this.idle;
    return addPose(pose, mixed([[still, 1 - share], [fresh(this.time), share * (1 - this.shows)], [weary(this.time), share * this.shows]]));
  }

  tire(weariness: number): void {
    this.weariness = weariness;
  }

  seek(time: number, striking: boolean): void {
    this.shows = this.weariness;
    this.time = time;
    this.stirring = striking ? 0 : 1;
  }

  advance(deltaSeconds: number, striking: boolean): void {
    this.time += deltaSeconds;
    this.stirring = clamp(this.stirring + (striking ? -deltaSeconds / SETTLES : deltaSeconds / STIRS), 0, 1);
    this.shows += clamp(this.weariness - this.shows, -deltaSeconds / TIRES_OVER, deltaSeconds / TIRES_OVER);
  }

  /** Undoes the end of the last `advance`. How still he holds is left as it is, as that hardly shows. */
  takeBack(seconds: number): void {
    this.time -= seconds;
  }
}
