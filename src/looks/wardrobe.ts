import { Mesh, type Material, type Object3D } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Drawing } from './look';

/** What everything on the stage has been drawn with, kept so that going back to a look takes no time. */
export class Wardrobe {
  private readonly made = new WeakMap<Mesh, Material>();
  /** Everything that was ever dressed under each root: a man has another head in some looks. */
  private readonly dressed = new WeakMap<Object3D, Set<Mesh>>();
  private readonly drawn = new WeakMap<Material, Map<Drawing, Material | null>>();

  constructor(private readonly renderer: WebGPURenderer) {}

  /** Draws everything under `root` with what `draw` makes for it. */
  dress(root: Object3D, draw: Drawing): void {
    const dressed = this.dressed.get(root) ?? new Set();
    this.dressed.set(root, dressed);
    for (const mesh of meshesUnder(root)) {
      dressed.add(mesh);
      const drawn = this.drawnWith(mesh, draw);
      mesh.visible = drawn !== null;
      if (drawn) mesh.material = drawn;
    }
  }

  /** Gives back what the looks made for everything they dressed under `root`, and draws it with what it was made with again. */
  undress(root: Object3D): void {
    for (const mesh of this.dressed.get(root) ?? []) {
      const made = this.madeWith(mesh);
      for (const drawn of this.drawn.get(made)?.values() ?? []) if (drawn !== made) drawn?.dispose();
      this.drawn.delete(made);
      mesh.material = made;
    }
  }

  private drawnWith(mesh: Mesh, draw: Drawing): Material | null {
    const made = this.madeWith(mesh);
    const known = this.drawn.get(made) ?? new Map<Drawing, Material | null>();
    this.drawn.set(made, known);
    const before = known.get(draw);
    if (before !== undefined) return before;
    const drawn = draw(made, mesh.geometry, this.renderer);
    known.set(draw, drawn);
    return drawn;
  }

  /** Every mesh here has one material. */
  private madeWith(mesh: Mesh): Material {
    const made = this.made.get(mesh) ?? [mesh.material].flat()[0]!;
    this.made.set(mesh, made);
    return made;
  }
}

function meshesUnder(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((part) => part instanceof Mesh && meshes.push(part));
  return meshes;
}
