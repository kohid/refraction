# Backgrounds: an image over a gradient

`includes/controls/groups/background.php` (0.152.3). Every Background group (containers, their hover state, widgets' backgrounds, Ring Carousel's hub and cards) has, with **Background Type Gradient**, an **Image over the gradient** with its **Image position**, **Image size** (Cover by default) and **Image repeat** (No-repeat by default). A picture with see-through parts (a cut-out photo, a PNG logo) shows the gradient through them.

How: the image writes a variable, `--rf-bg-gradient-image: url("..."),`, and the gradient's own `background-image` starts with it: `var(--rf-bg-gradient-image,) linear-gradient(...)` (or `radial-gradient`). The classic Image keeps writing `background-image` itself, so the two never overwrite each other whatever order their CSS comes in. The variable is registered as not inherited (`@property` in `assets/dev/scss/frontend/_global.scss`): an element inside with a gradient of its own never gets its parent's picture. The position, size and repeat are written for two layers (the picture, then the gradient) and only when there is an image.

Check: `scripts/check-texture.mjs` ("background" and "edit mode").
