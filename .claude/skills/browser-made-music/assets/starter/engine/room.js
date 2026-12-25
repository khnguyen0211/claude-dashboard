// What the instruments share: noise, a hall that lets every note die away, and plucked strings, each worked out once.
import { hertz } from './score-plan.js';

/** Enough for soft music, and a third less to work out and to keep than 48000. */
export const RATE = 32_000;
/** How long a note may still be heard after its bar. */
export const TAIL_SECONDS = 5;

export function noise(seconds, channels = 1) {
  const buffer = new AudioBuffer({ numberOfChannels: channels, length: Math.ceil(RATE * seconds), sampleRate: RATE });
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

const once = (make) => {
  let made;
  return () => (made ??= make());
};

export const breath = once(() => noise(2));

/** Noise that dies away, its high tones first. */
export const hall = once(() => {
  const buffer = noise(3.4, 2);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const left = 1 - i / data.length;
      low += ((data[i] ?? 0) - low) * (0.5 * left * left + 0.04);
      data[i] = low * Math.pow(left, 3.2) * Math.min(1, i / (RATE * 0.012));
    }
  }
  return buffer;
});

const strings = new Map();

/** Karplus-Strong: a burst of noise goes round a loop as long as one wave and loses its edge. `edge` 0 soft .. 1 bright. */
export function pluckedString(midi, edge) {
  const key = `${midi} ${edge}`;
  const known = strings.get(key);
  if (known) return known;
  const wanted = hertz(midi);
  const period = Math.round(RATE / wanted);
  const buffer = new AudioBuffer({ length: Math.ceil(RATE * 3.4), sampleRate: RATE });
  const data = buffer.getChannelData(0);
  let [low, mean] = [0, 0];
  for (let i = 0; i < period; i++) {
    low += (Math.random() * 2 - 1 - low) * edge;
    data[i] = low;
    mean += low / period;
  }
  let most = 0.0001;
  for (let i = 0; i < period; i++) most = Math.max(most, Math.abs((data[i] = (data[i] ?? 0) - mean)));
  for (let i = 0; i < period; i++) data[i] = ((data[i] ?? 0) / most) * 0.5; // every string as loud as the others
  const keep = Math.pow(0.001, 1 / (wanted * (midi > 76 ? 2.2 : 3.2)));
  for (let i = period; i < data.length; i++) data[i] = keep * 0.5 * ((data[i - period] ?? 0) + (data[i - period - 1] ?? 0));
  // The loop is a whole number of samples and half a one from the averaging
  const made = { buffer, rate: wanted / (RATE / (period + 0.5)) };
  strings.set(key, made);
  return made;
}
