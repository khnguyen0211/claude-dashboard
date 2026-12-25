# How the instruments are made

A sound is recognised by three things: which partials it has, how fast each one appears and dies, and what noise comes with it.

| Instrument | Recipe |
|---|---|
| Music box | Sine tones at 1x, 2x and 5.4x the pitch; loud within 6 ms; the higher the partial, the faster it dies (2.8 s, 1.3 s, .14 s). The odd 5.4 is the metal |
| Kalimba | The same at 1x, 2.95x, 5.9x and shorter: wood instead of metal |
| Piano, felt | One wave with weak upper partials, twice, 5 cents apart; a lowpass that closes within a second; two-step decay; low notes ring longer |
| Harp, đàn tranh | **Karplus-Strong**: a burst of noise as long as one wave goes round a loop and is averaged each time, like a string. Softer noise = harp, brighter = zither. For the zither the pitch trembles after .3 s, as when the left hand presses the string |
| Bamboo flute | Three sines, .14 s to appear, vibrato that comes in only after .3 s, and 4 % of noise filtered round the pitch: the breath |
| Far strings | Two detuned sawtooths per note through a lowpass at 640 Hz, over a second to appear |
| Sea | Looped noise through a lowpass, its loudness moved by a 12 s sine, hardly audible |

**The room** does half the work: noise that dies away over 3.4 s, high tones first, used as the impulse of a `ConvolverNode`, half as loud as the
dry sound. Everything goes into the same room.

**Nobody plays like a clock**: up to 14 ms late, up to 10 % softer or louder, different for each note.

## Tuning a plucked string

The loop has a whole number of samples and averaging adds half a one, so high notes are out of tune. Play the buffer at
`wanted / (rate / (period + 0.5))`. Without this the zither is audibly false against the flute.

## Why recordings of two bars

- An `OfflineAudioContext` renders outside the page's thread, faster than real time. The first two bars are ready quickly and can play while the
  rest is prepared (.2 to 1 s on a quiet laptop, 2 to 4 s measured on a busy one, so show the button as pressed at once); one recording of the whole piece would mean seconds of silence, and starting them all at once can bring the tab down.
- Each recording has 5 s of room at its end for notes that still ring; the next one starts over it, exactly on the audio clock. No seam.
- 32 kHz instead of 48: a third less work and memory, no difference for soft music. A whole piece keeps 30-65 MB while it is on.

## Faults and their causes

| You hear or measure | Cause |
|---|---|
| Clicks at note starts | Attack shorter than 5 ms, or a gain set without a ramp |
| Clicks when stopping | Disconnected before the fade was over |
| Exponential ramp does nothing | It cannot reach 0: end at .0002 |
| Harsh | Too many high partials, attack too fast, melody above C6 |
| Muddy | Two parts below C3, or too much room |
| Like a toy | No room, every note equally loud, exactly on the beat |
| Gaps while the page works | Next recording scheduled too late: prepare one ahead, look 4 s ahead |
| Silent after a click | `resume()` was not called from the click itself |
