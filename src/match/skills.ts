export const STRENGTHS = ['easy', 'medium', 'hard'] as const;
export type Strength = (typeof STRENGTHS)[number];

/** How well the computer plays. Chances are from 0 to 1. */
export interface Skill {
  /** How old what it sees of the other man is, in seconds: nobody reacts faster. */
  sees: number;
  /** How likely it is to guard against a blow it sees coming, and to pick the right guard for it, or what reaches a man in a crouch. */
  guards: number;
  readsHeight: number;
  /** How likely it is to wait behind its guard, down in a crouch, instead of just standing there. */
  covers: number;
  /** How likely it is to go for a man who has left himself open, or whose heavy blow it has just stopped: it is free before him. */
  punishes: number;
  /** How much likelier each blow of his makes it to be ready for the next of the same sort, if he throws little else: nobody gets far with only one idea. */
  learns: number;
  /** How much it likes to throw a man it has near, and the more so the more he hides behind his guard. How likely it is to have been on the lookout for a throw itself, in time to break it. */
  throws: number;
  breaks: number;
  /** How much it uses its dashes, and how likely it is to smoke when it can do so in peace. */
  dashes: number;
  smokes: number;
  /** How likely it is to let the other man have his turn once he has stopped a blow of its own, and how much it minds that he has smoked. */
  gives: number;
  minds: number;
  /** How likely it is to hurry up off the floor. */
  hurries: number;
  /** How likely each further blow of a string is. */
  strings: number;
  /** How long it stands about between two ideas, in seconds, at most. */
  hesitates: number;
}

export const SKILLS: Record<Strength, Skill> = {
  easy: { sees: 0.42, guards: 0.3, readsHeight: 0.55, covers: 0.1, punishes: 0.15, learns: 0, throws: 0.15, breaks: 0.05, dashes: 0.15, smokes: 0.4, gives: 0.1, minds: 0, hurries: 0.2, strings: 0.3, hesitates: 0.85 },
  medium: { sees: 0.28, guards: 0.55, readsHeight: 0.75, covers: 0.3, punishes: 0.4, learns: 0.2, throws: 0.5, breaks: 0.25, dashes: 0.4, smokes: 0.7, gives: 0.4, minds: 0.5, hurries: 0.5, strings: 0.5, hesitates: 0.42 },
  hard: { sees: 0.22, guards: 0.9, readsHeight: 0.9, covers: 0.9, punishes: 0.9, learns: 0.28, throws: 1, breaks: 0.5, dashes: 1, smokes: 1, gives: 0.85, minds: 1, hurries: 0.8, strings: 0.8, hesitates: 0.14 },
};

/** What sort of a fighter he is: how much he likes each idea next to the others. */
export interface Temper {
  heavy: number;
  quick: number;
  sweep: number;
  jumpIn: number;
  jumpOver: number;
  /** What only he has: the leap in, the blow that goes straight in at the other man, and the knee that meets a man who comes out of the air. */
  leap: number;
  goesIn: number;
  knee: number;
  backOff: number;
  wait: number;
  smoke: number;
}

/** Waits for his moment and puts all his weight into it. */
export const PATIENT: Temper = { heavy: 1.5, quick: 0.9, sweep: 0.9, jumpIn: 0.4, jumpOver: 0.15, leap: 0.7, goesIn: 0.9, knee: 0, backOff: 0.7, wait: 1.05, smoke: 0.85 };
/** In and out, over and under, and a smoke in the other's face. */
export const CHEEKY: Temper = { heavy: 1.15, quick: 1.2, sweep: 1, jumpIn: 0.8, jumpOver: 0.6, leap: 0, goesIn: 0.8, knee: 0.9, backOff: 1.1, wait: 0.5, smoke: 0.9 };
