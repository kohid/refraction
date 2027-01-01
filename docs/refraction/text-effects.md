# Text Effects

Module `modules/text-effects` (0.224.0), widget `refraction-text-effects`, free. A heading with moving words in it. The
idea is from a video the owner sent ("36 text effects for the web"); the code is our own, moved by animejs
(`refraction-anime`).

## How it is made

- The heading is the core Heading (`Part_Controls`, prefix `hd`): **Text Before** is its title, then the **Moving
  Text** in `span.rf-tfx.rf-tfx--<effect>`, then **Text After** (punctuation joins without a space).
- The server prints plain words. `handlers/text-effects.js` puts them once in `.rf-tfx__sr` (screen readers) and builds
  the moving copy in `.rf-tfx__stage` (`aria-hidden`).
- `effects.js` holds the 36 drawings: `ms`, `rest` (the moment it stands readable), `build`, `layout`, `draw( c, t, p )`.
  A drawing depends only on the moment `t` (0 to 1) and the pointer `p`, so it can stand still anywhere. `sums.js` has
  the sums without a page (`node scripts/test-text-effects.mjs`, which also compares the PHP list with the drawings).
- A run goes to `rest`, waits (Rest Between), goes out and starts again. It plays only on the screen.
- Cut by grapheme inside words that do not break; Arabic, Hebrew, Indic, Thai and Khmer are moved word by word.
- A word wider than the column gets smaller.

## The effects

| Group | Effects |
|---|---|
| Appear | AI stream, Soft reveal, Unmask, Typing dots, Open up, Skeleton, Expand, To tag |
| Mark | Underline, Circle it, Brackets, Find (Part To Select), Focus (two words or more), Resize, Repeat |
| Change | Word wheel, Tab slide, Edits (More Words), Autocorrect, Case shift, Copied |
| Move | Roll over, Width wave, Voice, Lean, Slices, On a path, Reflow (two words or more) |
| Answer the pointer or the scroll | Dock, Magnetic, Repel, Cursor trail, Compare, Hover fill, Ripple, Scroll fill |

- **Pointer effects** move by themselves while nobody points (Moves By Itself Too), so phones show them.
- **Copied** is a real button: a press copies Text To Copy, says "Copied" on the button and to screen readers. It never
  plays by itself on the site; Edit Mode shows it once. The heading's link is left out with it.
- **Scroll fill** follows the scroll, and is always full by the end of the page.
- **Reduced motion:** every effect stands at its `rest`; Scroll fill is full; Copied still copies and says so.
- **Text on the effect color** is black or white, whichever reads better, unless a color is set.

## With the other features

Highlight Words and the text Reveal leave the moving words alone (`refraction-text-effects` in Highlight Words'
`EXCLUDE`, `.rf-tfx` in Reveal's `LIVE_TEXT`); the heading part has its own Highlight Words.

## Check

`node scripts/check-text-effects.mjs --site DIR --port N`: every effect moves on the site, on a 390 px phone and in Edit
Mode, nothing wider than the screen, screen readers, reduced motion, pointer, press, copy, scroll, colors.
