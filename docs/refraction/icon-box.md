# Icon Box and Image Box additions (0.43.0)

- **Title Margin** (Style > Content > Title, Icon Box and Image Box): the title's margin on every side, per device.
  Set to 0 it removes the margin a theme gives headings (Title Spacing only set the space under it). Once set it takes
  over Title Spacing.
- **More Icons** (Icon Box, Content): a repeater of icons shown after the main one, in the same `.refraction-icon-box-icon`
  holder, each a `.refraction-icon` (so Style > Icon applies: view, colors, size, padding, border, rotation, hover
  animation). Each can have a link (with a label for screen readers), its own icon color, background (stacked and
  framed views), duotone second color and size. Laid out inline so the row follows the box's alignment; Style > Icon >
  *Space Between Icons* (`--rf-icon-box-icons-gap`).
- **Icon Animation** (Style > Icon): pulse, float, bounce, spin, swing, shake, heartbeat (looping), fade in, zoom in
  (once); *Play* all the time, while the box is hovered, or once when it comes into view (the `icon-box` frontend
  handler adds `is-visible` with an IntersectionObserver); *Duration* and *Delay Between Icons* (each icon has
  `--i`, its place in the row). Off with reduced motion. Classes on the widget: `refraction-icons-anim-<name>`,
  `refraction-icons-anim-on-<loop|hover|view>`; keyframes `rf-ib-*` in `icon-box.scss`.
- Fixed with it: the editor's image details request no longer warns for an image given by its address only.

Check: `node scripts/check-iconbox-navpanel.mjs --site DIR --port N`.

## 0.44.0

- The box titles have `margin-block: 0` of their own (`icon-box.scss`, `image-box.scss`), so a theme's heading margin
  does not show; Title Spacing and Margin still set it.
- **Icon Layout** (Icon Box, Content): *In a row* or *Arrange freely*. The icons sit in one inline
  `.refraction-icon-box-icons-area` (it follows the box alignment). Arranged freely, the area is
  `--rf-icons-area-w` × `--rf-icons-area-h` (Style > Icon > Area Width / Height) and each icon is centered on its point:
  `--x` / `--y` (Across / Down, %), turned by `--r` (`rotate`) and layered by `--z`; the main icon's are under Style >
  Icon > Main Icon, each More Icon's in its own item. `translate` and `rotate` leave `transform` to the animations.
- **Button and description display** (Image Box and Icon Box, `Box_Extras_Trait` in
  `includes/widgets/traits/box-extras-trait.php`, styles `assets/dev/scss/frontend/partials/_box-extras.scss`):
  *Show The Description* as text, cut to a number of lines (`--rf-box-lines`, with *Full Text In A Tooltip*), or as a
  tooltip (`.refraction-box-tooltip`, shown on hover or keyboard focus, above or under the box); a Button (text, link,
  icon, filled / outline / text link) with Style > Button and Style > Tooltip sections.

## 0.45.0

- **Each icon's own style.** `add_own_icon_controls()` in `includes/widgets/icon-box.php` gives one icon: *Normal* /
  *Hover* tabs (icon color, duotone second color, background, border color; Hover applies while the box is hovered or
  has keyboard focus), size, padding, border width (solid), border radius, rotate (`rotate` on the inner `i` / `svg`,
  so it does not fight the free arrangement's turn or the animations), opacity, box shadow, and an animation with its
  duration and delay. It is used twice: in the More Icons repeater (names without a prefix, so the 0.43 `color`,
  `background`, `duo` and `size` values keep working) and in the new **Style > Main Icon** section (`main_icon_*`; the
  main icon carries `refraction-icon--main`). The main icon's Across / Down / Turn / Layer moved there too.
- Selectors are `{{WRAPPER}}.refraction-widget-icon-box .refraction-icon-box-icon <icon>`, more specific than Style >
  Icon (also its hover), so an icon's own setting always wins and an empty one leaves Style > Icon in charge.
- **Per-icon animation**: the box's animation is now set as variables on each icon (`--rf-ib-box-anim`,
  `--rf-ib-box-count`, `--rf-ib-box-wait`) and the Play rules use `var(--rf-ib-anim, var(--rf-ib-box-anim, none))`;
  an icon's own choice sets `--rf-ib-anim` / `--rf-ib-count` / `--rf-ib-wait` ("None" stops it). Play, Duration and
  Delay Between Icons are always shown, since they also serve icons with their own animation. Fade in and Zoom in end
  on the icon's own opacity (`--rf-ib-opacity`).

## 0.46.0

- The description display moved into `Text_Display_Trait` (see `text-display.md`), shared with Text Editor and other widgets; cut text gains a Show more / Show less toggle. Saved settings keep working (same control names).

## 0.48.0

- **Hover tab = Normal tab.** `add_own_icon_controls()` now builds both tabs with `add_icon_state_controls()`: Normal keeps
  the names it had (`color`, `background`, `size`, ...; `main_icon_*` for the main icon); Hover uses `hover_*`
  (`hover_color`, `hover_background` and `hover_border_color` existed already). New in both: **Scale** (`scale`, so it
  does not fight the free arrangement's `translate` / `rotate` or the animations' `transform`). Hover's **Hover
  Animation** sets `animation-name` itself (it beats the Play rules) and starts at once; "Stop while hovered" sets
  `none`. **Hover Change Time** sets the icon's `transition-duration` (icons already have `transition: all`; the
  symbol's `rotate` got its own transition).
- **When Hover starts**: Style > Icon (Hover tab) > *Each Icon's Hover Starts When*: the box is hovered (default; the
  0.45 behaviour) or the icon itself, prefix class `refraction-icons-hover-on-<box|icon>`.
- The panel's icon preview draws SVG libraries (Solar, Phosphor) from their SVG JSON (`controls/icons.js`); it showed
  nothing before.

## 0.103.0

- **Box hover animation**: Style > Box > Hover has **Hover Animation** (the Button widget's list: Grow, Shrink, Pulse,
  Float, Bob, Buzz...) for the whole card, on the Image Box (`ib_box_hover_animation`) and the Icon Box
  (`icb_box_hover_animation`). `Box_Style::controls( ..., [ 'animation' => true ] )` adds it and
  `Box_Style::animation_class()` puts `refraction-animation-<name>` on the wrapper (site and editor template). The box's
  Change Duration now eases `transform` too, so animations that move the card keep their easing.
- **Icon Box > Style > Box** has the Image Box's Box settings (`icb_box_*`): Normal / Hover background, border, rounded
  corners, shadow, padding, cutting the content to the corners.
- **Fix: Image Box with Reveal text in Edit Mode.** Reveal's text effect (words, lines, letters) splits the text and keeps
  the original markup to put back on teardown. The Image Box with the optimised markup has no inner wrapper, so the text
  root is the widget element itself, which the editor draws again in place: the teardown then wrote the old markup over
  the new one, so title, description and image never changed in Edit Mode (and the text showed twice). Teardown now puts
  the text back only while its split words are still there (`modules/motion-effects/assets/js/reveal.js`).
  Check: `node scripts/check-box-hover.mjs --site DIR --port N`.


## 0.179.0: Icon Animation shared with Icon and Icon List

Style > Icon > **Icon Animation**, **Play**, **Duration** and **Delay Between Icons** now come from
`includes/widgets/traits/icons-motion-trait.php` (`add_icons_motion_controls()`), and the styles from the
`rf-icons-motion()` mixin in `assets/dev/scss/frontend/partials/_icons-motion.scss`, which Icon Box, Icon and Icon List
include. Names, classes and compiled CSS weights are the same as before for Icon Box (the widget class is in `:where()`),
so saved pages are unchanged. Icon and Icon List hide Play, Duration and Delay while the animation is None; Icon Box
keeps them, as they also play each icon's own animation. "While hovered" means the box (Icon Box), the icon (Icon) or
the item's row (Icon List). "Once, when it comes into view" uses `handlers/icon-box.js`, registered for all three.

- **Icon**: the widget is exactly its icon's height (`.refraction-icon-wrapper { line-height: 0 }`; the icon is an
  inline-block that took the page's line-height and left about 7px under it). Its styles are `widget-icon.css`.
- **Icon List**: Content > Icon List > **Icon View** (Default, Stacked, Framed) and **Shape** (Circle, Rounded, Square),
  classes `refraction-icon-list--view-*` / `--shape-*`. The shape is drawn on the symbol (svg or i), so the Gap still
  works. Style > Icon: Stacked has **Icon Color** (white) and **Background Color** (primary); Framed has **Frame Color**
  (primary) and **Background Color**; Hover has Background and Frame colors; **Space Around The Icon**, **Frame Width**
  and **Border Radius** (over the Shape). Shaped items get a 0.5em gap that Space Between replaces. Each icon carries
  `--i` (its index) for the delay between icons.

Check: `node scripts/check-icon-widgets.mjs --site DIR --port N` and `node scripts/check-edit-and-site.mjs --preset icons`.

## 0.203.0: another animation on hover

Icon, Icon Box, Icon List and Content Text's Icon List: the Icon Animation has a Normal and a Hover tab. **Icon Animation
On Hover** (`icons_hover_anim`): the same as now, stand still, any of the resting ones, Jelly, Flip, Fly through, or a held
Grow, Shrink, Lift, Nudge, Tilt, Turn; with Play (`icons_hover_play`) and Duration (`icons_hover_duration`). The hover
animation is added after the resting one (`--rf-ib-now`), so the resting one does not start over. Styles:
`rf-icons-hover` in `_icons-motion.scss`.
