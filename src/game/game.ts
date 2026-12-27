import { Timer } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { ROSTER } from '../fighters';
import { LONGEST_FRAME } from '../frame';
import { across, type Corner, type Pair } from '../fight/presence';
import { Computer } from '../match/computer';
import { CHEEKY, PATIENT, type Temper } from '../match/skills';
import type { Driver } from '../match/driver';
import { Match } from '../match/match';
import { AFTERMATH, HURRIES_ON, STEP } from '../match/rules';
import { Steps } from '../match/steps';
import { Sound } from '../sound';
import type { Moment } from '../stage/pace';
import { usualPlace } from '../stage/places';
import { Arena } from './arena';
import { BreatherScene } from './breather';
import { Readiness } from './readiness';
import { MatchCamera } from './match-camera';
import { MenuPads, menuMoveOf, type MenuMove } from './menu-keys';
import { Person } from './players/controls';
import { Pad } from './players/gamepad';
import { Keyboard } from './players/keyboard';
import { PLAYER_KEYS } from './players/keys';
import { freeSide } from './free-side';
import { FightScreen } from './screen/fight-screen';
import { element } from './screen/element';
import { FirstScreen } from './screen/first-screen';
import { pauseScreen, resultScreen, type Overlay } from './screen/overlays';
import type { Screen } from './screen/screen';
import type { Setup } from './setup';
import { towerAt } from './title/cuts';
import { Overture } from './title/overture';
import { TitleFilm } from './title/title-film';
import { Venue } from './venue';

/** How each of them plays when the computer has him. */
const TEMPERS: Pair<Temper> = [PATIENT, CHEEKY];
/** How long the picture is dark at either end of a round, in seconds. */
const DARK = { before: 0.4, after: HURRIES_ON.takes };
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
  private readonly fight: FightScreen;
  private readonly film: TitleFilm;
  private readonly breather: BreatherScene;
  private going: Going = { on: 'opening' };
  private match: Match;
  private steps = new Steps();
  /** The round that is on the screen, to notice the next one by. */
  private shownRound = 0;
  /** Whether the next picture has nothing to do with the one before. */
  private hasCut = false;

  private constructor(private readonly arena: Arena, private readonly venue: Venue, private readonly camera: MatchCamera, private readonly screen: Screen, private readonly sound: Sound) {
    this.breather = new BreatherScene(this.figures);
    this.match = this.newMatch();
    this.film = new TitleFilm(this.figures, () => this.arena.settle());
    this.fight = new FightScreen(ROSTER, this.setup, camera.camera);
    this.first = new FirstScreen(this.setup, () => this.start(), (corner) => this.film.lookAt(corner));
    this.listen();
  }

  /** Films the square as soon as that is there, and goes on from it once both men are as well. */
  static async open(renderer: WebGPURenderer, screen: Screen): Promise<void> {
    const ready = new Readiness((share, step) => screen.showLoading(share, step));
    const place = await usualPlace(ROSTER.length).load();
    const standsStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const camera = new MatchCamera(place.filming, standsStill);
    camera.film(towerAt(0));
    const venue = await Venue.open(renderer, camera, place, ready);
    const overture = new Overture(venue, camera, standsStill);
    renderer.setAnimationLoop((now) => overture.show(now));
    screen.liftStill();
    const [arena, sound] = await Promise.all([Arena.open(renderer, venue, ready, standsStill), ready.once('sound', Sound.load(camera.camera))]);
    overture.end();
    screen.explainHeadless(ROSTER.filter((_, i) => !arena.fighters[i as Corner].hasHead));
    const game = new Game(arena, venue, camera, screen, sound);
    if (standsStill || overture.isWaitedFor) game.toFirstScreen();
    else game.openWithFilm(overture.time);
    game.timer.connect(document);
    renderer.setAnimationLoop((now) => game.show(now));
  }

  /** `from` is how many seconds of it have been seen already. */
  private openWithFilm(from = 0): void {
    this.going = { on: 'opening' };
    this.film.play(from);
    this.screen.show('opening', element('p', 'press', 'Press any key'));
  }

  /** The men stand ready, and nobody has started. */
  private toFirstScreen(): void {
    this.match = this.newMatch();
    this.arena.showFight(this.match, 0, 0);
    this.film.rest();
    this.first.goToStart();
    this.going = { on: 'choosing', time: 0 };
    this.screen.show('first', this.first.node);
  }

  /** Both men show themselves before the first round. */
  private start(): void {
    this.match = this.newMatch('entrances');
    this.arena.settle();
    this.screen.openFromDark();
    this.beginFight();
  }

  private beginFight(): void {
    this.letGoOfKeys();
    this.going = { on: 'fighting', standstill: null };
    this.steps = new Steps();
    this.hasCut = true;
    this.camera.settle(this.figures);
    this.screen.show('fight', this.fight.node);
  }

  private newMatch(opens?: 'entrances'): Match {
    this.shownRound = 0;
    this.breather.startOver();
    return new Match(this.figures, this.players(), this.arena.floor, opens);
  }

  private skipEntrances(): void {
    if (this.match.phase.name !== 'entering') return;
    this.match.skipEntrances();
    this.takePlaces();
    this.letGoOfKeys();
  }

  /** Nothing that was pressed before counts any more. */
  private letGoOfKeys(): void {
    for (const keyboard of this.keyboards) keyboard.letGo();
    for (const pad of this.pads) pad.takePresses();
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
    if (this.venue.isBehind) return;
    this.timer.update(now);
    const seconds = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    for (const pad of this.pads) pad.look(now);
    for (const move of this.menuPads.look(navigator.getGamepads())) this.hearMenu(move);
    this.goOn(seconds);
    const { camera } = this.camera;
    this.venue.wetPillar(this.breather.wet);
    this.arena.take(camera, this.breather.now?.lit ?? { along: this.middle }, this.moment);
    this.hasCut = false;
  }

  /** What it would meet if the picture got better or worse now. */
  private get moment(): Moment {
    if (this.hasCut) return 'cut';
    const isFightOn = this.going.on === 'fighting' && !this.going.standstill;
    return isFightOn && this.match.men.some(({ isFree }) => !isFree) ? 'fighting' : 'calm';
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
        if (going.time > PLAYS_AGAIN_AFTER) this.openWithFilm();
        break;
      case 'fighting':
        if (going.standstill) {
          this.standStill(going.standstill, seconds);
          if (going.standstill.isOver && (this.breather.now || this.camera.comeBack(going.standstill.time))) going.standstill = null;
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
    if (!standstill.isOver && !this.breather.now) this.camera.linger(standstill.time);
  }

  /** Lets the match go on for so many seconds on the clock on the wall, in its own steps, and shows it. */
  private play(seconds: number): void {
    // A blow that holds them stops their moves, but they still give way to it, and their hair and clothes have to go along.
    let [passed, moved] = [0, 0];
    this.arena.letFightGoOn();
    for (let steps = this.steps.take(seconds); steps > 0; steps--) {
      passed += STEP * this.match.pace;
      moved += this.match.step();
    }
    if (this.shownRound !== this.match.round) this.takePlaces();
    this.showBreather(seconds);
    // The camera goes by where the fight has them.
    if (this.breather.now) this.camera.film(this.breather.now.shot);
    else this.camera.follow(this.figures, this.match, seconds);
    this.arena.show(passed);
    this.arena.showFight(this.match, moved, seconds * this.match.pace);
    this.fight.show(this.match, seconds);
    this.sound.follow(this.match, seconds, this.arena.tired);
    this.screen.darken(this.darkness());
  }

  /** One of them has walked off for a moment, or is back. Nothing that was pressed meanwhile counts. */
  private showBreather(seconds: number): void {
    const wasOn = this.breather.now !== null;
    if (this.breather.follow(this.match.breather, () => this.camera.side)) {
      this.hasCut = true;
      this.arena.settle();
    }
    if (wasOn) this.sound.hearAside(this.breather, seconds);
    if (wasOn && !this.breather.now) this.letGoOfKeys();
  }

  /** A new round has put both back in their places in one jump. */
  private takePlaces(): void {
    this.shownRound = this.match.round;
    this.hasCut = true;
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
    const overlay = resultScreen(ROSTER, phase.winner, wins, freeSide(this.match, phase.winner), () => this.rematch(), () => this.leaveMatch());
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
    const overlay = pauseScreen(this.sound, this.venue, () => this.unpause(), () => this.leaveMatch());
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
    if (going.on === 'choosing') {
      going.time = 0;
      this.first.move(move);
    } else if (going.on === 'result') going.overlay.move(move);
    else if (!going.standstill) {
      if (move === 'back') this.pause();
      else this.skipWhatIsShown();
    } else if (!going.standstill.isOver) going.standstill.overlay.move(move);
  }

  private skipWhatIsShown(): void {
    this.skipEntrances();
    this.match.cutBreatherShort();
    this.match.hurryOn();
  }

  /** Any key takes them past what there is only to watch. */
  private skip(): void {
    if (this.going.on === 'opening') this.toFirstScreen();
    if (this.going.on === 'fighting' && !this.going.standstill) this.skipWhatIsShown();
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
      const isHis = this.keyboards.map((keyboard) => keyboard.hear(type, event.code, event.timeStamp)).includes(true);
      const move = menuMoveOf(event.code);
      if (isHis || move) event.preventDefault();
      if (type !== 'keydown' || event.repeat) return;
      if (event.code === MUTES) return this.turnSoundOffOrOn();
      if (move) this.hearMenu(move);
      else this.skip();
    };
    addEventListener('keydown', hear);
    addEventListener('keyup', hear);
    addEventListener('pointerdown', () => this.skip());
    addEventListener('blur', () => this.keyboards.forEach((keyboard) => keyboard.letGo()));
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());
  }
}
