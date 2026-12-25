import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Blinking } from './blinking';
import { turnTowards } from './face';

const FRAME = 1 / 60;

/** How far his lids are down in each frame of `seconds`. */
function lids(seconds: number): number[] {
  const blinking = new Blinking();
  return Array.from({ length: seconds / FRAME }, () => {
    blinking.advance(FRAME);
    return blinking.closed;
  });
}

describe('blinking', () => {
  it('shuts his eyes all the way, for less than a third of a second at a time', () => {
    const shut = lids(60).map((closed) => (closed > 0 ? 'x' : ' ')).join('').trim().split(/ +/);
    expect(Math.max(...lids(60))).toBeGreaterThan(0.95);
    for (const blink of shut) expect(blink.length * FRAME).toBeLessThan(0.33);
  });

  it('comes about as often as anyone blinks, and never on a beat', () => {
    const closed = lids(120);
    const starts = closed.flatMap((now, i) => (now > 0 && closed[i - 1] === 0 ? [i * FRAME] : []));
    expect(starts.length).toBeGreaterThan(20);
    expect(starts.length).toBeLessThan(60);
    const waits = starts.slice(1).map((start, i) => Math.round((start - starts[i]!) * 10));
    expect(new Set(waits).size).toBeGreaterThan(waits.length / 3);
  });
});

describe('his eyes', () => {
  const OTHER = new Vector3(0, 1.72, 1.6);

  it('stay on the other man while his head turns', () => {
    const [yaw, pitch] = turnTowards(OTHER, new Matrix4().makeRotationY(0.25));
    expect(yaw).toBeCloseTo(-0.25, 1);
    expect(Math.abs(pitch)).toBeLessThan(0.1);
  });

  it('look up from under his brow when he ducks his chin', () => {
    const [, pitch] = turnTowards(OTHER, new Matrix4().makeRotationX(0.2));
    expect(pitch).toBeGreaterThan(0.1);
  });

  it('go down to a man on the floor', () => {
    const [, pitch] = turnTowards(new Vector3(0, 0.3, 1.6), new Matrix4());
    expect(pitch).toBeLessThan(-0.25);
  });

  it('turn no further than eyes can', () => {
    const [yaw] = turnTowards(OTHER, new Matrix4().makeRotationY(-1.4));
    expect(yaw).toBeLessThan(0.6);
  });
});
