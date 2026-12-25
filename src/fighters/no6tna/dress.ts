import { Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D } from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { BendingSkin } from '../../character/body/bending-skin';
import type { Fitting, Outfit } from '../../character/definition';
import { growBodyHair } from '../../character/materials/body-hair';
import { loadFabric } from '../../character/materials/fabric';
import { drawHands } from '../../character/materials/hands';
import { createSkinMaterial } from '../../character/materials/skin';
import { createSockKnitMaterial } from '../../character/materials/sock-knit';
import { skinRelief } from '../../character/materials/textures';
import { createTrainerKnitMaterial } from '../../character/materials/trainer-knit';
import { toBufferGeometry } from '../../character/to-buffer-geometry';
import { Clothes } from './cloth/clothes';
import type { Parts } from './parts';
import { Joint } from './props/joint';
import { createBreath, createSmoke } from './props/smoke';

/** A washed light-blue T-shirt, olive shorts and light trainers, with a joint in his right hand. */
export async function dress(parts: Parts, { renderer, rig, wear }: Fitting): Promise<Outfit> {
  const materials = createMaterials();
  const clothes = new Clothes(renderer, parts, rig, await Promise.all([loadFabric('jersey'), loadFabric('twill')]));
  const skin = new BendingSkin(parts.skin, materials.skin);
  const onSkin = [skin, new BendingSkin(parts.socks, materials.sockKnit), new BendingSkin(parts.bracelet, materials.string)];
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wear(upper, materials.trainerKnit);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wear(laces, materials.laces);
  for (const foam of [parts.shoeMidsoleL, parts.shoeMidsoleR]) wear(foam, materials.foam);
  for (const rubber of [parts.shoeOutsoleL, parts.shoeOutsoleR]) wear(rubber, materials.rubber);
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

function createMaterials() {
  return {
    skin: createSkinMaterial(skinRelief('hands'), { hair: growBodyHair([0.045, 0.028, 0.02]), hands: drawHands({ nails: true, veins: 1 }) }),
    sockKnit: createSockKnitMaterial(0x8b8c8e),
    string: new MeshPhysicalNodeMaterial({ color: 0xa3121c, roughness: 0.8, specularIntensity: 0.4 }),
    trainerKnit: createTrainerKnitMaterial(0xa9acb0),
    laces: new MeshStandardMaterial({ color: 0xd9d9d6, roughness: 0.9, vertexColors: true }),
    foam: new MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.78, vertexColors: true }),
    rubber: new MeshStandardMaterial({ color: 0x9a9b9c, roughness: 0.85, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x4d5450, roughness: 0.6 }),
    lens: new MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: 0.34, ior: 1.5, envMapIntensity: 0.3 }),
  };
}

function createSunglasses(parts: Parts, materials: Materials): Object3D {
  const frame = new Mesh(toBufferGeometry(parts.frame), materials.frame);
  frame.castShadow = frame.receiveShadow = true;
  return new Group().add(frame, new Mesh(toBufferGeometry(parts.lenses), materials.lens));
}
