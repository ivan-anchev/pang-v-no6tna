import { share } from '../desk';
import type { Loops } from './loops';
import { AT_REST, isSameMood, type LoopName, type Mood } from './score';

/** How long one loop takes to give way to another, and how soon it is as loud, as bright and as fast as it is told to be, in seconds. */
const GIVES_WAY = 0.7;
const COMES_IN = 0.25;
const FOLLOWS = 0.45;
/** How quickly it goes down for a blow, how long it stays there and how long it takes to come back, in seconds. */
const DUCK = { down: 0.012, stays: 0.09, back: 0.22 };

/** A loop that is being played, all its layers in step. */
interface Playing {
  name: LoopName;
  sources: AudioBufferSourceNode[];
  /** By the name of the layer. */
  levels: Map<string, GainNode>;
  all: GainNode;
}

/** Plays the loops as the match wants them. */
export class Band {
  private playing: Playing | null = null;
  private mood: Mood = AT_REST;
  private readonly ducked: GainNode;
  private readonly dull: BiquadFilterNode;
  /** Drives how fast every layer goes, or they would drift apart. */
  private readonly pitch: ConstantSourceNode;

  constructor(private readonly context: AudioContext, private readonly loops: Loops, into: AudioNode) {
    this.ducked = new GainNode(context);
    this.dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: AT_REST.below, Q: 0.4 });
    this.dull.connect(this.ducked).connect(into);
    this.pitch = new ConstantSourceNode(context, { offset: 1 });
    this.pitch.start();
  }

  /** From now on it goes like this. */
  play(mood: Mood): void {
    if (this.playing && isSameMood(mood, this.mood)) return;
    const { context } = this;
    if (mood.loop && mood.loop !== this.playing?.name) this.turnTo(mood.loop, mood);
    this.mood = mood;
    this.dull.frequency.setTargetAtTime(mood.below, context.currentTime, FOLLOWS);
    this.pitch.offset.setTargetAtTime(mood.pitch, context.currentTime, FOLLOWS);
    this.playing?.levels.forEach((level, layer) => level.gain.setTargetAtTime(share(levelIn(mood, layer)), context.currentTime, FOLLOWS));
  }

  /** Makes room for something loud. */
  duck(level: number): void {
    const { gain } = this.ducked;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(share(level), now, DUCK.down);
    gain.setTargetAtTime(1, now + DUCK.stays - level * 0.02, DUCK.back - level * 0.02);
  }

  private turnTo(name: LoopName, mood: Mood): void {
    const { context } = this;
    this.leave();
    const all = new GainNode(context, { gain: 0 });
    all.gain.setTargetAtTime(1, context.currentTime, COMES_IN / 3);
    all.connect(this.dull);
    // All of them start at the same moment, a little ahead of now.
    const at = context.currentTime + 0.02;
    const { layers, from, to } = this.loops[name];
    const levels = new Map(layers.map(({ name: layer }) => [layer, new GainNode(context, { gain: share(levelIn(mood, layer)) })]));
    const sources = layers.map(({ name: layer, sound }) => {
      const source = new AudioBufferSourceNode(context, { buffer: sound, loop: true, loopStart: from, loopEnd: to, playbackRate: 0 });
      this.pitch.connect(source.playbackRate);
      source.connect(levels.get(layer)!).connect(all);
      source.start(at, from);
      return source;
    });
    this.playing = { name, sources, levels, all };
  }

  private leave(): void {
    if (!this.playing) return;
    const { sources, all } = this.playing;
    const now = this.context.currentTime;
    all.gain.setTargetAtTime(0, now, GIVES_WAY / 3);
    for (const source of sources) {
      source.stop(now + GIVES_WAY * 2);
      source.addEventListener('ended', () => this.pitch.disconnect(source.playbackRate));
    }
  }
}

const levelIn = (mood: Mood, layer: string): number => (layer === 'beat' ? mood.beat : mood.tune);
