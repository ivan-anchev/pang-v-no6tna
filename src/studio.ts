import {
  ACESFilmicToneMapping,
  DataTexture,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FloatType,
  Mesh,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  WebGLRenderer,
} from 'three'
import { bell } from './model/geometry'

export function studio() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  scene.environment = lightTent()
  scene.environmentIntensity = 0.46
  const key = new DirectionalLight(0xffe6d3, 2.36)
  key.position.set(-184, 523, 248)
  key.target.position.y = 100
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -145, right: 145, top: 145, bottom: -145, near: 200, far: 860 })
  key.shadow.normalBias = 0.21
  key.shadow.radius = 8
  const rim = new DirectionalLight(0xd0e3ff, 3.1)
  rim.position.set(1, 1, -1.75)
  const floor = new Mesh(
    new PlaneGeometry(4000, 4000),
    new ShadowMaterial({ color: 0x111218, opacity: 0.136 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(key, key.target, rim, floor)
  return { renderer, scene }
}

// Equirectangular HDR studio with strip lights and a bank of large windows.
function lightTent() {
  const w = 512,
    h = 256
  const pixels = new Float32Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h
      const base = 0.15 + 0.39 * v + 0.12 * bell(v - 0.43, 0.04)
      const panel = Math.abs(v - 0.57) < 0.088 && (u * 16) % 1 > 0.047 && (v * 16) % 1 > 0.045
      const key = panel && u > 0.56 && u < 0.94 ? 5.2 : 0
      const strip = panel && (u < 0.035 || Math.abs(u - 0.26) < 0.031 || Math.abs(u - 0.5) < 0.055) ? 2.7 : 0
      const value = base + strip + key
      pixels.set([value * 0.98, value, value * 1.08, 1], (y * w + x) * 4)
    }
  const map = new DataTexture(pixels, w, h, undefined, FloatType)
  map.mapping = EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}
