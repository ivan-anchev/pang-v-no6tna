import { Vector3, type PerspectiveCamera } from 'three';
import { CORNERS, type Pair } from '../../fight/presence';
import type { MatchView } from '../../match/match';
import type { Contender } from '../../fighters';
import { tagsOf, type Setup } from '../setup';
import { element } from './element';
import { tag } from './tag';

/** How far over his lips the point of it is, in metres: clear of his hair. */
const OVER = 0.27;

/** Says over each man's head who plays him, for as long as the match wants it said. */
export class Markers {
  readonly node = element('div', 'markers');
  private readonly markers: Pair<HTMLElement> = [element('div', 'marker'), element('div', 'marker')];

  constructor(private readonly men: Pair<Contender>, private readonly setup: Setup, private readonly camera: PerspectiveCamera) {
    this.node.append(...this.markers);
  }

  show({ men, marked }: MatchView): void {
    if (marked && !this.isShown) tagsOf(this.setup, this.men).forEach((who, i) => this.markers[i]!.replaceChildren(tag(who)));
    this.node.classList.toggle('shown', marked);
    if (!marked) return;
    this.camera.updateMatrixWorld();
    for (const corner of CORNERS) {
      const [x, y, z] = men[corner].whereIs('lips');
      const over = new Vector3(x, y + OVER, z).project(this.camera);
      this.markers[corner].style.transform = `translate(${((over.x + 1) / 2) * innerWidth}px, ${((1 - over.y) / 2) * innerHeight}px)`;
    }
  }

  private get isShown(): boolean {
    return this.node.classList.contains('shown');
  }
}
