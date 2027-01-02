# Dual Button

Module `modules/dual-button` (0.233.0), widget `refraction-dual-button`, free. Two whole core Buttons drawn as one pair:
a main one and a quiet one, or two that are alike. The looks are our own CSS.

## How it is made

- Each button is the core Button (`Part_Controls`, prefixes `btn` and `btn2`): every Content and Style setting of the
  Button widget, without its Alignment (the pair has one).
- Markup: `div.rf-db.rf-db--<look>.is-apart|is-joined|is-tray` > `div.rf-db__row` > `.rf-db__item.is-1`,
  `.rf-db__mid`, `.rf-db__item.is-2`. Looks and which settings each one has: `classes/looks.php`.
- **Who wins:** look colors weigh (0,4,0) with their hovers in `:where()`, look sizes (0,3,0), Both Buttons next, a
  button's own Style last. A button's own background or border also removes what the look draws in its place
  (gradient, gradient ring, poured color): `selectors` in `register_button_style()`.
- **One formula for every direction:** settings write `--rf-db-v` (1 stacked) and `--rf-db-first`; each button has
  `--rf-db-l` (1 when it leads). Cuts, corners, seams and hovers are worked out from them, `--rf-db-rtl` turns them round.
- **Text on a fill** is black or white, whichever reads better (`oklch( from … )`, white where the browser cannot).
- The script (`handlers/dual-button.js`) is only for Sliding highlight (animejs) and Light follows the pointer. Without
  it the highlight stays on the button it rests on.

## The looks

| Group | Looks |
|---|---|
| Two buttons | Filled and outline, Filled and tinted, Two colors, Two outlines, Filled and a text link, Two text links, Gradient, Glass, Glow, Raised, Hard shadow, Cut corners, App store, Button and round icon |
| In one piece | Joined, One outline, In a tray, Slanted cut, Arrow cut, Overlapping, Ticket, Between two lines |
| Moving | Sliding highlight, Fills from the middle, Light follows the pointer, Opens apart |

Pictures of the looks in the panel: `scripts/make-dual-button-pictures.mjs`, then build again.

## Settings

- **Content:** Look (the look, where the highlight rests, Hover Together and how strong); First Button; Second Button
  (each with a small text above or below); Between The Buttons (nothing, a line, a word, an icon; beside them or over the
  seam); Layout for each screen size (side by side or stacked, widths, alignment, which is first, space).
- **Style:** Look (main and second color, text on them, line, angle, depth, cut, speed), Both Buttons (typography,
  padding, corners, smallest height), First Button, Second Button and their icons, Small Text, Between The Buttons,
  Box Around Both.

## Phones and access

44 px to tap; buttons that stand apart go under each other when they do not fit; joined ones wrap their words. Keyboard
focus shows in every look. With reduced motion nothing moves. The round button keeps its text for screen readers.

## Not in it

It does not work as a form's Steps Back and Next: use Animated Button's "Acts as" for those.

## Check

`scripts/check-dual-button.mjs --site DIR --port N --shots DIR`; the `buttons` preset of `check-edit-and-site.mjs`.
