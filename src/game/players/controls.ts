import type { Held, Orders, Press } from '../../match/contestant';
import type { Driver } from '../../match/driver';

/** Something a person plays with. */
export interface Controls {
  /** What is down now. */
  readonly held: Held;
  /** What went down since this was last asked. */
  takePresses: () => Press[];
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
