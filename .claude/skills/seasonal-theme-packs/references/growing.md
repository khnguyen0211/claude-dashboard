# Growing the packs

## Another channel

A channel = one optional field in the contract + one module that reads `currentScenery()?.field` and watches `data-scenery`.

| Channel | Field | Listener does | Without a pack |
|---|---|---|---|
| Picture | `scene`: leaf, grass, snow 0..1, sky tint, string of lights, moon size | Mixes the old look into the new one number by number, sends them to the shader as values | The plain picture |
| Music | `music`: a score (skill `browser-made-music`) | Fades the old piece out while the new one comes in; silent until asked | One neutral piece |
| Companion | `company`: `'gulls'`, `'pumpkin'` | Draws someone who sits on `data-perch` and looks at the pointer | Nobody |
| Greeting, illustration | text or an SVG path | Renders it | The usual one |

Packs may build on each other: `{ ...autumn.scene, moon: 2.3 }`. A pack never imports the engine or the page.

## Choosing and saving

- `auto` asks the packs in order: festivals first, in the order of the year, then seasons. When two festivals share a day, the first wins.
- The server stores only the id (checked against a slug pattern, not against a list, so adding a pack never touches the server) and writes
  it into `<html data-scenery>`: right from the first paint.
- Ask again every half minute, or at midnight `auto` would stay on yesterday.
- Before login nothing can be saved: carry the choice in the address and save it afterwards.
- Other open tabs: tell them with a BroadcastChannel.

## The boundary test

The one test that keeps the architecture alive. It fails when anyone writes a theme's name outside its pack:

```js
const ids = [...SEASONS, ...FESTIVALS].map((s) => s.id);
const named = (text) => ids.filter((id) => new RegExp(`(['"\`.#])${id}(?![\\w-])`).test(text));
// for every .js .ts .html .css file outside packs/ and registry.js: named(text) must be empty
```

A dependency rule does the other half: `packs/` may import only the contract, the date helpers and other packs.

## Colour arithmetic

OKLCH separates lightness, strength and hue. For each token: take hue and strength from the pack, then search the lightness that gives exactly
the **WCAG luminance** of the token it replaces (24 halvings), weakening the colour until the screen can show it. Contrast is a ratio of
luminances, so it cannot change. Ink and quiet text get only a hint of the hue. Pure white stays white.

Register the tokens with `CSS.registerProperty` as `<color>`, then `document.documentElement.animate()` can blend them all at once.

## Cost, measured on an integrated Iris Xe

Working pages at 1920x1080: 0.4-0.6 ms of script a frame. While themes change: about 7 ms a frame. Off: nothing runs. What kept it there: soft dots
drawn once and reused as pictures, one small canvas per snow cap redrawn only when its snow changed, never more than about 170 pieces.

## Faults and their causes

| You see | Cause |
|---|---|
| Snow stays where a button was | Boxes measured once: measure at every step, forget elements that left |
| Snow drawn over a scrolled list | The scroller's frame was not checked |
| White snow invisible on a white page | Needs a soft grey-blue flake there |
| Flash of the plain colours at opening | Colours put on after the first paint |
| Colours jump instead of blending | Tokens not registered as `<color>` |
| A pack makes bars look like errors | `data` missing |
