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
import { Readiness } from './readiness';
import { MatchCamera } from './match-camera';
import { MenuPads, menuMoveOf, type MenuMove } from './menu-keys';
import { Person } from './players/controls';
import { Pad } from './players/gamepad';
import { Keyboard } from './players/keyboard';
import { PLAYER_KEYS } from './players/keys';
import { FightScreen, besideWinner } from './screen/fight-screen';
import { element } from './screen/element';
import { FirstScreen } from './screen/first-screen';
import { pauseScreen, resultScreen, type Overlay } from './screen/overlays';
import type { Screen } from './screen/screen';
import type { Setup } from './setup';
import { TitleFilm } from './title/title-film';

/** Longest stretch of a match one picture shows after a stall, in seconds, so that nobody is hit while the page stood still. */
const LONGEST_FRAME = 0.1;
/** How each of them plays when the computer has him. */
const TEMPERS: Pair<Temper> = [PATIENT, CHEEKY];
/** How long the picture is dark at either end of a round, in seconds. */
const DARK = { before: 0.4, after: 0.45 };
/** How far into showing how the last round ended the result comes up, in seconds. */
const RESULT_AFTER = 3.6;

/** How long nobody has to choose anything for the film to start again, in seconds. */
const PLAYS_AGAIN_AFTER = 50;

/** The key that turns the sound off and on. */
const MUTES = 'KeyM';

/** A match that stands still, and for how long by now. Once somebody has told it to go on, the camera first goes back to where it was. */
interface Standstill {
  overlay: Overlay;
  time: number;
  isOver: boolean;
}

/** What is going on. */
type Going =
  | { on: 'opening' }
  /** `time` is how long nobody has asked for anything. */
  | { on: 'choosing'; time: number }
  /** The camera is on its way to the fight. */
  | { on: 'arriving'; time: number }
  | { on: 'fighting'; standstill: Standstill | null }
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
  private readonly film: TitleFilm;
  private going: Going = { on: 'opening' };
  private match: Match;
  private steps = new Steps();
  /** The round that is on the screen, to notice the next one by. */
  private shownRound = 0;

  private constructor(private readonly arena: Arena, private readonly camera: MatchCamera, private readonly screen: Screen, private readonly sound: Sound) {
    this.match = this.newMatch();
    this.film = new TitleFilm(this.figures, () => this.arena.settle());
    this.first = new FirstScreen(this.setup, () => this.start(), (corner) => this.film.lookAt(corner));
    this.listen();
    this.fitToWindow();
  }

  static async open(renderer: WebGPURenderer, screen: Screen): Promise<void> {
    const choice = usualPlace(ROSTER.length);
    const { filming } = await choice.load();
    const camera = new MatchCamera(filming);
    camera.resize(innerWidth, innerHeight);
    const ready = new Readiness((share, step) => screen.showLoading(share, step));
    const [arena, sound] = await Promise.all([Arena.open(renderer, camera.camera, choice, ready), ready.once('sound', Sound.load(camera.camera))]);
    const game = new Game(arena, camera, screen, sound);
    game.film.play();
    camera.film(game.film.shot);
    await ready.once('light', arena.warmUp());
    screen.explainHeadless(ROSTER.filter((_, i) => !arena.fighters[i as Corner].hasHead));
    game.open();
    game.timer.connect(document);
    renderer.setAnimationLoop((now) => game.show(now));
  }

  /** Starts with the film, unless whoever is there would rather have things stand still. */
  private open(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.toFirstScreen();
    this.going = { on: 'opening' };
    this.film.play();
    this.screen.show('opening', element('p', 'press', 'Press any key'));
  }

  /** The men stand ready, and nobody has started. */
  private toFirstScreen(): void {
    this.match = this.newMatch();
    this.arena.showFight(this.match, 0);
    this.film.rest();
    this.first.goToStart();
    this.going = { on: 'choosing', time: 0 };
    this.screen.show('first', this.first.node);
  }

  private start(): void {
    this.match = this.newMatch();
    this.arena.settle();
    this.camera.leave();
    this.going = { on: 'arriving', time: 0 };
    this.screen.show('arriving');
  }

  private beginFight(): void {
    for (const keyboard of this.keyboards) keyboard.letGo();
    for (const pad of this.pads) pad.takePresses();
    this.going = { on: 'fighting', standstill: null };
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

  private show(now: number): void {
    this.timer.update(now);
    const seconds = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    for (const pad of this.pads) pad.look();
    for (const move of this.menuPads.look(navigator.getGamepads())) this.hearMenu(move);
    this.goOn(seconds);
    const { camera } = this.camera;
    this.arena.take(camera, this.middle, this.camera.focus);
  }

  /** What the light is on, in metres along the stage. */
  private get middle(): number {
    const [one, other] = this.figures;
    return this.going.on === 'opening' || this.going.on === 'choosing' ? this.film.middle : (one.place + other.place) / 2;
  }

  private goOn(seconds: number): void {
    const { going } = this;
    switch (going.on) {
      case 'opening':
        this.idle(seconds);
        this.camera.film(this.film.shot);
        if (!this.film.isPlaying) this.toFirstScreen();
        break;
      case 'choosing':
        this.idle(seconds);
        this.camera.film(this.film.shot);
        going.time += seconds;
        if (going.time > PLAYS_AGAIN_AFTER) this.open();
        break;
      case 'arriving':
        this.idle(seconds);
        going.time += seconds;
        if (this.camera.arrive(this.figures, going.time)) this.beginFight();
        break;
      case 'fighting':
        if (going.standstill) {
          this.standStill(going.standstill, seconds);
          if (going.standstill.isOver && this.camera.comeBack(going.standstill.time)) going.standstill = null;
          break;
        }
        this.play(seconds);
        if (this.match.phase.name === 'over' && this.isDecided && this.match.phase.time > RESULT_AFTER) this.showResult();
        break;
      case 'result':
        this.play(seconds);
    }
  }

  /** Both stand there and breathe, or do what the film has them do. */
  private idle(seconds: number): void {
    this.film.advance(seconds);
    this.arena.show(seconds);
    this.sound.pass(this.film, seconds);
  }

  /** Nothing moves but the camera. The men are still shown, or the picture would take them to go on as they last moved. */
  private standStill(standstill: Standstill, seconds: number): void {
    this.arena.show(0);
    standstill.time += seconds;
    if (!standstill.isOver) this.camera.linger(standstill.time);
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
    const overlay = resultScreen(ROSTER, phase.winner, wins, besideWinner(this.figures, phase.winner), () => this.rematch(), () => this.leaveMatch());
    this.going = { on: 'result', overlay };
    this.screen.show('result', overlay.node);
  }

  private rematch(): void {
    this.match = this.newMatch();
    this.screen.openFromDark();
    this.beginFight();
  }

  private pause(): void {
    if (this.going.on !== 'fighting' || this.going.standstill) return;
    const overlay = pauseScreen(this.sound, () => this.unpause(), () => this.leaveMatch());
    this.going.standstill = { overlay, time: 0, isOver: false };
    this.sound.hold();
    this.screen.show('paused', overlay.node);
  }

  private unpause(): void {
    if (this.going.on !== 'fighting' || !this.going.standstill) return;
    Object.assign(this.going.standstill, { time: 0, isOver: true });
    this.camera.leave();
    this.screen.show('fight', this.fight.node);
  }

  private leaveMatch(): void {
    this.screen.openFromDark();
    this.toFirstScreen();
  }

  private hearMenu(move: MenuMove): void {
    const { going } = this;
    if (going.on === 'opening') return this.toFirstScreen();
    if (going.on === 'arriving') return this.beginFight();
    if (going.on === 'choosing') {
      going.time = 0;
      this.first.move(move);
    } else if (going.on === 'result') going.overlay.move(move);
    else if (!going.standstill) {
      if (move === 'back') this.pause();
    } else if (!going.standstill.isOver) going.standstill.overlay.move(move);
  }

  private skipFilm(): void {
    if (this.going.on === 'opening') this.toFirstScreen();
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
      if (event.code === MUTES) return this.turnSoundOffOrOn();
      if (move) this.hearMenu(move);
      else this.skipFilm();
    };
    addEventListener('keydown', hear);
    addEventListener('keyup', hear);
    addEventListener('pointerdown', () => this.skipFilm());
    addEventListener('blur', () => this.keyboards.forEach((keyboard) => keyboard.letGo()));
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());
    addEventListener('resize', () => this.fitToWindow());
  }

  private fitToWindow(): void {
    this.arena.resize(innerWidth, innerHeight);
    this.camera.resize(innerWidth, innerHeight);
  }
}
