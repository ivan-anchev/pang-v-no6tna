import { StorageBufferAttribute, type StorageBufferNode } from 'three/webgpu';
import { storage } from 'three/tsl';

/** Four numbers for each vertex, which live and change on the graphics card. */
export type Vectors = StorageBufferNode<'vec4'>;

/** Numbers the graphics card only reads, in twos or fours. */
export type Fours = StorageBufferNode<'vec4'>;
export type WholeFours = StorageBufferNode<'uvec4'>;
export type WholePairs = StorageBufferNode<'uvec2'>;

/** The memory one man's cloth takes up on the graphics card. Three.js holds on to it until it is told to let go. */
export class ClothMemory {
  private readonly taken: StorageBufferAttribute[] = [];

  vectors(count: number): Vectors {
    return storage(this.take(new StorageBufferAttribute(count, 4)), 'vec4');
  }

  fours(numbers: Float32Array): Fours {
    return storage(this.take(new StorageBufferAttribute(numbers, 4)), 'vec4').toReadOnly();
  }

  wholeFours(numbers: Uint32Array): WholeFours {
    return storage(this.take(new StorageBufferAttribute(numbers, 4)), 'uvec4').toReadOnly();
  }

  wholes(numbers: Uint32Array): StorageBufferNode<'uint'> {
    return storage(this.take(new StorageBufferAttribute(numbers, 1)), 'uint').toReadOnly();
  }

  pairs(numbers: Float32Array): StorageBufferNode<'vec2'> {
    return storage(this.take(new StorageBufferAttribute(numbers, 2)), 'vec2').toReadOnly();
  }

  wholePairs(numbers: Uint32Array): WholePairs {
    return storage(this.take(new StorageBufferAttribute(numbers, 2)), 'uvec2').toReadOnly();
  }

  release(): void {
    for (const buffer of this.taken) buffer.dispose();
  }

  private take(buffer: StorageBufferAttribute): StorageBufferAttribute {
    this.taken.push(buffer);
    return buffer;
  }
}
