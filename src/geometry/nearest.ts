/** Finds which of `points` lies nearest to a place, or nothing where none is within `reach`. */
export function nearestAmong(points: Float32Array, reach: number): (x: number, y: number, z: number) => number | undefined {
  const cells = new Map<number, number[]>();
  const cell = (at: number) => Math.floor(at / reach) + 512;
  const key = (x: number, y: number, z: number) => (x * 1024 + y) * 1024 + z;
  for (let v = 0, i = 0; i < points.length; v++, i += 3) {
    const own = key(cell(points[i]!), cell(points[i + 1]!), cell(points[i + 2]!));
    const here = cells.get(own);
    if (here) here.push(v);
    else cells.set(own, [v]);
  }
  return (x, y, z) => {
    const [cx, cy, cz] = [cell(x), cell(y), cell(z)];
    let nearest: number | undefined, least = reach * reach;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (let k = cz - 1; k <= cz + 1; k++)
      for (const v of cells.get(key(i, j, k)) ?? []) {
        const far = (points[v * 3]! - x) ** 2 + (points[v * 3 + 1]! - y) ** 2 + (points[v * 3 + 2]! - z) ** 2;
        if (far < least) [nearest, least] = [v, far];
      }
    return nearest;
  };
}
