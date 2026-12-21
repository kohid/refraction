# Device Showcase (0.187.0)

A laptop, a tablet or a phone showing a screenshot, with floating cards around it. It is Phone Showcase without
the steps, text and buttons, and with a choice of device. Widget `refraction-device-showcase`, module
`modules/floating-container` (class `Device_Showcase extends Floating_Container`).

## Settings

- **Content > Device**: Device (Laptop, Tablet, Phone), then the model for that device:
  - Laptop: With a notch, With a camera, Classic (thick bezel).
  - Tablet: Tablet, Slim tablet, Mini tablet (upright), Sideways, Slim sideways.
  - Phone: every phone of Phone Showcase (`Phone_Showcase::devices()`, without the tablets).
  - Frame colour (Usual: silver laptop, black tablet and phone; the Phone Showcase colours; Custom), Screen picture,
    Picture fit (Fill, Scroll a tall picture, Whole picture), Screen background, Status bar and time (tablet and phone).
- **Content > Floating Cards**: the items. Each card is an empty container; put any widgets in it. A card is placed
  by its own Advanced > Position (Absolute, offsets in % of the device) and can be dragged by its handle in the editor.
- **Content > Layout**: Device On The Left, Center or Right (per screen size), Device Width (per screen size; the
  default depends on the device: phone 300px, tablet 420px, sideways tablet 600px, laptop 680px), Cards (Placed freely
  / One under another below the device; phones default to one under another), gap, width and alignment of stacked cards.
- **Content > Floating**: the Floating Container's float (animejs), off with reduced motion.
- **Style > Device**: glow colour and size, shadow, tilt, gentle float of the device itself.
- **Style > Hover**: the Floating Container's card hover.

## Markup

```
.rf-ds.rf-ds--<kind>
  .rf-ds__stage                 (as wide as the device; margins place it Left / Center / Right)
    .rf-ds__device              (.rf-phone markup from Phone Showcase, or .rf-laptop)
    .rf-fc                      (the Floating Container canvas, laid over the stage; holds the card containers)
```

The device sits beside `.rf-fc`, never inside it: the nested editor inserts children by index into the placeholder
(lesson 179). Phone and tablet frames reuse Phone Showcase's `.rf-phone` CSS (stylesheet `refraction-interactions`);
the laptop is drawn in `modules/floating-container/assets/scss/frontend.scss` with container query units so it
scales as one piece.

The editor preview (`content_template`) draws the same markup from `template_data()` (models, usual colours, the
status bar HTML).

## Check

`node scripts/check-device-showcase.mjs --site DIR --port N [--shots DIR]`: each device on the site (desktop), the
phone view (device fits, cards stacked under it, the widget box holds them, no overflow), and in Edit Mode a new
widget's three empty Floating Card containers, every device / model / colour / side setting, a card drag writing its
% offset, and the mobile view. The `dynamic` preset of `check-edit-and-site.mjs` has a saved Device Showcase.

## Slideshow, screen settings, Main Container Height (0.188.0)

- **Content > Slides** (up to 20, `MAX_SLIDES`): each slide's Title (alt text when the picture has none), Screen
  picture and its own Screen Background (`{{CURRENT_ITEM}}.rf-ds__shot`). The single `screen` of 0.187.0 is a hidden
  control now: slide 1 shows it until it has its own picture. A slide without a picture shows the plain-page sketch
  with its number, so slides can be told apart.
- **Content > Screen**: Screenshot (fill from the top, full width scrolling, whole), **Image Resolution**
  (`Group_Control_Image_Size`, name `screen_image`; not for dynamic images), and for pictures that do not scroll
  **Position**, **Attachment**, **Repeat**, **Display Size** (with Custom width), as a background's: the picture is
  the shot's `background-image`; Default keeps what the Screenshot choice sets. Screen Background for every slide.
- **Content > Slideshow**: Screen Change (slide in like an app, fade, zoom, at once; `rf-ds--change-*`), Play By
  Itself (default on, 4 s; pauses while pointed at, used with the keyboard (`:focus-visible`; a clicked or tapped dot
  or arrow keeps focus and must not stop it, 0.192.2), off screen or in a hidden tab; never with reduced motion; it
  plays in the editor too, and a slide picked with a dot or arrow plays on from there), Tap The Screen For The Next Slide (a swipe always works), Dots
  (default on), Arrows. Style > Dots And Arrows: colours and sizes.
- **Floating Cards > a card > Shown On Slide** (`item_slide`, added through Floating Container's `item_fields()`):
  0 on every slide; a number: the card pops in with that slide (`.rf-ds-off` while hidden: opacity 0,
  `transform: scale(.85)`, no pointer; its grip hides too). Cards of another slide than the first get `rf-ds-off`
  from PHP already (no flash).
- **Layout > Main Container Height** (`--rf-ds-h`, the min-height of `.rf-ds`, a one-column grid) and **Device Up Or
  Down** (`align-content`).

Markup: `.rf-ds__screen > .rf-ds__shots > .rf-ds__shot[data-slide]` (is-active / is-past); dots
`.rf-ds__dots > .rf-ds__dot` in the stage under the device (in the flow; the cards' canvas stops above them, bottom
inset `--rf-ds-room`, so a card's % stays of the device); arrows `.rf-ds__arrow--prev|next` in `.rf-ds__device`. The
config is `data-rf-ds` (`n`, `autoplay`, `interval`, `tap`, `cards`: each card's slide number). Script:
`assets/js/frontend/handlers/device-showcase.js`, a subclass of the Floating Container handler. In the editor it
follows the panel: opening a slide's row (`activeItemIndex` with `.refraction-control-slides .editable`) shows that
slide, opening a card's row or choosing the card (`refraction-element-editable`) shows the card's slide. Such a slide
is held (`pick( index, true )`) while that row is open or that card is chosen: the editor sends nothing when a row
closes, so `hold()` checks every 0.6 s and playing goes on once neither is the case (0.192.2; before, any pick in the
editor stopped it for good).

## 0.189.0: Card Motion

**Card Motion** section (after Floating; `card_motion` and `motion_*`, all `frontend_available` with
`render_type: none`, so the editor's preview restarts the motion at once). The cards move together, on top of each
card's own Floating:

- **Circle around the device**: a ring about the device's centre, Ring Size % of the device (default 125; 100 runs
  along its edges), Shape oval (the device's) or circle, Places On The Ring evenly spaced (cards of another slide give
  up their place and the others close up smoothly) or where I put them (each keeps its distance and starts where it
  was placed), Time For One Turn (30 s), Direction, Stop While Pointed At (default on, mouse only).
- **Orbit with depth**: the same ring seen from above (Ring Height %, default 30), cards at the back smaller (Size At
  The Back, 65 %) and behind the device: the root gets `rf-ds--motion-orbit`, which gives `.rf-ds__device` z-index 1;
  the script gives cards in front z-index 2, those behind 0.
- **Follow the mouse**: each card at its own fixed depth moves away from the mouse (Distance, px); nothing on touch.
- **Wave** / **Breathe**: rise (px) / grow (%) one card after another, Time For One Wave.
- **Fly out from the device**: the cards wait small behind the device and come out one after another the first time
  the section is 30 % on screen (Time To Fly Out); then the device goes back under them.

Script `card-motion.js` (owned by the Device Showcase handler). One animejs loop is the clock; each frame reads the
device's and each card's layout place (offsetLeft/Top: the float, the motion and the device's own float do not move
them), then writes `--rf-ds-mx`, `--rf-ds-my` (px) and `--rf-ds-ms` (scale), which `.rf-ds .rf-fc > .e-con` adds to
the floating's `translate` and `scale`. It runs only while `--rf-fc-pos` is not `static` (cards around the device),
restarts when the width changes (a ResizeObserver) or a Card Motion setting changes (also by undo), pauses off screen,
and never starts with reduced motion. A card being dragged in the editor keeps still.

Check: `scripts/check-device-showcase.mjs` (motion part: ring and spacing, travel and direction, hover stop, orbit
depth with `elementFromPoint`, mouse follow, wave and breathe, fly out before and after it is seen, phones, reduced
motion, editor preview).
