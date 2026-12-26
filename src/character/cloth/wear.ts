import { Mesh, type BufferGeometry } from 'three';
import type { MeshStandardNodeMaterial, Node } from 'three/webgpu';
import { Fn, attribute, mix, normalLocal, normalWorldGeometry, positionWorld, smoothstep, step, varying, vertexIndex } from 'three/tsl';
import type { Hang } from '../materials/creases';
import { movedFrom } from '../materials/moved-from';
import { beforeSetBack, setBack } from '../materials/set-back';
import type { ClothSurface } from './surface';

/**
 * How far out from cloth it is looked up whether light reaches it, in metres. Lit along its surface, flat triangles of cloth
 * that was made smooth lie in each other's shadow, and it would be speckled and frayed there.
 */
const CLEAR_OF_ITSELF = 0.006;
/**
 * On the narrow rim of an edge that is turned in, which goes between the light and its shadow at every fold and would be frayed by
 * them, it is looked up from inside the hem instead, where it is always dark. By how far in from the edge it is, from 0 to 1.
 */
const onRim = (inside: Node<'float'>) => smoothstep(0.02, 0.2, inside).mul(smoothstep(0.6, 0.4, inside));
/** Whether cloth is sewn on top, which has no edges turned in: it is as far from every seam as can be. What it is dark by is the folds next to it. */
const sewnOn = (toSeam: Node<'float'>) => step(0.99, toSeam);

/** Where it is looked up whether light reaches cloth at `place`. */
function litFrom(place: Node<'vec3'>): Node<'vec3'> {
  const finish = attribute<'vec3'>('aFinish', 'vec3');
  const inwards = onRim(finish.z).mul(sewnOn(finish.x).oneMinus());
  return place.add(normalWorldGeometry.mul(mix(CLEAR_OF_ITSELF, -CLEAR_OF_ITSELF, inwards)));
}

/** What a fabric needs to know about how the clothes hang at each point. */
export function hangOf({ facing, squeezed }: ClothSurface): Hang {
  return { foldDepth: varying(facing.element(vertexIndex).w), squeezed: varying(squeezed.element(vertexIndex)) };
}

/** A mesh that shows some of the clothes' triangles as they move, `out` metres off the cloth. `under` says how far to set back what another garment covers. */
export function showCloth(surface: ClothSurface, geometry: BufferGeometry, material: MeshStandardNodeMaterial, { out = 0, under }: { out?: number; under?: Node<'float'> | undefined } = {}): Mesh {
  const seen = (place: Node<'vec3'>) => (under ? setBack(place, under) : place);
  const now = Fn(() => {
    normalLocal.assign(surface.facing.element(vertexIndex).xyz);
    return seen(surface.at.element(vertexIndex).xyz.add(normalLocal.mul(out)));
  })();
  material.positionNode = movedFrom(seen(surface.before.element(vertexIndex).xyz), now);
  material.receivedShadowPositionNode = litFrom(under ? beforeSetBack(under) : positionWorld);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = out === 0;
  return mesh;
}
