// The instruments of the scenery's music (plan 15): soft ones only, made from plain tones, no sound files. Each plays one note into `out`.
import type { InstrumentName } from '../scenery.ts';
import { breath, pluckedString } from './room.ts';
import { hertz, type Note } from './score-plan.ts';

/** `t` = when, in the context's seconds. */
type Play = (ctx: BaseAudioContext, out: AudioNode, t: number, note: Note) => void;

const QUIET = 0.0002;

function voice(ctx: BaseAudioContext, out: AudioNode, pan: number): GainNode {
  const [gain, place] = [new GainNode(ctx, { gain: 0 }), new StereoPannerNode(ctx, { pan })];
  gain.connect(place).connect(out);
  return gain;
}

function tone(ctx: BaseAudioContext, to: AudioNode, options: OscillatorOptions, from: number, until: number): OscillatorNode {
  const o = new OscillatorNode(ctx, options);
  o.connect(to);
  o.start(from);
  o.stop(until);
  return o;
}

/** Struck and left to ring: loud at once, then away in `long` seconds. */
function struck(gain: GainNode, t: number, loud: number, long: number, attack = 0.006): void {
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud, t + attack);
  gain.gain.exponentialRampToValueAtTime(QUIET, t + long);
}

/** Clear partials that ring one shorter than the other: [times the pitch, share, seconds]. */
const chimes =
  (partials: readonly (readonly [number, number, number])[]): Play =>
  (ctx, out, t, { midi: [midi = 60], loud, pan }) => {
    for (const [times, share, long] of partials) {
      const gain = voice(ctx, out, pan);
      struck(gain, t, loud * share, long);
      tone(ctx, gain, { frequency: hertz(midi) * times }, t, t + long);
    }
  };

const plucked =
  (edge: number, share: number, presses: boolean): Play =>
  (ctx, out, t, { midi: [midi = 60], loud, pan, seconds }) => {
    const { buffer, rate } = pluckedString(midi, edge);
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    if (presses && seconds > 1.4)
      for (let i = 1; i <= 10; i++)
        source.playbackRate.linearRampToValueAtTime(rate * (1 + 0.006 * Math.sin(i * 1.57)), t + 0.3 + i * 0.09);
    const gain = voice(ctx, out, pan);
    gain.gain.value = loud * share;
    source.connect(gain);
    source.start(t);
  };

const FELT = [0, 1, 0.4, 0.17, 0.08, 0.04, 0.02];
const waves = new WeakMap<BaseAudioContext, PeriodicWave>();
function felt(ctx: BaseAudioContext): PeriodicWave {
  const wave = waves.get(ctx) ?? new PeriodicWave(ctx, { real: FELT.map(() => 0), imag: FELT });
  waves.set(ctx, wave);
  return wave;
}

const piano: Play = (ctx, out, t, { midi: [midi = 60], loud, pan }) => {
  const f = hertz(midi);
  const long = Math.max(1.8, 4.6 - (midi - 48) * 0.05);
  const gain = voice(ctx, out, pan || (midi - 64) / 60);
  const soft = new BiquadFilterNode(ctx, { type: 'lowpass' });
  soft.frequency.setValueAtTime(Math.min(6000, f * 5 + 400), t);
  soft.frequency.exponentialRampToValueAtTime(f * 1.6 + 150, t + 1.1);
  soft.connect(gain);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud * 0.2, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(loud * 0.07, t + 0.6);
  gain.gain.exponentialRampToValueAtTime(QUIET, t + long);
  for (const detune of [-2.5, 2.5]) tone(ctx, soft, { type: 'custom', periodicWave: felt(ctx), frequency: f, detune }, t, t + long);
};

/** Breath, and a vibrato that comes in late. */
const flute: Play = (ctx, out, t, { midi: [midi = 72], loud, pan, seconds }) => {
  const [f, end] = [hertz(midi), t + seconds * 0.94];
  const gain = voice(ctx, out, pan);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud * 0.1, t + 0.14);
  gain.gain.setValueAtTime(loud * 0.1, Math.max(t + 0.15, end - 0.2));
  gain.gain.linearRampToValueAtTime(0, end + 0.2);
  const depth = new GainNode(ctx, { gain: 0 });
  depth.gain.setValueAtTime(0, t + 0.3);
  depth.gain.linearRampToValueAtTime(f * 0.005, t + 0.9);
  tone(ctx, depth, { frequency: 4.6 }, t, end + 0.3);
  for (const [times, share] of [
    [1, 1],
    [2, 0.13],
    [3, 0.03],
  ] as const) {
    const part = new GainNode(ctx, { gain: share });
    part.connect(gain);
    depth.connect(tone(ctx, part, { frequency: f * times }, t, end + 0.3).frequency);
  }
  const air = new AudioBufferSourceNode(ctx, { buffer: breath(), loop: true });
  air
    .connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f * 2, Q: 1.2 }))
    .connect(new GainNode(ctx, { gain: 0.04 }))
    .connect(gain);
  air.start(t);
  air.stop(end + 0.3);
};

/** Strings far away. */
const pad: Play = (ctx, out, t, { midi, loud, pan, seconds }) => {
  const gain = voice(ctx, out, pan);
  const far = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 640 });
  far.connect(gain);
  const each = (loud * 0.05) / Math.sqrt(midi.length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(each, t + Math.min(1.6, seconds * 0.5));
  gain.gain.setValueAtTime(each, t + seconds * 0.8);
  gain.gain.linearRampToValueAtTime(0, t + seconds + 1.5);
  for (const m of midi)
    for (const detune of [-6, 5]) tone(ctx, far, { type: 'sawtooth', frequency: hertz(m), detune }, t, t + seconds + 1.6);
};

export const INSTRUMENTS: Readonly<Record<InstrumentName, Play>> = {
  piano,
  flute,
  pad,
  box: chimes([
    [1, 0.15, 2.8],
    [2, 0.028, 1.3],
    [5.4, 0.008, 0.14],
  ]),
  kalimba: chimes([
    [1, 0.2, 1.7],
    [2.95, 0.022, 0.4],
    [5.9, 0.007, 0.1],
  ]),
  harp: plucked(0.2, 0.5, false),
  zither: plucked(0.32, 0.5, true),
};
