# Directions for other ideas

Not a list to copy: each line shows the same reasoning on another product. Find the sentence first, then the thing that behaves like it.

## Same reasoning, other products

| Product (its sentence) | A thing that behaves like that | The one moment | What stays calm | Built with |
|---|---|---|---|---|
| CI / deploys: "changes go out one after the other, one may get stuck" | A mountain pass at night, a train per deploy | The train comes out of the tunnel when a deploy is done | Snow, a lit signal box | WebGL world, another subject |
| Backup: "a copy is safe somewhere else" | A greenhouse, a seed bank in the snow | A lamp goes on in the row that was just saved | Mist on the glass | WebGL or 2D canvas |
| Money / budgets: "it fills, it is used, it comes back" | A harbour with tides | The tide turns on payday | The water level is the real balance | Water shader, level = a value |
| Focus / time tracking: "one thing at a time, then rest" | A desk lamp in a dark room, a fire that burns down | The lamp is lit when a session starts | Embers, dust in the light | 2D canvas, light as radial gradients |
| Team chat / support: "somebody is awake for you" | A street at night, windows lit where people are online | A window lights up | Rain on the pavement | SVG or CSS, one attribute per window |
| Learning: "small steps, one day it blooms" | A tree through the year | A branch flowers when a unit is done | Wind in the leaves | SDF tree or SVG paths |
| Monitoring: "quiet is good, one signal matters" | A night sky over an observatory | The dome turns to the star that needs attention | Star trails by real time | WebGL stars, no sun |
| Travel / logistics: "it is on its way" | A small boat on the same sea | It arrives and drops anchor | Its place on the way = the real progress | `sail-boat` subject of living-webgl-scene |

## Growing an idea that is already there

Go through these from cheap to dear, and stop at the first that adds meaning:

1. **Another value of the same picture.** Real weather of the place, the moon's real phase, the length of the day, a storm when a limit is hit.
2. **Another skin from the same contract.** A season, a festival, a release day, the owner's birthday, a client's brand.
3. **Another sense.** Quiet music (browser-made-music), a single soft sound for a rare event. Always off until asked for.
4. **An answer to the hand.** The pointer sweeps snow off a button; a gull looks at it. Small, physical, never needed to do the work.
5. **Another subject in the same world.** Each project or account has its own island.
6. **Another place.** The same sea seen from the lantern room for the statistics page.

## Choosing how to draw it

| Need | Use | Why |
|---|---|---|
| Real light, mirrors, water, fog, one solid object | Fragment shader with distance fields | A few hundred lines, no model files, sharp at every size |
| Many textured or detailed objects, a camera that walks | three.js and models | Distance fields get slow and hard to shape |
| Things that fall, lie, fly in front of a page | 2D canvas | Cheap, exact positions of page elements are known |
| Flat, few parts, must be crisp and accessible | SVG with CSS | Styled by the page's own tokens |
| A state change of the interface | CSS | No loop at all |

## Questions that find an idea

- What is the state everybody wants to know when they open it?
- Which event happens once a day and deserves a second of attention?
- Who or what "keeps watch" here? What runs out, what comes back?
- What would be here at three in the morning?
- If the logo were a place, what would the weather there tell you?
