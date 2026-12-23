import { DataTexture, Group, Mesh, MeshPhysicalMaterial, RGBAFormat, SRGBColorSpace, SphereGeometry } from 'three';
import { clamp, lerp, smoothstep } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { HEAD } from '../head/sculpt';

/** Simple brown eyes, in head space: they only show faintly through the lenses. */
export function createEyes(): Group {
  const material = new MeshPhysicalMaterial({ map: eyeTexture(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const eyes = new Group();
  for (const side of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(HEAD.eye.radius, 40, 32).rotateX(Math.PI / 2), material);
    eye.position.set(side * HEAD.eye.x, HEAD.eye.y, HEAD.eye.z);
    eyes.add(eye);
  }
  return eyes;
}

/** Pupil at the pole of the sphere, so the texture runs from the pupil outwards. */
function eyeTexture(): DataTexture {
  const width = 256, height = 256;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const fromPupil = (1 - (y + 0.5) / height) * Math.PI;
      const angle = (x / width) * Math.PI * 2;
      const fibres = 0.75 + 0.35 * noise3(Math.cos(angle) * 14, Math.sin(angle) * 14, fromPupil * 9);
      const iris = smoothstep(0.54, 0.48, fromPupil);
      const pupil = smoothstep(0.2, 0.17, fromPupil);
      const rim = 1 - 0.6 * smoothstep(0.4, 0.5, fromPupil);
      const colour = [[232, 92], [221, 60], [212, 34]].map(([white, brown]) => lerp(white!, brown! * fibres * rim, iris) * (1 - 0.96 * pupil));
      data.set([...colour.map((c) => clamp(c, 0, 255)), 255], (y * width + x) * 4);
    }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
