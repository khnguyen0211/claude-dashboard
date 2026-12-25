// What ears cannot check for you when you cannot listen: how loud a piece is, whether it clips, how long it takes to prepare.
import { Segments } from './segments.js';

const decibels = (power) => 10 * Math.log10(power + 1e-12);

export async function measure(score) {
  const segments = new Segments(score);
  const began = performance.now();
  await segments.at(0);
  const firstReady = performance.now() - began;
  const all = [];
  for (let i = 0; i < segments.count; i++) all.push(await segments.at(i)); // one by one: all at once can bring the tab down
  const step = Math.round(segments.seconds * all[0].sampleRate);
  const sum = new Float32Array(step * all.length + all[0].length);
  all.forEach((buffer, i) => buffer.getChannelData(0).forEach((v, k) => (sum[i * step + k] += v)));
  let [power, peak] = [0, 0];
  for (const v of sum) {
    power += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  return {
    seconds: Math.round(segments.seconds * all.length),
    meanDb: +decibels(power / sum.length).toFixed(1),
    peak: +peak.toFixed(2),
    firstReadyMs: Math.round(firstReady),
    megabytes: Math.round(all.reduce((size, b) => size + b.length * b.numberOfChannels * 4, 0) / 1e6),
  };
}
