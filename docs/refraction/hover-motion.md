# Hover Motion (0.151.0)

Module `modules/hover-motion`: Style > **Hover animation** on every widget (`common`) and container, after the Reveal animation section (it was on the Advanced tab until 0.152.0-foundation.1; see `settings-tabs.md`).

## Settings (all `frontend_available`)

- `rf_hover_fx`: lift, pop, press, tilt (follows the pointer), wobble, jelly, shake, swing (from the top), tada, heartbeat, spin, flip, pulse and float (loop while the pointer stays). Empty: none.
- `rf_hover_target`: auto (the first of: its buttons, icons, pictures; else the whole element), self, button, icon, image, title. Several matches all move, one after another (`rf_hover_stagger`, ms). Parts of elements inside it that have their own animation are left to them.
- `rf_hover_strength` (0.25 to 2: scales every amount), `rf_hover_duration` (ms), `rf_hover_feel` for the effects that hold and come back (lift, pop, press, tilt): springy (animejs `spring`), smooth, snappy, elastic.

## How it runs

`assets/js/hover-motion.js` (entry `hover-motion-frontend`, with animejs `animate`, `spring` and `stagger`) listens on the document (pointer over / out / move, tap on touch), so it needs no handler per element. On the site the elements with an animation are marked `data-rf-hover-own` from their `data-settings`; in the editor's preview the settings are read live from the element's container each time, and a change to any `rf_hover_*` setting plays the animation once on that element. The "whole element" of a widget is its content (`.refraction-widget-container` or first child), so the widget's own transforms are kept. Effects that hold (lift, pop, press, tilt, pulse, float) go back to rest when the pointer leaves; the others finish on their own. Nothing runs with `prefers-reduced-motion: reduce`. The script is enqueued on the site only when an element uses it (`refraction/frontend/before_render`), and always in the editor's preview.

## Check

`node scripts/check-hover-motion.mjs --site DIR --port N`

`node scripts/check-hover-parts.mjs --site DIR --port N [--part site|rest] [--effect grow|rf-pop] [--copy PAGE] [--only WIDGET]`: hovers every button of the list below (see its header).

## The buttons a widget draws by itself (0.214.0)

A widget's Button part brings the Button widget's Hover Animation with it. The other buttons a widget draws (arrows, page numbers, Load more, filters, close, submit, minus and plus...) get the same setting from **one list**, `classes/hover-parts.php` (`Hover_Parts`): widget, the style section the button belongs to, a short id, the label and the selector.

- `Module::add_part_settings()` adds `rfh_<id>_hover_animation` at the end of that section (hook `refraction/element/before_section_end`), with the section's own condition. The editor moves it, with every other Hover Animation setting of the widget, to Style > Hover animation > Each part, so the label is only the part's name ("Arrows").
- The setting writes the CSS variable `--rf-hover-fx` to the button. `hover-motion.js` reads it when the pointer, the Tab key or a finger comes, and gives the button the effect's class. So buttons a script draws later have it too, nothing is drawn again in Edit Mode and the page's markup does not change.
- `control_type => 'content'` is needed: on the site, settings that only write CSS are kept apart (`style_controls`) and the page would not load the effect's CSS file.
- Pro's widgets are in the same list, by name.

**A new widget button that is not a Button part: add it to the list, and run the check.** Two things the button's own CSS must respect:

- Center it with `translate`, not `transform: translate(-50%)`: every effect writes `transform`, so the button would jump.
- No `transform` of its own on hover while an effect is chosen: `&:not([class*="refraction-animation-"]):hover`. No `all: unset` in a strong selector either: it takes the effect's transform away.

Left out on purpose: what a script places with a transform of its own (cards of Image Stack and Timed Slides, points of Ring Diagram and 3D Product Viewer, thumbnails of Showcase Wheel, arrows beside the days of the Date field) and Animated Button, whose designs are hovers.
