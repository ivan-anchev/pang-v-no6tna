/** How far a place is above the hem of his shorts, in metres: clear of the knee, a little lower behind. */
export const aboveHem = (y: number, z: number) => y - 0.592 - 0.05 * (z - 0.01);
