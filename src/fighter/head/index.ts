import { type BufferGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { finish, skin } from '../../model/materials'

export async function loadHead() {
  const response = await fetch('/local-assets/head.glb', { cache: 'no-store' })
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Missing local-assets/head.glb')
  }
  const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')
  return prepareHead(scene)
}

export function prepareHead(scene: Group) {
  function mesh(name: string): Mesh<BufferGeometry, MeshStandardMaterial> {
    const part = scene.getObjectByName(name)
    if (!(part instanceof Mesh) || !(part.material instanceof MeshStandardMaterial))
      throw new Error('Invalid head mesh ' + name)
    part.castShadow = true
    return part
  }

  const face = mesh('Complexion')
  const map = face.material.map
  if (!map) throw new Error('Missing complexion map')
  map.anisotropy = 4
  face.material = skin(0xffffff)
  face.material.map = map
  face.material.roughness = 0.78
  face.material.emissiveMap = map
  face.material.emissive.setScalar(0.15)
  const eyes = mesh('Eyes')
  eyes.material = finish(0x887969, 0.65)
  eyes.material.vertexColors = true

  const hair = mesh('Hair')
  hair.castShadow = false
  hair.material = finish(0x4f4641, 0.88)
  hair.material.vertexColors = true
  hair.material.side = DoubleSide

  const frame = mesh('Frame')
  frame.material = finish(0x19181a, 0.52)
  frame.material.side = DoubleSide
  const lenses = mesh('Lenses')
  lenses.material = finish(0x263344, 0.135, 0.29)
  lenses.material.side = DoubleSide
  lenses.material.envMapIntensity = 2.15
  const glasses = new Group()
  scene.add(glasses)
  glasses.attach(frame)
  glasses.attach(lenses)

  return { scene, glasses }
}
