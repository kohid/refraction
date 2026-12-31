# Backgrounds: an image over a gradient

`includes/controls/groups/background.php` (0.152.3). Every Background group (containers, their hover state, widgets' backgrounds, Ring Carousel's hub and cards) has, with **Background Type Gradient**, an **Image over the gradient** with every option of the classic Image (0.152.4): **Position** (Custom: X and Y), **Attachment** (Fixed works on desktop only), **Repeat** and **Display Size** (Custom: Width), per screen size. They start centred, not repeated, covering. In `background.php` they are made from the classic fields (`gradient_image_<field>`), so a change to those reaches these. A picture with see-through parts (a cut-out photo, a PNG logo) shows the gradient through them.

How: the image writes a variable, `--rf-bg-gradient-image: url("..."),`, and the gradient's own `background-image` starts with it: `var(--rf-bg-gradient-image,) linear-gradient(...)` (or `radial-gradient`). The classic Image keeps writing `background-image` itself, so the two never overwrite each other whatever order their CSS comes in. The variable is registered as not inherited (`@property` in `assets/dev/scss/frontend/_global.scss`): an element inside with a gradient of its own never gets its parent's picture. The position, size and repeat are written for two layers (the picture, then the gradient) and only when there is an image.

Check: `scripts/check-texture.mjs` ("background" and "edit mode").

## Gradients per screen size

**Angle**, **Location** and **Position** can differ on tablets and phones (0.221.0). A color left empty there is the next larger screen's, up to the desktop's; widescreen never lends its color. Checked by `scripts/check-gradient-devices.mjs`.
