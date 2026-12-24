/** Ways his face can move, in the order they are kept in his skin: lips closed round a stick or pursed to blow, lids shut, and the strain of throwing his weight into something. */
export const FACE_MOVES = ['aroundStick', 'pursed', 'blink', 'strain'] as const;
export type FaceMove = (typeof FACE_MOVES)[number];

/** How much of each he is making, from 0 to 1. */
export type Expression = Readonly<Record<FaceMove, number>>;
