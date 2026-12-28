import type { Corner } from '../fight/presence';
import type { Beat, ThrowCourse } from '../character/motion/throw';
import { BREAKS } from './rules';

/** One man has got hold of the other: from then on it goes one way, unless that one breaks it. */
export class Hold {
  private time = 0;

  constructor(readonly by: Corner, private readonly course: ThrowCourse) {}

  get canBeBroken(): boolean {
    return this.time < BREAKS.within;
  }

  /** Lets so many seconds go by. Returns what comes of the throw in them. */
  pass(seconds: number): { heaves: boolean; hitsTheFloor: boolean; beats: readonly Beat[] } {
    const before = this.time;
    this.time += seconds;
    const comes = (at: number) => before < at && this.time >= at;
    return { heaves: comes(this.course.heaves), hitsTheFloor: comes(this.course.floor), beats: this.course.beats.filter(({ at }) => comes(at)) };
  }
}
