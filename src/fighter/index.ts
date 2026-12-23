import { Bone, Group, Quaternion, type Vector3 } from 'three'
import { vec } from '../model/geometry'
import { cashmere } from '../model/materials'
import { hoodie, pants, sleeve } from './body/clothes'
import { hand } from './body/hands'
import { limb } from './body/limb'
import { trainers } from './body/trainers'
import { sculptFace } from './head/face'
import { glasses } from './head/glasses'
import { groom } from './head/hair'
import { duration, pose, type Attack, type Strike } from './motion'

export function createXiaoPang() {
  const root = new Group()
  const pelvis = new Bone(),
    spine = new Bone(),
    head = new Bone()
  root.add(pelvis, spine)
  spine.add(head)
  const cloth = cashmere(),
    rib = cashmere(true)
  const left = limb(root, spine, 'left arm', 32, 30)
  const right = limb(root, spine, 'right arm', 32, 30)
  const lead = limb(root, pelvis, 'left leg', 45, 44, 11.25)
  const rear = limb(root, pelvis, 'right leg', 45, 44, -11.25)
  for (const arm of [left, right]) sleeve(arm, cloth, rib)
  for (const leg of [lead, rear]) {
    pants(leg, cloth, rib)
    trainers(leg.end)
  }
  hand(left.end, 'left')
  hand(right.end, 'right')
  hoodie(root, spine, pelvis, cloth, rib)
  sculptFace(head)
  groom(head)
  glasses(head)
  left.start.position.set(22, 53, 0)
  right.start.position.set(-22, 53, 0)
  head.position.set(0, 75.6, 6)
  head.scale.setScalar(1.055)

  let time = 0
  let strike: Strike | null = null
  function attack(kind: Attack) {
    if (!strike) strike = { kind, elapsed: 0 }
  }
  function update(seconds: number) {
    time += seconds
    if (strike) {
      strike.elapsed += seconds
      if (strike.elapsed >= duration[strike.kind]) strike = null
    }
    const p = pose(time, strike)
    pelvis.position.copy(p.base)
    pelvis.quaternion.copy(p.pelvis)
    spine.position.copy(p.base)
    spine.quaternion.copy(p.chest)
    spine.position.y += p.breath * 0.49
    head.quaternion.copy(p.chest).invert().multiply(p.head)
    left.reach(p.left.target, p.left.pole, p.left.rotation)
    right.reach(p.right.target, p.right.pole, p.right.rotation)
    lead.reach(vec(19, 9, 29), vec(0.15, 0, 1), new Quaternion().setFromAxisAngle(vec(0, 1, 0), 0.14))
    rear.reach(vec(-20, 9, -27), vec(-0.77, 0, 1), new Quaternion().setFromAxisAngle(vec(0, 1, 0), -0.88))
  }
  update(0)
  return { root, update, attack, headPosition: (target: Vector3) => head.getWorldPosition(target) }
}
