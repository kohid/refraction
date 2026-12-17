# Skeleton loading (0.185.0)

Module `modules/skeleton`. Site Settings > **Skeleton Loading** (`Kit_Tab`, id `settings-skeleton`).

## What it does

- **Lists and tables that fetch new results** (Loop Grid, Posts, Portfolio, Archive Posts: filters, page numbers,
  Load More and infinite scroll; Records Table; Record Details; record fields; Event Calendar). These widgets already
  put `is-loading` on themselves while they wait. `assets/js/skeleton.js` watches that class (one MutationObserver for
  the page) and, once the wait passes the delay, adds `rf-sk-root` to the widget and `rf-sk-on`, `aria-busy="true"` and
  `inert` to the part whose content will change:

  | Widget | Root | Part |
  |---|---|---|
  | Loop widgets | `.refraction-loop` | `.refraction-loop-items` |
  | Records Table | `.rf-rt` | `.rf-rt__scroll` |
  | Record Details | `.rf-rdt` | `.rf-rdt__inner` |
  | Record fields | `.rf-rf` | `.rf-rf__inner` |
  | Event Calendar | `.rf-cal` | `.rf-cal-month`, `.rf-cal-agenda` |

  The stylesheet turns the content already there into its own skeleton: text blocks become one bar per line (the text
  is transparent, a gradient fills the content box and a `1lh` striped mask cuts it into lines), loose inline text a
  bar as long as the words, pictures/video/iframes blocks, icons small blocks, buttons and fields plain blocks. So the
  skeleton has the page's exact shape, nothing moves when the results arrive, and nothing is built per widget. The
  widget's own fade and the calendar's spinner are switched off while it shows.
- **Load More / infinite scroll** (`is-appending`, set by `modules/loop-builder/assets/js/frontend.js` when it appends):
  the cards shown stay as they are; copies of the first row (`rf-sk-ghost`, `aria-hidden`, `inert`, ids removed) are
  added after them, always drawn as skeleton, and removed by the loop's `apply()` before the new cards go in (and by
  the skeleton script if the request fails).
- **Pictures**: every `.refraction img` not loaded yet gets `rf-sk-wait` (a shimmer behind it, in its space) until
  `load` or `error`. Pictures added later (new loop cards) are watched too.
- **Videos, embeds and Lottie** (0.185.1, same switch as pictures): `.refraction iframe` and `.refraction video` get
  `rf-sk-wait` until `load` / `loadeddata` or `error`. An iframe gives no sign it has already loaded, so only iframes
  present while the page is still loading, lazy ones, and ones added later wait; the rest clear on `window` load. A
  video with `preload="none"` waits for nothing. Lottie boxes (`.refraction-lottie[data-src]` without `data-state`,
  which the Lottie handler sets to `ready` or `error`) shimmer in a square space (`body.rf-sk-media`).
- **Not covered, on purpose**: widgets that are complete when the page arrives (headings, text, buttons, sliders...)
  have nothing to wait for; form submissions, cart updates and address lookups are actions, not content loading (a
  skeleton there would misread as content); Build Scene shows its own poster and progress bar.
- **Editor preview**: "Show It In The Editor Preview" (`rf_sk_preview`, render_type none) is read live from the
  editor's unsaved kit settings and puts `rf-sk-preview` on the preview body: every list and picture shows as a
  skeleton while the look is set. It never shows on the site.

## Settings (kit)

| Control | Default | Effect |
|---|---|---|
| `rf_sk_data` | on | skeleton for lists and tables (`window.refractionSkeleton.data`) |
| `rf_sk_images` | on | shimmer for pictures (`window.refractionSkeleton.images`) |
| `rf_sk_preview` | off | editor preview only |
| `rf_sk_color_mode` / `rf_sk_color` / `rf_sk_shine_color` | from the text color | `--rf-sk-color`, `--rf-sk-shine-color` |
| `rf_sk_animation` | shine | `--rf-sk-anim`: `rf-sk-shine`, `rf-sk-pulse` or `none` |
| `rf_sk_speed` | 1.4 s | `--rf-sk-speed` |
| `rf_sk_radius` | 6 px | `--rf-sk-radius` |
| `rf_sk_delay` | 200 ms | `--rf-sk-delay` (read by the script) |

The default color is `currentColor` mixed to 13% (shine 24%) through a registered `@property --rf-sk-tone`, so it
fits light and dark sections without a setting. The assets load on pages built with Refraction when either skeleton
is on, and always in the editor preview.

## Why it works this way (research)

- Skeletons suit waits of about 1 to 10 seconds; under about 1 second no indicator is needed, and a skeleton that
  flashes for a moment feels slower, hence the delay (NN/g; Chrome's guidance).
- The placeholder must match the real layout, or the swap causes layout shift (CLS). Reusing the shown content as
  its own skeleton gives an exact match.
- `aria-busy` alone is not enough: the part is also `inert` (no clicks, no focus), copies are `aria-hidden`, and the
  widgets' own live regions announce the result (Adrian Roselli; eBay Evo).
- Reduced motion: a still skeleton. Low contrast. Only content that is actually loading gets a skeleton.

Sources: nngroup.com/articles/skeleton-screens, nngroup.com/videos/skeleton-screens-vs-progress-bars-vs-spinners,
adrianroselli.com/2020/11/more-accessible-skeletons.html, developer.chrome.com (skeleton guide),
opensource.ebay.com/evo-web/components/skeleton/accessibility.

## Check

`node scripts/check-skeleton.mjs --site DIR --port N`: delay, skeleton shape and state, no layout change, new results,
quick answers, Load More cards, pictures, reduced motion, phone 390, settings off / color / delay / animation, and the
editor's tab and preview switch.
