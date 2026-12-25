import type { Node } from 'three/webgpu';
import { dot, float, frameId, interleavedGradientNoise, mix, screenCoordinate, screenUV, smoothstep, vec3, vec4 } from 'three/tsl';

/** Develops the picture like film: cool shadows and warm lights, darker towards the corners, and a trace of grain. Takes and returns colours ready for the screen. */
export function grade(picture: Node<'vec4'>): Node<'vec4'> {
  const plain = picture.rgb;
  const light = dot(plain, vec3(0.2126, 0.7152, 0.0722));
  const rich = mix(vec3(light), plain, 1.06);
  const toned = rich.add(mix(vec3(-0.008, -0.002, 0.012), vec3(0.012, 0.004, -0.012), smoothstep(0.1, 0.75, light)).mul(smoothstep(0, 0.1, light)));
  const contrast = mix(toned, toned.mul(toned).mul(toned.mul(-2).add(3)), 0.08);
  const corner = screenUV.sub(0.5).length();
  const vignette = smoothstep(0.35, 0.95, corner).mul(-0.14).add(1);
  const grain = interleavedGradientNoise(screenCoordinate.xy.add(float(frameId.mod(97)).mul(7.3))).sub(0.5).mul(0.012);
  return vec4(contrast.mul(vignette).add(grain), 1);
}
