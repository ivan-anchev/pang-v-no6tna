import { BufferAttribute, InstancedBufferGeometry, Mesh, PerspectiveCamera, Vector2, Vector3, type Camera } from 'three';
import { createHairMaterial, shareDrawn, shareKept, type HairLook, type HairOnFace, type HairRegion } from '../materials/hair';
import type { PackedStrands } from './packed';
import { Polylines } from './polyline';

/** Hairs bend no more often than every so many pixels, because nobody can see that they do. For straight hair. */
const PIXELS_PER_BEND = 8;

/** Draws the `region` of hair that a pack calls that: every hair an instance of the same strip, bent into shape on the graphics card. */
export function createHair(region: HairRegion, packed: PackedStrands, look: HairLook, face: HairOnFace): Mesh {
  const { strandCount, pointsPerStrand, typical } = packed;
  const geometry = new InstancedBufferGeometry();
  const strips = createStrips(pointsPerStrand);
  geometry.setIndex(new BufferAttribute(Uint16Array.from(strips.flatMap(({ indices }) => indices)), 1));
  // Three.js wants positions, though these are worked out from the packed hairs.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pointsPerStrand * 6), 3));
  const mesh = new Mesh(geometry, createHairMaterial(new Polylines(packed), pointsPerStrand, look, face, region));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // See-through hair goes before the lenses in front of it.
  if (look.body === 'wisps') mesh.renderOrder = -1;

  const pixels = new Vector2();
  mesh.onBeforeRender = (renderer, _scene, camera, _geometry, material) => {
    const zoom = pixelsPerCentimetre(mesh, camera, renderer.getDrawingBufferSize(pixels).y);
    geometry.instanceCount = Math.ceil(strandCount * shareDrawn(look, typical.width * zoom) * shareKept(material));
    const bends = ((look.curl ?? 1) * typical.length * zoom) / PIXELS_PER_BEND;
    const strip = strips.findLast(({ indices }) => indices.length / 6 >= bends) ?? strips[0]!;
    geometry.setDrawRange(strip.start, strip.indices.length);
  };
  return mesh;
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

const at = new Vector3();
const scale = new Vector3();

function pixelsPerCentimetre(mesh: Mesh, camera: Camera, height: number): number {
  if (!(camera instanceof PerspectiveCamera)) throw new Error('Hair can only be seen through a perspective camera');
  const distance = -at.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
  return (scale.setFromMatrixScale(mesh.matrixWorld).x * height * camera.projectionMatrix.elements[5]!) / (2 * Math.max(distance, camera.near));
}
