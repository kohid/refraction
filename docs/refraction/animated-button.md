# Animated Button

Module `modules/animated-button` (0.162.0), widget `refraction-animated-button`. One button with 22 designs, made after the references the owner supplied (Uiverse.io and CodePen buttons, MIT). Each design has its own markup and hover effect; any text, link and (for the designs with one) icon; colors, corners, padding, smallest width and speed from the Style tab. Phones first: every size is in em, and a tap plays the hover look on a touch screen.

## Designs

| Design | Key | What it does |
| --- | --- | --- |
| Soft fill | `soft-fill` | A soft raised pill; a two-color fill grows from the left. |
| Angled frame | `angled` | A framed dark button; a slanted color slides in, the corner squares turn white. |
| Icon cycle | `icon-cycle` | Card, bag, dollar and check icons take turns on hover; a click shows the check. |
| Color bloom | `bloom` | Three color circles bloom one after another; the text rolls up. |
| Invert sweep | `invert-sweep` | A circle sweeps over and turns the colors round (difference blend). |
| Nebula glow | `nebula` | A colored glow turns round the edge, faster on hover; stars drift; the icon tilts. |
| Arrow reveal | `arrow-reveal` | The text moves over and a » fades in. |
| Slide fill | `slide-fill` | A color slides across; the text changes color and squeezes. |
| Growing pill | `pill-grow` | The round mark grows under the text; the arrow steps forward. |
| Glow orb | `glow-orb` | A blurred color orb turns behind the text; the button tints on hover. |
| Running border | `gradient-border` | A color band runs round the edge on hover. |
| Circle arrow | `circle-arrow` | A bright pill; its round arrow nudges forward. |
| Rainbow text | `rainbow` | A rainbow edge turns half round; the colors run through the text. |
| Gradient glow | `gradient-glow` | A thin gradient edge; the gradient glows on hover. |
| Paper plane | `plane` | The letters wave on hover; a click sends the plane off and shows the text after a click ("Sent") with a check, then the text comes back (Back after, 0: it stays). |
| Shine | `shine` | A streak of light runs across; the arrow steps forward. |
| Gradient ring | `gradient-ring` | A gradient edge lights up; the text and arrow step forward. |
| Stacked shadow | `stack-shadow` | Lifts, with two colored layers under it. |
| Space | `space` | Stars drift inside a glowing gradient edge. |
| Gold shimmer | `gold` | The gold edge shimmers across. |
| Outline wipe | `outline-wipe` | Outlined letters fill with a glowing color from the left. |
| Underline wipe | `underline-wipe` | The text fills with color from the left, a line draws under it, the arrow steps forward. |

## Settings

Content > Button: Design, Text (dynamic tags), Text after a click and Back after (Paper plane), Link (empty: a `button type=button` that plays its click), Icon (the design's own, one you choose, or none; only the designs with an icon), Alignment (per device: left, center, right, full width), Button ID, **Show the hover look in Edit Mode** (to see and color the hover look while editing; visitors never see it unless they point or tap).

Style > Button: font (its size scales the whole button), Button color, Text color, Text color on hover, Effect colors 1-3 (the fill, glow, gradient or line the design draws), Rounded corners, Padding, Smallest width (per device), Effect speed (times the design's own time), Box shadow (replaces the design's own shadow, its hover shadow too). Every color and size left empty keeps the design's own.

## How it works

Markup (`widgets/animated-button.php`): `div.rf-ab.rf-ab-design-<key>` > `span.rf-ab__wrap` > `a|button.rf-ab__btn.rf-ab--<key>` > the design's parts (`rf-ab__text`, `__fill`, `__shape`, `__layers`, `__stars`, `__wipe`, letters...). The Style tab writes `--ab-*` variables on `.rf-ab`; each design reads them with its own fallbacks.

Hover looks are CSS (`assets/scss/frontend.scss`), written once per design with the `on()` mixin: `:hover` only under `(hover: hover)`, plus `.is-on` (set by the script for a moment on a tap or pen press), `:focus-visible` (keyboard), and the Edit Mode switch (`.refraction-editor-active .rf-ab-preview-hover-yes`). Times are `calc(<design's> * var(--ab-speed, 1))`. A repeated class (`.rf-ab__btn.rf-ab__btn`) resets what themes put on every button and link. Reduced motion: no animation and no transition.

The script (`assets/js/frontend/handlers/animated-button.js`) adds `.is-on` on touch and plays the clicks with animejs: Paper plane (letters fall away, plane flies, trail, "Sent" letters and check come in, read out in a live region; then back, the plane landing) and Icon cycle (the check pops). Edit Mode draws the widget on the server (no `content_template`), so a design chosen in the panel shows at once; colors and sizes are CSS variables and change without a redraw.

Check: `scripts/check-animated-button.mjs` (all 22 draw and change on hover, the clicks, a link, colors, reduced motion, phone with a tap, the panel and Edit Mode).
