# Shader cookbook

Contents: [Shapes](#shapes) · [Materials](#materials) · [Light](#light) · [Sky](#sky) · [Water](#water) · [Camera and text](#camera-and-text) · [Moments](#moments) · [Seasons](#seasons-and-variants) · [Faults](#faults-and-their-causes)

## Shapes

`map(p)` returns `(distance, material)`. A distance field may be a little too small, never too large: too large and rays jump through the
object. After squeezing, bending or adding noise multiply the result by 0.6-0.9.

| Want | Write |
|---|---|
| Move | `shape(p - vec3(x, y, z))` |
| Ball squashed to an ellipsoid | `(length(p / r) - 1.) * smallest_r` |
| Tower, mast, trunk | `cone(p, height, r_bottom, r_top)` |
| House, crate, wall | `box(p, half_size)`; subtract a little for round edges |
| Rock, hill, crown of a tree | two or three balls with `melt(a, b, .4)`, then subtract noise |
| Cut a flat side | `max(shape, dot(p, normal) - offset)` |
| Hollow, thin sheet, sail | `abs(shape) - thickness` |
| Rail, ring | `max(abs(length(p.xz) - R) - t, abs(p.y - h) - t)` |
| Many of the same | `p.x = mod(p.x, s) - .5 * s` before the shape |

Keep `BOX_MIN`, `BOX_MAX` tight round everything: it is the largest saving there is.

Expensive detail (leaves) only when near: if the point is further than .3 from a ball round the crown, return the ball's distance.

## Materials

`paint()` gets the point and the normal, so patterns need no textures: bands `step(.5, fract(p.y / 1.48))`, planks `fract(p.z * 6.)`, windows as
boxes in local coordinates, moss or snow where the normal looks up `smoothstep(.55, .85, n.y)`. Write colours in linear light
(`pow(srgb / 255, 2.2)`): `#c8452f` is `vec3(.58, .06, .028)`. Things that give light go into `shines`.

## Light

Four parts, added: the sky from all sides (mix of horizon and zenith colour by `n.y`), the sun with a soft shadow, darker corners where two
things meet, and a rim of the sky's colour at the edges. Use the sky's own colours for all of them: that is what puts an object *into* the
scene. Compress bright parts at the end instead of clamping, then gamma, then a little noise against banding.

## Sky

A table of a few hours with four colours each (zenith, horizon, light, deep water) plus sun height and amount of night, mixed in between and
round midnight. The dark theme has its own table: evening tones that always keep white text readable, also at noon. Clouds are stretched noise;
stars are random cells of a grid with a small dot inside, hidden by clouds.

## Water

1. Ray meets the plane y = 0 at `far = -ro.y / rd.y`.
2. Height from two noise layers; normal from two more samples, weaker with distance.
3. Reflect, keep the reflected ray above the water, march the box again, else take the sky without its disc.
4. `mirror = .03 + .97 * pow(1 - dot(n, -rd), 4.2)`; mix deep colour and mirrored colour.
5. Add highlights, the lamp's light, foam where the object's distance at water level is near zero.
6. Fade to the horizon colour with distance.

Calmer or stormier: the factors `.17` and `.2` of the normal, and the speeds in `engine/sea-drift.js`. Keep speeds low beside text.

## Camera and text

`uShift` moves the object aside, `uZoom` steps back, `uTilt` moves the horizon. Two settings, wide and tall, chosen by the aspect of the element.
For the ink: draw the canvas into a 32 x 18 2D canvas, average the linear brightness of the cells behind the text, above about 0.2 use dark ink.

## Moments

Values with a target (`open`, `beat`, `hour`) and one timeline that moves each of them once with a slow start and end. While one moves the whole
picture is drawn with fewer pixels, at rest it is drawn once with many. With reduced motion or a hidden tab the value is at its target at once.
Never start a second loop for a second effect.

## Seasons and variants

Give the shader values, not cases: `uSnow` 0..1 for everything that looks up, leaf and grass colours, four colours for a string of lights, moon
size, a tint of the sky. Two looks are then mixed number by number, and one season turns into the next in two seconds. When one side has no
tree at all, take the colour from the other side and let only the amount grow, or it fades in out of black.

## Faults and their causes

| You see | Cause |
|---|---|
| Holes, noisy edges | Distance too large after noise or bending: multiply by .7 |
| First picture takes seconds on Windows | Too many call sites of `map` / `shade` / `sky`, long loops nested in branches |
| Tab freezes at start | The program's state was read before the background compile was done |
| Horizon flickers | Ripples not calmed with distance |
| Water slides like a carpet | One noise layer, or both in the same direction |
| Blocky water after hours | Offset grows without end |
| Dark flash at opening | Fallback colour differs from the first picture |
| Text unreadable at some hour | Ink fixed instead of measured |
| Rings in the sky | No noise added before 8 bits |
| Water jumps after switching tabs | Time taken from the clock; add capped steps instead |
