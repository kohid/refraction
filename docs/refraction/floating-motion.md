# Floating (every widget and container)

`modules/floating-motion` adds **Style > Floating** (`section_rf_float`) to every widget and container, right after Hover animation. It makes an element drift gently and endlessly, the way the Floating Container widget floats its box (`floating-container.md`), but on anything.

## Settings

| Control | Id | Notes |
|---|---|---|
| Floating Motion | `rf_float` | None (default), Up and down `bob`, Side to side `sway`, Figure of eight `drift`, Small circles `orbit`, Breathe `breathe` (grows and shrinks), Rock `rock` (tilts). |
| When It Floats | `rf_float_when` | Always (default); While hovered `hover` (a tap starts it on touch screens, a tap elsewhere stops it); While it is active `active`; While selected `selected` (a click toggles it). |
| Distance (px) | `rf_float_distance` | Up and down, Side to side, Figure of eight, Small circles. Default 10. |
| Grows By (%) | `rf_float_grow` | Breathe. Default 4. |
| Rock (deg) | `rf_float_tilt` | Adds a tilt to any motion but Breathe; Rock uses 4° when it is 0. |
| Time For One Float (s) | `rf_float_duration` | Default 4. |
| Out Of Step | `rf_float_out_of_step` | On by default: neighbours start at different points so they don't move in lockstep. |
| Each At Its Own Speed | `rf_float_own_speed` | 0.180.0, on by default: each float takes 0.82x to 1.18x the time (a fixed spread by its place on the page), as in the Floating Container. |
| Stop Floating Under The Mouse | `rf_float_pause_hover` | 0.180.0, on by default, for Always and While it is active: the loop pauses while a mouse points at it (not on touch). |
| Limit On | `rf_float_edge_sides` (+ `_tablet`, `_mobile`, ...) | 0.181.0, main containers. Since 0.184.0 per screen size: None (`none`, the default: nothing kept inside), All sides (`all`), or Left / Top / Right / Bottom only. A screen size left empty takes the next larger one's choice. Before 0.184.0 it was one setting and '' meant All sides; a saved '' now counts as nothing chosen. |
| Edge | `rf_float_edge` (+ `_tablet`, `_mobile`, ...) | 0.180.0, containers only, shown on main (outermost) containers (it applies once Limit On is not None): DIMENSIONS in px, 20 on each side by default, 0 at least. |

The labels follow the Floating Container's (0.180.0).

## The main container's Edge (0.180.0)

An element never floats nearer the edges of the outermost container it sits in (`.e-con` / `.refraction-section`
with no container around it) than that container's Edge. The script measures where the element rests (its box less
the float drawn now) against the main container's box less its Edge, and scales the float's reach on each side down
to the room left there (`reach()`), so the motion stays smooth; it never pushes an element that already rests nearer
than the Edge. Measured again on resize, on `load`, when an element comes into view (hidden ones are not limited
until then), and in Edit Mode when an Edge changes. Rotation and Breathe are not limited.

- The panel: the Edge control is in a container's Style > Floating; an inline editor script adds `rf-fl-inner-con` to
  `#refraction-panel` when an inner container's panel opens (hook `panel/open_editor/container`), which hides it.
- Site: `edge_attribute()` (`refraction/frontend/container/before_render`) writes `data-rf-fl-edge` on a main
  container only when Limit On is something other than None on some screen size (0.184.0), as
  `{"": [t, r, b, l], "_mobile": [...], "sides": {"": "all", "_mobile": "none"}}` (an Edge of 20 on every side for
  the desktop is left out); the script turns it back into settings and reads the screen size's Limit On and Edge
  with `getResponsiveControlValue()` (inheritance like any responsive control). Nothing written: no limit. In Edit
  Mode the same comes from the container's live settings (defaults included). No CSS is printed for it.
- The control is a text-field DIMENSIONS control, which has no minimum: PHP and the script both treat a negative
  value as 0.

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

`node scripts/check-floating-motion.mjs --site DIR --port N`: script loading only where used; Always, hover (and tap on a phone), selected and active; out of step; scrolling effects adding up; reduced motion; no overflow at 390 px; Edit Mode (a saved float plays, the panel's Floating section after Hover animation, a float chosen in the panel plays at once, None and Undo); widgets' entrances off by default; 0.180.0: every widget has the full Floating set, Stop Floating Under The Mouse, the Edge (default, 0, the phone's own, `data-rf-fl-edge` only when changed, Edit Mode: on main containers only, applied at once); screenshots in `/tmp/floating-motion-shots`.

## Absolute widgets kept inside (0.181.0)

The main container's Edge (heading *Keep Inside This Container*: Limit On + Edge) also applies to every element with
Position: Absolute (`.refraction-absolute`) inside it, except Floating Container items (their canvas has Past The
Edges):

- Site and preview: `keepInside()` measures each one (its box less its float and its current correction) and moves it
  back inside with `--rf-edge-x / -y`, drawn by the class `rf-edge` as `translate` (and added into `.rf-fl`'s
  translate for one that also floats). Its saved offsets stay as they are. Run on start, `load`, fonts ready, resize,
  `element_ready`, and in Edit Mode every 400 ms (offsets and sizes change there without a new render). Reduced motion
  turns the floats off, not this.
- Editor drag (`assets/dev/js/editor/elements/views/behaviors/widget-draggable.js`): on `drag` and `dragstop` the
  position jQuery UI is about to set goes through the preview's `refractionFloating.limitDrag()`, so the widget stops
  at the Edge and the offsets written at the drop are inside. While dragged (`dragging()`), no correction is drawn.
- `Limit On` other than All sides is written in `data-rf-fl-edge` as `"sides"`; the sides not limited have no limit
  for floats or for Absolute widgets.
- The script loads on pages with an Absolute element too (`rf_float_assets` conditions, `maybe_enqueue()`).

Check: `check-floating-motion.mjs` (Absolute out at top left shown 20px inside; Right only; phone; reduced motion; a
drag past the top left stops inside and saves inside offsets).
