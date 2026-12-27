import './exact';
import { asksForSomething } from './address';
import { explainNoPicture } from './stage/hud';
import { CannotDraw, createRenderer } from './stage/renderer';
import { askForKeys } from './touch-only';

/** Says when there is no picture any more, so that nothing goes on behind the words that say why. */
const picture = new AbortController();

/** The page is the game, unless its address asks to look at something. */
async function start(): Promise<void> {
  await askForKeys();
  const renderer = await createRenderer(explainFailure);
  document.body.prepend(renderer.domElement);
  const isWorkshop = asksForSomething();
  addEventListener('hashchange', () => {
    if (asksForSomething() !== isWorkshop) location.reload();
  });
  if (isWorkshop) {
    document.querySelector('#first-paint')?.remove();
    await (await import('./workshop')).openWorkshop(renderer, explainFailure);
  }
  else await (await import('./game')).openGame(renderer, picture.signal);
}

function explainFailure(error: unknown): never {
  picture.abort();
  explainNoPicture(error instanceof CannotDraw ? error.message : 'Something went wrong while this was getting ready. The browser console says what.');
  throw error;
}

start().catch(explainFailure);
