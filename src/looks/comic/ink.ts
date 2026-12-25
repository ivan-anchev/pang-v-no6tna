import type { Node } from 'three/webgpu';
import { Fn, abs, cos, float, max, mix, screenSize, screenUV, sin, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import type { Sketch } from '../drawing/drawn-picture';

const INK = vec3(0.012, 0.008, 0.016);

/** Widths of the lines in a picture 1080 pixels high of men 5.6 metres away. Closer up they grow, but not as much as he does. */
const WIDTHS = { outline: 5.2, inner: 2.1 };
const USUAL_DISTANCE = 5.6;
/** How much further back something has to be, in metres, for a line where it disappears behind something else. */
const STEP_BACK = 0.022;
/** The brush is pressed harder on the side away from the light. */
const PRESSED = { up: -0.45, across: 0 };

const AROUND = 12;

/**
 * Inks a sketch: a thick line inside every silhouette, a thinner one where one part passes in front of another, and a fine
 * one along sharp edges. Every line lies on the thing it belongs to, so that it moves with it and never trails behind.
 */
export function inked({ colour, ink, distance }: Sketch): Node<'vec4'> {
  return Fn(() => {
    const at = screenUV;
    const here = ink.sample(at).toVar();
    const away = distance(at).toVar();
    const closer = float(USUAL_DISTANCE).div(away).sqrt().clamp(0.9, 2.4);
    const facing = here.xy.mul(2).sub(1);
    const pressure = facing.y.mul(PRESSED.up).add(facing.x.mul(PRESSED.across)).add(1);
    const pen = here.w.mul(closer).mul(pressure).mul(screenSize.y.div(1080)).toVar();

    const [outline, inner, crease] = [float(0).toVar(), float(0).toVar(), float(0).toVar()];
    for (let i = 0; i < AROUND; i++) {
      const way = vec2(cos((i / AROUND) * 2 * Math.PI), sin((i / AROUND) * 2 * Math.PI));
      const [far, near] = [at.add(way.mul(pen).mul(WIDTHS.outline).div(screenSize)), at.add(way.mul(pen).mul(WIDTHS.inner).div(screenSize))];
      const [beyond, beside] = [ink.sample(far), ink.sample(near)];
      const [behind, back] = [distance(far).sub(away), distance(near).sub(away)];
      outline.addAssign(nothing(beyond).mul(smoothstep(0, STEP_BACK, behind)));
      const another = smoothstep(0.002, 0.003, abs(beside.z.sub(here.z)));
      const passes = smoothstep(STEP_BACK * 0.6, STEP_BACK, back).max(another.mul(smoothstep(-0.004, 0.002, back)));
      inner.addAssign(passes.mul(nothing(beside).oneMinus()));
      crease.addAssign(another.oneMinus().mul(smoothstep(0.55, 0.95, facing.sub(beside.xy.mul(2).sub(1)).length())));
    }
    const line = max(max(drawnAt(outline), drawnAt(inner)), drawnAt(crease).mul(0.7)).mul(nothing(here).oneMinus());
    return vec4(mix(colour.sample(at).rgb, INK, line), 1);
  })();
}

/** 1 where nothing asked for lines, such as the set and smoke. */
const nothing = (ink: Node<'vec4'>): Node<'float'> => smoothstep(0.002, 0.001, ink.z);

/** How black a place is, given how many of the looks round it found an edge: a few already say that the line covers it. */
const drawnAt = (found: Node<'float'>): Node<'float'> => smoothstep(0.02 * AROUND, 0.2 * AROUND, found);
