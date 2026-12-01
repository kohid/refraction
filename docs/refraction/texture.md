# Texture

Module `modules/texture` (0.152.0-foundation.8). Style > Texture on **main containers** only: a pattern drawn on the container (`::after`), in its own color, spacing (per screen size), line width and opacity. Inner containers neither show the setting nor draw one (`hide_in_inner`, CSS scoped to `.e-con.e-parent`; see `settings-tabs.md`).

## Settings

- **Texture**: Lined, Grid, Dotted paper (CSS lines) or a pattern: Honeycomb, Diagonal lines, Crosshatch, Waves, Zigzag, Triangles, Diamonds, Plus signs, Rings, Bricks, Checkerboard (SVG masks in the texture's color).
- **Placement**:
  - **Under the background picture** (0.152.2): between the container's background color and its background picture, so the texture shows only where the picture is see-through (a cut-out photo). The texture is drawn at `z-index: -2`, and a copy of the container's picture (inherited: the same picture, size, place and repeat) at `-1` on `::before`, over it. `::before` is the Background Overlay's layer, so a container with this placement shows no overlay.
  - **Under the content** (over the background, `-1`).
  - **Over the content** (`3`): across pictures and text; links and buttons under it still work (`pointer-events: none`).
- **Color**, **Spacing**, **Line width**, **Opacity**.
- **Fade From**: Default (no fade), the nine places, or Custom (across / down, per screen size), with **Fade Reach** (how far it fades before it is gone).
- **Fade shape** (0.152.2): Auto (round from the middle and the corners, straight from the edges, as before), **Linear** (straight from the place; from the middle, a band across) or **Radial** (in circles around the place).

## How the fade works

Fade From writes, on the container, the three masks of its place: `--rf-tx-mask` (Auto), `--rf-tx-lin` and `--rf-tx-rad`, and resets `--rf-tx-off`; Default writes only `--rf-tx-off` (a full mask). Fade shape writes `--rf-tx-pick: var(--rf-tx-lin)` or `var(--rf-tx-rad)`. The texture's mask is `var(--rf-tx-off, var(--rf-tx-pick, var(--rf-tx-mask)))`, with the pattern's mask intersected (`mask-composite: intersect`).

Check: `node scripts/check-texture.mjs --site DIR --port N`.
