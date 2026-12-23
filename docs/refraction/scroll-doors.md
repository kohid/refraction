# Scrolling effects of containers (0.51.0, zoom 0.52.0, eight more and Edit Mode 0.204.0-foundation.4)

Container > **Layout** > **Scrolling Effect** (module `modules/interactions`, script `assets/js/doors.js`, styles in
`assets/scss/frontend.scss`). Each top-level container chooses how it leaves the screen as the page scrolls down; one
page can mix them. (0.50 had this as a page setting, "Sections Open Like Doors"; it was never released and moved here.)

## The choices (When The Page Scrolls Past)

| Choice | What happens over one screen of scrolling | The next container |
| --- | --- | --- |
| Scrolls away as usual | nothing special | |
| Opens like a door to the left | swings away from the viewer on its left edge | waits in place behind it |
| Opens like a door to the right | the same on its right edge | waits in place behind it |
| Sinks back as the next slides over it | shrinks a little, rounds its corners, darkens | slides up over it |
| Slides to the left as the next comes in | moves out to the left | comes in from the right at the same height |
| Turns over like a book page | turns towards the viewer and over to the left | waits behind it, like the next page |
| Zooms through into the next (0.52) | the camera moves through it: its titles (headings) grow past the viewer, the rest a little; it blurs and fades once the titles have grown | waits behind, slightly blurred, and comes into focus |
| Falls away into the distance (0.52) | the reverse: it shrinks away, its titles most, blurring and fading | comes in from close up (larger, blurred) and settles into focus |
| Slides to the right as the next comes in (0.204) | moves out to the right | comes in from the left |
| Lifts away (0.204) | moves up and out | waits behind it |
| Stays as the next slides over from the right / the left (0.204) | stands still, darkens | slides over it, level with it |
| Parts in the middle like curtains (0.204) | opens from the middle (`clip-path`, what is on it stays put) | waits behind it |
| Turns like a cube to the next side (0.204) | the front of a cube that turns to the left | the cube's next side |
| Fades into the next (0.204) | fades | waits behind it |
| Closes to a circle (0.204) | is cut to a shrinking circle | waits around it |

Options: **How Far It Opens** (doors, 30 to 120 degrees, default 100), **Parallax Depth** (slide: what is on the
outgoing and the incoming container moves as layers, trailing behind them; 0 = as one piece; an element's own depth
in Advanced > Interactions > Depth When Pages Slide), **Shade As It Goes** (darkens; doors and pages cast a shadow),
**Shade Strength**, **Stays First** (0 to 2 screens of scrolling it stands still for), **Takes** (the
effect lasts 1 to 3 screens), **Movement** (even, gentle, quick start), **Rounds Its Corners**, **Also On Phones**. The section
is on main containers only (`hide_in_inner`). The page's last container always stays. A container taller than the screen scrolls through first
and leaves at its end. Scrolling back up brings everything back.

## How it works

- `data-rf-door` on a container holds its clamped settings (`Pure_Interaction_Settings::scroll_effect()`); the script is
  loaded only on pages with such a container. Only containers at the top level of the page take part.
- Moving containers are `position: sticky` (top 0, or minus their extra height); a door, a slide or a page lies above
  the next container (`z-index`), a sinking one below it. `doors.js` measures where each sits in the page's flow
  (with sticking, turning and shifting off: `.rf-doors-measure`) and on scroll gives each `--rf-door-p` (0 to 1 over
  one screen from its start), `is-opening`, `is-open` (then `visibility: hidden`). The next container is held in place
  with `translate` (and, after a slide, moved in from the right); a sliding pair gets `--rf-door-x` for its layers.
- Zoom (0.52): the leaving container's direct children get `data-rf-zoom-layer` with `--rf-zd` (3 for headings, 1.2
  for the rest) and `scale` from it; the container itself scales a little, fades and blurs (for the zoom through, the
  fade starts at 30% and the blur at 40% of the way, so the title rushes past sharp). The next container gets
  `rf-door--incoming`, `data-rf-door-in` (zoom or zoom-out) and `--rf-door-in` (1 to 0): a blur that clears, and a
  `scale` from 1.06 (zoom) or 1.45 (zoom-out) down to 1. One `filter` carries the shade, the leaving blur and the
  incoming blur.
- The CSS draws it: doors and pages `rotateY` about their edge with the perspective moved to the middle of the screen,
  the page with `backface-visibility: hidden`; the slide `translateX`; sinking `scale` and `border-radius`; shade
  `filter: brightness()`. Moving containers keep only their color transitions (a transition on `transform` would lag
  behind the scroll); their own `transform` (an entrance animation) is replaced while they move.
- 0.204: `doors.js` is `window.refractionDoors.mount( stage, [ { el, cfg } ] )`, which returns a function that takes everything
  away. Each container's place in the page's flow is in `data-rf-door-top` (page scrolling reads it), where its effect starts
  in `data-rf-door-start`; `refraction:doors:measured` fires on `document` after each measuring. An effect ends where the next
  container's flow place is, so margins count. Standing still and longer effects add `--rf-door-room` below the container.
  3D and zoom effects turn about the middle of what is on the screen (`--rf-door-oy`), also on tall containers.
- **Edit Mode** (`doors-editor.js`): choosing an effect, changing a setting or pressing **Play** scrolls the canvas past the
  container and back with the site's script, then takes it away. The wheel, a click or a key stops it.
- A switch is on when its value is `yes` or missing: the panel saves `''` for off.
- On the site it runs by itself; off for reduced motion; not on a page shown as
  Pages Side By Side. Works best with full-width containers (use the Full Width or Canvas template).

Tests: `php scripts/test-interactions.php`; browser: `node scripts/check-scroll-doors.mjs --site DIR --port N` and
`node scripts/check-scroll-effects.mjs` (the newer effects, the settings, with page scrolling, phones, Edit Mode).
