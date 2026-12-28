import type { Volume } from './volume';

/** Decibels as a share of full. */
export const share = (decibels: number): number => 10 ** (decibels / 20);

/** What the houses round the square give back: after how many seconds, how loud, how dull, and from which side. The monument is near, and the clock tower is a hundred metres off. */
const ECHOES = [
  { after: 0.083, level: -19, below: 2600, side: 0.15 },
  { after: 0.31, level: -25, below: 1700, side: 0.7 },
  { after: 0.58, level: -22, below: 1300, side: -0.6 },
];
/** How much of what the loudspeakers say comes back, against what happens on the stage. */
const SPEAKERS_ECHO = 9;

/** Seconds it takes to go quiet and to come back when the match stands still, and for time to slow down and pick up. */
const HUSH = 0.02;
const SLOWS = 0.045;

/** Seconds it takes something that goes on to be as loud as it is told to be: at once would be a knock. */
const FOLLOWS = 0.05;

/** The loudest anything ever gets, as a share of full: a decibel below it. */
const CEILING = share(-1.2);
/** Up to here sound goes through untouched. Above, it is rounded off to stay below the ceiling. */
const STRAIGHT_TO = 0.6;

/** Something that is playing. */
export interface Playing {
  /** From now on it is so loud, as a share of full, and comes from that side. */
  turnTo: (gain: number, side: number) => void;
  /** Fades it out in so many seconds. */
  end: (seconds: number) => void;
}

/** How one is played: how loud, as a share of full, how much higher than it was cut, and from which side, from -1 to 1. */
export interface Playback {
  gain: number;
  pitch: number;
  side: number;
  /** For one that goes round for ever, how far into it that starts, from 0 to 1. */
  loopsFrom?: number;
}

/** Where a sound goes in: on the stage, where time can stand still, or past it. What belongs to the screen is nowhere on the square, so no house gives it back. */
export type Channel = 'stage' | 'square' | 'last-blow' | 'speakers' | 'screen';

/** Mixes everything that can be heard, from each sound to what comes out. */
export class Desk {
  /** How fast time goes by on the stage. It drives every sound there, so that they slow down and stop together. */
  private readonly tempo: ConstantSourceNode;
  /** For what never slows. */
  private readonly steady: ConstantSourceNode;
  private readonly stage: GainNode;
  private readonly main: GainNode;
  /** Where the music goes in. What happens on the stage doesn't slow it or stop it. */
  readonly music: GainNode;
  private readonly inputs: Record<Channel, { into: AudioNode; tempo: ConstantSourceNode }>;

  constructor(private readonly context: AudioContext, volume: Volume) {
    const out = this.limiter();
    [this.main, this.music] = [this.gain(0, out), this.gain(0, out)];
    this.stage = this.gain(1, this.main);
    [this.tempo, this.steady] = [this.constant(), this.constant()];
    const echo = this.echoes(this.stage);
    const loud = (level: number, returned: number) => {
      const into = this.gain(share(level), this.stage);
      into.connect(this.gain(share(returned), echo));
      return into;
    };
    this.inputs = {
      stage: { into: loud(0, 0), tempo: this.tempo },
      square: { into: this.gain(1, this.stage), tempo: this.tempo },
      'last-blow': { into: loud(0, 4), tempo: this.steady },
      speakers: { into: loud(0, SPEAKERS_ECHO), tempo: this.steady },
      screen: { into: this.gain(1, this.stage), tempo: this.steady },
    };
    this.setVolume(volume);
  }

  play(take: AudioBuffer, channel: Channel, { gain, pitch, side, loopsFrom }: Playback): Playing {
    const { into, tempo } = this.inputs[channel];
    const { context } = this;
    const source = new AudioBufferSourceNode(context, { buffer: take, loop: loopsFrom !== undefined, playbackRate: 0 });
    const rate = new GainNode(context, { gain: pitch });
    tempo.connect(rate).connect(source.playbackRate);
    const level = new GainNode(context, { gain });
    const from = new StereoPannerNode(context, { pan: side });
    source.connect(level).connect(from).connect(into);
    source.addEventListener('ended', () => tempo.disconnect(rate));
    source.start(0, (loopsFrom ?? 0) * take.duration);
    return {
      turnTo: (gain, side) => {
        level.gain.setTargetAtTime(gain, context.currentTime, FOLLOWS);
        from.pan.setTargetAtTime(side, context.currentTime, FOLLOWS);
      },
      end: (seconds) => {
        level.gain.setTargetAtTime(0, context.currentTime, seconds / 3);
        source.stop(context.currentTime + seconds * 2);
      },
    };
  }

  /** How fast time goes by from now on, as a share of how fast it does on a clock. At 0 everything stops where it is and goes on from there. */
  runAt(pace: number): void {
    const now = this.context.currentTime;
    this.stage.gain.setTargetAtTime(pace === 0 ? 0 : 1, now, HUSH);
    // What stands still would leave a level behind, so it is quiet by then.
    this.tempo.offset.setTargetAtTime(pace, pace === 0 ? now + HUSH * 4 : now, pace === 0 ? 0.001 : SLOWS);
    this.steady.offset.setTargetAtTime(pace === 0 ? 0 : 1, pace === 0 ? now + HUSH * 4 : now, 0.001);
  }

  setVolume({ sound, music, isMute }: Volume): void {
    for (const [part, loud] of [[this.main, sound], [this.music, music]] as const) part.gain.setTargetAtTime(isMute ? 0 : loud ** 2, this.context.currentTime, 0.03);
  }

  private gain(gain: number, into: AudioNode): GainNode {
    const node = new GainNode(this.context, { gain });
    node.connect(into);
    return node;
  }

  private constant(): ConstantSourceNode {
    const node = new ConstantSourceNode(this.context, { offset: 1 });
    node.start();
    return node;
  }

  private echoes(into: AudioNode): AudioNode {
    const { context } = this;
    const heard = new GainNode(context);
    for (const { after, level, below, side } of ECHOES) {
      heard.connect(new DelayNode(context, { delayTime: after, maxDelayTime: 1 }))
        .connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: below }))
        .connect(new StereoPannerNode(context, { pan: side }))
        .connect(this.gain(share(level), into));
    }
    return heard;
  }

  /** Keeps what comes out from ever clipping. */
  private limiter(): AudioNode {
    const { context } = this;
    const evens = new DynamicsCompressorNode(context, { threshold: -10, knee: 8, ratio: 4, attack: 0.003, release: 0.16 });
    const rounds = new WaveShaperNode(context, { curve: roundedOff(), oversample: '4x' });
    evens.connect(rounds).connect(context.destination);
    return evens;
  }
}

/** Straight up to a point, and then bent so that it ends at the ceiling. */
function roundedOff(): Float32Array<ArrayBuffer> {
  const bend = (level: number) => (level < STRAIGHT_TO ? level : STRAIGHT_TO + (CEILING - STRAIGHT_TO) * Math.tanh((level - STRAIGHT_TO) / (CEILING - STRAIGHT_TO)));
  return Float32Array.from({ length: 4097 }, (_, i) => {
    const level = i / 2048 - 1;
    return Math.sign(level) * bend(Math.abs(level));
  });
}
