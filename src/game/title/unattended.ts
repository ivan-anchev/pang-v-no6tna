/** How long nobody has to touch anything for the film to start again, in seconds. */
const PLAYS_AGAIN_AFTER = 50;
/** Every sign of somebody there. A gamepad gives the page none. */
const SIGNS = ['pointermove', 'pointerdown', 'wheel', 'keydown'];

/** Notices when nobody has been at the page for a while. */
export class Unattended {
  private time = 0;

  constructor(page: EventTarget) {
    for (const sign of SIGNS) page.addEventListener(sign, () => this.isSeenTo());
  }

  /** Somebody is there. */
  isSeenTo(): void {
    this.time = 0;
  }

  /** So many seconds go by. Returns whether nobody has been there for so long that the film may start. */
  pass(seconds: number): boolean {
    this.time += seconds;
    return this.time > PLAYS_AGAIN_AFTER;
  }
}
