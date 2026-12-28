import { Timer } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { ROSTER } from '../fighters';
import { LONGEST_FRAME } from '../frame';
import { across, type Corner, type Pair } from '../fight/presence';
import { BoutHere, type Bout } from '../match/bout';
import type { Driver } from '../match/driver';
import { Match } from '../match/match';
import { AFTERMATH, HURRIES_ON } from '../match/rules';
import type { OnlineBout } from '../online/bout';
import type { Why } from '../online/meeting';
import { Sound } from '../sound';
import type { Moment } from '../stage/pace';
import type { Take } from '../stage/place';
import { usualPlace } from '../stage/places';
import { Arena } from './arena';
import { BreatherScene } from './breather';
import { ENTRANCES } from './entrance-shot';
import { Readiness } from './readiness';
import { MatchCamera } from './match-camera';
import { MenuPads, counts, menuMoveOf, type MenuMove } from './menu-keys';
import { OnlinePlay } from './online-play';
import { Players, isShortcut } from './players/players';
import { freeSide } from './free-side';
import { FightScreen } from './screen/fight-screen';
import { element } from './screen/element';
import { FirstScreen } from './screen/first-screen';
import { endedScreen, onTheClock, onlineResultScreen, waitingScreen, waitsFor, type Ending, type Live, type Wants } from './screen/online-screens';
import { pauseScreen, resultScreen, type Overlay } from './screen/overlays';
import type { Screen } from './screen/screen';
import { loadSpelling } from './screen/spelled-out';
import type { Setup, SetupHere } from './setup';
import { towerAt } from './title/cuts';
import { Overture } from './title/overture';
import { TitleFilm } from './title/title-film';
import { Unattended } from './title/unattended';
import { Venue } from './venue';

/** How long the picture is dark at either end of a round, in seconds. */
const DARK = { before: 0.4, after: HURRIES_ON.takes };
/** How far into showing how the last round ended the result comes up, in seconds. */
const RESULT_AFTER = 3.6;

/** How long the other's orders have to be missing for the screen to say so, in seconds. */
const MISSED_AFTER = 0.7;

/** What the page is called when there is no news. */
const TITLE = document.title;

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
  | { on: 'choosing' }
  /** Nobody has picked the other man yet. */
  | { on: 'waiting'; overlay: Live<number> }
  /** Against somebody elsewhere nothing ever stands still, not even behind a `menu`. */
  | { on: 'fighting'; standstill: Standstill | null; menu: Overlay | null }
  /** `time` is how long it has been up. */
  | { on: 'result'; overlay: Overlay | Live<Wants>; time: number }
  /** There is nobody to play any more. If that was in a match, it stands still, for so many seconds by now. */
  | { on: 'ended'; overlay: Overlay; standsFor: number | null };

/** The whole game, from the first screen to the last: it takes players' keys, lets the match go by in its steps, and shows it. */
export class Game {
  private readonly timer = new Timer();
  private readonly players = new Players(() => navigator.getGamepads());
  private readonly menuPads = new MenuPads();
  private readonly unattended = new Unattended(window);
  private readonly setup: Setup = { against: 'online', strength: 'medium', plays: 0 };
  /** Who sits where in the last match that was played on this computer alone, and in the one that is on. */
  private here: SetupHere = { ...this.setup, against: 'computer' };
  private readonly seats: Setup = { ...this.here };
  private readonly first: FirstScreen;
  private readonly fight: FightScreen;
  private readonly film: TitleFilm;
  private readonly breather: BreatherScene;
  private going: Going = { on: 'opening' };
  private bout: Bout;
  /** Somebody elsewhere to play, or the search for him. */
  private online: OnlinePlay | null = null;
  /** The match that is on the screen, and how often its men had been put in their places by then: to notice the next time by. */
  private shown: { match: Match; placings: number } | null = null;
  /** For how long the match has waited for the other man's orders, in seconds. */
  private heldUpFor = 0;
  /** When a page that nobody looks at last went on, in milliseconds. */
  private wentOnAt = 0;
  /** Whether the next picture has nothing to do with the one before. */
  private hasCut = false;

  private constructor(private readonly arena: Arena, private readonly venue: Venue, private readonly camera: MatchCamera, private readonly screen: Screen, private readonly sound: Sound) {
    this.breather = new BreatherScene(this.figures);
    this.bout = this.boutHere('round');
    this.film = new TitleFilm(this.figures, () => this.cutTo());
    this.fight = new FightScreen(ROSTER, this.seats, camera.camera);
    this.first = new FirstScreen(this.setup, () => this.start(), (corner) => this.film.lookAt(corner));
    this.listen();
  }

  /** Films the square as soon as that is there, and goes on from it once both men are as well. Once the picture is `gone`, nothing is to be heard either. */
  static async open(renderer: WebGPURenderer, screen: Screen, gone: AbortSignal): Promise<void> {
    const ready = new Readiness((share, step) => screen.showLoading(share, step));
    const place = await usualPlace(ROSTER.length).load();
    const standsStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const camera = new MatchCamera(place.filming, standsStill);
    camera.film(towerAt(0));
    const venue = await Venue.open(renderer, camera, place, ready);
    const overture = new Overture(venue, camera, standsStill);
    renderer.setAnimationLoop((now) => overture.show(now));
    screen.liftStill();
    const [arena, sound] = await Promise.all([Arena.open(renderer, venue, ready, standsStill), ready.once('sound', Sound.load(camera.camera, gone)), loadSpelling()]);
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
    this.standAbout();
    this.first.goToStart();
    this.unattended.isSeenTo();
    this.going = { on: 'choosing' };
    this.screen.show('first', this.first.node);
  }

  /** Has both men stand there fresh, with nothing left of any match. */
  private standAbout(): void {
    this.bout = this.boutHere('round');
    this.arena.showFight(this.match, 0, 0);
    this.film.rest();
  }

  private start(): void {
    const { against } = this.setup;
    if (against === 'online') this.lookForSomebody();
    else this.playHere({ ...this.setup, against });
  }

  private playHere(seats: SetupHere): void {
    this.here = seats;
    Object.assign(this.seats, seats);
    this.enter(this.boutHere('entrances'));
  }

  /** Both men show themselves before the first round. */
  private enter(bout: Bout): void {
    this.bout = bout;
    this.arena.settle();
    this.screen.openFromDark();
    this.beginFight();
  }

  private lookForSomebody(): void {
    this.online = new OnlinePlay(this.setup.plays, this.players.anybody, (drivers, again) => this.newMatch(drivers, again ? 'round' : 'entrances'), {
      found: (bout) => this.meetHim(bout), ended: (why) => this.loseHim(why), stirred: () => this.goOnUnseen(), isBusy: () => this.going.on === 'fighting' && this.going.menu !== null,
    });
    this.wait();
  }

  private wait(): void {
    const { plays, strength } = this.setup;
    const overlay = waitingScreen(ROSTER[across(plays)], () => this.playHere({ against: 'computer', plays, strength }), () => this.leaveOnline());
    this.going = { on: 'waiting', overlay };
    this.screen.show('waiting', overlay.node);
  }

  /** Somebody has picked the other man. Whatever was on meanwhile is over. */
  private meetHim(bout: OnlineBout): void {
    Object.assign(this.seats, this.setup, { against: 'online' });
    this.enter(bout);
    const isHere = `${this.him} is here`;
    this.screen.mention(isHere);
    if (document.hidden) document.title = isHere;
  }

  private loseHim(why: Why): void {
    const wasPlayed = this.isOnline;
    const isMeanwhile = !wasPlayed && this.going.on !== 'waiting';
    this.online = null;
    // Whoever fights the computer meanwhile isn't torn out of that for it.
    if (isMeanwhile) return this.screen.mention('Nobody can be found online right now');
    this.endOnline(why === 'gone' && !this.match.isDecided ? 'won' : why, wasPlayed);
  }

  private endOnline(why: Ending, wasPlayed: boolean): void {
    const overlay = endedScreen(why, () => {
      this.standAbout();
      this.lookForSomebody();
    }, () => this.leaveOnline());
    this.going = { on: 'ended', overlay, standsFor: wasPlayed ? 0 : null };
    if (wasPlayed) this.sound.hold();
    this.screen.show('ended', overlay.node);
  }

  private leaveOnline(): void {
    this.online?.leave();
    this.online = null;
    this.leaveMatch();
  }

  /** Whether the match that is on is played against somebody elsewhere. */
  private get isOnline(): boolean {
    return this.online !== null && this.bout === this.online.bout;
  }

  /** What the man is called that somebody elsewhere has. */
  private get him(): string {
    return ROSTER[across(this.setup.plays)].title;
  }

  private get match(): Match {
    return this.bout.match;
  }

  private beginFight(): void {
    this.going = { on: 'fighting', standstill: null, menu: null };
    this.heldUpFor = 0;
    this.hasCut = true;
    this.camera.settle(this.figures);
    this.screen.show('fight', this.fight.node);
  }

  /** A match between whoever sits here by now. */
  private boutHere(opens: 'round' | 'entrances'): Bout {
    return new BoutHere(this.newMatch(this.players.sitDown(this.here), opens));
  }

  private newMatch(drivers: Pair<Driver>, opens: 'round' | 'entrances'): Match {
    this.breather.startOver();
    return new Match(this.figures, drivers, this.arena.floor, opens);
  }

  private get figures() {
    return [this.arena.fighters[0].figure, this.arena.fighters[1].figure] as const;
  }

  private show(now: number): void {
    if (this.venue.isBehind) return;
    this.timer.update(now);
    const seconds = Math.min(this.timer.getDelta(), LONGEST_FRAME);
    this.players.look(now);
    for (const move of this.menuPads.look(navigator.getGamepads())) this.hearMenu(move);
    if (!this.isFought || !this.match.takesOrders || this.heldUpFor > 0) this.players.waitForOrders(now);
    this.goOn(seconds);
    this.wentOnAt = performance.now();
    this.screen.note(this.whatIsWaitedFor());
    this.screen.askForSound(this.players.useAPad && this.sound.waitsForAKey);
    const { camera } = this.camera;
    this.venue.wetPillar(this.breather.wet);
    this.venue.keepClear(this.take);
    this.arena.take(camera, this.breather.now?.lit ?? { along: this.middle }, this.moment);
    this.hasCut = false;
  }

  /** Nobody asks for pictures of a page that isn't looked at, but the other man goes on fighting: so does this one, by what comes from him. */
  private goOnUnseen(): void {
    if (!document.hidden || !this.isOnline) return;
    const now = performance.now();
    const seconds = Math.min((now - this.wentOnAt) / 1000, LONGEST_FRAME);
    this.wentOnAt = now;
    this.goOn(seconds);
  }

  /** What is to be said at the bottom of the picture for as long as somebody elsewhere is waited for. */
  private whatIsWaitedFor(): string {
    if (this.isOnline) return this.heldUpFor > MISSED_AFTER ? `Waiting for ${this.him}` : '';
    if (!this.online || this.going.on === 'waiting') return '';
    return `${waitsFor(ROSTER[across(this.setup.plays)])}: ${onTheClock(this.online.waitedFor)}`;
  }

  /** What is on since the last cut, while the men only show themselves. A fight can go anywhere, and whoever watches is there for it. */
  private get take(): Take | null {
    if (this.isIdle) return this.film.take;
    const { phase } = this.match;
    return phase.name === 'entering' ? ENTRANCES[phase.who] : null;
  }

  /** What it would meet if the picture got better or worse now. */
  private get moment(): Moment {
    if (this.hasCut) return 'cut';
    return this.isFought && this.match.men.some(({ isFree }) => !isFree) ? 'fighting' : 'calm';
  }

  /** Whether the match goes on, and isn't only looked at. */
  private get isFought(): boolean {
    return this.going.on === 'fighting' && !this.going.standstill;
  }

  /** What the light is on, in metres along the stage. */
  private get middle(): number {
    const [one, other] = this.figures;
    return this.isIdle ? this.film.middle : (one.place + other.place) / 2;
  }

  /** Whether no match is to be seen, and the men only stand about. */
  private get isIdle(): boolean {
    const { going } = this;
    return going.on === 'opening' || going.on === 'choosing' || going.on === 'waiting' || (going.on === 'ended' && going.standsFor === null);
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
        if (this.unattended.pass(seconds)) this.openWithFilm();
        break;
      case 'waiting':
        this.idle(seconds);
        this.camera.film(this.film.shot);
        going.overlay.show(this.online!.waitedFor);
        break;
      case 'fighting':
        if (going.standstill) {
          this.standStill(going.standstill, seconds);
          if (going.standstill.isOver && (this.breather.now || this.camera.comeBack(going.standstill.time))) going.standstill = null;
          break;
        }
        this.play(seconds);
        if (this.match.phase.name === 'over' && this.match.isDecided && this.match.phase.time > RESULT_AFTER) this.showResult();
        this.noticeAway();
        break;
      case 'result': {
        const { match } = this;
        going.time += seconds;
        this.play(seconds);
        if ('show' in going.overlay) going.overlay.show(this.online!.bout!.want);
        // Against somebody elsewhere another match begins by itself, once both want it.
        if (this.match !== match) {
          this.screen.openFromDark();
          this.beginFight();
        }
        this.noticeAway();
        break;
      }
      case 'ended':
        if (going.standsFor === null) {
          this.idle(seconds);
          this.camera.film(this.film.shot);
        } else {
          going.standsFor += seconds;
          this.arena.show(0);
          if (!this.breather.now) this.camera.linger(going.standsFor);
        }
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
    this.arena.letFightGoOn();
    const { passed, moved } = this.bout.goOn(seconds);
    this.heldUpFor = this.isOnline && passed === 0 ? this.heldUpFor + seconds : 0;
    if (this.shown?.match !== this.match || this.shown.placings !== this.match.placings) this.takePlaces();
    this.showBreather(seconds);
    // The camera goes by where the fight has them.
    if (this.breather.now) this.camera.film(this.breather.now.shot);
    else if (this.camera.follow(this.figures, this.match, seconds)) this.hasCut = true;
    this.arena.show(passed);
    this.arena.showFight(this.match, moved, seconds * this.match.pace);
    this.fight.show(this.match, seconds);
    this.sound.follow(this.match, seconds, this.arena.tired);
    this.screen.darken(this.darkness());
  }

  /** One of them has walked off for a moment, or is back. */
  private showBreather(seconds: number): void {
    const wasOn = this.breather.now !== null;
    if (this.breather.follow(this.match.breather, () => this.camera.side)) this.cutTo();
    if (wasOn) this.sound.hearAside(this.breather, seconds);
  }

  /** A new round has put both back in their places in one jump. */
  private takePlaces(): void {
    this.shown = { match: this.match, placings: this.match.placings };
    this.cutTo();
    this.camera.settle(this.figures);
  }

  /** Both men have been put somewhere else in one jump, for the next picture to show. */
  private cutTo(): void {
    this.hasCut = true;
    this.arena.settle();
  }

  /** How dark the picture is, from 0 to 1: it goes dark for a moment between two rounds. */
  private darkness(): number {
    const { phase, round } = this.match;
    if (phase.name === 'ready' && round > 1) return Math.max(0, 1 - phase.time / DARK.before);
    if (phase.name === 'over' && !this.match.isDecided) return Math.max(0, 1 - (AFTERMATH - phase.time) / DARK.after);
    return 0;
  }

  private showResult(): void {
    const { phase, wins } = this.match;
    if (phase.name !== 'over' || phase.winner === null) return;
    const free = freeSide(this.match, phase.winner);
    const overlay = this.isOnline
      ? onlineResultScreen(ROSTER, phase.winner, wins, free, ROSTER[across(this.setup.plays)], () => this.online!.bout!.askAgain(), () => this.leaveOnline())
      : resultScreen(ROSTER, phase.winner, wins, free, () => this.rematch(), () => this.leaveMatch());
    this.going = { on: 'result', overlay, time: 0 };
    this.screen.show('result', overlay.node);
  }

  private rematch(): void {
    this.bout = this.boutHere('round');
    this.screen.openFromDark();
    this.beginFight();
  }

  /** Nobody has been at the keys for so long that the other man had better find somebody else. */
  private noticeAway(): void {
    if (!this.isOnline || !this.online!.isAway) return;
    this.online!.leave();
    this.online = null;
    this.endOnline('away', true);
  }

  private openMenu(): void {
    if (this.going.on !== 'fighting' || this.going.menu) return;
    const overlay = pauseScreen('The fight goes on', this.seats, this.sound, this.venue, () => this.closeMenu(), () => this.leaveOnline());
    this.going.menu = overlay;
    this.screen.show('paused', this.fight.node, overlay.node);
  }

  private closeMenu(): void {
    if (this.going.on !== 'fighting') return;
    this.going.menu = null;
    this.screen.show('fight', this.fight.node);
  }

  private pause(): void {
    if (this.isOnline) return this.openMenu();
    if (this.going.on !== 'fighting' || this.going.standstill) return;
    const overlay = pauseScreen('Paused', this.seats, this.sound, this.venue, () => this.unpause(), () => this.leaveMatch());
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

  /** Whoever still waits for somebody goes on waiting. */
  private leaveMatch(): void {
    this.screen.openFromDark();
    if (!this.online) return this.toFirstScreen();
    this.standAbout();
    this.wait();
  }

  private hearMenu(move: MenuMove): void {
    const { going } = this;
    this.online?.isSeenTo();
    if (going.on === 'opening') return this.toFirstScreen();
    if (going.on === 'choosing') {
      this.unattended.isSeenTo();
      this.first.move(move);
    } else if (going.on === 'waiting') going.overlay.move(move);
    else if (going.on === 'ended') {
      if (counts(move, going.standsFor ?? Infinity)) going.overlay.move(move);
    } else if (going.on === 'result') {
      if (counts(move, going.time)) going.overlay.move(move);
    } else if (going.menu) going.menu.move(move);
    else if (!going.standstill) {
      if (move === 'back') this.pause();
      else this.bout.hurry();
    } else if (!going.standstill.isOver) going.standstill.overlay.move(move);
  }

  /** Any key takes them past what there is only to watch. */
  private skip(): void {
    if (this.going.on === 'opening') this.toFirstScreen();
    if (this.going.on === 'fighting' && !this.going.standstill && !this.going.menu) this.bout.hurry();
  }

  private turnSoundOffOrOn(): void {
    const isMute = !this.sound.volume.isMute;
    this.sound.setVolume({ isMute });
    this.screen.mention(isMute ? 'Sound off' : 'Sound on');
  }

  private listen(): void {
    const hear = (event: KeyboardEvent) => {
      const isTheirs = this.players.hear(event);
      if (isShortcut(event)) return;
      const move = menuMoveOf(event.code);
      if (isTheirs || move) event.preventDefault();
      if (event.type !== 'keydown' || event.repeat) return;
      if (event.code === MUTES) return this.turnSoundOffOrOn();
      if (move) this.hearMenu(move);
      else this.skip();
    };
    addEventListener('keydown', hear);
    addEventListener('keyup', hear);
    addEventListener('pointerdown', () => this.skip());
    addEventListener('blur', () => this.players.letGo());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) document.title = TITLE;
      else if (!this.isOnline) this.pause();
    });
  }
}
