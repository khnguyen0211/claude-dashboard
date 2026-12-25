// The colours of the sky and the sea at every hour (plan 12): one table for the light theme (clear air), one for the dark theme (the
// same hour in deep evening tones, always dark enough for white text). Between two rows the colours are mixed; the table goes
// round midnight. Pure: unit-tested in Node (test/unit/web/lighthouse-palette.test.ts).
import type { Theme } from '../../shared/appearance-modes.ts';

export interface SkyColours {
  /** Top of the sky, horizon, light of the sun or the moon, deep water: "#rrggbb". */
  readonly top: string;
  readonly low: string;
  readonly glow: string;
  readonly sea: string;
  /** Height of the sun / moon over the horizon, and how much of the night there is (stars, lit windows): 0..1. */
  readonly sun: number;
  readonly night: number;
}

type Row = readonly [hour: number, colours: SkyColours];

// prettier-ignore
const LIGHT: readonly Row[] = [
  [0, { top: '#12264f', low: '#3a5f86', glow: '#7f9fc4', sea: '#0d3550', sun: 0.3, night: 1 }],
  [5, { top: '#33508a', low: '#e39a86', glow: '#ff9f7a', sea: '#1c4a62', sun: 0.1, night: 0.5 }],
  [7, { top: '#6fb0cf', low: '#ffdcb6', glow: '#ffc58a', sea: '#1c6c7c', sun: 0.18, night: 0 }],
  [10, { top: '#4fadd0', low: '#cfeef0', glow: '#fff2d2', sea: '#107c86', sun: 0.55, night: 0 }],
  [15, { top: '#4fa9c9', low: '#d3eeee', glow: '#ffeac0', sea: '#0f7a80', sun: 0.42, night: 0 }],
  [17, { top: '#4c86b0', low: '#ffc79a', glow: '#ff9a5c', sea: '#1d5f74', sun: 0.16, night: 0 }],
  [18.6, { top: '#2f4a86', low: '#f08a72', glow: '#ff7a55', sea: '#1e4460', sun: 0.07, night: 0.35 }],
  [20.5, { top: '#14285a', low: '#48618f', glow: '#7f93c4', sea: '#0f3350', sun: 0.3, night: 1 }],
];

// prettier-ignore
const DARK: readonly Row[] = [
  [0, { top: '#050b1f', low: '#12304a', glow: '#4d79a8', sea: '#04202e', sun: 0.32, night: 1 }],
  [5, { top: '#101c46', low: '#a5524f', glow: '#e0674c', sea: '#0a2a3b', sun: 0.08, night: 0.7 }],
  [7, { top: '#133456', low: '#8f6660', glow: '#d07c50', sea: '#0c3c4b', sun: 0.13, night: 0.15 }],
  [11, { top: '#08304c', low: '#2f7181', glow: '#7f8a72', sea: '#05323d', sun: 0.36, night: 0 }],
  [15, { top: '#0a2746', low: '#5c5a70', glow: '#c06a48', sea: '#052d3b', sun: 0.13, night: 0 }],
  [17, { top: '#0f1c48', low: '#8c4552', glow: '#e0603a', sea: '#0a2538', sun: 0.07, night: 0.2 }],
  [18.6, { top: '#0c1a40', low: '#9a4353', glow: '#e4573f', sea: '#08243a', sun: 0.05, night: 0.6 }],
  [20.5, { top: '#060d26', low: '#1a3457', glow: '#5a7fb5', sea: '#041d2c', sun: 0.3, night: 1 }],
];

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mix(a: string, b: string, f: number): string {
  const to = channels(b);
  return `#${channels(a)
    .map((v, i) =>
      Math.round(v + ((to[i] ?? v) - v) * f)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** The colours at `hour` (0..24, fractions included). */
export function skyAt(theme: Theme, hour: number): SkyColours {
  const table = theme === 'dark' ? DARK : LIGHT;
  const next = table.findIndex(([h]) => h > hour);
  const to = table[next < 0 ? 0 : next] as Row;
  const from = table[(next < 0 ? table.length : next || table.length) - 1] as Row;
  const f = ((hour - from[0] + 24) % 24) / ((to[0] - from[0] + 24) % 24 || 24);
  const [a, b] = [from[1], to[1]];
  return {
    top: mix(a.top, b.top, f),
    low: mix(a.low, b.low, f),
    glow: mix(a.glow, b.glow, f),
    sea: mix(a.sea, b.sea, f),
    sun: a.sun + (b.sun - a.sun) * f,
    night: a.night + (b.night - a.night) * f,
  };
}

/** "#rrggbb" as the linear light the shader calculates with. */
export const linear = (hex: string): number[] => channels(hex).map((v) => Math.pow(v / 255, 2.2));

/** How bright a colour is, 0..1 in linear light. */
export function brightness(hex: string): number {
  const [r = 0, g = 0, b = 0] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
