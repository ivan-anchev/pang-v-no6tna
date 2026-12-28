import { BufferAttribute, Color, DoubleSide, Mesh, PlaneGeometry } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { Fn, attribute, positionWorld, sin, uv, vec3, vec4 } from 'three/tsl';
import { stirring } from './stirring';
import { FLAGPOLES, SUN } from './taken';

/** From the top: the national flag, the white and blue one of the town, and Europe's in plain blue, as its stars are finer than a pixel. */
const FLAGS = [[0xc4c2ba, 0x2a6a50, 0x94342e], [0xc4c2ba, 0x40648f], [0x2b3c68]] as const;
const SIZE = { long: 2.1, high: 1.35 };
/** What reaches the cloth from the sky and off the ground, beside the sun. */
const SKYLIGHT = 0.17;
/** How much of the light on its far side comes through. */
const THIN = 0.45;

/** Three flags by the tower. They hang from their poles in folds and stir in what little wind there is. */
export function createFlags(): Mesh[] {
  const cloth = new MeshBasicNodeMaterial({ side: DoubleSide });
  cloth.positionNode = stirring(hang);
  cloth.colorNode = Fn(() => {
    const facing = positionWorld.dFdx().cross(positionWorld.dFdy()).normalize().dot(vec3(SUN.towards.x, SUN.towards.y, SUN.towards.z));
    const [r, g, b] = SUN.radiance;
    const sunlight = vec3(r, g, b).mul(facing.max(facing.mul(-THIN)));
    return vec4((attribute('color', 'vec3') as Node<'vec3'>).mul(sunlight.add(SKYLIGHT)), 1);
  })();
  return FLAGPOLES.map((head, i) => {
    const flag = new Mesh(striped(FLAGS[i]!), cloth);
    flag.position.copy(head);
    return flag;
  });
}

/** Where each point of the cloth is at a time in seconds: it falls away from the pole, in folds that run down it. */
function hang(seconds: Node<'float'>): Node<'vec3'> {
  const [out, down] = [uv().x, uv().y.oneMinus()];
  const wind = sin(seconds.mul(0.7)).mul(sin(seconds.mul(0.23).add(1))).mul(0.5).add(0.5);
  const folds = sin(out.mul(15).sub(down.mul(2)).sub(seconds.mul(1.9))).mul(0.13).add(sin(out.mul(7).add(down).sub(seconds.mul(1.3))).mul(0.14)).mul(out.sqrt());
  const along = out.mul(SIZE.long).mul(wind.mul(0.16).add(0.2));
  const fall = out.pow(1.1).mul(wind.mul(-0.2).add(1.25)).add(down.mul(SIZE.high).mul(out.mul(-0.2).add(1)));
  return vec3(along.add(0.05), fall.negate().sub(0.1), folds);
}

function striped(stripes: readonly number[]): PlaneGeometry {
  // A few rows of corners to a stripe, so that no colour runs far into the next.
  const geometry = new PlaneGeometry(SIZE.long, SIZE.high, 40, stripes.length * 8);
  const uvs = geometry.getAttribute('uv');
  const colours = new Float32Array(uvs.count * 3);
  for (let i = 0; i < uvs.count; i++) new Color(stripes[Math.min(stripes.length - 1, Math.floor((1 - uvs.getY(i)) * stripes.length))]!).toArray(colours, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  return geometry;
}
