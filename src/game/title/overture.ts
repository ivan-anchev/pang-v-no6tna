import { Timer } from 'three';
import { LONGEST_FRAME } from '../../frame';
import type { MatchCamera } from '../match-camera';
import { menuMoveOf } from '../menu-keys';
import type { Venue } from '../venue';
import { towerAt } from './cuts';

/** What is on until both men are there: the first shot of the film, which has nobody in it and goes on for as long as it has to. */
export class Overture {
  /** How far into the shot it is, in seconds. */
  time = 0;
  /** Whether somebody has already asked to go on. */
  isWaitedFor = false;
  private readonly timer = new Timer();
  private readonly listening = new AbortController();

  /** With `standsStill` the camera stays where the shot starts. */
  constructor(private readonly venue: Venue, private readonly camera: MatchCamera, private readonly standsStill: boolean) {
    this.timer.connect(document);
    const goOn = () => (this.isWaitedFor = true);
    const { signal } = this.listening;
    addEventListener('keydown', ({ code }) => menuMoveOf(code) && goOn(), { signal });
    addEventListener('pointerdown', goOn, { signal });
  }

  show(now: number): void {
    this.timer.update(now);
    if (!this.standsStill) this.time += Math.min(this.timer.getDelta(), LONGEST_FRAME);
    this.camera.film(towerAt(this.time));
    this.venue.take({ along: 0 });
  }

  end(): void {
    this.listening.abort();
    this.timer.dispose();
  }
}
