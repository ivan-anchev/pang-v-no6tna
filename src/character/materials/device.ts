import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { abs, color, dFdx, dFdy, float, fwidth, length, mix, normalView, positionGeometry, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { tiltBySlope, valueNoise } from './surface';

/** Thin lines let into a device, in centimetres along it (z); the button lies on its -y side. */
interface Seams {
  lid: number;
  button: { along: number; radius: number };
}

/** Half as wide as a seam is, and how deep it looks, in centimetres. */
const [SEAM, SEAM_DEPTH] = [0.022, 0.03];

/** Moss green soft-touch lacquer over metal, with its seams drawn as grooves too fine to model. */
export function createDeviceMaterial({ lid, button }: Seams): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ metalness: 0.12, clearcoat: 0.12, clearcoatRoughness: 0.5 });
  const { x, y, z } = positionGeometry;
  const ring = abs(length(vec2(x, z.sub(button.along).mul(0.62))).sub(button.radius)).add(step(0, y).mul(9));
  const groove = grooved(abs(z.sub(lid)).min(ring)).toVar();
  const speckle = valueNoise(positionGeometry.mul(60));
  material.colorNode = mix(color(0x4b5128), color(0x0c0e08), groove.mul(0.85)).mul(speckle.mul(0.1).add(0.95));
  material.roughnessNode = float(0.46).add(speckle.mul(0.12));
  const depth = groove.mul(-SEAM_DEPTH / 100);
  material.normalNode = tiltBySlope(normalView, positionGeometry, vec3(0), { screen: vec2(dFdx(depth), dFdy(depth)), steepness: float(1.5) });
  return material;
}

/** 1 in the middle of a line `distance` centimetres away; it softens instead of flickering once it is thinner than a pixel. */
function grooved(distance: Node<'float'>): Node<'float'> {
  const pixel = fwidth(positionGeometry.z).max(0.004);
  return smoothstep(float(SEAM).add(pixel), float(SEAM).sub(pixel).max(0), distance).mul(float(SEAM * 2).div(pixel).min(1));
}
