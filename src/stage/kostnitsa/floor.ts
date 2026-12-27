import { Mesh, PlaneGeometry, type DirectionalLight } from 'three';
import { MeshLambertNodeMaterial, type Node } from 'three/webgpu';
import { cameraViewMatrix, float, lights, max, mix, output, positionWorld, property, smoothstep, texture, vec3, vec4 } from 'three/tsl';
import { loadPicture } from './load';
import { lean, speckle, type Grain } from './stones';
import { PLATFORM, SUN, WHITE, placeOn, sheet } from './taken';

/** How far the sharp picture of the floor round the men fades into the one of all of it, in metres. */
const FADE = 1.2;

/** Whoever stands in the sun's way also hides the sky round it, which is the brightest of it. So much of the light from all round is left in his shadow, for it to be as dark as shadows in photos of such squares are. */
const SKY_LEFT = 0.6;

/** The top of the platform. Blender knows its colour, its relief and what light reaches it. The key light adds the sun, so that the men throw their shadows on it. */
export async function createFloor(key: DirectionalLight, grain: Grain): Promise<Mesh> {
  const [nearColour, nearFacing, farColour, farFacing, light, sun] = await Promise.all([
    loadPicture('floor-near-colour', 'colours'), loadPicture('floor-near-facing', 'numbers'),
    loadPicture('floor-all-colour', 'colours'), loadPicture('floor-all-facing', 'numbers'),
    loadPicture('floor-light', 'colours'), loadPicture('floor-sun', 'numbers'),
  ]);
  const [near, all] = [sheet('floor-near'), sheet('floor-all')];
  const [onNear, onAll] = [placeOn(near, positionWorld), placeOn(all, positionWorld)];
  const { x, z } = positionWorld;
  const isNear = smoothstep(near.left, near.left + FADE, x).mul(smoothstep(near.right, near.right - FADE, x)).mul(smoothstep(near.back, near.back + FADE, z));
  const either = (sharp: Node<'vec4'>, whole: Node<'vec4'>): Node<'vec3'> => mix(whole, sharp, isNear).rgb;

  const material = new MeshLambertNodeMaterial();
  material.lightsNode = lights([key]);
  // The sheets hold light divided by the brightest they can. The floor's own colour goes no higher than 1.
  const colour = either(texture(nearColour, onNear), texture(farColour, onAll)).mul(WHITE);
  const shone = texture(sun, onAll).r.div(SUN.towards.y);
  material.colorNode = vec4(colour.mul(speckle(grain, positionWorld.xz, 0.004)), 1);
  const facing = either(texture(nearFacing, onNear), texture(farFacing, onAll)).mul(2).sub(1);
  const leaning = lean(grain, positionWorld.xz).mul(0.5);
  // Blender's y runs ahead, which is the game's -z.
  const world = vec3(facing.x.add(leaning.x), max(facing.z, 0.2), facing.y.negate().sub(leaning.y)).normalize();
  material.normalNode = cameraViewMatrix.mul(vec4(world, 0)).xyz.normalize();
  material.lightMapNode = texture(light, onAll).rgb.mul(WHITE * Math.PI);
  // Where the monument is in the sun's way, so that its shadow lies on the floor though the key light never sees it. Three.js hands over the shadow of the men, which its types leave out.
  const inTheSun = property('float', 'inTheSun');
  material.receivedShadowNode = ((shadow: Node<'float'>) => {
    inTheSun.assign(float(shadow));
    return inTheSun.mul(shone.min(1));
  }) as never;
  material.outputNode = vec4(output.rgb.mul(mix(SKY_LEFT, 1, inTheSun)), output.a);

  const floor = new Mesh(layFloor(), material);
  floor.receiveShadow = true;
  return floor;
}

/** All of it but the stones along the edge, which are drawn as they are. */
export function layFloor(): PlaneGeometry {
  const { left, right, back, front, coping } = PLATFORM;
  return new PlaneGeometry(right - left - 2 * coping, front - back - 2 * coping).rotateX(-Math.PI / 2).translate((left + right) / 2, 0, (back + front) / 2);
}
