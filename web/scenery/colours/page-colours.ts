// The page's colours in a scenery (plan 13 §4). A pack names a few (PageColours in scenery.ts); every token of public/styles/tokens.css
// that carries the look is worked out from them: its hue and strength become the pack's, its luminance stays, so every text keeps
// the contrast the design was checked with. What a colour MEANS stays as it is: warning, error, running. Pure.
import type { PageColours, Scenery } from '../scenery.ts';
import { luminance, toLch, withLuminance } from './colour-space.ts';

export type Tokens = Readonly<Record<string, string>>;
type Side = 'light' | 'dark';

/** The colours of tokens.css (a test keeps the two the same). */
export const BASE: Readonly<Record<Side, Tokens>> = {
  light: {
    bg: '#cfe4e3',
    p1: '#fafdfb',
    p2: '#e7f2f0',
    p3: '#d5e8e6',
    field: '#ffffff',
    raise: '#ffffff',
    line: '#dbe9e6',
    line2: '#aac8c5',
    track: '#cfe1de',
    ink: '#0e2b33',
    mut: '#47666b',
    'seg-on': '#fafdfb',
    'side-track': '#b2d0ce',
    'side-hover': '#bfdad8',
    acc: '#0b6470',
    'acc-t': '#0a5b66',
    acc2: '#c8452f',
    c2: '#6fa3a5',
    lamp: '#ffc46b',
    warn: '#8a5600',
    bad: '#b3332a',
    run: '#1d8064',
    'on-acc': '#ffffff',
  },
  dark: {
    bg: '#071a26',
    p1: '#0f2735',
    p2: '#173443',
    p3: '#204354',
    field: '#0a202c',
    raise: '#163140',
    line: '#1c3a49',
    line2: '#3a6072',
    track: '#1f3f4e',
    ink: '#e9f3f2',
    mut: '#9dbcc2',
    'seg-on': '#315a6c',
    'side-track': '#1f3f4e',
    'side-hover': '#173443',
    acc: '#ffc46b',
    'acc-t': '#ffcd80',
    acc2: '#ff8a66',
    c2: '#4f8c98',
    lamp: '#ffc46b',
    warn: '#ffb648',
    bad: '#ff8d7c',
    run: '#6fd0ab',
    'on-acc': '#2b1a00',
  },
};

const GROUND = [
  'bg',
  'p1',
  'p2',
  'p3',
  'field',
  'raise',
  'line',
  'line2',
  'track',
  'ink',
  'mut',
  'seg-on',
  'side-track',
  'side-hover',
] as const;
/** Ink and quiet text take a hint of the hue, never more: they are read. */
const QUIET: ReadonlySet<string> = new Set(['ink', 'mut']);
const QUIET_MOST = 0.045;

const recolour = (base: string, seed: string, strength = toLch(seed).c): string => {
  const from = parseInt(base.slice(1), 16);
  if (from === 0xffffff) return base;
  return withLuminance(strength, toLch(seed).h, luminance(base));
};

function tokensOf(base: Tokens, { tint, accent, mark, data = accent, lamp }: PageColours): Tokens {
  const of = (name: string): string => base[name] as string;
  const reach = toLch(tint).c / toLch(of('bg')).c; // how much stronger than the sea green the ground may be
  const ground = GROUND.map((name) => {
    const own = toLch(of(name)).c * reach;
    return [name, recolour(of(name), tint, QUIET.has(name) ? Math.min(own, QUIET_MOST) : own)] as const;
  });
  return {
    ...Object.fromEntries(ground),
    acc: recolour(of('acc'), accent),
    'acc-t': recolour(of('acc-t'), accent),
    data: recolour(of('acc'), data),
    c2: recolour(of('c2'), data, Math.max(0.05, toLch(data).c * 0.55)),
    acc2: recolour(of('acc2'), mark),
    ...(lamp ? { lamp: recolour(of('lamp'), lamp) } : {}),
  };
}

/** Both sides at once: light / dark is the page's own switch (data-theme). */
export const pageColours = ({ page }: Pick<Scenery, 'page'>): Readonly<Record<Side, Tokens>> => ({
  light: tokensOf(BASE.light, page.light),
  dark: tokensOf(BASE.dark, page.dark),
});

/** The colours without a scenery, for the same names. */
export const plainColours = (): Readonly<Record<Side, Tokens>> => ({
  light: { ...BASE.light, data: BASE.light['acc'] as string },
  dark: { ...BASE.dark, data: BASE.dark['acc'] as string },
});
