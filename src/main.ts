import { noteCast, noteLook, readAddress } from './address';
import { ROSTER } from './fighters';
import { lookAfter } from './looks';
import { Ring } from './ring';
import { createHud, explainNoPicture } from './stage/hud';
import { CannotDraw, createRenderer } from './stage/renderer';

async function start(): Promise<void> {
  const renderer = await createRenderer();
  document.body.prepend(renderer.domElement);
  const hud = createHud(ROSTER);
  const ring = new Ring(renderer, hud);
  hud.onView((view) => ring.lookFrom(view));
  hud.onPress((press) => ring.press(press));
  hud.onHold((held) => ring.steer(held));
  hud.onSwitchPlayer(() => ring.switchPlayer());
  hud.onSunglasses(() => ring.toggleSunglasses());
  hud.onHitboxes(() => ring.toggleZones());

  // Whoever is asked for comes on one after another, in the order they were asked for.
  let coming = ring.show(readAddress());
  const next = (change: () => Promise<void>) => {
    coming = coming.then(change);
    coming.catch(explainFailure);
  };
  addEventListener('hashchange', () => next(() => ring.show(readAddress())));
  hud.onCast((cast) => {
    noteCast(cast);
    next(() => ring.bringOn(cast));
  });
  hud.onNextLook(() => {
    const look = lookAfter(readAddress().look);
    noteLook(look);
    next(() => ring.wear(look));
  });
  await coming;
}

function explainFailure(error: unknown): never {
  explainNoPicture(error instanceof CannotDraw ? error.message : 'Something went wrong while he was getting ready. The browser console says what.');
  throw error;
}

start().catch(explainFailure);
