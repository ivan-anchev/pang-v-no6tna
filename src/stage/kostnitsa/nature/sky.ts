import { BackSide, Mesh, SphereGeometry, type Object3D } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { mix, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl';
import { describe } from '../../../substance';

const FAR = 1000;

/** The light of the sky straight up, half way and over the hills, brighter than a screen shows it, as a camera would meet it. */
const LIGHT = { zenith: vec3(0.04, 0.115, 0.45), middle: vec3(0.1, 0.25, 0.74), horizon: vec3(0.38, 0.58, 0.92) };

/** The colour of a deep, cloudless spring sky, by how high one looks: 0 level, 1 straight up. */
export const skyAt = (up: Node<'float'>): Node<'vec3'> => mix(mix(LIGHT.horizon, LIGHT.middle, smoothstep(-0.02, 0.24, up)), LIGHT.zenith, smoothstep(0.16, 0.85, up));

/** A dome that keeps out of the depth picture, so that whatever goes by that knows there is nothing there. */
export function createSky(): Object3D {
  const colour = skyAt(positionWorld.normalize().y);
  const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  material.colorNode = vec4(colour, 1);
  const dome = new Mesh(new SphereGeometry(FAR, 32, 24), describe(material, { kind: 'sky', colour }));
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}
