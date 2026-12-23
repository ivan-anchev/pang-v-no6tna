import { Bone, Group, Object3D, Vector3 } from 'three'
import { beforeEach, expect, test } from 'vitest'
import { createXiaoPang } from './index'

let fighter: ReturnType<typeof createXiaoPang>
beforeEach(() => {
  fighter = createXiaoPang(new Group())
})

function part(name: string) {
  const node = fighter.root.getObjectByName(name)
  if (!node) throw new Error('Missing ' + name)
  return node
}

function position(node: Object3D) {
  return node.getWorldPosition(new Vector3())
}

function checkGuard() {
  const right = position(part('right hand')),
    left = position(part('left hand'))
  expect(left.z).toBeGreaterThan(right.z + 10)
  expect(left.y).toBeGreaterThan(130)
  expect(right.y).toBeGreaterThan(120)
  expect(position(part('left leg tip')).z).toBeGreaterThan(position(part('right leg tip')).z)
}

test('guard shifts weight and repeats smoothly', () => {
  checkGuard()
  const fist = part('right hand')
  const start = position(fist)
  fighter.update(0.45)
  expect(position(fist).distanceTo(start)).toBeGreaterThan(1)
  fighter.update(3.14)
  expect(position(fist).distanceTo(start)).toBeLessThan(0.2)
  fighter.update(0.01)
  expect(position(fist).distanceTo(start)).toBeLessThan(0.001)
})

test.each(['light', 'heavy'] as const)(
  '%s keeps feet planted and the holder rigidly gripped throughout',
  (kind) => {
    const hand = part('left hand'),
      device = part('IQOS ILUMA'),
      stick = part('TEREA')
    expect(hand).toBeInstanceOf(Bone)
    const grip = hand.worldToLocal(position(device))
    const inserted = hand.worldToLocal(position(stick))
    const feet = [part('left leg tip'), part('right leg tip')]
    const planted = feet.map(position)
    for (const start of [0, 0.22, 0.6, 0.91, 1.35]) {
      fighter.update(start)
      fighter.attack(kind)
      for (let i = 0; i < 150; i++) {
        fighter.update(0.01)
        for (const [index, foot] of feet.entries())
          expect(position(foot).distanceTo(planted[index])).toBeLessThan(0.01)
        expect(hand.worldToLocal(position(device)).distanceTo(grip)).toBeLessThan(0.001)
        expect(hand.worldToLocal(position(stick)).distanceTo(inserted)).toBeLessThan(0.001)
      }
      checkGuard()
    }
  },
)

test('the straight right lands quickly and resets before the overhand would land', () => {
  fighter.attack('light')
  fighter.update(0.18)
  expect(position(part('right hand')).z).toBeGreaterThan(73)
  fighter.update(0.32)
  checkGuard()
})

test('the overhand draws back, arcs above the guard, extends and recovers', () => {
  const fist = part('right hand'),
    elbow = part('right arm joint')
  fighter.attack('heavy')
  fighter.update(0.4)
  expect(position(fist).z).toBeLessThan(-14)
  expect(position(elbow).y).toBeGreaterThan(140)
  fighter.update(0.15)
  expect(position(fist).y).toBeGreaterThan(150)
  fighter.update(0.15)
  expect(position(fist).z).toBeGreaterThan(91)
  fighter.update(0.6)
  checkGuard()
})
