// The shader's values for one frame of the landing page (plan 17): the camera of its stand, the colours of the hour and the season, how lit
// the lamp is and where its beam points. Colours are the app's (web/admin/scene/). Pure: tested in Node.
import { linear, skyAt } from '../../admin/scene/lighthouse-palette.ts';
import { lookUniforms, scenerySky, type FullLook } from '../../admin/scene/scenery-look.ts';
import type { Uniforms } from '../../admin/scene/uniforms.ts';
import type { Theme } from '../../shared/appearance-modes.ts';
import type { Stand } from './stands.ts';

/**
 * The part of a picture that is free of words, keys and cards, measured from the page (web/landing/rooms.ts): the tower and the island
 * always stand whole in it. In shares of the height, from the top and from the bottom.
 */
export interface Room {
  readonly top: number;
  readonly bottom: number;
  /** Words above the island (a narrow window) instead of beside it. */
  readonly centred: boolean;
}

export interface WatchMoment {
  readonly stand: Stand;
  readonly aspect: number;
  readonly room?: Room | undefined;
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
/** Of the width, so much is the island when it stands under the words; beside them, this far its right end may go. */
const FILLS = 0.96;
const RIGHT_END = 0.985;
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

/** The stand's own view, stepped back and moved up or down only as far as the room asks for. */
export function cameraOf({ stand, aspect, room }: Pick<WatchMoment, 'stand' | 'aspect' | 'room'>): Camera {
  const aside = stand.shift * Math.min(1.35, aspect / DRAWN_FOR);
  if (!room) return { shift: aside, zoom: stand.zoom, tilt: stand.tilt };
  const [left = 0, right = 0] = ENDS.map((end) => seen(stand, end)[0]);
  const [[, shore], [, roof]] = [seen(stand, FRONT), seen(stand, ROOF)];
  const wide = room.centred ? (right - left) / (aspect * FILLS) : right / ((RIGHT_END - 0.5) * aspect - aside);
  const zoom = Math.max(stand.zoom, wide, (roof - shore) / (1 - room.top - room.bottom));
  const [roofFits, shoreFits] = [roof - (0.5 - room.top) * zoom, shore + (0.5 - room.bottom) * zoom];
  if (room.centred) return { shift: -(left + right) / 2 / zoom, zoom, tilt: shoreFits };
  return { shift: aside, zoom, tilt: Math.min(shoreFits, Math.max(roofFits, stand.tilt)) };
}

/** Where a point of the scene is in the picture: 0..1 from the left and from the bottom. */
export function placeInFrame(moment: Pick<WatchMoment, 'stand' | 'aspect' | 'room'>, point: Point): readonly [number, number] {
  const { shift, zoom, tilt } = cameraOf(moment);
  const [aside, up] = seen(moment.stand, point);
  return [0.5 + (aside / zoom + shift) / moment.aspect, 0.5 + (up - tilt) / zoom];
}

/** How high the sea reaches, 0..1 from the bottom. */
export function horizonOf(moment: Pick<WatchMoment, 'stand' | 'aspect' | 'room'>): number {
  const { zoom, tilt } = cameraOf(moment);
  return 0.5 - tilt / zoom;
}

/** The top of the sun's or the moon's disc in the picture, 0..1 from the bottom, for a disc at height `up`. */
const topOf = (up: number, size: number, { zoom, tilt }: Camera): number => 0.5 + ((up / SUN.away) * LENS - tilt + SUN.disc * size) / zoom;

/** The left and right side of the disc, 0..1 of the width. */
function sidesOf(stand: Stand, aspect: number, size: number, { zoom, shift }: Camera): readonly [number, number] {
  const [aside] = seen({ ...stand, x: 0, y: 0, z: 0 }, [SUN.aside, 0, -SUN.away]);
  const [middle, half] = [0.5 + (aside / zoom + shift) / aspect, (SUN.disc * size) / zoom / aspect];
  return [middle - half, middle + half];
}

/** The highest a disc of this size stands with a little sky above it, and never behind the bar or the words. */
const highest = (size: number, { zoom, tilt }: Camera, room?: Room): number =>
  ((Math.min(0.44, 0.5 - (room?.top ?? 0)) * zoom + tilt - SUN.disc * size) / LENS) * SUN.away;

export function watchUniforms(moment: WatchMoment): Uniforms & { readonly discTop: number; readonly discSides: readonly [number, number] } {
  const { stand, theme, look } = moment;
  const camera = cameraOf(moment);
  const dark = theme === 'dark';
  const hour = ((stand.hour % 24) + 24) % 24;
  const sky = scenerySky(skyAt(theme, hour), look, theme);
  const worn = lookUniforms(look, dark ? 1 : sky.night);
  const disc = Number(worn['uDisc']);
  // The sun and the moon stand whole in the picture, whatever the hour
  const up = Math.min(sky.sun, highest(disc, camera, moment.room));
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
    discSides: sidesOf(stand, moment.aspect, disc, camera),
  };
}
