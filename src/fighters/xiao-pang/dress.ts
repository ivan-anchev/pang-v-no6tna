import { DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D } from 'three';
import { vertexColor } from 'three/tsl';
import type { Fitting, Outfit } from '../../character/definition';
import { Fist } from '../../character/hands/fist';
import { uncreased } from '../../character/materials/creases';
import { loadFabric } from '../../character/materials/fabric';
import { growBodyHair } from '../../character/materials/body-hair';
import { drawHands } from '../../character/materials/hands';
import { createSkinMaterial } from '../../character/materials/skin';
import { skinRelief } from '../../character/materials/textures';
import { createTrainerKnitMaterial } from '../../character/materials/trainer-knit';
import { toBufferGeometry } from '../../character/to-buffer-geometry';
import { createCashmereMaterial, type CashmereMaker } from './cloth/cashmere';
import { Clothes, ZIP_METAL } from './cloth/clothes';
import { Zip } from './outfit/zip';
import type { Parts } from './parts';
import { Iqos } from './props/iqos';
import { createAerosol } from './props/aerosol';

/** The cashmere set, white T-shirt and charcoal trainers, with the IQOS in his left hand and its vapour in front of him. */
export async function dress(parts: Parts, { renderer, rig, wear }: Fitting): Promise<Outfit> {
  const materials = createMaterials();
  const wool = await loadFabric('cashmere');
  const createCashmere: CashmereMaker = (hang) => createCashmereMaterial(wool, hang);
  wear(parts.handL, materials.skin);
  const fist = new Fist(wear(parts.handR, materials.skin));
  wear(parts.collar, createCashmere(uncreased(vertexColor().a)));
  wear(parts.tShirt, materials.cotton);
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wear(upper, materials.trainerKnit);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wear(laces, materials.laces);
  for (const foam of [parts.shoeMidsoleL, parts.shoeMidsoleR]) wear(foam, materials.foam);
  for (const rubber of [parts.shoeOutsoleL, parts.shoeOutsoleR]) wear(rubber, materials.rubber);
  const iqos = new Iqos();
  rig.bones.handL.add(iqos.object);

  const [clothes, zip, vapour] = [new Clothes(renderer, parts, rig, createCashmere), new Zip(parts.zipSlider, materials.zip), createAerosol()];
  return {
    loose: [clothes.object, zip.object, vapour.object],
    followers: [fist, iqos, clothes, zip, vapour],
    sunglasses: createSunglasses(parts, materials),
    seenClose: (close) => clothes.seenClose(close),
  };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials() {
  return {
    skin: createSkinMaterial(skinRelief('hands'), { hair: growBodyHair([0.05, 0.03, 0.02]), hands: drawHands({ nails: false, veins: 0.4 }) }),
    zip: new MeshStandardMaterial(ZIP_METAL),
    cotton: new MeshStandardMaterial({ color: 0xd8d4cb, roughness: 0.95, vertexColors: true, side: DoubleSide }),
    trainerKnit: createTrainerKnitMaterial(0x484a4f),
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
