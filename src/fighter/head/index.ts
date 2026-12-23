import { type BufferGeometry, DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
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
  const { map, roughnessMap } = face.material
  if (!map) throw new Error('Missing complexion map')
  map.anisotropy = 4
  face.material = skin(0xffffff)
  face.material.map = map
  // The fitted atlas packs pore height in red and local roughness in green.
  if (roughnessMap) {
    face.material.bumpMap = roughnessMap
    face.material.bumpScale = 0.012
    face.material.roughnessMap = roughnessMap
    face.material.roughness = 1
  }
  face.material.emissiveMap = map
  face.material.emissive.setScalar(0.128)
  const eyes = mesh('Eyes')
  eyes.material = new MeshPhysicalMaterial({
    vertexColors: true,
    color: 0x918c84,
    roughness: 0.58,
    clearcoat: 0.32,
    clearcoatRoughness: 0.19,
    envMapIntensity: 0.32,
  })

  const hair = mesh('Hair')
  hair.castShadow = false
  hair.material = finish(0x504742, 0.91)
  hair.material.vertexColors = true
  hair.material.side = DoubleSide

  const frame = mesh('Frame')
  frame.material = finish(0x171719, 0.66)
  frame.material.side = DoubleSide
  const lenses = mesh('Lenses')
  lenses.material = finish(0x292928, 0.17, 0.19)
  lenses.material.side = DoubleSide
  lenses.material.envMapIntensity = 1.15
  const glasses = new Group()
  scene.add(glasses)
  glasses.attach(frame)
  glasses.attach(lenses)

  return { scene, glasses }
}
