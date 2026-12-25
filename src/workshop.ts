import type { WebGPURenderer } from 'three/webgpu';
import { noteCast, readAddress } from './address';
import { ROSTER } from './fighters';
import { Ring } from './ring';
import { createHud } from './stage/hud';

/** Opens the page on exactly what its address asks for: one man or both to look at and try out, with the cameras and all the controls on the screen. `failed` hears of what goes wrong later on. */
export async function openWorkshop(renderer: WebGPURenderer, failed: (error: unknown) => void): Promise<void> {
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
    coming.catch(failed);
  };
  addEventListener('hashchange', () => next(() => ring.show(readAddress())));
  hud.onCast((cast) => {
    noteCast(cast);
    next(() => ring.bringOn(cast));
  });
  await coming;
}
