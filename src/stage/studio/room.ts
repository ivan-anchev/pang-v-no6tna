import { BufferAttribute, DoubleSide, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Shape, ShapeGeometry, Vector2, type BufferGeometry, type DirectionalLight, type Object3D } from 'three';
import { MeshStandardNodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import { color, dFdx, dFdy, float, length, lights, max, mix, normalView, normalize, positionView, positionWorld, sign, smoothstep, texture, vec2, vec4 } from 'three/tsl';
import { closeRings } from '../../geometry/close-rings';
import { describe } from '../../substance';
import { layeredNoise, paint, tileNoise } from '../painted';

/** A room to be photographed in: a concrete floor that turns up into hand-painted walls all round him. Fighters use `reach` metres either way from its middle. */
export function createRoom(renderer: WebGPURenderer, lamp: DirectionalLight, reach: number): Object3D[] {
  const cement = pourCement(renderer);
  const ring = createRing(reach);
  const set = [createFloor(cement, ring), createCove(renderer, cement, ring), createFloorMarks(reach)];
  for (const { material } of set) material.lightsNode = lights([lamp]);
  return set;
}

type SetPiece = Mesh<BufferGeometry, MeshStandardNodeMaterial>;

/** Metres one repeat of the floor's stains covers, and of its grain. */
const STAINS = 6.5;
const GRAIN = 0.9;

interface Surface {
  colour: Node<'vec3'>;
  roughness: Node<'float'>;
  /** In metres. */
  height: Node<'float'>;
}

/** Trowelled cement, wherever on the ground it is asked for. */
function pourCement(renderer: WebGPURenderer): Surface {
  // Red: how light the cement dried. Green: how worn smooth it is.
  const stains = paint(renderer, 2048, (at) => vec4(layeredNoise(at, 5, 7, 3), layeredNoise(at, 3, 5, 41), 0, 1));
  // Red: sand and air bubbles in the surface, as a height. Green: specks.
  const grain = paint(renderer, 1024, (at) => {
    const sand = layeredNoise(at, 48, 4, 7);
    const bubbles = smoothstep(0.93, 0.99, tileNoise(at, 90, 23));
    return vec4(sand.sub(bubbles.mul(0.5)), smoothstep(0.8, 0.95, tileNoise(at, 160, 31)), 0, 1);
  });
  const place = positionWorld.xz;
  const broad = texture(stains, place.div(STAINS));
  const fine = texture(grain, place.div(GRAIN));
  const dried = mix(color(0x6a6762), color(0x8b867f), smoothstep(0.25, 0.75, broad.r));
  return {
    colour: dried.mul(fine.r.mul(0.3).add(0.82)).mul(fine.g.mul(-0.16).add(1)),
    roughness: mix(float(0.55), float(0.85), smoothstep(0.3, 0.65, broad.g)).add(fine.r.sub(0.5).mul(0.2)),
    height: fine.r.mul(0.0004),
  };
}

function createFloor(cement: Surface, ring: Ring): SetPiece {
  const outline = new Shape(ring.points.map(({ at, inward }) => at.clone().addScaledVector(inward, TURN)));
  const material = new MeshStandardNodeMaterial({ metalness: 0, side: DoubleSide });
  material.colorNode = vec4(cement.colour, 1);
  material.roughnessNode = cement.roughness;
  material.normalNode = pressed(cement.height);
  // Drawn in x and z, then laid down.
  const floor = new Mesh(new ShapeGeometry(outline).rotateX(Math.PI / 2), describe(material, { kind: 'set', piece: 'floor' }));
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

/** How gently the floor turns up into the walls, and how high those go, in metres. */
const TURN = 1;
const HEIGHT = 7;
/** Where the walls stand, along z: the back one, and the one behind the camera. */
const BACK = -3.3;
const FRONT = 7.8;
const CORNER = 2.6;
/** Metres one repeat of the brushwork covers, or as near as makes it meet itself round the room. */
const BRUSHWORK = 7;

/** The line the walls follow round the room, in x and z. */
interface Ring {
  points: { at: Vector2; inward: Vector2 }[];
  length: number;
}

/** Wide enough that the camera is still inside with him at the end of the floor. */
function createRing(reach: number): Ring {
  const side = reach + 8;
  const outline = new Shape();
  outline.moveTo(0, BACK).lineTo(side - CORNER, BACK).absarc(side - CORNER, BACK + CORNER, CORNER, -Math.PI / 2, 0, false);
  outline.lineTo(side, FRONT - CORNER).absarc(side - CORNER, FRONT - CORNER, CORNER, 0, Math.PI / 2, false);
  outline.lineTo(CORNER - side, FRONT).absarc(CORNER - side, FRONT - CORNER, CORNER, Math.PI / 2, Math.PI, false);
  outline.lineTo(-side, BACK + CORNER).absarc(CORNER - side, BACK + CORNER, CORNER, Math.PI, Math.PI * 1.5, false).lineTo(0, BACK);
  const steps = 320;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const along = outline.getTangentAt(i / steps);
    return { at: outline.getPointAt(i / steps), inward: new Vector2(-along.y, along.x) };
  });
  return { points, length: outline.getLength() };
}

/** Walls that rise out of the floor all round, painted by hand. Towards the ground the paint has worn off down to the cement. */
function createCove(renderer: WebGPURenderer, cement: Surface, ring: Ring): SetPiece {
  const paintwork = paint(renderer, 2048, (at) => {
    const clouds = layeredNoise(at, 3, 4, 11);
    return vec4(clouds, brushed(at.add(clouds.mul(0.09))), layeredNoise(at, 128, 3, 53), 1);
  });
  const painted = texture(paintwork);
  const pigment = mix(color(0x625e59), color(0x857f78), smoothstep(0.2, 0.8, painted.r.mul(0.78).add(painted.g.mul(0.22))));
  const cool = mix(pigment, color(0x747b80), smoothstep(0.55, 0.8, painted.r).mul(0.35)).mul(painted.b.mul(0.2).add(0.9));
  const height = positionWorld.y;
  const kept = smoothstep(0.05, 0.6, height.add(painted.g.sub(0.5).mul(0.35)).add(painted.b.sub(0.5).mul(0.3)));
  const material = new MeshStandardNodeMaterial({ metalness: 0 });
  // The lamp is aimed at him, and the walls fall off into the dark above it.
  material.colorNode = vec4(mix(cement.colour, cool, kept).mul(smoothstep(2.2, HEIGHT, height).mul(-0.55).add(1)), 1);
  material.roughnessNode = mix(cement.roughness, float(0.93), kept);
  const cove = new Mesh(coveGeometry(ring), describe(material, { kind: 'set', piece: 'wall' }));
  cove.receiveShadow = true;
  return cove;
}

const COVE_ROWS = 26;

function coveGeometry({ points, length }: Ring): BufferGeometry {
  const geometry = new PlaneGeometry(1, 1, points.length - 1, COVE_ROWS);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const uvs = geometry.getAttribute('uv') as BufferAttribute;
  const bent = (Math.PI / 2) * TURN;
  const total = bent + HEIGHT - TURN;
  const repeats = Math.round(length / BRUSHWORK);
  for (let i = 0; i < position.count; i++) {
    const { at, inward } = points[i % points.length]!;
    // Closer together round the turn, where it bends.
    const run = total * (1 - Math.floor(i / points.length) / COVE_ROWS) ** 1.5;
    const angle = Math.min(run / TURN, Math.PI / 2);
    const { x, y: z } = at.clone().addScaledVector(inward, TURN * (1 - Math.sin(angle)));
    position.setXYZ(i, x, TURN * (1 - Math.cos(angle)) + Math.max(0, run - bent), z);
    uvs.setXY(i, ((i % points.length) / (points.length - 1)) * repeats, run / BRUSHWORK);
  }
  geometry.computeVertexNormals();
  closeRings(geometry, COVE_ROWS + 1, points.length);
  return geometry;
}

/** Broad brush strokes from 0 to 1, laid criss-cross: where one way fades out, the other takes over. */
function brushed(at: Node<'vec2'>): Node<'float'> {
  const strokes = (along: Node<'vec2'>, seed: number) =>
    tileNoise(along, 5, seed, 22).mul(0.5).add(tileNoise(along, 7, seed + 1, 61).mul(0.32)).add(tileNoise(along, 9, seed + 2, 190).mul(0.18));
  const [rising, falling] = [vec2(at.x.add(at.y), at.y.sub(at.x)), vec2(at.x.sub(at.y), at.x.add(at.y))];
  return mix(strokes(rising, 29), strokes(falling, 37), smoothstep(0.2, 0.8, tileNoise(at, 13, 43)));
}

/** Strips of tape across the back of the floor, a metre apart, as a studio marks out distances. They show how fast he goes. */
function createFloorMarks(reach: number): SetPiece {
  const metres = Math.floor(reach) + 2;
  const tape = new PlaneGeometry(0.025, 0.3).rotateX(-Math.PI / 2);
  const material = new MeshStandardNodeMaterial({ roughness: 0.85 });
  material.colorNode = vec4(color(0x3b3b3d).mul(length(positionWorld.xz.fract().sub(0.5)).mul(0.2).add(0.9)), 1);
  const marks = new InstancedMesh(tape, describe(material, { kind: 'set', piece: 'marks' }), 2 * metres + 1);
  for (let i = -metres; i <= metres; i++) marks.setMatrixAt(i + metres, new Matrix4().makeTranslation(i, 0.0015, -0.75));
  marks.receiveShadow = true;
  return marks;
}
