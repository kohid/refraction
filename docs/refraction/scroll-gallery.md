# Scroll Gallery

Module `modules/scroll-gallery` (0.228.0), widget `refraction-scroll-gallery`, free. Pictures or videos that move as the
page scrolls, round one container of any widgets. The ideas are from a reel the owner sent ("7 image sections"). Only its
words could be read, not the video, so how the exploding grid, the diagonal and the trio move is our own reading of them.
The reel's other two sections (zoom reveal, edge to edge) are the container setting "Grows with the scroll": `motion.md`.

| Movement (`move`) | What happens | Text |
|---|---|---|
| Gather around (`gather`) | pictures circle in from outside the screen and take their places round the text | middle, always |
| Exploding grid (`grid`) | a grid; the first picture grows until it fills the screen, the others fly out | on the picture, at the end, with a shade |
| Photo orbit (`orbit`) | pictures turn round the text and leave one by one at the bottom | middle, always |
| Diagonal (`diagonal`) | a row that crosses the screen, falling or rising; the one in the middle is the biggest | bottom left, always |
| Trio (`trio`) | frames grow while the pictures in them shrink, each at its own speed | top, always |

## How it is made

- `.rf-sg` is as tall as the screen plus Scroll Length and Pause At The End; `.rf-sg__stage` is `position: sticky` in it.
- **`poses.js` has only sums**: `place( move, options )` gives every picture's place for a point of the scroll (0 to 1).
  `node scripts/test-scroll-gallery.mjs` tests them without a site: no jumps, no picture on the text, none on another.
- **The text is measured** and the ring goes round it, so longer words push the pictures out. On a phone, where the text
  is as wide as the screen, the pictures sit above and below it. The diagonal's line moves away from a text in a corner.
- **As Wide As The Screen** works from inside a narrow container. A parent with Overflow Hidden would stop the holding:
  `letStick()` turns it into `clip`.
- **Follow Softly** glides to where the scroll is. The movement is done 3 px before its last pixel.
- **Keyboard:** a link reached with Tab brings the page to where that link shows.
- **Simple grid** (`.is-still`): with less motion, without scripts, on the screens chosen, and where the text is taller than the screen: the text, then the pictures.
- **Videos** have no sound and play only while the gallery is on the screen; never with less motion.
- **Edit Mode:** one screen tall, shown at the point that shows the most. A new movement or a change to it plays once; Play
  plays it again; Show It Here At keeps it at any point.

## Overflow (0.235.0)

Content > Screens > Overflow, per screen size, in both widgets. Default and Hidden cut at the widget's edges (Default on a
smaller screen follows the bigger one; Hidden is for a phone under a Visible desktop). Visible (`.is-open`) takes the
cut off the stage and puts `overflow-x: clip` on the root, which the script (`wide()`) makes as wide as the screen with
the widget's own width left between two paddings: nothing moves, and the page cannot scroll sideways. The wider root
lets presses through to what is beside it. In the grid the ones that flew out fade, or they would lie on the next section.
A container around the widget with Overflow Hidden still cuts.

## Scroll Container (0.234.0)

Widget `refraction-scroll-container`, in the same module: Scroll Gallery with an empty container in place of each picture.
The class extends Scroll Gallery's, and both share the script, the sums and the stylesheet; a change to a movement
reaches both. What is different is under `.rf-sg--boxes`, `this.boxes` and the sums' option `all`.

- **Every row is a container.** The first row with "What It Does" = "Stays in the middle" holds the words; without one
  there are only moving containers. Slots are drawn in the order of the list: the editor finds a row's container by
  counting them, so the words sit in `.rf-sg__items` here.
- **What is in them must be read.** `fitting()` says whether each has a moment whole on the screen, off the words and off
  the others, and how much smaller to draw them (80% at least). If not, they
  move as chosen, as big as they are (0.236.1, asked by the owner; until then another movement or the simple grid took
  over, with a note in Edit Mode). In the exploding grid a taller one ends with its top at the top of the screen. The
  trio draws them at 70% at least and begins at their top, under the words. Each is placed by its own height then
  (`own`), so one long one does not send the others off the screen. The simple grid comes only with less motion, without scripts, and on the screens chosen in Simple Grid, No Movement, On.
- **Movements that differ:** the grid begins with full rows, all on the screen; the orbit waits longer before they leave;
  the trio goes on to the fourth container and further.
- **Height:** the shape is the least height (a `::before` with a padding in %), and the container grows with its content.
- **Look:** Style > Containers is on the slot; a container's own style, on its own element, wins. Space Inside and Corners
  are handed down as the container's defaults.
- **Edit Mode:** a row or container that is picked is brought on the screen (`activeItemIndex`, `whereOf()`).

Check: `node scripts/check-scroll-container.mjs --site DIR --port N [--only moves,rules,overflow,editor]` (run the parts side by side).

## Checks

`node scripts/check-scroll-gallery.mjs --site DIR --port N [--pictures DIR] [--only moves,settings,quiet,low,together,editor]`
