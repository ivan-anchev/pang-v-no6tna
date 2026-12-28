import { Layers, type Camera, type Scene } from 'three';
import type { Node, NodeBuilder, TextureNode } from 'three/webgpu';
import { Fn, cameraFar, cameraNear, cameraProjectionMatrix, cameraWorldMatrix, context, mix, pass, perspectiveDepthToViewZ, positionView, screenUV, smoothstep, step, textureSize, uv, vec2, vec4 } from 'three/tsl';
import { GOLDEN } from './disc';

/** What floats in the air is on this layer, as are the lamps that light it. The passes for what is solid leave it out. */
export const AIR = 1;
/** What flies there and is finer than smoke, such as drops of water and fibres of cloth. It is filmed in full, and over a picture that has been smoothed too: it is so small and so fast that smoothing would wipe it out. */
export const FLYING = 2;

/** How near the floor the air thins out, in metres, so that it cuts no line through it. */
const MEETS = 0.05;
/** The same for whoever stands on it. Smoke this near to him would lie on his skin and his clothes like paint, so it is only seen beside him, behind him, or well in front of him: from how far on some of it, and from how far on all, in metres. */
export interface Paints {
  from: number;
  all: number;
  /** From how high over the floor on something counts as part of whoever is there, and surely does, in metres. */
  stands?: readonly [number, number];
}
const PAINTS: Paints = { from: 0, all: 0.9 };
/** How far round whoever stands there it thins out as well if it flows round him, in metres, or he would cut it off along his outline. In how many points round it that is looked for, and how much of them has to be clear for any of it to show. */
const PARTS = { reach: 0.05, points: 6, from: 0.3 };
/** From how high over the floor on something is no longer the floor, in metres. */
const STANDS = [0.015, 0.06] as const;

/** It is filmed this much smaller than the rest: nothing in it has an edge. */
export const AIR_SCALE = 1 / 3;
/** Smoke has no edges finer than its smallest eddies: how far they spread it, in metres, how much of it still has its own shape, and in how many points it is looked at. */
export const SPREADS = 0.022;
const KEEPS = 0.3;
const POINTS = 30;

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

/** What is solid behind something in the air, `aside` from it by so much of the picture: how far behind it that is, and how high over the floor, in metres. */
const behind = Fn(([aside]: [Node<'vec2'>], builder: NodeBuilder) => {
  const { solid } = builder.context as { solid?: TextureNode };
  if (!solid) throw new Error('This can only be drawn as part of the air');
  const away = perspectiveDepthToViewZ(solid.sample(screenUV.add(aside)).r, cameraNear, cameraFar) as Node<'float'>;
  const at = positionView.mul(away.div(positionView.z));
  return vec2(positionView.z.sub(away), cameraWorldMatrix.mul(vec4(at, 1)).y);
});

/** How much of something that floats is to be seen in front of what is solid `aside` from it, from 0 to 1. */
function clearOf(aside: Node<'vec2'>, { from, all, stands: over = STANDS }: Paints): Node<'float'> {
  const { x: ahead, y: height } = behind(aside).toVar();
  const stands = smoothstep(...over, height);
  return smoothstep(stands.mul(from), mix(MEETS, all, stands), ahead);
}

/** For what floats: how much of it is to be seen in front of what is solid there, from 0 to 1. */
export const inFront = (paints: Paints = PAINTS): Node<'float'> => clearOf(vec2(0, 0), paints);

/** The same for what flows round whoever stands there, instead of being cut off along his outline. */
export function flowingRound(paints: Paints = PAINTS): Node<'float'> {
  const reach = vec2(cameraProjectionMatrix.mul(vec4(1, 0, 0, 0)).x, cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y).mul(PARTS.reach / 2).div(positionView.z.negate());
  const round = Array.from({ length: PARTS.points }, (_, i) => clearOf(reach.mul(vec2(Math.cos(i * GOLDEN), Math.sin(i * GOLDEN)).mul(Math.sqrt((i + 0.5) / PARTS.points))), paints));
  const clear = round.reduce((sum, each) => sum.add(each)).div(PARTS.points);
  return inFront(paints).mul(smoothstep(PARTS.from, 1, clear));
}

/** For what flies: 1 in front of what is solid there, and 0 behind it. */
export const unhidden = (): Node<'float'> => step(0, behind(vec2(0, 0)).x);
