# 3D Product Viewer

Widget `product-viewer`, module `modules/build-scene` (0.204.0-foundation.5). Visitors turn a product, come closer, and
open the points on it.

## Using it

1. Drop the widget: the sample chair shows, with three points.
2. **Model > Product > My own 3D model**: choose one `.glb` (materials inside; Draco and Meshopt compressed files work;
   under 5 MB opens quickly on phones). The product is measured and fitted, whatever its size.
3. **Points > Place A Point**, then click the product. Its settings open; its card is open in the preview while its words
   are written. Drag a point to move it; click a point to open its settings. Undo works for all of it.
4. **View And Light > Use The View I See Now**: turn the product in the preview, press, and it starts like that.

## What visitors can do

| | Computer | Phone |
|---|---|---|
| Turn | drag, arrow keys | swipe to the side |
| Look from above | drag up and down, arrow keys | in the full window |
| Zoom | Ctrl and wheel, `+` `-`, buttons | two fingers, buttons |
| Scroll the page | wheel | swipe up and down |

It turns slowly by itself until someone uses it (never for visitors who ask for less motion). Esc closes a card, then the
full window. Without WebGL, or when the model cannot be loaded: the picture, the reason, and the points' words as a list.

## How it works

- `product/loader.js` (`product-viewer-frontend`, 5 KB) starts with the page and fetches the 3D library (the
  `build-scene-frontend` bundle, one for all 3D widgets, 205 KB gzipped) when the widget is 400 px from the screen, or when
  its button is pressed.
- `product/viewer.js` draws only when something changed and only on the screen. `product/view.js` has the pure sums.
- A **place** is six numbers in the row's hidden `place` setting: where it is from the model's middle as a share of its
  radius, and which way the surface looks. `Product_Viewer::clean_place()` drops anything else; a point without a place
  gets the middle of the front.
- Views move with animejs. The full window is a popover, which works on phones that allow full screen for videos only.
- `assets/lib/draco` holds the Draco decoder, fetched from the site itself, only for a model that needs it.
- Edit Mode: a redraw hands the running canvas to the new markup (`adopt()`), so the model is never loaded twice; another
  model starts a new viewer and frees the old one.

Not in it (yet): colors or materials to choose from, a model's own animations, "see it in your room" (AR).
