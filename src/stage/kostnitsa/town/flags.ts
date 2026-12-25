import { BufferAttribute, Color, DoubleSide, Mesh, PlaneGeometry, type DirectionalLight, type Object3D } from 'three';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { lights, positionLocal, sin, time, uv, vec3, vec4, vertexColor } from 'three/tsl';
import { describe } from '../../../substance';
import { spot } from '../layout';
import { FLAGGED, POLE_TOP } from './street';

/** From the top: the national flag, the white and blue one of the town, and Europe's in plain blue, as its stars are finer than a pixel. */
const FLAGS = [[0xf2f2ee, 0x1f8a5b, 0xc8322b], [0xf2f2ee, 0x2f6cb3], [0x23439a]] as const;
const SIZE = { long: 2.1, high: 1.35 };

/** Three flags by the tower that stir in a light wind. */
export function createFlags(sun: DirectionalLight): Object3D[] {
  const cloth = new MeshStandardNodeMaterial({ roughness: 0.85, side: DoubleSide });
  const colour = vertexColor().rgb as Node<'vec3'>;
  const wave = sin(time.mul(3.1).sub(uv().x.mul(5.5)).add(positionLocal.y)).mul(uv().x).mul(0.16);
  const droop = uv().x.mul(uv().x).mul(-0.5);
  Object.assign(cloth, { colorNode: vec4(colour, 1), lightsNode: lights([sun]), positionNode: positionLocal.add(vec3(wave.mul(0.3).sub(uv().x.mul(0.5)), droop, wave)) });
  describe(cloth, { kind: 'scenery', colour });
  return FLAGS.map((stripes, i) => {
    const flag = new Mesh(striped(stripes), cloth);
    flag.position.copy(spot(FLAGGED[i]!, POLE_TOP - SIZE.high / 2 - 0.1));
    return flag;
  });
}

function striped(stripes: readonly number[]): PlaneGeometry {
  // Two rows of vertices to a stripe, so that no colour runs into the next.
  const geometry = new PlaneGeometry(SIZE.long, SIZE.high, 12, stripes.length * 6).translate(SIZE.long / 2, 0, 0);
  const uvs = geometry.getAttribute('uv');
  const colours = new Float32Array(uvs.count * 3);
  for (let v = 0; v < uvs.count; v++) new Color(stripes[Math.min(stripes.length - 1, Math.floor((1 - uvs.getY(v)) * stripes.length))]!).toArray(colours, v * 3);
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  return geometry;
}
