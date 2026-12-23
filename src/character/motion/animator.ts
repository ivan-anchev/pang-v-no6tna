import type { Pose } from '../rig/pose';
import { MOVES, type Attack } from './attacks';
import { GUARD } from './guard';
import { withIdle } from './idle';

export type Action = 'idle' | Attack;

/**
 * Plays attacks over the idle. The idle never stops: every move starts and ends in the guard and the
 * idle's sway is added on top of it, so there is no seam to blend across.
 */
export class Animator {
  private current: Action = 'idle';
  private actionTime = 0;
  private idleTime = 0;

  get action(): Action {
    return this.current;
  }

  attack(attack: Attack): boolean {
    if (this.current !== 'idle') return false;
    this.current = attack;
    this.actionTime = 0;
    return true;
  }

  advance(deltaSeconds: number): void {
    this.idleTime += deltaSeconds;
    if (this.current === 'idle') return;
    this.actionTime += deltaSeconds;
    if (this.actionTime >= MOVES[this.current].duration) this.current = 'idle';
  }

  seek(action: Action, time: number): void {
    this.current = action;
    this.actionTime = time;
    this.idleTime = action === 'idle' ? time : 0;
  }

  pose(): Pose {
    const base = this.current === 'idle' ? GUARD : MOVES[this.current].sample(this.actionTime);
    return withIdle(base, this.idleTime);
  }
}
