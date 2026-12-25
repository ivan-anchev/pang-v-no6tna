import type { Contender } from '../../fighters';
import { element, say } from './element';
import still from './still.webp';

/** Which screen is on. The page says so, for its looks and for whoever drives it from outside. */
export type ScreenName = 'loading' | 'opening' | 'first' | 'arriving' | 'fight' | 'paused' | 'result';

/** How long the still takes to give way to the picture, and the dark to a new scene, in milliseconds. */
const GIVES_WAY = 900;
const OPENS = 450;

/** Everything in front of the picture. */
export class Screen {
  private readonly dark = element('div', 'dark');
  private readonly shown = element('main', 'screen');
  /** What the film starts with, for as long as there is no picture yet. */
  private readonly still = element('div', 'still');
  private readonly waitsFor = element('span', '');
  private readonly percent = element('span', 'percent');
  private readonly bar = element('i', '');
  private readonly loading = element('div', 'getting-ready', element('p', '', this.waitsFor, this.percent), element('div', 'progress', this.bar));
  private readonly mentioned = element('p', 'mentioned');
  private readonly notice = element('p', 'headless');

  constructor() {
    this.waitsFor.setAttribute('role', 'status');
    this.still.style.backgroundImage = `url(${still})`;
    this.mentioned.setAttribute('role', 'status');
    document.body.append(this.still, this.dark, this.shown, this.mentioned);
    document.title = 'Pang v No6tna';
  }

  /** Says how much is ready, from 0 to 1, and what it is still waiting for. */
  showLoading(share: number, waitsFor: string): void {
    say(this.waitsFor, waitsFor);
    say(this.percent, `${Math.round(share * 100)}%`);
    this.bar.style.transform = `scaleX(${share})`;
    if (!this.loading.isConnected) this.show('loading', this.loading);
  }

  show(name: ScreenName, ...nodes: HTMLElement[]): void {
    if (name !== 'loading') this.liftStill();
    this.shown.replaceChildren(...nodes);
    document.body.dataset['screen'] = name;
    if (name === 'first') {
      document.body.dataset['ready'] = 'true';
      if (this.notice.textContent) this.shown.append(this.notice);
    }
    if (name !== 'fight') this.darken(0);
  }

  /** Cuts to another scene through black. */
  openFromDark(): void {
    this.dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OPENS, easing: 'ease-in-out' });
  }

  private liftStill(): void {
    if (!this.still.isConnected || this.still.getAnimations().length > 0) return;
    this.still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GIVES_WAY, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => this.still.remove());
  }

  /** Says something in passing. */
  mention(text: string): void {
    this.mentioned.replaceChildren(element('span', '', text));
  }

  /** From 0 to 1. */
  darken(share: number): void {
    this.dark.style.opacity = String(share);
  }

  /** Says why some have no head: the private files they are made from are not in this copy. */
  explainHeadless(men: readonly Contender[]): void {
    this.notice.textContent = men.map(({ title, name }) => `${title}’s head is made from private photos that are not in this copy. Put his files into local-assets/${name} and reload.`).join(' ');
    if (men.length > 0) this.shown.append(this.notice);
  }
}
