import type { Jobs } from './jobs';

export interface Task<Name extends keyof Jobs = keyof Jobs> {
  id: number;
  name: Name;
  given: Parameters<Jobs[Name]>;
}

/** What came of a task. */
export type Outcome = { id: number; made: unknown } | { id: number; failure: string };
