# Craft

## Type and space

- One family or two that are clearly different. Hero 56-88px (phone 36-42), section headings 36-48 (28-32), text
  17-19 (16-17), small text never under 14. Line height 1.05-1.15 for headings, 1.5-1.65 for text, at most 75
  characters in a line. Large headings slightly tighter (`letter-spacing` -0.01 to -0.03em).
- Space in steps of 8. Section padding 96-144 (phone 56-80). Less space inside a group than between groups.
- One content width for the page; break it on purpose, for one thing.

## Color

- Ink, paper, accent, tint of the accent. The accent is for what can be pressed and one other thing.
- Contrast 4.5:1 for text, 3:1 for large text and edges of fields. Over a picture, an overlay that holds at every width.
- Do not fall back on: cream with a serif and terracotta, near-black with one acid color, purple gradients, identical
  rounded cards with a soft grey shadow.

## Layouts

Give neighbours different ones: uneven two columns, picture to the screen's edge, a list of large links with lines, a
grid with one large tile, a column that stays while the other scrolls (`rf_sticky`), a row people swipe, a table that
compares, a timeline (only for things in time), one full-width statement, a working widget on its own.
Numbers 01, 02, 03 only for real steps.

## Light pages

Every element costs on a phone. Never cut content or a working part for the number: change how it is built.

- **One widget for a group**: `content-text` for a heading, text and list together; `icon-list` for rows of icon and
  text; `text-editor` for several paragraphs. Not a container with five small widgets.
- **No wrapper without a job.** A container around one widget is needed only for its own background, padding or width;
  most of those can sit on the widget or its parent. Equal cards: a grid container, not rows inside rows.
- **Hidden is not free.** Everything inside tabs, accordions, popups and slides is in the page from the start. Six tabs with
  a full design each are six sections: show two or three, and link to the rest.
- **Lists have an end**: 4 to 8 products or posts and a "load more" or a link, not all of them.
- **One version for every screen.** Change it with `_tablet` and `_mobile`; a second copy hidden on the phone is paid twice.
- A page that stays over 1,400 is usually two pages.

## Motion

- One orchestrated moment per page. Around it: a short reveal where it helps reading order, hover on things that can be
  pressed. 150-250ms for a press or hover, 400-700ms for a reveal.
- Hover never hides information: a phone has none. Everything is reachable with the keyboard and shows its focus.
- Reduced motion is built in; do not put words where only an animation shows them.

## Checklist

1. In two seconds: what is this, for whom, what do I press?
2. Could it belong to another business if the logo changed? Then sharpen the idea, the pictures or the words.
3. One h1, headings in order, no section that repeats the one above it.
4. One signature moment; no element with two effects.
5. Every form, calendar, product and menu works when pressed.
6. Phone: nothing wider than the screen, nothing to press smaller than 44px, rows turned into columns or a swipe,
   no picture that pushes the action away.
7. Text readable on everything behind it, at every width.
8. No invented fact. Placeholders in brackets. Every fact and link of the old page still there.
9. Pictures have alt text, or an empty one when they only decorate. Pictures belong to one series.
10. It shows the same in Edit Mode.

## An audit

Report by importance, each as: what is wrong, where (section and element id), why it matters to a visitor, the change
(setting and value). Measured faults first (look.mjs), then judgment. Say what is good and should stay. End with the
three changes that matter most. Separate faults of the page from faults of a Refraction widget.
