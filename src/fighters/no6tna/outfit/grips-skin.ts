import { standForCutting } from '../../../character/body/cutting-stance';
import { bendPoints, toRigids } from '../../../character/rig/dual-quaternion';
import { pickWeights, type SkinWeights } from '../../../character/rig/skinning';
import { nearestAmong } from '../../../geometry/nearest';
import { standingBody } from '../body/standing';
import { createCharacterRig } from '../rig';

/** Cloth that grips him is this close to his skin, in metres. */
const REACH = 0.05;

/** Binds cloth, as it was cut, to go wherever the skin next to it goes. Any that has none next to it is bound to nothing in particular. */
export function bindToSkin(cloth: Float32Array): SkinWeights {
  const { positions, skin, hands } = standingBody();
  const rig = createCharacterRig(hands);
  standForCutting(rig.bones);
  const nearest = nearestAmong(bendPoints(positions, skin, toRigids(rig.skinMatrices())), REACH);
  return pickWeights(skin, Array.from({ length: cloth.length / 3 }, (_, v) => nearest(cloth[v * 3]!, cloth[v * 3 + 1]!, cloth[v * 3 + 2]!) ?? 0));
}
