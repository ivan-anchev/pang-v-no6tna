import { Mesh, type Material, type Object3D } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Look } from './look';

/** What everything on the stage is drawn with in each look, kept so that going back to one takes no time. */
export class Wardrobe {
  private readonly made = new WeakMap<Mesh, Material>();
  private readonly drawn = new WeakMap<Material, Map<Look, Material | null>>();

  constructor(private readonly renderer: WebGPURenderer) {}

  /** Draws everything under `root` the way `look` has it. */
  dress(root: Object3D, look: Look): void {
    for (const mesh of meshesUnder(root)) {
      const drawn = this.drawnWith(mesh, look);
      mesh.visible = drawn !== null;
      if (drawn) mesh.material = drawn;
    }
  }

  /** Gives back what the looks made for everything under `root`, and draws it with what it was made with again. */
  undress(root: Object3D): void {
    for (const mesh of meshesUnder(root)) {
      const made = this.madeWith(mesh);
      for (const drawn of this.drawn.get(made)?.values() ?? []) if (drawn !== made) drawn?.dispose();
      this.drawn.delete(made);
      mesh.material = made;
    }
  }

  private drawnWith(mesh: Mesh, look: Look): Material | null {
    const made = this.madeWith(mesh);
    const looks = this.drawn.get(made) ?? new Map<Look, Material | null>();
    this.drawn.set(made, looks);
    const known = looks.get(look);
    if (known !== undefined) return known;
    const drawn = look.draw(made, mesh.geometry, this.renderer);
    looks.set(look, drawn);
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
