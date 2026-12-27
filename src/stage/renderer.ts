import { ACESFilmicToneMapping, PCFShadowMap } from 'three';
import { WebGPURenderer } from 'three/webgpu';

/** Why there is no picture, in words for whoever is looking at the page. */
export class CannotDraw extends Error {}

/** Starts the graphics card, or says why it can't. `lost` hears of it if the card goes away later on, which it can at any moment: nothing is drawn from then on. */
export async function createRenderer(lost: (why: CannotDraw) => void): Promise<WebGPURenderer> {
  if (!navigator.gpu) throw new CannotDraw('This browser has no WebGPU, which this page draws with. Open it in a current Chrome, Edge, Safari or Firefox.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new CannotDraw('This browser can’t reach a graphics card. Turn on hardware acceleration in its settings, then reload.');
  // Smooths edges over time instead of taking several samples a pixel, which the light between surfaces can't read.
  const renderer = new WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
  await renderer.init();
  const stopDrawing = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = (info) => {
    stopDrawing(info);
    renderer.setAnimationLoop(null);
    lost(new CannotDraw('The graphics card stopped answering, so the picture is gone. Reload the page to start again.'));
  };
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}
