import { Vector3, type Camera } from 'three';
import { CORNERS, type Corner, type Pair } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { MatchView } from '../match/match';
import type { Cue } from './cues';
import { Desk, share, type Playing } from './desk';
import { Ear, type Heard } from './ear';
import { BEDS, Square } from './square';
import { Band } from './music/band';
import { loadLoops, type Loops } from './music/loops';
import { AT_REST, fromNextDoor, moodOf, type Mood } from './music/score';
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
/** How quickly a slide dies away once he lies still or is off the paving again, in seconds. */
const SLIDES_OUT = 0.05;

/** All that can be heard. It can only start once somebody has pressed something, as browsers want it, and until then says nothing. */
export class Sound {
  private loud = keptVolume();
  private playing: { context: AudioContext; desk: Desk; band: Band } | null = null;
  /** How the music goes, or will once there is any. */
  private mood: Mood = AT_REST;
  private readonly ear = new Ear(Math.random);
  private readonly square = new Square();
  private readonly mouths: [Playing | null, Playing | null] = [null, null];
  private readonly slides: [Playing | null, Playing | null] = [null, null];
  private pace = 1;

  private constructor(private readonly takes: Takes, private readonly loops: Loops, private readonly camera: Camera) {
    for (const press of ['keydown', 'pointerdown', 'touchend'] as const) addEventListener(press, () => this.wake());
    document.addEventListener('visibilitychange', () => document.hidden ? this.playing?.context.suspend() : this.playing?.context.resume());
  }

  /** Gets every sound ready, to be heard as from where `camera` is. */
  static async load(camera: Camera): Promise<Sound> {
    return new Sound(...(await Promise.all([Takes.load(), loadLoops()])), camera);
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
    this.slide();
  }

  /** Lets what happens in a match be heard. `seconds` are those on the clock on the wall, and `tired` is how tired each of them is, from 0 to 1. */
  follow(match: MatchView & { readonly pace: number }, seconds: number, tired: Pair<number>): void {
    this.visit(seconds);
    this.runAt(match.pace ** SLOWS_BY);
    this.turnMusic(moodOf(match));
    for (const cue of this.ear.hear(match, seconds, tired, match.pace)) this.play(cue);
    this.slide();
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

  private play(cue: Cue): void {
    if (!this.playing) return;
    const { desk, band } = this.playing;
    const take = this.takes.pick(cue.sound);
    if (!take) return;
    const side = cue.from === 'speakers' ? 0 : this.sideOf(cue.at);
    const playing = desk.play(take, cue.from, { gain: share(cue.level), pitch: cue.from === 'speakers' ? 1 : cue.pitch * this.anyPitch(), side });
    if (cue.ducks < 0) band.duck(cue.ducks);
    if (cue.from === 'stage' && cue.mouth !== undefined) this.says(cue.mouth, playing);
  }

  /** Each man's slide is one sound that goes on, louder and quieter as he is faster and slower. */
  private slide(): void {
    if (!this.playing) return;
    for (const corner of CORNERS) {
      const cue = this.ear.slides[corner];
      if (cue?.from === 'stage') {
        const side = this.sideOf(cue.at);
        this.slides[corner] ??= this.playing.desk.play(this.takes.pick('scrape'), cue.from, { gain: 0, pitch: cue.pitch, side, loopsFrom: Math.random() });
        this.slides[corner].turnTo(share(cue.level), side);
      } else {
        this.slides[corner]?.end(SLIDES_OUT);
        this.slides[corner] = null;
      }
    }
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
