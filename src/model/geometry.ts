import { CatmullRom } from 'three/src/extras/core/Interpolations.js'
import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Mesh,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Material,
  type Object3D,
  type Vector3Tuple,
} from 'three'

export const tau = 2 * Math.PI
export const sides = [-1, 1] as const
export const bell = (distance: number, width: number) => Math.exp(-((distance / width) ** 2))
export const vec = (x: number, y: number, z: number) => new Vector3(x, y, z)

export function mesh(parent: Object3D, material: Material, geometry: BufferGeometry) {
  const part = new Mesh(geometry, material)
  part.castShadow = part.receiveShadow = true
  parent.add(part)
  return part
}

export function oval(parent: Object3D, material: Material, at: Vector3Tuple, radii: Vector3Tuple) {
  const part = mesh(parent, material, new SphereGeometry(1, 32, 24))
  part.position.set(...at)
  part.scale.set(...radii)
  return part
}

export function cord(parent: Object3D, material: Material, radius: number, points: Vector3Tuple[]) {
  const curve = new CatmullRomCurve3(points.map((point) => vec(...point)))
  return mesh(parent, material, new TubeGeometry(curve, points.length * 5, radius, 16))
}

// Sample a surface in UV order. Closed rings share normals across the UV seam.
export function grid(columns: number, rows: number, point: (u: number, v: number) => Vector3, closed = true) {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const uv: number[] = []
  const faces: number[] = []
  const stride = columns + 1
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns,
        v = j / rows
      positions.push(...point(u, v).toArray())
      uv.push(u, v)
      if (i < columns && j < rows) {
        const a = i + stride * j,
          b = a + stride
        faces.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  if (closed) {
    const normal = geometry.getAttribute('normal')
    for (let j = 0; j <= rows; j++) {
      const a = j * stride,
        b = a + columns
      const n = new Vector3().fromBufferAttribute(normal, a)
      n.add(new Vector3().fromBufferAttribute(normal, b)).normalize()
      normal.setXYZ(a, n.x, n.y, n.z)
      normal.setXYZ(b, n.x, n.y, n.z)
    }
  }
  return geometry
}

// Height, half width, depth radius and forward offset, in centimetres.
export type Section = [height: number, width: number, depth: number, offset: number]

export function profile(sections: Section[]) {
  return (v: number) => {
    const t = v * (sections.length - 1)
    const i = Math.floor(t)
    const a = sections[Math.max(0, i - 1)],
      b = sections[i]
    const c = sections[Math.min(i + 1, sections.length - 1)],
      d = sections[Math.min(i + 2, sections.length - 1)]
    const interpolate = (k: number) => CatmullRom(t - i, a[k], b[k], c[k], d[k])
    return { y: interpolate(0), width: interpolate(1), depth: interpolate(2), offset: interpolate(3) }
  }
}

export function loft(sections: Section[], deform = (p: Vector3, _angle: number) => p, columns = 64) {
  const section = profile(sections)
  return grid(columns, (sections.length - 1) * 5, (u, v) => {
    const { y, width, depth, offset } = section(v)
    const a = tau * u
    return deform(vec(width * Math.sin(a), y, depth * Math.cos(a) + offset), a)
  })
}
