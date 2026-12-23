import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/**
 * Turns polylines, `userData.pointsPerStrand` points each, into ribbons that the hair material faces
 * towards the camera: two vertices per point. The polylines carry `normal` (out of the skin, to light a
 * strand as part of the mass), `color`, and `_strand`: width, a random shade, and how exposed it is.
 * Morphs of the polylines carry over.
 */
export function ribbons(polylines: BufferGeometry): BufferGeometry {
  const perStrand: number = polylines.userData['pointsPerStrand'];
  const points = polylines.getAttribute('position');
  const normals = polylines.getAttribute('normal');
  const colours = polylines.getAttribute('color');
  const strand = polylines.getAttribute('_strand');

  const ribbon = {
    position: new Float32Array(points.count * 6),
    normal: new Float32Array(points.count * 6),
    aTangent: new Float32Array(points.count * 6),
    aTint: new Float32Array(points.count * 6),
    aStrand: new Float32Array(points.count * 8),
  };
  const index = new Uint32Array((points.count / perStrand) * (perStrand - 1) * 6);
  const [point, normal, colour, before, after] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  let written = 0;
  for (let i = 0; i < points.count; i++) {
    const step = i % perStrand;
    point.fromBufferAttribute(points, i);
    normal.fromBufferAttribute(normals, i);
    colour.fromBufferAttribute(colours, i);
    before.fromBufferAttribute(points, step === 0 ? i : i - 1);
    after.fromBufferAttribute(points, step === perStrand - 1 ? i : i + 1).sub(before).normalize();
    for (const side of [0, 1]) {
      const v = i * 2 + side;
      point.toArray(ribbon.position, v * 3);
      normal.toArray(ribbon.normal, v * 3);
      colour.toArray(ribbon.aTint, v * 3);
      after.toArray(ribbon.aTangent, v * 3);
      ribbon.aStrand.set([(side * 2 - 1) * strand.getX(i), step / (perStrand - 1), strand.getY(i), strand.getZ(i)], v * 4);
    }
    if (step === 0) continue;
    const v = i * 2 - 2;
    index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], written);
    written += 6;
  }
  const geometry = new BufferGeometry();
  for (const [name, array] of Object.entries(ribbon)) geometry.setAttribute(name, new BufferAttribute(array, array.length / (points.count * 2)));
  geometry.setIndex(new BufferAttribute(index, 1));
  if (polylines.morphAttributes.position) {
    geometry.morphAttributes.position = polylines.morphAttributes.position.map((moves) => onBothEdges(moves as BufferAttribute));
    geometry.morphTargetsRelative = polylines.morphTargetsRelative;
  }
  return geometry;
}

/** Repeats what each point of a polyline carries for the two edges of its ribbon. */
function onBothEdges(perPoint: BufferAttribute): BufferAttribute {
  const { itemSize, count } = perPoint;
  const repeated = new Float32Array(count * itemSize * 2);
  for (let i = 0; i < count * 2; i++)
    for (let c = 0; c < itemSize; c++) repeated[i * itemSize + c] = perPoint.getComponent(i >> 1, c);
  return new BufferAttribute(repeated, itemSize);
}
