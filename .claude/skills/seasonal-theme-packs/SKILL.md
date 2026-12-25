---
name: seasonal-theme-packs
description: Architecture and working starter for themes that plug in - seasons and festivals (Tết, Valentine, Mid-Autumn, Halloween, Christmas...) or brand skins where each theme is one data file that changes the page's colours, what falls from the sky and piles up on the buttons, the picture and the music, switched smoothly with no reload and no CSS edits. Use whenever the user wants several themes, seasonal or holiday effects, snow / petals / leaves / hearts / lanterns on a page, a theme switcher, "đổi theme theo mùa / lễ", white-label skins, or complains that every new theme means rewriting CSS. Also use when adding a theme to an app that already has this structure.
---

# Theme packs: one file, one line, a whole new mood

The usual way (a class per theme and overrides all over the CSS) breaks at the third theme. Here a theme is **data**, and nobody else knows its
name.

| Part | Knows | Never knows |
|---|---|---|
| **Pack** `packs/*.js` | Its colours, what falls, its dates, its icon | The page, CSS, how things are drawn |
| **Registry** `registry.js` | The list, festivals before seasons | |
| **Engine** `colours/`, `weather/`, `sprites/` | How to show any pack, how to blend two | The name of a pack |
| **Page** | Where things may land: `data-ledge` | Which theme is on |
| **One attribute** `<html data-scenery>` | The choice: an id, `auto` or `off` | |

Everybody who shows something watches that attribute. Nobody calls anybody, so a new channel (a scene, music) is one more listener.

## Start from the starter

`assets/starter/` runs as it is (`python -m http.server` in that folder). To bring it into an app:

1. Copy `themes/`. Put the app's own colour tokens into `tokens.css` and the same values into `BASE` in `colours/page-colours.js`. Token names may
   change; keep the split between colours that carry the **look** and colours that **mean** something (warning, error, running).
2. Call `restoreScenery()` and `dressPage()` in the first script of `<head>`, before the first paint. With a server, let it write
   `data-scenery` into the HTML and save the choice there.
3. Mark the edges: `data-ledge` on cards and bars (`data-ledge="14"` = at most 14 px of snow), `data-ledges` on a part whose
   `.btn.primary` buttons catch too.
4. Put `<scenery-weather place="sheet">` once per page: `sheet` = behind tables and text, `scene` = in front of a picture.
5. Run `node scripts/check-packs.mjs path/to/themes`.

## Add a theme

Copy the nearest pack, change it, add its line to `registry.js`. The contract with every field explained: `assets/starter/themes/theme.d.ts`.

- **Colours**: name three to five, for light and for dark. The engine takes only **hue and strength** from them and keeps the **luminance** of the
  plain design, so contrast stays as it was checked. If the accent is red, orange or yellow, give `data` another colour: a calm bar must not
  look like an alarm.
- **Air**: fewer than you think. Snow may be many and tiny; hearts and lanterns 20-40 and slow. Behind text the engine makes large pieces paler.
- **Dates**: `inMonths`, `betweenDays` (also over New Year), `inLunarMonth` (the browser's own calendar, for Tết and Mid-Autumn).
- **A new shape**: one function that draws at (0, 0) and one line in `sprites/sprites.js`.

If adding a theme makes you touch the page, its CSS or the engine, the contract is missing a field. Add the field, not an exception.

## What makes it feel good

- **Snow remembers.** It grows slowly, each flake leaves a bump, it is round at the ends, and the pointer sweeps it off. Falling alone is a
  screensaver; lying on *your* buttons is a place.
- **Depth from one number.** Far pieces are smaller, slower, paler, and land higher.
- **Wind in gusts** (two slow sines multiplied), never a constant drift.
- **Everything turns together** in one to two seconds: colours, air, picture. The old air leaves while the new one comes; two themes never have to
  know each other.
- **The picture and the interface share a tone.** The owner's first remark on the seasons was that they did not match.

## Hard rules, learned by breaking them

- Never takes a click, never covers the text of a button or a card.
- `prefers-reduced-motion`: one still picture, redrawn when the layout under it moves.
- Hidden tab: no work. Off: no loop at all.
- A page with thousands of elements: fade once with a view transition; animating colour tokens restyles every element at every frame.
- A saved id that no longer exists counts as `auto`.
- Never build a warning, an error or a status on a theme colour.
- Guard the boundary with a test that greps pages, CSS and engine for theme names: `references/growing.md`.

`references/growing.md`: more channels (scene, music, companions), server storage, the boundary test, colour arithmetic, what it costs. Read it
when the app needs more than colours and air.
