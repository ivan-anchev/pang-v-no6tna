import { Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Material, type Object3D, type Texture } from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { BendingSkin } from '../../character/body/bending-skin';
import type { Fitting, Outfit } from '../../character/definition';
import { letPageDraw } from '../../character/let-page-draw';
import { growBodyHair } from '../../character/materials/body-hair';
import { loadFabric } from '../../character/materials/fabric';
import { drawHands } from '../../character/materials/hands';
import { createSkinMaterial } from '../../character/materials/skin';
import { createSockKnitMaterial } from '../../character/materials/sock-knit';
import { skinRelief } from '../../character/materials/textures';
import { createTrainerKnitMaterial } from '../../character/materials/trainer-knit';
import type { SkinnedPart } from '../../character/skinned-part';
import { toBufferGeometry } from '../../character/to-buffer-geometry';
import { Clothes } from './cloth/clothes';
import type { Parts } from './parts';
import { Joint } from './props/joint';
import { createBreath, createSmoke } from './props/smoke';

/** A washed light-blue T-shirt, olive shorts and light trainers, with a joint in his right hand. */
export async function dress(parts: Parts, { renderer, rig, wear }: Fitting): Promise<Outfit> {
  const fabrics = Promise.all([loadFabric('jersey'), loadFabric('twill')]);
  const [grain, clothes] = await Promise.all([skinRelief('hands'), Clothes.create(renderer, parts, rig, fabrics)]);
  const materials = createMaterials(grain);
  const skin = new BendingSkin(parts.skin, materials.skin);
  await letPageDraw();
  const onSkin = [skin, new BendingSkin(parts.socks, materials.sockKnit), new BendingSkin(parts.bracelet, materials.string)];
  const shoes: [SkinnedPart, Material][] = [
    [parts.shoeUpperL, materials.trainerKnit], [parts.shoeUpperR, materials.trainerKnit], [parts.shoeLacesL, materials.laces], [parts.shoeLacesR, materials.laces],
    [parts.shoeMidsoleL, materials.foam], [parts.shoeMidsoleR, materials.foam], [parts.shoeOutsoleL, materials.rubber], [parts.shoeOutsoleR, materials.rubber],
  ];
  for (const [part, material] of shoes) {
    await letPageDraw();
    wear(part, material);
  }
  const [joint, smoke, breath] = [new Joint(), createSmoke(), createBreath()];
  rig.bones.handR.add(joint.object);
  return {
    loose: [...onSkin.map(({ object }) => object), clothes.object, smoke.object, breath.object],
    followers: [...onSkin, clothes, joint, smoke, breath],
    sunglasses: createSunglasses(parts, materials),
    seenClose: (close) => skin.seenClose(close),
  };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials(grain: Texture) {
  return {
    skin: createSkinMaterial(grain, { hair: growBodyHair([0.045, 0.028, 0.02]), hands: drawHands({ nails: true, veins: 1 }) }),
    sockKnit: createSockKnitMaterial(0x8b8c8e),
    string: new MeshPhysicalNodeMaterial({ color: 0xa3121c, roughness: 0.8, specularIntensity: 0.4 }),
    trainerKnit: createTrainerKnitMaterial(0xa9acb0),
    laces: new MeshStandardMaterial({ color: 0xd9d9d6, roughness: 0.9, vertexColors: true }),
    foam: new MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.78, vertexColors: true }),
    rubber: new MeshStandardMaterial({ color: 0x747473, roughness: 0.85, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x5a5d56, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    // Dark glass, polished: what shows on it is the sky and the square.
    lens: new MeshPhysicalMaterial({ color: 0x080909, roughness: 0.03, ior: 1.65, envMapIntensity: 1.3 }),
  };
}

function createSunglasses(parts: Parts, materials: Materials): Object3D {
  const frame = new Mesh(toBufferGeometry(parts.frame), materials.frame);
  frame.castShadow = frame.receiveShadow = true;
  return new Group().add(frame, new Mesh(toBufferGeometry(parts.lenses), materials.lens));
}
