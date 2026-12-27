import type { Held, Orders } from '../../match/contestant';
import type { Driver } from '../../match/driver';

/** Something a person plays with. */
export interface Controls {
  /** What is down now. */
  readonly held: Held;
  /** What went down since this was last asked. Ask what is `held` first: a tap that is over by now counts as held until this is asked. */
  takePresses: () => Orders['presses'];
  /** What went down before then, in milliseconds, counts as asked about: it is held if it still is, and that's all. */
  forget: (before: number) => void;
}

/** A person at some controls. With more than one in front of them, each works. */
export class Person implements Driver {
  constructor(private readonly controls: readonly Controls[]) {}

  next(): Orders {
    const held = this.controls.map((each) => each.held);
    return {
      held: { walk: held.find(({ walk }) => walk)?.walk ?? null, crouch: held.some(({ crouch }) => crouch) },
      presses: this.controls.flatMap((each) => each.takePresses()),
    };
  }
}
