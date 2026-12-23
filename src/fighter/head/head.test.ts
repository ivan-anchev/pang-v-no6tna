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
  return scene
}

test('rejects a head without its embedded colour texture', () => {
  expect(() => prepareHead(syntheticHead())).toThrow('Missing complexion map')
})

test('removing the glasses leaves the eyes, skin and hair visible', () => {
  const scene = syntheticHead()
  const face = scene.getObjectByName('Complexion')
  if (!(face instanceof Mesh)) throw new Error('Missing test mesh')
  face.material.map = new Texture()
  const { glasses } = prepareHead(scene)
  glasses.visible = false
  const visible: string[] = []
  scene.traverseVisible((part) => {
    if (part instanceof Mesh) visible.push(part.name)
  })
  expect(visible.sort()).toEqual(['Complexion', 'Eyes', 'Hair'])
})
