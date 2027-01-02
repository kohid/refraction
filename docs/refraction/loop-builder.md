# Loop Builder

Query controls, the **Loop Item** template type and eight widgets that list posts. Built in and always on (module
`modules/loop-builder`, namespace `Refraction\Modules\LoopBuilder`). Original code; nothing is copied from any external
Pro plugin. Plan: [loop-builder-plan.md](loop-builder-plan.md). Dynamic tags: [dynamic-tags.md](dynamic-tags.md).

## Widgets (category "Posts and Loops")

| Widget | What it does |
|---|---|
| Posts | Grid of posts. Skins: Classic, Cards, Full content. Columns per device, image, title, meta, excerpt, read more. |
| Archive Posts | Posts with the query of the page being viewed (category, tag, author, date, search, post type archive, blog page). Elsewhere it shows the latest posts. |
| Blog Posts (0.204.0) | Posts in one of seven layouts: Cards, Lead story, Picture tiles, Mosaic, List, Headlines, Timeline. See below. |
| Blog Archive (0.204.0) | The same layouts for the page being viewed, with its name and description, and a filter, search box and order menu. See below. |
| Portfolio | Image tiles in a grid or masonry layout with a filter bar built from a taxonomy (filters the tiles on the page). |
| Loop Grid | Prints a chosen **Loop Item** template for every post of a query, in a grid. |
| Loop Carousel | The same in a Swiper carousel (the existing carousel handler). |
| Taxonomy Filter | Buttons for the terms of a taxonomy; filters a Loop Grid or Posts widget of the same page without reloading. |

Pagination (Posts, Archive Posts, Blog Posts, Blog Archive, Portfolio, Loop Grid): none, numbers, previous/next, numbers + previous/next, load more
button, infinite load. Links are real links (`?rpage-<widget id>=2`); with JavaScript they load through the REST
endpoint without leaving the page.

## Blog Posts and Blog Archive (0.204.0)

New widgets beside Posts and Archive Posts, which stay as they are: pages that use those do not change.

| Layout | What it is | Tablet | Phone |
|---|---|---|---|
| Cards | A grid of posts | 2 columns | one under another, or a row to swipe |
| Lead story | One large post, up to 8 small ones beside it, the rest as cards below. One or two beside it get their picture above the text | the large one full width, the small ones two by two | small ones as rows |
| Picture tiles | The text on the picture | 2 columns | stack or swipe |
| Mosaic | Tiles of different sizes that always fill their rows, for any number of posts | 2 columns | one under another, the large ones taller |
| List | Picture beside the text: before, after, or in turns | the same | picture above the text |
| Headlines | Large titles in rows; the picture follows the pointer | the same | small picture beside the title |
| Timeline | Posts under their month or year, with the day | the same | month above its posts |

* **Places** come from `classes/blog-layout.php` (no WordPress; `php scripts/test-blog-layout.php`): the server gives
  each post its class (`is-lead`, `is-side`, `is-card`, `is-w2 is-h2`), so nothing moves when scripts load.
* **Shared parts**: Read More (`rm_`) and Load More (`lm_`) are the Button widget; the archive's name (`ttl_`) is the
  Heading widget, with Pill, Dual Heading and Highlight Words. The posts' own titles have settings of the widget, as in
  Posts: one widget draws titles of several sizes.
* **Blog Archive's tools** are a GET form and links: `?rcat-<id>` (term), `?rfind-<id>` (search), `?rsort-<id>` (order).
  They work without scripts and can be shared. With scripts `frontend.js` (`initBlogTools`) sends them to
  `loop-page` as `filter`, `search`, `sort`, and the address follows. The filter lists only terms this archive has posts
  in (read from its newest 1000 posts), not the archive's own term, and shows only when there are two or more.
* **Safety**: the endpoint takes an order from a fixed list, a term of a public taxonomy, and at most 100 characters of
  search; a tool that is switched off is not listened to. The published-only rule below holds for searches too.
* **Motion**: Style > Reveal animation > Posts Arrive (none until chosen). `assets/js/frontend/handlers/blog.js` (animejs)
  plays it in view and for posts that Load more or the tools bring (`refraction:loop:loaded` on `.refraction-loop`).
* Text on pictures: the shade is the text box's own background, so it is always as tall as the text.
* Check: `node scripts/check-blog-widgets.mjs --site DIR --port N`; `check-edit-and-site.mjs --preset blog`.

## Loop Item template

Refraction > Theme Builder > **Loop Items** (or Saved Templates > Add New > Loop Item). Build one card with any widgets and
dynamic tags; Post Title, Post Excerpt, Post Info, Post Featured Image and Author Box are in the panel (0.218.0). In the document settings, **Preview > Preview with this post** chooses the post the tags describe while you
design (default: the latest post). The Loop Grid and Loop Carousel have **Edit the template** and **Create a template**
buttons; Create makes an empty published Loop Item, opens it in a new tab and selects it.

A template that is not published, or that is the template already being printed (a Loop Grid inside its own Loop
Item), prints nothing.

## Query controls

`Group_Control_Query` (type `refraction-query`, usually named `query`) is reusable: `$this->add_group_control(
Group_Control_Query::get_type(), [ 'name' => 'query' ] )`. Turn the settings into WP_Query arguments with
`Query_Runner::args_from_settings( $settings, 'query_', $page )`.

Fields: source (any public post type, **Manual selection**, **Related posts**), search-and-select posts, related by
taxonomy, only these terms, only these authors, leave out posts / terms / authors / the current post, avoid duplicates
(leave out posts that earlier widgets on the page printed), ignore sticky posts, order by, order, offset, posts per page.
The autocomplete control `refraction_autocomplete` (search box with chips) fetches matches from the lookup endpoint.

## Security

* Every query asks for `post_status = publish` and `has_password = false`, whatever the settings: drafts, scheduled,
  private and password protected posts are never listed for anyone. (A visitor sees nothing the post itself would hide.)
* Lookup endpoint `admin-ajax.php?action=refraction_query_lookup`: needs a valid nonce **and** `edit_posts`; returns
  published posts the user may read, public taxonomy terms, and authors who have published.
* REST endpoint `POST refraction/v1/loop-page`: needs a signed token (HMAC of the
  document, widget, current post and archive variables). The client only chooses a page number (clamped) and one term
  of a public taxonomy; the widget is rebuilt from the saved, published document, so settings sent by the client are
  ignored. Password protected documents are not served, and a draft only with a token printed in its own preview
  (`preview`, good for a day). There is no nonce (until 0.228.1 there was): see Limits.
* All output is escaped (`esc_html`, `esc_url`, `wp_kses_post` for titles and excerpts); loop item markup is the normal
  builder output.

## Limits

* The token does not expire, so a page from a cache keeps its load more and filter. When the server can not be asked,
  numbers, Load More and Blog Archive's tools open their address instead; the Taxonomy Filter says it could not load.
* "Avoid duplicates" only knows posts printed earlier in the same request; it does not carry over to load more or REST
  pages.
* Archive Posts pagination uses its own `rpage-<id>` parameter, not WordPress `paged`, so it does not change the
  theme's own pagination; it shows the first N posts of the archive and pages through all of them.
* The Taxonomy Filter filters Loop Grid and Posts widgets (not the Portfolio, which filters client side, and not the
  carousel). A grid is addressed by its CSS ID (Advanced tab); empty means the first filterable list of the page.
* The Portfolio filter acts on the tiles that are on the page (Load More's too); combine it with a high posts-per-page.
* In "Related posts" the current post comes from a singular page or from a loop item; on archives it finds nothing.
* Dynamic CSS inside a Loop Item uses the template's preview post (see dynamic-tags.md).
* The loop widgets are never cached by the element cache (their output depends on the database).
* Tested on SQLite with a classic theme (Twenty Twenty-One) and a block theme (Twenty Twenty-Five); not tested on MySQL,
  multisite, or RTL.

## Tests

* `php scripts/test-loop-builder.php` pure query arguments, pagination arithmetic, signed token.
* `node scripts/check-loop-builder.mjs --site <dir> --port <port>` real WordPress, both theme kinds, REST security,
  browser behaviour, editor and admin.
