import type { Pose } from '../../../character/rig/pose';

/**
 * How he holds himself while one of the two is away for a moment, for his clothes to be draped in. In numbers, as they have to stay the
 * same for as long as those drapes do, whatever he does in the end: he is seen in the nearest of them.
 */
export const AWAY_FROM_IT = {
  handUp: {
    hips: [-0.00164, 1.01763, -0.01095], hipsTurn: [0.00136, -0.05294, -0.00207], torsoTurn: [0.05861, 0.42335, 0.02168], neckTurn: [0.01132, -0.3018, 0],
    headTurn: [-0.06815, -0.34312, -0.05692], shoulderL: [-0.00613, -0.03523, 0], shoulderR: [-0.06412, 0.05553, 0], wristL: [0.30887, 0.96726, -0.05843],
    elbowL: [-0.13225, -0.08859, -0.70993], knucklesL: [0.28722, -0.80571, 0.51801], backL: [0.93425, 0.10573, -0.34058], upperArmR: [0.93411, -0.44707, 1.24546],
    forearmR: [1.58237, -1.0217, 0], handR: [0.39014, 0.11945, 0], openR: [1.00563, 0, 0], footL: [0.10226, 0.113, 0.29945], footR: [-0.06397, 0, -0.25488],
    footTurnL: [1.14397, -0.2384, 0.07454], footTurnR: [0.03195, -1.02787, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [-0.18636, 0.03814, 0.18636],
  },
  /** While he still has his hand up to the other man and is on his way already. Facing right his chest turns out from under that arm, and the front of its sleeve would come open. */
  handGoingUp: {
    hips: [0.00247, 1.01416, -0.01724], hipsTurn: [-0.01339, -0.19062, 0.00197], torsoTurn: [0.04269, 0.24286, 0.02251], neckTurn: [0.00719, -0.03469, 0],
    headTurn: [-0.08711, -0.08856, -0.08005], shoulderL: [0.01117, 0.01755, 0], shoulderR: [-0.0828, -0.02718, 0], wristL: [0.3064, 1.0255, 0.19339],
    elbowL: [0.18243, -0.34814, -0.72812], knucklesL: [0.09324, -0.59086, 0.80137], backL: [0.99834, 0.04981, -0.02901], upperArmR: [1.31987, -0.38673, 1.56424],
    forearmR: [1.4164, -1.01716, 0], handR: [0.427, -0.06409, 0], openR: [1.20695, 0, 0], footL: [0.08816, 0, 0.26797], footR: [-0.11221, 0, -0.22024],
    footTurnL: [0.86817, -0.24266, 0.10113], footTurnR: [0.04585, -0.82266, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [-0.25283, 0.01582, 0.25283],
  },
  handStillUp: {
    hips: [-0.01244, 1.01706, -0.00212], hipsTurn: [0.03693, 0.00098, -0.0126], torsoTurn: [0.09654, 0.53257, 0.02249], neckTurn: [0.01826, -0.25381, 0],
    headTurn: [-0.05705, -0.10693, -0.01323], shoulderL: [-0.00329, 0.07387, 0], shoulderR: [-0.00846, -0.08581, 0], wristL: [0.37527, 1.1954, 0.19325],
    elbowL: [-0.08428, -0.94955, -0.86336], knucklesL: [0.39309, 0.01953, 0.91929], backL: [0.82102, 0.18609, -0.53972], upperArmR: [1.61325, -0.6515, 1.48629],
    forearmR: [1.71081, -0.44281, 0], handR: [0.37919, 0.18715, 0], openR: [0.58531, 0, 0], footL: [0.19433, 0.18188, 0.49516], footR: [0.04312, 0, -0.46501],
    footTurnL: [-0.10449, 0.30849, 0.01838], footTurnR: [0.73438, -1.31864, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [-0.04596, 0.08498, 0.04596],
  },
  turning: {
    hips: [0.00213, 1.0468, 0], hipsTurn: [0.05, 0.22648, 0.00213], torsoTurn: [0.11, -0.32056, -0.00298], neckTurn: [0.02, 0.206, 0], headTurn: [-0.06, 0, 0],
    shoulderL: [0, 0.08989, 0], shoulderR: [0.04646, 0.15958, 0], wristL: [0.19206, 1.24562, 0.39849], elbowL: [0.36732, -1.11268, -0.71927],
    knucklesL: [-0.21761, 0.15464, 0.96371], backL: [0.99092, 0.13329, 0.01749], upperArmR: [-1.12368, -1.02604, -1.05904], forearmR: [1.02807, 0.16679, 0],
    handR: [-0.01902, -0.06869, 0], openR: [0.45, 0, 0], footL: [0.11874, 0.01758, -0.37116], footR: [0.01254, 0.08096, 0.52115], footTurnL: [0.9217, -0.19218, 0],
    footTurnR: [-0.22414, -0.08763, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.1, 0],
  },
  running: {
    hips: [-0.00077, 1.04866, 0], hipsTurn: [0.05, -0.14094, -0.00077], torsoTurn: [0.11, 0.34766, 0.00108], neckTurn: [0.02, -0.21494, 0], headTurn: [-0.06, -0.01005, 0],
    shoulderL: [0, -0.0902, 0], shoulderR: [0.04624, 0.06095, 0], wristL: [0.27882, 1.0473, -0.1248], elbowL: [-0.16849, 0.15808, -1.01405],
    knucklesL: [0.25607, -0.90093, 0.35035], backL: [0.94318, 0.19051, -0.27225], upperArmR: [1.17865, -1.02414, 1.05892], forearmR: [1.56945, 0.02278, 0], handR: [0, 0, 0],
    openR: [0.45, 0, 0], footL: [0.07, 0.06545, 0.50382], footR: [-0.07075, 0.03225, -0.40258], footTurnL: [-0.22998, 0.1, 0], footTurnR: [0.94453, -0.10153, 0],
    knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.1, 0],
  },
  runningOn: {
    hips: [0.0007, 1.04875, 0], hipsTurn: [0.05, 0.14089, 0.0007], torsoTurn: [0.11, -0.34753, -0.00098], neckTurn: [0.02, 0.20664, 0], headTurn: [-0.06, 0, 0],
    shoulderL: [0, 0.09017, 0], shoulderR: [0.00408, 0.2096, 0], wristL: [0.14496, 1.24814, 0.41761], elbowL: [0.44387, -1.11546, -0.67109],
    knucklesL: [-0.32456, 0.15767, 0.93263], backL: [0.98291, 0.13161, 0.12867], upperArmR: [-1.25227, -0.88359, -1.2179], forearmR: [1.04315, 0.15587, 0], handR: [0, 0, 0],
    openR: [0.45, 0, 0], footL: [0.07, 0.02522, -0.4009], footR: [-0.07, 0.07248, 0.50393], footTurnL: [0.94579, 0.1, 0], footTurnR: [-0.23026, -0.1, 0], knees: [1, 0, 0],
    kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.1, 0],
  },
  turningBack: {
    hips: [-0.01488, 1.01929, 0], hipsTurn: [0.05, -0.37359, -0.01488], torsoTurn: [0.11, 0.01894, 0.02083], neckTurn: [0.02, -0.24431, 0], headTurn: [-0.06, -0.07838, 0],
    shoulderL: [0, -0.07863, 0], shoulderR: [0.0669, 0.05874, 0], wristL: [0.27228, 1.0091, 0.07529], elbowL: [0.42871, 0.09074, -0.9679],
    knucklesL: [-0.03152, -0.87262, 0.48739], backL: [0.94678, 0.16874, 0.27409], upperArmR: [1.12402, -1.09301, 1.01265], forearmR: [1.53562, 0.0305, 0], handR: [0, 0, 0],
    openR: [0.45, 0, 0], footL: [-0.23077, 0.15914, 0.49359], footR: [-0.07776, 0.01688, -0.10928], footTurnL: [-0.1156, 0.09324, 0], footTurnR: [0.74849, 0.23084, 0],
    knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.1, 0],
  },
  /** At the pillar, his hands clear of his shirt: where he has them there they would take the front of it along on their way. */
  bothHandsDown: {
    hips: [0, 1.06, 0.05], hipsTurn: [-0.1, 0, 0], torsoTurn: [0, 0, 0], neckTurn: [0.16, 0, 0], headTurn: [0.14, 0, 0], shoulderL: [0.02, 0.08, 0],
    shoulderR: [0.14233397, 0.03960695, 0], wristL: [0.17, 1.1, 0.34], elbowL: [0.5, -0.6, -1], knucklesL: [0, 0, 1], backL: [0.95, 0, 0.1],
    upperArmR: [1.33938042, -1.27777991, 0.94904317], forearmR: [0.67420227, 0.3030482, 0], handR: [0, 0, 0], openR: [0.4, 0, 0], footL: [0.13, 0, 0.03],
    footR: [-0.13, 0, -0.21], footTurnL: [0.02, -0.1, 0.12], footTurnR: [0.06, -0.74, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [0, 0.2, 0],
  },
  leaningBack: {
    hips: [0, 1.05, 0.1], hipsTurn: [-0.16, 0, 0], torsoTurn: [-0.08, 0, 0.03], neckTurn: [-0.24, 0, 0.04], headTurn: [-0.4548245, 0.0260277, 0.07412087],
    shoulderL: [-0.09, 0.02, 0], shoulderR: [0.07118914, 0.03263833, 0], wristL: [0.17, 1.1, 0.34], elbowL: [0.5, -0.6, -1], knucklesL: [0, 0, 1], backL: [0.95, 0, 0.1],
    upperArmR: [0.46942208, -1.40729713, 0.08237074], forearmR: [0.9626783, 0.28863447, 0], handR: [0, 0, 0], openR: [0.4, 0, 0], footL: [0.13, 0, 0.03],
    footR: [-0.13, 0, -0.21], footTurnL: [0.02, -0.1, 0.12], footTurnR: [0.06, -0.74, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [0, 0.2, 0],
  },
  afterHim: {
    hips: [-0.10888, 1.08181, -0.2242], hipsTurn: [-0.04, -0.39442, -0.1174], torsoTurn: [0.00051, 0.33401, 0.14923], neckTurn: [-0.00515, 0.47105, 0.0244],
    headTurn: [-0.07268, 0.61001, 0.0554], shoulderL: [-0.074, -0.02, 0], shoulderR: [0.10011, 0.00563, 0], wristL: [0.19287, 0.99458, -0.0933],
    elbowL: [0.15667, -0.06741, -0.33806], knucklesL: [-0.01867, -0.7905, 0.61218], backL: [0.98444, 0.07474, 0.159], upperArmR: [0.19893, -1.39344, -0.2191],
    forearmR: [0.30096, 0.27213, 0], handR: [-0.01116, 0.09143, 0], openR: [0.9674, 0, 0], footL: [0.13, 0, 0.03], footR: [-0.13, 0, -0.21], footTurnL: [0.06, -0.3, 0.14],
    footTurnR: [0, -0.74, 0], knees: [0.99804, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.2, 0],
  },
  upToTheSky: {
    hips: [0.06996, 1.08563, -0.04064], hipsTurn: [-0.03, -0.5501, 0.10797], torsoTurn: [0.03621, 0.02, -0.14013], neckTurn: [-0.18198, 0.15349, 0.00513],
    headTurn: [-0.32381, 0.19931, 0.05439], shoulderL: [-0.03709, -0.0199, 0], shoulderR: [0.11895, 0.00839, 0], wristL: [0.23785, 0.98604, 0.16239],
    elbowL: [0.28829, -0.05705, -0.22319], knucklesL: [-0.32279, -0.80251, 0.50179], backL: [0.80933, 0.01681, 0.58711], upperArmR: [0.14122, -1.39206, -0.31594],
    forearmR: [0.2925, 0.30929, 0], handR: [-0.00399, 0.11305, 0], openR: [0.46952, 0, 0], footL: [0.13, 0, 0.03], footR: [-0.13, 0, -0.21], footTurnL: [0, -0.3, 0],
    footTurnR: [0.2, -0.74, 0.08], knees: [0.9335, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0.94603, 0.78848], face: [0, 0.26432, 0],
  },
  onHisWatch: {
    hips: [-0.03955, 1.08618, -0.18048], hipsTurn: [-0.03773, -0.61515, -0.06464], torsoTurn: [0.08098, -0.01365, -0.03834], neckTurn: [0.22265, -0.01164, 0],
    headTurn: [0.28401, -0.12611, -0.00974], shoulderL: [0.06559, -0.00461, 0], shoulderR: [0.13189, 0.0515, 0], wristL: [0.14055, 0.98401, 0.05521],
    elbowL: [0.32069, -0.05387, -0.19848], knucklesL: [-0.40192, -0.82024, 0.40702], backL: [0.74237, -0.05673, 0.66758], upperArmR: [1.06907, -1.16548, 0.38421],
    forearmR: [1.87013, -1.46793, 0], handR: [-0.08418, 0.15032, 0], openR: [0.62192, 0, 0], footL: [0.13, 0, 0.03], footR: [-0.13, 0, -0.21],
    footTurnL: [0.04637, -0.3, 0.10819], footTurnR: [0.04544, -0.74, 0.01818], knees: [0.87421, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [-0.27599, 0.05333, 0],
  },
  palmUp: {
    hips: [-0.08317, 1.08181, -0.22129], hipsTurn: [-0.04, -0.62933, -0.12454], torsoTurn: [-0.00998, 0.19435, 0.14699], neckTurn: [-0.03148, 0.45773, 0.06],
    headTurn: [-0.07748, 0.62365, 0.13813], shoulderL: [0.01019, -0.00597, 0], shoulderR: [0.20434, 0.05804, 0], wristL: [0.1639, 1.01034, 0.01875],
    elbowL: [0.27482, -0.06859, -0.25377], knucklesL: [-0.25272, -0.77866, 0.5743], backL: [0.85962, 0.06888, 0.50627], upperArmR: [0.42255, -1.13114, 1.27692],
    forearmR: [1.16878, 1.63326, 0], handR: [0.0737, 0.04459, 0], openR: [1.09194, 0, 0], footL: [0.13, 0, 0.03], footR: [-0.13, 0, -0.21], footTurnL: [0.06, -0.3, 0.14],
    footTurnR: [0, -0.74, 0], knees: [0.80808, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [-0.17331, 0.13068, 0],
  },
} satisfies Record<string, Pose>;
