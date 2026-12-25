import { Mesh, type Texture } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { Fn, float, max, normalWorld, positionWorld, texture, uv, vec3, vec4 } from 'three/tsl';
import { loadBytes, loadPicture } from './load';
import { readShape } from './shape';
import { GRAIN_METRES, SUN, WHITE, type Stones } from './taken';

/** How much of the grain's relief one sees. */
const RELIEF = 1.1;
/** Light can't come in flatter than this for the relief to change how much of it there is: the sine of the angle. */
const FLATTEST = 0.22;

/** The scan that gives all the stone its grain, one repeat of it lying side by side with the next. */
export interface Grain {
  colour: Texture;
  normal: Texture;
}

export async function loadGrain(): Promise<Grain> {
  const [colour, normal] = await Promise.all([loadPicture('grain-colour', 'colours', { repeats: true }), loadPicture('grain-normal', 'numbers', { repeats: true })]);
  return { colour, normal };
}

/** How much lighter or darker the stone is at `metres` than it is on the whole, in what is finer than `coarsest` metres: the rest is in the pictures of it. */
export function speckle({ colour }: Grain, metres: Node<'vec2'>, coarsest: number): Node<'vec3'> {
  const at = metres.div(GRAIN_METRES);
  const blurred = texture(colour, at).level(float(Math.log2((coarsest / GRAIN_METRES) * (colour.image as ImageBitmap).width))).rgb;
  return texture(colour, at).rgb.div(max(blurred, 0.02));
}

/** Which way the grain leans the stone, along and across it. */
export const lean = ({ normal }: Grain, metres: Node<'vec2'>): Node<'vec2'> => texture(normal, metres.div(GRAIN_METRES)).xy.mul(2).sub(1).mul(RELIEF);

/** The monument or some other stones that never move, each with the light that Blender found falls on it. */
export async function createStones(stones: Stones, grain: Grain): Promise<Mesh> {
  const { name, texel } = stones;
  const [bytes, colour, light, sun] = await Promise.all([loadBytes(name), loadPicture(`${name}-colour`, 'colours'), loadPicture(`${name}-light`, 'colours'), loadPicture(`${name}-sun`, 'numbers')]);
  const material = new MeshBasicNodeMaterial();
  material.colorNode = Fn(() => {
    const [metres, place] = [uv(0), uv(1)];
    const facing = normalWorld;
    const towards = vec3(SUN.towards.x, SUN.towards.y, SUN.towards.z);
    // The scan lies flat on each face, so its lean turns the stone about the two ways along that face.
    const right = positionWorld.dFdx().mul(metres.dFdy().y).sub(positionWorld.dFdy().mul(metres.dFdx().y)).normalize();
    const up = facing.cross(right);
    const leaning = lean(grain, metres);
    const rough = facing.add(right.mul(leaning.x)).add(up.mul(leaning.y)).normalize();
    const turned = max(rough.dot(towards), 0).div(max(facing.dot(towards), FLATTEST)).clamp(0, 2);
    const direct = texture(sun, place).r.mul(turned).mul(SUN.radiance[0]);
    const all = texture(light, place).rgb.mul(WHITE).add(vec3(direct, direct.mul(SUN.radiance[1] / SUN.radiance[0]), direct.mul(SUN.radiance[2] / SUN.radiance[0])));
    return vec4(texture(colour, place).rgb.mul(speckle(grain, metres, texel)).mul(all), 1);
  })();
  const mesh = new Mesh(readShape(bytes, stones, ['places', 'light']), material);
  mesh.receiveShadow = true;
  return mesh;
}
