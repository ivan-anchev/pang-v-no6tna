import type { Contender } from '../../fighters';
import { element } from './element';

/** Which screen is on. The page says so, for its looks and for whoever drives it from outside. */
export type ScreenName = 'loading' | 'first' | 'arriving' | 'fight' | 'paused' | 'result';

/** Everything in front of the picture. */
export class Screen {
  private readonly dark = element('div', 'dark');
  private readonly shown = element('main', 'screen');
  private readonly loading = element('p', 'getting-ready');
  private readonly mentioned = element('p', 'mentioned');
  private readonly notice = element('p', 'headless');

  constructor() {
    this.loading.setAttribute('role', 'status');
    this.mentioned.setAttribute('role', 'status');
    document.body.append(this.dark, this.shown, this.mentioned);
    document.title = 'Pang v No6tna';
  }

  /** Says what is being got ready. */
  showLoading(step: string): void {
    this.loading.textContent = step;
    this.show('loading', this.loading);
  }

  show(name: ScreenName, ...nodes: HTMLElement[]): void {
    this.shown.replaceChildren(...nodes);
    document.body.dataset['screen'] = name;
    if (name === 'first') {
      document.body.dataset['ready'] = 'true';
      if (this.notice.textContent) this.shown.append(this.notice);
    }
    if (name !== 'fight') this.darken(0);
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
