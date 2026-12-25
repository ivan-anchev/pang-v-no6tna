import { Color, LatheGeometry, LinearSRGBColorSpace, Mesh, NoToneMapping, Quaternion, Scene, Vector2, Vector3, type Material, type PerspectiveCamera } from 'three';
import { MeshBasicNodeMaterial, type WebGPURenderer } from 'three/webgpu';
import { float, normalView, positionViewDirection } from 'three/tsl';
import type { Presence, Zone } from '../fight/presence';
import type { Capsule } from '../geometry/capsule';
import { distance } from '../geometry/vec';

/** Where a man can be hit, what he strikes with, and the zone that was just hit, as the screen shows them. */
const COLOURS = { target: 0x37a5ff, spared: 0x9aa3ab, strike: 0xff3b1f, hit: 0xffef9a };
/** How solid a zone looks where it faces the camera, and how much more so at its outline. */
const SOLID = { middle: 0.16, outline: 0.7 };
/** Seconds the zone that was hit goes on flashing. */
const FLASH = 0.3;

interface Flash {
  zone: Zone;
  /** Seconds left of it. */
  left: number;
}

const UP = new Vector3(0, 1, 0);

/** Draws the zones over a finished picture, just as the rules of the fight see them. */
export class ZonesOverlay {
  visible = false;
  private readonly scene = new Scene();
  private readonly shown: Mesh[] = [];
  private readonly shapes = new Map<string, LatheGeometry>();
  private readonly materials = {
    target: glass(COLOURS.target),
    /** Where a man would be hit if he weren't on the floor. */
    spared: glass(COLOURS.spared),
    /** Over everything, as his own leg counts as a place to hit him too. */
    strike: glass(COLOURS.strike, 1.6, false),
    hit: glass(COLOURS.hit, 2.4),
    /** Puts nothing on the screen, but keeps what is behind it from showing through. */
    hides: new MeshBasicNodeMaterial({ colorWrite: false }),
  };
  private readonly flashes: (Flash | null)[] = [null, null];

  constructor(private readonly renderer: WebGPURenderer, private readonly camera: PerspectiveCamera) {}

  /** Lights up a zone of the man at that place among those shown. */
  flash(man: number, zone: Zone): void {
    this.flashes[man] = { zone, left: FLASH };
  }

  /** Call after the picture has been taken, `seconds` after the last one. */
  draw(presences: readonly Presence[], seconds: number): void {
    this.flashes.forEach((flash, man) => {
      if (flash) this.flashes[man] = flash.left > seconds ? { ...flash, left: flash.left - seconds } : null;
    });
    if (!this.visible) return;
    this.arrange(presences);
    const { autoClear, toneMapping, outputColorSpace } = this.renderer;
    // Any other way, three.js would put the whole canvas anew.
    Object.assign(this.renderer, { autoClear: false, toneMapping: NoToneMapping, outputColorSpace: LinearSRGBColorSpace });
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.camera);
    Object.assign(this.renderer, { autoClear, toneMapping, outputColorSpace });
  }

  private arrange(presences: readonly Presence[]): void {
    let used = 0;
    const put = (shape: Capsule, material: Material, order: number) => {
      const mesh = (this.shown[used] ??= this.blank());
      used++;
      mesh.material = material;
      mesh.renderOrder = order;
      this.place(mesh, shape);
    };
    const { hides, target, spared, hit, strike: striking } = this.materials;
    presences.forEach(({ targets, canBeHit, strike }, man) => {
      const flash = this.flashes[man];
      const calm = canBeHit ? target : spared;
      for (const { zone, shape } of targets) {
        put(shape, hides, 0);
        put(shape, flash?.zone === zone ? hit : calm, 1);
      }
      if (strike?.live) for (const shape of strike.shapes) put(shape, striking, 2);
    });
    this.shown.forEach((mesh, i) => (mesh.visible = i < used));
  }

  private blank(): Mesh {
    const mesh = new Mesh();
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  private place(mesh: Mesh, { from, to, fromRadius, toRadius }: Capsule): void {
    mesh.geometry = this.shapeOf(distance(from, to), fromRadius, toRadius);
    mesh.position.set(...from);
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, new Vector3(...to).sub(mesh.position).normalize()));
  }

  /** They are as stiff as his bones, so each is made once. */
  private shapeOf(length: number, fromRadius: number, toRadius: number): LatheGeometry {
    const key = [length, fromRadius, toRadius].map((size) => size.toFixed(4)).join();
    const shape = this.shapes.get(key) ?? roundedCone(length, fromRadius, toRadius);
    this.shapes.set(key, shape);
    return shape;
  }
}

/** Standing on its `from` end, which is at the origin, along y. */
function roundedCone(length: number, fromRadius: number, toRadius: number): LatheGeometry {
  const cap = (radius: number, y: number, start: number) => Array.from({ length: 9 }, (_, i) => {
    const angle = start + (i / 8) * (Math.PI / 2);
    return new Vector2(Math.max(0, radius * Math.cos(angle)), y + radius * Math.sin(angle));
  });
  return new LatheGeometry([...cap(fromRadius, 0, -Math.PI / 2), ...cap(toRadius, length, 0)], 24);
}

function glass(colour: number, strength = 1, depthTest = true): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest, color: new Color().setHex(colour, LinearSRGBColorSpace) });
  const edge = float(1).sub(normalView.dot(positionViewDirection).abs());
  material.opacityNode = edge.pow(2).mul(SOLID.outline).add(SOLID.middle).mul(strength).min(0.92);
  return material;
}
