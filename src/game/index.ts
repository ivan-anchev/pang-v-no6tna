import type { WebGPURenderer } from 'three/webgpu';
import { Game } from './game';
import './screen/screen.css';
import { Screen } from './screen/screen';

/** Opens the page on the game. */
export const openGame = (renderer: WebGPURenderer, gone: AbortSignal): Promise<void> => Game.open(renderer, new Screen(), gone);
