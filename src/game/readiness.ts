import { downloads } from '../download';
import { ROSTER } from '../fighters';

/** What has to be got ready, with what the screen says meanwhile, and how long it usually takes, in seconds. */
const STEPS = {
  stage: { says: 'Setting the stage', takes: 1.8 },
  light: { says: 'Waiting for the sun', takes: 1 },
  'first man': { says: `Dressing ${ROSTER[0].title}`, takes: 2 },
  'second man': { says: `Dressing ${ROSTER[1].title}`, takes: 1.6 },
  both: { says: 'Letting them out', takes: 1.4 },
  sound: { says: 'Tuning up', takes: 0.8 },
} as const;
type Step = keyof typeof STEPS;
const NAMES = Object.keys(STEPS) as Step[];
const ALL = NAMES.reduce((sum, name) => sum + STEPS[name].takes, 0);

/** How often it says how far things have got, in seconds. */
const SAYS_EVERY = 0.1;
/** Nobody knows how far into a step it is, only how long it has been going on, and how much of what it has asked for is here. By the time it usually takes, it is put at this much, and it never gets to all of it before it is over. */
const BY_THEN = 0.75;
const PACE = -Math.log(1 - BY_THEN);

/** A step that isn't over. */
interface Started {
  /** When it was started, in milliseconds. */
  at: number;
  /** How much had been asked for by then, in bytes. */
  wantedBefore: number;
  /** How much was here when this was last looked at, in bytes, and what share of the way that had brought it. */
  here: number;
  download: number;
}

/** Whatever has come in since brings it as much nearer to the end as that is of what was still missing. So it never stands still or goes back when more is asked for. */
function followDownload(step: Started): void {
  const [came, missing] = [downloads.here - step.here, downloads.wanted - downloads.here];
  if (came > 0) step.download += ((1 - step.download) * came) / (came + missing);
  step.here = downloads.here;
}

/** Keeps count of what is ready. */
export class Readiness {
  private readonly started = new Map<Step, Started>();
  /** The most it has ever said. */
  private said = 0;
  private readonly done = new Set<Step>();
  private readonly ticking: ReturnType<typeof setInterval>;

  /** `tell` hears how much is ready, from 0 to 1, and what it is waiting for, over and over until everything is. */
  constructor(private readonly tell: (share: number, waitsFor: string) => void) {
    this.ticking = setInterval(() => this.say(), SAYS_EVERY * 1000);
    this.say();
  }

  /** Counts a step as over once `work` is. */
  async once<Result>(step: Step, work: Promise<Result>): Promise<Result> {
    this.started.set(step, { at: performance.now(), wantedBefore: downloads.wanted, here: downloads.here, download: 0 });
    const result = await work;
    this.done.add(step);
    this.say();
    if (this.done.size === NAMES.length) clearInterval(this.ticking);
    return result;
  }

  private say(): void {
    this.said = Math.max(this.said, NAMES.reduce((sum, name) => sum + this.shareOf(name) * STEPS[name].takes, 0) / ALL);
    const waitsFor = NAMES.find((name) => !this.done.has(name)) ?? NAMES.at(-1)!;
    this.tell(this.said, STEPS[waitsFor].says);
  }

  private shareOf(step: Step): number {
    if (this.done.has(step)) return 1;
    const since = this.started.get(step);
    if (!since) return 0;
    const byTheClock = 1 - Math.exp((-PACE * (performance.now() - since.at)) / 1000 / STEPS[step].takes);
    if (downloads.wanted === since.wantedBefore) return byTheClock;
    followDownload(since);
    return Math.min(byTheClock, since.download);
  }
}
