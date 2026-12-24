import { StorageBufferAttribute, type StorageBufferNode } from 'three/webgpu';
import { storage } from 'three/tsl';

/** Four numbers for each of `count` vertices, which live and change on the graphics card. */
export type Vectors = StorageBufferNode<'vec4'>;
export const vectors = (count: number): Vectors => storage(new StorageBufferAttribute(count, 4), 'vec4');

/** Numbers the graphics card only reads, in twos or fours. */
export type Fours = StorageBufferNode<'vec4'>;
export type WholeFours = StorageBufferNode<'uvec4'>;
export type WholePairs = StorageBufferNode<'uvec2'>;
export const fours = (numbers: Float32Array): Fours => storage(new StorageBufferAttribute(numbers, 4), 'vec4').toReadOnly();
export const wholeFours = (numbers: Uint32Array): WholeFours => storage(new StorageBufferAttribute(numbers, 4), 'uvec4').toReadOnly();
export const pairs = (numbers: Float32Array): StorageBufferNode<'vec2'> => storage(new StorageBufferAttribute(numbers, 2), 'vec2').toReadOnly();
export const wholePairs = (numbers: Uint32Array): WholePairs => storage(new StorageBufferAttribute(numbers, 2), 'uvec2').toReadOnly();
