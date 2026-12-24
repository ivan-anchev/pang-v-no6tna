import { BufferAttribute, InstancedBufferGeometry, Mesh, PerspectiveCamera, Vector2, Vector3, type Camera } from 'three';
import { HairMotion, createHairMaterial, shareDrawn, type HairLook } from '../materials/hair';
import type { PackedStrands } from './packed';
import { WIDEST } from './packed';
import { Polylines } from './polyline';

/** Draws one region of hair: every hair an instance of the same strip, bent into shape on the graphics card. */
export function createHair(packed: PackedStrands, look: HairLook, motion: HairMotion): Mesh {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(new BufferAttribute(stripIndices(packed.pointsPerStrand), 1));
  // Three.js wants positions, though these are worked out from the packed hairs.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(packed.pointsPerStrand * 6), 3));
  geometry.instanceCount = packed.strandCount;
  const mesh = new Mesh(geometry, createHairMaterial(new Polylines(packed), packed.pointsPerStrand, look, motion));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // See-through hair goes before the lenses in front of it.
  if (look.body === 'wisps') mesh.renderOrder = -1;

  const width = typicalWidth(packed);
  const size = new Vector2();
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getDrawingBufferSize(size);
    geometry.instanceCount = Math.ceil(packed.strandCount * shareDrawn(look, width * pixelsPerCentimetre(mesh, camera, size.y)));
  };
  return mesh;
}

/** Two triangles between each point and the next; the two edges of the strip at point `i` are vertices `2i` and `2i + 1`. */
function stripIndices(points: number): Uint16Array {
  return Uint16Array.from({ length: (points - 1) * 6 }, (_, i) => Math.floor(i / 6) * 2 + [0, 1, 2, 1, 3, 2][i % 6]!);
}

/** The width of the hair in the middle, in centimetres. */
function typicalWidth({ strands }: PackedStrands): number {
  const widths = strands.filter((_, i) => i % 2 === 1).map((word) => word & 0xffff).sort();
  return (widths[widths.length >> 1]! / 0xffff) * WIDEST;
}

const at = new Vector3();
const scale = new Vector3();

function pixelsPerCentimetre(mesh: Mesh, camera: Camera, height: number): number {
  if (!(camera instanceof PerspectiveCamera)) throw new Error('Hair can only be seen through a perspective camera');
  const distance = -at.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
  return (scale.setFromMatrixScale(mesh.matrixWorld).x * height * camera.projectionMatrix.elements[5]!) / (2 * Math.max(distance, camera.near));
}
