import { BufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PerspectiveCamera, Sphere, Vector2, Vector3, type Camera } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { STRANDS, seesOnlyStrands } from '../../stage/traces';
import { createHairMaterial, shareDrawn, type HairLook, type HairOnFace } from '../materials/hair';
import { viewOf } from '../view';
import { InView } from './in-view';
import type { PackedStrands, SweptStrands } from './packed';
import { Polylines } from './polyline';

/** Hairs bend no more often than every so many pixels, because nobody can see that they do. For straight hair. */
const PIXELS_PER_BEND = 8;
/** However much more often one bends to look round, it isn't more often than this: from afar nobody can see that it is round. */
const FEWEST_PIXELS = 3;
/** By themselves, for a picture with a blur behind them, hairs are drawn once more, and bend this many times less often: next to a blur that doesn't show, and it saves a third of the time. */
const COARSER = 2;

/** Draws one region of hair: every hair an instance of the same strip, bent into shape on the graphics card. `swept` is for hair that grows on his face, and `density` can be changed at any time to draw only a share of the hairs. */
export function createHair(packed: PackedStrands, swept: SweptStrands | undefined, look: HairLook, face: HairOnFace, density: Readonly<{ share: number }>): Mesh {
  const { strandCount, pointsPerStrand, typical } = packed;
  const geometry = new InstancedBufferGeometry();
  const strips = createStrips(pointsPerStrand);
  geometry.setIndex(new BufferAttribute(Uint16Array.from(strips.flatMap(({ indices }) => indices)), 1));
  // Three.js wants positions, though these are worked out from the packed hairs.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pointsPerStrand * 6), 3));
  const inView = new InView(packed);
  const mesh = new Mesh(geometry, createHairMaterial(new Polylines(packed, swept), inView.strand(), pointsPerStrand, look, face));
  mesh.receiveShadow = true;
  // It leaves its hairs out itself when nobody sees them, so that its shaders are built with the rest even while he is out of the picture.
  mesh.frustumCulled = false;
  const reaches = reachOf(packed);
  if (look.body === 'wisps') {
    // See-through hair goes before the lenses in front of it.
    mesh.renderOrder = -1;
    mesh.layers.enable(STRANDS);
  }

  const pixels = new Vector2();
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    if (!isInView(mesh, reaches, camera)) {
      geometry.instanceCount = 0;
      return;
    }
    const zoom = pixelsPerCentimetre(mesh, camera, renderer.getDrawingBufferSize(pixels).y);
    inView.lookFrom(wayTo(camera, mesh, reaches));
    geometry.instanceCount = inView.among(strandCount * shareDrawn(look, typical.width * zoom) * density.share);
    const pixelsPerBend = Math.max(PIXELS_PER_BEND / (look.curl ?? 1), FEWEST_PIXELS) * (seesOnlyStrands(camera) ? COARSER : 1);
    const bends = (typical.length * zoom) / pixelsPerBend;
    const strip = strips.findLast(({ indices }) => indices.length / 6 >= bends) ?? strips[0]!;
    geometry.setDrawRange(strip.start, strip.indices.length);
  };
  return mesh;
}

/** All the room the hair can take up, whichever way it swings, in the head's space. */
function reachOf({ corner, size, reach, typical }: PackedStrands): Sphere {
  const half = new Vector3(...size).multiplyScalar(0.5);
  return new Sphere(new Vector3(...corner).add(half), half.length() + reach + typical.length);
}

const at = new Vector3();
const intoHead = new Matrix4();
const room = new Sphere();

function isInView(mesh: Mesh, reaches: Sphere, camera: Camera): boolean {
  return viewOf(camera).intersectsSphere(room.copy(reaches).applyMatrix4(mesh.matrixWorld));
}

/** Which way the camera is from the middle of the hair, in the head's space. */
function wayTo(camera: Camera, mesh: Mesh, { center }: Sphere): Vec3 {
  return at.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(intoHead.copy(mesh.matrixWorld).invert()).sub(center).normalize().toArray();
}

/** The strip in several versions, from one that bends at every point to one that bends at every sixth. */
function createStrips(points: number): { start: number; indices: number[] }[] {
  let start = 0;
  return [1, 2, 3, 4, 5, 6].map((stride) => {
    const indices = stripIndices(points, stride);
    start += indices.length;
    return { start: start - indices.length, indices };
  });
}

/** Two triangles between each point used and the next; the two edges of the strip at point `i` are vertices `2i` and `2i + 1`. */
function stripIndices(points: number, stride: number): number[] {
  const used = Array.from({ length: Math.ceil((points - 1) / stride) }, (_, i) => i * stride);
  return used.flatMap((point) => {
    const [from, to] = [point * 2, Math.min(point + stride, points - 1) * 2];
    return [from, from + 1, to, from + 1, to + 1, to];
  });
}

const scale = new Vector3();

function pixelsPerCentimetre(mesh: Mesh, camera: Camera, height: number): number {
  if (!(camera instanceof PerspectiveCamera)) throw new Error('Hair can only be seen through a perspective camera');
  const distance = -at.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
  return (scale.setFromMatrixScale(mesh.matrixWorld).x * height * camera.projectionMatrix.elements[5]!) / (2 * Math.max(distance, camera.near));
}
