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

## Checks

`node scripts/check-scroll-gallery.mjs --site DIR --port N [--pictures DIR] [--only moves,settings,quiet,low,together,editor]`
