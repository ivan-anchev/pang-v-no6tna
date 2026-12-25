import { ROSTER } from '../fighters';

/** What has to be got ready, with what the screen says meanwhile, and how long it takes against the rest: seconds, as measured in a browser that had none of it. */
const STEPS = {
  'first man': { says: `Dressing ${ROSTER[0].title}`, takes: 0.6 },
  'second man': { says: `Dressing ${ROSTER[1].title}`, takes: 0.9 },
  sound: { says: 'Tuning up', takes: 0.5 },
  stage: { says: 'Setting the stage', takes: 1.4 },
  light: { says: 'Waiting for the sun', takes: 2 },
} as const;
type Step = keyof typeof STEPS;
const NAMES = Object.keys(STEPS) as Step[];
const ALL = NAMES.reduce((sum, name) => sum + STEPS[name].takes, 0);

/** Keeps count of what is ready. It never says more than is true: a step counts once it is over. */
export class Readiness {
  private readonly done = new Set<Step>();
  private waitsFor: Step = NAMES[0]!;

  /** `tell` hears how much is ready, from 0 to 1, and what it is waiting for. */
  constructor(private readonly tell: (share: number, waitsFor: string) => void) {
    this.say();
  }

  /** Counts a step once `work` is over. */
  async once<Result>(step: Step, work: Promise<Result>): Promise<Result> {
    const result = await work;
    this.done.add(step);
    this.say();
    return result;
  }

  private say(): void {
    const share = NAMES.filter((name) => this.done.has(name)).reduce((sum, name) => sum + STEPS[name].takes, 0) / ALL;
    this.waitsFor = NAMES.find((name) => !this.done.has(name)) ?? this.waitsFor;
    this.tell(share, STEPS[this.waitsFor].says);
  }
}
