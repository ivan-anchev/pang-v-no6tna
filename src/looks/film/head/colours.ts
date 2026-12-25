import type { BufferGeometry, Texture } from 'three';
import type { Vec3 } from '../../../geometry/sdf';
import type { Clay } from './clay';

/** So few pixels that no pore or hair is left in them. The picture is twice as wide as it is high. */
const [WIDE, HIGH] = [768, 384];

/** The colours of his own skin at every place on it, linear, evened out as if they were laid on with a broad soft brush. */
export function coloursOf(clay: Clay, skin: BufferGeometry, albedo: Texture, strokes: number): Float32Array {
  const pixels = smallCopy(albedo);
  const uv = skin.getAttribute('uv');
  const [colours, shares] = [new Float32Array(clay.count * 3), new Uint8Array(clay.count)];
  for (let vertex = 0; vertex < uv.count; vertex++) {
    const place = clay.placeOf[vertex]!;
    const pixel = (Math.min(HIGH - 1, Math.floor(uv.getY(vertex) * HIGH)) * WIDE + Math.min(WIDE - 1, Math.floor(uv.getX(vertex) * WIDE))) * 4;
    for (let axis = 0; axis < 3; axis++) colours[place * 3 + axis]! += linear(pixels[pixel + axis]!);
    shares[place]!++;
  }
  return clay.smooth(colours.map((sum, i) => sum / shares[Math.floor(i / 3)]!), strokes, () => 0.6);
}

export const middleOf = (colours: Float32Array, clay: Clay, within: (at: Vec3) => boolean): Vec3 => {
  const [sum, count] = [[0, 0, 0], { of: 0 }];
  for (let i = 0; i < clay.count; i++) {
    if (!within(clay.place(i))) continue;
    for (let axis = 0; axis < 3; axis++) sum[axis]! += colours[i * 3 + axis]!;
    count.of++;
  }
  return [sum[0]! / count.of, sum[1]! / count.of, sum[2]! / count.of];
};

function smallCopy(picture: Texture): Uint8ClampedArray {
  const canvas = new OffscreenCanvas(WIDE, HIGH).getContext('2d')!;
  canvas.imageSmoothingQuality = 'high';
  canvas.drawImage(picture.image as CanvasImageSource, 0, 0, WIDE, HIGH);
  return canvas.getImageData(0, 0, WIDE, HIGH).data;
}

const linear = (byte: number) => (byte / 255) ** 2.2;
