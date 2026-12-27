import { Vector3, type Camera } from 'three';
import type { Corner, Pair } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { MatchView } from '../match/match';
import type { Cue } from './cues';
import { Desk, share, type Playing } from './desk';
import { Ear, type Heard } from './ear';
import type { Lasts } from './lasting';
import { BEDS, Square } from './square';
import { Band } from './music/band';
import { loadLoops, type Loops } from './music/loops';
import { AT_REST, fromNextDoor, isAway, moodOf, type Mood } from './music/score';
import { Takes } from './takes';
import { keepVolume, keptVolume, type Volume } from './volume';

/** How far to one side something at the edge of the picture is heard: not all the way, or it would sit in one ear. */
const EDGE = 0.7;
/** How much higher or lower than it was cut a sound comes, at most. */
const VARIES = 0.045;
/** How much slower sounds get in slow motion: as slow as the picture, they would be nothing but a rumble. */
const SLOWS_BY = 0.55;
/** How quickly a man stops what he was saying when he is hit, in seconds. */
const CUT_SHORT = 0.05;
/** How quickly everything goes quiet that was heard while the match stood still, once it goes on, in seconds. */
const LEAVES = 0.12;

/** All that can be heard. It can only start once somebody has pressed something, as browsers want it, and until then says nothing. */
export class Sound {
  private loud = keptVolume();
  private playing: { context: AudioContext; desk: Desk; band: Band } | null = null;
  /** How the music goes, or will once there is any. */
  private mood: Mood = AT_REST;
  private readonly ear = new Ear(Math.random);
  /** For what is shown while a match stands still. */
  private readonly aside = new Ear(Math.random);
  private readonly square = new Square();
  private readonly mouths: [Playing | null, Playing | null] = [null, null];
  private readonly goingOn = new Map<Lasts, Playing>();
  private readonly heardAside: Playing[] = [];
  private pace = 1;

  private constructor(private readonly takes: Takes, private readonly loops: Loops, private readonly camera: Camera, gone: AbortSignal) {
    for (const press of ['keydown', 'pointerdown', 'touchend'] as const) addEventListener(press, () => this.wake(), { signal: gone });
    gone.addEventListener('abort', () => this.fallSilent());
    document.addEventListener('visibilitychange', () => document.hidden ? this.playing?.context.suspend() : this.playing?.context.resume());
  }

  /** Gets every sound ready, to be heard as from where `camera` is, until the picture is `gone`. */
  static async load(camera: Camera, gone: AbortSignal): Promise<Sound> {
    return new Sound(...(await Promise.all([Takes.load(), loadLoops()])), camera, gone);
  }

  /** Whether it is on, and only the browser won't let it be heard before somebody presses a key. */
  get waitsForAKey(): boolean {
    return !this.loud.isMute && this.playing?.context.state !== 'running';
  }

  get volume(): Volume {
    return this.loud;
  }

  /** Changes how loud it is, for the next visit as well. */
  setVolume(change: Partial<Volume>): void {
    this.loud = { ...this.loud, ...change };
    keepVolume(this.loud);
    this.playing?.desk.setVolume(this.loud);
  }

  /** Lets the square be heard for so many seconds, what the men do there before a match, and the music of the first screen. */
  pass(before: Heard, seconds: number): void {
    this.turnMusic(AT_REST);
    this.runAt(1);
    this.visit(seconds);
    for (const cue of this.ear.hear(before, seconds, [0, 0])) this.play(cue);
    this.leaveAside();
    this.sustain();
  }

  /** Lets what happens in a match be heard. `seconds` are those on the clock on the wall, and `tired` is how tired each of them is, from 0 to 1. */
  follow(match: MatchView & { readonly pace: number }, seconds: number, tired: Pair<number>): void {
    this.visit(seconds);
    this.runAt(match.pace ** SLOWS_BY);
    this.turnMusic(moodOf(match));
    for (const cue of this.ear.hear(match, seconds, tired, match.pace)) this.play(cue);
    if (!isAway(match)) this.leaveAside();
    this.sustain();
  }

  /** Lets what is shown while a match stands still be heard on top of it, until that goes on. */
  hearAside(shown: Heard, seconds: number): void {
    for (const cue of this.aside.hear(shown, seconds, [0, 0])) {
      const playing = this.play(cue);
      if (playing) this.heardAside.push(playing);
    }
  }

  /** Everything stops where it is, until time goes by again. Only the music goes on, from further off. */
  hold(): void {
    this.runAt(0);
    this.turnMusic(fromNextDoor(this.mood));
  }

  private turnMusic(mood: Mood): void {
    this.mood = mood;
    this.playing?.band.play(mood);
  }

  private visit(seconds: number): void {
    for (const { sound, level, side } of this.square.visits(seconds)) this.playing?.desk.play(this.takes.pick(sound), 'square', { gain: share(level), pitch: this.anyPitch(), side });
  }

  private play(cue: Cue): Playing | null {
    if (!this.playing) return null;
    const { desk, band } = this.playing;
    const take = this.takes.pick(cue.sound);
    // What is nowhere on the stage is heard from the middle, and always as high as it is meant to be.
    const [side, varies] = 'at' in cue ? [this.sideOf(cue.at), this.anyPitch()] : [0, 1];
    const playing = desk.play(take, cue.from, { gain: share(cue.level), pitch: cue.pitch * varies, side });
    if (cue.ducks < 0) band.duck(cue.ducks);
    if (cue.from === 'stage' && cue.mouth !== undefined) this.says(cue.mouth, playing);
    return playing;
  }

  /** What goes on is one sound for as long as it does, louder and quieter as it changes. */
  private sustain(): void {
    if (!this.playing) return;
    const all = [...this.ear.lasting, ...this.aside.lasting];
    for (const [what, playing] of this.goingOn) {
      if (all.some((each) => each.what === what)) continue;
      playing.end(CUT_SHORT);
      this.goingOn.delete(what);
    }
    for (const { what, heard: { sound, at, level, pitch } } of all) {
      const side = this.sideOf(at);
      const playing = this.goingOn.get(what) ?? this.playing.desk.play(this.takes.pick(sound), 'stage', { gain: 0, pitch, side, loopsFrom: Math.random() });
      playing.turnTo(share(level), side);
      this.goingOn.set(what, playing);
    }
  }

  /** What was shown while the match stood still is over, or was cut short: all of it that can still be heard goes with it. */
  private leaveAside(): void {
    this.aside.hush();
    for (const playing of this.heardAside.splice(0)) playing.end(LEAVES);
  }

  /** A man has one mouth. */
  private says(corner: Corner, playing: Playing): void {
    this.mouths[corner]?.end(CUT_SHORT);
    this.mouths[corner] = playing;
  }

  private anyPitch(): number {
    return 1 + VARIES * (Math.random() * 2 - 1);
  }

  private sideOf(at: Vec3): number {
    const across = new Vector3(...at).project(this.camera).x;
    return EDGE * Math.min(1, Math.max(-1, across));
  }

  private runAt(pace: number): void {
    if (pace === this.pace) return;
    this.pace = pace;
    this.playing?.desk.runAt(pace);
  }

  /** For good: nothing wakes it any more. */
  private fallSilent(): void {
    this.playing?.context.close();
    this.playing = null;
  }

  private wake(): void {
    if (this.playing) return void this.playing.context.resume();
    const context = new AudioContext({ latencyHint: 'interactive' });
    const desk = new Desk(context, this.loud);
    desk.runAt(this.pace);
    const band = new Band(context, this.loops, desk.music);
    band.play(this.mood);
    this.playing = { context, desk, band };
    for (const { sound, level, side, from } of BEDS) desk.play(this.takes.pick(sound), 'square', { gain: share(level), pitch: 1, side, loopsFrom: from });
  }
}
