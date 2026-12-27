import { withAnatomy } from '../../../character/body/human/anatomy';
import { shapeHuman } from '../../../character/body/human/human';
import { GRIPS } from '../../../character/body/human/grips';
import { slimmerFingers } from '../../../character/body/human/fingers';
import { slopingShoulders } from '../../../character/body/human/shoulders';
import { standOnBones, type StandingBody } from '../../../character/body/human/stand';

/** His build, from his limbs measured in the video and in a photo of him sitting: athletic and lean, with strong forearms and calves. */
const SHAPE = { muscular: 0.6, ideal: 0.7, lean: 0.1 };
const STATURE = { girth: { upperArm: 0.92, forearm: 1.12, thigh: 0.96, shin: 1.03 }, hands: 1.04, feet: 1.02, hips: 0.92, chest: 1, depth: 1 };

/** A joint between two fingertips of the right, and nothing in the left. */
const HANDS = { L: GRIPS.fist, R: GRIPS.pinch };

/** How clearly his muscles and bones show. */
const DEFINITION = 1.4;

/** How much slimmer his fingers are than MakeHuman's. */
const SLIMMER = 0.1;

/** In the video they fall away from his neck, and a shirt shows it: on square ones it stands up like a pad. */
const SHOULDERS = { lower: 0.28, flatter: 0.65 };

let made: StandingBody | undefined;

/** His bare body, which his skin, his rig and his clothes are all made from. It takes time: the page gets what was baked from it. */
export const standingBody = (): StandingBody => (made ??= slimmerFingers(withAnatomy(slopingShoulders(standOnBones(shapeHuman(SHAPE), STATURE, HANDS), SHOULDERS), DEFINITION), SLIMMER));
