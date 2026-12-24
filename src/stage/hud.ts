import type { Doing, Hands, Held, Legs, Press } from '../character';
import { VIEWS, type View } from './cameras';

const VIEW_LABELS: Record<View, string> = { side: 'Side', front: 'Front', 'three-quarter': 'Three-quarter', face: 'Face' };

interface Control {
  /** What the key cap shows. */
  key: string;
  label: string;
  codes: readonly string[];
  /** What he does while it lights up. */
  plays: Legs | Hands;
}

const HOLDS = {
  back: { key: 'A', label: 'Back', codes: ['KeyA', 'ArrowLeft'], plays: 'walk-back' },
  forward: { key: 'D', label: 'Forward', codes: ['KeyD', 'ArrowRight'], plays: 'walk-forward' },
  crouch: { key: 'S', label: 'Crouch', codes: ['KeyS', 'ArrowDown'], plays: 'crouch' },
} as const satisfies Record<string, Control>;
type Hold = keyof typeof HOLDS;

const PRESSES: Record<Press, Control> = {
  jump: { key: 'W', label: 'Jump', codes: ['KeyW', 'ArrowUp'], plays: 'jump' },
  leap: { key: 'I', label: 'Leap', codes: ['KeyI'], plays: 'leap' },
  light: { key: 'J', label: 'Light', codes: ['KeyJ'], plays: 'light' },
  heavy: { key: 'K', label: 'Heavy', codes: ['KeyK'], plays: 'heavy' },
  smoke: { key: 'L', label: 'Smoke', codes: ['KeyL'], plays: 'smoke' },
};

export interface Hud {
  /** Says what is being got ready, until `ready`. */
  showLoading: (step: string) => void;
  ready: () => void;
  /** How much of the window, up from its lower edge, the controls take. */
  coveredHeight: () => number;
  showView: (view: View) => void;
  showDoing: (doing: Doing) => void;
  onView: (listener: (view: View) => void) => void;
  onPress: (listener: (press: Press) => void) => void;
  /** Called whenever what is held down changes. */
  onHold: (listener: (held: Held) => void) => void;
  showSunglasses: (worn: boolean) => void;
  onSunglasses: (listener: () => void) => void;
  /** Explains a headless figure: the private files his head is made from are not in this copy. */
  explainMissingHead: () => void;
}

/** On-screen keys: each control is a button and a keyboard shortcut for the same thing. */
export function createHud(): Hud {
  const loading = element('p', 'loading');
  loading.setAttribute('role', 'status');
  const panel = element('nav', 'controls');
  panel.setAttribute('aria-label', 'Controls');
  panel.hidden = true;
  document.body.append(loading, panel);

  const viewButtons = VIEWS.map((view, i) => ({ view, button: keyButton(String(i + 1), VIEW_LABELS[view]) }));
  const holdButtons = { back: buttonFor(HOLDS.back), forward: buttonFor(HOLDS.forward), crouch: buttonFor(HOLDS.crouch) };
  const pressButtons = { jump: buttonFor(PRESSES.jump), leap: buttonFor(PRESSES.leap), light: buttonFor(PRESSES.light), heavy: buttonFor(PRESSES.heavy), smoke: buttonFor(PRESSES.smoke) };
  const playButtons = [
    ...entriesOf(holdButtons).map(([hold, button]) => ({ plays: HOLDS[hold].plays as Legs | Hands, button })),
    ...entriesOf(pressButtons).map(([press, button]) => ({ plays: PRESSES[press].plays, button })),
  ];
  const sunglasses = keyButton('G', 'Sunglasses');
  panel.append(
    group('Move', holdButtons.back, holdButtons.forward, pressButtons.jump, pressButtons.leap, holdButtons.crouch),
    group('Act', pressButtons.light, pressButtons.heavy, pressButtons.smoke),
    group('View', ...viewButtons.map(({ button }) => button)),
    group('Wear', sunglasses),
    element('p', 'hint', 'Drag to orbit, scroll to zoom'),
  );

  return {
    showLoading: (step) => (loading.textContent = step),
    ready: () => {
      loading.remove();
      panel.hidden = false;
      document.body.dataset['ready'] = 'true';
    },
    coveredHeight: () => innerHeight - panel.getBoundingClientRect().top,
    showView: (view) => viewButtons.forEach((entry) => entry.button.setAttribute('aria-pressed', String(entry.view === view))),
    showDoing: ({ legs, hands }) => playButtons.forEach(({ plays, button }) => button.classList.toggle('playing', plays === legs || plays === hands)),
    onView: (listener) => viewButtons.forEach(({ view, button }, i) => bindPress(button, [`Digit${i + 1}`], () => listener(view))),
    onPress: (listener) => entriesOf(pressButtons).forEach(([press, button]) => bindPress(button, PRESSES[press].codes, () => listener(press))),
    onHold: (listener) => bindHolds(holdButtons, listener),
    showSunglasses: (worn) => sunglasses.setAttribute('aria-pressed', String(worn)),
    onSunglasses: (listener) => bindPress(sunglasses, ['KeyG'], listener),
    explainMissingHead: () => {
      const notice = element('p', 'notice', 'His head is missing: it is made from private photos and is not part of the repository. Copy the likeness files into local-assets/xiao-pang and reload.');
      notice.setAttribute('role', 'status');
      document.body.append(notice);
    },
  };
}

/** Says plainly why nothing can be shown, in place of everything else. */
export function explainNoPicture(reason: string): void {
  const notice = element('p', 'loading', reason);
  notice.setAttribute('role', 'alert');
  document.body.replaceChildren(notice);
}

const withModifier = (event: KeyboardEvent) => event.metaKey || event.ctrlKey || event.altKey;

function bindPress(button: HTMLButtonElement, codes: readonly string[], run: () => void): void {
  button.addEventListener('click', run);
  addEventListener('keydown', (event) => {
    if (!codes.includes(event.code) || event.repeat || withModifier(event)) return;
    event.preventDefault();
    run();
  });
}

/** Keeps track of which held controls are down, by key or by finger. With both directions down, the later one wins. */
function bindHolds(buttons: Record<Hold, HTMLButtonElement>, listener: (held: Held) => void): void {
  const down = new Map<string, Hold>();
  const report = () => {
    const holds = [...down.values()];
    listener({ walk: holds.findLast((hold) => hold !== 'crouch') ?? null, crouch: holds.includes('crouch') });
  };
  const take = (source: string, hold: Hold) => {
    if (down.has(source)) return;
    down.set(source, hold);
    report();
  };
  const release = (source: string) => {
    if (down.delete(source)) report();
  };

  for (const [hold, button] of entriesOf(buttons)) {
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId);
      take(`pointer ${event.pointerId}`, hold);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      button.addEventListener(end, (event) => release(`pointer ${event.pointerId}`));
    // Space and Enter hold a focused button down like a finger does.
    button.addEventListener('keydown', ({ code }) => isActivation(code) && take(`button ${hold}`, hold));
    button.addEventListener('keyup', ({ code }) => isActivation(code) && release(`button ${hold}`));
    button.addEventListener('blur', () => release(`button ${hold}`));
  }
  addEventListener('keydown', (event) => {
    const hold = entriesOf(HOLDS).find(([, { codes }]) => (codes as readonly string[]).includes(event.code))?.[0];
    if (!hold || withModifier(event)) return;
    event.preventDefault();
    take(event.code, hold);
  });
  addEventListener('keyup', ({ code }) => release(code));
  // Keys let go of in another window are never reported.
  addEventListener('blur', () => {
    down.clear();
    report();
  });
}

const isActivation = (code: string) => code === 'Space' || code === 'Enter';

function entriesOf<Name extends string, Value>(record: Record<Name, Value>): [Name, Value][] {
  return Object.entries(record) as [Name, Value][];
}

const buttonFor = ({ key, label }: Control) => keyButton(key, label);

function keyButton(key: string, label: string): HTMLButtonElement {
  const button = element('button', 'key', label);
  button.type = 'button';
  button.prepend(element('kbd', '', key));
  // A clicked button that kept the focus would stay outlined while the keys are used.
  button.addEventListener('mousedown', (event) => event.preventDefault());
  return button;
}

function group(name: string, ...children: HTMLElement[]): HTMLElement {
  const wrapper = element('div', 'group');
  wrapper.setAttribute('role', 'group');
  wrapper.setAttribute('aria-label', name);
  wrapper.append(...children);
  return wrapper;
}

function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, text = ''): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
