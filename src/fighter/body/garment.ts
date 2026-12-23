import {
  Float32BufferAttribute,
  Matrix4,
  SkinnedMesh,
  Uint16BufferAttribute,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Skeleton,
} from 'three'

// All garment patterns are built in the same unposed model space.
export function garment(
  root: Object3D,
  geometry: BufferGeometry,
  material: Material,
  skeleton: Skeleton,
  weightsAt: (height: number, v: number) => [number, number, number, number],
) {
  const positions = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const indices: number[] = [],
    weights: number[] = []
  const binding = skeleton.bones.length === 2 ? [0, 1, 0, 0] : [0, 1, 2, 3]
  for (let i = 0; i < positions.count; i++) {
    indices.push(...binding)
    weights.push(...weightsAt(positions.getY(i), uv.getY(i)))
  }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  const fabric = new SkinnedMesh(geometry, material)
  fabric.castShadow = fabric.receiveShadow = true
  fabric.frustumCulled = false
  fabric.bind(skeleton, new Matrix4())
  root.add(fabric)
}
