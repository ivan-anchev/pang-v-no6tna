import { Color, DoubleSide, MeshPhysicalMaterial, type Texture } from 'three';
import { DIRECT_LIGHTING, REST_FRAGMENT_PARS, REST_VERTEX_MAIN, REST_VERTEX_PARS, patchShader } from './patch';
import { SLEEVE_LEAN } from '../outfit/patterns';
import { KNIT } from './textures';

/** Dusty mauve-brown, between purple and brown. */
const CASHMERE_COLOUR = new Color(0x665359);
const FUZZ_COLOUR = new Color(0xbea5a3);

/** Matte knit wool: no shine, light wrapping softly round folds, and a halo of fibre at grazing angles. */
export function createCashmereMaterial(knit: Texture): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({
    color: CASHMERE_COLOUR, roughness: 1, metalness: 0, specularIntensity: 0.25, side: DoubleSide, vertexColors: true,
  });
  patchShader(material, 'cashmere', {
    uniforms: { knit: { value: knit }, fuzzColour: { value: FUZZ_COLOUR } },
    vertexPars: `${REST_VERTEX_PARS}
      attribute vec4 aCloth;
      attribute vec3 aFinish;
      attribute vec2 aRib;
      attribute vec2 aZip;
      varying vec3 vFinish;
      varying vec2 vRib;
      varying vec2 vZip;
      varying float vGrain;`,
    vertexMain: `${REST_VERTEX_MAIN}
      vRest = aCloth.xyz;
      vGrain = aCloth.w;
      vFinish = aFinish;
      vRib = aRib;
      vZip = aZip;`,
    fragmentPars: `${REST_FRAGMENT_PARS}
      uniform sampler2D knit;
      uniform vec3 fuzzColour;
      varying vec3 vFinish; // signed distance to a seam, rib, inside the garment. vColor.a holds the depth in a fold.
      varying vec2 vRib;
      varying vec2 vZip; // distance across from the middle of the zip, distance into the opening above it
      varying float vGrain;
      float zipTooth;
      float zipTape;
      float fuzz;
      float clothNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec4 a = vec4(i.xy, i.xy + 1.0);
        vec2 z = vec2(i.z, i.z + 1.0);
        #define H(X, Y, Z) fract(sin(dot(vec3(X, Y, Z), vec3(127.1, 311.7, 74.7))) * 43758.5453)
        return mix(
          mix(mix(H(a.x, a.y, z.x), H(a.z, a.y, z.x), f.x), mix(H(a.x, a.w, z.x), H(a.z, a.w, z.x), f.x), f.y),
          mix(mix(H(a.x, a.y, z.y), H(a.z, a.y, z.y), f.x), mix(H(a.x, a.w, z.y), H(a.z, a.w, z.y), f.x), f.y), f.z);
      }`,
    colour: `
      // The folded-in edge only shows through its own opening, never through the cloth in front of it.
      if (!gl_FrontFacing && vFinish.z > 0.34) discard;
      if (vZip.y > 0.0) discard;
      // Knit runs down each panel: straight down the body and legs, along the arm on sleeves.
      float sleeve = abs(vGrain) > ${(SLEEVE_LEAN / 2).toFixed(3)} ? sign(vGrain) * ${SLEEVE_LEAN.toFixed(3)} : 0.0;
      vec3 down = vec3(sleeve, -sqrt(1.0 - sleeve * sleeve), 0.0);
      vec3 across = vec3(-down.y, down.x, 0.0);
      // Which way the cloth faced before it was draped: a fold turns the cloth, but not the stitches in it.
      vec3 panelNormal = normalize(cross(dFdx(vRest), dFdy(vRest)));
      panelNormal = vec3(dot(panelNormal, across), dot(panelNormal, down), panelNormal.z);
      vec3 panel = vec3(dot(vRest, across), dot(vRest, down), vRest.z) / ${KNIT.tile};
      vec3 knitWeights = projectionWeights(panelNormal, 6.0);
      vec4 knitSide = texture2D(knit, panel.zy);
      vec4 knitTop = texture2D(knit, panel.xz);
      vec4 knitFront = texture2D(knit, panel.xy);
      float knitHeight = knitSide.b * knitWeights.x + knitTop.b * knitWeights.y + knitFront.b * knitWeights.z;

      float ribWave = cos(atan(vRib.y, vRib.x) * 58.0);
      float ribGroove = vFinish.y * smoothstep(0.1, -0.9, ribWave);
      // Signed distance crosses zero cleanly on a seam; where the nearest seam changes it jumps, faster than distance can.
      float seamSlope = length(vec2(dFdx(vFinish.x), dFdy(vFinish.x))) / max(length(vec2(length(dFdx(vRest)), length(dFdy(vRest)))), 1e-6);
      float fromSeam = abs(vFinish.x) + smoothstep(1.7, 2.4, seamSlope);
      float seamGroove = smoothstep(0.0022, 0.0004, fromSeam);
      float stitching = smoothstep(0.0011, 0.0004, abs(fromSeam - 0.0052)) * (1.0 - vFinish.y);
      float cloud = clothNoise(vRest * 90.0) * 0.6 + clothNoise(vRest * 260.0) * 0.4;
      float heather = clothNoise(vec3(panel.x * 9.0, panel.y * 2.2, panel.z * 9.0));
      diffuseColor.rgb *= 0.9 + 0.2 * cloud;
      diffuseColor.rgb *= 0.94 + 0.12 * heather;
      diffuseColor.rgb *= 0.66 + 0.56 * knitHeight;
      diffuseColor.rgb *= 1.0 - 0.38 * ribGroove - 0.5 * seamGroove - 0.12 * stitching;
      diffuseColor.rgb *= mix(1.0, 0.35, vFinish.z);
      // Little light finds its way inside.
      if (!gl_FrontFacing) diffuseColor.rgb *= 0.35;
      // A woven tape either side of a row of metal teeth.
      float fromZip = abs(vZip.x);
      zipTape = smoothstep(0.0072, 0.0064, fromZip);
      zipTooth = smoothstep(0.0029, 0.0023, fromZip);
      float bite = smoothstep(-0.35, 0.35, sin(vRest.y * 3400.0 + step(0.0, vZip.x) * 3.14159));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.075, 0.082), zipTape);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05), vec3(0.3, 0.29, 0.28), bite), zipTooth);`,
    normal: `
      // The nap stands over the stitches, so its halo follows the cloth and not each of them.
      fuzz = (1.0 - zipTape) * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.6);
      vec3 knitSlope = across * ((knitTop.r - 0.5) * knitWeights.y + (knitFront.r - 0.5) * knitWeights.z)
        + down * ((knitSide.g - 0.5) * knitWeights.x + (knitFront.g - 0.5) * knitWeights.z)
        + vec3(0.0, 0.0, 1.0) * ((knitSide.r - 0.5) * knitWeights.x + (knitTop.g - 0.5) * knitWeights.y);
      vec2 clump = vec2(clothNoise(vRest * 160.0), clothNoise(vRest * 160.0 + 31.0)) - 0.5;
      normal = normalize(normal - restToView(knitSlope) * 1.5 + restToView(across * clump.x + down * clump.y) * 0.14);
      vec3 ribAcross = cross(normal, restToView(down));
      normal = normalize(normal + ribAcross * sin(atan(vRib.y, vRib.x) * 58.0) * 0.42 * vFinish.y);`,
    direct: `${DIRECT_LIGHTING} {
      vec3 L = directLight.direction;
      float facing = dot(geometryNormal, L);
      // Light sinks into the nap and comes back out past the shadow line.
      float lit = saturate((facing + 0.18) / 1.18);
      vec3 body = material.diffuseColor * lit * lit * 1.12;
      float behind = 0.5 + 0.5 * saturate(-dot(geometryViewDir, L));
      vec3 halo = fuzzColour * fuzz * saturate(facing + 0.45) * behind * 0.85;
      reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * (body + halo);
    }`,
    afterLighting: `
      float open = 1.0 - smoothstep(-0.001, 0.0075, vColor.a) * 0.62;
      open *= 1.0 - 0.6 * vFinish.z;
      reflectedLight.indirectDiffuse *= open;
      reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse / max(material.diffuseColor, vec3(0.02)) * fuzzColour * fuzz * 0.55;
      reflectedLight.directDiffuse *= mix(1.0, open, 0.6);
      reflectedLight.indirectSpecular *= 0.15 * open;`,
  });
  return material;
}
