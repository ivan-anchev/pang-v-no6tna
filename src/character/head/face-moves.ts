/** Ways his face can move, in the order they are kept in his skin: lips closed round a stick or pursed to blow, lids shut, and the strain of throwing his weight into something. */
export const FACE_MOVES = ['aroundStick', 'pursed', 'blink', 'strain'] as const;
export type FaceMove = (typeof FACE_MOVES)[number];

/** How much of each he is making: 1 for all of it, and less than 0 for a little of its opposite. */
export type Expression = Readonly<Record<FaceMove, number>>;
