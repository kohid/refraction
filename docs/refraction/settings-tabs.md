# Which tab a setting goes on (foundation, 0.152.0-foundation.1)

This is being built on the `foundation` branch and released as pre-releases (`v0.152.0-foundation.N`). It is not merged into `main` until it is finished.

## The rule

| Tab | What goes there | Examples |
| --- | --- | --- |
| **Content** | What the element shows, and how it behaves when someone uses it. | Text, pictures, links, the query, how a slider moves (slide or fade, autoplay), how a menu or off-canvas panel opens, step changes in a form. |
| **Style** | How it looks, including how it moves to look good. | Colours, type, spacing, borders, **Reveal animation** (how it comes into view), **Hover animation**, decorative motion (Connector's flowing line, Highlighted Text's drawing). |
| **Advanced** | Where it sits and when it shows, and code. | Margin and padding, position, Scrolling and Mouse effects, Sticky, Transform, visibility per device, CSS ID and classes, custom CSS, attributes. |

A motion that is part of how the element works (a carousel's transition, a menu opening, Animated Headline's whole point) stays on Content, next to the setting it belongs to. A motion that only makes it look better goes on Style.

## Reveal animation: one section per element

Every widget and container has **Style > Reveal animation** (section id `section_effects`, kept from Motion Effects so every hook on it still works):

1. **The widget's own entrance**, when it has one, under a heading with the widget's name: Before and After ("When it comes into view"), Pin Board (its reveal), Chart ("Draw in when shown"), Dynamic Container (its entrance).
2. **Reveal**: the Reveal effects for the whole element, its text or the elements inside a container (from `modules/motion-effects`).
3. **Classic entrance**: Entrance Animation, duration and delay.

Nothing moved in the saved data: every control keeps its id, so saved pages keep their settings.

**Entrances are the page author's choice (0.178.0).** No widget plays an entrance unless someone picks one: every widget's own entrance starts at None / off (Image Stack, Ring Diagram, Chart's draw-in and Stat Card's count-up used to be on by default). A new widget with an entrance follows the same rule: its main entrance control defaults to `''`/`none`; the controls that shape the entrance (duration, repeat, stagger) may have defaults, since they show only once an entrance is chosen.

### How a widget adds its own entrance

The shared section comes from the common controls (`includes/widgets/common-base.php`), so a widget cannot add to it in PHP. The widget registers its entrance in a section of its own on the Style tab, marked `rf_reveal_part`:

```php
$this->start_controls_section( 'section_intro', [
	'label' => esc_html__( 'Reveal animation', 'refraction' ),
	'tab' => Controls_Manager::TAB_STYLE,
	'rf_reveal_part' => true,
] );
```

In the editor, `assets/dev/js/editor/utils/reveal-parts.js` moves those controls to the top of `section_effects` once the common controls are merged in, and drops their own section. Elsewhere (Ask Claude, MCP `get_widget_controls`) they still show as that Style-tab section, which is also called Reveal animation.

## Main and inner containers

A main container is one at the top of the page; an inner container is one inside another (the editor's `isInner`, the classes `e-parent` and `e-child`). A feature meant for main containers only (a page section's look, such as Style > Texture) is kept off inner containers in two ways, so an inner container neither shows it nor inherits it:

1. Its section and controls have `hide_in_inner => true`: the panel of an inner container does not show them.
2. Its CSS is scoped to `.e-con.e-parent`, so a value pasted or copied onto an inner container draws nothing, and the CSS variables an inner container inherits from its parent are not used by it.

## Hover animation

**Style > Hover animation** (`section_rf_hover_motion`, `modules/hover-motion`), after Reveal animation. The per-state CSS hover animations some widgets have (Button's "Hover Animation" in its Hover tab) stay where they are, inside the style they belong to.

## Floating

**Style > Floating** (`section_rf_float`, `modules/floating-motion`), right after Hover animation, on every widget and container: an endless gentle motion (Up and down, Side to side, Figure of eight, Small circles, Breathe, Rock) that plays Always, While hovered (a tap on phones), While it is active (it or a container around it is open, current or chosen) or While selected (a click toggles it). See `floating-motion.md`.

## animejs, once

`assets/dev/js/frontend/vendors-anime.js` publishes animejs as `window.refractionVendors.anime`, registered as the `refraction-anime` script (about 27 KB gzipped: animations, timelines, timers, eases and springs, stagger, utils, scroll-linked playback, SVG and text splitting; Draggable, layout, animatable and WAAPI are left out until a feature needs them). The build maps every `animejs` and `animejs/...` import elsewhere to that global (`scripts/vite/shared/externals.mjs`), so a feature imports animejs as usual and lists `refraction-anime` as a script dependency (a widget's `get_script_depends()`, a module's `wp_register_script` deps). Pages that animate nothing never load it.

## Updates on the foundation line

A build whose version has `-foundation` (`Updater::channel()`) reads GitHub's release list instead of `releases/latest`, and takes the highest `-foundation` release. Main builds never see foundation releases (they are pre-releases), and foundation builds are never offered main releases.

## Checks

`node scripts/check-settings-tabs.mjs --site DIR --port N`: the tabs of a heading, button, container, Before and After, Pin Board and Chart; the order inside Reveal animation; a reveal and a hover animation chosen in the panel playing at once in the preview; and animejs loading only where it is used. `node scripts/check-floating-motion.mjs` covers Floating.
