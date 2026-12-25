---
name: living-webgl-scene
description: Builds a realistic moving 3D scene as part of a web UI without any library or model file - an animated sea with mirrored light, a sky that follows the real hour, sun, moon, stars, and one solid object (lighthouse, boat, house, tree, mountain) ray-marched in a WebGL fragment shader, cheap enough to run behind a real app. Use whenever the user wants moving water, waves, "sóng biển", an ocean, a 3D background, a living or cinematic hero, home or login screen, a day / night sky, a light beam, a landscape, a scene like the Lighthouse home page, or asks how that effect was made or how to make a shader fast, smooth or not flash at start. Ships a working starter with a swappable subject.
---

# A living scene in one shader

One full-screen triangle, one fragment shader. For every pixel it asks: where does the ray from the eye go, and what light comes back? Water,
mirrors, shadows and fog then come almost for free, because they are the same question asked again.

Is there an idea yet? A scene that means nothing is wallpaper: see `signature-idea-pipeline` first.

## Start from the starter

`assets/starter/` runs as it is (`python -m http.server` in that folder, then open it):

| File | Holds | You change it when |
|---|---|---|
| `subjects/*.js` | **The object**: `map()` = its shape, `paint()` = its materials, its box, where its lamp is | always: this is your idea |
| `sky-palette.js` | Four colours of the sky and sea at each hour, light and dark | the mood is another one |
| `world-shader.js` | Sky, water, mirrors, shadow, beam, camera ray | the world is another one (desert, snow, city) |
| `living-scene.js` | `<living-scene lit>`: events in, values out, all fallbacks | the events of the product differ |
| `engine/` | Program and layers, timeline, water loop | rarely |

Work in this order; each step is a picture you can look at:

1. **Two shapes and grey clay.** Get the silhouette right at the real size and place. Text goes on the empty side.
2. **Light and hour.** Set `hour` to 7, 10, 18.6 and 22 in both themes before adding any detail. Most of what feels real is colour and light.
3. **Materials**, then small things that catch light: a rail, lit windows, painted bands.
4. **The one moment**, driven by an attribute. It plays once and rests.
5. **Text on the picture**: measure the brightness behind it and choose dark or white ink (`references/shader-cookbook.md`).

## Why the water looks real

- **It mirrors the actual scene.** The ray is reflected at the surface and marched again, so the tower, its lamp and the moon are in the water.
- **Fresnel.** At a flat angle water is a mirror, at your feet you look into the deep. This one line does more than any texture.
- **Two layers of noise that cross each other** at different scales and speeds. One layer looks like a cloth being pulled.
- **Ripples calm down with distance**, else the horizon flickers.
- **The air between**: far water takes the colour of the horizon, so there is no hard line.
- **A bright path under the light**, from a sharp and a wide highlight added together.

## Why it is cheap (measured: 5.4 ms a frame at 1920x1080 on an integrated Iris Xe)

1. **Draw the still part once.** Sky, tower and rock are drawn to a texture with extra pixels; 30 times a second only the water is drawn, below
   the horizon, with fewer pixels, and laid in. `uPart` in the shader selects this.
2. **A box round the object.** Rays that miss it stop at once.
3. **Few call sites.** The Windows shader compiler copies every call of a function. Compute the normal in a loop with one `map()` call, and let
   the direct ray and the mirrored ray share the same lines. Ignoring this once made the first picture wait for many seconds; the finished scene needs one to two and a half, once per browser.
4. **Compile in the background** (`KHR_parallel_shader_compile`) and never read the program's state before it says it is done.
5. **Slow down by itself**: many late frames in a row mean fewer pixels, then a still picture.

## Always

- `prefers-reduced-motion`: the finished still picture. Hidden tab or scrolled away: no loop.
- No WebGL, software rendering or a refused shader: a CSS gradient in the same colours stays. It is also what shows while the shader compiles;
  a fixed dark colour there is seen as a flash. Keeping a small JPEG of the last picture in localStorage hides even that.
- `aria-hidden`, `pointer-events: none` when it lies over anything, nothing important told by the picture alone.
- Steady drift computed as movement along a wide circle: noise far from zero gets blocky after hours.
- One scene per page. A second WebGL context costs start-up time and memory.

## Check before showing

Look at screenshots at 4 hours x 2 themes x desktop and phone. Measure frame time and time to first picture on an ordinary laptop, with the
graphics card on (a headless browser may use software: start it with `--use-angle=d3d11 --enable-gpu` on Windows). Leave it open for a while.

`references/shader-cookbook.md`: shapes, melting them together, light, water, camera, seasons, common faults. Read it when shaping a subject
or when something looks wrong.
