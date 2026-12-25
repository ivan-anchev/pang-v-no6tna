import { Vector2 } from 'three';
import type { WebGPURenderer } from 'three/webgpu';

/** Most pixels lit each frame. A sharper screen gets its extra ones from the frames before. */
const MOST_PIXELS = 1920 * 1200;

/** A way of taking pictures of the stage. */
export interface Picture {
  /**
   * Builds the shaders and takes a first picture, `distance` metres away. The shaders are built all at once, off the page's own
   * thread. Left to the first picture they are built one after another, and in a browser that hasn't kept them from before the
   * page stands still for eight seconds.
   */
  prepare: (distance: number) => Promise<void>;
  /** Call when the canvas has changed size. */
  resize: () => void;
  /** Takes a picture of something `distance` metres away. */
  take: (distance: number) => void;
  /** Whether surfaces light each other, where this way of taking pictures has that. */
  bounce: boolean;
}

/** How much smaller than the canvas a picture is lit. */
export function litScale(renderer: WebGPURenderer): number {
  const { width, height } = renderer.getDrawingBufferSize(new Vector2());
  return Math.min(1, Math.sqrt(MOST_PIXELS / (width * height)));
}

/** Waits until the graphics card has drawn everything asked of it. Three.js keeps the card, but leaves it out of its types. */
export async function drawn({ backend }: WebGPURenderer): Promise<void> {
  if ('device' in backend && backend.device instanceof GPUDevice) await backend.device.queue.onSubmittedWorkDone();
}
