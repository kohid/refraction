# Live Background

Module `modules/live-background` (0.204.0-foundation.6). Style > Live Background on **every container**: moving colors
between the container's own background (color, gradient, picture, video, slideshow) and its content. No 3D file, no
library: small shaders written for this, about 53 KB (17 KB sent, compressed), loaded only on pages that use it.
Since 0.204.0-foundation.8 also behind **the whole page**: Page Settings > Style (see below).

## Settings

- **Look** (`rf_live`): Soft Colors, Silk, Fog, Waves, Particles, Cherry Blossom (`petals`), Snowflakes
  (`snow`; both 0.204.0-foundation.7), Map Lines, Northern Lights, Drops. Click the chosen one
  again to remove it. Soft Colors and Silk fill the container; the others let its background show through.
  0.204.0-foundation.8 added 21, in `effects.js` (ideas from the owner's reference page, aidesigner.ai/backgrounds; the
  shaders are our own): `fluted` Fluted Glass, `riso` Riso Dither, `shimmer` Noise Shimmer, `dots` Dot Grid Wave, `smoke`
  Fluid Smoke, `rays` Light Rays, `holo` Holo Foil, `halftone` Halftone, `caustics` Caustics, `aurora` Aurora Flow, `folds`
  Silk Waves, `metal` Liquid Metal, `heatmap` Heatmap, `glass` Liquid Glass, `mesh` Mesh Gradient, `stars` Starfield, `bokeh`
  Bokeh Dust, `orbs` Glow Orbs, `ascii` ASCII Plasma, `pixels` Pixel Grid, `topo` Topo Lines. The picker shows all 31 in four
  groups with their names, and scrolls.
- **Ground** (`rf_live_ground`; the 21 where it makes sense): filled with the first color (default), or see-through, so only
  the dots, lines or lights lie over the background. **Light Comes From** (`rf_live_from`, Light Rays).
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
- Order inside a container: background video or slideshow -3, live layer **-2**, Floating Shapes, Text and Grain -1. A look that
  fills the container must stay under the shapes.
- With Shape Mask > Clip background only, the layer goes inside the shape. Texture and Background Overlay lie over it.

## The whole page (0.204.0-foundation.8)

Page Settings > Style on pages, posts and landing pages has Live Background, Floating Shapes and Floating Text, with the same
settings as on a container.

- `page-back.js` puts `div.rf-page-back` in the body: fixed, as high as the screen, under everything (`.is-over`, z-index 90,
  for shapes or words with Layer > Over the content). `body:has(> .rf-page-back) { isolation: isolate }` keeps it above the
  body's own background and under the theme.
- The settings write their custom properties on `body.refraction-page-ID > .rf-page-back`, and the look as `--rf-page-live` on the
  body; the script turns that into the class `rf-live--<look>` on the layer. So the panel works at once with no editor code.
- Shapes and words get their settings from `window.refractionPageFx` (site) or the page's settings model (editor).
- **Sections with a background** (foundation.9; before, they hid the page's look, and on a normal page that is all of them):
  `sections.js` gives each outermost container of the page a window, `.rf-live-section`, over its background and under its content.
  The window is cut to the section with `clip-path`, its canvas is `position: fixed`, and the page's picture is copied into it, so
  the look runs on unbroken and is drawn once. In a section moved by a transform it is `sticky` instead (`is-moved`).
- `overSection()` in `sums.js` decides: see-through looks go over everything; a look that fills the screen takes the place of a
  color or gradient, never of a picture, video or slideshow. A section with its own Live Background keeps it. Boxes inside a
  section keep their backgrounds, and the header and footer are left alone (their menus must open over what follows).
- **Layer** (`rf_live_sections`, `--rf-live-sections`): Over the sections' backgrounds (default) or Behind the sections.

## A new look

Something that falls: `falling( speed, size of the near squares, piece )` in `looks.js` does the grid, layers, wind and pointer;
the look only draws one `piece()`. Keep a piece's radius under a third of its square, or its edge is cut.

Add it to `EFFECTS` in `effects.js`, to `looks()` in `module.php`, and its own colors (`$looks`, the picture script reads them too) and a
plain gradient in `frontend.scss`; add it to `LOOKS` in the check, and run `scripts/live-background-pictures.mjs` for the picker's picture.

Checks: `node scripts/test-live-background.mjs`; `node scripts/check-live-background.mjs --site DIR --port N`
(`--only site,over,phone,still,editor,page,sections,pageeditor`; two at a time on two test sites keeps it near a minute); `check-edit-and-site.mjs --preset live`.
