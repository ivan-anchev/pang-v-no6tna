import { DirectionalLight, InstancedBufferGeometry, PerspectiveCamera, Scene, Texture, type Mesh, type WebGLRenderer } from 'three';
import { texture } from 'three/tsl';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import { createHair } from './create-hair';
import { mixedUp, packStrands } from './packed';
import { HairOnFace, type HairLook } from '../materials/hair';
import { StrandsPass } from '../../stage/traces';
import { EVERY_SIDE, sidesRound } from './sides';

const POINTS = 6;
const STRANDS = 40;

/** Straight hairs 10 cm long, side by side, hanging down from the middle of the world. The first half of them can only be seen from the `sides` given. */
function hanging(sides = EVERY_SIDE, density = { share: 1 }, body: HairLook['body'] = 'mass'): Mesh {
  const each = Array.from({ length: STRANDS * POINTS }, (_, i) => ({ strand: Math.floor(i / POINTS), step: i % POINTS }));
  const strands = mixedUp({
    pointsPerStrand: POINTS,
    positions: Float32Array.from(each.flatMap(({ strand, step }) => [strand * 0.1, -step * 2, 0])),
    normals: Float32Array.from(each.flatMap(() => [0, 0, 1])),
    colours: Float32Array.from(each.flatMap(() => [0.2, 0.1, 0.05])),
    looks: Float32Array.from(each.flatMap(() => [0.008, 0.5, 1])),
    moves: {},
  }, () => 0.5);
  const inSight = Uint32Array.from({ length: STRANDS }, (_, strand) => (strand < STRANDS / 2 ? sides : EVERY_SIDE));
  const hair = createHair(packStrands(strands, inSight), undefined, { shine: 1, cover: 1, body }, new HairOnFace(), density);
  hair.scale.setScalar(0.01);
  hair.updateMatrixWorld();
  return hair;
}

/** How many hairs are drawn for somebody who stands at `place`, in metres, and looks `towards` another. */
function drawnFrom(hair: Mesh, place: Vec3, towards: Vec3 = [place[0], place[1], place[2] - 1]): number {
  const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 100);
  camera.position.set(...place);
  camera.lookAt(...towards);
  camera.updateMatrixWorld();
  const screen = { getDrawingBufferSize: (size: { set(x: number, y: number): unknown }) => size.set(1920, 1080) } as unknown as WebGLRenderer;
  if (!(hair.geometry instanceof InstancedBufferGeometry)) throw new Error('Hair is drawn as instances');
  hair.onBeforeRender(screen, new Scene(), camera, hair.geometry, hair.material as never, null as never);
  return hair.geometry.instanceCount;
}

describe('createHair', () => {
  it('draws hair in the picture, and more of it from nearby', () => {
    const hair = hanging();
    expect(drawnFrom(hair, [0, 0, 8])).toBeGreaterThan(0);
    expect(drawnFrom(hair, [0, 0, 0.5])).toBeGreaterThan(drawnFrom(hair, [0, 0, 8]));
  });

  it('draws only the share of it that is asked for, and all of it again after that', () => {
    const density = { share: 1 };
    const hair = hanging(EVERY_SIDE, density);
    const all = drawnFrom(hair, [0, 0, 0.5]);
    density.share = 0.5;
    expect(drawnFrom(hair, [0, 0, 0.5])).toBe(all / 2);
    density.share = 1;
    expect(drawnFrom(hair, [0, 0, 0.5])).toBe(all);
  });

  it('draws none of it behind the camera or beside the picture, and all of it again once it is back', () => {
    const hair = hanging();
    const before = drawnFrom(hair, [0, 0, 3]);
    expect(drawnFrom(hair, [0, 0, -1])).toBe(0);
    expect(drawnFrom(hair, [5, 0, 3])).toBe(0);
    expect(drawnFrom(hair, [0, 0, 3])).toBe(before);
  });

  it('leaves out what cannot be seen from where the camera is, whichever way the head is turned', () => {
    const hair = hanging(sidesRound([0, 0, 1], 0.3));
    const middle: Vec3 = [0, -0.05, 0];
    const [front, back] = [drawnFrom(hair, [0, -0.05, 0.15], middle), drawnFrom(hair, [0, -0.05, -0.15], middle)];
    expect(front).toBe(STRANDS);
    expect(back).toBe(STRANDS / 2);
    hair.rotation.y = Math.PI;
    hair.updateMatrixWorld();
    expect(drawnFrom(hair, [0, -0.05, 0.15], middle)).toBe(back);
  });

  it('has the film camera told of hair that is see-through, since nothing else says how near that is', () => {
    const told = new StrandsPass(new Scene(), new PerspectiveCamera(), new DirectionalLight(), (draw) => draw(), texture(new Texture())).getLayers()!;
    expect(hanging(EVERY_SIDE, { share: 1 }, 'wisps').layers.test(told)).toBe(true);
    expect(hanging(EVERY_SIDE, { share: 1 }, 'mass').layers.test(told)).toBe(false);
  });
});
