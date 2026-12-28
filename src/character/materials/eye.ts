import type { Matrix3 } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  abs, cameraPosition, cameraViewMatrix, clamp, diffuseColor, dot, float, length, max, mix, modelNormalMatrix, modelWorldMatrixInverse, normalView, normalize,
  positionGeometry, positionViewDirection, reflect, refract, roughness, smoothstep, texture, vec2, vec3, vec4, type uniform,
} from 'three/tsl';
import type { EyePaint } from './eye-paint';
import type { EyeColours } from './eye-picture';
import { reflected, shineOff } from './lighting';

/** All in centimetres. */
const IRIS_RADIUS = 0.6;
/** How far behind the edge of the cornea the iris lies. */
const IRIS_DEPTH = 0.09;
/** How far the middle of the cornea stands out from the ball. From the side it's what shows which way he looks. */
const CORNEA_BULGE = 0.13;
/** How many times steeper the cornea is than the eyeball it sits on. */
const CORNEA_TILT = 1.7;
/** How light bends as it goes in through the cornea. */
const INTO_THE_EYE = 1 / 1.376;

/** The share of what his eye mirrors that brow, lashes and lids leave of it: a wet spark, and no white patch. */
const UNDER_HIS_BROW = 0.18;

/** Where his lids leave the ball open, in centimetres above its middle. */
export interface Lids {
  upper: number;
  lower: number;
}

export interface EyeLook extends EyeColours {
  lids: Lids;
}

/**
 * An eyeball of that `radius` round the origin, which looks along +z once `straight` has undone the way he looks. A wet, clear
 * cornea bends the view of an iris that lies behind it, light sinks into the white, and the lids and lashes shade it from above.
 */
export function createEyeMaterial(radius: number, lids: Lids, paint: EyePaint, straight: ReturnType<typeof uniform<'mat3', Matrix3>>): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ metalness: 0, ior: 1.42 });
  const ball = straight.mul(positionGeometry).toVar();
  const middle = length(ball.xy).div(IRIS_RADIUS * 1.15);
  const bulge = clamp(middle.mul(middle).oneMinus(), 0, 1).mul(smoothstep(0, 0.2, ball.z)).mul(CORNEA_BULGE);
  material.positionNode = positionGeometry.add(normalize(positionGeometry).mul(bulge));
  const at = ball.mul(bulge.div(radius).add(1)).toVar();
  const seenFrom = normalize(straight.mul(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz).sub(at));
  const fromMiddle = length(at.xy).toVar();
  const onCornea = smoothstep(IRIS_RADIUS * 1.22, IRIS_RADIUS * 0.8, fromMiddle);
  const domed = normalize(at.mul(vec3(vec2(mix(1, CORNEA_TILT, onCornea)), 1))).toVar();

  const inwards = refract(seenFrom.negate(), domed, float(INTO_THE_EYE));
  const irisPlane = Math.sqrt(radius ** 2 - IRIS_RADIUS ** 2) - IRIS_DEPTH;
  const onIris = at.xy.add(inwards.xy.mul(at.z.sub(irisPlane).div(max(inwards.z.negate(), 0.2)))).div(IRIS_RADIUS).toVar();
  const isIris = smoothstep(IRIS_RADIUS * 1.06, IRIS_RADIUS * 0.93, fromMiddle).mul(smoothstep(0, 0.2, at.z)).toVar();
  // From the side it's the shaded far wall of the iris that shows.
  const fromTheFront = smoothstep(0, 0.65, seenFrom.z).mul(0.7).add(0.3);
  const iris = texture(paint.iris, onIris.mul(0.5).add(0.5)).rgb.mul(fromTheFront);
  const white = texture(paint.white, at.xy.div(2 * radius).add(0.5)).rgb;

  const open = underLids(lids).toVar();
  material.colorNode = vec4(mix(white, iris, isIris), 1);
  material.roughnessNode = mix(float(0.3), float(0.07), onCornea);
  material.normalNode = normalize(modelNormalMatrix.mul(straight.transpose().mul(domed)));
  // A dish catches light on the side away from the lamp.
  const dish = normalize(vec3(onIris.mul(-0.55), 1));
  const inside = normalize(modelNormalMatrix.mul(straight.transpose().mul(mix(normalize(at), dish, isIris))));
  material.setupLightingModel = () => new EyeLighting({ inside, isIris, open });
  return material;
}

/** How much light gets past the lids and lashes, from 0 to 1. The lids stay where they are when the ball turns. */
function underLids({ upper, lower }: Lids): Node<'float'> {
  const [across, height] = [abs(positionGeometry.x), positionGeometry.y];
  // The opening narrows towards its corners.
  const narrower = across.mul(across).mul(0.16);
  const fromAbove = smoothstep(0.02, 0.34, float(upper).sub(narrower).sub(height));
  const fromBelow = smoothstep(-0.03, 0.1, height.sub(lower));
  const corners = smoothstep(1.35, 0.7, across).mul(0.55).add(0.45);
  return fromAbove.mul(0.72).add(0.28).mul(fromBelow.mul(0.3).add(0.7)).mul(corners);
}

/** How much of what his eye mirrors gets to it, from 0 to 1. Brow and lashes hide the sky overhead and his cheeks the ground, which leaves a band of low sky. */
function pastHisBrow(): Node<'float'> {
  const mirrored = reflect(positionViewDirection.negate(), normalView);
  const height = cameraViewMatrix.transpose().mul(vec4(mirrored, 0)).y;
  return smoothstep(0.1, 0.2, height).mul(smoothstep(0.7, 0.45, height)).mul(0.95).add(0.05);
}

interface EyeParts {
  /** The surface that light falls on once it is in the eye. */
  inside: Node<'vec3'>;
  isIris: Node<'float'>;
  open: Node<'float'>;
}

class EyeLighting extends PhysicalLightingModel {
  constructor(private readonly eye: EyeParts) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const { inside, isIris, open } = this.eye;
    const { directDiffuse, directSpecular } = reflected(input);
    const [toLight, colour] = [input.lightDirection as Node<'vec3'>, input.lightColor as Node<'vec3'>];
    const facing = dot(inside, toLight);
    // The white is soft all the way through, and what comes back out of it past the shadow line is warm.
    const soft = clamp(facing.add(vec3(0.42, 0.3, 0.26)).div(vec3(1.42, 1.3, 1.26)), 0, 1);
    const lit = mix(soft.mul(soft), vec3(clamp(facing, 0, 1).mul(1.25)), isIris);
    directDiffuse.addAssign(colour.mul(lit).mul(open).mul(diffuseColor.rgb).mul(1 / Math.PI));
    const glint = shineOff(normalView, toLight, roughness).mul(clamp(dot(normalView, toLight), 0, 1));
    directSpecular.addAssign(colour.mul(glint).mul(open).mul(UNDER_HIS_BROW));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const { open, isIris } = this.eye;
    indirectDiffuse.mulAssign(open);
    indirectSpecular.mulAssign(mix(open.mul(0.3), open.mul(0.75).add(0.25), isIris).mul(pastHisBrow()).mul(UNDER_HIS_BROW));
  }
}
