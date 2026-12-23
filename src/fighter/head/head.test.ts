import { Group, Mesh, MeshStandardMaterial, Texture } from 'three'
import { expect, test } from 'vitest'
import { prepareHead } from '.'

function syntheticHead() {
  const scene = new Group()
  for (const name of ['Complexion', 'Frame', 'Lenses', 'Eyes', 'Hair']) {
    const part = new Mesh(undefined, new MeshStandardMaterial())
    part.name = name
    scene.add(part)
  }
  const face = scene.getObjectByName('Complexion')
  if (!(face instanceof Mesh)) throw new Error('Missing test mesh')
  return { scene, face }
}

test('rejects a head without its embedded colour texture', () => {
  expect(() => prepareHead(syntheticHead().scene)).toThrow('Missing complexion map')
})

test('the prepared skin keeps its fitted colour, pore height and roughness', () => {
  const { scene, face } = syntheticHead()
  const colour = new Texture()
  const detail = new Texture()
  face.material.map = colour
  face.material.roughnessMap = detail
  prepareHead(scene)
  expect(face.material.map).toBe(colour)
  expect(face.material.bumpMap).toBe(detail)
  expect(face.material.roughnessMap).toBe(detail)
})

test('removing the glasses leaves the eyes, skin and hair visible', () => {
  const { scene, face } = syntheticHead()
  face.material.map = new Texture()
  const { glasses } = prepareHead(scene)
  glasses.visible = false
  const visible: string[] = []
  scene.traverseVisible((part) => {
    if (part instanceof Mesh) visible.push(part.name)
  })
  expect(visible.sort()).toEqual(['Complexion', 'Eyes', 'Hair'])
})
