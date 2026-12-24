import { ACESFilmicToneMapping, PCFShadowMap } from 'three';
import { WebGPURenderer } from 'three/webgpu';

/** Why there is no picture, in words for whoever is looking at the page. */
export class CannotDraw extends Error {}

/** Starts the graphics card, or says why it can't. */
export async function createRenderer(): Promise<WebGPURenderer> {
  if (!navigator.gpu) throw new CannotDraw('This browser has no WebGPU, which this page draws with. Open it in a current Chrome, Edge, Safari or Firefox.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new CannotDraw('This browser can’t reach a graphics card. Turn on hardware acceleration in its settings, then reload.');
  // Smooths edges over time instead of taking several samples a pixel, which the light between surfaces can't read.
  const renderer = new WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
  await renderer.init();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}
