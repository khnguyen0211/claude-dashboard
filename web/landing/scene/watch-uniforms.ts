// The shader's values for one frame of the landing page (plan 17): the camera of its stand, the colours of the hour and the season, how lit
// the lamp is and where its beam points. Colours are the app's (web/admin/scene/). Pure: tested in Node.
import { linear, skyAt } from '../../admin/scene/lighthouse-palette.ts';
import { lookUniforms, scenerySky, type FullLook } from '../../admin/scene/scenery-look.ts';
import type { Uniforms } from '../../admin/scene/uniforms.ts';
import type { Theme } from '../../shared/appearance-modes.ts';
import type { Stand } from './stands.ts';

/** On a tall picture the whole island is fitted between its sides, the shore at one height, the roof no higher than another (0..1 from the bottom). */
export interface TallFit {
  readonly shore: number;
  readonly roof: number;
}

export interface WatchMoment {
  readonly stand: Stand;
  readonly aspect: number;
  readonly tall?: TallFit | undefined;
  readonly theme: Theme;
  readonly look: FullLook;
}

/** The depth of the shader's ray, and the island at the water: its two ends and the shore in front (web/admin/scene/lighthouse-shader.ts). */
const LENS = 1.72;
type Point = readonly [x: number, y: number, z: number];
const ENDS: readonly Point[] = [
  [-3.9, 0, 0.7],
  [4.4, 0, 0.4],
];
const FRONT: Point = [0, 0, 2.1];
const ROOF: Point = [0, 6.115, 0];
/** Of the width, so much is the island on a tall picture. */
const FILLS = 0.96;
const TALL_BELOW = 0.95;
/** The wide stands are drawn for this shape; a wider picture moves the tower further aside. */
const DRAWN_FOR = 1.6;

const SUN = { away: 0.86, aside: -0.15, disc: 0.07 };

interface Camera {
  readonly shift: number;
  readonly zoom: number;
  readonly tilt: number;
}

/** A point as the lens sees it, before zoom, shift and tilt. */
function seen(stand: Stand, [x, y, z]: Point): readonly [aside: number, up: number] {
  const [c, s] = [Math.cos(stand.pan), Math.sin(stand.pan)];
  const [dx, dz] = [x - stand.x, z - stand.z];
  const away = -(s * dx + c * dz);
  return [((c * dx - s * dz) / away) * LENS, ((y - stand.y) / away) * LENS];
}

export function cameraOf({ stand, aspect, tall }: Pick<WatchMoment, 'stand' | 'aspect' | 'tall'>): Camera {
  if (!tall || aspect >= TALL_BELOW) return { shift: stand.shift * Math.min(1.35, aspect / DRAWN_FOR), zoom: stand.zoom, tilt: stand.tilt };
  const [left = 0, right = 0] = ENDS.map((end) => seen(stand, end)[0]);
  const [[, shore], [, roof]] = [seen(stand, FRONT), seen(stand, ROOF)];
  const zoom = Math.max(stand.zoom, (right - left) / (aspect * FILLS), (roof - shore) / (tall.roof - tall.shore));
  return { shift: -(left + right) / 2 / zoom, zoom, tilt: shore - (tall.shore - 0.5) * zoom };
}

/** Where a point of the scene is in the picture: 0..1 from the left and from the bottom. */
export function placeInFrame(moment: Pick<WatchMoment, 'stand' | 'aspect' | 'tall'>, point: Point): readonly [number, number] {
  const { shift, zoom, tilt } = cameraOf(moment);
  const [aside, up] = seen(moment.stand, point);
  return [0.5 + (aside / zoom + shift) / moment.aspect, 0.5 + (up - tilt) / zoom];
}

/** How high the sea reaches, 0..1 from the bottom. */
export function horizonOf(moment: Pick<WatchMoment, 'stand' | 'aspect' | 'tall'>): number {
  const { zoom, tilt } = cameraOf(moment);
  return 0.5 - tilt / zoom;
}

/** The top of the sun's or the moon's disc in the picture, 0..1 from the bottom, for a disc at height `up`. */
const topOf = (up: number, size: number, { zoom, tilt }: Camera): number => 0.5 + ((up / SUN.away) * LENS - tilt + SUN.disc * size) / zoom;

/** The highest a disc of this size stands with a little sky above it. */
const highest = (size: number, { zoom, tilt }: Camera): number => ((0.44 * zoom + tilt - SUN.disc * size) / LENS) * SUN.away;

export function watchUniforms(moment: WatchMoment): Uniforms & { readonly discTop: number } {
  const { stand, theme, look } = moment;
  const camera = cameraOf(moment);
  const dark = theme === 'dark';
  const hour = ((stand.hour % 24) + 24) % 24;
  const sky = scenerySky(skyAt(theme, hour), look, theme);
  const worn = lookUniforms(look, dark ? 1 : sky.night);
  const disc = Number(worn['uDisc']);
  // By day the sun may stand above the picture; at night the whole disc is in it
  const up = sky.night > 0.3 || dark ? Math.min(sky.sun, highest(disc, camera)) : sky.sun;
  const far = Math.hypot(SUN.aside, up, SUN.away);
  return {
    uTop: linear(sky.top),
    uLow: linear(sky.low),
    uGlow: linear(sky.glow),
    uSea: linear(sky.sea),
    uNight: sky.night,
    uRock: linear(dark ? '#5a5f66' : '#8b8478'),
    uBand: linear('#c8452f'),
    uWarm: linear('#ffc877'),
    uSunDir: [SUN.aside / far, up / far, -SUN.away / far],
    uLamp: Math.min(1, stand.open * 4) * (dark ? 1 : 0.55 + 0.45 * sky.night),
    uYaw: Math.PI + 0.78 + stand.turn * Math.PI * 2,
    uHour: hour,
    uIntro: 1,
    uShift: camera.shift,
    uZoom: camera.zoom,
    uTilt: camera.tilt,
    uEye: [stand.x, stand.y, stand.z],
    uPan: stand.pan,
    ...worn,
    discTop: topOf(up, disc, camera),
  };
}
