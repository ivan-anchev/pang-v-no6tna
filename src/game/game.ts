import { Timer } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { ROSTER } from '../fighters';
import { across, type Corner, type Pair } from '../fight/presence';
import { CHEEKY, Computer, PATIENT, type Temper } from '../match/computer';
import type { Driver } from '../match/driver';
import { Match } from '../match/match';
import { AFTERMATH } from '../match/rules';
import { Steps } from '../match/steps';
import { Sound } from '../sound';
import { usualPlace } from '../stage/places';
import { Arena } from './arena';
import { MatchCamera } from './match-camera';
import { MenuPads, menuMoveOf, type MenuMove } from './menu-keys';
import { Person } from './players/controls';
import { Pad } from './players/gamepad';
import { Keyboard } from './players/keyboard';
import { PLAYER_KEYS } from './players/keys';
import { FightScreen, besideWinner } from './screen/fight-screen';
import { FirstScreen } from './screen/first-screen';
import { pauseScreen, resultScreen, type Overlay } from './screen/overlays';
import type { Screen } from './screen/screen';
import type { Setup } from './setup';

/** Longest stretch of a match one picture shows after a stall, in seconds, so that nobody is hit while the page stood still. */
const LONGEST_FRAME = 0.1;
/** How each of them plays when the computer has him. */
const TEMPERS: Pair<Temper> = [PATIENT, CHEEKY];
/** How long the picture is dark at either end of a round, in seconds. */
const DARK = { before: 0.4, after: 0.45 };
/** How far into showing how the last round ended the result comes up, in seconds. */
const RESULT_AFTER = 3.6;

/** The key that turns the sound off and on. */
const MUTES = 'KeyM';

/** What is going on. */
type Going =
  | { on: 'choosing' }
  /** The camera is on its way in over the square. */
  | { on: 'arriving'; time: number }
  | { on: 'fighting'; paused: Overlay | null }
  | { on: 'result'; overlay: Overlay };

/** The whole game, from the first screen to the last: it takes players' keys, lets the match go by in its steps, and shows it. */
export class Game {
  private readonly timer = new Timer();
  private readonly keyboards = [new Keyboard(PLAYER_KEYS[0]), new Keyboard(PLAYER_KEYS[1])] as const;
  private readonly pads = [0, 1].map((number) => new Pad(() => navigator.getGamepads()[number])) as [Pad, Pad];
  private readonly menuPads = new MenuPads();
  private readonly setup: Setup = { players: 'one', strength: 'medium', plays: 0 };
  private readonly first: FirstScreen;
  private readonly fight = new FightScreen(ROSTER);
  private going: Going = { on: 'choosing' };
  private match: Match;
  private steps = new Steps();
  /** The round that is on the screen, to notice the next one by. */
  private shownRound = 0;
  private hasArrived = false;
  private waited = 0;

  private constructor(private readonly arena: Arena, private readonly camera: MatchCamera, private readonly screen: Screen, private readonly sound: Sound) {
    this.match = this.newMatch();
    this.first = new FirstScreen(this.setup, () => this.start());
    this.listen();
    this.fitToWindow();
  }

  static async open(renderer: WebGPURenderer, screen: Screen): Promise<void> {
    const choice = usualPlace(ROSTER.length);
    const { filming } = await choice.load();
    const camera = new MatchCamera(filming);
    camera.resize(innerWidth, innerHeight);
    const [arena, sound] = await Promise.all([Arena.open(renderer, camera.camera, choice, (step) => screen.showLoading(step)), Sound.load(camera.camera)]);
    const game = new Game(arena, camera, screen, sound);
    screen.showLoading('Setting up the light');
    camera.wait(0);
    await arena.warmUp();
    game.toFirstScreen();
    game.timer.connect(document);
    renderer.setAnimationLoop((now) => game.film(now));
    screen.explainHeadless(ROSTER.filter((_, i) => !arena.fighters[i as Corner].hasHead));
  }

  /** The men stand ready, and nobody has started. */
  private toFirstScreen(): void {
    this.match = this.newMatch();
    this.going = { on: 'choosing' };
    this.screen.show('first', this.first.node);
  }

  private start(): void {
    this.match = this.newMatch();
    if (this.hasArrived) return this.beginFight();
    this.hasArrived = true;
    this.going = { on: 'arriving', time: 0 };
    this.screen.show('arriving');
  }

  private beginFight(): void {
    for (const keyboard of this.keyboards) keyboard.letGo();
    for (const pad of this.pads) pad.takePresses();
    this.going = { on: 'fighting', paused: null };
    this.steps = new Steps();
    this.camera.settle(this.figures);
    this.screen.show('fight', this.fight.node);
  }

  private newMatch(): Match {
    this.shownRound = 0;
    return new Match(this.figures, this.players(), this.arena.floor);
  }

  /** Who plays each man. Alone, a player has both halves of the keyboard and either gamepad. */
  private players(): Pair<Driver> {
    const { players, plays, strength } = this.setup;
    const [one, other]: Pair<Driver> = players === 'two'
      ? [new Person([this.keyboards[0], this.pads[0]]), new Person([this.keyboards[1], this.pads[1]])]
      : [new Person([...this.keyboards, ...this.pads]), new Computer(strength, TEMPERS[across(plays)], Math.floor(Math.random() * 2 ** 32))];
    return plays === 0 ? [one, other] : [other, one];
  }

  private get figures() {
    return [this.arena.fighters[0].figure, this.arena.fighters[1].figure] as const;
  }

  private film(now: number): void {
    this.timer.update(now);
    const seconds = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    for (const pad of this.pads) pad.look();
    for (const move of this.menuPads.look(navigator.getGamepads())) this.hearMenu(move);
    this.goOn(seconds);
    const { camera } = this.camera;
    const [one, other] = this.figures;
    this.arena.take(camera, (one.place + other.place) / 2, this.camera.focus);
  }

  private goOn(seconds: number): void {
    switch (this.going.on) {
      case 'choosing':
        this.idle(seconds);
        this.waited += seconds;
        this.camera.wait(this.waited);
        break;
      case 'arriving':
        this.idle(seconds);
        this.going.time += seconds;
        if (this.camera.arrive(this.going.time)) this.beginFight();
        break;
      case 'fighting':
        if (this.going.paused) break;
        this.play(seconds);
        if (this.match.phase.name === 'over' && this.isDecided && this.match.phase.time > RESULT_AFTER) this.showResult();
        break;
      case 'result':
        this.play(seconds);
    }
  }

  /** Both stand ready and breathe. */
  private idle(seconds: number): void {
    if (this.shownRound === 0) this.takePlaces();
    for (const figure of this.figures) figure.advance(seconds);
    this.arena.show(seconds);
    this.sound.pass(seconds);
  }

  /** Lets the match go on for so many seconds on the clock on the wall, in its own steps, and shows it. */
  private play(seconds: number): void {
    let moved = 0;
    for (let steps = this.steps.take(seconds); steps > 0; steps--) moved += this.match.step();
    if (this.shownRound !== this.match.round) this.takePlaces();
    this.arena.show(moved);
    this.arena.showFight(this.match, moved);
    this.camera.follow(this.figures, this.match, seconds);
    this.fight.show(this.match, seconds);
    this.sound.follow(this.match, seconds, this.arena.tired);
    this.screen.darken(this.darkness());
  }

  /** A new round has put both back in their places in one jump. */
  private takePlaces(): void {
    this.shownRound = this.match.round;
    this.arena.settle();
    this.camera.settle(this.figures);
  }

  /** How dark the picture is, from 0 to 1: it goes dark for a moment between two rounds. */
  private darkness(): number {
    const { phase, round } = this.match;
    if (phase.name === 'ready' && round > 1) return Math.max(0, 1 - phase.time / DARK.before);
    if (phase.name === 'over' && !this.isDecided) return Math.max(0, 1 - (AFTERMATH - phase.time) / DARK.after);
    return 0;
  }

  /** Whether the round that is over was the last one. */
  private get isDecided(): boolean {
    const { phase } = this.match;
    return phase.name === 'finished' || (phase.name === 'over' && phase.winner !== null && this.match.hasWon(phase.winner));
  }

  private showResult(): void {
    const { phase, wins } = this.match;
    if (phase.name !== 'over' || phase.winner === null) return;
    const overlay = resultScreen(ROSTER, phase.winner, wins, besideWinner(this.figures, phase.winner), () => this.rematch(), () => this.toFirstScreen());
    this.going = { on: 'result', overlay };
    this.screen.show('result', overlay.node);
  }

  private rematch(): void {
    this.match = this.newMatch();
    this.beginFight();
  }

  private pause(): void {
    if (this.going.on !== 'fighting' || this.going.paused) return;
    const overlay = pauseScreen(this.sound, () => this.unpause(), () => this.toFirstScreen());
    this.going.paused = overlay;
    this.sound.hold();
    this.screen.show('paused', this.fight.node, overlay.node);
  }

  private unpause(): void {
    if (this.going.on !== 'fighting') return;
    this.going.paused = null;
    this.screen.show('fight', this.fight.node);
  }

  private hearMenu(move: MenuMove): void {
    const { going } = this;
    if (going.on === 'choosing') this.first.move(move);
    else if (going.on === 'arriving') this.beginFight();
    else if (going.on === 'result') going.overlay.move(move);
    else if (going.paused) going.paused.move(move);
    else if (move === 'back') this.pause();
  }

  private turnSoundOffOrOn(): void {
    const isMute = !this.sound.volume.isMute;
    this.sound.setVolume({ isMute });
    this.screen.mention(isMute ? 'Sound off' : 'Sound on');
  }

  private listen(): void {
    const hear = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const type = event.type as 'keydown' | 'keyup';
      const isHis = this.keyboards.map((keyboard) => keyboard.hear(type, event.code)).includes(true);
      const move = menuMoveOf(event.code);
      if (isHis || move) event.preventDefault();
      if (type !== 'keydown' || event.repeat) return;
      if (move) this.hearMenu(move);
      if (event.code === MUTES) this.turnSoundOffOrOn();
    };
    addEventListener('keydown', hear);
    addEventListener('keyup', hear);
    addEventListener('blur', () => this.keyboards.forEach((keyboard) => keyboard.letGo()));
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());
    addEventListener('resize', () => this.fitToWindow());
  }

  private fitToWindow(): void {
    this.arena.resize(innerWidth, innerHeight);
    this.camera.resize(innerWidth, innerHeight);
  }
}
