import { CatmullRomCurve3, DoubleSide, type Object3D } from 'three'
import { cord, grid, mesh, oval, sides, vec } from '../../model/geometry'
import { finish } from '../../model/materials'

export function glasses(head: Object3D) {
  const acetate = finish(0x121217, 0.24, 0.18)
  const glass = finish(0x192331, 0.086, 0.57)
  glass.envMapIntensity = 1.94
  glass.side = acetate.side = DoubleSide
  const rim = new CatmullRomCurve3(
    [
      vec(0.94, 1.52, 0),
      vec(3.2, 2, 0),
      vec(6.5, 1.99, 0),
      vec(7.7, 1.5, 0),
      vec(7.71, 0.15, 0),
      vec(7.04, -1.92, 0),
      vec(6.22, -2.36, 0),
      vec(3.6, -2.47, 0),
      vec(2, -2.05, 0),
      vec(1.05, -0.23, 0),
    ],
    true,
  )
  for (const s of sides) {
    const point = (u: number, scale: number, dz: number) => {
      const p = rim.getPoint(u)
      const x = 4.4 + (p.x - 4.4) * scale
      return vec(s * x, p.y * scale, 11.02 - 0.037 * x * x + dz)
    }
    mesh(
      head,
      glass,
      grid(64, 14, (u, v) => point(u, v, 0.36 * (1 - v * v))),
    )
    mesh(
      head,
      acetate,
      grid(64, 16, (u, v) =>
        point(u, 1.064 + 0.078 * Math.cos(2 * Math.PI * v), 0.29 * Math.sin(2 * Math.PI * v)),
      ),
    )
    cord(head, acetate, 0.194, [
      [s * 7.8, 1.48, 8.8],
      [s * 8.01, 1.46, 7.96],
      [s * 7.94, 1.23, 2.1],
      [s * 7.85, 0.96, -0.93],
      [s * 7.71, -0.78, -3.93],
    ])
    oval(head, acetate, [s * 7.8, 1.35, 8.4], [0.44, 0.49, 0.94])
    oval(head, finish(0xb4a799, 0.3, 1), [s * 8.2, 1.36, 8.47], [0.06, 0.07, 0.25])
  }
  cord(head, acetate, 0.34, [
    [-1.42, 1.5, 10.96],
    [0, 1.37, 11.01],
    [1.42, 1.5, 10.96],
  ])
}
