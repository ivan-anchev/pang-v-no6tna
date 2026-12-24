import { BackSide, BoxGeometry, BufferAttribute, DoubleSide, InstancedMesh, Matrix4, Mesh, PlaneGeometry, type BufferGeometry, type DirectionalLight, type Object3D } from 'three';
import { MeshStandardNodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import { abs, color, dFdx, dFdy, float, length, lights, max, mix, normalView, normalize, positionView, positionWorld, sign, smoothstep, texture, vec2, vec4 } from 'three/tsl';
import { layeredNoise, paint, tileNoise } from './painted';

/** A room to be photographed in: a concrete floor, a hand-painted canvas hung behind him, and dark walls. Fighters use `reach` metres either way from its middle. */
export function createStudio(renderer: WebGPURenderer, lamp: DirectionalLight, reach: number): Object3D[] {
  const set = [createFloor(renderer), createCanvas(renderer, reach), createWalls(), createFloorMarks(reach)];
  for (const { material } of set) material.lightsNode = lights([lamp]);
  return set;
}

type SetPiece = Mesh<BufferGeometry, MeshStandardNodeMaterial>;

const ROOM = { width: 26, depth: 18, height: 7 };
/** Metres one repeat of the floor's stains covers, and of its grain. */
const STAINS = 6.5;
const GRAIN = 0.9;

function createFloor(renderer: WebGPURenderer): SetPiece {
  // Red: how light the cement dried. Green: how worn smooth it is. Blue: cracks.
  const stains = paint(renderer, 2048, (at) => {
    const cloud = layeredNoise(at, 5, 7, 3);
    const worn = layeredNoise(at, 3, 5, 41);
    const vein = abs(layeredNoise(at, 4, 7, 77).sub(0.5));
    const cracked = smoothstep(0.004, 0.0005, vein).mul(smoothstep(0.52, 0.66, layeredNoise(at, 3, 2, 90)));
    return vec4(cloud, worn, cracked, 1);
  });
  // Red: sand and air bubbles in the surface, as a height. Green: specks.
  const grain = paint(renderer, 1024, (at) => {
    const sand = layeredNoise(at, 48, 4, 7);
    const bubbles = smoothstep(0.93, 0.99, tileNoise(at, 90, 23));
    return vec4(sand.sub(bubbles.mul(0.5)), smoothstep(0.8, 0.95, tileNoise(at, 160, 31)), 0, 1);
  });
  const place = positionWorld.xz;
  const broad = texture(stains, place.div(STAINS));
  const fine = texture(grain, place.div(GRAIN));
  const material = new MeshStandardNodeMaterial({ metalness: 0 });
  const cement = mix(color(0x6a6762), color(0x8b867f), smoothstep(0.25, 0.75, broad.r));
  material.colorNode = vec4(cement
    .mul(fine.r.mul(0.3).add(0.82))
    .mul(fine.g.mul(-0.16).add(1))
    .mul(broad.b.mul(-0.55).add(1)), 1);
  material.roughnessNode = mix(float(0.55), float(0.85), smoothstep(0.3, 0.65, broad.g)).add(fine.r.sub(0.5).mul(0.2));
  material.normalNode = pressed(fine.r.mul(0.0004).sub(broad.b.mul(0.0015)));
  const floor = new Mesh(new PlaneGeometry(ROOM.width, ROOM.depth).rotateX(-Math.PI / 2), material);
  floor.receiveShadow = true;
  return floor;
}

/** Tilts the surface's normal by how a height in metres changes across the screen. */
function pressed(height: Node<'float'>): Node<'vec3'> {
  const [acrossX, acrossY] = [dFdx(positionView), dFdy(positionView)];
  const [alongX, alongY] = [acrossY.cross(normalView), normalView.cross(acrossX)];
  const area = acrossX.dot(alongX);
  return normalize(normalView.mul(max(area.abs(), 1e-12)).sub(alongX.mul(dFdx(height)).add(alongY.mul(dFdy(height))).mul(sign(area))));
}

/** Where the canvas hangs, how tightly it turns onto the floor, and how far forward it lies there, along z in metres. */
const HANG = { z: -3, turn: 0.55, front: -1.55, top: 6.2 };

/** A painted canvas backdrop, in soft folds where it hangs and flat where it runs out over the floor. */
function createCanvas(renderer: WebGPURenderer, reach: number): SetPiece {
  const paintwork = paint(renderer, 2048, (at) => {
    const clouds = layeredNoise(at, 3, 4, 11);
    return vec4(clouds, brushed(at.add(clouds.mul(0.09))), layeredNoise(at, 128, 3, 53), 1);
  });
  const width = 2 * reach + 9;
  const [across, along] = [220, 60];
  const geometry = new PlaneGeometry(1, 1, across, along);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const uvs = geometry.getAttribute('uv') as BufferAttribute;
  const [lying, bent] = [HANG.front - HANG.z - HANG.turn, (Math.PI / 2) * HANG.turn];
  const total = lying + bent + HANG.top - HANG.turn;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * width;
    const run = (0.5 - position.getY(i)) * total;
    const { y, z, hanging } = alongCanvas(total - run, lying, bent);
    position.setXYZ(i, x, y + 0.004, z + hanging * (0.05 * Math.sin(x * 1.7 + 0.6 * Math.sin(x * 0.9)) + 0.018 * Math.sin(x * 5.3 + y * 0.4)));
    uvs.setXY(i, x / 7, run / 7);
  }
  geometry.computeVertexNormals();
  const painted = texture(paintwork);
  const material = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.93, side: DoubleSide });
  const pigment = mix(color(0x625e59), color(0x857f78), smoothstep(0.2, 0.8, painted.r.mul(0.78).add(painted.g.mul(0.22))));
  material.colorNode = vec4(mix(pigment, color(0x747b80), smoothstep(0.55, 0.8, painted.r).mul(0.35)).mul(painted.b.mul(0.2).add(0.9)), 1);
  const canvas = new Mesh(geometry, material);
  canvas.receiveShadow = true;
  return canvas;
}

/** Broad brush strokes from 0 to 1, laid criss-cross: where one way fades out, the other takes over. */
function brushed(at: Node<'vec2'>): Node<'float'> {
  const strokes = (along: Node<'vec2'>, seed: number) =>
    tileNoise(along, 5, seed, 22).mul(0.5).add(tileNoise(along, 7, seed + 1, 61).mul(0.32)).add(tileNoise(along, 9, seed + 2, 190).mul(0.18));
  const [rising, falling] = [vec2(at.x.add(at.y), at.y.sub(at.x)), vec2(at.x.sub(at.y), at.x.add(at.y))];
  return mix(strokes(rising, 29), strokes(falling, 37), smoothstep(0.2, 0.8, tileNoise(at, 13, 43)));
}

/** A point `run` metres along the canvas from its front edge: over the floor, round the turn, then up. */
function alongCanvas(run: number, lying: number, bent: number): { y: number; z: number; hanging: number } {
  if (run < lying) return { y: 0, z: HANG.front - run, hanging: 0 };
  const angle = Math.min((run - lying) / HANG.turn, Math.PI / 2);
  const up = Math.max(0, run - lying - bent);
  const hanging = Math.min(1, up / 1.5);
  return { y: HANG.turn * (1 - Math.cos(angle)) + up, z: HANG.front - lying - HANG.turn * Math.sin(angle), hanging: hanging * hanging };
}

function createWalls(): SetPiece {
  const material = new MeshStandardNodeMaterial({ color: 0x3c3d40, roughness: 0.95, side: BackSide });
  const walls = new Mesh(new BoxGeometry(ROOM.width, ROOM.height, ROOM.depth).translate(0, ROOM.height / 2 - 0.02, 0), material);
  return walls;
}

/** Strips of tape across the back of the floor, a metre apart, as a studio marks out distances. They show how fast he goes. */
function createFloorMarks(reach: number): SetPiece {
  const metres = Math.floor(reach) + 2;
  const tape = new PlaneGeometry(0.025, 0.3).rotateX(-Math.PI / 2);
  const material = new MeshStandardNodeMaterial({ roughness: 0.85 });
  material.colorNode = vec4(color(0x3b3b3d).mul(length(positionWorld.xz.fract().sub(0.5)).mul(0.2).add(0.9)), 1);
  const marks = new InstancedMesh(tape, material, 2 * metres + 1);
  for (let i = -metres; i <= metres; i++) marks.setMatrixAt(i + metres, new Matrix4().makeTranslation(i, 0.0015, -0.75));
  marks.receiveShadow = true;
  return marks;
}
