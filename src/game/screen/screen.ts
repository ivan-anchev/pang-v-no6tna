import type { Contender } from '../../fighters';
import { element, say } from './element';
import { firstPaint } from './first-paint';

/** Which screen is on. The page says so, for its looks and for whoever drives it from outside. */
export type ScreenName = 'loading' | 'opening' | 'first' | 'waiting' | 'fight' | 'paused' | 'result' | 'ended';

/** Before any match, when there is time to read what this copy lacks. */
const NOBODY_FIGHTS: ReadonlySet<ScreenName> = new Set(['opening', 'first']);

/** How long the still takes to give way to the picture, and the dark to a new scene, in milliseconds. */
const GIVES_WAY = 900;
const OPENS = 450;

/** Everything in front of the picture. */
export class Screen {
  private readonly dark = element('div', 'dark');
  private readonly shown = element('main', 'screen');
  /** What the film starts with, for as long as there is no picture yet. */
  private readonly still = firstPaint('.still');
  private readonly waitsFor = element('span', '');
  private readonly percent = element('span', 'percent');
  private readonly bar = element('i', '');
  private readonly loading = element('div', 'getting-ready', element('p', '', this.waitsFor, this.percent), element('div', 'progress', this.bar));
  private readonly mentioned = element('p', 'mentioned');
  private readonly notice = element('p', 'headless');
  private readonly silent = element('p', 'silent', 'Press any key for sound');

  private readonly noted = element('p', 'noted');

  constructor() {
    this.waitsFor.setAttribute('role', 'status');
    this.mentioned.setAttribute('role', 'status');
    this.silent.hidden = true;
    document.body.append(this.dark, this.shown, this.mentioned, this.noted, this.silent);
  }

  /** Says how much is ready, from 0 to 1, and what it is still waiting for. */
  showLoading(share: number, waitsFor: string): void {
    say(this.waitsFor, waitsFor);
    say(this.percent, `${Math.round(share * 100)}%`);
    this.bar.style.transform = `scaleX(${share})`;
    if (!this.loading.isConnected) this.show('loading', this.loading);
  }

  show(name: ScreenName, ...nodes: HTMLElement[]): void {
    this.shown.replaceChildren(...nodes);
    document.body.dataset['screen'] = name;
    if (name === 'first') document.body.dataset['ready'] = 'true';
    if (NOBODY_FIGHTS.has(name) && this.notice.textContent) this.shown.append(this.notice);
    if (name !== 'fight') this.darken(0);
  }

  /** Cuts to another scene through black. */
  openFromDark(): void {
    this.dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OPENS, easing: 'ease-in-out' });
  }

  /** Lets the picture be seen, as there is one now. */
  liftStill(): void {
    this.still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GIVES_WAY, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => this.still.remove());
  }

  /** Says something in passing. */
  mention(text: string): void {
    this.mentioned.replaceChildren(element('span', '', text));
  }

  /** Says something small for as long as it holds, or nothing. */
  note(text: string): void {
    say(this.noted, text);
  }

  /** Asks for the key that browsers want before they let a page be heard, for as long as it `isNeeded`. */
  askForSound(isNeeded: boolean): void {
    this.silent.hidden = !isNeeded;
  }

  /** From 0 to 1. */
  darken(share: number): void {
    this.dark.style.opacity = String(share);
  }

  /** Says why some have no head: the private files they are made from are not in this copy. */
  explainHeadless(men: readonly Contender[]): void {
    if (men.length === 0) return;
    const all = (say: (man: Contender) => string) => men.map(say).join(' and ');
    this.notice.textContent = `This copy comes without the ${men.length > 1 ? 'heads' : 'head'} of ${all(({ title }) => title)}, made from private photos. Put the files into ${all(({ name }) => `local-assets/${name}`)}, then reload.`;
  }
}
