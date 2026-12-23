# Live Background

Module `modules/live-background` (0.204.0-foundation.6). Style > Live Background on **every container**: moving colors
between the container's own background (color, gradient, picture, video, slideshow) and its content. No 3D file, no
library: small shaders written for this, about 24 KB, loaded only on pages that use it.

## Settings

- **Look** (`rf_live`): Soft Colors, Silk, Fog, Waves, Particles, Cherry Blossom (`petals`), Snowflakes
  (`snow`; both 0.204.0-foundation.7), Map Lines, Northern Lights, Drops. Click the chosen one
  again to remove it. Soft Colors and Silk fill the container; the others let its background show through.
- **Colors** (`rf_live_palette`): the look's own (default, written in `frontend.scss`: pinks for petals, ice
  blue to white for snow, Lagoon for the rest), nine sets, "Your site's global colors", or "My own colors" (`rf_live_c1` to `c4`, dark
  to light; global colors work).
- **Opacity, Speed, Size, How Much, Direction** (Fog and Particles), **Reacts To The Pointer** (0 = not at all).
  Opacity, Size and How Much can differ per screen size.
- **Wind** (`rf_live_fall`, Cherry Blossom and Snowflakes) writes the same `--rf-live-angle` as Direction.
- **Where It Shows** with **How Far It Fades**: from a side, in the middle, or around the edges (calm behind text).
- **On This Screen Size** (`rf_live_move`): Moves, Stands still, Hidden.

## How it works

- `sums.js` (tested without a browser), `looks.js` (one shader per look), `painter.js` (**one** hidden WebGL canvas for the
  whole page draws each background and copies it to that container's 2D canvas; browsers allow about 16 WebGL canvases on a
  page), `live-background.js` (finds the containers, one animejs timer, pointer, sizes).
- Every setting but the look is a custom property on the container (`--rf-live-*`). The script reads them back with
  `getComputedStyle` four times a second, so screen sizes, global colors, undo and paste work with no code of their own.
- It runs only while on the screen. A slow device gets fewer pixels, then a still picture (`Pace`); Edit Mode never stops.
- Reduced motion: one still picture. No WebGL: a plain gradient in the same colors (`is-plain`). A lost WebGL connection
  goes on when the browser gives it back.
- With Shape Mask > Clip background only, the layer goes inside the shape. Texture and Background Overlay lie over it.

## A new look

Something that falls: `falling( speed, size of the near squares, piece )` in `looks.js` does the grid, layers, wind and pointer;
the look only draws one `piece()`. Keep a piece's radius under a third of its square, or its edge is cut.

Add it to `LOOKS` in `looks.js`, to `looks()` in `module.php`, a plain gradient in `frontend.scss`, its colors in
`scripts/live-background-pictures.mjs`, and run that script for the picker's picture.

Checks: `node scripts/test-live-background.mjs`; `node scripts/check-live-background.mjs --site DIR --port N`
(`--only site,over,phone,still,editor`); `check-edit-and-site.mjs --preset live`.
