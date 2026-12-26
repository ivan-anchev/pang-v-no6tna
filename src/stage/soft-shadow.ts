import type { DepthTexture, DirectionalLight } from 'three';
import type { Node } from 'three/webgpu';
import {
  Fn, If, Loop, clamp, cos, float, frameId, frontFacing, interleavedGradientNoise, ivec2, lightTargetDirection, max, mix, normalWorldGeometry, screenCoordinate, sin, smoothstep, texture, textureLoad, textureSize, vec2, vogelDiskSample,
} from 'three/tsl';

const LOOKS = 9;
const SAMPLES = 9;
/** The furthest a surface is looked for between a point and the light, in metres: beyond it shadows get no softer. */
const FURTHEST = 2.4;
/** Sharpest edge a shadow has, in texels of the shadow map: on what faces the lamp, and on what it only grazes, where each texel is drawn out into a long step. */
const SHARPEST = { facing: 1.3, grazed: 4 };

/** A limb held off the body throws a shadow at least this soft, in metres. The lamp alone would cut it out as if with scissors, and a small depth picture in steps. It starts so far `off` the surface and is there in full from the second distance on, so what touches keeps its sharp edge. */
const LIMB = { softness: 0.007, off: [0.03, 0.09] } as const;

/** Where a surface turns away from the lamp it would shade itself too soon. From this much light on, down to none, it is taken to be up to so many metres nearer. */
const TURNING = { from: 0.5, nearer: 0.03 };

/** What three.js hands a shadow filter: the light's depth picture, and where in it the point being lit is. */
type ShadowLookup = {
  depthTexture: DepthTexture;
  shadowCoord: Node<'vec3'>;
};

/**
 * Shadows as a lamp of some size casts them: sharp where things touch, softer the further the shadow falls.
 * `lamp` is half the lamp's width over its distance, and `reach` half the width of the light's depth picture in metres. The noise it leaves is smoothed out from frame to frame.
 */
export function castSoftShadows(light: DirectionalLight, lamp: Node<'float'>, reach: Node<'float'>): void {
  const { shadow } = light;
  const { near, far } = shadow.camera;
  const metres = vec2(reach.mul(2));
  const deep = far - near;

  const filter = Fn(({ depthTexture, shadowCoord }: ShadowLookup) => {
    const at = shadowCoord.xy.toVar();
    // It can change from one picture to the next.
    const texels = float(textureSize(texture(depthTexture), 0).x).toVar();
    // By its shape and not its threads or pores, or they would fray the edge of every shadow that falls along it.
    const turned = normalWorldGeometry.mul(frontFacing.select(1, -1)).dot(lightTargetDirection(light)).div(TURNING.from).saturate().oneMinus().toVar();
    const depth = shadowCoord.z.sub(turned.mul(turned).mul(TURNING.nearer / deep)).toVar();
    const turn = interleavedGradientNoise(screenCoordinate.xy.add(float(frameId.mod(64)).mul(5.588238))).mul(2 * Math.PI).toVar();

    // How far away, on average, is whatever stands between here and the lamp?
    const around = vec2(lamp.mul(FURTHEST)).div(metres);
    const [blocked, between] = [float(0).toVar(), float(0).toVar()];
    Loop(LOOKS, ({ i }) => {
      const spot = at.add(vogelDiskSample(i, LOOKS, turn).mul(around));
      const nearest = textureLoad(depthTexture, ivec2(clamp(spot, 0, 0.9999).mul(texels))).r;
      const gap = depth.sub(nearest).sub(vogelDiskSample(i, LOOKS, turn).length().mul(lamp.mul(FURTHEST * 0.8 / deep)));
      If(gap.greaterThan(0), () => {
        blocked.addAssign(1);
        between.addAssign(gap);
      });
    });

    // So few looks can miss something thin or near, which then shades with as sharp an edge as there is.
    const sharpest = metres.x.mul(mix(SHARPEST.facing, SHARPEST.grazed, turned)).div(texels).toVar();
    const beside = vec2(cos(turn), sin(turn)).mul(sharpest.mul(0.7)).div(metres);
    const lit = texture(depthTexture, at.add(beside)).compare(depth).toVar();
    If(blocked.greaterThan(0), () => {
      const off = between.div(blocked).mul(deep).toVar();
      const blur = max(off.min(FURTHEST).mul(lamp), sharpest, smoothstep(...LIMB.off, off).mul(LIMB.softness)).toVar();
      lit.assign(0);
      Loop(SAMPLES, ({ i }) => {
        const offset = vogelDiskSample(i, SAMPLES, turn).mul(blur).toVar();
        // The wider it looks, the more a sloping surface would shade itself.
        const slope = offset.length().mul(0.8 / deep);
        lit.addAssign(texture(depthTexture, at.add(offset.div(metres))).compare(depth.sub(slope)));
      });
      lit.divAssign(SAMPLES);
    });
    return lit;
  });
  shadow.filterNode = filter as unknown as typeof shadow.filterNode;
}
