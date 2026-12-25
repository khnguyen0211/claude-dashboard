// The shader's values for one moment (plan 12): where the camera looks, the colours of the hour and the scenery, how lit the lamp is,
// where the beam points. Pure: everything it needs is passed in.
import type { Theme } from '../../shared/appearance-modes.ts';
import type { Uniforms } from './gl-parts.ts';
import { linear, skyAt } from './lighthouse-palette.ts';
import { lookUniforms, scenerySky, type FullLook } from './scenery-look.ts';
import { glide, type SceneValues } from './scene-timeline.ts';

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

interface Camera {
  readonly shift: number;
  readonly zoom: number;
  readonly tilt: number;
}

/** The tower stays right of the text; on a tall screen the camera steps back; lit, it looks lower. */
function cameraOf({ view, aspect, values }: SceneMoment): Camera {
  if (view === 'band') return { shift: 0.2, zoom: 0.94, tilt: 0.09 };
  const down = 0.1 * glide(values.open);
  return aspect > 1.15 ? { shift: aspect * 0.225, zoom: 1.36, tilt: 0.12 - down } : { shift: 0.02, zoom: 1.62, tilt: 0.12 - down * 0.2 };
}

/** How high the sea reaches, 0..1 from the bottom. */
export function horizonOf(moment: SceneMoment): number {
  const { zoom, tilt } = cameraOf(moment);
  return 0.5 - tilt / zoom;
}

export function sceneUniforms(moment: SceneMoment): Uniforms {
  const { theme, look, values } = moment;
  const { open, beat, hour } = values;
  const sky = scenerySky(skyAt(theme, hour), look, theme);
  const { shift, zoom, tilt } = cameraOf(moment);
  const sun = [-0.15 + 0.04 * Math.sin(hour), sky.sun, -0.86];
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
    ...lookUniforms(look, theme === 'dark' ? 1 : sky.night),
  };
}
