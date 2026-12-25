/** How long the page may be kept from drawing and hearing its keys, in milliseconds: less than a frame. */
const HELD_FOR = 8;

let letGoAt = 0;

/** Lets the page draw and hear its keys before the next piece of work, if it has been kept waiting for a while. */
export async function letPageDraw(): Promise<void> {
  if (performance.now() - letGoAt < HELD_FOR) return;
  await new Promise<void>((goOn) => setTimeout(goOn));
  letGoAt = performance.now();
}
