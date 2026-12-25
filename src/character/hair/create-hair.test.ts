import { InstancedBufferGeometry, PerspectiveCamera, Scene, type Mesh, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { createHair } from './create-hair';
import { packStrands } from './packed';
import { HairOnFace } from '../materials/hair';

const POINTS = 6;
const STRANDS = 40;

/** Straight hairs 10 cm long, side by side, hanging down from the middle of the world. */
function hanging(): Mesh {
  const each = Array.from({ length: STRANDS * POINTS }, (_, i) => ({ strand: Math.floor(i / POINTS), step: i % POINTS }));
  const packed = packStrands({
    pointsPerStrand: POINTS,
    positions: Float32Array.from(each.flatMap(({ strand, step }) => [strand * 0.1, -step * 2, 0])),
    normals: Float32Array.from(each.flatMap(() => [0, 0, 1])),
    colours: Float32Array.from(each.flatMap(() => [0.2, 0.1, 0.05])),
    looks: Float32Array.from(each.flatMap(() => [0.008, 0.5, 1])),
    moves: {},
  }, () => 0.5);
  const hair = createHair(packed, undefined, { shine: 1, cover: 1, body: 'mass' }, new HairOnFace());
  hair.scale.setScalar(0.01);
  hair.updateMatrixWorld();
  return hair;
}

/** How many hairs are drawn for somebody who stands `z` metres in front of them, `x` to the side, and looks straight ahead. */
function drawnFrom(hair: Mesh, x: number, z: number): number {
  const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 100);
  camera.position.set(x, 0, z);
  camera.updateMatrixWorld();
  const screen = { getDrawingBufferSize: (size: { set(x: number, y: number): unknown }) => size.set(1920, 1080) } as unknown as WebGLRenderer;
  if (!(hair.geometry instanceof InstancedBufferGeometry)) throw new Error('Hair is drawn as instances');
  hair.onBeforeRender(screen, new Scene(), camera, hair.geometry, hair.material as never, null as never);
  return hair.geometry.instanceCount;
}

describe('createHair', () => {
  it('draws hair in the picture, and more of it from nearby', () => {
    const hair = hanging();
    expect(drawnFrom(hair, 0, 8)).toBeGreaterThan(0);
    expect(drawnFrom(hair, 0, 0.5)).toBeGreaterThan(drawnFrom(hair, 0, 8));
  });

  it('draws none of it behind the camera or beside the picture, and all of it again once it is back', () => {
    const hair = hanging();
    const before = drawnFrom(hair, 0, 3);
    expect(drawnFrom(hair, 0, -1)).toBe(0);
    expect(drawnFrom(hair, 5, 3)).toBe(0);
    expect(drawnFrom(hair, 0, 3)).toBe(before);
  });
});
