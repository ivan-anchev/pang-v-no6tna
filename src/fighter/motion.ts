import { Euler, MathUtils, Quaternion } from 'three'
import { tau, vec } from '../model/geometry'

export type Attack = 'light' | 'heavy'
export const duration = { light: 0.48, heavy: 1.24 }
export type Strike = { kind: Attack; elapsed: number }

const step = MathUtils.smoothstep
const rotation = (pitch: number, yaw: number, roll = 0) =>
  new Quaternion().setFromEuler(new Euler(pitch, yaw, roll))

function phases(strike: Strike | null) {
  const quick = strike?.kind === 'light' ? strike.elapsed : 0
  const t = strike?.kind === 'heavy' ? strike.elapsed : 0
  return {
    straight: step(quick, 0, 0.17) - step(quick, 0.21, duration.light),
    draw: step(t, 0, 0.4) - step(t, 0.43, 0.66),
    swing: step(t, 0.4, 0.67) - step(t, 0.77, duration.heavy),
    arc: step(t, 0.38, 0.55) - step(t, 0.55, 0.72),
    follow: step(t, 0.68, 0.89) - step(t, 0.89, duration.heavy),
  }
}

export function pose(time: number, strike: Strike | null) {
  const { straight, draw, swing, arc, follow } = phases(strike)
  const breath = Math.sin((tau * time) / 3.6),
    shift = Math.sin((tau * time) / 1.8)
  const lean = 0.1 + 0.013 * breath + 0.065 * straight + 0.34 * swing - 0.084 * draw
  const yaw = -0.42 + 0.033 * shift + 0.79 * straight - 0.56 * draw + 1.12 * swing
  const base = vec(
    1.7 * shift + 4 * swing,
    89 + 0.8 * breath - 4.1 * swing - 1.42 * draw,
    1.53 * shift + 4 * straight + 9 * swing - 4 * draw,
  )
  const chest = rotation(lean, yaw, -0.032 - 0.15 * swing + 0.07 * draw)
  const guard = base
    .clone()
    .add(
      vec(
        12.5 + 12 * swing,
        51 + breath * 1.52 - 2 * swing,
        46 + shift * 1.8 - 7 * straight - 7 * swing - 5 * draw,
      ),
    )
  const fist = base.clone().add(vec(-17, 41 + breath * 1.77, 23 + shift * 1.34))
  fist.lerp(base.clone().add(vec(-10, 52, 77)), straight)
  fist.lerp(base.clone().add(vec(-52, 47, -25)), draw)
  fist.lerp(base.clone().add(vec(-9, 41, 92)), swing)
  fist.add(vec(-23 * arc, 25 * arc - 3 * follow, 9 * arc - 7 * follow))
  return {
    base,
    chest,
    breath,
    pelvis: rotation(0, -0.53 + 0.22 * straight + 0.48 * swing - 0.21 * draw),
    head: rotation(0.13 + 0.02 * shift + 0.28 * swing, -0.095 + 0.08 * swing, -0.03 - 0.14 * swing),
    right: {
      target: fist,
      pole: vec(-0.49 - draw - arc, -1 + 1.47 * draw + 2 * swing + arc - 0.18 * follow, -0.6 - 0.28 * draw),
      rotation: rotation(
        -0.79 + 0.73 * straight + 1.12 * swing + 1.05 * draw + 0.54 * follow,
        0.3 + 0.22 * draw,
        -0.33 - 1.12 * (straight + swing) - 0.96 * draw,
      ),
    },
    left: {
      target: guard,
      pole: vec(0.48, -1, -0.21),
      rotation: rotation(-0.42 + 0.034 * shift, -0.31, 0.05),
    },
  }
}
