import type { Action, Attack } from '../character';
import { VIEWS, type View } from './cameras';
import './hud.css';

const VIEW_LABELS: Record<View, string> = { side: 'Side', front: 'Front', 'three-quarter': 'Three-quarter', face: 'Face' };
const ATTACKS: readonly { attack: Attack; key: string; label: string }[] = [
  { attack: 'light', key: 'J', label: 'Light punch' },
  { attack: 'heavy', key: 'K', label: 'Heavy punch' },
];

export interface Hud {
  showProgress: (share: number) => void;
  ready: () => void;
  showView: (view: View) => void;
  showAction: (action: Action) => void;
  onView: (listener: (view: View) => void) => void;
  onAttack: (listener: (attack: Attack) => void) => void;
  showSunglasses: (worn: boolean) => void;
  onSunglasses: (listener: () => void) => void;
  /** Explains a headless figure: the private files his head is made from are not in this copy. */
  explainMissingHead: () => void;
}

/** On-screen keys: each control is a button and a keyboard shortcut for the same thing. */
export function createHud(): Hud {
  const loading = element('p', 'loading', 'Tailoring…');
  loading.setAttribute('role', 'status');
  const panel = element('nav', 'controls');
  panel.setAttribute('aria-label', 'Controls');
  panel.hidden = true;
  document.body.append(loading, panel);

  const viewButtons = VIEWS.map((view, i) => ({ view, button: keyButton(String(i + 1), VIEW_LABELS[view]) }));
  const attackButtons = ATTACKS.map(({ attack, key, label }) => ({ attack, key, button: keyButton(key, label) }));
  const sunglasses = keyButton('G', 'Sunglasses');
  panel.append(
    group(...viewButtons.map(({ button }) => button)),
    group(...attackButtons.map(({ button }) => button)),
    group(sunglasses),
    element('p', 'hint', 'Drag to orbit, scroll to zoom'),
  );

  return {
    showProgress: (share) => (loading.textContent = `Tailoring… ${Math.round(share * 100)}%`),
    ready: () => {
      loading.remove();
      panel.hidden = false;
      document.body.dataset['ready'] = 'true';
    },
    showView: (view) => viewButtons.forEach((entry) => entry.button.setAttribute('aria-pressed', String(entry.view === view))),
    showAction: (action) => attackButtons.forEach((entry) => entry.button.classList.toggle('playing', entry.attack === action)),
    onView: (listener) => viewButtons.forEach(({ view, button }, i) => bind(button, `Digit${i + 1}`, () => listener(view))),
    onAttack: (listener) => attackButtons.forEach(({ attack, key, button }) => bind(button, `Key${key}`, () => listener(attack))),
    showSunglasses: (worn) => sunglasses.setAttribute('aria-pressed', String(worn)),
    onSunglasses: (listener) => bind(sunglasses, 'KeyG', listener),
    explainMissingHead: () => {
      const notice = element('p', 'notice', 'His head is missing: it is made from private photos and is not part of the repository. Copy the likeness files into local-assets/xiao-pang and reload.');
      notice.setAttribute('role', 'status');
      document.body.append(notice);
    },
  };
}

function bind(button: HTMLButtonElement, code: string, run: () => void): void {
  button.addEventListener('click', run);
  addEventListener('keydown', (event) => {
    if (event.code === code && !event.repeat && !event.metaKey && !event.ctrlKey) run();
  });
}

function keyButton(key: string, label: string): HTMLButtonElement {
  const button = element('button', 'key', label);
  button.type = 'button';
  button.prepend(element('kbd', '', key));
  return button;
}

function group(...children: HTMLElement[]): HTMLElement {
  const wrapper = element('div', 'group');
  wrapper.append(...children);
  return wrapper;
}

function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, text = ''): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
