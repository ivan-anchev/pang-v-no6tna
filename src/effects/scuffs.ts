import { Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { If, Fn, attribute, cross, dFdx, dFdy, float, length, mix, normalize, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import type { MeshPhysicalNodeMaterial, Node } from 'three/webgpu';
import type { Fighter } from '../character';
import { valueNoise } from '../character/materials/surface';
import type { Zone } from '../fight/presence';

/** The dust of the paving, as it lies in cloth, and the most of the cloth's own colour that it ever takes. */
const DUST = vec3(0.4, 0.375, 0.34);
const COVERS = 0.3;
/** How much of what is still clean one landing dirties, for each metre a second he comes down with, and at most. */
const DIRTIES = { perSpeed: 0.16, most: 0.34 };

/** Which part of his back each zone he lands on is: shoulder blades and elbows, then his seat, then the backs of his legs. His hair and his skin take none. */
const PART: Record<Zone, 'x' | 'y' | 'z' | null> = { head: null, chest: 'x', belly: 'y', legs: 'z' };
/** From which height on cloth belongs to his seat, and to his shoulders, in metres as it was cut out. */
const [SEAT, SHOULDERS] = [0.8, 1.14];
const RUNS_INTO = 0.1;

/** What the paving leaves on one man's clothes where he has lain on it: a pale scuff on what lies highest of the weave. */
export class Scuffs {
  private readonly taken = uniform(new Vector3());

  constructor(fighter: Fighter) {
    for (const material of clothOf(fighter.object)) {
      const plain = material.colorNode as Node<'vec4'>;
      material.colorNode = vec4(mix(plain.rgb, DUST, scuffed(this.taken)), plain.a);
    }
  }

  clear(): void {
    this.taken.value.setScalar(0);
  }

  /** He has come down on some part of himself. */
  hitTheFloor(zone: Zone, speed: number): void {
    const part = PART[zone];
    if (part) this.taken.value[part] += (1 - this.taken.value[part]) * Math.min(DIRTIES.most, DIRTIES.perSpeed * speed);
  }
}

/** How much of the cloth's own colour the dust has taken here. */
const scuffed = Fn(([taken]: [Node<'vec3'>]) => {
  const flat = (attribute('aCloth', 'vec4') as Node<'vec4'>).xyz;
  const facing = normalize(cross(dFdx(flat), dFdy(flat)));
  const pixel = length(dFdx(flat).abs().add(dFdy(flat).abs()));
  const covers = float(0).toVar();
  If(taken.x.add(taken.y).add(taken.z).greaterThan(0), () => {
    const [seat, shoulders] = [SEAT, SHOULDERS].map((from) => smoothstep(from - RUNS_INTO, from + RUNS_INTO, flat.y)) as [Node<'float'>, Node<'float'>];
    const here = mix(mix(taken.z, taken.y, seat), taken.x, shoulders);
    const lainOn = smoothstep(0.35, 0.9, facing.z.negate());
    const patches = smoothstep(0.32, 0.72, valueNoise(flat.mul(13).add(5)).mul(0.6).add(valueNoise(flat.mul(41)).mul(0.4)).add(here.mul(0.22)));
    const threads = mix(float(0.55), smoothstep(0.35, 0.75, valueNoise(flat.mul(vec3(1500, 420, 1500)))), smoothstep(0.0011, 0.0004, pixel));
    covers.assign(here.mul(lainOn).mul(patches).mul(threads).mul(COVERS / 0.55).min(COVERS));
  });
  return covers;
});

function clothOf(object: Object3D): Set<MeshPhysicalNodeMaterial> {
  const found = new Set<MeshPhysicalNodeMaterial>();
  object.traverse((part) => {
    const { geometry, material } = part as Mesh<BufferGeometry, MeshPhysicalNodeMaterial>;
    if (geometry?.hasAttribute('aCloth') && material.colorNode) found.add(material);
  });
  return found;
}
