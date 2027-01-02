# Motion Effects, Sticky, Custom Fonts, Custom Icons

Roadmap item B2b. Four always-on features in three modules (`modules/motion-effects`, `modules/custom-fonts`,
`modules/custom-icons`). Everything is local: no remote requests at runtime, no icons or fonts from the web.

## Motion Effects

Advanced tab of containers, sections, columns and widgets, three sections (Scrolling Effects, Mouse Effects, Sticky). The entrance animation and Reveal are on the Style tab since 0.152.0-foundation.1, in one Reveal animation section (`settings-tabs.md`):

- **Scrolling Effects**: Vertical Scroll, Horizontal Scroll, Transparency, Blur, Rotate, Scale. Each has a direction, a
  speed or level, and a viewport start/end (percent of the viewport height, 0 = element centre at the bottom edge, 100 = at
  the top edge). "Apply effects on" picks devices (every active breakpoint); "Relative to" is the viewport or the entire page.
- **Mouse Effects**: Mouse Track (with or against the cursor, speed) and 3D Tilt (intensity, optionally keep the tilt when
  the pointer leaves). Default device: desktop only.

How it works: PHP clamps the settings (`Pure_Motion_Settings`) and prints them as `data-rf-fx` on the wrapper; the script
(`motion.js`, enqueued only when an element on the page uses a motion effect, always in the editor preview) watches elements
with an IntersectionObserver and one requestAnimationFrame loop writes only `translate`, `rotate`, `scale`, `filter` (and
`transform` for the tilt). The individual transform properties and `filter: opacity()` are used on purpose: an entrance
animation animates `transform` and `opacity` on the same wrapper, so the two stack instead of overwriting each other. On an
element with an entrance animation the tilt is written into `rotate` (axis-angle, no perspective) for the same reason.
`prefers-reduced-motion: reduce` switches every effect off (and back on if the setting changes). In the editor the config
is built from the element settings with the same limits and updates live when a control changes.

Limits: effects of elements that are off screen are not updated until they come into view (with a 150px margin); the tilt
reacts only while the pointer is over the element; touch pointers are ignored.

## Reveal (0.20.0)

Style tab of every widget and container, section **Reveal animation** (was Advanced > Reveal until 0.152.0-foundation.1), above the classic entrance. Things come into view on their own:

- **Whole element / Whole container** (26 effects in groups since 0.77.0):
  - *Fade and move*: fade, fade up, fade down, fade in from either side, soft rise (up and out of blur), drop in, slanted rise, rise and turn.
  - *Zoom and turn*: zoom in, zoom out, pop (grows from 60%), spin in, sharpen from blur.
  - *3D*: flip up, flip from the side, swing down (hinged at the top); `perspective(900px)` in front of the same transform.
  - *Uncover* (clip-path, no movement): wipe up/down/left/right, curtain (from the middle), split (top and bottom apart), circle (from the centre), diagonal.
  - *Light*: light up from faint.

  Use it or the Entrance Animation, not both on one element: the Entrance Animation wins, and the panel shows a warning (`rf_reveal_entrance_notice`) when both are set.
- **Text** (widgets): **line by line**, **word by word** or **letter by letter**, each piece **up from behind a line** (masked) or with any of the effects above. The text is split into word spans (letters inside them) around its existing markup, so bold, links and line breaks stay; screen readers get the whole text once (`.rf-rv-sr`) and the pieces are `aria-hidden`. Lines are measured after splitting and measured again after a resize. Each split text sits in an inline `.rf-rv-run`, so spaces survive in flex labels. Text that another script rewrites or copies is never split (`LIVE_TEXT` in `reveal.js`: Animated Headline's changing words, Marquee, Counter numbers, Countdown digits, or anything with `data-rf-rv-skip`).
- **Its elements, one after another** (containers): the widgets and inner containers directly inside come in with a delay each (elements with their own Entrance Animation are left alone).
- **Plays**: **once** when it comes into view (`Starts when this far into the screen`), **every time** (hidden again once it has left the screen completely), or **with the scroll**: a progress from Viewport start to Viewport end (0 = the element's top at the bottom of the screen) drives every piece, so it plays backwards when scrolling up. Viewport end defaults to 50 (the placeholder; before 0.77.0 an empty end meant 100).
- Duration, delay, time between pieces, distance, movement (easing) and devices.

How it works: PHP clamps the settings (`Pure_Reveal_Settings`) into `data-rf-reveal` and adds `rf-rv-wait` (hidden; a CSS animation shows it after 3 seconds if the script never runs). `reveal.js` (enqueued only when used, always in the editor preview) gives every piece `--rf-rv-p` from 0 to 1 and the CSS draws it (`opacity`, `transform`, and `filter` for the blur effect). `--rf-rv-p` is a registered custom property, so a timed reveal simply transitions it with a delay per piece, and a scroll-linked one sets it frame by frame with the same stagger. Scrolling Effects use the separate `translate` / `rotate` / `scale` properties, so both stack on one element. `prefers-reduced-motion: reduce` shows everything at once without splitting. In the editor the config is built from the settings and rebuilt when one changes. A reveal that plays once lets go when it has finished: its pieces get `data-rf-rv-piece="done"` and `data-rf-rv-played` instead of `data-rf-rv-fx` (the styles only apply to `[data-rf-rv-piece=""]`), so the element's own Transform, hover movement and sticky or fixed children work as without a reveal.

## Grows with the scroll (0.227.0, containers)

Style > Reveal animation > Grows with the scroll (`rf_grow`). The container starts as a smaller box and grows with its
background as the page scrolls.

- **To the edges** (`edges`): widens from Starting width to both sides of the screen over "Scroll it takes", wherever it
  sits (a narrow parent too). Done at the latest when the page ends; on the first screen it starts with the first scroll.
- **Fills the screen** (`fill`): the page holds it while it grows to the whole screen, stays full for "Stays full for",
  then goes on. "While it grows": everything in it gets bigger (`scale`), or it stays still and more of it shows (`window`).
- Starting width, height, corners, scroll: per device (60/70/80% wide, 55/50/45% high). Color around it: side to side
  behind the box. What is on it: appears when nearly full, is there all the time, or only at the start. Grows on: devices.
- Without a background its content grows (one Image widget alone fills the screen); then nothing on it hides.
- Together with: a Whole container reveal is left out (notice); a Scrolling Effect (`rf_door`) is left out with Fills the
  screen (notice) and kept with To the edges; One section per scroll, Snap and Smooth work. Pages side by side: full.
- Reduced motion, other devices, no script: full and still, no extra scrolling.

How: `Pure_Grow_Settings` -> classes + `data-rf-grow`; `grow.js` writes `--rf-grow-p` (0 to 1), the CSS draws it with
`clip-path` and `scale` (no size changes while scrolling). PHP prints a box around it (`.rf-grow-track`) that it sticks
in, or that carries the color; scripts that list a page's sections take `.refraction-element, .rf-grow-track`. An ancestor
with Overflow Hidden is turned to `clip`. Editor: `grow-editor.js` shows it full, or at "Show it here at", and plays it
when a setting changes or with Play. Check: `scripts/check-grow.mjs`.

## Parallax presets (0.20.0)

Scrolling Effects has a **Preset** for layered art: far layer (slow), middle layer, near layer (fast), float and turn, drift left or right, and come closer. A preset switches on its effects with fixed values (start 0, end 100) and hides the hand-made ones (`Pure_Reveal_Settings::PRESETS`, mirrored in `motion.js`). Give the pieces of an illustration different layers to make them move at different speeds.

## Page scrolling (0.23.0)

Page Settings (the cog) > **Scrolling**, on pages, posts and landing pages. Sections are the page's top-level containers.

- **One section per scroll**: each wheel turn, Page Down / Page Up, Space or arrow key moves to the next or previous section with an eased animation (**Time to the next section**, **Movement**). A section taller than the screen, such as a 3D Build Scene or Scroll Sequence, scrolls through normally first and moves on at its end; scrolling up enters it at its end. The tail of a trackpad swipe is swallowed so one swipe is one section. Optional **Section dots** at the right edge (named after each section's first heading) jump to a section and mark the current one. Above the first section (a header) the first move goes to it; after the last one the footer scrolls normally.
- **Smooth (eased)**: the wheel moves the page with easing (**Smoothness** 1 quick to 10 slow); the keyboard, scrollbar, links and find still work and the smoothing continues from there.
- **Snap to sections**: the browser's own CSS scroll snapping, **when near a section** or **always**.
- **Space for a fixed header** offsets every stop. Elements that scroll by themselves (a map, a code box) keep the wheel. Touch screens: off unless **Also on phones and tablets**; then "one section per scroll" uses the browser's snapping and "smooth" stays native.
- Since 0.204.0-foundation.4: **How far one turn goes** and **Links and keys glide too** (smooth; links on the page also with one section per scroll); section dots also with Snap, as **dots, lines, numbers or dots with names**, on either side, with their own colors; a **Progress line** at the top or bottom with any kind of scrolling (also Normal, phones and reduced motion). A locked page (an open popup) stays still.
- With containers that have a Scrolling Effect (`scroll-doors.md`) every stop is the container's place in the page's flow (`data-rf-door-top`), not where it is on the screen; Snap uses invisible marks at those places.
- **Edit Mode** (`page-scroll-editor.js`): the dots and the line show at once; **Try It Here** lets the canvas scroll as on the site, with the containers' effects, until Stop, Escape or an edit.
- On the site it is off for reduced motion (the line stays). `Pure_Page_Scroll_Settings` clamps the settings into `window.refractionPageScroll`; `page-scroll.js` is enqueued only on pages that use it.
- Browser check: `node scripts/check-page-scroll.mjs --site DIR --port N`; with containers' effects and in Edit Mode: `node scripts/check-scroll-effects.mjs`.

## Sticky

Sticky (none/top/bottom), Sticky On (devices), Offset, Effects offset, Stay in column, Shrink when scrolled (padding) and
Background when scrolled. `sticky.js` (no jQuery, enqueued only when used) switches the element to `position: fixed` and
inserts a hidden placeholder of the same size, so the page does not jump. The admin bar height is added to a top offset
only when the bar is really fixed (it is not below 601px). After the effects offset the wrapper gets `.rf-sticky--effects`,
which the shrink and background controls style. "Stay in column" keeps the element inside its parent container or column.
A sticky container in a Theme Builder header works the same way (the header template is rendered through the normal element
pipeline).

Limits: a sticky element whose ancestors use `transform`, `filter` or `perspective` can be positioned relative to that
ancestor by the browser (a CSS rule for fixed positioning); stay in column assumes the parent is taller than the element.

## Custom Fonts

Refraction > Custom Fonts. Families with variations (weight 100-900, style normal/italic/oblique), each with up to four
files (woff2, woff, ttf, otf), `font-display` and an optional preload of the woff2 files. Validation
(`Pure_Font_Validator`): extension, declared MIME type and magic bytes must agree, double extensions with php/svg/html are
refused, files containing `<?php`, `<script`, `<svg` or `<html` are refused, 5 MB per file; nothing is stored unless every
file in the request passes. Files go to `uploads/refraction-fonts/<family>/<random>.<ext>`. The `@font-face` stylesheet
(`Pure_Font_Face_Css`, every value whitelisted or escaped) is generated into `uploads/refraction/css/custom-fonts.css` by the
files manager (a missing file is rebuilt on demand, so "Regenerate CSS" is safe) and is printed when a custom font is used,
and always in the editor and its preview. Fonts are added to the `refraction/fonts/groups` and
`refraction/fonts/additional_fonts` filters, so every font-family control lists them under "Custom Fonts".

Limits: family names are limited to letters, digits, spaces, dashes and underscores; uploads are not in the Media Library.

## Custom Icons

Refraction > Custom Icons. Upload a ZIP with SVG files (one icon each) or an IcoMoon / Fontello download
(`selection.json` or `config.json` plus a woff2/woff/ttf/otf). `Pure_Zip_Validator` checks the entry list first
(no `..`, absolute or drive paths, at most 500 files, 10 MB unpacked, 100 KB per SVG, compression-ratio guard) and entries
are read into memory and written under generated names (never `extractTo`). SVGs go through `Pure_Svg_Sanitizer` (element and
attribute whitelist, no script, style, foreignObject, image, links, external `url()`/`href`, doctype or entities) and
fonts through the font validator. Sets live in `uploads/refraction-icons/<set>/` with a generated `style.css` and
`icons.json`, are registered through `refraction/icons_manager/additional_tabs` (one tab per set, named after the set) and are
deletable. SVG sets render inline on the front end (sanitised again when read) and as CSS masks in the picker and the
editor preview; font sets render as `<i>` classes with their CSS.

Limits: the tab is per set, not one merged "Custom icon sets" tab (an icon's library is its set); the picker preview of an
SVG icon is single-colour (mask), the front end keeps the SVG's own fills.

## Tests

`php scripts/test-motion.php` (pure logic, reveal and presets included), `node scripts/check-motion.mjs --site DIR --port N` (browser, classic and block
theme), fixture `scripts/fixtures/motion-seed.php`, and `node scripts/check-reveal.mjs --site DIR --port N` (text, children, once / every time / with the scroll, presets, reduced motion, no-script failsafe, editor; saves a scroll recording).
