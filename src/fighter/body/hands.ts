import {
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  type Object3D,
  type Vector3Tuple,
} from 'three'
import { bell, grid, loft, mesh, oval, tau, vec } from '../../model/geometry'
import { finish, skin } from '../../model/materials'

export function hand(wrist: Object3D, side: 'left' | 'right') {
  wrist.name = side + ' hand'
  const palm = new Group()
  wrist.add(palm)
  palm.scale.x = side === 'left' ? 1 : -1
  const flesh = skin(0xbe806a)
  oval(palm, flesh, [0, 0, 0], [3.68, 4.02, 5.3])
  oval(palm, flesh, [0.94, -0.1, 4.45], [2.67, 4.81, 3.8])
  oval(palm, flesh, [-0.93, 1.55, 3.98], [2.45, 3.17, 3.45])
  const z = 8.97
  for (let i = 0; i < 4; i++) {
    const y = 3.04 - 2.02 * i
    const radius = 1.12 - 0.043 * i
    const depth = z + radius + 0.68
    digit(
      palm,
      radius,
      [
        [2.15, y, 5.28],
        [2.05, y, z - 0.47],
        [1.34, y, depth - 0.43],
        [0, y, depth],
        [-1.42, y, depth - 0.38],
        [-1.93, y, z - 0.06],
        [-1.68, y, z - 1.42],
        [-1.5, y, z - 2.36],
      ],
      false,
    )
  }
  digit(
    palm,
    1.34,
    [
      [-1.52, 1.89, 2.64],
      [-2.8, 3.29, 5.44],
      [-3.77, 2.87, 8.59],
      [-3.65, 1.38, 9.98],
      [-3.4, 0.27, 10.43],
    ],
    true,
  )
  if (side === 'left') holder(wrist, z)
}

// Parallel cross sections around the flexed phalanges keep the nail flush
// with each fingertip and taper smoothly at the pad.
function digit(palm: Object3D, radius: number, path: Vector3Tuple[], thumb: boolean) {
  const centre = new CatmullRomCurve3(path.map((p) => vec(...p)))
  const flesh = skin(0xffffff)
  flesh.vertexColors = true
  const colors: number[] = []
  const finger = grid(28, 48, (u, t) => {
    const a = tau * (u - 0.5)
    const tangent = centre.getTangentAt(t)
    const normal = thumb
      ? vec(-1, 0, 0).projectOnPlane(tangent).normalize()
      : vec(0, 1, 0).cross(tangent).normalize()
    const cross = tangent.clone().cross(normal)
    const cap = Math.sqrt(1 - MathUtils.clamp((t - 0.88) / 0.12, 0, 1) ** 2)
    const knuckle = bell(t - 0.45, 0.09) + bell(t - 0.72, 0.085)
    const size = radius * cap * (1.025 - 0.1 * t + 0.07 * knuckle)
    const nail = MathUtils.smoothstep(bell(a, 0.71) * bell(t - 0.854, 0.093), 0.45, 0.68)
    const tone = new Color(0xbe806a).lerp(new Color(0xe4aa9e), nail).multiplyScalar(1 - 0.1 * knuckle)
    colors.push(...tone.toArray())
    return centre
      .getPointAt(t)
      .addScaledVector(normal, size * Math.cos(a))
      .addScaledVector(cross, size * Math.sin(a))
  })
  finger.setAttribute('color', new Float32BufferAttribute(colors, 3))
  mesh(palm, flesh, finger)
}

function holder(wrist: Object3D, z: number) {
  const device = new Group()
  device.name = 'IQOS ILUMA'
  device.position.set(0, 2.54, z)
  wrist.add(device)
  const aluminium = finish(0xd4e1df, 0.26, 0.53)
  const band = finish(0xa98258, 0.31, 0.64)
  mesh(
    device,
    aluminium,
    loft([
      [-5.05, 0, 0, 0],
      [-5.05, 0.59, 0.59, 0],
      [-4.93, 0.71, 0.71, 0],
      [-4.68, 0.725, 0.725, 0],
      [4.5, 0.725, 0.725, 0],
      [4.91, 0.718, 0.718, 0],
      [5.05, 0.64, 0.64, 0],
      [5.05, 0.37, 0.37, 0],
    ]),
  )
  for (const height of [3.9, 4.18, 4.84]) {
    mesh(
      device,
      band,
      loft([
        [height, 0.73, 0.73, 0],
        [height + 0.088, 0.73, 0.73, 0],
      ]),
    )
  }
  oval(device, band, [-0.715, 2.79, 0], [0.058, 0.37, 0.37])
  const stick = mesh(
    device,
    finish(0xfffaf0),
    loft([
      [2.76, 0.363, 0.363, 0],
      [7.2, 0.363, 0.363, 0],
      [7.29, 0.35, 0.35, 0],
      [7.29, 0, 0, 0],
    ]),
  )
  stick.name = 'TEREA'
  mesh(
    device,
    finish(0x9ca39c),
    loft([
      [5.53, 0.365, 0.365, 0],
      [5.67, 0.365, 0.365, 0],
    ]),
  )
}
