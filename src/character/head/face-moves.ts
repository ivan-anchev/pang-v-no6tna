/** Ways his face can move that came with his head: lips closed round a stick or pursed to blow, lids shut, and the strain of throwing his weight into something. */
export const LIKENESS_MOVES = ['aroundStick', 'pursed', 'blink', 'strain'] as const;
export type LikenessMove = (typeof LIKENESS_MOVES)[number];

/**
 * The ones he acts with: teeth clenched in effort, everything drawn up round his eyes in pain, his mouth open for air, all of
 * it let go, his cheeks drawn in, and his mouth and jaw knocked to his left. Less than 0 of the last two fills his cheeks and goes to his right.
 */
export const ACTING_MOVES = ['clench', 'wince', 'gasp', 'slack', 'hollow', 'aside'] as const;
export type ActingMove = (typeof ACTING_MOVES)[number];

/** All of them, in the order they are kept in his skin. */
export const FACE_MOVES = [...LIKENESS_MOVES, ...ACTING_MOVES] as const;
export type FaceMove = (typeof FACE_MOVES)[number];

/** How much of each he is making: 1 for all of it, and less than 0 for a little of its opposite. */
export type Expression = Readonly<Record<FaceMove, number>>;

/** The face he has at rest. */
export const CALM = Object.fromEntries(FACE_MOVES.map((name) => [name, 0])) as Expression;
