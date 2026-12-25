// What the scene shows while the graphics card gets ready (about a second, plan 12): the picture this browser drew last time, when
// it was about the same hour, else a plain sky and sea in the colours of this hour. Never another colour than the picture
// that follows: a fixed dark sea there read as a flash. Only the drawing is kept (localStorage), nothing about the owner.
import type { Theme } from '../../shared/appearance-modes.ts';
import { brightness, skyAt } from './lighthouse-palette.ts';
import { horizonOf, type SceneMoment } from './scene-uniforms.ts';
import { scenerySky } from './scenery-look.ts';

const WIDTH = 960;
const SAME_HOURS = 1.5;
/** Mean brightness (linear light) from which dark ink reads better than white. */
export const BRIGHT = 0.2;

export type Tone = 'bright' | 'dark';

interface Kept {
  readonly hour: number;
  readonly scenery: string;
  readonly image: string;
}

/** Another number after a change of the camera: a kept picture with the old framing would jump. */
const key = (view: string, theme: Theme): string => `scene.v2.${view}.${theme}`;

/** The CSS background and the ink of the text on it. */
export function firstPicture(moment: SceneMoment, scenery: string): { readonly background: string; readonly tone: Tone } {
  const { view, theme, look, values } = moment;
  const { hour } = values;
  const sky = scenerySky(skyAt(theme, hour), look, theme);
  const tone = (brightness(sky.top) + brightness(sky.low)) / 2 > BRIGHT ? 'bright' : 'dark';
  try {
    const kept = JSON.parse(localStorage.getItem(key(view, theme)) ?? 'null') as Kept | null;
    const apart = kept ? Math.abs(kept.hour - hour) : 24;
    if (
      kept &&
      kept.scenery === scenery &&
      Math.min(apart, 24 - apart) < SAME_HOURS &&
      /^data:image\/jpeg;base64,[\w+/=]+$/.test(kept.image)
    )
      return { background: `url("${kept.image}") center / cover`, tone };
  } catch {
    // blocked or unreadable storage: the plain one
  }
  const sea = (share: number) => `color-mix(in srgb, ${sky.sea} ${share}%, ${sky.low})`;
  const line = `${((1 - horizonOf(moment)) * 100).toFixed(1)}%`;
  return { background: `linear-gradient(${sky.top}, ${sky.low} ${line}, ${sea(12)} ${line}, ${sea(62)})`, tone };
}

/** Keeps the first finished picture for the next visit. */
export function keepPicture({ view, theme, values }: SceneMoment, scenery: string, canvas: HTMLCanvasElement): void {
  const small = document.createElement('canvas');
  small.width = Math.min(WIDTH, canvas.width);
  small.height = Math.max(1, Math.round((small.width * canvas.height) / canvas.width));
  try {
    small.getContext('2d')?.drawImage(canvas, 0, 0, small.width, small.height);
    localStorage.setItem(
      key(view, theme),
      JSON.stringify({ hour: values.hour, scenery, image: small.toDataURL('image/jpeg', 0.8) } satisfies Kept),
    );
  } catch {
    // full or blocked storage: the next visit starts with the plain one
  }
}
