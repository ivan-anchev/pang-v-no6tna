import { ROSTER } from '../fighters';

/** What has to be got ready, with what the screen says meanwhile, and how long it usually takes, in seconds. */
const STEPS = {
  stage: { says: 'Setting the stage', takes: 1.8 },
  light: { says: 'Waiting for the sun', takes: 1 },
  'first man': { says: `Dressing ${ROSTER[0].title}`, takes: 2 },
  'second man': { says: `Dressing ${ROSTER[1].title}`, takes: 1.6 },
  both: { says: 'Letting them out on the square', takes: 1.4 },
  sound: { says: 'Tuning up', takes: 0.8 },
} as const;
type Step = keyof typeof STEPS;
const NAMES = Object.keys(STEPS) as Step[];
const ALL = NAMES.reduce((sum, name) => sum + STEPS[name].takes, 0);

/** How often it says how far things have got, in seconds. */
const SAYS_EVERY = 0.1;
/** Nobody knows how far into a step it is, only how long it has been going on: by the time it usually takes, it is put at this much, and it never gets to all of it before it is over. */
const BY_THEN = 0.75;
const PACE = -Math.log(1 - BY_THEN);

/** Keeps count of what is ready. */
export class Readiness {
  /** When each step that isn't over was started, in milliseconds. */
  private readonly started = new Map<Step, number>();
  private readonly done = new Set<Step>();
  private readonly ticking: ReturnType<typeof setInterval>;

  /** `tell` hears how much is ready, from 0 to 1, and what it is waiting for, over and over until everything is. */
  constructor(private readonly tell: (share: number, waitsFor: string) => void) {
    this.ticking = setInterval(() => this.say(), SAYS_EVERY * 1000);
    this.say();
  }

  /** Counts a step as over once `work` is. */
  async once<Result>(step: Step, work: Promise<Result>): Promise<Result> {
    this.started.set(step, performance.now());
    const result = await work;
    this.done.add(step);
    this.say();
    if (this.done.size === NAMES.length) clearInterval(this.ticking);
    return result;
  }

  private say(): void {
    const share = NAMES.reduce((sum, name) => sum + this.shareOf(name) * STEPS[name].takes, 0) / ALL;
    const waitsFor = NAMES.find((name) => !this.done.has(name)) ?? NAMES.at(-1)!;
    this.tell(share, STEPS[waitsFor].says);
  }

  private shareOf(step: Step): number {
    if (this.done.has(step)) return 1;
    const since = this.started.get(step);
    return since === undefined ? 0 : 1 - Math.exp((-PACE * (performance.now() - since)) / 1000 / STEPS[step].takes);
  }
}
