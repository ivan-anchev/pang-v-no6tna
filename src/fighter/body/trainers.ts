import { DataTexture, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, type Object3D } from 'three'
import { bell, cord, loft, mesh, sides, vec } from '../../model/geometry'
import { finish } from '../../model/materials'

export function trainers(foot: Object3D) {
  contact(foot)
  const upper = finish(0x17181c)
  const laces = finish(0x303036)
  const sole = finish(0xe4e0d9)
  const outline = (p: ReturnType<typeof vec>) => {
    p.x *= 1 - 0.21 * bell(p.z - 1, 5) + 0.13 * bell(p.z - 15, 4)
    p.y += 1.36 * bell(p.z - 21, 4) + 0.39 * bell(p.z + 9, 3)
    return p
  }
  mesh(
    foot,
    sole,
    loft(
      [
        [-9, 0, 0, 6],
        [-9, 5.19, 13.66, 6],
        [-8.58, 6.51, 14.96, 6],
        [-6.6, 6.68, 15.14, 6],
        [-6.17, 6.51, 14.98, 6],
      ],
      outline,
    ),
  )
  mesh(
    foot,
    upper,
    loft(
      [
        [-6.5, 6.6, 15, 6],
        [-4.52, 6.33, 14.66, 6],
        [-2.3, 5.84, 13.69, 5.68],
        [-1, 5.61, 11.86, 4.27],
        [1.81, 5.4, 8.35, 1],
        [4, 5.36, 6.72, -0.6],
        [5, 4.5, 5, -1],
      ],
      outline,
    ),
  )
  for (const s of sides) {
    cord(foot, laces, 0.16, [
      [4.8 * s, -5.7, -2],
      [5 * s, -3.3, 3.8],
      [5.41 * s, -2, 10.2],
      [5.41 * s, -5.9, 14.6],
    ])
    for (let i = 0; i < 5; i++) {
      const y = 1.27 - i * 0.81,
        z = 8.5 + i * 1.52
      cord(foot, laces, 0.22, [
        [s * 3.23, y, z],
        [0, y + 0.73, z + 1.18],
        [-s * 3.2, y - 0.74, z + 1.4],
      ])
    }
  }
}

function contact(foot: Object3D) {
  const size = 64
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / 32 - 1,
      y = Math.floor(i / size) / 32 - 1
    const alpha = bell(x, 0.42) * bell(y, 0.48)
    pixels.set([19, 14, 24, Math.round(alpha * 205)], 4 * i)
  }
  const map = new DataTexture(pixels, size, size)
  map.needsUpdate = true
  map.magFilter = LinearFilter
  const shadow = new Mesh(
    new PlaneGeometry(42, 72),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0, -8.93, 5.1)
  foot.add(shadow)
}
