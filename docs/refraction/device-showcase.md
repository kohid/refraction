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
