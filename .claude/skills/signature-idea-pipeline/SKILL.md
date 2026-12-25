---
name: signature-idea-pipeline
description: Takes a product UI from "correct but forgettable" to one memorable idea that carries meaning (the way a lighthouse on a living sea became the home page of a dashboard), and ships it safely - find the idea, mock up several truly different versions, pick, build, separate, guard. Use whenever the user wants a UI, home page, login screen, dashboard or app to have a "wow", a vibe, a highlight, a signature, a mood, a scene, an identity, says it looks basic / bland / like every SaaS / "nhạt", "không có điểm nhấn", asks for several mockup versions to choose from, or asks what other ideas could follow. Start here for the idea, then use living-webgl-scene, seasonal-theme-packs and browser-made-music to build it.
---

# From an idea to a signature

One picture that means something beats ten effects. This is the path that produced the Lighthouse UI: an ordinary dashboard for switching
accounts became a sea at the real hour of the day, with a lighthouse whose lamp is lit when the owner unlocks the app.

## The thinking, in order

1. **Say what the product does in one sentence with a verb.** "One account at a time is on duty for the whole machine, you unlock it, limits run
   out and come back." No adjectives: an idea grows from what happens, not from a style.
2. **Look for a thing in the world that already behaves like that.** A lighthouse: one light on duty, it is lit by a keeper, it turns, it is
   there at every hour. The test: explain the match in one breath, without "like a kind of…". If the picture needs a legend, drop it.
3. **Map events to the picture, not decoration.** Each row must be a real event of the product. No event, no motion.

   | In the product | In the picture |
   |---|---|
   | locked / unlocked | lamp out / lit, the beam goes round once |
   | another account takes over, a new minute | one more slow turn |
   | time of day | colours of the sky and the sea |
   | light / dark theme | two different moments (clear morning, deep evening), not one palette inverted |

4. **Choose ONE moment to remember, then let it rest.** The owner rejected both extremes: pages without any highlight ("nice but bland") and
   pages where everything moves. After the moment only something calm may go on (ripples), slow enough to be ignored while working.
5. **The tool stays a tool.** The scene lives where there is room for it (home, lock screen, a band beside the main fact). Tables, bars and
   buttons keep their place, contrast and speed. The top bar never moves.
6. **Ask what may change later, and separate exactly that.** Seasons were asked for right after the scene, then festivals, then colours, then music. They
   were cheap only because the picture was drawn from values, and values can be swapped (seasonal-theme-packs).

`references/idea-directions.md` has worked examples for other products and ways to grow an idea that is already there. Read it when looking
for an idea or when asked "what next".

## The pipeline

| Step | Do | Done when |
|---|---|---|
| 1. Read | The product, its real data, earlier verdicts of the owner (keep a review log, see below) | You can list the events of step 3 |
| 2. Diverge | 3-5 mockups that differ in **idea, layout and motion**, not only in colour. Real screens, real data shapes, clickable | Each one has its own sentence and its own moment |
| 3. Judge | The owner scores them. Write down the words they used and why it failed, as "avoid" and "wants" | One is chosen, or the next round starts from the log |
| 4. Prove the hard part | Build the riskiest piece alone (the shader, the sound) and measure it on a normal laptop | Frame time and first picture are known numbers |
| 5. Apply | Into the real app behind the same data and rules. Fallbacks first: no WebGL, slow card, reduced motion, small screen | Every screen checked at 4 widths, light and dark |
| 6. Separate | Contract (data) / engine (code) / page (marks places) / registry (list) | A new variant is one data file and one line |
| 7. Guard | Machine checks for what must not drift: contrast, boundaries, budgets, wrong notes | A test fails when someone breaks the idea |
| 8. Live with it | The owner uses it for real; fix what they notice, stop when the gain no longer pays for the logic | |

**Review log.** One file per project: a table of what was rejected and why, a list of what was liked, the history of verdicts in the owner's own
words. Read it before every new mockup. Without it, round four repeats the mistake of round one.

**When a round fails, change the idea, not the skin.** Reworking a liked version in another material was judged "biased", and a version that
copied a reference page nearly 1:1 was judged worse still. Take the feeling of a reference, never its structure.

**Know when to stop.** The music stops for about a second and a half when the browser loads another document. Making that seamless needed audio
handed from page to page; the owner chose to leave it, because music is off by default. A small flaw in an extra is cheaper than a complex
mechanism that has to be kept forever. Say what it costs and let the owner choose.

## Traps, each one met for real

- **Decoration that says nothing**: particles, aurora, glass, glow. It ages in a week. Go back to step 3.
- **"Calm" read as black, white and empty.** Calm means muted colours with depth and detail.
- **An instrument to learn** (time axes, codes, dots). The first screen must say by itself what is in use, how much is left, what to press.
- **Continuous motion next to numbers.** Put it behind, make it slow, stop it when the tab is hidden or the scene is off screen.
- **The picture and the interface in different colours.** Derive both from the same few values.
- **Green tests, broken picture.** Always look at screenshots of every state yourself; for sound, measure and then ask someone to listen.

## Report

Say: the sentence, the event table, the one moment, what was measured, what could not be checked by you (taste, sound), and the one or two
choices that are the owner's.
