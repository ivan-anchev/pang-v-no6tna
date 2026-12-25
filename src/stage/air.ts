import { Layers, type Camera, type Scene } from 'three';
import type { Node, NodeBuilder, TextureNode } from 'three/webgpu';
import { Fn, cameraFar, cameraNear, context, pass, perspectiveDepthToViewZ, positionView, screenUV, smoothstep, textureSize, uv, vec2 } from 'three/tsl';

/** What floats in the air is on this layer, as are the lamps that light it. The passes for what is solid leave it out. */
export const AIR = 1;

/** How near something solid the air thins out, in metres, so that nothing cuts a line through it. */
const MEETS = 0.05;

/** It is filmed this much smaller than the rest: nothing in it has an edge. */
export const AIR_SCALE = 0.5;
/** What is mixed with each point of it, in its own pixels away and how much each of those counts. */
const SOFTENED = [[0, 1], [1.1, 0.6], [2.2, 0.22]] as const;
const ROUND = 6;

/** Runs the thin sheets of it into each other. */
export function softened(air: TextureNode<'vec4'>): Node<'vec4'> {
  const pixel = vec2(1).div(vec2(textureSize(air, 0)));
  const taps = SOFTENED.flatMap(([away, counts], ring) => Array.from({ length: away === 0 ? 1 : ROUND }, (_, i) => {
    const turn = ((i + ring / 2) / ROUND) * Math.PI * 2;
    return { counts, light: air.sample(uv().add(pixel.mul(vec2(Math.cos(turn) * away, Math.sin(turn) * away)))) };
  }));
  const all = taps.reduce((sum, { counts }) => sum + counts, 0);
  return taps.map(({ counts, light }) => light.mul(counts / all)).reduce((sum, each) => sum.add(each));
}

/**
 * What floats in the air, by itself: each colour already as strong as there is of it, and how much it hides.
 * It goes over a picture that has been smoothed. Smoothing takes whatever is as far off as before to be still, and see-through things don't change how far off anything is.
 */
export function filmAir(scene: Scene, camera: Camera, solid: TextureNode) {
  const layers = new Layers();
  layers.set(AIR);
  const air = pass(scene, camera).setLayers(layers);
  air.contextNode = context({ solid });
  return air;
}

/** For what floats: how much of it is in front of what is solid there, from 0 to 1. */
export const inFront = Fn((builder: NodeBuilder) => {
  const { solid } = builder.context as { solid?: TextureNode };
  if (!solid) throw new Error('This can only be drawn as part of the air');
  const behind = perspectiveDepthToViewZ(solid.sample(screenUV).r, cameraNear, cameraFar);
  return smoothstep(0, MEETS, (positionView.z as Node<'float'>).sub(behind));
});
