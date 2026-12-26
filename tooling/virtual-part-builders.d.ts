/** The `parts.ts` of whichever fighter is being baked. See `part-builders.ts`. */
declare module 'virtual:part-builders' {
  export const PART_BUILDERS: Record<string, () => unknown>;
  export const PART_FINISHERS: Record<string, (made: Record<string, unknown>) => unknown>;
}
