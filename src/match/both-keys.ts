import type { Dash, Press } from './contestant';
import { TOGETHER_WITHIN } from './rules';

/** Hears when a player presses light and heavy together, which is what goes for a hold and what breaks one. */
export class BothKeys {
  /** Seconds since each went down, unless that has been used up already. */
  private ago = { light: Infinity, heavy: Infinity };

  /** Takes in what went down in a step that is so many seconds long. Returns whether that makes both. */
  hear(presses: readonly (Press | Dash)[], seconds: number): boolean {
    this.ago = { light: this.ago.light + seconds, heavy: this.ago.heavy + seconds };
    for (const press of presses) if (press === 'light' || press === 'heavy') this.ago[press] = 0;
    const { light, heavy } = this.ago;
    if (Math.min(light, heavy) > 0 || Math.max(light, heavy) > TOGETHER_WITHIN) return false;
    this.ago = { light: Infinity, heavy: Infinity };
    return true;
  }
}
