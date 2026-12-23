import {
  Bone,
  MathUtils,
  Matrix4,
  Quaternion,
  Skeleton,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import { garment } from './garment'
import { vec } from '../../model/geometry'

// A straight bind pose along +Y. The extra joint bisects the bend to preserve
// volume on the outside of elbows and knees even in a tight guard.
export function limb(root: Object3D, parent: Bone, name: string, upper: number, lower: number, hip = 0) {
  const start = new Bone(),
    joint = new Bone(),
    bend = new Bone(),
    end = new Bone()
  start.name = name
  joint.name = name + ' joint'
  end.name = name + ' tip'
  parent.add(start)
  start.add(joint, bend)
  joint.add(end)
  joint.position.y = bend.position.y = upper
  end.position.y = lower
  const waist = new Bone()
  parent.add(waist)
  root.updateMatrixWorld(true)
  const skeleton = new Skeleton([start, bend, joint, waist])
  if (hip) {
    start.position.x = waist.position.x = hip
    waist.rotation.z = Math.PI
  }

  function dress(geometry: BufferGeometry, material: Material) {
    garment(root, geometry, material, skeleton, (y, v) => {
      const delta = y - upper
      const outer = MathUtils.smoothstep(Math.abs(delta), 0, 13)
      const fixed = hip && delta < 0 ? 1 - MathUtils.smoothstep(v, 0, 0.42) : 0
      return delta < 0 ? [outer - fixed, 1 - outer, 0, fixed] : [0, 1 - outer, outer, 0]
    })
  }

  // Solve the two rigid lengths in the plane of the target and pole.
  function reach(target: Vector3, pole: Vector3, rotation: Quaternion) {
    const origin = start.position.clone().applyQuaternion(parent.quaternion).add(parent.position)
    const dir = target.clone().sub(origin)
    const d = Math.min(dir.length(), upper + lower - 0.01)
    dir.normalize()
    const axis = new Vector3().crossVectors(dir, pole).normalize()
    const outward = new Vector3().crossVectors(axis, dir)
    const along = (d * d + upper * upper - lower * lower) / (2 * d)
    const mid = dir
      .clone()
      .multiplyScalar(along)
      .addScaledVector(outward, Math.sqrt(upper * upper - along * along))
    const first = alignment(axis, mid.clone().normalize())
    const last = alignment(axis, dir.multiplyScalar(d).sub(mid).normalize())
    start.quaternion.copy(parent.quaternion).invert().multiply(first)
    joint.quaternion.copy(first).invert().multiply(last)
    bend.quaternion.identity().slerp(joint.quaternion, 0.5)
    end.quaternion.copy(last).invert().multiply(rotation)
  }

  return { start, end, dress, reach, hip }
}

function alignment(axis: Vector3, along: Vector3) {
  const normal = vec(0, 0, 0).crossVectors(axis, along).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(axis, along, normal))
}
