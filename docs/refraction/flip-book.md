# Flip Book (0.212.0)

One widget (`refraction-flip-book`, module `modules/flip-book`, classes `rf-bk`) for a book people turn the pages of. Every
page is a Container, or a page of a PDF (0.213.0). Free and always on. Written from scratch; no page-flip library.

## How it is made in the panel

- **Content > Pages**: where the pages come from (Containers or A PDF file); the PDF, or the list of pages, the page it opens at, a name for links and a title for screen readers.
- **Content > Book**: Page Shape From The PDF (on by default, only for a PDF); the look (Hardcover `hard`, Magazine `soft`, Ring-Bound `ring`), two pages or one (per device; one on a
  phone), page shape, page width, tallest, place.
- **Content > Turning**: speed, drag, corner that lifts under the pointer, a hint the first time it is seen, sound, playing
  by itself, starting again.
- **Content > Controls**: arrows (beside or under the book), steps or a slider (a slider by itself where steps would be too narrow to hit), the page
  number, full screen, a download button (PDF only), and their place.
- **Style**: Book (cover, its edge, corners, paper edges, rings, shadow), Pages (paper, text, space inside), Arrows, Page Bar,
  Page Number, Play, Full Screen And Download. A page's own background and padding win over the book's.

## How a book is put together

- The first and last pages are the covers and lie alone. An odd number of pages gets a blank page before the back cover.
- Links: `#page-3` on a page of the book, `#name-3` (or `#name`) from anywhere with Name For Links, or `#id` of something on
  a page. The address does the same when the page loads.

## How it works

- `book-sums.js` holds the pure sums (which page is where, where the paper folds, what a link asks for);
  `scripts/test-flip-book.mjs` tests them. `handlers/flip-book.js` draws, `paper-sound.js` makes the sound without a file.
- Pages are never copied or moved in the document, so videos, forms and sliders on them keep running. A soft page is cut
  along its fold (`clip-path`) and its back is mirrored with a matrix; a stiff one turns around the spine.
- What the book draws (shades, cover, edges, rings) is in `.rf-bk__over`, beside `.rf-bk__pages`, never inside a page.
- Hidden pages keep their size, so what is on them measures right, and are `inert` on the site.
- The size is known from CSS before the script runs: nothing moves when it starts. Without the script the front cover shows.
- Movement by anime.js. With reduced motion a page changes at once, and there is no hint.
- Keyboard: arrow keys, Page Up and Down, Home, End; Escape leaves full screen. Full screen is a layer of the page, so it
  works on iPhones too.

## A PDF as the pages (0.213.0)

- `pdf-pages.js` draws them with PDF.js (`assets/lib/pdfjs`, 6.5.438 legacy build, Apache 2.0), loaded only for a book that
  shows a PDF and only when it comes near the screen or a link asks for a page of it. Everything comes from this site.
- Every page is an empty sheet (`.rf-bk__sheet` in `.rf-bk__sheets`); those in view and beside it are drawn, sharp for the
  screen, and at most ten are kept. On a sheet: the picture, the PDF's links, its words for screen readers.
- The book has the shape of the PDF's first page. Edit Mode writes it to the hidden `pdf_ratio`, so on the site nothing
  moves when the PDF arrives. A page of another shape is shown whole on the paper.
- The containers stay saved while a PDF is chosen, and are not sent to visitors. Switching back shows them again.
- No PDF chosen: Edit Mode asks for one, visitors get nothing. One that can not be read, or that has a password, says so with
  a link to the file. A PDF on another server only opens if that server allows it (CORS).
- Updating PDF.js: `npm pack pdfjs-dist`, take `legacy/build/pdf.min.mjs` and `pdf.worker.min.mjs` (saved as `.js`), `cmaps`,
  `standard_fonts`, `iccs` and `wasm` without quickjs; then the `pdf` part of the check, and `NOTICE`.

## Edit Mode

Picking a page in the list, in Structure or a widget on it opens that page. The arrows turn pages, dragging does not (it is
for moving widgets). It does not play by itself.

## Checks

`node scripts/test-flip-book.mjs`; `check-flip-book.mjs --part site|look|phone|editor|choose|pdf` (parts can run side by side, a site
each); preset `books` of `check-edit-and-site.mjs`; `check-slide-order.mjs`.
