# Image Stack

Module `modules/image-stack` (0.152.0-foundation.2). Pictures stacked as cards, moved with the shared animejs, and a content area that shows the container of the picture in front. Reference: a fanned stack of portraits where pressing the front one brings the next, with its caption below.

It replaces the Image widget's Card stack (`card-motion.md`): new Image widgets no longer offer one; an Image that already shows a stack keeps it (its Card stack section stays, with a note) until it is set to Off. The Image Box keeps its Card stack.

## Settings

Content

- **Pictures**: one row per picture: name (navigator and screen readers), picture, description, card color. Each row has its own container under the widget: drop any widgets in it. It shows while that picture is in front. A new widget's rows and a new row start as empty containers (0.177.3). Image size, accessible name.
- **Layout**: **Classic**, the content beside the pictures (right, left, below or above, per screen size; below on phones by default), or **Cover**, the content over the front picture. **Content placed**: top, middle or bottom (beside the pictures: against their height; Cover: on the picture).
- **Stack**: Fan (the front card in the middle, the others fanned out at both sides, smaller and turned away), Carousel (the neighbours wait at the sides), Deck (the top card is thrown off to the back), Shuffle (the front card lifts and drops to the back); cards shown at each side (Fan, Carousel) or behind (Deck, Shuffle); pressing the front picture brings the next one or does nothing (a picture behind always comes forward); ripple where it is pressed; play by itself and the time per picture; move duration; dots.

Style

- **Cards**: width (per screen size), shape (3/4, 4/5, 1/1, 2/3, 4/3, 16/9), spacing (narrowed by the script where the stage has no room), tilt, turn away (3D), smaller behind, corners, shadow, front card outline and its width, dim the cards behind, ripple color.
- **Content**: width beside the pictures, space to the pictures (Classic); padding on the picture, shade under the content (from the side the content sits on) and text color (Cover; headings and text that keep the site's colors take it).
- **Dots**: size, color, color of the one in front.
- **Reveal animation**: at the top, the stack's own entrance (None by default since 0.178.0; choose one to play it): the cards spread out from a pile or are dealt in one by one when it comes into view, the first time or every time. Then the shared Reveal effects and the classic entrance (`settings-tabs.md`).
- **Hover animation**: the shared one.

## How it works

Markup (`widgets/image-stack.php`, the same in `content_template()` for the editor): `.rf-is` > `.rf-is__stage` (`.rf-is__cards` > `button.rf-is__card`, `.rf-is__dots`) and `.rf-is__content` (the containers, the first marked `is-active`). The layout is a class on the widget (`rf-is-layout-classic`, `rf-is-layout-cover`), so changing it does not draw the widget again; sizes, colors and the content's place are CSS variables.

The script (`assets/js/frontend/handlers/image-stack.js`) places every card for the picture in front (`pose()`), with animejs: a card that goes round from one end to the other comes in from beyond the far end instead of crossing the stack; in Deck and Shuffle the card that was in front is thrown off or lifted before it goes to the back. The new picture's container rises in. Playing by itself stops while the pointer or keyboard is on it, off screen and in a hidden tab. Nothing moves for visitors who ask for less motion. Without the script the first picture shows with its container.

Editor: the picture picked in the panel comes to the front; the stack's settings (style, spacing, tilt, turn, speed) are not drawn by PHP, so the script redraws them as soon as they change, and a new entrance plays once. Containers added, moved or removed are picked up.

Check: `node scripts/check-image-stack.mjs --site DIR --port N`.
