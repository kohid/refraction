# What you are making

Read only the part you need. Settings are looked up with `get_widget_controls`; the names here are where to start.

## A page or homepage

`save_draft`, template `full-width` (theme header and footer) or `canvas` (none). Order the sections by the questions
a visitor has: what is this, is it for me, can I see it work, can I trust it, what does it cost, what do I do now.
Eight to twelve sections for a homepage; one job each. The main action appears in the hero, in the middle and at the
end, with the same words each time.

## A hero

Choose the layout from the subject, then say why:

| Layout | When |
|---|---|
| Two columns: words and the working thing (form, calendar, product, phone) | The visitor came to do something |
| One column, large type, picture wide underneath | One strong statement, a beautiful photo |
| Words over a full picture or video | A place or a mood. Overlay so the text stays readable at every width |
| Uneven columns (5 to 7) with pictures that overlap | A studio, a portfolio, people |
| A grid of real items with the headline as one tile | A shop, a collection, many services |
| Pictures that move with the scroll beside the words (`refraction-scroll-gallery`, move `diagonal`) | Travel, food, a portfolio: many strong photos of one series |
| A showpiece (flip book, product viewer, showcase wheel) with one line beside it | The object is the story |

Headline of at most ten words that only this business could say. One main button, at most one quiet second one. The
next section shows at the bottom edge. On a phone the words come first and the button is visible without scrolling.

## A section

`save_draft` with type `section` to keep it for reuse, or `propose_to_page` with mode `section`. It must stand on its
own: own padding, own background, nothing that depends on a neighbour.

Which of the moving ones, when the job is:

| Job | Use |
|---|---|
| Choose between three to five places, rooms or services | `refraction-accordion-panels`, look `pictures` (photos) or `features` (colored cards) |
| A story in parts, each with a photo | `refraction-accordion-panels`, look `chapters`: as tall as the screen, so nothing tall next to it |
| Long reviews or plain questions | `refraction-accordion-panels`, look `quotes` or `rows` |
| One photo that is the whole story | A container with `rf_grow` `fill`, or `edges` when the page should not wait |
| Five to nine photos round one sentence | `refraction-scroll-gallery`: `gather`, `orbit`, `grid`, `trio` |
| Three to eight short things (steps, services) that move with the scroll | `refraction-scroll-container`: one container each, the words in the row with `role` "middle" |
| One to three words that deserve a look | `refraction-text-effects` in place of the heading, played on `view` |
| A heading, text and icon or photo in one card | `content-text` with its `media`, not three widgets in a container |

One of these on a page (a page that shows off widgets may have more, never two that wait next to each other).

## Header

Type `header`. Logo, menu, one action. Behavior is in the template's own settings (`get_format` with its id):
`rf_header_position` (`sticky`, or `absolute` over a hero), `rf_header_hide`, and looks for the top and after scrolling
(`rf_header_top_*`, `rf_header_scrolled_*`). Containers inside have `rf_onscroll_top_*` and `rf_onscroll_scrolled_*`.
One row on a phone, menu behind a button. `list_content` kind `menu`: with no menu on the site, say so. A shop adds
`refraction-store-cart-button`. Look at it over the real page, at the top and scrolled.

## Footer

Type `footer`. Everything people scroll down for: address, hours, phone, the pages, legal links. Business details by
`__dynamic__`. Columns become one list on a phone, or an accordion when long. It closes the page's idea; it is not a
second homepage.

## Post, archive, search, 404, loop item

Types `single`, `archive`, `search-results`, `error-404`, `loop-item`. Built from the `theme-*` widgets and dynamic
tags, never typed titles. A text column of 60 to 75 characters. Archive: first post large, the rest in another layout
(`blog-posts`, `blog-archive`, or `loop-grid` with your loop item). Preview with a real post that has a long title and
one without a picture. 404: say what happened, a search, and three useful links.

## Popup

Type `popup`; size, overlay, closing and when it opens are its settings (`rp_*`). One question or offer, one action, a
visible way to close. Opened by a button for anything the visitor asked for; by time or scroll only for an offer, once.
On a phone a sheet from below.

## Form

On a page: `rfb-form-canvas` with the form's id. A new one: `save_draft` with type `rfb-form`, then
`list_widgets` with its id for the fields (steps, choice cards with pictures and prices, space and time, itemization,
payment, signature); to restyle one, `copy_page` with its id (`list_templates`) and `edit_draft`. Fields stay still: no
entrance, no float; the card behind them may be alive, a summary beside them sticky. Ask only for what is needed, labels above the
fields, one column on a phone, steps when there are more than about seven fields, and say what happens after sending.
Forms named `example-...` are for showing: they email nobody.

## Booking and events

`refraction-booking-calendar` (spaces of the site; layout `steps`, `split`, `board`, `timeline`; on the page or in a popup
opened by a link `#book`), on a plain light card at least 320px wide. Events: `refraction-event-calendar` to browse
dates, `refraction-events-list` for cards, `refraction-event-details` for one. Times and prices come from the site.

## Dashboard, profile, sign-in

`refraction-profile-*`, `refraction-user-*` and the records widgets show the signed-in person; `refraction-login-register` lets
them in. Cards by importance, not one grid: the figure that needs action first and largest. Design the empty state and
the signed-out state too (`out_text`, `out_show`). Invent no figures. New ones: `save_draft` with type
`dashboard` or `user-profile`, then `list_widgets` with its id; an existing one: `copy_page`, then `edit_draft`. The preview
link is seen signed out, so look at the greeting, records and the person's own view with `open_editor`. Calm effects only.

## Store

Needs WooCommerce (`get_site`). Widgets on any page: `refraction-store-grid`, `-search`, `-filters`, `-categories`,
`-cart-button`. The store's own pages are drafts of type `product-archive`, `product`, `cart`, `checkout`,
`purchase-summary`, `my-account`; `list_widgets` with the draft's id shows the pieces only they have. Every product page
keeps price, stock, choices and Add to cart together and in view; every checkout keeps the payment and the total. The
owner puts a design in use in Refraction > Store Builder. Products without pictures look broken: say so.
