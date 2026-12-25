import { DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Material, type Object3D, type Texture } from 'three';
import { vertexColor } from 'three/tsl';
import type { Fitting, Outfit } from '../../character/definition';
import { letPageDraw } from '../../character/let-page-draw';
import { Fist } from '../../character/hands/fist';
import { uncreased } from '../../character/materials/creases';
import { loadFabric } from '../../character/materials/fabric';
import { growBodyHair } from '../../character/materials/body-hair';
import { drawHands } from '../../character/materials/hands';
import { createSkinMaterial } from '../../character/materials/skin';
import { skinRelief } from '../../character/materials/textures';
import { createSockKnitMaterial } from '../../character/materials/sock-knit';
import { createTrainerKnitMaterial } from '../../character/materials/trainer-knit';
import type { SkinnedPart } from '../../character/skinned-part';
import { toBufferGeometry } from '../../character/to-buffer-geometry';
import { createCashmereMaterial } from './cloth/cashmere';
import { Clothes, ZIP_METAL } from './cloth/clothes';
import { Zip } from './outfit/zip';
import type { Parts } from './parts';
import { Iqos } from './props/iqos';
import { createAerosol } from './props/aerosol';

/** The cashmere set, white T-shirt and charcoal trainers, with the IQOS in his left hand and its vapour in front of him. */
export async function dress(parts: Parts, { renderer, rig, wear }: Fitting): Promise<Outfit> {
  const cashmere = loadFabric('cashmere');
  const [grain, wool, clothes] = await Promise.all([skinRelief('hands'), cashmere, Clothes.create(renderer, parts, rig, cashmere)]);
  const materials = createMaterials(grain);
  wear(parts.handL, materials.skin);
  const fist = new Fist(wear(parts.handR, materials.skin));
  const worn: [SkinnedPart, Material][] = [
    [parts.collar, createCashmereMaterial(wool, uncreased(vertexColor().a))], [parts.tShirt, materials.cotton],
    [parts.shoeUpperL, materials.trainerKnit], [parts.shoeUpperR, materials.trainerKnit], [parts.shoeLacesL, materials.laces], [parts.shoeLacesR, materials.laces],
    [parts.shoeMidsoleL, materials.foam], [parts.shoeMidsoleR, materials.foam], [parts.shoeOutsoleL, materials.rubber], [parts.shoeOutsoleR, materials.rubber],
    [parts.sockL, materials.sockKnit], [parts.sockR, materials.sockKnit],
  ];
  for (const [part, material] of worn) {
    await letPageDraw();
    wear(part, material);
  }
  const iqos = new Iqos(parts.iqosShell);
  rig.bones.handL.add(iqos.object);

  const [zip, vapour] = [new Zip(parts.zipSlider, materials.zip), createAerosol()];
  return {
    loose: [clothes.object, zip.object, vapour.object],
    followers: [fist, iqos, clothes, zip, vapour],
    sunglasses: createSunglasses(parts, materials),
    seenClose: (close) => clothes.seenClose(close),
  };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials(grain: Texture) {
  return {
    skin: createSkinMaterial(grain, { hair: growBodyHair([0.05, 0.03, 0.02]), hands: drawHands({ nails: false, veins: 0.4 }) }),
    zip: new MeshStandardMaterial(ZIP_METAL),
    cotton: new MeshStandardMaterial({ color: 0xd8d4cb, roughness: 0.95, vertexColors: true, side: DoubleSide }),
    trainerKnit: createTrainerKnitMaterial(0x484a4f),
    sockKnit: createSockKnitMaterial(0x7c7d80),
    laces: new MeshStandardMaterial({ color: 0x3d3e42, roughness: 0.9, vertexColors: true }),
    foam: new MeshStandardMaterial({ color: 0xe0dace, roughness: 0.78, vertexColors: true }),
    rubber: new MeshStandardMaterial({ color: 0x232223, roughness: 0.85, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    lens: new MeshPhysicalMaterial({ color: 0x06070a, roughness: 0.03, ior: 2.2, envMapIntensity: 2.2, transparent: true, opacity: 0.97 }),
  };
}

function createSunglasses(parts: Parts, materials: Materials): Object3D {
  const frame = new Mesh(toBufferGeometry(parts.frame), materials.frame);
  frame.castShadow = frame.receiveShadow = true;
  return new Group().add(frame, new Mesh(toBufferGeometry(parts.lenses), materials.lens));
}
