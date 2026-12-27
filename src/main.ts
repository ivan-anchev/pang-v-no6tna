import './exact';
import { asksForSomething } from './address';
import { explainNoPicture } from './stage/hud';
import { CannotDraw, createRenderer } from './stage/renderer';
import { askForKeys } from './touch-only';

/** The page is the game, unless its address asks to look at something. */
async function start(): Promise<void> {
  await askForKeys();
  const renderer = await createRenderer();
  document.body.prepend(renderer.domElement);
  const isWorkshop = asksForSomething();
  addEventListener('hashchange', () => {
    if (asksForSomething() !== isWorkshop) location.reload();
  });
  if (isWorkshop) {
    document.querySelector('#first-paint')?.remove();
    await (await import('./workshop')).openWorkshop(renderer, explainFailure);
  }
  else await (await import('./game')).openGame(renderer);
}

function explainFailure(error: unknown): never {
  explainNoPicture(error instanceof CannotDraw ? error.message : 'Something went wrong while this was getting ready. The browser console says what.');
  throw error;
}

start().catch(explainFailure);
