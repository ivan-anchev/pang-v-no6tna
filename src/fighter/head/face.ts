import { Color, Float32BufferAttribute, DoubleSide, type Object3D } from 'three'
import { bell, cord, grid, mesh, oval, profile, sides, tau, vec } from '../../model/geometry'
import { finish, randomSequence, skin } from '../../model/materials'

// Equal 1 cm slices from chin to crown, centred at eye level.
const skull = profile([
  [-13, 0.2, 0.3, 5],
  [-12, 3.8, 4, 4.7],
  [-11, 4.9, 5.7, 3.8],
  [-10, 5.8, 6.6, 3],
  [-9, 6.4, 7.3, 2.1],
  [-8, 6.8, 8.2, 1.3],
  [-7, 7.1, 8.9, 0.7],
  [-6, 7.35, 9.3, 0.3],
  [-5, 7.55, 9.65, 0],
  [-4, 7.7, 9.9, -0.4],
  [-3, 7.75, 10, -0.7],
  [-2, 7.7, 10, -0.95],
  [-1, 7.55, 10.05, -1.2],
  [0, 7.4, 10.05, -1.33],
  [1, 7.45, 10.4, -1.26],
  [2, 7.53, 10.55, -1.23],
  [3, 7.6, 10.55, -1.21],
  [4, 7.65, 10.42, -1.2],
  [5, 7.6, 10.22, -1.22],
  [6, 7.45, 9.94, -1.25],
  [7, 7.22, 9.6, -1.34],
  [8, 6.91, 9, -1.55],
  [9, 6.42, 8.3, -1.8],
  [10, 5.63, 7.3, -2],
  [11, 4.45, 5.84, -2.16],
  [12, 2.76, 3.68, -2.15],
  [13, 0, 0, -2],
])

export function facePoint(angle: number, y: number) {
  const { width, depth, offset } = skull((y + 13) / 26)
  if (y > 11) y = 13 - (13 - y) ** 2 / 2
  const x = width * Math.sin(angle),
    c = Math.cos(angle)
  if (c <= 0) return vec(x, y, offset + depth * c)
  const z = offset + depth * c ** 0.72
  return vec(x, y, z + c * c * features(Math.abs(x), y))
}

function features(x: number, y: number) {
  const ridge = (cx: number, cy: number, w: number, h: number) => bell(x - cx, w) * bell(y - cy, h)
  const orbit = 0.62 * ridge(3, 1.5 - 0.09 * x, 2.1, 0.72) - 0.96 * ridge(3.35, 0, 2.2, 1.24)
  const cheek = 1.42 * ridge(4.5, -3.35, 2.75, 2.35) + 0.4 * ridge(5, -6, 2.1, 2.3)
  const smile = -0.46 * ridge(2.07 - 0.57 * (y + 4.4), -5.73, 0.27, 1.55)
  const muzzle = 0.76 * ridge(0, -6.69, 3.36, 1.46) - 0.23 * ridge(0, -5.7, 0.39, 0.85)
  const chin = 0.56 * ridge(0, -10.72, 2.7, 1.22) - 0.37 * ridge(0, -8.69, 2.05, 0.51)
  const bridge = (1.55 - 0.32 * y) * bell(x, 0.88 + 0.07 * Math.abs(y)) * bell(y + 1.3, 3.07)
  const tip = 1.81 * ridge(0, -4.14, 1.36, 1.1) + 0.79 * ridge(0, -4.69, 0.72, 0.62)
  const wings = 1.82 * ridge(1.55, -4.18, 0.71, 0.66) - 0.56 * ridge(1.28, -4.58, 0.53, 0.24)
  const crease = -0.045 * ridge(0, 4.17 + 0.1 * Math.cos(x * 1.6), 4.4, 0.064)
  return orbit + cheek + smile + muzzle + chin + bridge + tip + wings + crease
}

export function sculptFace(head: Object3D) {
  const material = skin(0xffffff)
  material.vertexColors = true
  const colors: number[] = []
  const random = randomSequence(38)
  const face = grid(256, 210, (u, v) => {
    const p = facePoint(tau * u, 26 * v - 13)
    const x = Math.abs(p.x),
      y = p.y
    const flush = bell(x - 4, 2.6) * bell(y + 3, 2.2) + bell(x, 2) * bell(y + 4, 1.4)
    const occlusion = bell(y, 2.3) * bell(x - 3, 2.5) + 0.52 * bell(y + 4.9, 0.45) * bell(x, 2)
    const tone = new Color(0xca917f).lerp(new Color(0xb35e56), flush * 0.68)
    tone.multiplyScalar(
      (0.86 + random() * 0.21 + 0.042 * Math.cos(p.x * 4 + y) * Math.sin(y * 2)) * (1 - 0.48 * occlusion),
    )
    const beard = growth(2 * Math.PI * Math.min(u, 1 - u), x, y)
    tone.lerp(new Color(0x231914), Math.min(0.96, beard * (0.78 + random() * 0.49)))
    colors.push(...tone.toArray())
    return p
  })
  face.setAttribute('color', new Float32BufferAttribute(colors, 3))
  mesh(head, material, face)
  lips(head)
  for (const s of sides) {
    oval(head, finish(0x411e19), [s * 1.34, -4.59, 10.86], [0.48, 0.16, 0.28]).rotation.z = s * 0.19
    oval(head, finish(0xe0c6b5), [s * 3.1, -0.12, 6.91], [1.36, 0.49, 1.05])
    oval(head, finish(0x40271e), [s * 3.1, -0.12, 7.87], [0.46, 0.45, 0.11])
    const lid = skin(0xb77b66)
    for (const sign of sides) {
      cord(head, lid, 0.215, [
        [s * 1.72, -0.23, 7.96],
        [s * 3, -0.12 + sign * 0.43, 7.86],
        [s * 4.68, -0.05, 6.91],
      ])
    }
    ear(head, s)
  }
}

export function growth(a: number, x: number, y: number) {
  const jaw =
    0.94 * bell(y + 10.7, 3.42) + 0.85 * bell(a - 1.42, 0.28) + 0.52 * bell(y + 7.86 - 4.9 * (a - 0.7), 1.81)
  const moustache = bell(y + 5.73 + 0.16 * x, 0.87) * bell(x, 3.87)
  const patch = bell(y + 8.76, 0.74) * bell(x, 1.22)
  const mouth = bell(y + 7.38 - 0.046 * x * x, 1.48) * bell(x, 2.9)
  return Math.min(1, jaw * (1 - mouth) + 1.29 * moustache + patch) * Math.min(1, Math.max(0, 2.1 - a) * 3)
}

function lips(head: Object3D) {
  const enamel = finish(0xb29c86)
  mesh(
    head,
    enamel,
    grid(
      115,
      6,
      (u, v) => {
        const x = (u - 0.5) * 4.69
        const groove = bell(Math.sin(x * 3.48), 0.14)
        const y = -7.45 + 0.07 * x * x + 0.04 * x + v * 0.51 + groove * 0.077
        const p = facePoint(Math.asin(x / skull((y + 13) / 26).width), y)
        p.z += 0.12 - 0.065 * groove - 0.014 * x * x
        return p
      },
      false,
    ),
  )
  for (const sign of sides) {
    const lip = skin(sign === 1 ? 0x955852 : 0xb26b67)
    lip.side = DoubleSide
    mesh(
      head,
      lip,
      grid(
        92,
        14,
        (u, t) => {
          const x = 2 * u - 1
          const line = -7.3 + 0.47 * x * x + 0.13 * x
          const taper = 1 - x ** 2
          const bow = 0.47 + 0.15 * bell(Math.abs(x) - 0.28, 0.18)
          const y = line + sign * (taper * (0.29 + t * (sign === 1 ? bow : 0.76)))
          const p = facePoint(Math.asin((x * 3.26) / skull((y + 13) / 26).width), y)
          p.z += taper * (0.18 + 0.15 * Math.sin(t * 3.52) - 0.22 * t * t) - 0.05
          return p
        },
        false,
      ),
    )
  }
  mesh(
    head,
    finish(0x391c20),
    grid(
      64,
      2,
      (u, v) => {
        const x = 2 * u - 1
        const y = -7.3 + 0.47 * x * x + 0.13 * x + (v - 0.5) * 0.72 * (1 - x * x)
        const p = facePoint(Math.asin((x * 3.26) / skull((y + 13) / 26).width), y)
        p.z += 0.035 * (1 - x * x)
        return p
      },
      false,
    ),
  )
}

function ear(head: Object3D, s: number) {
  const flesh = skin(0xc28976)
  oval(head, flesh, [7.52 * s, -1.95, -0.7], [1.05, 3.05, 1.8]).rotation.x = 0.26
  oval(head, skin(0x9b6559), [8.31 * s, -1.67, -0.77], [0.3, 1.98, 1.28]).rotation.x = 0.24
  cord(head, flesh, 0.32, [
    [8 * s, -3.9, -0.37],
    [8.49 * s, -2.7, -1.54],
    [8.56 * s, -0.32, -2.39],
    [8.3 * s, 1, -1.8],
    [7.99 * s, 1.05, -0.56],
    [7.86 * s, 0.4, 0.66],
    [8.21 * s, -0.66, 0.22],
  ])
  cord(head, flesh, 0.24, [
    [8.26 * s, -3, -0.9],
    [8.64 * s, -2.11, -1.38],
    [8.61 * s, -1.27, -1.04],
    [8.55 * s, -0.37, -0.15],
  ])
  oval(head, flesh, [8.25 * s, -2, 0.53], [0.45, 0.71, 0.55])
}
