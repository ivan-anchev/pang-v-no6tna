import { Layers, type Camera, type Scene } from 'three';
import type { Node, NodeBuilder, TextureNode } from 'three/webgpu';
import { Fn, cameraFar, cameraNear, context, mix, pass, perspectiveDepthToViewZ, positionView, screenUV, smoothstep, step, textureSize, uv, vec2 } from 'three/tsl';

/** What floats in the air is on this layer, as are the lamps that light it. The passes for what is solid leave it out. */
export const AIR = 1;
/** What flies there and is finer than smoke, such as drops of water and fibres of cloth. It is filmed in full, and over a picture that has been smoothed too: it is so small and so fast that smoothing would wipe it out. */
export const FLYING = 2;

/** How near something solid the air thins out, in metres, so that nothing cuts a line through it. */
const MEETS = 0.05;

/** It is filmed this much smaller than the rest: nothing in it has an edge. */
export const AIR_SCALE = 0.5;
/** Smoke has no edges finer than its smallest eddies: how far they spread it, in metres, how much of it still has its own shape, and in how many points it is looked at. */
export const SPREADS = 0.022;
const KEEPS = 0.3;
const POINTS = 30;
/** The angle that keeps turning points apart, so that they fill a disc evenly. */
const GOLDEN = 2.39996;

/** Runs the thin sheets of it into each other, over `reach` of the picture's height. */
export function softened(air: TextureNode<'vec4'>, reach: Node<'float'>): Node<'vec4'> {
  const size = vec2(textureSize(air, 0));
  const around = (away: number, i: number): Node<'vec2'> => vec2(size.y.div(size.x).mul(Math.cos(i * GOLDEN) * away), Math.sin(i * GOLDEN) * away).mul(reach);
  const taps = Array.from({ length: POINTS }, (_, i) => {
    const away = Math.sqrt((i + 0.5) / POINTS);
    return { counts: Math.exp(-2.6 * away ** 2), light: air.sample(uv().add(around(away, i))) };
  });
  const all = taps.reduce((sum, { counts }) => sum + counts, 0);
  const spread = taps.map(({ counts, light }) => light.mul(counts / all)).reduce((sum, each) => sum.add(each));
  // Its own shape is taken a little wider than a pixel of it, or its thinnest folds would be lines.
  const own = [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]].map(([x, y]) => air.sample(uv().add(vec2(x!, y!).div(size))).mul(0.25)).reduce((sum, each) => sum.add(each));
  return mix(spread, own, KEEPS);
}

/**
 * What floats in the air, by itself: each colour already as strong as there is of it, and how much it hides.
 * It goes over a picture that has been smoothed. Smoothing takes whatever is as far off as before to be still, and see-through things don't change how far off anything is.
 */
export function filmAir(scene: Scene, camera: Camera, solid: TextureNode, layer: typeof AIR | typeof FLYING) {
  const layers = new Layers();
  layers.set(layer);
  const air = pass(scene, camera).setLayers(layers);
  air.contextNode = context({ solid });
  return air;
}

/** How far in front of what is solid there something in the air is, in metres. */
const aheadBy = Fn((builder: NodeBuilder) => {
  const { solid } = builder.context as { solid?: TextureNode };
  if (!solid) throw new Error('This can only be drawn as part of the air');
  return (positionView.z as Node<'float'>).sub(perspectiveDepthToViewZ(solid.sample(screenUV).r, cameraNear, cameraFar));
});

/** For what floats: how much of it is in front of what is solid there, from 0 to 1. */
export const inFront = (): Node<'float'> => smoothstep(0, MEETS, aheadBy());

/** For what flies: 1 in front of what is solid there, and 0 behind it. */
export const unhidden = (): Node<'float'> => step(0, aheadBy());
