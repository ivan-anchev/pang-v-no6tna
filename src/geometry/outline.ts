import { clamp } from './sdf';

interface Corner {
  x: number;
  y: number;
}

/** Signed distance to a closed convex outline of short straight edges, listed clockwise. Negative inside it. */
export function outlineDistance(outline: readonly Corner[], x: number, y: number): number {
  let inside = -Infinity;
  let outside = Infinity;
  outline.forEach(({ x: ax, y: ay }, i) => {
    const { x: bx, y: by } = outline[(i + 1) % outline.length]!;
    const [edgeX, edgeY] = [bx - ax, by - ay];
    const [px, py] = [x - ax, y - ay];
    const length = Math.hypot(edgeX, edgeY);
    const along = clamp((px * edgeX + py * edgeY) / length ** 2, 0, 1);
    inside = Math.max(inside, (py * edgeX - px * edgeY) / length);
    outside = Math.min(outside, Math.hypot(px - edgeX * along, py - edgeY * along));
  });
  return inside > 0 ? outside : inside;
}
