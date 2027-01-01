# Accordion Panels

Module `modules/accordion-panels` (0.225.0), widget `refraction-accordion-panels`, free. An accordion in five designs. The
idea is from a video the owner sent ("5 accordions that don't feel like AI slop"); the code is our own.

| Design (`look`) | What it is | Brings |
|---|---|---|
| Pictures (`pictures`) | pictures side by side, the open one grows wide | picture fills the panel, standing titles, opens with the pointer |
| Cards (`features`) | title and a summary; the open card tells more | picture below, faded while closed, opens with the pointer |
| Chapters (`chapters`) | as tall as the screen, big numbers | picture at the right, standing titles, opens with a press |
| Quotes (`quotes`) | customers side by side, name and role at the foot | words first, plus mark, opens with a press |
| Rows (`rows`) | one below the other, with lines | picture beside the text, title moves when pointed at, plus mark |

What a design brings is in the const `DESIGNS`. Each part has a setting whose first choice is "As the design has it".

## How it is made

- **One below the other is the base**; the `side` mixin adds side by side above the screen size in One Below The Other.
- **The row never jumps.** Side by side, every closed text stays in the layout, unseen (`visibility: hidden`), at the
  width it will have when open (`--rf-ap-in-w`, worked out from the widget's width with `cqw`, the number of panels, how
  many are open, and Open Panel Is Wider). So the row is as tall as its longest text from the start, and words do not
  wrap again while a panel opens.
- **Opening** moves `flex-grow` side by side and `height` one below the other (animejs). What closes hides at once,
  what opens fades in, so two titles never overlap.
- **Press:** the title's button covers the whole closed panel (`::after`). Arrow keys, Home and End walk the titles.
- **The pointer** opens only with a mouse, side by side, and never in Edit Mode.
- **A link to a panel's CSS ID** opens it, on load and later.
- **By itself:** waits off screen, while pointed at or focused, and stops for good when somebody opens a panel.
- **Reduced motion:** panels simply open; no playing by itself, no video, no picture at the pointer.
- **Video** has no sound and plays only while its panel is open and on the screen.
- **FAQ Schema** holds each title, its text and the words of its container.
- **Edit Mode:** the panel picked in the list opens, and stays open after a redraw (`remembered` in the handler).
