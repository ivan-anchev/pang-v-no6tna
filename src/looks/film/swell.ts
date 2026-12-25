import type { BufferGeometry } from 'three';
import type { Node, NodeBuilder, NodeMaterial } from 'three/webgpu';
import { Fn, float, normalLocal, positionGeometry, positionLocal, positionPrevious, sign, vec3 } from 'three/tsl';
import { movedFrom, needsPrevious } from '../../character/materials/moved-from';

/** Makes whatever `material` draws stand out further, by so many metres, `outwards` or the way it faces, wherever it goes. */
export function swell<Drawn extends NodeMaterial>(material: Drawn, by: Node<'float'>, outwards: Node<'vec3'> = normalLocal): Drawn {
  const placed = material.positionNode as Node<'vec3'> | null;
  material.positionNode = Fn(() => {
    // It says which way it faces as it works out where it is.
    const place = vec3(placed ?? positionLocal).toVar();
    const out = outwards.mul(by).toVar();
    return movedFrom(positionPrevious.add(out), place.add(out));
  })();
  return material;
}

/** How much bigger small things are made, as a share of their size. */
const CHUNKY = 0.035;

/** Rounder and a little bigger, whatever its size. His shoes stay on the floor. */
export function chunky<Drawn extends NodeMaterial>(material: Drawn, geometry: BufferGeometry): Drawn {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (geometry.hasAttribute('skinIndex')) return isShoe(geometry) ? asBigShoe(material) : swell(material, float(0.002));
  return swell(material, float(geometry.boundingSphere!.radius * CHUNKY));
}

/** Nothing else his bones carry lies this near the floor in the bind pose, in metres. */
const ANKLE = 0.3;
const isShoe = ({ boundingSphere }: BufferGeometry) => boundingSphere!.center.y < ANKLE;

/** Under his left ankle in the bind pose, in metres, and how many times its size a shoe is. */
const SOLE = vec3(0.185, 0, -0.05);
const BIG_SHOE = vec3(1.16, 1.12, 1.12);

/** A shoe and all that is on it, bigger from under his ankle, so that it stays closed round it. */
function asBigShoe<Drawn extends NodeMaterial>(material: Drawn): Drawn {
  const place = material.setupPosition.bind(material);
  // Before his bones carry it.
  material.setupPosition = (builder: NodeBuilder) => {
    const sole = SOLE.mul(vec3(sign(positionGeometry.x), 1, 1));
    const bigger = positionGeometry.sub(sole).mul(BIG_SHOE).add(sole);
    if (needsPrevious(builder)) positionPrevious.assign(bigger);
    positionLocal.assign(bigger);
    return place(builder);
  };
  return material;
}
