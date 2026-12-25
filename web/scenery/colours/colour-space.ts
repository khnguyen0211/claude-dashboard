// Colour arithmetic for the page's colours of a scenery (plan 13 §4): OKLCH, where hue and strength can change on their own, and the
// luminance that WCAG contrast is measured with. Pure: test/unit/web/page-colours.test.ts.
type Rgb = readonly [number, number, number];

export interface Lch {
  /** 0 black .. 1 white. */
  readonly l: number;
  /** Strength: 0 grey .. about .3. */
  readonly c: number;
  /** Radians. */
  readonly h: number;
}

const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toEncoded = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const linearOf = (hex: string): Rgb => [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255)) as unknown as Rgb;

/** Relative luminance, 0..1 (WCAG 2). */
export function luminance(hex: string): number {
  const [r, g, b] = linearOf(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function toLab(hex: string): Rgb {
  const [r, g, b] = linearOf(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function toLch(hex: string): Lch {
  const [l, a, b] = toLab(hex);
  return { l, c: Math.hypot(a, b), h: Math.atan2(b, a) };
}

/** How different two colours look (OKLab distance): .02 is barely seen, .1 is clearly another colour. */
export const distance = (x: string, y: string): number => Math.hypot(...toLab(x).map((v, i) => v - (toLab(y)[i] ?? 0)));

function linearRgb({ l, c, h }: Lch): Rgb {
  const [a, b] = [c * Math.cos(h), c * Math.sin(h)];
  const x = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
  const y = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
  const z = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
}

const hexOf = (rgb: Rgb): string =>
  `#${rgb
    .map((v) =>
      Math.round(toEncoded(Math.min(1, Math.max(0, v))) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** The lightness at which this hue and strength has the luminance asked for. */
function atLuminance(c: number, h: number, wanted: number): Rgb {
  let [low, high] = [0, 1];
  let rgb: Rgb = [0, 0, 0];
  for (let i = 0; i < 24; i++) {
    const l = (low + high) / 2;
    rgb = linearRgb({ l, c, h });
    if (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] < wanted) low = l;
    else high = l;
  }
  return rgb;
}

/**
 * The colour of this hue, as strong as `c` where the screen can show it, with exactly this luminance: whatever reads well on or
 * under the colour it replaces reads just as well now.
 */
export function withLuminance(c: number, h: number, wanted: number): string {
  for (let strength = c; strength > 0.002; strength *= 0.94) {
    const rgb = atLuminance(strength, h, wanted);
    if (rgb.every((v) => v >= -0.0005 && v <= 1.0005)) return hexOf(rgb);
  }
  return hexOf([wanted, wanted, wanted]);
}
