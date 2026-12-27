import { BufferAttribute, BufferGeometry, Group, InstancedBufferGeometry, Mesh, Vector3 } from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { vec4 } from 'three/tsl';
import { describe, expect, it } from 'vitest';
import type { HeadSpace } from '../character/head/head-space';
import { no6tna, xiaoPang, type Man } from '../fighters/men';
import { HEAD_SPACE as NO6TNAS } from '../fighters/no6tna/head-seat';
import { HEAD_SPACE as XIAO_PANGS } from '../fighters/xiao-pang/head-seat';
import type { Blow } from '../match/match';
import type { Happening } from '../match/happenings';
import { Effects } from '.';

/** One of them in a single triangle of cloth, with no skin to be seen. */
function dressed(figure: Man, headSpace: HeadSpace) {
  const cloth = new Mesh(new BufferGeometry().setAttribute('aCloth', new BufferAttribute(new Float32Array(12), 4)).setIndex([0, 1, 2]), new MeshPhysicalNodeMaterial());
  cloth.geometry.setDrawRange(0, 3);
  cloth.material.colorNode = vec4(1);
  return { object: new Group().add(cloth), figure, headSpace, smoked: { at: new Vector3(), glowsAt: new Vector3(), burns: false, stoke: () => undefined } };
}

/** How much sweat, lint and dust is in the air just after so much has happened. The smoke and the embers of a charge don't count. */
function inTheAirAfter(happenings: readonly Happening[]): number {
  const effects = new Effects([dressed(xiaoPang, XIAO_PANGS), dressed(no6tna, NO6TNAS)]);
  const match = { happenings, charged: [null, null], health: [100, 100] } as const;
  for (let picture = 0; picture < 2; picture++) effects.follow(match, 1 / 60, 1 / 60);
  let count = 0;
  effects.object.traverse((part) => {
    if (part instanceof Mesh && part.geometry instanceof InstancedBufferGeometry && !part.geometry.hasAttribute('aWisp') && part.name !== 'embers') count += part.geometry.instanceCount;
  });
  return count;
}

const blow = (zone: Blow['zone'], guarded: boolean): Blow => ({ by: 0, on: 1, zone, force: 'heavy', height: 'high', at: [0.4, 1.4, 0], way: [1, 0, 0], damage: 12, guarded, inARow: 1, held: 0.2, big: false, charged: true, special: null });

it('a throw raises dust once, where his back meets the floor, and shakes nothing off him', () => {
  const back = { time: 1, what: 'hit-the-floor', by: 1, zone: 'chest', at: [0.4, 0.12, 0], speed: 5 } as const;
  const { force, height, inARow, big, charged, guarded, ...slam } = blow('chest', false);
  const alone = inTheAirAfter([back]);
  expect(alone).toBeGreaterThan(0);
  expect(inTheAirAfter([back, { time: 1, what: 'slammed', ...slam }])).toBe(alone);
});

describe.each(['head', 'chest'] as const)('a charged blow to the %s', (zone) => {
  it.each([['landed', false], ['guarded', true]] as const)('that is %s throws no more sweat, lint and dust into the air than any other', (what, guarded) => {
    const lands = { time: 1, what, ...blow(zone, guarded) };
    const alone = inTheAirAfter([lands]);
    expect(alone).toBeGreaterThan(0);
    expect(inTheAirAfter([lands, { time: 1, what: 'charge-spent', ...blow(zone, guarded) }])).toBe(alone);
  });
});
