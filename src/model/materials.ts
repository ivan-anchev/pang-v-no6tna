import {
  Color, DataTexture, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping,
  LinearFilter, LinearMipmapLinearFilter, ShaderChunk
} from 'three'
import {tau} from './geometry'

export function randomSequence(seed: number) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}

function relief(sample: (x: number, y: number, grain: number) => number) {
  const size = 256
  const pixels = new Uint8Array(size*size*4)
  const random = randomSequence(158)
  for (let i=0; i<size*size; i++) {
    const value = Math.round(255*sample(i%size, Math.floor(i/size), random()))
    pixels.set([value,value,value,255], 4*i)
  }
  const texture = new DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

export function skin(color: number) {
  const pores = relief((_x,_y,n) => 0.9-0.65*n**5)
  pores.repeat.set(3,2)
  const material = new MeshStandardMaterial({color, roughness:0.54, bumpMap:pores, bumpScale:0.013})
  // Approximate dermal scatter by wrapping a warm diffuse lobe across the terminator.
  material.onBeforeCompile = shader => {
    const lighting = ShaderChunk.lights_physical_pars_fragment.replace(
      'vec3 irradiance = dotNL * directLight.color;',
      `float wrap = max(0., dot(geometryNormal, directLight.direction) + .42) / 1.42;
      vec3 irradiance = mix(vec3(dotNL), vec3(wrap), vec3(.52,.22,.12)) * directLight.color;`
    )
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',lighting)
  }
  return material
}

export function cashmere(ribbed = false) {
  const knit = relief((x,y,n) => {
    const thread = Math.cos(tau*(x + 1.2*Math.sin(tau*y/8))/8)
    return 0.79+0.13*thread+0.16*(n-0.5)
  })
  knit.repeat.set(ribbed?6:11,ribbed?0.25:7)
  const fabric = new MeshPhysicalMaterial({
    color:ribbed?0x624955:0x735762, roughness:0.96, sheen:0.75,
    sheenColor:new Color(0xb393a3), sheenRoughness:0.91,
    bumpMap:knit, bumpScale:ribbed?0.08:0.038, map:knit
  })
  return fabric
}

export function finish(color:number, roughness=0.72, metalness=0) {
  return new MeshStandardMaterial({color,roughness,metalness})
}
