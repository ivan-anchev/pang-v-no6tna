/** Height above the top of the neckband in metres, which lies on his collarbones and rides up at the nape. */
export const aboveCollar = (x: number, y: number, z: number) => y - 1.512 - 0.32 * (0.07 - z) - 0.22 * Math.abs(x);
