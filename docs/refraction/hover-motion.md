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
