import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { attribute, dot, exp, float, length, mix, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';
import { outOfCloth } from '../../character/cloth/wear';
import { valueNoise } from '../../character/materials/surface';
import { substanceOf } from '../../substance';
import { paintOf, vivid } from '../drawing/colours';
import { plainColour, shapedLike } from '../drawing/same-shape';
import type { Drawing } from '../look';
import { isFinished } from './finished';
import { softSkin } from './head/materials';
import { softPuffs } from './smoke';
import { chunky, swell } from './swell';

/** What one man is painted with, and how much rounder than himself he is. */
export interface ManPaint {
  /** Left out where it stays his own. */
  skin?: number;
  /** All of his clothes, where they aren't left as they are. */
  cloth?: number;
  /** How far his clothes stand off him, in metres, by where a point is on the garment as it was cut out, x to his left and y up from the floor, and which way the cloth faces there. */
  roomy: (flat: Node<'vec3'>, out: Node<'vec3'>) => Node<'float'>;
}

/** Remakes everything of the stage in smooth, clean materials. */
export const drawModelled: Drawing = (made) => {
  const what = substanceOf(made);
  // The world outside is modelled as clean as this film wants it.
  if (what?.kind === 'scenery' || what?.kind === 'sky') return made;
  const material = shapedLike(made, new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.6 }));
  return what?.kind === 'set' ? modelSet(material, what.piece) : Object.assign(material, { colorNode: vivid(plainColour(made), 1.25, 1.1) });
};

/** Remakes a man's body and clothes. What was modelled for this look alone is finished already. */
export const drawMan = (man: ManPaint): Drawing => (made, geometry) => {
  if (isFinished(made)) return made;
  const what = substanceOf(made);
  const material = shapedLike(made, new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.6 }));
  switch (what?.kind) {
    // Paler than his face, as the warm floor and the picture itself make it richer.
    case 'skin': return man.skin === undefined ? made : softSkin(vivid(paintOf(man.skin), 0.68, 1.08).mul(mix(vec3(1), what.colour.div(dot(what.colour, vec3(1 / 3)).max(0.01)).mul(0.9), 0.15)), float(0.03), float(1), material);
    case 'cloth': return modelCloth(material, what, man);
    case 'glass': return Object.assign(material, { roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.3, colorNode: vec3(0.008, 0.009, 0.014) });
    case 'smoke': return softPuffs(what.puff);
    // A head he keeps is as real as it is anywhere: only the light on it is this film's.
    case 'face': case 'hair': case 'eye': case 'scenery': case 'sky': return made;
    case 'fuzz': case 'set': return null;
    case 'thing':
    case undefined: {
      if (geometry.hasAttribute('aCloth')) return swell(Object.assign(material, { colorNode: paintOf(ZIP) }), man.roomy(attribute<'vec4'>('aCloth', 'vec4').xyz, outOfCloth), outOfCloth);
      return chunky(Object.assign(material, { colorNode: vivid(what?.colour ?? plainColour(made), 1.25, 1.1) }), geometry);
    }
  }
};

/** Duller than metal is, or it would be the brightest thing on him. */
const ZIP = 0x8d7d82;

type Cloth = Extract<ReturnType<typeof substanceOf>, { kind: 'cloth' }>;

/** Thick, soft knit whose seams are piped. */
function modelCloth(material: MeshPhysicalNodeMaterial, { colour, sewn: { flat, seam, groove } }: Cloth, { cloth, roomy }: ManPaint): MeshPhysicalNodeMaterial {
  const dyed = cloth === undefined ? vivid(colour, 1.45, 1.2) : paintOf(cloth);
  const sunk = smoothstep(0.007, 0.001, seam).mul(0.22).max(groove.mul(0.28));
  const soft = valueNoise(flat.mul(vec3(420, 260, 420))).mul(0.08).add(0.96);
  Object.assign(material, { roughness: 0.95, specularIntensity: 0.3, sheen: 0.6, sheenRoughness: 0.55, sheenColorNode: vivid(dyed, 0.8, 1.2).add(0.03), colorNode: dyed.mul(sunk.oneMinus()).mul(soft) });
  return swell(material, roomy(flat, outOfCloth), outOfCloth);
}

/** A smooth studio: warm where the light falls on the floor and along the horizon, cool above and further off. */
function modelSet(material: MeshPhysicalNodeMaterial, piece: 'floor' | 'wall' | 'marks'): MeshPhysicalNodeMaterial {
  const { x, y, z } = positionWorld;
  const lit = exp(length(vec2(x.div(3.4), z.div(2.2))).pow(2).negate());
  const ground = mix(paintOf(0x7f8d92), paintOf(0xc7ab8d), lit.mul(0.85).add(0.15));
  const up = smoothstep(0.1, 1.5, y);
  const horizon = mix(paintOf(0xd6ad8a), paintOf(0x7f9ea3), smoothstep(0, 5.5, x.abs()));
  const wall = mix(mix(ground, horizon, smoothstep(0, 0.35, y)), mix(paintOf(0x5f93a0), paintOf(0x27506d), smoothstep(0.9, 3.8, y)), up);
  return Object.assign(material, { roughness: 0.92, colorNode: { wall, floor: ground, marks: paintOf(0xf2e6d2) }[piece] });
}
