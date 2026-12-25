import { DoubleSide } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  Fn, attribute, clamp, dFdx, dFdy, dot, max, mix, normalLocal, normalView, normalize, positionGeometry, positionView, positionViewDirection,
  pow, smoothstep, sqrt, tangentView, vec3,
} from 'three/tsl';
import { reflected } from '../../../character/materials/lighting';
import type { Carry } from '../../../character/materials/hair';
import { movedFrom } from '../../../character/materials/moved-from';
import { valueNoise } from '../../../character/materials/surface';
import { paintOf, vivid } from '../../drawing/colours';

export interface HairPaint {
  /** How many times lighter and richer than on his photos it is. */
  lighter: number;
  richer: number;
  /** How dark it is deep between the locks, against their backs. */
  deep: number;
  /** Of the band of light across it. */
  sheen: number;
  /** How strong that band is, and how narrow: at 16 a stripe, at 4 half his crown. */
  shine: number;
  narrow: number;
  /** Fine lines along a lock, and how deep they are cut, in centimetres. */
  strands: number;
  cut: number;
  /** How much of the light from all round reaches in between the locks. */
  shade: number;
}

/** Hair as a sculptor makes it: solid locks with fine lines combed into them, and one soft band of light. */
export function hairMaterial({ lighter, richer, deep, sheen, shine, narrow, strands, cut, shade }: HairPaint, carry?: Carry): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.85, ior: 1.25, specularIntensity: 0.4, side: DoubleSide });
  const lock = attribute<'vec3'>('aLock', 'vec3');
  const [across, along, raised] = [lock.x, lock.y, lock.z];
  const combed = (often: number, length: number) => valueNoise(vec3(across.mul(strands * often), along.mul(length), across.mul(0.7)));
  const lines = combed(1, 0.16).mul(0.65).add(combed(2.7, 0.3).mul(0.35)).toVar();
  // Between two locks the lines would jump from one to the next.
  const height = lines.mul(cut).mul(smoothstep(0, 0.25, raised));
  const facing = scored(normalView, height);
  material.normalNode = facing;
  material.colorNode = vivid(attribute<'vec3'>('aTint', 'vec3'), richer, lighter).mul(mix(deep, 1, smoothstep(0, 0.7, raised))).mul(mix(0.75, 1.2, lines));
  material.aoNode = mix(shade, 1, smoothstep(0, 0.55, raised));
  if (carry) material.positionNode = carriedBy(carry);
  material.setupLightingModel = () => new CombedLight({ facing, lines, raised, sheen: paintOf(sheen).mul(shine), narrow });
  return material;
}

/** What moves a lock, moves the way it faces too. */
function carriedBy(carry: Carry): Node<'vec3'> {
  const along = attribute<'float'>('aShare', 'float');
  const now = Fn(() => {
    const place = carry(positionGeometry, along, 'now').toVar();
    normalLocal.assign(normalize(carry(positionGeometry.add(normalLocal.mul(0.05)), along, 'now').sub(place)));
    return place;
  })();
  return movedFrom(carry(positionGeometry, along, 'before'), now);
}

/** Tilts `normal` by how `height`, in centimetres, changes from one pixel to the next. */
function scored(normal: Node<'vec3'>, height: Node<'float'>): Node<'vec3'> {
  const [acrossX, acrossY] = [dFdx(positionView), dFdy(positionView)];
  const [alongX, alongY] = [acrossY.cross(normal), normal.cross(acrossX)];
  const area = dot(acrossX, alongX);
  const metres = height.mul(0.01);
  return normalize(area.abs().mul(normal).sub(alongX.mul(dFdx(metres)).add(alongY.mul(dFdy(metres))).mul(area.sign())));
}

interface Combed {
  facing: Node<'vec3'>;
  lines: Node<'float'>;
  raised: Node<'float'>;
  sheen: Node<'vec3'>;
  narrow: number;
}

class CombedLight extends PhysicalLightingModel {
  constructor(private readonly combed: Combed) {
    super();
  }

  /** Light wraps round a lock, and shines back in a band across it. */
  override direct(...[input, builder]: Parameters<PhysicalLightingModel['direct']>): void {
    super.direct(input, builder);
    const { facing, lines, raised, sheen, narrow } = this.combed;
    const { directSpecular } = reflected(input);
    const [toLight, light] = [(input as LightingModelDirectInput).lightDirection as Node<'vec3'>, (input as LightingModelDirectInput).lightColor as Node<'vec3'>];
    const leaned = dot(normalize(tangentView.add(facing.mul(lines.sub(0.5).mul(0.5).add(0.12)))), normalize(toLight.add(positionViewDirection)));
    const band = pow(sqrt(max(0, leaned.mul(leaned).oneMinus())), narrow);
    directSpecular.addAssign(light.mul(sheen).mul(band).mul(clamp(dot(facing, toLight).add(0.25), 0, 1)).mul(smoothstep(0.1, 0.8, raised)));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    reflected(builder.context).indirectSpecular.mulAssign(this.combed.raised.mul(0.5));
  }
}

