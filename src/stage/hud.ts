import type { Doing, Facing, Hands, Legs, Press, Steering } from '../character';
import { sameCast, type Cast, type Contender } from '../fighters';
import { VIEWS, type View } from './cameras';

const VIEW_LABELS: Record<View, string> = { side: 'Side', front: 'Front', 'three-quarter': 'Three-quarter', face: 'Face' };

interface Control {
  /** What the key cap shows. */
  key: string;
  label: string;
  codes: readonly string[];
}

/** The ways along the stage are called forward and back, whichever way he faces. */
const HOLDS = {
  left: { key: 'A', label: '', codes: ['KeyA', 'ArrowLeft'] },
  right: { key: 'D', label: '', codes: ['KeyD', 'ArrowRight'] },
  crouch: { key: 'S', label: 'Crouch', codes: ['KeyS', 'ArrowDown'] },
} as const satisfies Record<string, Control>;
type Hold = keyof typeof HOLDS;

/** What he does while each lights up. */
const held = (hold: Hold, facing: Facing): Legs => (hold === 'crouch' ? 'crouch' : hold === facing ? 'walk-forward' : 'walk-back');

/** The ones without a label are called what each fighter calls them. */
const PRESSES: Record<Press, Control & { plays: Legs | Hands }> = {
  jump: { key: 'W', label: 'Jump', codes: ['KeyW', 'ArrowUp'], plays: 'jump' },
  'special-up': { key: 'I', label: '', codes: ['KeyI'], plays: 'special-up' },
  'special-ahead': { key: 'O', label: '', codes: ['KeyO'], plays: 'special-ahead' },
  light: { key: 'J', label: 'Light', codes: ['KeyJ'], plays: 'light' },
  heavy: { key: 'K', label: 'Heavy', codes: ['KeyK'], plays: 'heavy' },
  trick: { key: 'L', label: '', codes: ['KeyL'], plays: 'trick' },
  grab: { key: 'U', label: 'Throw', codes: ['KeyU'], plays: 'grab' },
};

export interface Hud {
  /** Says what is being got ready, until `ready`. */
  showLoading: (step: string) => void;
  ready: () => void;
  /** How much of the window, up from its lower edge, the controls take. */
  coveredHeight: () => number;
  showView: (view: View) => void;
  showDoing: (doing: Doing, facing: Facing) => void;
  onView: (listener: (view: View) => void) => void;
  onPress: (listener: (press: Press) => void) => void;
  /** Called whenever what is held down changes. */
  onHold: (listener: (held: Steering) => void) => void;
  showSunglasses: (worn: boolean) => void;
  onSunglasses: (listener: () => void) => void;
  showHitboxes: (shown: boolean) => void;
  onHitboxes: (listener: () => void) => void;
  /** Marks who is on. Those without a head are explained: the private files it is made from are not in this copy. */
  showCast: (cast: Cast, headless: readonly Contender[]) => void;
  onCast: (listener: (cast: Cast) => void) => void;
  /** Says who the keys go to, and names his moves. */
  showPlayer: (contender: Contender, facing: Facing) => void;
  onSwitchPlayer: (listener: () => void) => void;
}

/** On-screen keys: each control is a button and a keyboard shortcut for the same thing. */
export function createHud(roster: readonly [Contender, Contender]): Hud {
  const loading = element('p', 'loading');
  loading.setAttribute('role', 'status');
  const panel = element('nav', 'controls');
  panel.setAttribute('aria-label', 'Controls');
  panel.hidden = true;
  document.body.append(loading, panel);

  const notice = element('p', 'notice');
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  document.body.append(notice);

  const viewButtons = VIEWS.map((view, i) => ({ view, button: keyButton(String(i + 1), VIEW_LABELS[view]) }));
  const holdButtons = { left: buttonFor(HOLDS.left), right: buttonFor(HOLDS.right), crouch: buttonFor(HOLDS.crouch) };
  const pressButtons = { jump: buttonFor(PRESSES.jump), 'special-up': buttonFor(PRESSES['special-up']), 'special-ahead': buttonFor(PRESSES['special-ahead']), light: buttonFor(PRESSES.light), heavy: buttonFor(PRESSES.heavy), trick: buttonFor(PRESSES.trick), grab: buttonFor(PRESSES.grab) };
  const casts: readonly { cast: Cast; label: string }[] = [
    ...roster.map((contender) => ({ cast: [contender] as const, label: contender.title })), { cast: roster, label: 'Together' },
  ];
  const castButtons = casts.map(({ cast, label }, i) => {
    const digit = VIEWS.length + 1 + i;
    return { cast, digit, button: keyButton(String(digit), label) };
  });
  const switchPlayer = keyButton('C', '');
  const sunglasses = keyButton('G', 'Sunglasses');
  const hitboxes = keyButton('H', 'Hitboxes');
  panel.append(
    group('Move', holdButtons.left, holdButtons.right, pressButtons.jump, holdButtons.crouch),
    group('Act', pressButtons.light, pressButtons.heavy, pressButtons['special-up'], pressButtons['special-ahead'], pressButtons.trick, pressButtons.grab),
    group('View', ...viewButtons.map(({ button }) => button), hitboxes),
    group('Wear', sunglasses),
    group('Fighter', ...castButtons.map(({ button }) => button), switchPlayer),
    element('p', 'hint', 'Drag to orbit, scroll to zoom'),
  );

  return {
    showLoading: (step) => {
      loading.textContent = step;
      loading.hidden = false;
      delete document.body.dataset['ready'];
    },
    ready: () => {
      loading.hidden = true;
      panel.hidden = false;
      document.body.dataset['ready'] = 'true';
    },
    coveredHeight: () => innerHeight - panel.getBoundingClientRect().top,
    showView: (view) => viewButtons.forEach((entry) => entry.button.setAttribute('aria-pressed', String(entry.view === view))),
    showDoing: ({ legs, hands }, facing) => {
      for (const [hold, button] of entriesOf(holdButtons)) button.classList.toggle('playing', held(hold, facing) === legs);
      for (const [press, button] of entriesOf(pressButtons)) button.classList.toggle('playing', PRESSES[press].plays === legs || PRESSES[press].plays === hands || (press === 'special-up' && legs === 'leap'));
    },
    onView: (listener) => viewButtons.forEach(({ view, button }, i) => bindPress(button, [`Digit${i + 1}`], () => listener(view))),
    onPress: (listener) => entriesOf(pressButtons).forEach(([press, button]) => bindPress(button, PRESSES[press].codes, () => listener(press))),
    onHold: (listener) => bindHolds(holdButtons, listener),
    showSunglasses: (worn) => sunglasses.setAttribute('aria-pressed', String(worn)),
    onSunglasses: (listener) => bindPress(sunglasses, ['KeyG'], listener),
    showHitboxes: (shown) => hitboxes.setAttribute('aria-pressed', String(shown)),
    onHitboxes: (listener) => bindPress(hitboxes, ['KeyH'], listener),
    showCast: (cast, headless) => {
      document.title = `${cast.map(({ title }) => title).join(' and ')} — fighter prototype`;
      for (const entry of castButtons) entry.button.setAttribute('aria-pressed', String(sameCast(entry.cast, cast)));
      switchPlayer.hidden = cast.length < 2;
      notice.hidden = headless.length === 0;
      notice.textContent = headless.map(explainNoHead).join(' ');
    },
    onCast: (listener) => castButtons.forEach(({ cast, digit, button }) => bindPress(button, [`Digit${digit}`], () => listener(cast))),
    showPlayer: (contender, facing) => {
      relabel(switchPlayer, `Playing ${contender.title}`);
      relabel(pressButtons.trick, contender.trick);
      relabel(pressButtons['special-up'], contender.specials.up);
      relabel(pressButtons['special-ahead'], contender.specials.ahead);
      for (const way of ['left', 'right'] as const) relabel(holdButtons[way], way === facing ? 'Forward' : 'Back');
    },
    onSwitchPlayer: (listener) => bindPress(switchPlayer, ['KeyC'], listener),
  };
}

const explainNoHead = ({ title, name }: Contender) =>
  `${title}'s head is missing: it is made from private photos and is not part of the repository. Copy the likeness files into local-assets/${name} and reload.`;

/** Says plainly why nothing can be shown, in place of everything else. The first reason stands, as whatever fails after it fails because of it. */
export function explainNoPicture(reason: string): void {
  if (document.querySelector('[role=alert]')) return;
  const reload = element('button', 'key', 'Reload the page');
  reload.addEventListener('click', () => location.reload());
  const notice = element('div', 'loading');
  notice.append(element('p', '', reason), reload);
  notice.setAttribute('role', 'alert');
  const page = element('body', '');
  page.append(notice);
  // What was there before still listens for keys, and would take the one that presses the button.
  page.addEventListener('keydown', (event) => event.stopPropagation());
  document.body.replaceWith(page);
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
function bindHolds(buttons: Record<Hold, HTMLButtonElement>, listener: (held: Steering) => void): void {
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

const buttonFor = ({ key, label }: Pick<Control, 'key' | 'label'>) => keyButton(key, label);

function keyButton(key: string, label: string): HTMLButtonElement {
  const button = element('button', 'key');
  button.type = 'button';
  button.append(element('kbd', '', key), label);
  // A clicked button that kept the focus would stay outlined while the keys are used.
  button.addEventListener('mousedown', (event) => event.preventDefault());
  return button;
}

/** Its key cap stays. */
const relabel = (button: HTMLButtonElement, label: string) => (button.lastChild!.textContent = label);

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
