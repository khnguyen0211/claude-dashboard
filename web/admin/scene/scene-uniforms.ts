// The shader's values for one moment (plan 12): where the camera looks, the colours of the hour and the scenery, how lit the lamp is,
// where the beam points. Pure: everything it needs is passed in.
import type { Theme } from '../../shared/appearance-modes.ts';
import { linear, skyAt } from './lighthouse-palette.ts';
import { lookUniforms, scenerySky, type FullLook } from './scenery-look.ts';
import { glide, type SceneValues } from './scene-values.ts';
import type { Uniforms } from './uniforms.ts';

export interface SceneMoment {
  /** "page" = the home page, "band" = beside the account in use. */
  readonly view: string;
  readonly aspect: number;
  readonly theme: Theme;
  /** The scenery's, or one on its way to the next (scenery-look.ts). */
  readonly look: FullLook;
  readonly values: Readonly<SceneValues>;
}

const TAU = Math.PI * 2;

/** What the framing depends on. */
export interface Shot extends Pick<SceneMoment, 'view' | 'aspect'> {
  /** How far the lamp has been lit, 0..1. */
  readonly open: number;
}
const shotOf = ({ view, aspect, values }: SceneMoment): Shot => ({ view, aspect, open: values.open });

/** The eye and the lens of the shader's main(): ro, and the depth of rd. */
const EYE = { up: 1.75, away: 12.5 };
const LENS = 1.72;

interface Camera {
  readonly shift: number;
  readonly zoom: number;
  readonly tilt: number;
}

/** The tower stays right of the text; on a tall screen the camera steps back; lit, it looks lower. */
function cameraOf({ view, aspect, open }: Shot): Camera {
  // The whole island in a low strip: the roof at 94% of its height, the shore at 8% (test/unit/web/lighthouse-frame.test.ts)
  if (view === 'band') return { shift: 0.2, zoom: 1.03, tilt: 0.147 };
  const down = 0.1 * glide(open);
  return aspect > 1.15 ? { shift: aspect * 0.225, zoom: 1.36, tilt: 0.12 - down } : { shift: 0.02, zoom: 1.62, tilt: 0.12 - down * 0.2 };
}

/** Where a point of the scene is in the picture, 0..1 from the bottom: `up` = above the water, `forward` = nearer than the tower. */
export function heightInFrame(shot: Shot, { up, forward }: { readonly up: number; readonly forward: number }): number {
  const { zoom, tilt } = cameraOf(shot);
  return 0.5 + (((up - EYE.up) / (EYE.away - forward)) * LENS - tilt) / zoom;
}

/** How high the sea reaches, 0..1 from the bottom. */
export function horizonOf(moment: SceneMoment): number {
  const { zoom, tilt } = cameraOf(shotOf(moment));
  return 0.5 - tilt / zoom;
}

/** The sun and the moon: their distance in uSunDir, and the radius of a disc of size 1 in the picture (times 1 / zoom). */
const SUN_AWAY = 0.86;
const DISC = 0.07;

/** The highest a disc of this size stands with a little sky above it. */
const highestDisc = ({ zoom, tilt }: Pick<Camera, 'zoom' | 'tilt'>, size: number): number =>
  (((0.47 - (DISC * size) / zoom) * zoom + tilt) / LENS) * SUN_AWAY;

export function sceneUniforms(moment: SceneMoment): Uniforms {
  const { theme, look, values } = moment;
  const { open, beat, hour } = values;
  const sky = scenerySky(skyAt(theme, hour), look, theme);
  const { shift, zoom, tilt } = cameraOf(shotOf(moment));
  const worn = lookUniforms(look, theme === 'dark' ? 1 : sky.night);
  // By day the sun may stand above the picture; in the evening and at night the whole disc is in it, never cut by the edge
  const whole = Math.min(sky.sun, highestDisc({ zoom, tilt }, Number(worn['uDisc'])));
  const height = sky.sun + (whole - sky.sun) * (theme === 'dark' ? 1 : sky.night);
  const sun = [-0.15 + 0.04 * Math.sin(hour), height, -SUN_AWAY];
  const far = Math.hypot(...sun);
  const turns = glide(open) - 1 + (beat < 1 ? glide(beat) - 1 : 0);
  return {
    uTop: linear(sky.top),
    uLow: linear(sky.low),
    uGlow: linear(sky.glow),
    uSea: linear(sky.sea),
    uNight: sky.night,
    uRock: linear(theme === 'dark' ? '#5a5f66' : '#8b8478'),
    uBand: linear('#c8452f'),
    uWarm: linear('#ffc877'),
    uSunDir: sun.map((v) => v / far),
    uLamp: Math.min(1, open * 6) * (theme === 'dark' ? 1 : 0.55 + 0.45 * sky.night),
    uYaw: Math.PI + 0.78 + turns * TAU,
    uHour: hour,
    uIntro: 1,
    uShift: shift,
    uZoom: zoom,
    uTilt: tilt,
    ...worn,
  };
}
