import { DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D } from 'three';
import type { Fitting, Outfit } from '../../character/definition';
import { Fist } from '../../character/hands/fist';
import { createSkinMaterial } from '../../character/materials/skin';
import { skinRelief } from '../../character/materials/textures';
import { createTrainerKnitMaterial } from '../../character/materials/trainer-knit';
import { toBufferGeometry } from '../../character/to-buffer-geometry';
import type { Parts } from './parts';

/** A washed light-blue T-shirt, olive shorts and light trainers. His hands are empty. */
export function dress(parts: Parts, { wear }: Fitting): Outfit {
  const materials = createMaterials();
  wear(parts.handL, materials.skin);
  const fist = new Fist(wear(parts.handR, materials.skin));
  wear(parts.limbs, materials.skin);
  for (const cloth of [parts.shirt, parts.shorts]) wear(cloth, materials.cotton);
  for (const upper of [parts.shoeUpperL, parts.shoeUpperR]) wear(upper, materials.trainerKnit);
  for (const laces of [parts.shoeLacesL, parts.shoeLacesR]) wear(laces, materials.laces);
  for (const foam of [parts.shoeMidsoleL, parts.shoeMidsoleR]) wear(foam, materials.foam);
  for (const rubber of [parts.shoeOutsoleL, parts.shoeOutsoleR]) wear(rubber, materials.rubber);
  return { loose: [], followers: [fist], sunglasses: createSunglasses(parts, materials), seenClose: () => {} };
}

type Materials = ReturnType<typeof createMaterials>;

function createMaterials() {
  return {
    skin: createSkinMaterial(skinRelief('hands')),
    cotton: new MeshStandardMaterial({ roughness: 0.95, vertexColors: true, side: DoubleSide }),
    trainerKnit: createTrainerKnitMaterial(0xa9acb0),
    laces: new MeshStandardMaterial({ color: 0xd9d9d6, roughness: 0.9, vertexColors: true }),
    foam: new MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.78, vertexColors: true }),
    rubber: new MeshStandardMaterial({ color: 0x9a9b9c, roughness: 0.85, vertexColors: true }),
    frame: new MeshPhysicalMaterial({ color: 0x5a5f5c, roughness: 0.6 }),
    lens: new MeshPhysicalMaterial({ color: 0x08080a, roughness: 0.12, ior: 1.6, envMapIntensity: 0.5, transparent: true, opacity: 0.96 }),
  };
}

function createSunglasses(parts: Parts, materials: Materials): Object3D {
  const frame = new Mesh(toBufferGeometry(parts.frame), materials.frame);
  frame.castShadow = frame.receiveShadow = true;
  return new Group().add(frame, new Mesh(toBufferGeometry(parts.lenses), materials.lens));
}
