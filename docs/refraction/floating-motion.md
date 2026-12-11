# Floating (every widget and container)

`modules/floating-motion` adds **Style > Floating** (`section_rf_float`) to every widget and container, right after Hover animation. It makes an element drift gently and endlessly, the way the Floating Container widget floats its box (`floating-container.md`), but on anything.

## Settings

| Control | Id | Notes |
|---|---|---|
| Float | `rf_float` | None (default), Up and down `bob`, Side to side `sway`, Figure of eight `drift`, Small circles `orbit`, Breathe `breathe` (grows and shrinks), Rock `rock` (tilts). |
| Floats | `rf_float_when` | Always (default); While hovered `hover` (a tap starts it on touch screens, a tap elsewhere stops it); While it is active `active`; While selected `selected` (a click toggles it). |
| Distance (px) | `rf_float_distance` | Up and down, Side to side, Figure of eight, Small circles. Default 10. |
| Grows by (%) | `rf_float_grow` | Breathe. Default 4. |
| Rock (deg) | `rf_float_tilt` | Adds a tilt to any motion but Breathe; Rock uses 4° when it is 0. |
| Time for one float (s) | `rf_float_duration` | Default 4. |
| Out of step with the others | `rf_float_out_of_step` | On by default: neighbours start at different points so they don't move in lockstep. |

"Active" means the element, or something around it, matches one of: `.is-active`, `.e-active`, `.is-current`, `.is-selected`, `.is-open`, `.current-menu-item`, `.swiper-slide-active`, `[aria-selected=true]`, `[aria-expanded=true]`, `[aria-pressed=true]`, `[aria-current]`, or holds a checked input. So a widget inside a tab, accordion item, slide, menu item or chosen form option floats while that item is the open or current one.

## How it works

- `assets/js/floating-motion.js` (entry `floating-motion-frontend`, script `refraction-floating-motion`, depends on `refraction-anime`). An animejs loop drives a phase; the script writes CSS variables `--rf-fl-x`, `--rf-fl-y`, `--rf-fl-r`, `--rf-fl-s` on the element, and the class `rf-fl` maps them to the individual `translate`, `rotate` and `scale` properties. Starting and stopping ease the motion in and out (600 / 700 ms) instead of jumping.
- Scrolling Effects (`modules/motion-effects/assets/js/motion.js`) write the same inline properties; they add the variables into their values with `calc()`, so an element can scroll-move and float at once. Reveal animations use `transform`, which adds to those properties by itself.
- The script loads only on pages that use a float: a hidden `rf_float_assets` control declares it (so it loads from the element cache too), and `refraction/frontend/before_render` enqueues it. The editor preview always has it.
- Off screen, a float pauses (IntersectionObserver). Visitors who ask for less motion (`prefers-reduced-motion`) see nothing float.
- Edit Mode: every element is set up from its live settings, and a change to any `rf_float*` setting (the panel, `$e.run`, undo, redo) restarts it at once, through the element's settings model `change` event.

## Entrances are off until chosen

Since 0.178.0 no widget plays its own entrance by default (`settings-tabs.md`): Image Stack and Ring Diagram start at None, Chart's "Draw in when shown" and Stat Card's count-up start off. Pages saved earlier with those defaults (nothing stored) now show the widget still; pick the entrance in Style > Reveal animation to bring it back.

## Check

`node scripts/check-floating-motion.mjs --site DIR --port N`: script loading only where used; Always, hover (and tap on a phone), selected and active; out of step; scrolling effects adding up; reduced motion; no overflow at 390 px; Edit Mode (a saved float plays, the panel's Floating section after Hover animation, a float chosen in the panel plays at once, None and Undo); widgets' entrances off by default; screenshots in `/tmp/floating-motion-shots`.
