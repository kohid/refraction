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

Content > Button: Design (0.199.0: pictures of the 22 designs, the button above and pointed at below), Text (dynamic tags), Text after a click and Back after (Paper plane), **Acts as** (0.163.0: a link or a button; Steps: Back; Steps: Next; Form: Submit, see below), **Controls** (0.164.0: which Steps widget, see below), Link (empty: a `button type=button` that plays its click; not offered while it acts as a form button), Icon (the design's own, one you choose, or none; 0.164.0: every design takes a chosen icon, the 13 without one of their own have none until one is chosen), Alignment (per device: left, center, right, full width), Button ID, **Show the hover look in Edit Mode** (to see and set the hover look while editing; visitors never see it unless they point or tap).

Style (0.163.0; every color and size left empty keeps the design's own):

- **Button**: font (its size scales the whole button); Normal / Hover tabs: Button color, Text color, and on Hover a Box shadow; Padding, Smallest width (per device), Box shadow (replaces the design's own shadow).
- **Border and corners**: Border (the design's own, none, solid, double, dotted, dashed, groove), width (per device), color Normal / Hover; Rounded corners. The designs that draw their edge themselves (Nebula, Running border, Rainbow, Gradient glow, Paper plane, Gradient ring, Space and the two text wipes) leave the border out and say where their edge is set: in their own section.
- **Gradient border** (0.164.0, every design): on/off, width, angle, colors 1-3 for Normal and Hover, the gradient stays / runs along the edge / turns round, all the time or on hover, and how long once round. It is a real element, `span.rf-ab__frame` (first in the button, `inset: 0`, `border-radius: inherit`, z-index above the parts), a gradient masked to a ring as wide as its padding (`mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)`). No `::before` / `::after`, so it leaves the pseudo elements the designs draw with alone, and it moves with the button. Turning animates a registered angle (`@property --ab-gb-turn`) in a `conic-gradient`; running moves a 300% background.
- **Icon** (a design with its own icon, or any design with a chosen one): Size (per device), Space to the text, Position (before or after the text), Color Normal / Hover, Motion on hover (the design's own, none, forward, back, up, down, grows, spins round, nudges again and again) and how far it moves.
- **Effect and motion**: Effect speed (times the design's own time), Easing (the design's own, smooth, ease, starts slow, ends slow, slow at both ends, even, overshoots and settles, snappy), Button on hover (lifts, grows, lifts and grows, shrinks, tilts), Button when pressed (shrinks, pushes down), Asks for attention (pulses, wobbles, bounces, shakes) and every how many seconds.
- **Design: <name>**, only for the chosen design, its own settings from its reference:

| Design | Its own settings |
| --- | --- |
| Soft fill | Fill colors start and end, the side the fill comes from (left, right, bottom, top), raised or flat |
| Angled frame | Slanted color, outer frame color, corner marks on hover, outer frame gap, the side the color slides in from |
| Icon cycle | Check color, time for the icons to go round, rise on hover |
| Color bloom | Circle colors 1-3, time between the circles, the text rolls up or stays |
| Invert sweep | Sweep color, the sweep turns the colors round / covers / softly turns them, the side it comes from |
| Nebula glow | Glow colors 1-3, edge thickness, glow turn time (and on hover), stars shown or hidden |
| Arrow reveal | Mark (», →, ›, ➜, +, ✓), its color, the room it takes |
| Slide fill | Fill color, the text squeezes or stays |
| Growing pill | Pill color, pill color on hover (0.164.0), pill size before hover; Button color Normal / Hover now fills behind it (it had none) |
| Glow orb | Orb colors 1-3, orb size (and on hover), blur, turn time |
| Running border | Band colors 1-4, edge thickness, run time, runs on hover or all the time |
| Rainbow text | Rainbow colors 1-3, edge thickness, edge blur, rainbow or plain text |
| Gradient glow | Gradient colors 1-3, angle, edge thickness, glow size |
| Paper plane | Letter wave color, face color at the bottom, running light on hover |
| Shine | Shine color, width, crossing time, on hover or all the time |
| Gradient ring | Ring colors 1-3, angle, edge thickness |
| Stacked shadow | Layer 1 and 2 colors, lift on hover |
| Space | Edge colors 1-4, edge thickness, stars, glow behind the text |
| Gold shimmer | Dark and light gold, edge thickness, shimmer time |
| Outline wipe | Fill color, outline thickness, bar thickness, glow size |
| Underline wipe | Fill color, line color, thickness and gap |

Circle arrow has no section of its own: its look is the button color (Normal / Hover), the icon and the border.

0.162.0's "Effect colors 1-3" (`c1`-`c3`) became each design's named colors (`<design>_c1`...), which write the same `--ab-c1`...; the old settings are kept as hidden controls so pages saved with them keep their colors.

## 0.199.0: review of the widget

Fixed:

- **A theme's button colors no longer take over.** Twenty Twenty-One styles `button:not(:hover):not(:active):not(.has-background)`, heavier than the designs, so a button without a link lost its colors. Every selector on the button now repeats its class (`$own` in `frontend.scss`, three times; `BTN` in the widget's selectors, four times, so the panel stays above the designs). **A new rule on `.rf-ab__btn` must use them.** Site Settings > Buttons hover colors do not change a design either.
- Invert sweep: the sweep passes over the text, so the text turns round too (it was white on white); "Covers with its color" goes under the text, which takes the button's color (or the hover text color).
- Phone: a long text wraps in every design (the two wipes were one line; their filled copy is now uncovered with a clip, `--ab-wiped`, so it has the same lines as the text); Paper plane breaks between words; Smallest width never passes the screen (`min(…, 100vw - 3rem)`).
- Typography (capitals, letter spacing) reaches Nebula glow and Space; a chosen icon in Space is white like its text.
- No text: only the icon, in the middle, and **Name for screen readers** (`aria_label`).
- The keyboard focus ring is blue (`--ab-focus`), not the text's color.
- Edit Mode: a typed text changes in place (`bind()`, no server call), except in Paper plane, whose letters are elements of their own, and when the text becomes empty or stops being empty.
- Form: Submit plays or shows it is busy only when the form is really being sent (a `submit` event nobody stopped): Paper plane and Icon cycle play their click, the others show a turning ring (`.is-busy`, `aria-busy`); a second press does not send twice; back on the page it is ready again.

Added:

- **Play the click, then open the link** (Paper plane and Icon cycle, on by default): a plain click on a link to another page waits until the click has been seen (0.9 / 0.65 s). Not for a new tab, a place on the same page, a modified click, reduced motion or Edit Mode.
- **Icon cycle: its own icons**: the three that take turns on hover and the one after a click.
- **Click effect** (every design): Ripple or Sparks, and its color.
- **Button on hover**: Follows the pointer (a mouse only) and Stays put (not the design's own move either).

The pictures are made from the widget itself: `node scripts/make-animated-button-pictures.mjs --site DIR --port N` after a design's look changes, then build again.

Check: `scripts/check-animated-button-more.mjs` (a heavy theme stylesheet, contrast of the hovered text read from the pixels, phone, forms, links, effects, Edit Mode, the pictures). Saved page: `check-edit-and-site.mjs --preset buttons`.

## Acting as a Steps widget's Back, Next or Submit (0.163.0)

Put Animated Buttons in a form (anywhere in it, for example in a row after the Steps widget) and set **Acts as** to Steps: Back, Steps: Next or Form: Submit. With all their own settings, they take the place of the Steps widget's own buttons:

- Server: Back and Next are `button type=button`, Submit `button type=submit`, each with `data-rf-step-role`. `Editor_Forms::has_submit()` counts an Animated Button acting as Submit, so the Steps widget prints no Submit of its own and the form has one.
- Site (`form-builder` frontend.js, `syncStepRoles()` / `bindStepRoles()`): on each step change the Steps widget's own Back, Next (and Submit) that have an animated stand-in get `.rfb-step-replaced` (hidden), and each animated button's widget gets `.rf-ab-step-off` where its own would be hidden (Back on the first step, Next on the last, Submit before the last). A click on the animated Back or Next clicks the own one, so the step's checks and the step change stay the Steps widget's; Submit sends the form natively (the form checks every step first).
- Edit Mode (`previewSteps()`): the same, and the animated buttons that do not show on the step stay in place faded (opacity .35, dashed outline) so they can still be clicked and edited; a click on the animated Back or Next moves the preview (and selects that button, as any click in Edit Mode does). An Animated Button drawn again (a setting changed) sends `refraction:step-role` so the Steps widget sorts them at once.
- Without a Steps widget, Submit still submits its form; Back and Next do nothing.

**Controls (0.164.0).** With more than one Steps widget on a page, "Controls" says which one a button drives. Edit Mode fills the list (`assets/js/editor.js`, `animated-button-editor`) with the page's Steps widgets named by their step titles ("Steps 2: Extras → Notes"; the value is the element id), and "Pick it on the page" takes the Steps widget clicked in the preview (the Connector's way of picking: capturing mousedown / click, Esc cancels). The button carries `data-rf-step-target`. `stepRoleButtons()` gives each Steps widget the buttons aimed at it, anywhere on the page, plus the buttons aimed at none inside its form when it is the form's first Steps widget (in Edit Mode, the page's first). On the site the Steps widgets of one form make one run of steps, so a button aimed at any of them drives that run; a Submit outside the form sends it (`requestSubmit()`). `TARGETS` in the editor script lists the widgets a button can drive, for more kinds later.

Check: `scripts/check-animated-button-steps.mjs` (Edit Mode, the panel note, and on desktop and phone: which buttons show on each step, the required field stopping Next, Back, Submit sending the form).

## How it works

Markup (`widgets/animated-button.php`): `div.rf-ab.rf-ab-design-<key>` > `span.rf-ab__wrap` > `a|button.rf-ab__btn.rf-ab--<key>` > the design's parts (`rf-ab__text`, `__fill`, `__shape`, `__layers`, `__stars`, `__wipe`, letters...). The Style tab writes `--ab-*` variables on `.rf-ab`; each design reads them with its own fallbacks.

Hover looks are CSS (`assets/scss/frontend.scss`), written once per design with the `on()` mixin: `:hover` only under `(hover: hover)`, plus `.is-on` (set by the script for a moment on a tap or pen press), `:focus-visible` (keyboard), and the Edit Mode switch (`.refraction-editor-active .rf-ab-preview-hover-yes`). Times are `calc(<design's> * var(--ab-speed, 1))`. A repeated class (`$own`, see 0.199.0) resets what themes put on every button and link. Reduced motion: no animation and no transition.

The script (`assets/js/frontend/handlers/animated-button.js`) adds `.is-on` on touch and plays the clicks with animejs: Paper plane (letters fall away, plane flies, trail, "Sent" letters and check come in, read out in a live region; then back, the plane landing) and Icon cycle (the check pops). Edit Mode draws the widget on the server (no `content_template`), so a design chosen in the panel shows at once; colors and sizes are CSS variables and change without a redraw.

The settings for all designs (0.163.0): hover colors swap variables on hover (`--ab-bg: var(--ab-bg-h, var(--ab-bg-n))`, the panel writing the normal color as `--ab-bg` and `--ab-bg-n`), so every design's parts take the hover color with no rule per design; the border, icon color and hover shadow are selectors on the button and its hover states (`hover()` in the widget, the same states as `on()`); easing, icon motion, hover move, press and attention are wrapper classes (`prefix_class`: `rf-ab-ease-*`, `rf-ab-icon-*`, `rf-ab-move-*`, `rf-ab-press-*`, `rf-ab-attn-*`). The hover move and press use `translate` / `scale` / `rotate` on `.rf-ab__wrap`, and attention a `transform` animation on it, so none of them fights the design's own `transform` on the button.

Check: `scripts/check-animated-button.mjs` (all 22 draw and change on hover, the clicks, a link, colors, reduced motion, phone with a tap, the panel and Edit Mode; 0.163.0: each design's own settings and the settings for all, on the site, in the panel and in Edit Mode).
