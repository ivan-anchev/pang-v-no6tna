import { Skeleton, DoubleSide, type Vector3, MathUtils, type Bone, type Object3D, type Material } from 'three'
import { bell, cord, grid, loft, mesh, oval, sides, tau, vec } from '../../model/geometry'
import { finish, skin } from '../../model/materials'
import { garment } from './garment'
import type { limb } from './limb'

type Limb = ReturnType<typeof limb>

function drape(p: Vector3, a: number, folds: number) {
  const pleat = 0.37 * Math.sin(7 * a + p.y * 0.076) + 0.23 * Math.sin(4 * a - p.y * 0.15)
  const diagonal = p.y + 3.1 * Math.sin(2 * a + p.y * 0.13) + 1.8 * Math.sin(a * 3 + 1)
  const crease = Math.sin(0.74 * diagonal) + 0.37 * Math.sin(1.34 * diagonal + 2 * a)
  const seam = bell(Math.cos(a), 0.053)
  const depth = pleat + folds * crease + 0.07 * Math.sin(14 * a + p.y * 0.45) - 0.15 * seam
  p.x += Math.sin(a) * depth
  p.z += Math.cos(a) * depth
  return p
}

export function sleeve(arm: Limb, cloth: Material, rib: Material) {
  arm.dress(
    loft(
      [
        [-9, 0, 0, 0],
        [-8, 4.2, 4.1, 0],
        [-5, 7.3, 7.4, 0],
        [1, 9.3, 9.8, 0],
        [8, 9.6, 9.55, 0],
        [16, 8.7, 8.85, 0],
        [24, 8.65, 8.5, 0],
        [30, 8.2, 8.7, 0],
        [34, 8.5, 8.3, 0],
        [39, 8.47, 8.1, 0],
        [46, 7.7, 7.76, 0],
        [53, 6.85, 6.98, 0],
        [55.6, 6.77, 6.68, 0],
        [57, 5, 5, 0],
      ],
      (p, a) => drape(p, a, 0.98 * bell(p.y - 31, 12) + 0.69 * bell(p.y - 53, 5)),
    ),
    cloth,
  )
  arm.dress(
    loft([
      [56, 5.4, 5.4, 0],
      [56.5, 5.55, 5.55, 0],
      [61.3, 4.62, 4.62, 0],
      [62, 4.28, 4.28, 0],
      [61.8, 3.54, 3.54, 0],
    ]),
    rib,
  )
}

export function pants(leg: Limb, cloth: Material, rib: Material) {
  leg.dress(
    loft(
      [
        [-6, 12.8, 15.1, 0],
        [0, 12.8, 15.6, 0],
        [6, 12.96, 15.62, 0],
        [13, 13.14, 14.99, 0],
        [19, 12.93, 13.52, 0],
        [25, 12.2, 12.33, 0],
        [39, 10.5, 11, 0],
        [46, 10.1, 10.4, 0],
        [53, 9.8, 10.65, 0],
        [66, 9.55, 10.2, 0],
        [75, 9.16, 9.53, 0],
        [82, 9.61, 9.59, 0],
        [85, 9.67, 9.06, 0],
        [87, 7.22, 7.5, 0],
      ],
      (p, a) => {
        const folds = 0.75 * bell(p.y - 45, 10) + 1.14 * bell(p.y - 81, 8) + 0.27 * bell(p.y - 16, 9)
        const blend = MathUtils.smoothstep(p.y, -6, 25)
        if (p.y >= 25) return drape(p, a, folds)
        const waist = waistPoint(leg.hip, a)
        // The pocket opening runs from the front hip into the outside seam.
        const side = -Math.sign(leg.hip)
        const line = Math.cos(a) - 0.68 + p.y * 0.033
        const lip = bell(line + 0.056, 0.045) - 1.65 * bell(line, 0.038)
        const pocket = Math.max(0, side * Math.sin(a)) * bell(p.y - 11, 7.8) * lip
        const legPoint = drape(p, a, folds)
        waist.x += side * pocket * 0.52
        legPoint.x += side * pocket * 0.52
        legPoint.y = MathUtils.lerp(waist.y, 25, (p.y + 6) / 31)
        return waist.lerp(legPoint, blend).setY(legPoint.y)
      },
      144,
    ),
    cloth,
  )
  leg.dress(
    loft([
      [85.5, 7.55, 7.6, 0],
      [86.6, 7.9, 7.88, 0],
      [89, 6.7, 6.99, 0],
      [89.6, 6.1, 6.43, 0],
      [89, 5, 5, 0],
    ]),
    rib,
  )
}

// Each leg opens into one half of the same waistband. The inner arcs meet
// along the inseam and remain attached to the pelvis as the knees separate.
function waistPoint(hip: number, a: number) {
  const outward = -Math.sign(hip) * Math.sin(a)
  if (outward > 0) return vec(hip + 24 * Math.sin(a), -6, 17.4 * Math.cos(a))
  return vec(hip, -6 - 19.5 * outward, 17.4 * Math.cos(a))
}

export function hoodie(root: Object3D, spine: Bone, pelvis: Bone, cloth: Material, rib: Material) {
  const knit = loft(
    [
      [-1, 23.9, 17.8, 0],
      [1, 26.4, 20.5, 0.6],
      [4, 27.2, 20.87, 1.2],
      [10, 26.4, 21.13, 1.9],
      [17, 25.7, 21.06, 2.36],
      [26, 24.8, 19.6, 1.58],
      [36, 25.65, 18.55, 0.91],
      [46, 26.36, 17.94, 0.1],
      [52, 26.63, 16.3, -0.6],
      [57, 24.44, 14.4, -1],
      [60, 19.3, 12.89, 0],
      [63, 10, 9, 1],
    ],
    (p, a) => drape(p, a, 1.14 * bell(p.y - 7, 6) + 0.56 * bell(p.y - 34, 18) * Math.sin(a) ** 4),
  )
  garment(root, knit, cloth, new Skeleton([pelvis, spine]), (y) => {
    const chest = MathUtils.smoothstep(y, 2, 42)
    return [1 - chest, chest, 0, 0]
  })
  mesh(
    pelvis,
    rib,
    loft([
      [-4.7, 23.4, 18, 0],
      [-4.3, 25.6, 19.9, 0],
      [0, 25.95, 19.89, 0.33],
      [1.41, 26, 20.2, 0.62],
      [1.8, 25.4, 19.9, 0.73],
    ]),
  )
  mesh(
    spine,
    skin(0xb77b69),
    loft([
      [54, 12, 10, 1],
      [60, 8.38, 8.93, 2.1],
      [65, 7, 8.52, 3.27],
      [73, 6.87, 8.44, 4],
      [76, 6, 6, 3],
    ]),
  )
  hood(spine, cloth)
}

function hood(spine: Object3D, cloth: Material) {
  const lining = finish(0x392c39)
  const hoodShell = grid(100, 50, (u, v) => {
    const a = tau * u,
      h = tau * v
    const front = (1 + Math.cos(a)) / 2
    const fold = 0.87 * Math.sin(3 * h + 5 * a) + 0.61 * Math.cos(4 * a - h)
    const radius = 4.95 + 1.25 * Math.sin(a) ** 2 + fold
    const x = (11.33 + radius * Math.cos(h)) * Math.sin(a)
    const z = (15.85 + radius * Math.cos(h)) * Math.cos(a) - 3.4
    const y = 56.62 + 6 * Math.sin(a) ** 2 + 2 * (1 - front) + Math.sin(h) * (3.7 + 4.1 * (1 - front)) + fold
    return vec(x, y, z)
  })
  cloth.side = DoubleSide
  mesh(spine, cloth, hoodShell)
  oval(spine, lining, [0, 60, -10.52], [13.46, 5.16, 9.17])
  for (const s of sides) {
    oval(spine, finish(0x403640, 0.5, 0.6), [s * 3.92, 57.22, 17.42], [0.68, 0.71, 0.49])
    cord(spine, cloth, 0.31, [
      [s * 3.92, 57.29, 17.42],
      [s * 4.05, 55.55, 17.65],
      [s * 4.82, 50, 18.3],
      [s * 4.6, 44, 19.1],
      [s * 5.25, 39 + s * 1.53, 20.23],
    ])
  }
}
