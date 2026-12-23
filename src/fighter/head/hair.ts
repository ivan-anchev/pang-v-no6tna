import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  type Object3D,
  type Vector3,
} from 'three'
import { bell, grid, mesh, oval, sides, tau, vec } from '../../model/geometry'
import { finish, randomSequence } from '../../model/materials'
import { facePoint, growth } from './face'

// Tapered ribbons share one draw call. Vary their orientation to break up the silhouette.
export function groom(head: Object3D) {
  const random = randomSequence(966)
  const positions: number[] = [],
    colors: number[] = [],
    faces: number[] = []
  function strand(guide: Vector3[], radius: number, light: number) {
    const color = new Color(0x3e2d27).multiplyScalar(light)
    const axis = vec(random() - 0.5, random() - 0.5, random() - 0.5).normalize()
    for (const [i, p] of guide.entries()) {
      const t = i / (guide.length - 1)
      const width = radius * (1 - 0.94 * t * t) * (i === 0 ? 0.36 : 1)
      const n = positions.length / 3
      for (const sign of sides) {
        positions.push(p.x + sign * width * axis.x, p.y + sign * width * axis.y, p.z + sign * width * axis.z)
        colors.push(...color.toArray())
      }
      if (i) faces.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  }

  const roots = finish(0x291e1a)
  combHair()
  tieBun()
  beard()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const hairMaterial = finish(0xffffff, 0.77)
  hairMaterial.vertexColors = true
  hairMaterial.side = DoubleSide
  mesh(head, hairMaterial, geometry).castShadow = false

  function combHair() {
    mesh(
      head,
      roots,
      grid(144, 54, (u, v) => {
        const a = (u - 0.5) * tau
        return scalp(a, hairline(Math.abs(a)) * (1 - v) + v * 13, -0.21 * Math.exp(-32 * v))
      }),
    )
    for (const s of sides) {
      for (let i = 0; i < 1750; i++) {
        const start = random() * 2.49
        const lift = random() ** 10
        const hair: Vector3[] = []
        const root = hairline(start) - random() ** 3 * 0.56
        const latitude = Math.asin((root - 2) / 11)
        const longitude = Math.atan2(Math.sin(latitude), Math.cos(latitude) * Math.cos(start))
        const side = Math.sin(start) * Math.cos(latitude)
        for (let j = 0; j <= 19; j++) {
          const t = j / 19
          const phi = longitude + (Math.PI + 0.32 - longitude) * t
          const x = side * (1 - t ** 3)
          const r = Math.sqrt(1 - x * x)
          const blend = Math.min(1, Math.max(0, (start - 0.64) / 0.52))
          const a = (1 - blend) * Math.atan2(x, r * Math.cos(phi)) + blend * (start + (Math.PI - start) * t)
          const y =
            (1 - blend) * (2 + 11 * r * Math.sin(phi)) +
            blend * (root * (1 - t) - 1.6 * t + (8.8 - 2.95 * start) * Math.sin(t * Math.PI))
          const height =
            -0.23 * Math.exp(-34 * t) +
            0.1 +
            Math.sin(Math.PI * t) * (lift * 0.73 + 0.16 + 0.08 * Math.sin(16 * a))
          hair.push(scalp(s * a, y, height))
        }
        strand(hair, 0.009 + random() * 0.027, 0.12 + random() ** 4 * 0.86)
      }
      for (let i = 0; i < 500; i++) {
        const t = random(),
          x = 1.23 + t * 4.82
        const y = 1.29 + 0.6 * Math.sin(t * 3.1) + random() * 0.57
        const p = facePoint(s * Math.asin(x / 7.5), y)
        strand(
          [
            p,
            p.clone().add(vec(s * 0.27, 0.15, 0.21)),
            p.clone().add(vec(s * 0.7, 0.15 - t * 0.4, -t * 0.42)),
          ],
          0.037,
          random(),
        )
      }
    }
  }
  function tieBun() {
    oval(head, roots, [0, -1.55, -13.21], [3.58, 3.54, 3.79])
    oval(head, finish(0x191419), [0, -1.35, -11.15], [3.78, 3.71, 0.85])
    for (let i = 0; i < 680; i++) {
      const phase = tau * random(),
        r = 3.14 + 1.23 * random() ** 3
      const hair: Vector3[] = []
      for (let j = 0; j <= 18; j++) {
        const t = j / 18,
          a = phase + t * 4
        const size = r * (0.6 + 0.4 * Math.sin(t * 4.2))
        hair.push(vec(size * Math.sin(a), size * Math.cos(a) - 1.8, -11.3 - t * 5.77))
      }
      strand(hair, 0.068, 0.18 + random() * 0.65)
    }
    for (let i = 0; i < 100; i++) {
      const s = i % 2 ? 1 : -1
      const x = s * (1 + random() * 2.2),
        drop = random() * 4
      const loose = new CatmullRomCurve3([
        vec(x, 0, -12.2),
        vec(x * 1.54, -1, -13.51),
        vec(x * 1.52, -2 - drop * 0.3, -16.73 - random()),
        vec(x * 1.31, -3 - drop, -17.4),
        vec(x, -4 - drop, -16.5 + random()),
      ])
      strand(loose.getPoints(14), 0.019, random())
    }

    for (let i = 0; i < 200; i++) {
      const s = i % 2 ? 1 : -1
      const a = 0.25 + random() * 1.23
      const root = hairline(a) + 0.33
      const length = random() * 0.94
      const hair: Vector3[] = []
      for (let j = 0; j <= 16; j++) {
        const t = j / 16
        const y = root + Math.sin(t * 3.1) * (2.2 + length) - t * t * 2.7
        hair.push(
          scalp(
            s * (a + t * (0.6 + length)),
            y,
            Math.sin(Math.PI * t) * (0.33 + length + 0.27 * Math.cos(12 * t)),
          ),
        )
      }
      strand(hair, 0.014, random() * 1.31)
    }
  }
  function beard() {
    for (let i = 0; i < 34000; i++) {
      const angle = (random() - 0.5) * 3.81,
        y = -12.97 + random() * 13.8
      const a = Math.abs(angle),
        p = facePoint(angle, y)
      const x = Math.abs(p.x)
      const density = growth(a, x, y)
      if (random() > density || (x < 3.19 && Math.abs(y + 7.3 - 0.038 * x * x) < 0.89 * (1 - (x / 3.2) ** 2)))
        continue
      const length = (0.11 + random() * 0.4) * density
      const out = vec(Math.sin(angle), 0, Math.cos(angle))
      const fall = vec((random() - 0.5) * 0.51 + Math.sign(angle) * bell(y + 6, 1) * 0.41, -length, 0)
      const middle = p
        .clone()
        .addScaledVector(out, length * 0.56)
        .addScaledVector(fall, 0.5)
      const tip = p
        .clone()
        .addScaledVector(out, length * 0.71)
        .add(fall)
      strand([p, middle, tip], 0.009 + random() * 0.016, random() < 0.026 ? 4 : 0.19 + random() * 0.52)
    }
  }
}

function hairline(a: number) {
  return (
    7.95 +
    0.52 * bell(a - 0.57, 0.25) +
    0.094 * Math.cos(23 * a) +
    0.092 * Math.sin(16 * a) -
    5.9 / (1 + Math.exp(-12 * (a - 1.03))) -
    7.7 / (1 + Math.exp(-6 * (a - 1.9)))
  )
}

function scalp(angle: number, y: number, lift: number) {
  const p = facePoint(angle, y)
  const normal = vec(p.x, y - 2, p.z + 1).normalize()
  return p.addScaledVector(normal, lift + 0.16)
}
