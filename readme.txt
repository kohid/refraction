=== Refraction ===
Contributors: kohid
Tags: page builder, drag-and-drop, editor, landing page
Requires at least: 6.8
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 0.236.1
License: GPLv3
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Refraction is a drag-and-drop page builder for WordPress that runs on your own server. Its only network request is an optional update check against its GitHub releases.

== Description ==

Refraction is a drag-and-drop page builder for WordPress, developed independently. It has no accounts, cloud libraries, telemetry or upsell services. The one thing it contacts on its own is GitHub, to look for new Refraction releases (see External services below).

== Credits ==

Refraction is based on Elementor by Elementor.com (GPL-3.0-or-later). See NOTICE and license.txt for the upstream notices.

Refraction is not affiliated with or endorsed by the authors of that code base.

== External services ==

Refraction makes one external request on its own, to check for plugin updates.

* Service: the GitHub REST API (https://api.github.com/repos/kohid/refraction/releases/latest). Terms: https://docs.github.com/en/site-policy/github-terms/github-terms-of-service. Privacy: https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement.
* What is sent: an unauthenticated GET request. As with any HTTP request, GitHub sees your server's IP address and a User-Agent of the form `Refraction/<version>; <your site URL>`. No other data, no account, no licence key.
* When: when WordPress checks for plugin updates (about every 12 hours). The result is cached in the `refraction_update_release` site transient for 12 hours (1 hour after a failed lookup). Clicking "Check again" on the Dashboard > Updates screen forces a fresh lookup.
* Downloading an update: if a newer release exists and you update from the Plugins screen, WordPress downloads `refraction.zip` from that release on github.com.

To turn the update check off completely, add this to wp-config.php:

`define( 'REFRACTION_DISABLE_UPDATE_CHECK', true );`

To read releases from a different repository (for example your own fork), define `REFRACTION_UPDATE_REPOSITORY` as `owner/repo` or use the `refraction/updater/repository` filter.

Forms contact a service only when you set it up yourself: a Webhook action sends the submission from your server to the URL you enter, and the optional reCAPTCHA, hCaptcha or Cloudflare Turnstile setting (Refraction > Submissions > Settings) loads the provider's script in visitors' browsers and sends the visitor's response token to the provider to verify it. Both are off until you configure them.
* Sign in with Google and Facebook (0.205.0): nothing is contacted until you save your own keys in Refraction > Social Sign-In and a visitor presses the button. The visitor's browser then opens Google (https://accounts.google.com) or Facebook (https://www.facebook.com), and your server asks that service (https://oauth2.googleapis.com or https://graph.facebook.com) for the visitor's name, email address and account number. Sent: your keys, the address of your site they return to, and the one-time code. Refraction loads no script of theirs. Google terms: https://policies.google.com/terms, privacy: https://policies.google.com/privacy. Facebook terms: https://www.facebook.com/terms, privacy: https://www.facebook.com/privacy/policy.

Embeds you add yourself. These are not requested unless you place the widget on a page and enter an address; the visitor's browser then contacts the service (its own terms and privacy policy apply). Refraction adds no SDK script or tracking pixel for any of them.

* Facebook widgets (Button, Comments, Embed, Page): a lazy-loaded iframe to https://www.facebook.com/plugins/. Sent: the address you entered and what a browser sends with any request (IP address, cookies Facebook already has). Terms: https://www.facebook.com/terms. Privacy: https://www.facebook.com/privacy/policy.
* Video Playlist and the Media Carousel's video slides: YouTube (the privacy-enhanced youtube-nocookie.com address) or Vimeo (do-not-track mode) are contacted only after a visitor presses play. Video files from your own site make no external request. YouTube terms: https://www.youtube.com/t/terms. Vimeo terms: https://vimeo.com/terms.
* Google Maps markers (0.182.0): when you type a marker's address (or the map's Location) in the editor, your server asks OpenStreetMap's Nominatim (https://nominatim.openstreetmap.org) and, if it finds nothing, Photon (https://photon.komoot.io) where that address is. Sent: the address you typed, the map's Location and your site's address in the User-Agent. The point found is saved with the page, so visitors never cause a lookup. Answers are kept 30 days. Nominatim policy: https://operations.osmfoundation.org/policies/nominatim/. OpenStreetMap privacy: https://osmfoundation.org/wiki/Privacy_Policy.
* Lottie, when you choose "External URL": the visitor's browser fetches the animation JSON from the address you entered when the animation comes near the screen. Files from your Media Library stay on your site. The Lottie player itself (lottie-web, MIT license) is bundled in the plugin.

Other things you may notice that are not Refraction's own services: the editor loads Google Fonts when you pick a Google font, and some documentation "learn more" links point to third-party websites. They are only requested when you use them.

== Changelog ==

= 0.236.1 =

* Scroll Container: the movement you choose always plays, however big or tall the containers are, on every screen size. It no longer turns into a simple grid or another movement, and the note in the editor is gone. The simple grid is still there for the screens you choose it on, and for visitors who ask for less motion.

= 0.236.0 =

* Page Settings, Overflow: Hidden from the start, so a page never scrolls sideways. This also counts for pages where it was never chosen. "Not set" leaves it to the theme, as before.
* Search Form: eight layouts (joined, button or icon inside the field, only a line, button under the field, an icon that opens the field or a full screen) and six looks (rounded, soft, raised, glass, dark).
* Search Form: results in a dropdown while somebody types, as a list or cards, with image, kind, date, excerpt and price. Off until you turn it on in Results While Typing. Searches To Try offers words to press.
* Search Form: the button has all the settings of the Button widget, and the field, the dropdown and each part of a result can be styled. Forms saved before keep their colors.
* Hotspot, Style > Image: Width, Max Width, Height, Object Fit, Object Position and Alignment, for each screen size. The markers stay on their spots when the width changes.
* Floating Container and Device Showcase: each item can have its own Floating (motion, distance, rock, time), for each screen size.

= 0.235.0 =

* Scroll Container and Scroll Gallery, Content > Screens: Overflow (Default, Hidden, Visible), for each screen size. With Visible, what passes the edges of the widget is no longer cut off: it shows over what is around the widget, up to the sides of the screen, and the page does not scroll sideways.

= 0.234.0 =

* New widget: Scroll Container. The five movements of Scroll Gallery (gather around, exploding grid, orbit, diagonal, trio) with an empty container in place of each picture: drop any widgets in them. One container can stay in the middle for the words.
* Scroll Container: everything in the containers can always be read. Where they do not fit in the movement, as on many phones, they come one after another; a container taller than the screen stands in a simple grid.
* Scroll Container: one shared look for all (background, corners, border, shadow, space inside, hover), and a container's own style wins. In Edit Mode, picking a container brings it on the screen.
* Refraction MCP and Ask Claude know Scroll Container.

= 0.233.0 =

* New widget: Dual Button. Two whole Buttons as one pair, with 26 looks in three groups: two buttons (filled and outline, gradient, glass, glow, raised, app badges, a pill and a round arrow...), in one piece (joined, a slanted cut, an arrow, a ticket, overlapping...) and moving (a highlight that slides to the button pointed at, color poured in, a light that follows the pointer, a pair that opens).
* Dual Button: a word, an icon or a line between the two, beside them or over the seam; a small text above or below each text; side by side or stacked, widths, alignment, order and space for each screen size; both hovers together (grow, dim, move apart, swap colors).
* Dual Button: each button keeps all the settings of the Button widget, and what you set there wins over the look.
* Refraction MCP and Ask Claude know Dual Button and suggest it where a page has two buttons side by side.

= 0.232.0 =

* Accordion, titles that are headings (H1 to H6): Color, Hover and Active color, Typography and a Global font now work on them. Before, the heading styles in Site Settings won over them.
* Accordion, titles that are headings: with no size of their own they now take the size of that heading in Site Settings. Accordions with heading titles may change size; set Style > Header > Typography to keep another size.
* Accordion, Content > Padding: when some items have their own padding, a note now says so, with a button to use the same padding for all of them.
* Text Editor, Insert/edit link: the link box opens at the words, inside the panel, in the panel's colors, and Link options can be read in every theme. Esc closes the box only, not the widget's settings.
* Content Text: each Icon List item now has Space Above, and its own Layout, Apply Link On, Icon View and Shape. Settings saved for the whole list are kept on its items.
* Content Text: Image Or Icon is now above the Elements.

= 0.231.1 =

* Edit Mode, top edge: it now shows only the type of what you are editing (Page, Post, Header, Popup...) and its name, always. The breadcrumb and the screen size are gone from there; the screen sizes are at the bottom edge. Press the name for Page Settings.

= 0.231.0 =
* Edit Mode has a new layout: your page fills the whole screen and the panels float. Rest the pointer on an edge of the screen and its panel comes out; move away and it goes.
* Left edge: Structure, Site Settings, Page Settings and History, with Templates, Search, Preview and Publish at the foot. Right edge: Elements, and the Settings of what you chose. Bottom edge: the screen sizes. Top edge: where you are in the page, and its width.
* Choosing an element does not cover your page: the right edge lights up, and its settings are behind it. "Edit" in the right-click menu opens them right away.
* A panel stays while you type, pick a color or drag in it. Drag a widget and the panel slides out of the way.
* Each side has a pin: pinned, it stays open beside the page, as before. Elements keeps its lock for adding widget after widget.
* The Position choice in User Preferences is gone: the pin does its job.
* Works by keyboard (Tab to an edge, Enter, Esc) and by touch.
* Fixed: the editor's short notes could not be read on their dark background.

= 0.230.0 =
* Edit Mode: Elements and Structure are now two tabs at the top of the panel. The tabs stay while you edit an element's settings, so going back is one click.
* Each tab has a lock. With Structure locked, choosing an element in Structure or on the page selects it and Structure stays open. With Elements locked, you can add widget after widget without the settings taking its place.
* With a lock on, the settings are one click away: "Edit Heading" (or whatever is selected) at the foot of the panel, or in the right-click menu. Locks are remembered in your browser.
* Fixed: the button in Structure that opens and closes every element now says which of the two it will do.

= 0.229.0 =
* Claude over MCP, and Ask Claude, now choose from all of Refraction's widgets. For a page, form, event, dashboard, profile, store, header, footer or post they get the jobs of that kind with the widgets made for each job.
* They also get the effects that suit it: moving backgrounds, entrances, scrolling, cursor and hover, shapes and floating. Forms, dashboards and profiles get only the calm ones.
* Every saved draft answers with what it is made of: which basic widgets could be a better one, which jobs have no widget, and which kinds of effects are not used yet.
* New over MCP: a form, a dashboard and a profile page can be made from nothing, as drafts (with their add-on on). Before, only a copy of one could be changed.
* get_site says which effects the whole website has: the cursor, the move between pages, and the loading skeletons.

= 0.228.3 =
* Fixed: on a page that was still loading, pressing a topic, a page number or Load More in a post list opened the whole page again at its top. The press is now kept, the list shows that it is working, and it changes in place.
* Post lists ask once more when the website stumbles, does not answer, or refuses a sign-in that ran out, before they give up.
* Fixed: on a page with Arrow Links, an Accordion stood still for almost a second before it opened. Arrows whose ends keep their place are no longer drawn again.
* Floating Container: an item no longer comes and goes under the mouse when Grow is set very low or the item lifts. Grow says what its number means.
* Claude over MCP, and Ask Claude, are told between which numbers a slider without units runs.

= 0.228.2 =
* Fixed: page numbers, Previous and Next, Load More, topic filters, search and sorting in Blog Posts, Blog Archive, Posts, Archive Posts, Loop Grid, Portfolio and Taxonomy Filter did nothing for people who were signed in, in the preview of a draft, and on pages kept by a cache. They work for everyone now.
* When a list cannot load, it opens the page's own link instead, or says so. Before, nothing happened.
* Portfolio: tiles added by Load More follow the topic that is chosen.
* Timed Slides, and the Timed cards layout of Slides: the slide number and the line change as soon as you press, and a press during the move counts.
* Menus, tabs, accordions and other widgets on a slow website: a press made before the widget is ready is kept and done as soon as it is. Before, it was lost.
* Copy Button: it moves to another corner when it would cover a button of the design.

= 0.228.1 =
* Claude over MCP, and Ask Claude, know the newest widgets better. Three more ready sections to start from: a hero whose pictures cross the screen (Scroll Gallery), pictures that open when pressed (Accordion Panels), and a picture that grows until it fills the screen.
* The guide also says what went wrong in tests: which movement must not open a page, how many pictures a grid needs, what a fixed header covers, and which colors to set on a dark page.

= 0.228.0 =
* New widget, Scroll Gallery: pictures or videos that move round your text as the page scrolls. Five movements: pictures circle in and settle round the text, a grid whose first picture grows until it fills the screen, an orbit whose pictures leave one by one, a row that crosses the screen, and pictures that grow at their own speed. The text is a container for any widgets.
* Choose how far they turn, the ring, the scroll it takes, the size, shape, corners and hover of the pictures, where the text stands and when it shows. Each picture can have a link, or open large. Play shows the movement in the editor.
* On phones it shows fewer pictures and keeps them clear of the text, or a simple grid when you prefer. With reduced motion it is always the simple grid.

= 0.227.0 =
* Containers: "Grows with the scroll" in Style > Reveal animation. A section starts as a smaller box and grows with its background picture, video or color as the page scrolls: to the edges of the screen, or until it fills the screen while the page waits for it. Choose the starting width, height and corners, the color around it, how much scroll it takes, and when the words on it appear. Every setting shows in the editor as you choose it, with Play.
* It works on phones and tablets with sizes of their own, with One section per scroll, and inside containers with Overflow Hidden. With reduced motion the section is simply full.

= 0.226.0 =
* New screen: Refraction > Site Settings. Every setting of Site Settings in the WordPress dashboard: colors, fonts, buttons, images, forms, the site's name and logo, business details, layout and more, with search, tablet and phone values, and your site beside them, changing as you choose. Nothing is saved until you press Save changes. The editor's own Site Settings stay.
* New screen: Refraction > Claude. Everything of Ask Claude in one place: Build (any page, a draft or a new page), Requests (every request of the site, with its state), Connect (one press makes a login for Claude Code that can only make drafts, and shows the command to run) and Settings.
* Ask Claude: "Undo" puts a page back as it was before Claude's result, "Use again" starts from an older request, there are ideas to start from, what you typed is kept when you leave, and Ctrl+Enter sends. Calmer buttons, big enough for a finger.
* MCP and Ask Claude follow Site Settings by themselves: a color or font that is one of the site's is tied to it, so a change in Site Settings changes the page; the others are named in the answer. Choose how closely in Refraction > Claude > Settings.
* Just Refraction theme 1.2.4: on posts and pages not built with Refraction, the text color, link color and background of Site Settings now show.

= 0.225.0 =
* New widget: Accordion Panels. An accordion in five designs: Pictures (the open one grows wide), Cards (a summary that opens up), Chapters (as tall as the screen), Quotes (customers side by side) and Rows (one below the other). Every panel has a title, a second line, a text, a picture or video, an icon or logo, its own colors, and a container for any widgets.
* Accordion Panels: opens with a press or the pointer, one or several together, by itself if wanted, and from a link to a panel. The words can rise, come out of a blur or be uncovered, and closed panels can answer the pointer. On phones the panels go one below the other. With FAQ Schema, and Normal, Hover and Open styles like the Accordion.

= 0.224.0 =
* New widget: Text Effects. A heading with moving words in it, and 36 effects to choose from: circled by hand, underlined, typed by a dot, turned over like a wheel, struck out and written again, pulled to the pointer, filled by the scroll, and more. Each plays again and again, once, or when pointed at; on phones the pointer effects move by themselves.
* Text Effects: "Copied" is a real button that copies a promo code, an address or any text. The colors, lines, corners and speed of every effect can be changed, with all of the Heading's own settings. With reduced motion the words stand still.

= 0.223.1 =
* Fix: Accordion > Item Box: after choosing Card or Panel, Normal, Hover and Active are one row of tabs again, with the settings of the open one under them. Before, they were three rows with no settings until the panel was opened again. The same for every widget whose tabs appear after a choice.

= 0.223.0 =
* Content Text: an Image or an Icon with the text, from Add Content or the new Image Or Icon section, with the Image's or Icon's own settings.
* Content Text: Style > Box: Position (start, end, top, bottom) for each screen size, Vertical Alignment, Alignment, spacing, and a background, border, corners, shadow and padding for the whole widget, Normal and Hover, with a Hover Animation. Alignment, spacing and Text Width moved here from Content > Layout; what was set stays.
* Content Text: Width and Height of the image or the icon, its hover settings started by the whole box or by itself, Image Animation and Icon Animation, Shape Mask and Deco Blob.
* Refraction MCP: the guide says how to use the site's global colors and fonts, its screen sizes, and how to keep a page light. list_content no longer lists Floating Buttons templates and post formats.
* Fix: In the panel, the numbers in Padding, Margin and Rounded Corners fields are shown in full. Before, 26 could show as 2.

= 0.222.0 =
* Refraction MCP: a new tool, list_content, finds posts, products, events, categories and menus by name, for the widgets that show them by id. Answers to forms, bookings and orders are never listed.
* Refraction MCP and Ask Claude: a setting whose choices are ids (an event, a card template, a category) says what each one is.
* Refraction MCP: get_site says which add-ons are on, whether WooCommerce is active, and which templates can be made.
* Refraction MCP: designs for the store's pages (shop, product, cart, checkout, order received, account) can be drafted where WooCommerce is active.
* Refraction MCP and Ask Claude know Glass, the Accordion's Card and Panel looks and numbers, names and a pause button in Marquee, Copy Button, and the name of a link that is only an icon.
* Fix: A gradient with only its Angle, or only a Location, changed for a phone or tablet now changes there. In 0.221.0 it did so only when both were changed.
* Fix: Refraction MCP: a chosen category that does not exist is named in the answer. Before, it was left out without a word.

= 0.221.5 =
* Fix: buttons inside widgets (a booking calendar's "Book a room", "Save changes" in a profile) no longer show the browser's dark edge and font with a theme that has no style for buttons.

= 0.221.4 =
* Fix: right after an update, or after clearing files, a page could show without its styles for a moment, or until the files were cleared again. Stylesheets now stay until they are written anew, and one that is missing is made again on the next visit.

= 0.221.3 =
* Improved: an add-on that needs WooCommerce says so in Refraction > Add-ons, with a button to activate or install it, instead of a switch that could not work.
* Improved: in Edit Mode a shop widget on a page says it needs WooCommerce while WooCommerce is off. It is kept as it was.

= 0.221.2 =
* Fix: on a phone, Dynamic Tabs, Accordion, Tabs, Carousel, Timeline, Pin Board and the other widgets that hold containers could be too short for what was inside them, so a grid of pictures was covered by the next part of the page. A column no longer wraps on phones; a row still does, and a Wrap you chose yourself is kept.
* Fix: Dynamic Tabs shown as an accordion, a dropdown or a column of tabs stand in their place from the start; the page no longer jumps while it loads.

= 0.221.1 =
* Fix: an Image with a link and a width in percent had no room of its own until the picture arrived, so what stood below it jumped. The room is there from the start now.

= 0.221.0 =
* New: Glass on every container (Style > Glass). What is behind it shows through, blurred, under a tint you choose. Visitors who ask for less transparency get a solid color.
* Fix: With a Sticky container at the top, links to a place on the page stop below it instead of under it, and the Tab key never leaves a link hidden behind it.
* Fix: The page no longer moves by the height of a Sticky container at the moment it sticks.
* Fix: An Off-Canvas panel over the page closes when you choose a link in it that leads to a place on the same page.
* Fix: A gradient whose Angle or Location is changed for tablets or phones now changes there. It was left out unless both colors were chosen again for that screen.
* Fix: Nested Carousel with Pagination "Fraction" (1 / 4) takes its Color and Active color. They changed only dots and the progress line.

= 0.220.0 =
* New: Accordion has Item Box in Style. "Card" puts each title and its answer in one box, "Panel" puts all items in one box with lines between them, each with its own background, border, corners, shadow and padding for Normal, Hover and Active.
* New: Accordion can show numbers (01, 02, 03) before the titles and a square or round background behind the icon.
* New: Marquee can show the names under its pictures, and has a pause button for phones and slow readers.
* Fix: Image Stack with a card width in % no longer covers what is below it on a phone.
* Fix: Marquee pictures and words with a link stay links when they come round again, and a link reached with the Tab key is brought into view.
* Fix: Marquee no longer jumps in the middle of its loop when its pictures load late.
* Fix: Accordion items open and close without a small jump at the end, and at once for people who ask for less movement.

= 0.219.0 =
* New: Copy Button can stand on the element above ("Put it on"), so it never covers a menu or a button in a section's corner.
* New: Icon has a Link Name, read aloud for people who cannot see the icon. Without one the address is read.
* New: pages with the Canvas or Full Width layout have one main area and a "Skip to content" link where the theme has none.
* Fix: Animated Button never cuts a word in two on a narrow screen.
* Fix: Testimonial Carousel and Reviews: the arrows no longer stand on the words (under the slide on phones, and always for Reviews).
* Fix: the dots of every carousel and of Image Stack have room for a finger; they look the same.
* Fix: Focus Stack: a waiting slide is a button for a keyboard and a screen reader, no longer hidden from one while the other could reach it.
* Fix: Dynamic Container: a row without links in it can be scrolled with the keyboard.
* Fix: Price Table: the mark stays beside its words when they take two lines.
* Fix: Progress Bar: the words in the bar are black or white, whichever can be read on the bar's color. A chosen color stays.
* Fix: Table of Contents lists the headings of the page when there are post cards on it. Before, it looked inside the first card and stayed empty.
* Fix: small words in Price Table, Countdown, Testimonial Carousel, Reviews, Blockquote, Posts, Archive Posts, Blog Posts and Dynamic Tabs (the line under a title) are less faint.

= 0.218.1 =
* Fix: Floating Elements (floating buttons and bars) show on sites that have Refraction Pro too. Before, they disappeared as soon as Pro was active.
* Theme Builder: a draft has "Publish" in the list, and Loop Items have "Publish all drafts" in one press. Before, a draft said "Not shown until published" with no way to publish it there.
* Fix: Blog Posts, Blog Archive, Author Box, Events List and headings inside a text: a title with a link keeps its own typeface and size when Site Settings gives links a font.
* Fix: Blog Posts, Lead Story layout: with a wide space between columns the stories stay inside the screen on a phone.

= 0.218.0 =
* Fix: Portfolio, Masonry layout: the tiles stand one gap under each other. Before, every row of tiles was followed by a very large empty space.
* Fix: a header's Sticky container, and every widget in a header that needs a script, works for every visitor. Before, the first visit after saving the header worked and later ones did not, because the saved copy of the header forgot its scripts and styles.
* Fix: headers: "Text, Menu And Icon Color" (At The Top and When Scrolled) colors the Mega Menu too, and a menu's own hover color shows in a container that has it.
* Fix: saving a page or template that was deleted in another window says so instead of a PHP error.
* Fix: Mega Menu on phones and tablets: with a logo beside it, the stacked list opens under the bar, as wide as the screen. Before, it was squeezed into the space beside the logo and its first items could end up above the screen.
* Mega Menu: "Close button color" for the slide-in panel, so the cross can be seen on a dark panel.
* Fix: Heading and Content Text: a heading with a link keeps its own typography when Site Settings gives links a font.
* Fix: Loop Carousel: Arrow color and its Hover color reach the arrow itself.
* Loop Item templates: Post Excerpt, Post Info and Author Box are now in the widget panel, so a card can be made with them.
* Loop Grid, Loop Carousel and Dynamic Tabs: a card template that is not published yet can be chosen by those who may edit it. Visitors see it once it is published.
* Posts and Archive Posts: "Categories From" chooses which taxonomy the Categories in the line under the title come from, for example tags.
* Post Featured Image: no thin strip under the picture.
* Refraction MCP and Ask Claude know a widget's own "Hide ..." settings (hide the prefix, hide the label, hide when empty).
* Refraction MCP: templates keep the widgets that only templates have (Post Content, Post Excerpt, Post Info, Post Navigation, Post Comments, Author Box, Archive Title). They were left out before.

= 0.217.2 =
* Fix: Dynamic Tabs open the tab that holds what the page's address names. After sending a form inside a tab, the visitor came back to the first tab and did not see that it worked.

= 0.217.1 =
* Pasting, duplicating or moving a widget whose cards or items were all removed no longer brings its default ones back.
* Refraction MCP and Ask Claude: a list row saved with no icon keeps no icon, instead of getting the check mark back.

= 0.217.0 =
* Copy Button: under Advanced on every widget and container. Visitors press it and paste the design, with its pictures, in the editor of any Refraction site. Only what you switch it on for can be copied; a form's addresses, webhooks and keys never go along.
* Ctrl+V in the editor takes a design copied from another site or with a Copy Button, wherever you are on the page. Paste from other site still works.
* Price Table: Alignment under Box now moves the price and the list too, not only the words.
* Mega Menu: on a phone and a tablet an open dropdown with its own width is as wide as the menu, not wider than the screen, and a theme's button colors no longer paint the menu.
* Mega Menu: on sites with plain links (?page_id=5) only the page you are on is marked, not every link.
* A pasted design that needs a widget this site does not have says which one, instead of leaving it out in silence.
* Fixed: on a page not made in the editor (by Claude, or imported) a widget could not be pasted next to another one.
* Fixed: Before and After left an empty strip under the picture when its Shape or Height was taller than the picture.
* Fixed: on a phone, a Flip Book with its arrows beside it ran over what comes after it.

= 0.216.0 =
* MCP server: speaks the current protocol (2026-07-28) and still answers older clients; tools have titles and say which only read.
* MCP server: headers, footers, single, archive, 404, popup and loop item templates can be listed, read and drafted, with a preview link. Nothing is published.
* MCP server: copy a page to a draft (copy_page), change only some parts of a draft (edit_draft), read a page as an outline or one element, and offer a draft to its page without sending it again.
* MCP server: the widget list shows only what works on the page being built, in groups; settings say what can be different on a tablet or phone.
* Fixed: a page read by Claude and saved again kept losing section names, links to other pages, move, rotate and scale settings, map points and the spacing of older Pin Boards.
* Ask Claude knows the newer widgets, and can use the site's and the post's own details, page scrolling, Live Background and floating shapes.

= 0.215.0 =
* Fixed: Typography and the other popup settings were empty on tablet and phone for headings, texts and buttons inside Refraction's widgets (Content Text and many more), and a tablet or phone value did not reach the published page.
* Pin Board: Space Between Notes has its own Column and Row, linked or separate, for each screen size. Boards made before keep their spacing.
* Device Showcase: Card Motion, Floating, Slideshow and Device Floats Gently can be set for each screen size, so a phone can have a smaller ring or no movement.
* Device Showcase: Size At The Front for orbiting cards, next to Size At The Back.
* Floating Container: the Floating settings can be set for each screen size.

= 0.214.0 =
* Hover animation for the buttons widgets draw by themselves: arrows, page numbers, Load More, filters, tabs, menu and close buttons, submit, minus and plus, booking and calendar buttons and more, in 85 widgets. Style > Hover animation > Each part, one setting for each kind of button, with the same animations as the Button widget. It shows in Edit Mode as soon as it is chosen, plays for the Tab key and a tap too, and stays still for visitors who ask for less motion.
* Carousel arrows, hotspot markers and the video play button stay exactly in their place while they animate.

= 0.213.0 =
* Flip Book: the pages can come from a PDF file. Content > Pages > Pages From: Containers, or A PDF file from your Media Library. Every page of the PDF becomes a page of the book, in the PDF's own shape, and its links work. The PDF is only fetched when the book comes near the screen, long PDFs stay light on phones, and there is an optional download button. Your containers are kept for when you switch back. The PDF reader (PDF.js by Mozilla, Apache License 2.0) is bundled in the plugin; nothing is loaded from another site.
* Fixed: in Edit Mode a Flip Book could ignore a new Look until the page was loaded again. It happened to any widget whose internal id has only digits, about one in 27, so it also covers Dynamic Tabs, Dynamic Container, Image Stack, Pin Board, Before/After, Ring Diagram, Connector, Hotspot, map markers and Floating.

= 0.212.0 =
* New widget, Flip Book: a book whose pages are containers, so anything can go on a page. Three looks: Hardcover, Magazine and Ring-Bound. Pages turn by dragging a corner, swiping, tapping the edge, the arrows, the bar or the keyboard, and buttons and links on a page keep working.
* Two pages side by side or one at a time for each device, page shapes, an own full screen view, playing by itself, a page-turning sound, a page to open at, and links that open a page from anywhere on the site (#menu-3).
* Fixed: on a page not made in the editor (imported, or built by Claude), copying a slide, tab or other item did nothing and moving one lost its content. It covers every widget whose items are containers.

= 0.211.0 =
* New for containers in the Header builder, Style > On Scroll: the header's On Scroll settings for one container. Its own Effects Offset, Back To The Top Style At, speed, and what it does when scrolling down: slide up, fade, shrink, fold or blur away while the rows under it move up. It comes back when scrolling up or only near the top. What is left empty follows the header.
* The container's At The Top and When Scrolled looks are in Style > On Scroll Look (before: Header On Scroll).
* Try It Here is in the container too, and choosing how it leaves shows it once on the canvas.

= 0.210.0 =
* New widget, Tabbed Menu: a menu button that opens a panel of tabs, each with its own links, and submenus that open beside the panel. One list holds the tabs, links and submenus; a tab can also show a WordPress menu. It opens with the tab of the page a visitor is on and marks that page.
* Where there is no room beside the panel, as on a phone, submenus open under their link, and a tap opens a submenu before a second tap goes to the page.

= 0.209.0 =
* New for containers in the Header builder: Style > Header On Scroll. Each container has its own "At The Top" and "When Scrolled" look (background, blur behind, text and menu color, border, corners, shadow, padding, min height), and can show always, only at the top or only when scrolled. The canvas shows each look as you style it.
* New in Header Settings > On Scroll: Back To The Top Style At, so the scrolled background and logo can stay until the very top of the page.
* Fixed: a container with its own Sticky inside a Fixed or Sticky header. The logo, the background and the container changed at different places, and the container could leave the header. They change together now.
* Fixed: "Comes Back: Only near the top" brought the header back only at the very top of the page. It returns once the Effects Offset is reached.

= 0.208.0 =
* New in Header Settings: Position (Default, Absolute, Fixed or Sticky, per screen size, with an offset from the top).
* New in Header Settings: On Scroll. An effects offset, and what the header does while the page goes down: stay, slide up, fade, shrink, fold or blur away. It comes back when scrolling up, only near the top, or at once in its scrolled style.
* New in Header Settings: Header Style, with "At The Top" and "When Scrolled": background, blur behind, text and menu color, border, corners, shadow, padding, side space and the containers' height. "Try It Here" plays it in the editor.
* Site Logo: a height, and a width and height "When Scrolled" with an animated change of size.
* Editor: page, header and popup settings show the screen size of each per-screen setting, and number fields show more digits.

= 0.207.3 =
* Fix: on the Refraction screens of the WordPress dashboard, time, month, week and phone fields look like the other fields, in every look. The name field and the foot of the Publish box can be read in the dark looks, and every dropdown shows its arrow.

= 0.207.2 =
* The name Refraction is drawn in thin, wide, round letters that match the thin lines of the logo (theme 1.2.2).

= 0.207.1 =
* The name Refraction has new lettering: simple and round, on the loading screen, the dashboard, "View details" and the Just Refraction picture (theme 1.2.1).

= 0.207.0 =
* New logo: the line prism, in the editor, the Refraction dashboard, the WordPress menu, the loading screens and the icon font. It takes the color of the text around it, so it reads on every light and dark look.
* The name Refraction has its own lettering, drawn from the logo's lines and angles.
* New loading screen: the logo draws itself, the name follows, then light runs through the prism. It stands still when your device asks for less motion.
* The "View details" window and the update list show the logo, and "View details" says what Refraction does.
* Just Refraction 1.2.0: the new logo on the theme's picture, and the author is Refraction.

= 0.206.1 =
* Fix: right after an update the Plugins screen could offer the version that was just installed once more.
* The Plugins screen names Refraction as the author. Where the code comes from stays in NOTICE, license.txt and Credits.

= 0.206.0 =
* New: other widgets can offer signing in with Google and Facebook with the same keys. The Form Builder of Refraction Pro 0.3.0 does, in forms that sign people in or create an account.

= 0.205.0 =
* New: people can sign in and make an account with Google and Facebook in the Login And Registration widget. Fill in your own keys once in Refraction > Social Sign-In, which says step by step how to get them, then choose the buttons under Google And Facebook in the widget.
* New: the buttons go above or below the form, under each other, side by side or as logos only, in four looks that follow the rules of Google and Facebook, with every setting of the Button widget under Style.
* New: somebody new is asked only for the required boxes Google or Facebook did not answer. Somebody who has an account already is connected to it, after their password where the address is not proven. Staff always show their password first.

= 0.204.0 =
* All of 0.204.0-foundation.1 to foundation.19, listed below, on the main line: the redesigned settings panel and Refraction screens, Blog Posts and Blog Archive, scrolling effects, Live Background with Floating Shapes and Floating Text, User Profile and User Details widgets, Login And Registration, styling for the parts of over 70 widgets, and Refraction > Add-ons.
* Form Builder, Event Builder, and Dashboard And User Profile are still in Refraction in this version, and work as before.

= 0.204.0-foundation.19 =
* New: Refraction > Add-ons has a place for the license of Refraction Pro, the coming plugin with Form Builder, Event Builder, and Dashboard And User Profile. Nothing leaves Refraction in this version.

= 0.204.0-foundation.18 =
* Fixed: The button in the "Refraction Data Updater" notice could not be read (blue on blue).
* New: Login And Registration widget: sign in, create an account, a forgotten password and a new password, all on your own page. Eight layouts (one form at a time, tabs, beside a panel, a panel that slides across, side by side, rows that unfold, a few boxes at a time, a card on a large picture), on the page, in a popup or in a drawer.
* New: ten ways to go from one form to the other, boxes that follow one after the other, a password strength line, and three looks for the button while it works.
* New: choose the boxes people fill in for their account. Phone, address and your own fields show in the User Profile and User Details widgets.
* New: accounts can be confirmed by email first, people can go to another page for each role, and links to #rf-login or #rf-register open the form from anywhere on the page.
* Changed: the Dashboard, User Profile and User Details widgets are one add-on in Refraction > Add-ons, "Dashboard And User Profile", and are marked as part of Refraction Pro. They keep working as before.

= 0.204.0-foundation.17 =
* New: the Number field has four more looks for its minus and plus buttons (separate, round, rounded pill, line under the number). The buttons have their own border radius, border, shadow and space, and so does the box around them. The same goes for the number on a choice and for an event's Ticket limit and Tickets per person.
* New: an event's booking form can be styled in Event Details and Event Button: the form, its labels, boxes, notes and send button, and minus and plus for the number of tickets in five looks.
* New: styling for the parts of over 70 widgets that had none: corners, borders, colors and fonts of arrows, dots, badges, calendars, table bars, buttons and more. Nothing changes on a page until you set it.
* Fixed: Border radius on a Number field with minus and plus rounded only the middle; it now rounds the whole box.
* Fixed: a theme's button style could square off the corners of minus and plus.
* Fixed: a calendar that opens from its box could not be styled.
* Fixed: tiles in a form left an empty gap under them on phones.

= 0.204.0-foundation.16 =
* New: 24 User Details widgets, one for each piece of a person's information, to design a profile page (or any page) your own way: Photo, Cover, Name, First Name, Last Name, Username, Email, Phone, Address, City, State, Zip Code, Website, About Me, Birthday, Company, Job Title, Member Since, Role, Member Number, Activity Count, any field of your own, Edit Profile Button and Log Out Button.
* New: each detail has ten layouts (icon tile, card, pill, line, frame and more) and four color styles; photos have eight shapes and a ring.
* New: one Edit Profile Button opens all the details on the page and saves them together, or give a detail its own pencil.
* New: people can add a cover picture to their profile.

= 0.204.0-foundation.15 =
* New: seven User Profile widgets for a "my account" page on any kind of site: Profile Header (with a photo people upload themselves), Profile Details, Profile Completion, My Activity, Account Menu, Security And Privacy, and Member Card with a barcode.
* New: Profile Details starts from a list of fields for 14 kinds of business (salon, clinic, gym, restaurant, property, garage, school and more). People change their details on the same page. A field can be one only your team changes, on the person's screen under Users.
* New: people can change their password, sign out other devices, and ask for a copy of their data or to have it erased. A new email address counts once its link is opened.
* Fixed: a password with a quote mark, set on WordPress's own screens, did not work in the Login widget and in Form Builder's sign-in.

= 0.204.0-foundation.14 =
* New: Refraction > Add-ons. Turn Form Builder and Event Builder on or off for this site. What is off is not loaded; everything made with it is kept and comes back when it is turned on. Event Builder needs Form Builder, so they follow each other.
* Fixed: a page with a widget whose add-on or plugin is off lost that widget when the page was saved. The editor now shows a box in its place that says what it needs, and saving keeps the widget as it was.
* Fixed: a form, event or dashboard page saved while its add-on is off stays what it was.

= 0.204.0-foundation.13 =
* Refraction in the WordPress dashboard is redrawn: one frame in the colors of the Refraction mark, with a menu in groups (Build, Forms and events, Fonts, icons and code, This site) beside every Refraction screen. It follows your Interface theme.
* Home shows the pages you last worked on, drawn small from what is on them, the parts of your site with the template each one uses, and what came in through your forms. It says so when visitors or search engines are kept out.
* "Find a page, screen or setting" at the top of every screen: press / and type. It opens the page, or the settings tab with the setting marked.
* "New" on every screen makes a page, header, footer, popup, form or event.
* Settings and Tools list their parts beside the settings, and Save Changes stays in view.
* WordPress's own menu folds to its icons on Refraction screens to give them room; open it there and it stays open.
* Made for phones: the menu opens from the side, and lists of templates read as blocks.
* Fixed: clicking two rows of a Records Table quickly could show the first one's details for the second.
* Fixed: Submissions was cut off at 1200 pixels on wide screens, and Popups and Loop Items had empty pictures in the Theme Builder.

= 0.204.0-foundation.12 =
* New sites start with darker Primary, Text and Accent colors that are easy to read on white, and with white text on them. Sites already built, or moved from Elementor, keep their colors.
* Site Settings > Buttons: "Use as the default" makes every Button follow those settings, the same in Edit Mode and on the site, until it is given its own. The Link color then leaves Buttons alone. On for new sites, off for existing ones.
* Site Settings > Buttons and Typography no longer show a warning that sent you to another page for what the switch beside it does.
* Fixed: on Refraction > Settings, WordPress's footer covered a corner of Save Changes.
* Settings > Images: "Make pictures lighter" makes WebP copies of the JPG and PNG pictures already in the library and shows them on your pages. The originals stay, and "Go back to the originals" undoes it.
* The plugin is much smaller to download: scripts, icons and fonts that nothing used are no longer in it.
* Libraries with known security warnings updated or no longer included.

= 0.204.0-foundation.11 =
* Fixed: searching records by a single word ("Smith", "Aileen") found nothing, because the word was read as a booking reference.
* Fixed: the Animated Button's design pictures looked faded in the panel; they show their real colors again.
* Fixed: the "Check out Global Fonts" and "Check out Global Colors" tips covered the settings; they open beside the panel.
* Accessibility: classic Tabs, Accordion, Toggle, Floating Bar, Data Table, Stat Card, Summary, Itemization and Build Scene describe themselves correctly to screen readers; the audio player keeps its title; the Nav Menu's submenu arrow is easier to hit.
* Fixed: double-clicking a name in Structure renames it again; the first click used to close Structure.
* Fixed: in Edit Mode, the Sidebar Panel's "Show the popup again" button was hidden under the screen size label.
* Safer: a visitor can only send a fair number of address searches to the outside lookup service.
* Safer: the library that cleans HTML in the lightbox, Text Path and the editor (DOMPurify) is updated to 3.5.2.

= 0.204.0-foundation.10 =
* Fixed: Site Settings fields say what is set. A Typography field shows its font, size and weight, a color its hex or the name of its Global Color, and each Global Fonts row its font. Point at a field to read all of it.
* Fixed: a color linked to a Global or Custom Color could show nothing in Edit Mode until it was unlinked: when the Global Color was new, after Site Settings had been saved, or when the editor was opened in another browser tab. New Global Colors and Fonts are also in the globe list at once.
* The editor opens faster. Sites with many forms gain the most. The list of widgets is asked for at once, also in a background tab, and the Global Colors and Fonts need no request of their own.
* On Apache servers the browser keeps Refraction's own files and they are sent compressed. The rules are put in place only when the server accepts them.
* A server error while the editor opens is tried again, where the panel used to stay on its loading state.
* The "Can't Edit?" notice no longer counts time spent in another browser tab.

= 0.204.0-foundation.9 =
* Fixed: a Live Background in Page Settings could not be seen on the site when the page's sections have backgrounds of their own. It now shows over the sections' backgrounds and under their content. Looks that fill the screen leave sections with a picture, video or slideshow as they are. A new Layer setting can put it behind the sections.
* Page Settings: Floating Shapes and Floating Text start over the content, so sections with a background do not hide them.

= 0.204.0-foundation.8 =
* Page Settings > Style: Live Background, Floating Shapes and Floating Text for the whole page, with the same settings as on a container. They stay on the screen while the page scrolls.
* Live Background: 21 new looks. Fluted Glass, Riso Dither, Noise Shimmer, Dot Grid Wave, Fluid Smoke, Light Rays, Holo Foil, Halftone, Caustics, Aurora Flow, Silk Waves, Liquid Metal, Heatmap, Liquid Glass, Mesh Gradient, Starfield, Bokeh Dust, Glow Orbs, ASCII Plasma, Pixel Grid and Topo Lines.
* Live Background: the looks are shown in groups with their names. New settings: Ground (filled or see-through) and, for Light Rays, Light Comes From.
* Floating Shapes, Floating Text and Grain now always lie over a Live Background in the same container.
* Fixed: taking off a moving Live Background could give a JavaScript error in Edit Mode.

= 0.204.0-foundation.7 =
* Live Background: two new looks. Cherry Blossom: pink petals that turn over as they fall, with a whole flower now and then. Snowflakes: six-armed flakes, each a little different, among soft snow. Both have a Wind setting.
* Live Background: each look starts with colors that suit it, and there are two new color sets, Blossom and Snow.

= 0.204.0-foundation.6 =
* New on every container: Style > Live Background. Moving colors behind the content, over the container's own color, picture or video, in eight looks: Soft Colors, Silk, Fog, Waves, Particles, Map Lines, Northern Lights and Drops.
* Live Background: eight color sets (one is your site's global colors) or four colors of your own, with speed, size, amount, direction, opacity, how it answers the pointer or a finger, and where on the container it fades out.
* Live Background: set per screen size whether it moves, stands still or is hidden. It stands still for visitors who ask for less motion, rests while it is out of view, and loads only on pages that use it.

= 0.204.0-foundation.5 =
* New widget: 3D Product Viewer. Visitors turn a product, come closer and open the points on it, each with a title, a text and a button. Use your own .glb model or start with the sample chair.
* 3D Product Viewer: press Place A Point and click the product in the preview to put a point there, drag a point to move it, and press Use The View I See Now to keep the angle you found.
* 3D Product Viewer: buttons for zoom, turning, back to the start and the full window; keyboard and touch; a picture instead of the 3D where a browser cannot show it. The 3D library loads only when the product comes near the screen.
* 3D Build Scene and 3D Product Viewer: models saved with Draco or Meshopt compression work.
* Fixed: in Edit Mode, letters typed while the server was drawing the widget could go missing in the preview.
* Fixed: the editor's rail had an Ask Claude button that did nothing. Ask Claude opens from the WordPress admin bar.
* Fixed: settings with their own size for tablets or phones were marked as changed on a widget nobody had changed.

= 0.204.0-foundation.4 =
* Container, Scrolling Effect: eight new ways to leave the screen: Slides to the right as the next comes in, Lifts away, Stays as the next slides over from the right or the left, Parts in the middle like curtains, Turns like a cube, Fades into the next, Closes to a circle.
* Container, Scrolling Effect: choose how long it stays first, how long the effect takes, its movement, how strong the shade is and how round its corners get.
* Container, Scrolling Effect: the effect plays in Edit Mode as soon as it is chosen, and again with Play.
* Page Settings, Scrolling: a progress line, section dots as dots, lines, numbers or names on either side with their own colors, how far one turn of the wheel goes, and links and keys that glide too. Try It Here lets the page scroll in Edit Mode as on the site.
* Fixed: "Shade As It Goes" and "Also On Phones" (Scrolling Effect), the arrows and progress line of Pages Side By Side and the site cursor's links could not be turned off.
* Fixed: "One section per scroll" and "Snap to sections" stopped at the wrong places when containers have a Scrolling Effect. Smooth scrolling no longer moves the page behind an open popup.

= 0.204.0-foundation.3 =
* New widget: Blog Posts. Seven layouts chosen from pictures: Cards, Lead story, Picture tiles, Mosaic, List, Headlines (the picture follows the pointer) and Timeline (by month or year). Each has its own arrangement for tablets and phones, with a row to swipe where it fits.
* New widget: Blog Archive. The same layouts for category, tag, author, date, search and blog pages, with the archive's name and description, a filter, a search box, an order menu and the number of posts. They work without leaving the page, and the address of a filtered list can be shared.
* Both: reading time, author with picture, comments, category above the title or on the picture, a panel for posts without a picture, and Read More and Load More buttons with every setting of the Button widget.
* Posts and Archive Posts are unchanged. A filter that finds nothing now shows their "Nothing found" message.

= 0.204.0-foundation.2 =
* Settings panel, every widget: a small group of settings (Duotone on the Button, and about 300 more) is no longer something to open. It is shown at once, under its name. Only a tall group opens and closes.
* Settings panel, every widget: a section with only a few settings (Title, Meta, Excerpt and Read more in Posts; Image, Name and Title in Testimonial) is always open. Extras that are off until you want them, such as Reveal animation, stay closed.
* A group does not fold away while you change its settings.
* "Find a setting" opens the group a setting is in.
* Fixed: the Post Excerpt widget could not be added in the editor.

= 0.204.0-foundation.1 =
* New look for the settings panel: the name at the left and its field at the right, soft filled fields without borders, thin lines between sections, choices as a track with the chosen one raised, cards for Typography, Shadow and the other pop-ups.
* Colors, typography and shadows say what they are set to ("#5B00FF", "46 px, 600", or the Site Settings color's own name), so nothing has to be opened to see it.
* Margin, padding, borders and corners show which side each number is for with a small picture.
* Refraction themes (Daylight, Graphite, Ember, Blueprint, Contrast and Automatic): every word and icon in the editor can be read in all of them, and Publish, Save Changes, the rail, the menus and the pop-ups wear the theme's own colors.
* The code box and the text editor follow the Refraction theme too.
* Fixed: on a slow connection the panel could stay at the left.
* Fixed: a script error when Site Settings was opened while a widget was still loading.

= 0.203.0 =
* Content Text: Read More. Cut the text to a number of lines, a height or a number of elements, and show and hide the rest with a button: Read, Learn, View, See or Show more, or your own words.
* Content Text: the cut text can fade out or run into one or two colors.
* Content Text: the Read More button has the Button widget's settings, five looks, five places (under the text, over its edge, at the end of the last line, between two lines, a round icon) and four ways to open.
* Text Editor, Icon Box, Image Box, Testimonial, Alert, Author Box and Call to Action: the same cut, edge, words, places and openings for their Show More.
* Icon, Icon List, Icon Box and Content Text: the icons can have another animation on hover than the one at rest. Icon List: words that underline or move on hover.
* Fixed: a gradient background on a button inside another widget had no colors.

= 0.202.0 =
* Nav Menu: a Layout section. Columns (submenus always open), items that fill the row, a line, dot, slash or diamond between items, submenus in columns, and submenus that open to the side of a vertical menu.
* Nav Menu: when the items do not fit, the rest can go in a "More" menu, or the row can be swiped.
* Nav Menu: a box behind the items (background, glass blur, padding, border, corners, shadow), and menu item descriptions.
* Nav Menu hover effects: a line or a background that glides from item to item, three fills, a wavy line, a second color; words that roll, jump, grow, move or tilt; the other items fade, blur or get smaller. The effect can show on the current page.
* Nav Menu submenus: four more openings, items that come in one by one (also in the hamburger menu), opening speed, and a time they stay open.
* Fixed: Pill and Background Fill without a color hid the words; an item lost its effect while the pointer was in its submenu; submenus and their submenus could open off the screen; with Top level only, arrows that opened nothing; some themes drew a dark box behind the submenu arrow.

= 0.201.0 =
* Number, Dropdown, Time, Date and Country have a Layout section with Show as. Number: buttons or a slider. Dropdown: a list with a search box, or buttons. Time: a dropdown of times, or buttons. Date: a row of days, or day, month and year lists. Country: buttons.
* All five: label above, at the left or at the right (per device), box width and side, text alignment in the box.
* Number: jump between numbers, minus and plus both at the right or as small arrows. Time: 12-hour clock, times under Morning, Afternoon and Evening.
* Date: one to three months side by side, weeks from Monday, calendar as wide as the field. Country: only some countries, some shown first.
* Style: Buttons, Days and Slider sections.
* Fixed: a calendar with two months on the page was wider than a narrow form; a theme's button style reached the calendar's Clear and Today.

= 0.200.0 =
* Steps: a step can show only for some answers; the progress, Next, Back and the required fields follow.
* Steps: new Go on after a choice, Keep the answers after a reload, title HTML tag, alignment and description style.
* Forms: messages show under each field that needs attention, not only in the browser's bubble on the first one.
* Rating: stars (or the dropdown). File upload: a drop area with the list of files. Text and Long text: fewest and most characters with a count; Long text: lines tall. Choices (many): fewest and most.
* Fixed: Enter in the country or address list also went to the next step; a calendar opened by itself on a new step; on phones the progress was scrolled out of view after Next.
* Fixed: a required Yes / No, a wrong phone number and too few repeater rows were noticed only after sending; "example.com" was refused as a website.
* Fixed: in rows added to a Repeater the calendar, country list, signature pad and phone pattern did not work.
* Fixed: pressing Submit twice sent the form twice.
* Fixed: a field with the same key as a step's title was renamed, so rules about it never matched (new forms).
* Fixed: a theme's button colors, paddings and corners on the form's own buttons (Account tabs, step sidebar and accordion, tabs, country box, minus and plus, Clear signature, row remove); the File upload's description was missing.
* Fixed: with the Twenty Twenty-One theme the Picture height of choice cards did nothing and the cards grew very tall.

= 0.199.0 =
* Animated Button: Design is a set of pictures, each design as it is and pointed at.
* Animated Button: new Click effect (Ripple, Sparks), Button on hover: Follows the pointer and Stays put, and own icons for Icon cycle.
* Animated Button: with a link, Paper plane and Icon cycle play their click before the page opens (can be switched off).
* Animated Button: as a form's Submit it says "Sent", or shows that it is busy, only when the form is really being sent, and does not send twice.
* Animated Button: fixed the colors some themes put over the designs, Invert sweep's text that could not be read on hover, long texts and wide buttons that ran off a phone, letter settings in Nebula glow and Space, and the focus ring.
* Animated Button: with no text the icon is in the middle, and the button can have a name for screen readers.
* Animated Button: typing its text in Edit Mode changes only the text, without drawing the button again.

= 0.198.0 =
* Edit Mode: Publish shows that it is working. A line runs around the button, its arrow moves and a note says "Publishing…"; then it turns green with a tick, "Published", or red, "Not saved", when the site refuses the save. Save draft and Ctrl + S show it too.
* Edit Mode: Advanced > Layout is one plain list again, without the General and Grid Item boxes. The Grid Item settings show under their heading for elements inside a grid.

= 0.197.1 =
* Dynamic Tabs: typing a tab's title, subtitle or badge changes only that text in Edit Mode; the tabs are not drawn again and the open tab stays open, as an accordion too. The indicator follows a title that got longer.
* Dynamic Tabs: a change that draws the tabs again in Edit Mode keeps the tab you opened in the preview open, instead of going back to the first.

= 0.197.0 =
* Phone Showcase: typing in a text (label, heading, description, step titles and descriptions, card texts, button texts) now changes only that text in Edit Mode, without drawing the whole widget again on the server or jumping back to the first step.
* Editor: texts linked to their setting (data bindings) all update in place, not only the first one, and a text changed together with another setting still redraws the element.

= 0.196.0 =
* Shape Mask, Clip background only: with the shape's own Background Color set, the container now keeps its Background Color around the shape and only the picture moves into the shape, so both colours can be changed and seen in Edit Mode and on the site. Without it, the whole background still fills the shape.
* Editor: per-screen settings, the sizes popover and the canvas label show device icons (Desktop, Laptop, Tablet, Phone) again in place of the coloured dots.

= 0.195.0 =
* Refraction now knows whether a site was moved from Elementor or built with Refraction from the start (Site Origin), from the traces a conversion leaves. Ask Claude and the MCP get_site report it, with what a moved site carries over: its plugins, whether Elementor or its data is still there, the lazy-load setting, and a login page moved by another plugin.
* Fix: the Edit Mode link Claude asks for (MCP open_editor) works on sites where another plugin moves the login page. It went through wp-login.php and ended on that plugin's sign-in page, signed out; it now goes through the home address.
* Fix: Shape Mask with Clip background only now shows the container's background picture on the published site when the container sits inside a section further down the page. Lazy-loaded backgrounds were released for the outer section only, so the shape kept just its Background Color on the site while the editor showed the picture.
* Shape Mask: the Background Color setting now says that it sits under the background picture, and that Overlay Color colours over it.

= 0.194.0 =
* Fix: Shape Mask with Clip background only now follows the container's Background Color. Changing the colour in the editor no longer leaves the shape blank, and on load the shape shows the full colour (it was copied half-way through the container's colour transition).
* Shape Mask and Deco Blob: Flat Edge has nine positions: Top Left, Top Center, Top Right, Center Left, Center Center, Center Right, Bottom Left, Bottom Center and Bottom Right. A corner is cut straight on both sides; Center centres the shape that way; Center Center centres it with no flat side. Saved Left / Right / Top / Bottom edges keep working as Center Left / Center Right / Top Center / Bottom Center.

= 0.193.0 =
* Fix: the site cursor no longer disappears when you click or hold the left button and move (the browser's own drag hid it and left it small). A click now shrinks the ring around the pointer instead of pulling it to the side.
* Site cursor: two new looks (a dot with a fading trail, a soft glow), an On Click effect (shrink, ripple, pulse or nothing) and Stretch With Speed. All drawn by the same small script, with nothing extra to load; off for visitors who ask for reduced motion.

= 0.192.3 =
* The containers our own widgets put in by themselves now start plain: no background, border, corners, shadow or padding, so you design them your way. This covers new Dynamic Container items, Floating Container and Device Showcase cards, Timeline entries, Connector steps, Pin Board notes and their Heading/Footer, Hotspot tooltips, Dynamic Tabs panels, Focus Stack parts and Showcase Wheel slides. Pages you already built keep their look.
* A new check (`scripts/check-plain-containers.php`) keeps it that way.

= 0.192.2 =
* Fix: Dynamic Container's "Play when the page opens" now plays in Edit Mode, and starts whenever the row scrolls, also when it only scrolls later (items drawn after the widget in the editor, pictures or fonts arriving, a narrower window). Before, it decided once at start-up and often never played. Turning it off in the panel stops it at once; a visitor's own Pause still holds.
* Fix: Device Showcase's "Play By Itself" in Edit Mode no longer stops for good once a slide is picked: a dot, an arrow, a swipe or a tap shows that slide and playing goes on from there; opening a slide's or a card's row in the panel holds its slide until the row is closed (or the card is no longer chosen).
* Fix: Device Showcase stopped playing after a dot or arrow was clicked or tapped, on the site too: the button kept focus and it waited while focused. It now waits only while used with the keyboard. Dynamic Container also follows Play when the page opens through undo and redo.

= 0.192.1 =
* Content Text, Icon List: the core Icon List's Icon View (Default, Stacked, Framed) and Shape (Content > Icon List), with the stacked and framed colours, space around the icon, frame width and corners in Style > Icon List Icon, and Icon Animation (Pulse, Float, Bounce, Spin, Swing, Shake, Heartbeat, Fade in, Zoom in), played all the time, while its item is hovered or once in view, with duration and a delay between icons. They show in Edit Mode as soon as they are chosen.
* For contributors: scripts/check-part-coverage.php fails when a widget that reuses a core widget's settings leaves one out without a written reason (report: docs/refraction/shared-parts-coverage.md), and docs/refraction/widget-features.md lists what Refraction added to the core widgets and to every widget, to read before building or changing one.

= 0.192.0 =
* The Content widget (added in 0.190.0) is removed; what it brought is now in Content Text. A page saved with a Content widget no longer shows it.
* Content Text: the button under the Elements list is now Add Content, centred and solid; it opens Heading, Sub Heading, Paragraph, Text Editor and Icon List and adds the chosen element at the end. The Description element is now called Paragraph.
* Content Text: each Icon List row is one item with the core Icon List item's settings, Text, Icon and Link (a phone number can be a tel: link), and Icon List rows next to each other make one list. The Icon List is styled with the core Icon List's settings: Content > Icon List (Layout, Apply Link On) and Style > Icon List (Space Between, Divider), Icon List Icon (Color with Normal and Hover, Size, Gap, alignment) and Icon List Text (Typography, Shadow, Color with Normal and Hover). The earlier Icon List style settings carry over, and a row saved with several lines shows one item a line.
* Content Text: Paragraph gains the core Text Editor's Columns and Columns Gap.

= 0.191.0 =
* Dynamic Container: new Slide In From setting (Content > Layout, for the scrolling row): Right, as before, or Left. With Left the first item sits at the right and the next ones come in from the left: Next, Play, the count, mouse dragging, finger swipes and the row out to the screen's edges all follow it. The text inside the items still reads left to right, and the grid layout is not changed.

= 0.190.0 =
* New Content widget, to keep a page's elements down: it starts empty, and in the panel you choose Heading, Paragraph or Icon List and press Add Content, as many times as you like. Each element is printed straight into the widget (an h2, a p, a ul) with no wrapper of its own, so a column of text is one widget instead of several. The rows can be dragged into any order; Style has the core Heading, Text Editor (Paragraph) and Icon List settings.
* An empty Content shows what to do in the editor and prints nothing on the site.

= 0.189.0 =
* Device Showcase > Card Motion: the floating cards move together. Circle around the device (an oval of the device's shape or a circle, evenly spaced or each at its own distance, clockwise or not, stopping while a card is pointed at), Orbit with depth (cards at the back grow smaller and pass behind the device), Follow the mouse (each card at its own depth), Wave and Breathe (one card after another), and Fly out from the device the first time the section is seen.
* It adds to each card's own Floating, shows at once in the editor's preview, runs only while the cards are around the device (not one under another on phones), pauses off screen, and never runs for visitors who ask for less motion.

= 0.188.0 =
* Device Showcase is a slideshow: Content > Slides gives each slide its own screen picture and background. The screens slide in like an app, fade, zoom or change at once (Slideshow > Screen Change), with dots under the device, arrows at its sides, a tap or a swipe on the screen, and Play By Itself.
* Each floating card has Shown On Slide, like Phone Showcase's cards: 0 shows it on every slide, a number makes it pop in with that slide. In the editor, opening a slide or a card shows its slide.
* Screen settings for the pictures: Image Resolution, Position, Attachment, Repeat and Display Size, as a background's.
* Layout > Main Container Height: the least height of the whole widget, with the device at the top, in the middle or at the bottom of it.

= 0.187.0 =
* New: Device Showcase widget: a laptop, a tablet or a phone showing your screenshot, with floating cards around it. Like Phone Showcase without the steps, text and buttons. Device: choose Laptop, Tablet or Phone, then the model (three laptops, five tablets upright or sideways, every phone of Phone Showcase), its colour, the screen picture and how it fits.
* Each floating card is an empty container: put any widgets in it. The cards float gently, and in the editor you drag a card by its handle to place it around the device (saved per screen size). On phones they stack under the device.
* Layout: Device On The Left, Center or Right, per screen size, and the device's width.

= 0.186.0 =
* Edit Mode refresh. The black top bar is gone; its tools live on a dark icon rail on the left: the logo's menu (Theme Builder, User Preferences, Keyboard Shortcuts, Help Center, Exit to WordPress), Add, Structure, Site Settings, Page settings, Templates, History, Search and Ask Claude, then Preview, Publish and the save options (Save draft, Save as template, View page).
* Every screen size has its own colour. The rail's size button shows the size being edited; pressing it opens every size in a row, each with its icon and width (arrow keys move, Esc closes). The page frame wears the colour, with no padding around the page and a bar under it giving the size and the width the page is laid out at, live while it changes.
* One panel at a time, at the right edge: Structure takes the panel's place. The panel's close button only hides it (editing stays on); a rail button brings it back.
* The panel: tabs count the settings changed on them, Find a setting jumps to any setting, closed sections say what is set in them, groups inside a section are framed boxes with a count of what changed, and per-screen settings show a dot for every size with its own value (a click lists every size, with a reset for each). Advanced lists the effects in use first and the rest under "Add an effect". A breadcrumb under the page selects any parent, Ctrl K searches widgets, settings and commands, and the Site Settings menu shows the colours and fonts.
* New: Content Text widget: a heading and a description to start, and "Add element" for a Sub Heading, Description, Text Editor or Icon List, printed straight into the widget so a text column is far fewer elements on the page. Their styles are the Heading and Text Editor widgets' own.
* Fixed: the menu's Theme Builder entry was always left out.

= 0.185.1 =
* Skeleton loading now also covers videos, embeds (Video, Google Maps, iframes in HTML) and Lottie animations: each shimmers in its space until it has arrived. A Lottie animation waits in a square space, so the page moves less when it appears. Site Settings > Skeleton Loading > While Pictures Load switches all of these.

= 0.185.0 =
* New: Skeleton loading. While a list or table loads new results (Loop Grid, Posts and Portfolio filters, page numbers and Load More; Records Table; Record Details; record fields; Event Calendar), what is shown turns into a soft outline of the page instead of fading: a bar for each line of text, blocks for pictures, icons and buttons, all where they already are, so nothing moves when the results arrive. Load More keeps the shown cards and adds outline cards after them.
* Pictures that are still arriving shimmer in their space until they appear.
* Site Settings > Skeleton Loading: switch it on or off for lists and tables and for pictures, choose its color (from the text color by default, so it suits light and dark sections, or your own), the animation (a sweeping shine, a pulse or still), its speed and roundness, and how long to wait before it shows (200 ms by default, so a quick answer never flickers). "Show it in the editor preview" shows the skeleton in the editor while you set it.
* Visitors who ask for less motion see a still skeleton; while it shows, the part is marked busy for screen readers and cannot be clicked.

= 0.184.0 =
* Container: Keep Inside This Container > Limit On starts at None, so nothing is kept inside until you choose All sides or one side. Limit On can now differ per screen size: choose it for desktop, tablet, phone and every other size you use. The Edge applies once Limit On is set.

= 0.183.0 =
* Timeline: each entry has its own Pointer Color, for entries with their own background. Empty keeps Style > Pointer > Color.
* Floating Container: new items have no Width or Min Height; each is the size of what it holds until you set one. In the editor an empty item keeps enough room to drop widgets on.
* Floating Container: nothing moves on hover until you set it. Lift and Grow start at none, and new items have no hover shadow. Set the hover in Style > Hover, or each item's Entrance animation, Reveal and Hover animation in its Advanced > Motion Effects.

= 0.182.0 =
* Hotspot: drag a marker on the image in the editor to put it where it should point; its place is saved for the screen size you are editing.
* Hotspot: each item has "Container Instead Of Text". The tooltip then shows the marker's own container: add any widgets and style it like any Container. Click a marker in the editor to open it.
* Google Maps: Markers, each at a real address. Type the address in the editor and it is found on the map (OpenStreetMap), then saved with the page. Markers look and open like Hotspot markers (name, address, more text, link). The map shows all the markers, or the Location at the Zoom, on every screen size. Drag a marker in the editor to move it.

= 0.181.0 =
* Page Settings: Overflow (Default, Hidden, Auto). Hidden stops anything wider than the screen from making the page scroll sideways; sticky elements still stick.
* Main containers: the Edge (Style > Floating > Keep Inside This Container) now also keeps widgets set to Position: Absolute inside the container, on every screen size, and a widget dragged in the editor stops at it. New "Limit On": all sides, or only the left, top, right or bottom.
* Dynamic Container: Layout > Overflow (Default, Visible, Hidden). Visible shows what sticks out above or below the items (a badge, a shadow) instead of cutting it, with Room Above And Below; Hidden cuts everything at the box.

= 0.180.0 =
* Dynamic Container: a new item is an empty container, as tall as what you put in it: no Header, Body and Footer containers inside and no minimum height. The Header / Footer switches are gone from the panel; pages saved with them look the same.
* Floating (Style > Floating, on every widget and container): the same settings as the Floating Container: Motion, Distance, Rock, Time For One Float, Out Of Step, and new Each At Its Own Speed and Stop Floating Under The Mouse.
* Floating: a main (outermost) container keeps what floats inside it 20px inside its left, top, right and bottom edges. Change it in the container's Style > Floating > Edge (per screen size, 0 at least).

= 0.179.0 =
* Highlight Words: words with special characters are highlighted, however the page spells them: apostrophes and quotes (straight or curly), &, accented letters, non-breaking spaces and dashes, on the site and in the editor. A phrase that starts or ends with a symbol (@home, 50%, up!) no longer needs a space beside it.
* Icon: no more empty space under the icon; the widget is exactly the icon's height.
* Icon List: Icon View (Default, Stacked, Framed) and Shape, like the Icon widget, with the background, frame color, frame width, space around the icon and corners in Style > Icon.
* Icon and Icon List: Icon Animation (Pulse, Float, Bounce, Spin, Swing, Shake, Heartbeat, Fade in, Zoom in), played all the time, while hovered or once in view, with duration and a delay between icons, the same as Icon Box's.

= 0.178.2 =
* Site Settings > Global Colors and Global Fonts: each row shows its colour or font and its name again (since 0.76.0 the rows showed only their move and delete buttons).
* A widget colour's Global Colors list closes when its panel is left; it stayed on screen over Site Settings or another element, still showing the colours it was opened with.
* Site Settings > Typography "Use as the default" now covers colours as well as fonts: the Body Text Color, heading and link colours reach widgets that have no colour of their own. Widgets that took a default Global Color (for example a button's Accent background) then follow Site Settings (Buttons, Typography) as well.
* SVG uploads: with "Enable Unfiltered File Uploads" on, administrators can add SVG files from Media > Add New and drag and drop, not only from the page editor. Every SVG is cleaned (scripts removed) wherever it is uploaded.
* Sites moved from Elementor: its Settings page choices (Disable Default Colors and Fonts, Enable Unfiltered File Uploads, CSS print method, font loading, post types, Google Maps key and the performance options) now come over on conversion, and once on update for sites converted earlier. A choice already made in Refraction is kept.
* Shape Mask, Deco Blob and Grain "Upload or manage", and the editor buttons of Connector, Build Scene, Animated Button, Dynamic Container and the Records widgets, now work when the editor's scripts load late (optimisation plugins); an account without upload rights is told why instead of the button doing nothing.

= 0.178.1 =
* Lighter pages: Refraction's own widgets no longer draw an extra wrapper div inside each element (their Advanced padding, background and border now sit on the element itself; saved pages get fresh CSS with the update). A page with every widget went from 5,160 to 4,390 nodes.
* Country field: the list of countries with their flags (about 750 nodes) is built when a visitor first opens it, not on page load.
* Phosphor icons are drawn with one node less each.
* The front-end script reads the current screen size once per window width instead of recalculating the page's styles each time a widget asks.

= 0.178.0 =
* New Style > Floating on every widget and container, right after Hover animation: make anything drift gently and endlessly (Up and down, Side to side, Figure of eight, Small circles, Breathe, Rock), with its distance, growth, tilt and speed. Choose when it floats: always, while hovered (a tap on phones), while it is active (inside the open tab or accordion item, the current slide or menu item, a chosen option) or while selected (a click starts and stops it). Neighbours float out of step, it eases in and out, plays in Edit Mode as soon as it is chosen, pauses off screen, adds up with Scrolling Effects and stays still for visitors who ask for less motion. Its script loads only on pages that use it.
* Entrances are now the page author's choice: no widget plays its own entrance until one is picked in Style > Reveal animation. Image Stack (was Spread out) and Ring Diagram (was Draw) start at None, and Chart's "Draw in when shown" and Stat Card's count-up start off. Pages saved with the old defaults now show those widgets still; choose the entrance again to bring it back.

= 0.177.3 =
* Edit Mode opens long pages two to three times faster: a page of 120 containers and 160 widgets that took 40 s to show is ready in 11 to 14 s, and a real 150-element page went from 46 s to under 20 s locally. The editor no longer copies every element's controls and settings on each render, a container no longer serializes everything inside it each time it draws, Navigator rows read only what they show, and resize handles are built when the pointer first enters an element.
* Dynamic Tabs as an accordion: a widget inside an open tab can be picked and edited in Edit Mode; picking it used to close the tab.
* New nested widgets (Dynamic Tabs, Timed Slides, Focus Stack, Showcase Wheel, Connector Steps, Pin Board, Image Stack, Ring Diagram, Mega Menu) start with empty containers, without sample headings, texts and buttons; items added later are empty too. Their inner layout containers stay.
* Focus Stack in Edit Mode lays the stack out again after undo and redo of its Stack settings (direction, which part the waiting slides show, and so on), not only after a change in the panel.
* New checks: `scripts/check-editor-speed.mjs` (load time and what the speed-ups must not break) and `scripts/test-nested-defaults.php`.

= 0.177.2 =
* Repeater items that were never opened in the editor (a widget's default items, or a page built by Ask Claude, the MCP server or an import) now each get their own id, so their own styles apply: Phone Showcase's default floating cards no longer pile up past the phone and push the page sideways.
* Timed Slides: a slide container's own right padding applies (it was always 0; the default stays 0).
* A settings audit of every widget (selectors, manual and Global Colors, hover, entrance animations, container padding) in Edit Mode and on the site: `docs/refraction/widget-settings-audit.md`, tools in `scripts/audit-settings/`.

= 0.177.1 =
* Ask Claude and the MCP server: an image left empty on purpose (such as an image box whose card shows its photo as the background) stays empty instead of turning into the placeholder picture. A gallery keeps only library images.

= 0.177.0 =
* Site Settings > Business Details: the business name, phone, WhatsApp, email, address, service area, opening hours and Facebook / Instagram links, entered once.
* New dynamic tags. Business Detail shows any of them as text (an address or opening hours keep their lines). Business Link makes a link from one: a phone call, WhatsApp, an email, the address in a map, or the social page. Change a detail in Site Settings and every page that shows it follows; while a detail is empty, the tag's Fallback shows.
* Ask Claude and the MCP server: a design can show the business details through these tags, and get_site reports them along with the site's real screen sizes.
* Ask Claude: a switch written as "yes" now turns on switches whose own value is "true" (the Form widget's Label, Required and Honeypot); before, it quietly turned them off.

= 0.176.0 =
* Ask Claude MCP server: new tool open_editor. It gives Claude Code a link that opens a page in the page builder's Edit Mode in a browser, so it can see how your pages are built and check its designs in the editor, not only on the site. The link works once, for two minutes, and signs the browser in as the same account the MCP server uses (an Application Password alone works only for the API). A page that account may not edit opens as a private draft copy, refreshed from the page each time; the page itself is never changed. Turn it off with the refraction/ask_claude/editor_login filter.
* Fix: a setting made for Mobile Landscape (820 px) could be overridden by the Tablet value on the published page. The order of a page's screen-size rules depended on the order the settings were made in; the biggest screen now always comes first, so every smaller size wins as it should. Page styles are rebuilt by the update.
* Ask Claude: dropdowns whose choices come in groups (Dynamic Tabs' Transition, for example) now take their values, and Claude is shown them, instead of having them left out.

= 0.175.0 =
* New widget, Floating Container: a canvas of containers that float gently, each an empty Container you fill with any widgets (a rating, a badge, a picture, a button). Place each one anywhere, inside the canvas or past its edges: in the editor drag its round grip (or use its arrow keys), and the place is saved for the screen size shown, as the item's Advanced > Position offsets. Floating (Content > Floating): up and down, side to side, a figure of eight, small circles or each its own way, with the distance, a little rocking, the time, out of step and each at its own speed; it holds still under the mouse. Hover (Style > Hover): lift, grow, turn, come to the front, and the others fade. Per screen size the items can sit one under another (the default on phones), where they keep floating. Plays in the editor; visitors who ask for less motion see the items still.

= 0.174.0 =
* Dynamic Container: optional Slide controls (Content > Slide controls). Previous, Play / Pause in the middle and Next buttons, and a count (02/10) under, above, before or after them. Place them inside the container at one of nine places (left, center or right; top, middle or bottom) or outside it, above or below the row, at the left, center or right, per screen size (on phones below the row by default). Choose your own icons (empty: thin line icons). Play moves on to the next item on its own (Time on each item), waits while the mouse is over it, and can start when the page opens. Looping can be turned off (then Previous and Next fade at the ends). Style > Slide controls: button and icon size, Play / Pause size and colors, corners, border, Normal and Hover colors with the global colors, the count's font and the current number's color and weight, and a box around the controls. They show only where the row scrolls sideways.
* Dynamic Container: every item now holds a Header, a Body and a Footer container. Header container and Footer container (Content > Items) show them; with "Footers line up at the bottom" the footers of items of different lengths sit at the same height. Items made before get a Header or Footer added when you switch it on in the editor.

= 0.173.0 =
* Dynamic Container: on a computer the sideways-scrolling row can be dragged with the mouse, left and right. It carries on a little when let go and settles on an item (with Stop at each item). A drag does not open the card it started on; a click still does. Drag with the mouse can be turned off (Content > Layout).
* Dynamic Container: new Row width setting (per screen size), "Out to the screen's edges": in a Boxed container, the first item starts where the box starts and the row scrolls out to the left and right edges of the screen. Shows in Edit Mode as soon as it is chosen.
* Editor: an item of a Dynamic Container (or a carousel, tabs...) can be copied by itself: its Copy in the right-click menu and Ctrl+C copy the item. Pasted on another item it becomes a new item right after it, with the copied look and widgets; Paste style puts its look on another item. Copy <widget> still copies the whole widget.

= 0.172.0 =
* Every button in the Records widgets is now the Button widget itself, with all its settings: Confirm Booking and Edit, Record Status, Mark as, and the Records Table buttons get an icon, icon position, size, type and a working Hover Animation, and every color has the global colors button.
* Record Status: list your own statuses (Confirmed, In progress, Completed, Cancelled...) with a ready badge color (blue, green, red, orange, light blue, dark, grey) or a color of your own, and an icon. A new status is added to the form's collection when you save the page. The status buttons have every Button setting; the dropdown look has its own Style > Dropdown settings; the badge has Style > Badge.
* New widget, Current Booking Status: where the booking stands, as a tracker of its statuses (the ones passed ticked, the current one highlighted), across on desktop and down on a phone, or as a badge. "Statuses that end it" (like Cancelled) show only when the booking has one.
* New widget, Sub Total: the priced answers added up before the promo discount.
* Promo Code record field: show what the code takes off, as a percent ("10% off"), an amount or both, each with its own style.
* Record fields: Dropdown and Choice show their Choice details price even when the form hides its prices; Number shows its price per one ("$10.00 x 2"); a choice picked several times shows "x 3" once, not twice.
* Global colors: a color picked from the global colors now works everywhere. Settings that write more than the color (a border's width and style, an opacity) no longer lose them, and colors that widgets read themselves (Timed Slides, Pin Board, Ring Diagram, Image Stack, Chart, Build Scene, Page Loader, cursor, form emails) follow the global color.
* Sidebar Panel and Popup: the Close button's color works again (Refraction's icons no longer pick up the Icon widget's grey).

= 0.171.0 =
* New widget, Confirm Booking and Edit (Dashboard builder): Confirm booking sets the status you choose (and says "Booking confirmed" once it has it). Edit turns the page's Record field widgets into inputs, including choices with a "how many" box. Save checks the changes with the form's own rules, works the Total out again and saves; an answer that breaks a rule is shown under its field. Cancel puts the answers back. All four buttons have the Button widget's style settings and wrap on a phone.
* New widget, Record Status: change a booking's status with colored buttons, a dropdown or one "Mark as ..." button, with an optional "are you sure" question. People who may not change records see a badge.
* New widgets: Reference Number (text, badge or code, with a Copy button), Total Amount, and Itemization (a line per priced answer, then subtotal, promo discount and total).
* Record fields show prices: the price of a choice, "$24.00 x 3" for a choice picked several times, the choice's description and badge, and a new Lines look for Choices (many), with an optional sum. Style > Choices styles them.
* Form Builder: Reference number format. Keep the date style, or use a prefix with random digits ("LC-482913"), letters and digits, or the record number, 4 to 12 characters long.
* Sidebar Panel: the popup's Behavior settings (close button, Escape, overlay click, close after) now work in Edit Mode, with a "Show again" button at the bottom of the preview.
* Fix: Record Details showed nothing in Edit Mode on a saved page.

= 0.170.0 =
* Records Table: a new column type, "Choices (badges, a list or text)", for Choices (many) and other choice fields. It shows the first few picks (you choose how many) and a "+N more" button that opens the rest with a tap or click, without choosing the row.
* Records Table, Style: new sections for every part. Table layout (column widths, narrowest table, wrapping, vertical alignment, striped rows, lines between columns and rows, spacing, title and count colors), Table header (line, sort arrow, padding, a header that stays in view with a table height), Cell texts (main and second lines, reference, amount, initials, journey, status badge), Choices in cells (typography, colors, badge background, border, radius, padding, spacing, list marker, "+N more"), Search, dropdown and dates, and Page bar.
* Records Table: the toolbar and page buttons are the Button widget's buttons, with all its style settings ("Buttons (toolbar and pages)" and "Export CSV button"); they keep their old look until you change them.

= 0.169.0 =
* Sidebar Panel: a new placement, "Popup", with the Popup settings: Layout (height, position, distance from the screen edge), Overlay, Popup Box, Close Button, Animation, Behavior (page scroll, close on overlay click or Escape, close after a time) and Triggers (page load, scroll, scroll back up, click, exit intent, inactivity, page views). It also opens when a row of a Records Table is clicked, if "Open when a record is chosen" is on.
* Sidebar Panel, Docked and Floating: "Can be hidden and shown" adds a close button, can start hidden, can open when a row of a Records Table is clicked, and can show a button to bring it back. The Animation settings move it in and out (animejs; none for reduced motion).
* Sidebar Panel: "Header" and "Footer" switches add an empty container above and below the body. With "Only the body scrolls" the header and footer stay put while the body scrolls; Style > Header, body and footer sets the space and line between them and the scroll bar (thin, the browser's or hidden).
* The Popup's settings are now shared code, so the Popup and the Sidebar Panel's Popup look stay the same.

= 0.168.0 =
* Theme Builder: two new template types, Dashboard and User Profile, in the New Template list and as their own tabs. Settings > Reading gets a "Dashboard and User Profile" section to choose the page that shows each, its template (or the newest published) and who may open the Dashboard. Only signed-in visitors can open these pages; others are asked to sign in. Each template chooses "Only this template" or "With the site's header and footer".
* Records Table, Sidebar Panel and Record Details are offered in the panel only while a Dashboard is edited (pages that already use them keep working).
* New Record field widgets, one for each Form Builder field type (Text, Address, Long text, Name, Number, Amount, Email, Phone, Website, Country, Date, Time, Date and time, Dropdown, Choice (one), Choices (many), Choice cards, Yes / No, Rating, File upload, Signature, Hidden, Total, Promo code, Account), in their own Record Fields category of the Dashboard builder. Each shows that field of the record chosen in a Records Table, with its label above or beside it and looks that suit it: links or the Button widget's button for email, phone and website, badges or a list for choices, stars for a rating, date formats, words for Yes / No.
* The Visitor Info dynamic tag can show the visitor's phone, address, city, state and zip code (from their form Account details, else their WooCommerce billing details), for User Profile pages.

= 0.167.0 =
* Nested Carousel is back to its first version, as the owner asked: the Stack effect, Slide Titles (with their icons and marker), the extra arrow and bullet styles and the settings categories were removed. Pages that used the Stack effect show the normal sliding carousel; settings that no longer exist are ignored.

= 0.166.0 =
* Form Builder, Account: the Sign in tab now has Username / Email Address, Password, the "Forgot your password?" link and a Sign in button (the Button settings: type, size, icon, default an arrow on the right, typography, colors, border, corners, padding). Signing in happens without leaving the form, so nothing filled in on any step is lost; the tabs then say "You are signed in as …".
* Form Builder, Account: after signing in, or for a visitor who comes signed in, the form's First Name, Last Name (or Name), Email, Phone, Address, City, State and Zip Code fields are filled from their account and locked (settings "Fill in their details" and "Lock the filled details", both on). Fields are found by type, else by key or label, so Text fields named "First Name" and "Last Name" work too. A locked detail is kept as on the account even if the page is edited. What a booking adds (phone, address) is kept on the account for next time.
* Form Builder: new fields get the keys firstname, lastname, email, phone, address, city, state and zip_code from what they are (an Address keyed "address" gives its boxes city, state and zip_code). Fields keep the keys they were saved with.
* Form Builder, Account: Style > Sign in: width (440 px, full width on phones), alignment, space between boxes, link position, button width, message color, the button's style and the locked boxes' background.

= 0.165.0 =
* Form Builder, Address: new City, State and Zip boxes under the address (City, State / Province, Postal / Zip code, Country; choose which). Picking a suggested address fills them and leaves the street in the address box. Real addresses (OpenStreetMap) give every part; in your own list write a line as "Address | City | State | Zip". Each box is its own answer and its own column in the records table, CSV, rules and emails. Each has its own label, placeholder, width per device (side by side on computers, City on its own line on phones), and style: height, font, text and placeholder color, background, border, corners and padding.
* Form Builder: new Account field. Tabs for Guest Booking, Create an account and Sign in sit above the booking's Back and Submit buttons. Create an account asks for a password and asks for it again; when the booking is sent, it makes a WordPress user with the form's email and name, and signs the visitor in. Sign in checks the password of the account with the form's email, with a "Forgot your password?" link. A taken email, short or different passwords and a wrong password are shown on the field. The record keeps only which one was chosen, never a password. Style the bar, the tabs (Normal, Hover, Chosen), the password boxes (side by side, or one under another on phones) and the texts. A visitor who is signed in already sees who they are instead.

= 0.164.0 =
* Animated Button: every design can have an icon now. Choose one under Icon. The designs without an icon of their own show none until you do, and the Icon style settings (size, color, position, motion) work for all of them.
* Animated Button: a gradient border for every design (Style > Gradient border): width, angle, three colors for Normal and Hover, and a gradient that stays, runs along the edge or turns round, all the time or only on hover. It is drawn by its own element, not ::before / ::after, so it never clashes with a design's own effects.
* Animated Button, Growing pill: the button color (Normal and Hover) now shows behind it, and the pill has a color on hover.
* Animated Button as Back, Next or Submit: a new "Controls" setting chooses which Steps widget the button drives, from a list of the page's Steps widgets named by their step titles, or with "Pick it on the page". A button aimed at a Steps widget can sit anywhere on the page.

= 0.163.0 =
* Animated Button: every design has its own settings now, taken from its reference, in its own "Design" section on the Style tab: its fill, slant, circle, glow, orb, band, rainbow, ring, layer, edge or gold colors; the side a fill or sweep comes from; edge thickness; glow and blur sizes; how long its glow turns or its shine crosses, and whether it runs all the time; stars on or off; the Arrow reveal's mark; the underline's color, thickness and gap; and more. These replace the three "effect colors", and pages that used them keep their colors.
* Animated Button: new settings for every design. Button and text colors for Normal and Hover, and a hover shadow. Border and corners: border type, width, and color for Normal and Hover. Icon: size, space, position before or after the text, color for Normal and Hover, and its motion on hover (forward, back, up, down, grow, spin, nudge) and how far it moves. Effect and motion: easing, the button lifting, growing or tilting on hover, shrinking or pushing down when pressed, and a pulse, wobble, bounce or shake that asks for attention. Every setting shows in Edit Mode as soon as it is chosen, and works with a tap on phones.
* Animated Button can act as a form's Back, Next or Submit: set "Acts as" to Steps: Back, Steps: Next or Form: Submit. In a form with a Steps widget it takes the place of the Steps widget's own button, shows on the same steps, and keeps each step's checks. Submit sends the form. This works in Edit Mode too.

= 0.162.0 =
* New widget: Animated Button. One button, 22 designs: Soft fill, Angled frame, Icon cycle, Color bloom, Invert sweep, Nebula glow, Arrow reveal, Slide fill, Growing pill, Glow orb, Running border, Circle arrow, Rainbow text, Gradient glow, Paper plane, Shine, Gradient ring, Stacked shadow, Space, Gold shimmer, Outline wipe and Underline wipe. Each has its own hover effect; Paper plane sends the plane off on a click and shows "Sent", Icon cycle shows a check. Any text, link and icon; the button color, text colors, three effect colors, corners, padding, smallest width and effect speed can be set, and the font size scales the whole button. On phones a tap plays the hover look, and every design fits the screen. Choose "Show the hover look in Edit Mode" to see and color the hover look while you edit. Reduced motion is respected.

= 0.161.0 =
* Form Builder, Itemization: a line can show the answer beside its text. Answer beside the text: In brackets shows what was picked in a dropdown ("Sq ft (3000 - 3499 sq ft) $45.00") or the number typed with its words ("Duration (3 hours) $75.00"; Words after the number, or the field's own words); Times the number shows "Duration (25/hour) × 3 $75.00". It is there on one line for a field and on number lines, follows every change, wraps on a phone, shows in Edit Mode as soon as it is chosen, and has its own color and font (Style > Text > Answer).

= 0.160.1 =
* Dynamic Tabs, Indicator > Moves: every way of moving (stretch, slide, spring, fade) now plays for its whole duration. Before, between tabs of different heights the content's height change stopped it and it snapped to the new tab, and Fade could stay half shown. A tab picked while the indicator still moves now starts from where it is.
* Dynamic Tabs, autoplay timer: the fill now grows in the timer color at a strength you choose (Fill strength, 30% by default) with the tab's round corners (it used to be a faint block with a square edge over the pill). With a pill or box indicator the tabs take its corners, so the pill, the hover fill and the timer fill are one shape. The timer's look now has its own group: Style > Indicator > Autoplay timer (color, line thickness, fill strength). It shows still on the open tab in Edit Mode, and changes as soon as you choose a line or a fill.
* Dynamic Tabs, Changing tabs: the Easing now applies to every transition (Flip included) and to the widgets coming in one after another. The height between tabs always glides, so a bouncing or springy easing bounces the content but never the page below. "Height changes smoothly" is hidden when the Transition is None.

= 0.160.0 =
* New widget: Dynamic Tabs. Make your own tabs (any widgets in each tab), or let the site make them: a tab per post (drawn with a Loop Item template), or a tab per category with its posts in a grid. 14 ways to change tabs: fade, slide, slide up, push, zoom in, zoom out, blur, soft zoom, flip, cube, stack, wipe and circle reveal (or none), with duration, easing, smooth height, and the widgets inside coming in one after another. Tab header motion: an indicator (line, line on top, pill, box or dot) that stretches, slides, springs, fades or jumps to the open tab; hover fills (up, from the side, from the middle), lift or glow; the open tab's icon can pop, bounce, spin or wiggle; autoplay with a timer line or fill; and the tabs can come in one after another when they come into view. Per screen size the tabs show as tabs (top, bottom, left or right), a strip that scrolls sideways (phones by default), an accordion or a dropdown. Swipe on phones, arrow keys, links to #name open a tab, and everything shows in Edit Mode as soon as it is chosen. Reduced motion is respected.

= 0.159.0 =
* Form Builder: new Promo code field. Visitors type a code (SAVE10) and press Apply. A good code takes a percentage or a fixed amount off every Total that adds up prices, and shows as a discount line in the Itemization ("Promo code (SAVE10)"). Each code can have a last day, a number of uses and a lowest total. Your codes stay on the server: the browser asks about one code at a time (at most 20 tries in 10 minutes), and the server checks the code again and counts the use when the form is sent. Style: the Apply button (all the Button settings), the button beside or under the box (per device), the Remove button, and the message colors. "Show in the editor" shows the applied or not-valid message in Edit Mode so you can style it.
* Form Builder, Steps: "Step title" (Show / Hide) hides the title above each step's fields. Style > Progress on top (Numbered steps, ring and dots): Position (left, center, right or justify, per device), Step names (all, only the current one, or none, per device), space between, space below; the numbers' size, font size, corners and space beside the name; colors for to do, current and done; step names font; and a box (background, border, corners, padding).
* Form Builder, Choices (many), Style > Number field: Button height for the − and + buttons, and Widest now works when the number field sits outside the choice box.

= 0.158.0 =
* Form Builder, Choices (one and many), Choice details: each choice's tooltip settings are in its own row, under its Tooltip text: Tooltip trigger text, Trigger icon (none, info or your own), Tooltip position, Opens from (the icon or words, or the whole choice box) and Opens on (or as the field's). On phones a tile with its own tooltip starts its name under the corners. The Tool Tip at the bottom of Choice details is now named "Tool Tip beside the field's name".

= 0.157.0 =
* Form Builder, Choices (one and many): Choice details is now its own section in the Content tab, outside Choices, and holds the Tool Tip settings (the separate Tool Tip section is gone for choices).
* Form Builder, Choices (many), Choice details: a choice with a Number field can have a price for each number (1|10, 2|18, 3|25; past the last row it keeps adding the last step or stays). Total amount, the Itemization and the server's total all count it.
* Form Builder, Choices (many): Style > Number field styles the − 0 + inside a choice: button background and sign color (and on hover), button width, sign size, number box background, number color and font, border color, corners, height and widest.
* Form Builder, Itemization: each line picks its field from a list of the form's fields (no key to type); its Text can be shown or hidden; a line for each picked choice with a Text shows the Text as a heading with the picks set in under it, with their own Text indent, color and fonts; and any line can have a Line on top (divider) with its own color and thickness.

= 0.156.0 =
* Form Builder, Choices (many): Number field outside the box puts each choice's − 0 + under its tile or card instead of inside it.
* Form Builder, Choice fields, Place the parts yourself: a picture placed on the right now reaches the right edge (and on the left, the left edge); it used to fill its whole place and sit inside it.
* Form Builder, Choice fields, Style > Choices: Choice height; Picture background (image cards); and the Selection mark's Color (moved here from Selected), Background color, Rounded corners, an Icon of your own, Icon padding and Icon color.

= 0.155.0 =
* Form Builder, Number: a price for each number. Price > A price for each number takes one number|price line each (1|0, 2|30, 3|50, 4|70, 5|90): 2 Full Bath costs 30 in all. Past the last row it keeps adding the last step (6 = 110) or stays at the last price. Total amount, the Itemization and the server's total all count it, and Show the price writes the price of the number picked now beside the label.
* Form Builder, Itemization: the Title and the Total line can be hidden; a new line, Text or a field's answer (no price), shows words alone or a field's name and its answer (email, phone, date...), never counted in the total.
* Form Builder, Number: the minus and plus buttons work in Edit Mode too, so the price and the Itemization follow them there.

= 0.154.0 =
* Form Builder, Choice (one) and Choices (many): Place the parts yourself (Icon tiles, Cards with text, Image cards). Put each choice's name, picture or icon, price, line of text, badge and number field top, middle or bottom, left, center or right, or hide it. On narrow tiles a part that does not fit moves under the one before it.
* Form Builder, Choice fields: Hide the checkbox or radio circle, now on the Content tab for lists, cards and image cards (it was a Style setting for image cards only). The picked choice still shows.
* Form Builder, Number: a Price for each, counted by Total amount and the Itemization (2 × $25), shown after the label or not; and words beside the number inside the box ("2 Full Bath"), on its left or right.
* Form Builder, Tool Tip: Opens from the icon or words, or the whole box (the field, or a choice for its own tooltip); Opens on hover (a tap on phones), or on a click or tap.

= 0.153.0 =
* Form Builder, Dropdown: each choice can have a price (Choice prices), counted by Total amount and Itemization, shown after its name or hidden (Show the prices).
* Form Builder, Choices (many): a choice can have a number field (Choice details > Number field): minus and plus under the choice, the price counted once for each, the count stored with the record ("Inside the fridge × 3").
* Form Builder: every field (and Choice cards) has a Tool Tip section: paragraphs (one to start), a trigger text or icon (info, your own, none) and a position, with its own Style section. A choice can have its own tooltip too (an i in its corner). It opens on hover, keyboard focus and a tap on phones, and stays on the screen.
* New widget, Itemization (Form pages and event types only): the picked choices with their prices, a number times a rate, fees, a subtotal, discounts and the total, updated as the visitor answers and shown in Edit Mode.
* Fix: building a page's stylesheet visited the elements inside a container again for every row of a styled repeater (written twice, and since 0.152.8 a PHP warning in the log).

= 0.152.8 =
* Fix: a page with one big section (for example tabs holding thirty or more accordion questions) could stop with a critical error on hosts with a modest PHP memory limit. Building the page's stylesheet kept every element of the section in memory (about a megabyte each), and the first container stayed in memory for the rest of the request. Elements are now released as soon as their styles are written; the stylesheet is unchanged and the peak memory for such a section is less than half.

= 0.152.7 =
* Ask Claude with Claude Code: a finished result now goes straight onto the page it was asked for (Edit this page edits the live page; Make a draft and Create a new page edit that draft), saved as the person who asked, after a revision of the page. No second click and no extra draft; the panel shows it as On the page, with View the page. A result that cannot go on the page (the section to change is gone) waits as Ready, as before.

= 0.152.6 =
* Ask Claude: Attach a document (Word .docx, Markdown or text; or drop it on the panel) and Claude builds from it: its copy, its sections and their order, and its pictures, which go into the media library and are used where they were in the document. Works with Claude Code, the Claude.ai chat and the API key.
* Ask Claude follows your Refraction interface theme (Settings > Theme) over the site too, and the site's own fonts and heading sizes no longer reach the panel.

= 0.152.5 =
* Ask Claude moved from the page editor to the WordPress admin bar (Ask Claude, on the site's pages and in wp-admin). It starts with What should Claude do?: Edit this page (the live page; a revision is saved first, so Revisions bring the old version back), Make a draft (a draft copy of the page is changed, the live page stays as it is) or Create a new page (a new draft page). Change a section replaces Change selected: pick one of the page's sections (named by its first heading); Add a section goes after a chosen section or at the end. Claude Code, the Claude.ai chat and the API key all work as before, and results are saved to the page with Put it on the page.

= 0.152.4 =
* Ring Carousel: the current point's container now fills the hub (inside its space around the content), so its own settings (Justify Content, Align Items, padding) place its content at the top, middle or bottom. This replaces 0.152.3's Content position setting: set the position on each point's container.
* Backgrounds: the Image over the gradient has all the classic Image's options: Position (with Custom X and Y), Attachment, Repeat, and Display Size (with Custom width), per screen size.

= 0.152.3 =
* Ring Carousel: Style > Hub > Content position (Top, Middle or Bottom, per screen size), and a new Arrangement, "The circle, the points under it": the ring and the round hub stay, and the points sit under the circle as a row of chips that work the carousel (for phones, or any screen size).
* Backgrounds (every container and widget): with Background Type Gradient, an "Image over the gradient", with its position, size and repeat, so a picture with see-through parts shows the gradient through it.

= 0.152.2 =
* Ring Carousel: each point can show a picture in the hub while it is the current one (Picture in the hub: its own, or its picture on the ring), whatever the ring shows (its number, an icon or a picture). Style > Hub: the Container's Background settings (Color or Gradient: colors, locations, Linear or Radial, angle) and a Background Overlay (color or gradient, opacity, blend mode), and Hub picture changes with (Fade, Zoom, Slide, Blur or At once, and its duration). The cards around the ring have the Container's box settings: Background, Border, Border Radius, Box Shadow and Padding. Saved hub colors and card settings are carried over.
* Texture: Placement "Under the background picture" (between the background color and the picture: the texture shows only where the picture is see-through), and Fade shape (Auto, Linear or Radial) for every Fade From place.

= 0.152.1 =
* Ask Claude and MCP: the Image widget's old Card stack is no longer offered for new work (Image Stack replaces it; pages that use it keep it, and changing such an element keeps its stack). New section recipes for Image Stack and Ring Carousel, each with a container per picture or point.
* Widget settings map: retired settings are marked as such.

= 0.152.0 =
* The foundation line (0.152.0-foundation.1 to .10, below) joins the main line: settings on the right tabs (one Reveal animation and one Hover animation section per element), animejs everywhere, Image Stack, Ring Carousel, Texture on main containers, shared button parts, neutral sample texts.
* Sites on a foundation build are offered this release and follow the main line from now on.

= 0.152.0-foundation.10 =
* Ring Diagram is now Ring Carousel: the hub in the middle shows the current point's container (Point 1 first), and the points around the ring choose it (tap, click, arrow keys, a swipe on the hub, or the new Previous and next arrows). Existing widgets keep their settings; a hub made before this version is no longer shown.
* Each point shows its number, an icon or a picture on the ring, with its name next to it (Names by the points can be turned off).
* Content > Carousel: Start at point, Play by itself (time per point, pause while pointed at; not in the editor nor for visitors who ask for less motion), Content changes with Fade, Slide up, Zoom or At once (and its duration), and Turn the ring so the current point comes to the top, right, bottom or left.
* Style > Ring: Arc thickness per screen size, and Current point's arc thickness. Style > Hub: Space around the content.
* Phones: the hub becomes a rounded card with the points under it as a row of chips to tap.

= 0.152.0-foundation.9 =
* Texture: Placement (under the content, over the background, or over the content: lines across pictures and text, links still work), Fade From (Default, the nine places Center Center to Bottom Right, or Custom with across / down) and Fade Reach (how far it fades before it is gone). New textures: Honeycomb, Diagonal lines, Crosshatch, Waves, Zigzag, Triangles, Diamonds, Plus signs, Rings, Bricks and Checkerboard, in the texture's color and at its spacing.

= 0.152.0-foundation.8 =
* Container: Style > Texture on main containers: lined, grid or dotted paper (the Pin Board's paper), drawn over the container's background and under its content, with its color, spacing (per screen size), line width and opacity. More textures will follow.
* Main and inner containers are kept apart for features meant for page sections: Texture shows only in the panel of a main container (one at the top of the page), and an inner container never draws one, nor inherits its parent's.

= 0.152.0-foundation.7 =
* One hover choice per part: a button's (an icon's, a picture's...) hover list now holds both the classic CSS effects and the animejs animations (marked "smooth"), so there is no separate effect and animation to pick. Style > Hover animation shows each part's choice under "Each part", named by its part (Phone Showcase: "First button" and "Second button", which can differ), and the element's own animation under "Whole element".
* Neutral sample texts in Refraction's own widgets: steps are "Step 1", "Step 2"..., headings "Add your heading here", texts "Lorem ipsum..." (Phone Showcase, Marquee, Build Scene, Scroll Sequence, Showcase Wheel, Pin Board, Timed Slides, Form Steps and Summary, Records Table and Record Details). Pages that kept a widget's old sample text now show the new one.

= 0.152.0-foundation.6 =
* Buttons inside widgets are now the Button widget itself: Call to Action, Flip Box, Price Table and Slides (both buttons) have every setting of the Button widget for their button: Content > Button (type, text, link, size, icon, icon position and spacing, ID) and Style > Button and Button icon (alignment, typography, text shadow, Normal / Hover colors and backgrounds, shadows, hover effect, border, radius, padding, the icon's look), and draw the same button. Whatever the Button widget gains later, they gain too. Saved pages keep their button's look: the old settings move to the new ones. Slides keep each slide's own button texts and links; their second button starts as an outline in its own settings. Every Button (and every button made from it) adds rel="noopener" to a link that opens in a new tab.
* For contributors: shared parts (includes/widgets/parts, docs/refraction/shared-parts.md) give any widget a core widget's settings and markup under a prefix; the plan to bring the other widgets' buttons, headings, texts and boxes over is in that document.

= 0.152.0-foundation.5 =
* One Hover animation section per element: a widget's classic hover effect (Grow, Float, Pulse...; on the Button, Icon, Image, Image Box, Icon Box, Social Icons, Call to Action and others) is now at the top of Style > Hover animation, as "Quick effect (CSS)", instead of a second "Hover Animation" inside the widget's own style. Where a widget has more than one (Icon Box: the icon and the box), each is named by its part. Saved pages keep their effect.
* Clearer names for motions that belong to a widget, so they no longer read as a second Reveal or Hover animation: Off-Canvas "Panel opens with", Animated Headline "Headline effect", Connector "Line motion", Connector Steps "Arrow motion", Showcase Wheel "Content changes with", Nav Menu "Logo effect", "Item hover effect", "Item hover motion", "Mobile menu opens with" and the Submenu's own names, Nested Accordion "Open and close duration", Video "Lightbox entrance", Single Chat and other floating buttons "Button entrance", "Chat box opening duration" and one hover effect name per button or link (chat, contact, send, info and resource links), Floating bars "Button entrance", "Button hover effect" and "Bar stays on screen (sticky)", Table of Contents "Follows the page (sticky)", Build Scene "Model motion", Icon Box "Icon motion (keeps playing)" and "Icon motion while hovered".
* Ask Claude over MCP: get_widget_controls also says where each of a widget's settings is in the panel (tab and section) and which tab a setting belongs on.
* For contributors: docs/refraction/widget-settings-map.md lists every widget's settings by tab and section (generated by scripts/map-widget-settings.php, with possible duplicates flagged), and docs/refraction/lessons.md keeps what was learned.

= 0.152.0-foundation.4 =
* New widget: Ring Diagram. A round hub in the middle (a picture or a color, with a container for a figure or a title) and points around a ring, each point a container: drop any widgets in them. Layout: Cards, cards floating around a ring cut into one arc per point in the point's color (frosted glass optional); or Markers, a thin ring with an icon marker for each point and its text outside, facing away from the hub. Where the first point sits and how far round they spread (all around, or an open ring). On phones the points become a list under the hub (cards with their color at the side, markers down a line); Arrangement can be set for every screen size. Pointing at or touching a point lights its arc and lifts it. Style > Reveal animation: the ring draws itself and the points come in one by one, or everything grows out of the hub (animejs).
* Nested widgets can say what a newly added item copies (Ring Diagram: a point, never the hub).

= 0.152.0-foundation.2 =
* New widget: Image Stack. Pictures stacked as cards, moved with animejs: Fan (the front picture in the middle, the others fanned out at both sides, smaller and turned away), Carousel, Deck (the top card is thrown to the back) or Shuffle (the front card lifts and drops to the back). Pressing the front picture brings the next one (with a ripple where it is pressed), pressing one behind brings it forward; arrow keys, dots and playing by itself are options. Every picture has its own container: drop any widgets in it, and it shows while that picture is in front. Layout: Classic, the content beside the pictures (right, left, below or above, per screen size), or Cover, the content over the front picture on a shade. Style: card width and shape, spacing, tilt, 3D turn, smaller behind, corners, shadow, front card outline, dim behind, ripple and dot colors; Style > Reveal animation: the cards spread out from a pile or are dealt in when it comes into view.
* Image: the Card stack moved to the Image Stack widget. New Image widgets no longer offer it; an Image that already shows a stack keeps it until it is set to Off. The Image Box keeps its Card stack.

= 0.152.0-foundation.1 =
* Foundation line (a pre-release, kept apart from the main line until it is finished): every element's settings are being sorted onto the tab they belong to: Content for what it shows and how it behaves, Style for how it looks (its animations too), Advanced for placement, visibility and code.
* Style > Reveal animation: one section on every widget and container for how it comes into view. It holds the Reveal effects (from Advanced > Reveal), the classic Entrance Animation, duration and delay (from Advanced > Motion Effects) and, at the top, the widget's own entrance where it has one: Before and After's "When it comes into view", Pin Board's reveal, Dynamic Container's entrance and Chart's "Draw in when shown". Saved pages keep their settings: only where they show in the panel changed.
* Style > Hover animation (was on the Advanced tab). Connector: Animation is on the Style tab.
* animejs is loaded once, as one shared file (about 27 KB gzipped), by every feature that animates (Hover animation, the Before and After entrance), and only on pages that use one. Each feature no longer carries its own copy: Hover animation's script goes from about 52 KB to 10 KB, Before and After's from about 78 KB to 32 KB.
* Updates: a foundation build is offered only newer foundation releases (tags like v0.152.0-foundation.2), never the main line's.

= 0.151.0 =
* New: Advanced > Hover animation on every widget and container, played with animejs when the pointer comes onto it (a tap on touch screens): lift, pop, press, tilt toward the pointer, wobble, jelly, shake, swing, tada, heartbeat, spin, flip, or pulse and float while the pointer stays. What moves: Auto (its button, icon or picture), the whole element, its button, icons, pictures or title; with strength, duration, feel (springy, smooth, snappy, elastic) and a delay between parts, so an icon list's icons go one after another. It shows in the editor's preview (hover it, and a newly chosen animation plays once at once), loads only on pages that use it, and nothing plays for visitors who ask for less motion.
* Before and After: the entrance now plays every time the widget comes into view (it went back to its first frame when out of view); "Play: Only the first time" keeps the old way.

= 0.150.0 =
* New widget: Before and After. Two pictures of the same thing, one over the other, split by a handle visitors drag to compare them. Horizontal (side by side) or Vertical (top and bottom), per screen size; a starting position per screen size; moved by dragging anywhere, by the handle only, by pointing (it follows the mouse) or by clicking, and with the keyboard; an entrance when it comes into view (sweep, nudge or reveal, skipped for visitors who ask for less motion). Style: shape or height, focus point, corners, border, shadow and a filter for each picture; the divider's color, thickness, glow and a tint while dragging; the handle's shape (circle, rounded square, pill, diamond, icon only or none), size, icon (or your own), place along the line, colors and scale for normal, hover and dragging, border, shadow and glass blur; labels always, on hover or hidden, where they sit, their type, colors, padding, corners and glass blur; and a short hint that goes once the visitor moves it.
* Added the animejs library (used by the Before and After entrance).

= 0.149.0 =
* Display conditions: "404 page" could not be chosen (in the editor, the Theme Builder list and Custom Code): the choice went back to "Entire site". It now stays and is saved.

= 0.148.0 =
* Theme Builder: a new Error 404 or Search Results template starts on "Entire site" (every 404 page, every search results page), so it shows without a further step; before, it stayed "Not displayed anywhere" until a condition was added in the editor.
* Theme Builder list: every template has "Set where it appears" / "Edit conditions", which opens the same display conditions as the editor (include, exclude, narrow down, search a page, term or author) in a window; Save shows the new conditions in the row and the site uses them at once. Headers, footers, single, archive, search results, 404, popups and shop templates alike.
* MCP server: a newer propose_to_page for a page replaces this account's earlier proposals for it that were not inserted, and decline_request withdraws such a proposal, so the page's Ask Claude panel never offers an outdated version.
* Ask Claude and the MCP server keep a Pin Board's heading and footer rows (their hidden "role"): before, a board sent this way lost them and its heading became one more note.

= 0.147.0 =
* Form Builder: a required Choice (a list of options, with or without pictures) now stops Next and Send until one is picked; a required list of tick boxes, or choice cards that take more than one, needs one ticked.
* Name field: Style > Name parts has a width per box (first, last, prefix, middle) per screen size: 50% each sits side by side, 100% puts a box on its own line.
* Steps: Style > Sidebar on phones (on top) styles the steps where they move above the form on a phone: one row that scrolls (scroll bar hidden by default, the current step brought into view), wrap onto more lines, share the width, or numbers with the current title; alignment, background, current step, border, corners, padding, spacing, number, title and heading sizes, heading and descriptions on or off.
* After sending: the form's settings have a new "After sending" section (heading, reference label, a note, a Copy button, a link to send another). The confirmation shows a check, the heading, the message and the reference in its own box; Form Canvas can show it in the editor ("Show the message after sending") and styles it under Style > Message after sending.
* Emails: the visitor's copy and the office notice are designed HTML emails by default (logo or site name, heading, the reference in a box, the answers in a table, a button to the record, a footer), with an accent color; "Plain text" keeps the old emails. "Preview the visitor's email" and "Preview the office email" in the form's settings show them with the settings in the panel.
* Editor: adding a step to the Steps widget put its box one place too early in the preview (the progress bar was counted as a step), so after adding and removing a step the preview could show the wrong title; steps, slides and other nested items are now counted among their own boxes.
* Records Table and Record Details: a "Reference number" field; the reference column shows the reference (the record title when the form gives none) and typing a reference in the search finds its record. Once a collection is chosen, every field setting lists only that collection's fields, by their own names.

= 0.146.0 =
* Faster first screen: elements with an entrance animation were printed hidden until the page's scripts had loaded, so a hero heading or picture with an animation appeared late (what speed tests measure as Largest Contentful Paint). New Settings > Performance > Animations On The First Screen, on by default: what is on screen when the page opens shows at once, without its animation; everything below still animates as it comes into view. Pin Board reveals and Dynamic Container entrances follow it. Every visitor (and every speed test) gets the same page; without JavaScript nothing stays hidden.
* Google Fonts load with font-display: swap by default (text shows at once in a fallback font while the font loads). A choice already saved in Settings is kept.

= 0.145.0 =
* Pin Board: the lines now meet the notes exactly, at the edge of the tilted card, and stay there while notes are revealed, hovered or dragged (they were measured from the moving, tilted outline and could end in the air).
* Pin Board, Style > Lines: colour, thickness, opacity, dash length and space between dashes, rounded or square ends, arrow and dot size, space from the notes, where a line leaves a note and reaches the next (how far down the side), and in front of or behind the notes; per screen size where it matters.

= 0.144.0 =
* Pin Board: the board has a container's settings (background colour, gradient or image, border, shadow, min height, corners, padding; the paper stays over the background), and a Heading and a Footer can be turned on (Content > Heading And Footer): containers on the board above and below the notes, with all a container's settings.
* Pin Board, Free layout: in Edit Mode drag a note by its white frame or its pin to move it, and by the handle on its right edge to change its width; the place is saved for the screen size shown and used on the site. Dragging a note in the zigzag or the grid turns that screen size to Free, every note staying where it was.
* Pin Board, Reveal: notes appear as they come into view (dropped and pinned, fade in, zoom in, swing on the pin), one after another, then the line to each draws itself; the heading and footer fade in. Once or every time.
* Pin Board, more lines: curve, S-curve, loose string, straight or elbow; dashed, dotted, solid, long dashes or dash and dot; plain, an arrow, a dot at each end, or a dot then an arrow; curve strength; flowing dashes.
* Nested widgets: an item added in the middle of the list (or first) gets its container there too.

= 0.143.0 =
* New widget: Pin Board. Notes pinned to a board (five to start, Add Note for more), each a white card with a pin holding a container to design (its number, a title, a few words), tilted a little, with dashed curves from each note to the next. A zigzag (one note per row, left and right in turn, rising beside the one before) or a grid, per screen size; phones start with wider notes, less overlap and a gentler tilt. Pins: pushpin, flat pin, tape or none, each note its own colour or orange, blue and purple in turn; the board as lined paper, grid paper, dots or plain; notes lift or straighten on hover.

= 0.142.0 =
* New widget: Connector. Steps in order (four to start, Add Step for more), each a container to design, with an arrow from each step to the next: in a row on wide screens, one under another on phones with the arrows pointing down (per screen size). The arrows follow the steps when they are added, moved or removed. Arrow line: dotted, dashed, solid or none; head: chevron, triangle, double chevron, arrow in a circle, dot, your icon or none; colour, thickness, head size, space from the steps, place along the step, and an animation (the line flowing to the next step, or the head nudging forward).
* The arrow between any two elements (0.140.0) is now called Arrow Link.

= 0.141.0 =
* Connector, like a diagram tool: "Pick on the page" links either end to any container or widget with a click (Esc cancels), with no CSS ID to set; sides chosen on a little box with its handle; end shapes shown as pictures; "Swap start and end" reverses the arrow (its head moves to the other element; sides follow); opacity. While a Connector is selected, the two elements it joins are outlined.

= 0.140.0 =
* New widget: Connector. An arrow from one element to another: put it in a container and it points to the next container (or from the one before, or to and from any element by its CSS ID). It takes no room in the layout and is drawn again when the layout changes, so when containers stack on phones the arrow turns with them. Path straight, elbow (right angles, rounded corners) or curved; the sides it leaves and reaches (or facing each other), the place along each side, the gap, the line's width and the ends' size per screen size; solid, dashed or dotted line; ends: arrow, open arrow, thin arrow, dot, diamond, square or none, at either end; animations: flowing dashes, drawn when it comes into view, or a dot travelling along. Edit Mode shows a small Connector chip to select it.

= 0.139.0 =
* New widget: Timeline. Entries along a line, each an empty container to design with any widgets (a card, a step, an event), with a marker on the line: a dot, an icon, a number (1 or 01) or a text such as a year or a time. The line on the left, on the right, in the middle with the entries on alternate sides, or Zigzag (alternate sides, each entry starting part-way down the one before so both sides interlock), per screen size (phones start with the line on the left). A pointer joins each entry to the line; a text such as a date can sit across the line from an entry; the line can fill as the page scrolls, colouring the markers it reaches. Room for the line, spacing, marker sizes and the pointer are set per screen size.

= 0.138.0 =
* Slides stay together with their settings: after a slide was moved or added in Timed Slides, Focus Stack, Showcase Wheel, Dynamic Container, Nested Carousel, Mega Menu or Tabs, moving, duplicating or removing another took the wrong slide's content, so slides swapped content against their title, picture and background. Showcase Wheel also put a moved slide's content in its neighbour's slot.
* Slides still named by default (Slide #1, Slide #2...) are numbered by their place again after a slide is added, moved, duplicated or deleted (no more Slide #1, #2, #4); names you gave stay.
* Structure: a slide shows the name it has in the widget's list (and follows it when slides move); clicking it shows that slide and scrolls to the widget instead of where a hidden slide sits; renaming it renames the slide in the list; Duplicate and Delete in its menu duplicate or remove the slide (the last one stays).

= 0.137.0 =
* Copy and paste work for every widget, on the same page and from one page to another. Widgets holding slides or items (Focus Stack, Showcase Wheel, Timed Slides, Mega Menu, tabs, accordions, carousels, Dynamic Container...) copied every default setting of every screen size of every slide: millions of characters, more than the browser keeps, so Copy did nothing. A copy now holds what a save holds (a Showcase Wheel: 148,000 characters instead of 1.5 million); a copy still too big says so.
* Ctrl+C works on a widget right after clicking its text (a heading, a button...): with no text selected it copies the widget; with text selected it still copies the text. Ctrl+V of a copied widget there pastes the widget instead of its code.
* A slide or item of a nested widget (Showcase Wheel, carousels, tabs...) offers "Copy <widget>" in its right-click menu, and Ctrl+C on it copies the widget.
* Video, Google Maps, Facebook and other embeds: a click selects the widget and a right-click opens the editor's menu (Copy, Paste...); the embed itself works once the widget is selected.

= 0.136.0 =
* Phone Showcase: a Deco Blob (Style > Deco Blob), behind or in front of the phone (per screen size), with its size, height, place, turn, opacity and motion. And Grain (Style > Grain): on the widget's fill, only on the Deco Blob's shape, or both.
* Every Deco Blob has the same settings: a built-in or uploaded shape; Solid, Outline, or Solid with an offset outline; and the new Morph On Hover, which turns the shape into another one (built-in or uploaded) while the pointer is over it, and back after (Morph Duration). On containers and pictures, Phone Showcase and every Showcase Wheel slide.
* Grain on containers: "On The Container Fill" and "Only On The Deco Blob Shape" are side by side in Grain. Texture, colour, amount, size, pattern and blend now reach the blob's grain too; before, Amount and Blend were hidden and unused unless the fill had grain.
* Showcase Wheel: a slide's Deco Blob can be behind or in front of the picture, and has the outline styles and Morph On Hover (hover the slide). New Style > Grain: on each slide's fill (over the slide's background, under its text), only on the slides' shapes, or both. The editor preview draws them the same.

= 0.135.0 =
* Timed Slides: Style > Slider (the slider's box settings) now holds Padding (inside the slider, for the text and the cards) and Text padding (around the slides' text), each per screen size. The text no longer gets a hidden 48 20 0 20 px padding at 768px and below: it uses the desktop's until you set your own, and an emptied value goes back to the larger screen's.
* Showcase Wheel: Style > Box > Padding, per screen size. The arc or blob behind the picture is now at the very back: above the slide's background, under its text and widgets (it covered the text when the parts went one under another on phones). The picture still comes above.
* Phone Showcase: Style > Buttons > Alignment, per screen size: left, middle, right, or full width (the buttons share the row).
* The editor's view strip says that an empty setting uses the next larger view's value, shown in grey (a value set at 480 is used at 430, one set at 393 at 375).

= 0.134.0 =
* Layout choices per screen size on our widgets (each view can have its own; a view without one follows the next larger view), shown at once in Edit Mode:
* Phone Showcase: Phone On The (left or right), On Small Screens (the phone or the steps first) and the Progress Bar position.
* Focus Stack: Stack (up and down, or side by side).
* Showcase Wheel: the shape behind the current thumbnail, and Labels.
* Price List: Image Position, with a new choice, Above (the picture over the text, for narrow screens).
* Event Details: Layout (in a row, or one under another).
* Testimonial Carousel: Layout. Photo beside the quote chosen for a larger screen still stacks on phones, as before; chosen on a phone's view, it stays beside.
* Video Playlist: Playlist Position. Right or Left chosen for the desktop still goes below on tablets and phones, as before; chosen on a tablet's or phone's view, it stays beside.

= 0.133.0 =
* Timed Slides, per screen size: Slider > Layout can stack the text and then the cards, with the slider growing to fit the text (no more long text running under the cards on phones); Slider > Padding sets the room inside the slider for the text and the cards; Cards > Cards and arrows can be shown or hidden. All show at once in Edit Mode at the chosen view.

= 0.132.0 =
* Nav Menu: the page being viewed is marked as the current item (its active style and aria-current) on every page. In a header made with the Theme Builder the menu was kept in the element cache from the first page visited, so that page (often Home) stayed marked everywhere. Share Buttons and Blockquote's share link had the same problem in headers and footers: they now share the page being viewed.
* Nav Menu: Content > Logo or Site Title > Visible, per screen size: show or hide the logo or title at each view (for example hidden from 430 down, or shown only on desktop). It shows at once in Edit Mode.

= 0.131.0 =
* The editor panel now shows which screen size you are editing: a strip under the Content / Style / Advanced tabs names the view chosen in the top bar (for example 430px Large Phone) and says what a change there does; on any view but Desktop it is in the accent colour, with a Desktop button to go back. Popover rows such as Typography, Rotate, Offset, Scale, Skew and shadows carry the view's device icon, and a setting that has its own value on this view (not taken from a larger one) gets a dot by its device icon.
* More settings have a value per screen size: box and text shadows (a smaller view starts with the larger view's shadow; change one part and the rest is filled in from it), Flip Horizontal and Flip Vertical, Content-tab settings that only change the look (alignment, colours...) and a list item's own styles (for example each slide's background in Slides).

= 0.130.0 =
* Every Style and Advanced setting now has a value per device (Desktop, 1024, 820, 768, 480, 430, 393 and 375), not only sizes: colours, backgrounds, borders, opacity and the like (shadows keep one value for every device), on every widget and element, including the Form Builder fields and buttons, the Event widgets, the Records widgets, containers and the Advanced tab's Background, Border, Transform and Mask. Choose 430 in the top bar, change a colour, and it changes at 430 (and below, until a smaller device has its own) while desktop keeps its own. It shows at once in Edit Mode and on the site.
* Pages keep their look: what was set before is the desktop value, and the other devices use it until they are given their own. A site colour set as the default stays the desktop's, so a colour changed on desktop is not set back to the site colour on phones.

= 0.129.0 =
* New Records widgets (their own Records category) for working with bookings and other Builder records on a page:
* Sidebar Panel: a container held at the left or right edge, docked (full height) or floating (a card a little away from the edge), or kept in the page and sticking while it scrolls. It can move the page aside so nothing is covered. Below the screen size you choose it folds into a Menu button that opens it as a drawer. Use it on the left for a menu and on the right for details.
* Records Table: a collection's records with the columns you arrange (drag them in the panel): text with a second line, reference and date booked, person with initials, journey (A, numbered stops, B), status badge, amount and date. Search, status and from/to date filters, sorting by a heading, pages, Refresh and Export CSV. Viewers can drag the headings into another order (kept in their browser). On phones the rows become cards. Choosing a row opens an Off-Canvas and shows the record in Record Details.
* Record Details: the chosen record in the sections you list (headings, fields in full or half width, plain, bold, as a row, an amount, a total or a badge, the journey, the customer with Call and Email buttons, and status buttons that change the status). Edit Mode shows the newest record so it can be styled.
* Records are never public: each widget says who may see them (administrators, editors, or anyone signed in) and the site checks it again on every request; only editors and administrators can change a status.
* Builder records can be listed by the date they were made (from / to).

= 0.128.0 =
* Container and Dynamic Container: a Link on a container that holds its own links or buttons (cards with Read more) no longer breaks the cards apart. The container keeps its box and a link lies over it: clicking anywhere opens the container's link, and the links and buttons inside open their own. A new Link text for screen readers names it.
* Showcase Wheel: Content > Arrangement, per screen size (for example 480px): keep the picture over the slide, or put the parts one under another in the order you choose (picture, text and thumbnails), with the picture width, the space between the parts and the space around the text. On phones the thumbnails scroll sideways without a scroll bar.
* Phone Showcase: Layout > Order Of The Parts and Steps (shown or hidden), per screen size: on phones the text above, the phone and the steps can come in any order, and the steps can be hidden while the phone still goes through every screen.

= 0.127.0 =
* Form Builder: a Hidden field's value can be used in conditions and in Changes with the answers (the page read it as empty).
* Form Builder: Choice > Changes with the answers with "Then change the choice" left empty now changes the choice the row's own rule names ("vehicle_option is Car Tours" changes Car Tours), else every choice; before, the row did nothing, so its price did not change.
* Form Builder: Icon List > Changes with the answers: each row is now a whole list for its answers, with its own Items (one, two or more, each with its text and its own icon, moved up and down, **words** in stars bold), or a change to one item.

= 0.126.0 =
* Form Builder: Changes with the answers rows can check two fields: And another field > AND (both must match) or OR (either one is enough).
* Form Builder: Choice fields have their own Changes with the answers: for a choice (by name, value or place in the list), another name, picture, icon, line of text, badge or price while the answers match. Total amount counts the changed price, on the page and on the server.
* Form Builder: Price and Amount have Changes with the answers too: another price shown, or another amount put in the box (an amount the visitor typed stays theirs).
* Form Builder: Icon List > Changes with the answers can make a whole new list: every matching row with Item to change 0 is an item, with its own text and icon; 1, 2... still change one item.

= 0.125.0 =
* Form Builder: Heading, Text Editor, Button, Alert, Icon Box, Image Box, Icon List, Image and Icon on a Form page have Content > Changes with the answers: rows of "when this field's answer is ... show this text (or picture, or icon)". The first row that matches replaces the widget's content as the visitor answers; a choice can be named by its value or by the name the visitor sees. Show in the editor previews a row in Edit Mode.
* Form Builder: the Address field can suggest real addresses: Suggestions come from > Real addresses (OpenStreetMap). Your site asks OpenStreetMap's address search (photon.komoot.io) as visitors type, near the place you set and in the countries you choose, after any of your own addresses that match; answers are kept for a week. Your own list stays the default and works offline.
* Form Builder: Style > Input > Focus > Focus ring: the form's, None (no glow or colored border while typing), or your own color and width.

= 0.124.0 =
* Form Builder: Total amount (the widget is named so now) is worked out, not typed: with no formula it adds up the picked choices' prices, the picked choice cards and the Amount fields. Works out > "Add up the picked prices and amounts" can list the fields to add.
* Form Builder: every widget and container on a Form page has Advanced > Conditional visibility, like the fields: Shown when, Hidden when or Disabled when other answers match. The fields inside a hidden element are not asked for on submit.
* Form Builder: fields can also be Disabled when (greyed, in view, not answerable).
* Form Builder: each choice in Choice details can be Not available when another answer matches (for example passengers is greater than 4): the choice is greyed, shows its note (Too small) in place of the price and can not be picked; the server refuses it too.
* Form Builder: Number with Minus and plus buttons has a Buttons look, Grey buttons, full width, and Style > Minus and plus buttons (colors, button width, height, widest, sign size).
* Form Builder: Image cards have their own Picture and card size group in Style > Choices; a long name and its price wrap inside the card instead of running past its edge.

= 0.123.0 =
* Form Builder: new Address field. As the visitor types, a list under the box shows the matching addresses (arrow keys and Enter, or a click, pick one). The addresses are your own: typed in the field, or a .txt / .csv file from the Media Library for long lists (up to 50,000), searched by your own site; no outside address service. Only addresses from the list, letters before suggesting and how many show are settings; Style > Suggestions styles the list, which stays open in the editor while you style it.
* Display Conditions: new condition "Form field's answer" for elements on a Form page. Pick one of the form's fields (the list follows the fields on the page as you edit), how the answer compares (is, is not, contains, is empty, greater...) and the value; the element shows or hides as the visitor answers.
* Form Builder: Choice fields with Image cards have Card width, Picture width and height, Picture fit (crop, whole picture, stretch), Space around the picture and Picture corners in Style > Choices.

= 0.122.0 =
* Form Builder: every field's text, number, link and picture settings take Dynamic Tags (the tag button beside the box). Labels, descriptions, help, placeholders and choice names are worked out on each page view.
* Form Builder: Choice details are on every Choice field (also the List look) and each choice has a Price. Show the prices puts it beside the choice's name; a Total amount set to Works out > The prices of the picked choices adds them up (of the fields listed, or of every Choice field with prices).
* Form Builder: Amount, Total amount and Choice fields have a Currency setting: the form's (Form settings > Currency) or a symbol of their own (£, $, €, ¥, ₹, ₱... or another).
* Form Builder: in the editor, the amounts now show the currency set in Form settings > Currency at once. Before, they kept the currency saved when the editor opened until the page was saved and opened again. Totals are also worked out in the preview as you pick choices.
* Form Builder: Required mark can be text, for example (Required), with its own color, font and space in Style > Label.

= 0.121.0 =
* Dynamic Container: Entrance. When the list comes into view its items appear one after another in sync (fade in up, down, from either side, fade, zoom in or out, come into focus, flip up, rise and turn), and the widgets inside each item after it, with the time between items and between widgets, duration, distance, easing and "every time it comes into view". Plays in Edit Mode when an Entrance setting changes.
* Dynamic Container: Padding, per screen size, in either layout (replaces "Room at the row's ends", which still counts where it was set).
* Containers: a Hover Animation (grow, shrink, pulse, float...) on every container, and the Link shows without choosing the "a" tag first: a container with a link and the default tag becomes a link. The items of a Dynamic Container are containers, so each has both.
* Showcase Wheel: floating images are set up one at a time with tabs ("Edit floating image": 1 to 5) instead of five long groups.

= 0.120.0 =
* New widget: Dynamic Container. A list of containers (three to start, Add Item for more), each the same as a Container with all its settings. Per screen size it is a grid with its own number of columns (3 on desktop, 2 on tablets by default) or a row that scrolls sideways with no scrollbar and the next item peeking in (the default on phones), stopping at each item. Space between columns and rows, item height, items in view and room at the row's ends. Edit Mode shows the same layout.

= 0.119.0 =
* Showcase Wheel: floating images. Each slide can have up to five small pictures or icons around its picture (like the ingredients around a dish), each with a Content tab (picture or icon, where, animation: float, sway, turn, pulse) and a Style tab (size, turn, in front of or behind the picture, opacity, shadow, icon color). They turn with the picture on the wheel, and in the editor they can be dragged into place.
* Showcase Wheel: each slide's picture can be moved (across and up or down, per screen size), also by dragging it in the editor. Thumbnails have a width and a height.
* Showcase Wheel: what is behind the picture has Content and Style tabs on each slide: its animation (float, breathe, turn, wobble) and speed under Content; its color (formerly "Its color"), opacity, size, place and turn under Style.
* Shape pickers (Showcase Wheel, Deco Blob, Shape Mask) show 12 shapes and scroll for the rest.
* Editor: in any list (slides, cards, items), a setting inside Content / Style tabs that have their own condition now keeps its own condition too; before, the tabs' condition replaced it, so hidden settings showed.

= 0.118.0 =
* Editor: on every widget, settings that appear only after a choice inside Normal / Hover tabs (Background > Color and Image after choosing Classic, the gradient's colors, a button's hover background...) landed inside the Normal / Hover row, squashed and hard to use. They now appear under the tabs, in order.
* Showcase Wheel: the Motion section no longer shows "Duration" and "Easing" twice: the slide change and the content coming in each name their own. Phone Showcase: the first button's border color is labelled like the second's.
* Checked every Refraction widget in the editor: each style setting changes the widget (scripts/audit-widget-settings.mjs).

= 0.117.0 =
* The new Refraction logo everywhere: the editor loading screen (the logo on a white tile, its spectrum bars lighting up in turn, still with reduced motion), the admin menu icon (in one color), the editor toolbar logo (it still turns into the menu icon on hover), the panel and light wordmarks, the logo icon (top bar) and the logo glyph used in the admin, the block editor button and the library.
* Editor: opening the page builder in a background tab (switching to another tab or window while it loads) no longer leaves it on the loading screen until you come back. The preview could finish loading before the page's settings arrived, and the panel then failed.

= 0.116.0 =
* Showcase Wheel: the new slide's content can come in its own way: rise, drop in, slide in (the way the slides move), grow in, come into focus, wipe up or swing in, one widget after another or as one, with its delay, duration, time between widgets, distance and easing. Shows in Edit Mode too.
* Focus Stack: each slide chooses what it shows in focus on the site and, separately, in focus in Edit Mode (for example everything while editing, its content only on the site).
* Focus Stack and Showcase Wheel: more easings: soft, glide, speed up, sharp, anticipate, bounce at the end and elastic.

= 0.115.0 =
* Showcase Wheel: "Behind the picture" can be a shape from Deco Blob and Shape Mask, built in or uploaded (the same Built-in / Uploaded pickers and "Upload or manage" library, per slide), or an arc in a corner: a quarter of a circle around a corner of the slide (its color and corner per slide; size, thickness and distance from the corner under Style > Arc in a corner). The large ring behind the picture stays as an option.
* Showcase Wheel thumbnails: the space between the picture and its label, and the width, height and position of the shape behind the current thumbnail.

= 0.114.0 =
* Focus Stack: every slide in the list now chooses what it shows waiting as a next slide, waiting as a previous slide, and in focus ("As set for every slide" uses the Layout settings, which now apply to every slide). A slide that used 0.111's "When waiting, it shows" keeps it, shown on that slide so it can be cleared.
* Focus Stack in Edit Mode: selecting a widget inside a waiting slide edits it where it is; the slide only comes into focus when "Clicking a waiting slide opens it" is on.
* Reveal: a widget that moves while hidden (fade up, zoom...) inside a box that clips it, such as a Focus Stack waiting card or a slide, could be moved right out of that box and then never play, staying invisible. It now plays when it comes into sight where it stands.

= 0.113.0 =
* New widget: Showcase Wheel, a product slider. Each slide is a container with its own background (Normal and Hover), overlay and border, holding a Content container on the left or the right; the slide's picture sits on the other side, with an optional arc or blob behind it (per slide, with its colour). Moving on, the pictures swing along a large wheel, the old one out and the new one in, while the slides cross-fade (or slide, or fade). Thumbnails left, in the middle or on the right, with a circle, rounded or square shape behind the current one, its label and a badge (a price), and arrows. Plays by itself, follows thumbnails, arrows, keys and swipes; on phones the picture sits at the top of the slide. Edit Mode shows the same showcase and follows the slide you pick.

= 0.112.0 =
* Focus Stack: "The slide in focus shows" (everything, its content only, its header and content, or its content and footer); the parts left out grow and shrink away smoothly as slides move. New Style section "Waiting slides layout" with Next and Previous tabs: padding, direction, justify content, align items and gap of the header or footer a waiting slide shows (the widget no longer centres it).
* Editor: a panel tooltip ("Row - horizontal", the device names...) no longer stays on screen when its control is drawn again or removed while the pointer is on it, such as after switching device.

= 0.111.0 =
* Focus Stack: each slide in the list has "When waiting, it shows" (as set for the stack, its header or its footer). Add Slide now gives the new slide its Header, Content and Footer containers.
* Editor speed: nested widgets (Focus Stack, Timed Slides, Nested Carousel, Tabs, Accordion, Mega Menu...) no longer rebuild every slide and everything in it when a setting changes or a slide is added; only the widget's own markup is drawn again. Focus Stack: a setting applies in about 0.1 s instead of 1.8 s and a new slide in about 1.1 s instead of 2.1 s; Timed Slides and Nested Carousel add a slide two to three times faster.

= 0.110.0 =
* New widget: Focus Stack. The slide in focus is a whole card (its Header, Content and Footer containers); the slides before and after it wait as slim cards showing only their header or footer, and the ones two away smaller and fainter. Moving on, the waiting card opens into the current one, its content fading in, while the old one folds into a slim card on the other side. Up and down or side by side, either way round ("Moves"), with the part each side shows, how many wait, going round, duration and easing, playing by itself, click, arrow keys and swipe. Style the current card and the waiting ones: width, height, opacity, background, border, corners and shadow. Edit Mode shows the same stack and follows the slide you pick.

= 0.109.0 =
* Events: one area with tabs, Events, Bookings, Categories and Event types, instead of links in the events list's filter row. "Add New Event" is the one way to start an event (it opens the wizard).
* Event types: the page now says what a type is (a kind of event with its own form, address and page design) and that Categories are for sorting and colours. "New event type" opens a wizard (name and address, who can use its form, how its events start, its page designs) and ends back on Event types with the type marked and "Add an event", instead of dropping you into the form editor. A type's form now reads "Workshop: add an event".
* Builder: "New form" offers Events, which makes an event type. Event forms are listed in their own group, "Event forms", after your other forms.

= 0.108.0 =
* Admin design, second pass: every remaining Refraction view now follows the Interface theme: the Element Manager (its table, filters, notice and buttons), the Custom Code editor (code colours on the dark themes) and its display conditions, the Custom Fonts variations, the Custom Icons panel, an opened role in Role Manager, Tools > Website Templates, the New Template dialog, and every Settings and Tools tab. On the dark themes none of them is left white or unreadable any more.

= 0.107.0 =
* Admin: one look for every Refraction screen (Home, Settings, Tools, Saved Templates, Theme Builder, Builder, Events, Event types, Floating Elements, Submissions, Custom Code, Custom Fonts, Custom Icons, Role Manager, System Info, Element Manager): a page head with the main action on the right, content on cards, tables with dashed row lines, line tabs, pill filters, light secondary buttons and tinted notices. It takes its colours from your Interface theme (Settings > Theme); Automatic uses Refraction's own light palette. The WordPress menu, toolbar and other admin screens are unchanged.
* Builder and the New form / New event wizards follow the Interface theme too (they stayed white on the dark themes).

= 0.106.0 =
* Form Builder: "New form" opens a wizard first: name it and say what it is for, choose its type (contact messages, bookings and appointments, orders and requests, sign-ups, surveys, a blank form, or a ready-made form), its options (one page or in steps, visitors can send it, email me each entry) and take a last look. The form is made with fitting fields, statuses and icon, added to your collections, and offered to edit in the editor.
* Events: "New event" (and "Add New Event") opens a wizard: name and description, event type and categories (or a new one), when and where, then a draft or published. The event is added to the Events list, marked, with buttons to edit it in the editor, edit its details or view it.

= 0.105.0 =
* Form Builder and Event Builder: the Steps widget has its own Submit button, on the last step beside Back (Back, Next and Submit buttons > Submit): on by default, with its text (the form's when empty), type, size, icon, ID and the Button widget's Style settings, and it shows in Edit Mode. A Submit button widget placed anywhere in the form takes its place, so a form never gets two.

= 0.104.0 =
* Editor: the groups of a long settings section (General, Shapes, Motion, Colors...) are now an accordion: a header row for each group, one open at a time, opened and closed in place. Tabs are left to the states only (Normal, Hover, Active, Focus, Selected).
* Organic FX: Floating Shapes, Floating Text and Grain colours now have the globe like every other colour, to pick a Global Color; the shapes, text and grain take that colour on the site and in Edit Mode.

= 0.103.0 =
* Image Box and Icon Box: Style > Box > Hover has a Hover Animation for the whole box (Grow, Shrink, Pulse, Float, Bob, Buzz and the rest of the Button widget's list). The Icon Box also gets the Image Box's Box settings: background, border, rounded corners and shadow for Normal and Hover, padding.
* Fix: an Image Box with a Reveal text effect (words, lines or letters) did not change in Edit Mode: its title, description and image stayed as they were, and the text showed twice. The editor's new content is no longer replaced by the old copy.

= 0.102.0 =
* Phone Showcase: each step's "Icon Colors Of This Step" is now "Style Of This Step", with Normal / Hover / Active tabs for its Background Color, Border Color, Icon / Number Color, Icon / Number Background, Title / Arrow Color and Description Color. Style > Steps: Title Color is now Title / Arrow Color (it colors the arrow after the title too); it stays the unified style of all steps, each step's own style overrides it.
* Highlight Words on widgets with parts (Phone Showcase): each part that has words to highlight gets its own Style section, "Highlighted Text: <part>", to keep the look of all highlighted text or give that part its own text fill, typography, mark, colors and drawing time. The shared section is now "Highlighted Text (All Parts)".

= 0.101.0 =
* Form Builder: a step's icon (Steps widget > Steps > Icon) now takes the place of its number everywhere: in the progress (circles joined by a line, numbered steps, arrows), the sidebar and the accordion; on the site and in Edit Mode. Without an icon, the number stays.
* Form Builder: more step transitions: Slide down, Slide up or down with the direction, Zoom out, Flip down, Blur in, Rotate in, Skew in, Bounce and Drop in, besides Fade, Slide, Slide up, Zoom in and Flip. New settings: Delay, Easing (Smooth, Ease, Ease in and out, Linear, Overshoot, Snappy), Distance for the moving ones, and Field by field (each field comes in after the one before it).

= 0.100.0 =
* Form Builder: the Steps widget's layout now shows in Edit Mode as on the site. The chosen progress display (or the form's), the sidebar of steps with its heading and descriptions, the accordion with each step's icon and status, "Step 1/6" above each step, and Back and Next with their texts, icons, type, size and Style settings. One step shows at a time, as on the site: click the progress, the sidebar, an accordion header, Back or Next to move between steps and edit their fields.
* Form Builder: Steps widget > Layout and progress > Step transition: None, Fade, Slide (from the side the visitor goes to), Slide up, Zoom in or Flip, with its duration. It plays on the site and in Edit Mode; visitors who ask for less motion get none.
* Editor: an icon from an inline-SVG library (Phosphor, Solar) no longer raises an error when its element was drawn again before the icon loaded.

= 0.99.0 =
* Form Builder: Submit, the Repeater's Add and Remove buttons and the Steps' Back and Next buttons have the Button widget's settings. Content: type (Info, Success, Warning, Danger), size (Extra Small to Extra Large), icon, its place and space, Button ID, and the position (Add button; Back and Next in their row), plus Back and Next texts on the Steps widget. Style, for each button: typography, text shadow, Normal and Hover text color, background (color or gradient), shadow, hover border color, transition duration and hover animation, then border, border radius and padding. Advanced is each widget's own Advanced tab. Earlier Submit and Repeater colors keep working.

= 0.98.0 =
* Form Builder: Steps widget > Layout and progress. Progress: circles joined by a line with ticks, a bar with the percentage under it, a bar with a knob and a percentage bubble, segments, a ring ("2 of 5") with the step and the next one, a ring of dots with the percentage, arrows, a bar with the percentage and the step name, or the earlier numbered steps and plain bar. Layout: progress on top, the steps in a sidebar beside the form (numbers, ticks, descriptions, a heading; a row on phones), or an accordion with one section per step (its icon, status Completed / In progress / Not started, "Step 2 of 4", Back and Next inside). Done steps can be clicked to go back. "Step 1/6" above each step, a per-step icon, and colors for the progress, sidebar and accordion.

= 0.97.0 =
* Form Builder: the form's own buttons have the Button widget's icon and hover animation settings: Submit (icon, left or right, space, size, now with a hover animation), the Repeater's Add button (the same) and Remove button (an icon in place of the cross, a hover animation), and the Steps' Back and Next buttons (Steps widget > Back and Next buttons; their texts stay in the form settings).

= 0.96.0 =
* Form Builder: Date fields are booking calendars. Calendar type: One day, A stay (check-in to check-out, with fewest and most nights), A flight (departure and return, or one way) and Several days (with a most). A stay counts its nights in a Total ({stay} * 80), several days count how many. Stays and flights show two months side by side on wide screens; a line under the calendar says "3 nights", "One way" or "2 of 3 days".
* Form Builder: No past days (today is the earliest), and Dates that can not be booked (days or stretches such as 2026-12-31..2027-01-02, for holidays and fully booked days): the calendar greys them out, a stay can not cross one (the check-out morning may fall on one), and the server checks them again. "Calendar on the page" shows the calendar open under the box.

= 0.95.0 =
* Form Builder: Date, Time and Date & time fields open the form's own calendar and clock (the bundled flatpickr, styled from scratch in the forms' admin look): a white card with a bold month, rounded days, today in grey, the picked day in the form's main color, big bold hours and minutes, and Clear and Today (Now) buttons. The box shows "14 November 2026"; the answer is stored as before. Closed days can not be picked and times keep to the opening hours. "Calendar picker" (Content) switches back to the browser's own picker.
* Form Builder: the Submit button can have an icon, on the left or the right, with its size and the space beside the text.

= 0.94.0 =
* Form Builder: Choice details now follow the order of the choices: the first row is the first choice, unless a row names its choice. A row named differently from every choice (for example "Test 1" for choices 1, 2, 3) used to be dropped, so its picture and icon never showed; it now belongs to the choice in its place.
* Form Builder: Choice details only show what the chosen Look uses: a picture for Image cards; an icon for the bar, pill, tiles, cards and image cards; a line of text for tiles, cards and image cards; a badge for all. The list is hidden for the plain List look.
* Editor: a repeater field can depend on a setting of its widget (a condition on "@name"), in the panel and on the server.
* Form Builder: the Country field's list opens with a flag beside every country and a search box; the chosen country's flag shows in the editor and on the site. "Icon in the box" sets the icon shown while no country is chosen.
* Form Builder: Name fields have an icon for the First Name box and one for the Last Name box.
* Form Builder: Amount fields take an icon in the box; the currency symbol beside the box is now off unless "Currency symbol beside the box" is switched on.

= 0.93.0 =
* Form Builder: an icon at the left of the box on text, long text, email, phone, website, number, date, time and dropdown fields (Solar, Phosphor or Font Awesome), with its color, color while typing, size and spacing in the Style tab.
* Form Builder: Phone fields can format while typing: National ((555) 123-4567) or International (+44 789 123 4567), or your own pattern where # is a digit (##### ###### for a UK mobile). Backspace over a bracket or dash removes the digit before it.
* Form Builder: Long text can grow while typing (switch), with an optional tallest height after which it scrolls.
* Form Builder: the Country field shows the chosen country's flag at the left of the box (bundled flag-icons, MIT; works offline and on Windows). It can be switched off.
* Form Builder: Name fields have "Space between First Name and Last Name" (and the space when they wrap) in Style > Name parts.

= 0.92.0 =
* Form Builder: Choice fields (one or many) have a Look: List, Segmented bar (Weekly / Monthly), Pill switch, Icon tiles (an icon above each name, a dot on the picked one), Cards with text (a radio, the name and a line of text) and Image cards. Segmented bar and Pill switch can fill the width; tiles and cards can have set columns.
* Form Builder: Image cards look: each choice's picture on top, its name with a small radio below, and a check badge on the picked picture.
* Form Builder: Choice details give a choice a picture, an icon (Solar, Phosphor or Font Awesome), a line of text and a badge such as "Save 28%". Style > Choices > Selection mark shows or hides the dot, radio or check badge and places it with Horizontal and Vertical Orientation and offsets. The Style tab sets each look's colors for Normal, Hover and Selected, the bar behind the options, corners, padding, spacing, icon size, the dot or radio color and the badge.

= 0.91.0 =
* Ask Claude and the MCP server use Refraction's own icons: Solar (six styles) and Phosphor (six weights) are accepted in results and proposals when the icon exists in the set. Font Awesome still works. The design guide asks for Refraction's icons first and for layered icon scenes in icon boxes.
* MCP server: new list_icons tool (find Solar and Phosphor icons by words, with the value to use).
* Form Canvas can be used in Ask Claude results and MCP drafts and proposals on ordinary pages, so a booking form can be placed with the rest of a page.

= 0.90.0 =
* Form Builder: a ready-made Taxi and tour booking form (Refraction > Builder > Start from a ready-made form). It covers airport transfers, corporate travel, golf transfers, wedding cars, minibus hire and the five Inverness tours, in three steps.
* Form Builder, new: Total field. It works out an amount from the answers as visitors fill the form (field keys, + - * / and min, max, round), with rules for other formulas such as a fixed tour price. The server works it out again and stores its own figure.
* Form Builder, new: choices can carry a number (value|Label|number). Choice cards have their own key and up to two rules for when they are offered, for example a vehicle only when it seats everyone.
* Form Builder, new: Date and Date and time fields take a notice period (hours), how far ahead bookings can go and closed weekdays. Time takes earliest and latest times and minutes between choices. All are checked in the browser and on the server.
* Form Builder, new: minus and plus buttons on Number fields; place suggestions on Text fields from your own list (no outside address service); a Summary widget that lists the answers before sending.
* Form Builder, new: a reference for every record (prefix, date and four digits, such as IT-261113-4821), shown after sending and included in the emails and the webhook. Optionally emails visitors a copy with {reference}, {summary} and {field} tags.
* Form Builder, new: Form Canvas and the [refraction_form] fill="..." attribute prefill answers per page, and so does a link with ?fill_key=value. One form serves every service and tour page with the right one already chosen.

= 0.89.0 =
* Phone Showcase: each step has its own icon colors (icon or number color and background) in Normal, Hover and Active tabs, over the Style tab's colors. Steps without their own keep the Style tab's look.
* Image Box > Style > Box: Normal and Hover tabs with background, border (Hover: border color), rounded corners and box shadow, plus padding and a hover duration. A rounded box cuts its image to the corners (switchable); boxes without rounded corners are unchanged.
* Timed Slides > Style > Slider: rounded corners, border and box shadow for the slider (Normal and Hover); Cards: a border.

= 0.88.0 =
* Every widget checked: each section with many settings now has categories, shown as tabs once a section is long. Shared parts too: Highlighted Text (Text, Mark Behind, Drawing) in about 50 widgets, Long Text and Tooltip, Card Stack, Query (Source, Include, Exclude, Order) and Card. Widgets include Chart, Data Table, Stat Card, Login, Countdown, the event widgets, Posts, Slides, Nested Carousel, Timed Slides, Icon Box, Image Box, Call to Action, Testimonial, Video, 3D Build Scene, Scroll Sequence, Social Icons, and the Container's Floating Shapes and Floating Text.
* Nav Menu: Submenu (Effect, Panel, Items, Colors with Normal / Hover / Current Page tabs), Hamburger Button (Icon, Box, Colors with Normal / Hover, Animation) and Mobile Menu (Button, Opened Menu, In The Panel) reorganised.
* Nested Carousel > Arrows (Size And Place, Box, Colors with Normal / Hover) and Timed Slides > Arrows, line and number (Place, Arrows, Progress Line, Numbers) reorganised.
* A category hides when its settings do. Every setting keeps its value.
* New audit, scripts/audit-widget-panels.mjs: lists the long sections of every widget without categories.

= 0.87.0 =
* Phone Showcase > Style organised by the parts of the widget: Highlighted Text, Pill, Heading, Description, Steps, Phone, Floating Cards and Buttons, each its own section. Steps has Normal, Hover (new) and Active tabs; Floating Cards and Buttons have Normal and Hover tabs; inside, settings are grouped as Colors, Text, Box and Icon (Buttons: First Button, Second Button, Both Buttons, Icon). Long sections show their groups as tabs. Every setting keeps its value.
* New: Steps > Hover colors (background, border, title, description, icon); Floating Cards > Hover (background, title color, icon background, shadow).

= 0.86.0 =
* Long settings sections are split into tabs: a section with 12 settings or more that its headings divide into groups (such as Phone Showcase > Style > Steps: General, Step Icon, Progress Bar) shows a row of tabs under its title and one group at a time, so there is no long scroll. It works for every widget, and the tab chosen is remembered while editing.
* Box Shadow and Text Shadow colors can use the Global Colors: a globe in their color picker lists them, and the shadow follows when the global color changes (they had their own picker, without it).

= 0.85.0 =
* 3D Build Scene > Parts: give any part of the model its own settings, like a widget in the scene. Each row names a part (or several, with patterns) and has Content (hide it, a label that follows it, a link opened by clicking the part or the label), Look (color, opacity, metal, roughness, glow), Place (move, turn, size) and Build (where it comes from: above, below, the side, further out, or fading in place; and a delay).
* In the editor, point at a part in the preview to light it up and see its name; click it to open its settings in Content > Parts (a row is added for it if it has none). Add every part of the model makes one row per part.

= 0.84.0 =
* Phone Showcase floating cards are placed like Advanced > Position: Horizontal Orientation (from the left or the right of the phone) and Vertical Orientation (from the top or the bottom), each with an Offset per screen size, in px, %, em or vw. Cards placed before keep their place until moved.
* In the editor, drag a floating card on the phone to place it: its Offsets are written for the screen size shown (in % of the phone unless the setting is in px), and the move can be undone.

= 0.83.0 =
* Nav Menu > Style > Logo or Site Title: Before Scrolling and After Scrolling tabs. Every setting (logo width and max height, title typography and colors, background, space beside the menu, space between logo and title, padding, corners) can change once the page is scrolled past the Scroll point, smoothly over the Duration: for example a big logo that shrinks in a sticky header. The Scroll point now shows whenever there is a logo or title.
* Fixed: with the side panel floating, the global colors and fonts lists (and other small popups and the right-click menu) opened behind it.

= 0.82.0 =
* The separate Floating Elements window is gone: the whole side panel floats and docks now, Elements included.
* A floating panel can no longer be dragged under the top bar or out of the window (its header always stays within reach); a place saved out of reach is brought back when the editor opens, when the window gets smaller and when the panel is shown again.
* Phone Showcase per screen size (the device icon beside each setting):
  * Phone: Scale, Move Left Or Right, Move Up Or Down, Tilt, Align, Glow Size, Screen Content Padding; a custom frame's screen edges and corners.
  * Each floating card: Across and Down, Size, and Show (hide it on phones, or show it where cards are hidden). A place set for phones is kept as set instead of being pulled inside the phone.
  * All floating cards: Text Typography, Corners, Padding, Space Between Icon And Text, Max Width, Size Of All Cards.

= 0.81.0 =
* Nav Menu > Logo or Site Title: the site logo, site title, both, an image or a text in the menu bar, on the left, in the middle (the menu items share out on both sides) or on the right, linked to the home page. Show it always, only once the page is scrolled down past a number of pixels, or only until then, with an animation: fade, slide down, slide up, slide in from the side, zoom, pop, flip, sharpen from blur, or grow in (the menu makes room). On phones it sits beside the hamburger. Style: logo width and height, title typography and colors, spacing, padding.
* Button > Style > Icon: icon size, padding, corners, color and background (and on hover), border, move up or down, hover transition.
* Highlighted words: Draw Every Time It Comes Into View (Style > Highlighted Text, with Draw When Scrolled Into View).
* Text Editor: no more space above the first paragraph and below the last (a theme's paragraph margin showed as a band when the widget was selected); the space between paragraphs and Paragraph Spacing stay.

= 0.80.0 =
* The whole side panel floats and docks, like Structure and Floating Elements: its header has Dock left and Dock right buttons (press the docked side again to float it) and a Hide button. Drag it by its header to move it, against the left or right edge to dock it there, away from its edge to float it; resize it from any edge while floating. Docked right, it sits before a docked Structure and the hide arrow moves to its other side; beside-the-page panels work on either side. Show and hide it with the new Panel button in the top bar, the arrow, its Hide button or Ctrl+P. Its place and size are remembered.
* Floating Elements docks beside the panel on whichever side the panel is.

= 0.79.0 =
* Timed Slides: a Progress number beside the progress line (Content > Progress number), shown as a percent (40%), a fraction (2/5 or 2 / 5), "2 of 5" or padded (02 / 05), before or after the line, with its own typography and color; switch it off to hide it on the page.
* Timed Slides > Style > Arrows, line and number: Line color (the part that fills, apart from the track), Line thickness and Line corners.
* Fixed: highlighted words in a heading inside Timed Slides (or any widget holding other widgets) lost their mark and colors on the page: the outer widget's own Highlighted Text defaults were applied over them. A widget that highlights nothing no longer prints any highlight style, and its highlight style never reaches the widgets inside it.
* Fixed: every colour setting showed a Dynamic Tags button beside its swatch until it was pointed at (since 0.76); it is inside the colour picker again.

= 0.78.0 =
* Floating Elements: the widgets list in a window of its own, like Structure. Move it by its title, resize it from any edge, and dock it to the left (beside the panel) or the right (before a docked Structure) with its header buttons or by dragging it against that edge; docked, the page makes room for it. Show and hide it from the top bar (Floating Elements), its close button or Ctrl+Shift+K. Drag a widget into the page or click it to add it, as in the panel; its search is its own. Where it was, its size and whether it is shown are remembered.

= 0.77.0 =
* Reveal: 12 more animations, in groups in the list: Soft rise, Drop in, Slanted rise, Pop, Spin in, Flip up, Flip from the side, Swing down (3D), and Curtain, Split, Circle and Diagonal wipes. Every one works for the whole element, its text (line, word or letter) and a container's elements.
* Fixed Reveal text splitting where it broke the widget: the changing words of an Animated Headline were doubled, a Marquee's repeated copies stayed hidden, counting numbers and countdown digits were split. That text is now left alone.
* Fixed: words split by Reveal lost their spaces in flex labels (a Counter title read "CoolNumber").
* Fixed: "With the scroll" finished when the element reached the top of the screen although the panel showed 50%; it now ends halfway up as shown.
* Reveal no longer does nothing silently when the element also has an Entrance Animation: the panel says the Whole element reveal is skipped and why.
* After a reveal that plays once, the element lets go of the reveal's transform, clip and blur, so its own Transform settings, hover movement and sticky or fixed elements inside it work as without a reveal.

= 0.76.0 =
* Faster editor panel sections: settings hidden by their conditions are not built until a change makes them apply (for example the gradient options until Gradient is chosen, typography options until the pencil is clicked); colour pickers and font lists are built the first time they are pointed at, focused or clicked; list items (floating cards, slides...) build their settings when opened. The slowest sections open two to four times faster; the median section in half the time.
* Fixed editor errors when a section was opened while another was still loading (global colours and fonts), and when a link asked for a setting that was not shown.

= 0.75.0 =
* Faster editor panel: a tab now builds only the current screen size's copy of each responsive setting (Refraction has 8 screen sizes, so Advanced > Layout built 8 copies of margin, padding, width, position, z-index...). Opening the Advanced tab takes about a seventh of the time (184 settings drawn before, 44 now); Style tabs with typography and other responsive settings are quicker too. Switching the screen size draws that size's settings.

= 0.74.0 =
* Fixed: a Global Color picked on an item of a list (a floating card, a slide, any repeater item) did nothing in the editor's preview; it now shows there as on the page. A Global Color on a setting that needs !important keeps it in the editor too.
* Icon settings everywhere (Icon Size, Icon Padding, Icon Corners, colours): Phone Showcase step icons (and Number Size), button icons (padding, colour, background), the pill label's icon badge, and the Heading's Pill Label badge. Both pill labels also get their own Pill Typography.
* Nested Carousel Slide Titles: an icon per slide (Slides > each slide > Title Icon), before, above or after the title, with size, padding, corners, gap and colours for normal, hover and current; and a Current Marker group: show or hide, colour, thickness, length, distance from the edge and corners.

= 0.73.0 =
* Nested Carousel: Slide Titles. The slides' titles show on the page as buttons beside the slides (left or right, made for the Vertical direction) or above or below them; a click shows that slide and the current one is marked as the slides move (arrows, dots, autoplay, the Stack effect). Optional numbers (01, 02...), Titles On Phones (a scrolling row above or below, as set, or hidden), and Style > Slide Titles: width, space to the slides and between titles, alignment, typography, padding, corners, border, text / background / border colours for normal, hover and current, a marker bar on the current title, number colour and transition time.

= 0.72.0 =
* Phone Showcase: up to 100 floating cards (was 8). Each card has Content and Style tabs: its own background, title, text and stars colours, icon colour and background, Icon Size, Icon Padding, Icon Corners, card corners and shadow (empty fields keep the shared Style > Floating Cards look, which also gains Icon Size, Icon Padding and Icon Corners).
* Phone Showcase progress bar (the line timing the current step when the steps play on their own): Show Progress Bar switch, Color, Height, Corners, Space At The Sides, Space From The Edge and Position (bottom or top). Its colour no longer changes the widget's accent colour.

= 0.71.0 =
* Phone Showcase: Highlight Words has its own box for each part (Label, Heading, Description, Step Titles, Step Texts, Buttons, Floating Cards), so words typed for one part are never highlighted in another, and nothing inside the phone's screen is. A showcase saved with the earlier Title and Description lists looks the same until one of the new boxes is filled.
* Phone Showcase buttons: Hover Text Color and Hover Border Color for both buttons, a Hover Animation for each (grow, float, pulse...), Box Shadow and Hover Shadow, a Hover Transition time, and Lift On Hover (on by default): the button rises a little with a soft shadow.

= 0.70.0 =
* My Shapes now live in the editor: the Uploaded tab of Shape Mask and Deco Blob has an "Upload or manage" button that opens your shape library right there. Drag and drop or choose several SVG files at once (or paste SVG code), rename and delete shapes; a new shape shows in the panel and on the page at once and is picked for the element. The Refraction > My Shapes admin page is gone (your shapes are kept).
* Grain is complete: ten textures (film grain, speckle, distressed chalk, dry brush, paper fibre, halftone dots, dispersion, brush strokes, grunge splatter, scratches) plus your own uploaded texture pictures (dark parts become the grain), a Grain Colour, a Grain Size slider, Fade From any side or the centre with a reach, and the same texture on a Deco Blob's grain.
* Shape position: the panel now explains that Horizontal and Vertical Position move the shape within the room Width and Height leave, and that Offset pushes a full-size shape.

= 0.69.0 =
* Shape Mask and Deco Blob get a fuller panel: shapes picked from pictures, with Built-in and Uploaded (My Shapes) tabs; Flat Edge (the shape runs past a side so the edge cuts it straight); Flip Horizontal and Vertical; Placement with Horizontal and Vertical Position, Width, Height and Offsets, per device; and a motion Trigger (continuous loop, on hover, or once when scrolled into view) with its duration.
* Shape Mask on containers has a Mode: Clip whole container, or Clip background only, which cuts just the background to the shape (content, border and shadow stay whole) and adds Background Color, Overlay Color and Overlay Opacity. Saved pages keep their shapes and look.

= 0.68.0 =
* Organic FX, for containers (Style tab) and images: Shape Mask cuts the element to one of 21 shapes (blobs, wavy edges, arch, pill, leaf, scallop, flower, soft star and more); Deco Blob puts a solid, outlined or grainy shape behind or over it, offset, turned and gently moving; Grain adds film grain; Floating Shapes drift small shapes through a container; Floating Text shows decorative words one at a time in free spots, with six ways to come and go.
* My Shapes (Refraction > My Shapes): upload an SVG file or paste SVG code, rename or delete shapes. Uploaded shapes appear in every shape list. Only the outline is kept from an upload, so nothing in the file can run.

= 0.67.2 =
* Highlight Words: a widget with a title and a description now has two boxes, Title Words To Highlight and Description Words To Highlight, each highlighted only in its own part.

= 0.67.1 =
* Highlight Words is now on every widget with a title or a description (39 widgets, among them Button, Icon List, Alert, Counter, Progress Bar, Tabs, Accordion, Slides, Timed Slides, Phone Showcase, Price List, Reviews, Testimonial Carousel, Hotspot, Marquee, Data Table, Chart, Stat Card, the events widgets and the theme titles), found by their title and description fields.

= 0.67.0 =
* Highlight Words: highlight any number of words or phrases (one per line) in the Heading, Text Editor, Image Box, Icon Box, Testimonial, Call to Action, Flip Box, Price Table and Blockquote, with the Dual Heading's look: a color or gradient, a highlighter, underline or background mark that can draw itself in.
* Pill Label: a Heading can be shown as a small rounded label with a round badge (a number or an icon) and spaced capitals, and so can the Phone Showcase's text above the steps.

= 0.66.1 =
* Data Table, rows typed in: Type Each Row can now be Field per column. Each row then shows a field for every column, named after its heading (up to 12, each open to Dynamic Tags), instead of one line separated by |; switching fills the fields from the line. The line stays the default.

= 0.66.0 =
* Data Table: a new way to fill the rows, Cell by cell, next to the rows typed in (which stay as they are). Each cell is its own item, with its content (Dynamic Tags), a small text under it, a picture or an icon before it, a link, its own badge color, alignment, bold, text and background color, and a span across several columns. Sorting finds the right cells past spanning ones.

= 0.65.1 =
* Phone Showcase: Icon Position (before or after the text) is now offered for every text button, also before an icon is chosen, and it moves the default arrow too.

= 0.65.0 =
* Ask Claude can now set page settings with a whole page: pages that slide side by side or turn like a book, a loading screen, the canvas template and the page background. Insert applies them in the same undo step; previews and MCP drafts show them.
* Ask Claude design guide: four new section recipes (a floating gallery hero, a typographic index, a card stack beside text, a scroll door) and whole-page experiences; a capability atlas of Refraction's features for the design study.
* Fixed: the Image / Image Box card stack disappeared on phones inside a column that centres its items.

= 0.64.2 =
* Ask Claude keeps every real fact and item when it redesigns a page and adds more (counters, FAQ from real facts, latest posts, app showcase, map), building cards as single Image Box / Icon Box widgets; an answer may now hold up to 600 elements (was 250), so rich pages are no longer cut off.

= 0.64.1 =
* Ask Claude design guide: rules learned from redesigning a real taxi home page (grid rows, legible text over photos, whole-card links, booking first on service pages).

= 0.64.0 =
* Ask Claude designs with more intent: every mode (API key, Claude.ai chat, Claude Code, MCP) now gets a design direction (palette, type scale, 8px spacing rhythm, varied section shapes, motion with restraint, phone rules), the list of Refraction's signature features with their exact settings (text reveals, two-tone headings, marquee bands, parallax, sticky columns, magnetic buttons, scroll doors, shape dividers, animated headlines), five tested section recipes and a review checklist.
* Claude Code mode: a new preview step saves the answer into a hidden draft copy of the page (the page itself is untouched) and takes desktop and phone screenshots, so Claude looks at the page and improves it before sending it; the draft is deleted when the result is sent.
* Ask Claude now tells Claude which settings it left out (unknown names, or values that do not fit), so they get corrected instead of silently missing.
* Fixed: shape dividers set by Ask Claude were always left out.

= 0.63.0 =
* New Dashboard widgets (a new Dashboard category), in a clean admin-dashboard look: white cards with soft shadows, muted labels, dashed table rows and tinted badges.
* Chart: bars, horizontal bars, line, area, pie and donut, from series typed in, a pasted table (CSV) or this site's own numbers (posts, comments or form submissions per month, posts per category, users per role). Drawn on the site without a chart library; tooltip, legend, stacked bars, smooth curves, the total in a donut, number format (prefix, suffix, decimals, 1.2K), drawing in when shown, and the numbers as a table for screen readers.
* Data Table: columns of text, numbers, badges (colored by the word: Paid, Pending, Failed...), progress bars, dates and links, over rows typed in, a pasted table or the latest posts; sorting, search, pages, and on phones scrolling or each row as a card.
* Stat Card: an icon, a label, a big number that counts up, its change as a green or red badge (or the other way when down is good) and a sparkline.
* Every value of the three widgets can come from a Dynamic Tag. New Site Statistic tag: published posts of a type, comments, users (of a role) or form submissions, all time or the last 7, 30 or 365 days.

= 0.62.0 =
* Widget audit: every widget rendered on desktop and phone with each color setting set to its own color, checking for settings that do nothing, widgets that render nothing, sideways scrolling on phones, JavaScript errors and PHP notices (scripts/audit-widgets-editor.mjs and audit-widgets-render.mjs).
* Fix: Phone Showcase pushed the page sideways on phones (the glow behind the device and floating cards near the edge). On phones the cards now stay inside the device and nothing reaches past the sides.
* Fix: Loop Carousel's Dots Color also painted the current dot, so the current slide could no longer be told apart; it now leaves the current dot alone, which has its own color.
* Nested Carousel: arrow hover color and background, icon size, corners, border, shadow and distance from the edge; the current bullet as a pill (its width), space between bullets, distance from the slides, fraction typography and color, progress bar height.
* Loop Carousel: arrow background, hover colors, button and icon size, corners and distance from the edge; current dot color, dot size, current dot width, space between dots and distance from the slides.
* Share Buttons: hover colors for the custom color mode.

= 0.61.1 =
* Fix: Tabs: icons from the Solar and Phosphor libraries (and any icon drawn as inline SVG) were hidden on every tab; they now show, in the tab icon colors (normal, hover, active).
* Fix: Image Box, Icon Box and the other widgets with a tooltip description: the tooltip's Background Color (Style > Tooltip) now applies; the default dark color always won before.

= 0.61.0 =
* Timed Slides: a Transition setting with twelve new ways for the next slide to come in, besides the card growing into the slide: fade, slide in from the side, slide up, zoom in, zoom out, blur, a circle opening from the clicked card, wipe from the side, wipe up, curtain (opening from the middle), diagonal wipe and flip. Going back runs the side and wipe transitions the other way. The slide's shade is kept during the change.

= 0.60.0 =
* Phone Showcase buttons: each button shows text and an icon (before or after, in place of the arrow) with an optional small line above the text, for app store badges ("GET IT ON" over "Google Play" with the Google Play icon), or an image only (for example an official store badge), with the button text as its alt text. Icon size and spacing, small text typography, border width and the first button's border color.

= 0.59.0 =
* Phone Showcase: a Heading (with its HTML tag) and a Description under the text above the steps, with their colors, typography and spacing; and a Second Button beside the first (an outline by default) with its own link, colors and hover colors. The Button style section now covers both buttons and the space between them.

= 0.58.0 =
* Image uploads (Refraction > Settings > Images, on when installed): every uploaded image is turned upright, brought down to a maximum dimension (1600px by default; landscape by width, portrait by height, smaller images keep their size) and saved as WebP at the chosen quality (80% by default); an image uploaded without alt text gets its file name ("inverness-airport-van.jpg" becomes "Inverness airport van"). Works in the Media Library, the editor's Insert Media window, drag and drop and images added from a URL. Animated GIFs and SVGs stay as they are; images already in the library are not changed.

= 0.57.0 =
* Nested Carousel: new Stack effect. One card is open and the cards around it show as bars (their top strip), above and below; on each step the next bar grows into the open card while the open one shrinks into a bar, and a new bar fades in at the far end. Next cards come from above or below, 0 to 3 bars on each side, bar height and width, space between cards, bar opacity and a minimum height that keeps the page still. Click a bar to open it; arrows, dots, fraction or progress, arrow keys, autoplay with its pause button, loop. Heights animate in every browser.

= 0.56.0 =
* Fix: Image Box and Icon Box: a linked title keeps the title's font size, font and color; before, the site's link style (Site Settings > Typography > Link) or the theme's could set the link's own size.
* Fix: in the editor, an image shown before its size had loaded (for example after changing the title or description) could appear narrower than on the page until the next change; the element is now drawn again once its size arrives.
* Image Box and Icon Box: Content Padding (Style > Content), space around the title, description and button.

= 0.55.0 =
* Nav Menu: more hover effects for the menu items (line through, highlighter, dot, corners, brackets, pill, glow, lift) and ways in (grow from the left or right, drop in), with the effect's width (as wide as the text by default, or your own in %, px or em, placed left, center or right), distance, roundness, speed and the text color on a background or pill.
* Nav Menu submenus: their own hover effect, separate from the main items (background, underline, side bar, text slides in, arrow, dot, highlighter), with its color and thickness; the panel's open animation (fade up, fade, slide down, zoom, flip down), its position under the item, distance from it, padding, space and lines between items, item corners and the current page's color. The main items' hover effect no longer applies inside submenus.
* Nav Menu hamburger button: hover animations (grow, shrink, lift, turn, wiggle, pulse, lines shift) and click animations (press, bounce, jelly, ripple, spin), and a hover background.

= 0.54.0 =
* Heading: Dual Heading. Add a highlighted part after the title (and text after it, such as the full stop) in its own color or a gradient, with its own typography, and a mark behind it: a rounded highlighter, a highlighter, an underline or a background, in any color, thickness and height. The mark follows the words when they wrap, and can draw itself when the heading scrolls into view.

= 0.53.0 =
* New Phone Showcase widget: an interactive walk-through of an app. Up to 20 steps (icon, title, description and a screenshot each) beside a phone that shows the current step's screen; click a step, use the arrow keys, or tap inside the phone for the next one, or let it play by itself. A library of 13 devices drawn in code (camera island, notch, camera holes, edge-to-edge, classic with a home button, compact, foldable, clay, outline, tablets) in 9 colors or your own, or your own frame image. Status bar, screen changes (slide, fade, zoom), floating cards (ratings, "Booked!", points) shown always or with a step, a button under the steps, and full styling.

= 0.52.0 =
* Container > Layout > Scrolling Effect: two more. "Zooms through into the next": the camera moves through the container, its titles growing past the viewer while it blurs and fades, and the next one comes into focus. "Falls away into the distance", the reverse: it shrinks away, titles first, and the next comes in from close up, settling into focus.

= 0.51.0 =
* Container > Layout > Scrolling Effect: each top-level container chooses how it leaves the screen as the page scrolls down: opens like a door to the left or to the right (the next one waiting behind it), sinks back as the next slides over it, slides to the left as the next comes in from the right (with layers moving at different speeds), or turns over like a book page. Mix them on one page. Options for how far a door opens, parallax depth, shading and phones. Tall containers scroll through first; scrolling up brings everything back.

= 0.49.0 =
* Page Settings > Pages Side By Side: the page's top-level containers become pages that fill the screen, with no scrolling down. They slide to the left (the things on them moving as layers, with a depth you choose, per element too) or turn like a book's pages. Turned by the wheel, the keys, a swipe, arrows and links to a part of the page, with a large page number (01, with your own mark before it, or 1 / 6), a progress line and an optional return to the first page. Phones held upright show the pages in landscape (turn the phone to read), ask to be turned, or keep one long page.

= 0.48.0 =
* Icons: the Phosphor icon library (MIT), six weights (Regular, Bold, Fill, Duotone, Light, Thin) of 1,512 icons each, in the icon library after the Solar icons. Drawn as inline SVG like Solar; the Duotone weight takes the Duotone controls.
* Icon controls: icons drawn as SVG (Solar, Phosphor) now show in the panel's icon preview (it was empty).
* Icon Box: each icon's Hover tab (main icon in Style > Main Icon, each More Icon in its item) has every setting of the Normal tab: colors, size, padding, border, corners, rotate, a new Scale, opacity, shadow, and a Hover Animation that plays while hovered (or stops the normal one), plus Hover Change Time. Style > Icon > "Each Icon's Hover Starts When": the box is hovered, or the icon itself.

= 0.47.0 =
* New Marquee widget: words, icons or logos that keep running, in one row or two going opposite ways, solid and outlined words, speeding up with the scroll (or turning with its direction), tilted into a ribbon, with faded edges, a turning separator and gray logos that take their color under the pointer. Pauses on hover and keyboard focus; stands still and wraps for reduced motion.
* Site Settings > Motion & Cursor: a site cursor (dot and trailing ring, ring, dot or an inverting disc) that grows over links and buttons and shows a word over chosen elements, and page transitions between the pages of the site (cross-fade, rise in, wipe up, step back).
* Advanced > Interactions on every element: Magnetic (drawn towards the pointer), Cursor Word ("View", "Play", "Drag") and No Site Cursor Here.
* Reveal: new effects Wipe up, Wipe down, Wipe from either side, and Light up from faint (text that fills in word by word as it is read).

= 0.46.0 =
* Text Editor, Icon Box, Image Box, Testimonial, Alert, Call to Action and Author Box: the text can be shown as text, cut to a number of lines, or as a tooltip (Call to Action: cut to lines only). Cut text can have a Show more / Show less toggle under it, a full-width button or a text link with its own words and icon (hidden when the text is short enough not to be cut, usable from the keyboard), and its full text in a tooltip. Text Editor in tooltip mode shows a trigger text and icon to hover. New Style > Show More Toggle section; Style > Tooltip for every one of them.

= 0.45.0 =
* Icon Box: every icon has its own style settings. Each More Icon (Content > More Icons, open the item) and the main icon (new Style > Main Icon) have icon, duotone, background and border colors for normal and while the box is hovered, size, padding, border width, border radius, rotate, opacity, box shadow, and their own animation with its duration and delay. Settings left empty follow Style > Icon, which still styles every icon. The arranged-freely position of the main icon moved to Style > Main Icon.

= 0.44.0 =
* Icon Box and Image Box: the title has no margin of its own any more, so a theme's heading margin no longer shows (Title Spacing and Margin still add space when set).
* Icon Box: Icon Layout "Arrange freely": the main icon and More Icons share one area (width and height in Style > Icon) and each is placed across and down it, turned and layered, with its own size and color, to build one picture from several icons.
* Image Box and Icon Box: a Button under the text (text, link, icon before or after, filled, outline or text link; Style > Button with typography, colors for normal and hover, padding, radius, border, space above). The description can be shown as text, cut to a number of lines (with its full text in a tooltip if wanted) or as a tooltip of the box (above or under it; Style > Tooltip).

= 0.43.0 =
* Nav Menu: the collapsed menu panel no longer scrolls sideways (long items wrap; the full width dropdown fits the page without its scrollbar). New: the site logo, site name, an image or your own text at the top of the panel, linked to the home page, and buttons under the menu items (filled or outline, with icons, typography, colors, padding, radius and layout).
* Icon Box and Image Box: a Margin control for the title, to remove the margin a theme gives headings.
* Icon Box: More Icons, shown next to the main icon, each with its own link, color, background, duotone color and size; space between icons; Icon Animation (pulse, float, bounce, spin, swing, shake, heartbeat, fade in, zoom in) played all the time, while hovered or once when it comes into view, with its duration and a delay between icons.

= 0.42.1 =
* Editor Preferences > Panel > Position: the panel floats over the page (full width view, the default) or sits beside it, so the page's left side can be clicked without sliding the panel away.
* Checked every feature (all PHP tests and browser checks pass); the roadmap's statuses brought up to date.

= 0.42.0 =
* New: Solar icons (480 Design, CC BY 4.0) in the icon library: 8,859 icons in six styles (Bold Duotone, Line Duotone, Bold, Linear, Outline, Broken), drawn as inline SVG. Font Awesome is no longer offered in the icon library (Settings > Advanced can show it again); the Font Awesome icons already on your pages keep working.
* New: Duotone. The Icon, Icon Box, Icon List, Button and Social Icons widgets have a second color and a second layer opacity for Solar's duotone icons.

= 0.41.0 =
* Editor: with Site Settings open, clicking anything on the page goes back to editing it (asking whether to save Site Settings changes first).
* Nav Menu: submenu icon from the icon library or the built-in ones, with its size, colors (normal, hover, open), button background, padding, radius, border, space from the text and turn when open. Hamburger: six animations (X, spin, arrow left or right, lines collapsing, none), your own open and close icons, line thickness and speed. Collapsed menu panel: dropdown (full screen width by default, or the widget's width), slide in from the right or left, or full screen, with an open and close animation (fade, slide down or up, zoom, from the side) and its duration, panel width, backdrop color, a close button, item alignment and a line between items.

= 0.40.0 =
* Site Settings > Buttons now styles the Button widget only (not menu toggles, sub menu arrows and other buttons), and Site Settings > Images the Image widget only.
* Site Settings > Typography: new "Use as the default" switch. On, widgets' headings, text and links follow Typography instead of the Global Fonts (a widget given its own font keeps it).
* The editor's panel floats over the preview, like the Ask Claude panel, so pages, forms and events are shown at the full width of the window (the arrow on its edge slides it away).

= 0.39.0 =
* New: eight views in the editor (pages, Theme Builder templates, forms and events): Desktop, 1024, 820, 768, 480, 430, 393 and 375px, in the top bar and in every responsive setting of every widget, each opening the preview at its own width and showing its width next to its icon. The phone views (480, 430, 393, 375px) are new devices; 1024 is Tablet, 820 Mobile Landscape and 768 Mobile. Settings flow down: a phone view shows the 768px settings until it is given its own. Existing sites get the new views once (they can be turned off in Site Settings > Layout > Breakpoints).
* Change: the Mobile breakpoint is 768px by default (was 767px), Mobile Landscape 820px (was 880px).
* Motion effects, sticky and reveal device lists chosen before keep their meaning on the new views ("Mobile" includes the phones, "Tablet" the 820px view).

= 0.38.1 =
* Just Refraction theme 1.1.0: the theme always uses the site's global fonts (Site Settings > Global Fonts) on every page, Refraction pages included: Text for text, Primary for headings and the site title, Secondary for post details and the footer, Accent for the menu and buttons. Site Settings > Typography and widgets' own fonts still win.

= 0.38.0 =
* New: move a site from Elementor. "Convert to Refraction" under each page built with Elementor (and as a bulk action) converts it in place: content, layout, styles, dynamic tags, popup links and template shortcodes come along, Elementor Pro widgets become their Refraction versions, and widgets from add-ons Refraction has no version of are kept as HTML showing what they showed. The first conversion also moves the global colors, fonts and layout settings and every template (headers, footers, single and archive templates, popups with their conditions and triggers, sections). "Back to Elementor" undoes a page while Elementor is installed. Refraction > Move from Elementor converts everything at once and says when Elementor can be removed.
* New: Template widget and [refraction-template id="..."] shortcode, showing a saved template.
* Fix: on block themes, the "Full width" page template (header and footer) now shows the Theme Builder header and footer.

= 0.37.1 =
* Fix: an event (or any page) whose Single template has no Post Content widget could not be opened in the editor ("the content area was not found"). The editor now shows the page's own content there; the site still uses the template.

= 0.37.0 =
* Events: Pay without a payment link. When an event has a total amount but no payment link, the Pay button opens a form with the total amount, the payment instructions and a QR code (new in the event form's Pay button and the event's page settings), where people send their payment's reference number. These payments are listed under Refraction > Events > Bookings as "To check" until marked paid.
* Events: events made by an event form before 0.36 (or with the form's own fields) fill their total amount, payment link and gallery from the form's answers.
* Event Gallery: falls back to the event's featured image when it has no gallery.
* Event widgets: editor hints now say what the event is missing and where to set it.

= 0.36.0 =
* Events: Book now (pay in cash). Event forms and events can offer a booking form on the event page that keeps to the ticket limit and tickets per person. Bookings are emailed, listed under Refraction > Events > Bookings and can be marked as paid.
* Events: the Pay button pays the total amount: it shows it, and {amount} in the payment link is replaced by it.
* Event Gallery: new "Main picture with thumbnails" layout.
* Events: dates read "November 5, 2026"; new Event Detail tags for the start and end date and time; date answers of event forms are written out.
* Fixed: Event Gallery, Event Button and Event Details showed only a hint in the editor; they now show an event while you design pages and event templates.

= 0.35.0 =
* Events: each event type has its own address: /workshops/ lists its events and /workshops/event-name/ is one of them (set under Events in the form's page settings).
* Events: "Design the event page" and "Design the archive" (Refraction > Event types) make Theme Builder Single and Archive templates for a type, ready to edit with Refraction.
* New Event dynamic tags: Event Detail, Event Link (tickets, payment, map, add to calendar), Event Form Field (any answer of the event form, also your own fields), Event Gallery and Event Start.
* New Event Button (payment, tickets, map, calendar) and Event Gallery widgets, and an Image gallery field for event forms.
* Theme Builder on block themes: the header and footer are rendered before the page head, so the Navigation block's scripts load.

= 0.34.0 =
* Events: event types. Design an event form in the editor with the new Event Form fields (event name, start and end date and time, all day, category, venue, address, price, ticket limit, tickets per person, total amount, organizer, image, description, and an Event button for a ticket link, a payment link or submitting). Each form is one type of event; staff use it (on any page with Form Canvas) to make events of that type, with their picture, details and a page in the type's design. Refraction > Event types lists them.
* Event forms can be for staff only, anyone logged in or anyone, and make events that are published, waiting for review or drafts.
* Event Calendar and Events List can show only some types of event. Event Details shows the ticket limit, tickets per person, total amount and a payment button.

= 0.33.0 =
* New Events (Refraction > Events): each event is a page you build in the editor, with its date and time, venue, price, tickets and organizer in the page settings (Event details); Event Categories with their own colors; schema.org Event data on each event's page.
* New Event Calendar widget: Month, List and Day views, search, previous / next / today, a month picker, events in their category colors, events over several days joined across them, "+ N more" on busy days, and a preview card with View event and Add to calendar (Google, iCalendar, Outlook).
* New Events List and Event Details widgets.
* Page template "Refraction Full Width" now works with block themes (such as Twenty Twenty-Five): it prints the theme's header and footer template parts instead of the missing header.php and footer.php (which logged a deprecation notice and left the page without the theme's header).

= 0.32.0 =
* Form Builder: new Form Canvas widget (Form Builder category, on any page) shows a form made in Refraction > Builder in a box you style: title and text, width, alignment, padding, background, border, corners, shadow, and the form's colors on that page.
* Shortcode widget: new "Form Builder form" option under the shortcode shows a chosen form below it, without typing the shortcode.
* Form Builder: a Form page opened on its own address (View) is now a real form that sends; before, its Submit button did nothing there.
* Form Builder: forms on pages kept by a page cache (LiteSpeed and the like) fetch a fresh security token when the page is old, so they no longer fail with "This page expired"; the form script also starts when an optimisation plugin loads it late.

= 0.31.0 =
* New Timed Slides widget (Advanced): the Timed cards slider where every slide is a container you drop any widgets into. Each slide has its own background image or YouTube video (thumbnail used when there is no image) and card. Content Position (horizontal, vertical, text alignment, width, spacing) and the Cards (position, width, shape, corners, gaps) are separate, responsive settings, with styles for cards, arrows, progress line and number.
* Slides, Timed cards: the slider engine is shared with Timed Slides; cards relayout when their size changes, and the arrow keys no longer move the slider while typing in a field.

= 0.30.1 =
* Slides: the slider no longer shrinks to nothing when it sits alone in a container laid out as a row (the Timed cards layout disappeared on the site).
* Slides, Timed cards: new Card shape (3/4, 4/5, 1/1, 2/3, 4/3, 16/9) and Card corners controls for the waiting cards, video thumbnails included; the growing card keeps the same corners.

= 0.30.0 =
* 3D Build Scene: animations other than Build in stages hide the stage captions and progress line unless "Show the stages on the site" is on; the first view button is named after the animation.
* 3D Build Scene: the wheel parts and the animation name are detected from the uploaded .glb (by itself, or with the new button), and characters get a visitor button per animation.
* Slides: a slide with a YouTube video and no image shows the video's thumbnail, on the slide and on its card.

= 0.29.0 =
* New: Slides can show a YouTube video per slide (muted background video, image until it plays, optional sound button); the slide moves on when its video ends. Slides also take a second button.
* New: 3D Build Scene animations besides building: Turntable, Drive in (a car rolls in with its wheels turning), the model's own animation (characters: by name, looping or with the scroll) and Float; plus Grab to rotate at any time and Follow the cursor (the model, or a character's head).

= 0.28.0 =
* New: Card stack for the Image and Image Box widgets: up to five images as a fan, a deck whose top card flies off, a carousel with cards at the sides, or a shuffling pile with glow and reflection; hovering a card behind brings it forward.
* New: Slides widget layout "Timed cards": the next slides wait as cards, and the next one grows from its card into the slide, with a timer line, progress line and a large counter.

= 0.27.0 =
* New: Loading screen (Page Settings > Loading screen): covers the page while it loads with your logo and a progress line, a spinning ring or a large percentage, then fades, slides up or splits open. It never blocks the page: it shows only with JavaScript and is lifted after a time limit.

= 0.26.2 =
* Fix: the private preview link of MCP drafts redirected to the home page on sites with pretty permalinks.

= 0.26.1 =
* Fix: Ask Claude dropped the item titles of accordions, tabs and other nested widgets; they are kept now.

= 0.26.0 =
* New: Refraction is an MCP server. Claude Code (on your Claude plan) can read your widgets, pages and media, build draft pages with a private preview link, compare them with a reference in a browser and refine them, then offer the result to a page through the Ask Claude panel.
* Fix: Ask Claude kept media settings only for images; a .glb model in the 3D Build Scene and videos are now kept too.

= 0.25.1 =
* Fix: Ask Claude kept no tablet or mobile settings (padding_mobile, font sizes...), so generated pages did not adapt to phones; the editor's responsive copies are now accepted and checked like their control.
* Ask Claude: when the API key's account has no credit, the message says a Claude plan does not pay for API calls and offers one-click switches to Claude Code or the Claude.ai chat, keeping the description.

= 0.25.0 =
* New: Ask Claude can be built by Claude Code on your Claude Pro or Max plan, with no API key or credit. Choose "Claude Code" in the panel and send the request; a Claude Code session watching the site builds it, and you insert the result. The site never calls Claude.
* The API key option now says plainly that it is billed per use to the key, not covered by a Claude plan.

= 0.24.1 =
* Fix: System Info no longer warns about a PHP memory limit of -1, which means unlimited; it now shows "-1 (unlimited)".

= 0.24.0 =
* New: Ask Claude can use your Claude.ai Pro or Max plan instead of API credit. Pick "Claude.ai chat" in the panel, copy the prompt into a chat, and paste Claude's answer back; it is checked and inserted like any other result, and the site calls nobody.
* Fix: the Ask Claude description box and messages were dark gray on gray (unreadable) in the light interface themes.

= 0.23.2 =
* Fix: Ask Claude shows a plain message when the Anthropic account has no credit left (with where to add it), and Anthropic's own one-line message for other errors, instead of the raw response.

= 0.23.1 =
* Fix: the Ask Claude panel follows the Refraction interface theme (Daylight, Graphite, Ember, Blueprint, Contrast, or the editor's own light/dark mode).
* Fix: Ask Claude descriptions can be up to 60,000 characters (they were cut at 4,000), with a live character count and a taller, resizable box.

= 0.23.0 =
* New: smooth page scrolling in Page Settings > Scrolling: one section per scroll (with section dots; tall scroll scenes scroll through first), smooth eased scrolling, or snap to sections. Site only, off for reduced motion.
* New: 3D Build Scene "Fill stages from the model" reads an uploaded .glb and makes one stage per named group (or per material), bottom to top.
* New: 3D Build Scene stage names are clickable: in Build they scroll to that stage, in Parts and Aerial they pick that stage's parts out.
* New: Scroll Sequence gallery mode: images zoom in or out and turn as you scroll, fading into the next.

= 0.22.0 =
* New: Just Refraction, a plain companion theme, released as just-refraction.zip next to the plugin. It adds no design of its own and never styles pages built with Refraction; Refraction's Theme Builder header, footer and templates are printed by the theme in the right place. Pages not built with Refraction get an optional minimal reading style, and the theme's own simple header and footer can be switched off in the Customizer.

= 0.21.0 =
* New: view buttons on the 3D Build Scene for visitors: Build, Parts (the finished model spread out), Aerial (seen from above), Auto-rotate, and Day / Dusk light. In Parts and Aerial visitors drag to turn the model in any direction. Each button can be turned off, placed in any corner and styled; the model can also rotate on its own once built.
* New: 3D Build Scene width and alignment, and colors and typography for the stage names under the progress line.

= 0.20.0 =
* New: Reveal, in the Advanced tab of every widget and container. Headings and text can come in line by line, word by word or letter by letter, sliding up from behind their line; cards and columns inside a container can come in one after another; any element can fade, slide, zoom, sharpen or rise into view. Play it once, every time it comes into view, or with the scroll so it runs backwards when scrolling up. Respects reduced motion, keeps text readable for screen readers, and never leaves content hidden if the script cannot run.
* New: parallax presets in Scrolling Effects (far, middle and near layers, float, drift, come closer) to make the pieces of an illustration move at different speeds.

= 0.19.0 =
* New: Ask Claude in the editor. Describe a page, a section or a change to the selected element (and attach reference images from your library), and Claude builds it with Refraction's own widgets as ordinary, editable elements; one Undo takes it back. It uses your site's colors and fonts, writes placeholders instead of inventing facts about your business, and everything it returns is checked before it reaches the page (only real widgets and settings, library images, no raw HTML or scripts). Uses your own Anthropic API key, stored encrypted; your site calls Claude only when someone presses Generate. Anyone who can edit pages may use it; administrators manage the key. Needs PHP 8.1 or newer; the rest of Refraction still runs on PHP 7.4.

= 0.18.0 =
* New: Scroll Sequence widget (Advanced). Play a video or a numbered image sequence with the scroll, forward and backward, while the section stays pinned: a camera move through a room, a product turning, a drone shot. Add text that shows between two points of the scroll, with a shade behind it so it stays readable. Frames load progressively and play by file name; videos are scrubbed from memory. Reduced motion shows a still picture and all the text.

= 0.17.0 =
* New: 3D Build Scene widget (Advanced). Show a 3D model whose parts fly in stage by stage while visitors scroll: the scene stays pinned while it builds, captions and a progress line follow the stages, and the finished model can be turned by dragging. Use the built-in sample house or upload your own .glb model; group its parts into stages by name (roof*, glass*), choose where parts come from, the camera angles, the light and shadows. A preview slider shows any point of the build in the editor. Respects reduced motion, falls back to a still image without 3D, and can show the still image on phones. Everything runs from your site: nothing is loaded from elsewhere.

= 0.16.0 =
* New: Choice cards for forms built in the page editor. Each card is a container: drop in a heading, image, badge, price, Icon List, Accordion or anything else. Set each card's name, price and period (what is saved with the record), its width and where its pick control sits; visitors click anywhere on a card to pick it, one or several. Fields inside a card are shown but locked.
* New: Badge and Price widgets in the Form Builder category. Inside a card the Price shows the card's price, elsewhere its own amount, in the form's currency.
* Change: the Builder's own drag and drop designer is gone. "New form" and "Edit form" open the page editor; each collection's records screen shows its shortcodes and the delete option.

= 0.15.0 =
* New: Steps, Group and Repeater for forms built in the page editor. Steps splits the form into pages: add steps in the panel and drop each step's fields into its box; visitors see one step at a time with Back / Next and the progress from the form settings. Group keeps fields together under one answer (an address). Repeater lets visitors add and remove rows (guests, items) with a minimum, a maximum and its own button text. Each has its own Style tab (box, title, rows and buttons).
* New: conditional visibility in every field's Advanced tab: show or hide a field, group or repeater when all or any rules on other fields match. A hidden field is not required and not saved (checked on the server too).
* New: File upload and Signature widgets, with allowed file types, size and count, and the pad height.
* Fix: a form built in the page editor is always printed live, never from the page cache, so every visitor sees their own answers and errors.

= 0.14.0 =
* New: build forms in the page editor. Refraction > Builder > "New form in the page editor" opens a Form page in the editor, with a Form Builder widget category on top of the panel: Text, Long text, Name, Email, Phone, Website, Number, Amount, Country, Date, Time, Date and time, Dropdown, Choice, Choices, Yes / No, Rating, Hidden field and a Submit button. Each field has the editor's Content, Style and Advanced tabs (Advanced adds a Records table section: field key, table column, public, filter), with responsive controls. Lay the form out with the editor's own Container, Grid, Heading, Image, Text Editor, Icon List and the rest.
* New: the page-settings cog of a Form page holds the whole form: names, statuses, the message after sending, submit and step texts, redirect, notifications, webhook, opening and closing, spam protection, currency, and the form's colors and sizes.
* New: saving a Form page saves it as a collection, so records, statuses, exports, notifications and [refraction_form] work as before. Field keys are given once and kept, so renaming a field never breaks saved answers. The Builder's "Edit form" opens these forms in the editor. Groups, repeaters, steps, conditions, uploads and choice cards come in the next stages; forms made in the Builder's own designer keep working there.

= 0.13.0 =
* New: build your own Choice card. A card can now be a free container: it has a pick control and whatever blocks you drop in (heading, text, badge, price, image, Icon List, Columns, an Accordion for "What's included", any field). Nothing is fixed: no title, price or details unless you add them. Existing cards keep their old header and can be switched to a free container at any time (their title, badge and price become blocks).
* New: the pick control is yours to place and style: left, right, a top corner or hidden (the whole card is clickable), as a radio circle (a square when several can be picked), a tick badge that shows once picked, or none. Set it for the whole set or per card.
* New: Badge and Price blocks. A Price block shows the card's price (or its own amount) in your currency with the period, and shows nothing when there is none. A Heading can show the card's name.
* Fix: a Choice card's Style tab now styles the card itself (box, hover, selected look, pick control) and no longer edits the Group style. A card has its own Selected state.
* Fix: Accordion and Tabs are drawn in the designer with their real header and tab classes, so their style shows while you edit (it already worked on the page).

= 0.12.0 =
* New: free layout. Fields now take any width from 10% to 100% (1/2, 1/3, 1/4, 1/5, 2/3, 3/4, 20%, 30%...), and widths that add up to a full row sit side by side. A new Columns block splits a row into columns with ready-made splits (50/50, 33/33/33, 10/90, 20/80, 30/70, 25/50/25 and more) or your own widths, with a gap you choose. Any field, group, repeater or content block can go in a column, and Columns can nest. On a phone everything stacks.
* New: choice cards take any content. Drop any field or content block (heading, paragraph, image, Icon List, HTML, Columns) anywhere inside a card. The set has cards per row and a gap; each card has its own width, so 3 cards on top and 4 below, or one full-width card, are all possible. A card can show its content always, or behind "What's included".
* New: Icon List block. Add items with an icon each (from a bundled set), text and an optional link; vertical or side by side. Style the list gap, icon color, size and background, and the text color, size and weight, with hover looks.
* Fix: the Image style did not do what it said. Alignment in the Style tab now really aligns the picture (left, center, right), with its own width, fit, height, border, radius, shadow and hover shadow; the text options that never applied to a picture are gone.

= 0.11.0 =
* New: Accordion and Tabs fields. Add panels (or tabs), then drag any field into a panel, including groups, repeaters and choice cards. A panel only arranges its fields: their answers are saved exactly as if they sat at the top of the form. Panels can have visibility rules (a hidden panel hides and skips every field inside it), an accordion can keep one or several panels open, tabs come as underline or pills and work with the arrow keys, and a closed panel or inactive tab opens by itself when it holds the field that needs attention.
* New: Choice cards. A Choice cards field holds Group or Repeater cards. Each card has a title, badge, short text, price with a period and a "What's included" details area; visitors pick one card (or several if you allow it). The fields inside a card are shown but locked: they can not be edited, and the server ignores them. The record stores the picked card with its title and price taken from the form, never from the post.
* New: Amount fields type like money. 1200 becomes 1,200 and 350329.45 becomes 350,329.45 as you type, with the currency symbol and an optional period (per hour, day, week, month, quarter, year, or your own text) beside the box. The General tab has a Currency card: symbol, position, thousands and decimal separators and decimal places, used by every Amount field, the records table, the public list and the cards. Saved values stay plain numbers, so sorting and exports keep working.

= 0.10.0 =
* New: field styles are shared by field type. Style one Repeater and every Repeater follows; the same for every other type. Choose "Only this field" in a field's Style tab to give one field its own look, which wins over the shared one. There is a reset for the shared style of a type.
* New: every styled part has Normal, Hover and Focus (Selected for choices, On for switches, Active for repeaters and groups) tabs: field box, label, input, choice buttons, plain choices, switch track and knob. The selected field previews the state you are editing.
* New: repeaters and groups can be styled part by part: the repeater box (.rfb-repeater), each row (.rfb-rep-row), the space between rows, the add-row and remove-row buttons, and the group box (.rfb-group), each with margin, padding, background, border, radius and shadow where it makes sense.

= 0.9.1 =
* Fix: field styles set in the Builder designer were not saved (and so never reached the form). Existing fields could not keep a style; they can now.
* Tweak: fields on the designer canvas no longer grow a full-width bar when you hover or select them. A thin outline marks the field and a small toolbar floats over its top-right edge (type, duplicate, delete, and move up / down when selected); Conditional and Required tags float over the top edge. Nothing shifts, and only the field under the pointer reacts, not the repeater or group around it.

= 0.9.0 =
* Fix: a field with conditional visibility stayed disabled when its rule stopped and then started matching again (change the choice, go back, and the field could not be edited). It now comes back enabled and keeps what was typed, on the public form and in the admin.
* New: every field has a Style tab (next to Settings) with margin, padding, background color, border style, width and color, border radius, box shadow, alignment, label / input / description typography, hover and focus looks, and a button look for choices (Yes / No style, with their own selected color). The groups shown depend on the field type (a divider has a line, an image has a radius and shadow). The designer previews hover and focus on the form.

= 0.8.0 =
* New: the Builder designer fills the screen, so a long form can be built without scrolling the page; the field list, the form and the settings each scroll on their own.
* New: the field list is grouped (Layout, Content, Basic fields, Choices, Advanced) into icon tiles that fold away.
* New fields: Name (choose prefix, first, middle and last name), Country (full list, optional pre-selected country), Image (pick from the media library, size, width, alignment, alt text and link) and Signature (draw with a mouse, finger or pen, saved as a private image).
* New: Step, Group and Repeater titles can be shown or hidden on the form and written as div, p or h2 to h6; every field and block can have a description under its label.
* Tweak: the step progress display uses numbered circles with the current step in bold.

= 0.7.1 =
* Tweak: in the Builder designer, the Style, Advanced and General tabs now sit in the right-hand settings panel next to the field settings, and the form stays visible while you change them.
* Tweak: the field list (left) and the settings panel (right) can each be folded away to give the form more room; the choice is remembered in the browser.

= 0.7.0 =
* New: drag and drop form designer in Builder. Drag fields from the list onto the form, reorder them, drop them into groups and repeaters, or use the buttons on each field; a settings panel changes the selected field.
* New: Multi Step (Step fields with a numbered or bar progress display and Back / Next), Repeater (rows people can add and remove), Group (fields kept together), File Upload (private, type and size checked, downloaded by administrators only), Hidden Field (fixed value, URL parameter, page address, user or date), Heading, Paragraph, Custom HTML and Divider.
* New: conditional visibility on any field (show or hide when all or any of several rules match; hidden fields are never required or saved).
* New: Style editor (colors, fonts, sizes, spacing, label position, shadow, button size and position, custom CSS) with a live preview, and an Advanced tab (redirect after submit, email notification, webhook, login required, opening and closing dates, submission limit, spam protection settings).
* New: Applications starting point showing a multi-step form with conditions, a group, a repeater and an upload.

= 0.6.0 =
* New: Builder (Refraction > Builder). Design your own collections of records, such as Bookings, Listings and Transactions, from a ready-made starting point or from scratch: 15 field types (text, long text, number, amount, email, phone, link, date, time, date and time, dropdown, single and multiple choice, yes/no switch, rating), required fields, help text, defaults, number limits and your own statuses with colors.
* New: a records table with status tabs and counts, search, dropdown filters, sortable columns, pagination, bulk status change, bulk delete and CSV export, plus add and edit forms with validation. The look follows the Metronic admin layout (cards, solid inputs, soft badges, initials), written from scratch.
* New: shortcodes `[refraction_form collection="..."]` for a public submission form (honeypot, minimum fill time, hourly limit per visitor) and `[refraction_records collection="..."]` for a public list as cards or a table, showing only published statuses and the fields you mark "Show publicly".

= 0.5.0 =
* New: WooCommerce builder (loads only when WooCommerce is active). Theme Builder templates for Single Product, Product Archive, Cart, Checkout, My Account and Purchase Summary, with product conditions (ID, category, tag, type, on sale, in stock, shop, cart, checkout, account pages) and Preview Settings with a sample product, category or order.
* New: 23 WooCommerce widgets: Products, Product Categories, Product Title, Images, Price, Rating, Stock, Meta, Short Description, Content, Data Tabs, Additional Information, Upsells, Related Products, Add to Cart, Menu Cart, Cart, Checkout, My Account, Purchase Summary, Order Tracking, Notices and Breadcrumbs.

= 0.4.0 =
* New: Theme tab in Settings (Automatic, Daylight, Graphite, Ember, Blueprint, Contrast). The choice applies to your account and re-skins Refraction's admin screens and the editor panel, top bar, navigator, library and finder; your site and the page preview are never changed. Automatic keeps today's look. Admins can set a default theme for people who have not chosen.

* New: Popups. A Popup template type (Refraction > Theme Builder > Popups) designed in the normal editor on a popup canvas with overlay, box and close button. Settings for width, height, position, overlay colour, opacity and blur, border, shadow, padding, close button, entrance and exit animation, Escape, overlay click, scroll lock and auto close.
* New: popup triggers: page load with delay, scroll (percentage or element), scroll back up, click on any element, exit intent (mouse, and back button or fast scroll up on touch screens), inactivity, after N page views, links made with the Popup dynamic tag, the refraction:popup:open event and window.refractionPopup.
* New: popup rules: only once, every N visits, once per session or per day, do not show again after a form or a marked button, logged in, logged out and roles, devices, referrer, URL parameter, schedule and priority queue, plus the Theme Builder display conditions.
* New: Forms actions Open popup and Close popup. Popup content loads on first open; popups are accessible dialogs with a focus trap and focus return, and skip animations for reduced motion.
* New: Custom CSS for every element (Advanced tab, with a `selector` keyword and live preview), every page (Page Settings) and the whole site (Site Settings). Risky constructs (`</style>`, `@import`, `expression()`, `javascript:` URLs, `behavior`, `-moz-binding`) are removed.
* New: Refraction > Custom Code: HTML, JavaScript and CSS snippets in the head, after the opening body tag or in the footer, with Theme Builder display conditions, priority, an Active switch and a code editor with syntax hints. Administrators only; `REFRACTION_DISABLE_CUSTOM_CODE` and `?refraction-disable-code=1` switch snippets off.
* New: Display Conditions on every element (logged in, role, user, post type, page, term, author, date range, time of day, day of week, URL parameter, cookie, referrer, device, browser language) with AND/OR. Hidden elements are not in the HTML. The editor shows a badge and a "Show elements with conditions" switch.
* New: Custom Attributes on every element (`key|value` lines, event handlers and `javascript:` links removed).
* New: Motion Effects on every container, section, column and widget (Advanced tab): scrolling effects (vertical and horizontal scroll, transparency, blur, rotate, scale with direction, speed, viewport range, per-device switch, relative to viewport or page) and mouse effects (mouse track, 3D tilt). Off for visitors who prefer reduced motion.
* New: Sticky (top or bottom) with offset, Sticky On devices, stay in column, effects offset and shrink / transparent-to-solid styles; works with Theme Builder headers and the admin bar.
* New: Custom Fonts (Refraction > Custom Fonts): upload woff2, woff, ttf or otf fonts with weights and styles, font-display and preload; they appear under "Custom Fonts" in every typography font list.
* New: Custom Icons (Refraction > Custom Icons): upload a ZIP of SVG icons or an IcoMoon or Fontello icon font; each set is a tab in the icon picker.
* New: Off-Canvas widget: a panel holding any widgets that slides in from the left, right, top or bottom, opens centered, or pushes the page aside. Opens from a built-in button, any element (CSS selector) or a #refraction-offcanvas:ID link; closes with its button, the overlay or Escape; focus is trapped and returned, page scroll is locked.
* New: Mega Menu widget: menu items that are links or open a dropdown made of a container with any widgets. Horizontal or vertical, menu-width, full-width or custom-width dropdowns, open on hover (with delays) or click, full keyboard support, and a mobile layout (stacked list or slide-in panel) from the breakpoint you choose.
* New: Nested Carousel widget: slides are containers with any widgets. Slides per view per device, spacing, slide or fade, vertical, autoplay with pause button, loop, arrows, bullets, fraction or progress, keyboard and screen reader support; works inside tabs, dropdowns and panels.


= 0.3.0 =
* New: Theme Builder templates for Single (posts, pages, custom post types), Archive (category, tag, custom taxonomy, author, date, posts page, post type archives), Search Results and Error 404. Each shows between your header and footer, on classic and block themes; when nothing matches your theme renders normally.
* New: Preview Settings in the template settings: design a Single, Archive, Search Results, 404, Header or Footer template against a real post, page, custom post type item, term, author, month, search word or the 404 page.
* New: Theme Elements widgets: Site Logo, Site Title, Site Tagline, Page Title, Post Title, Post Content, Post Excerpt, Featured Image, Post Info, Author Box, Post Comments, Post Navigation, Breadcrumbs, Archive Title, Sitemap and Search Form.
* Tweak: Refraction > Theme Builder has tabs for Single, Archive, Search Results and Error 404.
* Tweak: header and footer templates are previewed against a real page in the editor instead of a blank canvas.
* New: dynamic content. The database icon on text, link, image, gallery, number, color and date controls now offers tags: post (title, excerpt, content, dates, featured image, URL, ID, terms, comments, custom fields), author (name, bio, avatar, meta, URL), site (title, tagline, URL, logo, date, request parameter, shortcode, page title, visitor), archive, contact links (email, phone, SMS, WhatsApp, Skype), internal URL, lightbox and a popup link placeholder. With Advanced Custom Fields active, ACF text, number, URL, image, gallery, color and date tags appear too. Every tag has Before, After and Fallback.
* New: Loop Builder. Loop Item template type (Refraction > Theme Builder > Loop Items) and the widgets Posts, Archive Posts, Portfolio, Loop Grid, Loop Carousel and Taxonomy Filter, with a reusable Query control (post type, manual selection, related posts, terms, authors, exclude, order, offset, avoid duplicates), numbered / previous-next / load more / infinite pagination and ajax filtering. Only published posts without a password are ever listed.
* New: Forms. A Form widget with text, email, textarea, URL, tel, number, select, radio, checkbox, acceptance, date, time, file upload, password, hidden, HTML, step and honeypot fields, multi-step forms with a progress indicator, per-field width and required marks, and ajax submit that falls back to a normal post without JavaScript.
* New: form actions after submit: Collect Submissions, Email and Email 2 (auto-responder) with `[field id="..."]` and `[all-fields]` tags, Redirect, and Webhook with Discord and Slack presets. A webhook is the only data a form sends out, and only to the address you enter.
* New: spam protection with a honeypot, a minimum fill time, a per-IP rate limit and a local math question; optional reCAPTCHA, hCaptcha or Turnstile that load only after you choose a provider and enter your keys.
* New: Refraction > Submissions with search and filters, read/unread/trash, bulk actions, a per-submission action log, CSV export, retention (auto delete), IP and browser storage off by default, and WordPress privacy export and erase support.
* New: Login widget (remember me, lost password link, redirect, logged-in state, register link when registration is open).
* New: an "Advanced" widget category with 12 built-in widgets: Nav Menu (horizontal, vertical or dropdown, accessible hamburger, hover effects), Slides, Price List, Price Table, Flip Box, Call to Action, Animated Headline, Countdown (due date or per-visitor timer; hide, message or redirect when it ends), Share Buttons (plain links, copy link, print), Blockquote (with a tweet link), Progress Tracker and Table of Contents (automatic, numbered, collapsible, sticky).
* New: 11 more widgets in the Advanced category: Media Carousel (images and videos, coverflow, thumbnail slideshow, lightbox), Testimonial Carousel, Reviews (star ratings you type in, grid or carousel), Hotspot (click, hover or always-on tooltips), Code Highlight (JS, PHP, CSS, HTML, JSON, Bash, Python; line numbers, copy button, themes), Lottie (bundled player, Media Library or URL), Video Playlist (YouTube, Vimeo and video files, loaded on click), Gallery (grid, masonry, justified, filter buttons, lightbox) and four Facebook embeds (Button, Comments, Embed, Page; plain iframes, no SDK).
* New: Lottie `.json` files can be uploaded to the Media Library; only real Lottie animations are accepted.
* Fix: typing in the editor's widget search no longer raises JavaScript errors.

= 0.2.0 =
* New: complete rebrand. The editor, loading screens, toolbar and onboarding logos and the icon font are Refraction's own artwork (icon classes now use the `rficon-` prefix); documentation links point to this project; the kit export no longer lists removed features; the old changelog moved to docs/refraction/upstream-changelog.txt.
* New: Theme Builder. Build your site's Header and Footer with Refraction and choose where each one appears. Refraction > Theme Builder lists them with their conditions; "Add New" opens the template type dialog with Header or Footer preselected.
* New: Display Conditions in the template settings of the editor. Include or exclude the entire site, the front page, all singular pages, a post type, one page or post (with search), posts by an author or in a category/tag/custom term, child pages, archives (post type, category, tag, custom taxonomy, author, date, search results), the 404 page, and visitor rules (logged in, logged out, user role). Excludes always win, the most specific template wins, and ties go to the most recently modified template.
* New: works with classic themes (header.php and footer.php are replaced when a template matches) and block themes (the header and footer template parts are replaced). When nothing matches, your theme renders normally. Themes can opt in explicitly with `add_theme_support( 'refraction-theme-builder' )` and `refraction_theme_builder_header()` / `refraction_theme_builder_footer()`.
* Tweak: Floating Elements are now shown or hidden by the same conditions engine (rules are stored in the same place as before).
* Tweak: the editor previews a header or footer template on a blank canvas, not on a copy of your site.

= 0.1.2 =
* Fix: "Create new page" on the Refraction home screen opened the WordPress block editor; it now opens the Refraction editor.
* Fix: the editor's local template library did not open, its REST endpoint hit a PHP fatal, and inserting or saving a template crashed. Saved templates now list, insert and save locally.
* Fix: Element Manager and Tools > Website Templates (export and import a site kit as a zip) returned "not allowed" or crashed; both work again.
* Fix: a leftover "flexbox changes" dialog appeared on every editor open.
* Fix: JavaScript errors on the Settings and Tools pages (removed telemetry code) and a PHP warning for templates without an author.
* New: an "Edit with Refraction" row action in the Pages and Posts lists for every editable post, and a "Settings saved." notice.
* Fix: the release workflow failed on `npm ci` (package-lock.json was out of sync for npm 11.12.1), so no downloadable zip was published. The lock file is regenerated, npm is pinned in the workflow, and the workflow can be re-run for an existing tag and updates a release created by hand.
* New: "Check for updates" link on the Refraction row of the Plugins screen. It bypasses the cache and says plainly whether Refraction is up to date, an update is available, or why the check failed (no release, no zip asset, GitHub rate limit, GitHub unreachable).
* New: "View details" window with the GitHub release notes, and the standard "Enable auto-updates" toggle now works for Refraction.
* New: `REFRACTION_UPDATE_API_BASE` constant (and `refraction/updater/api_base` filter) to point the update check at another API host; defaults to https://api.github.com.
* Tweak: added an `Update URI` plugin header so WordPress never asks WordPress.org about a plugin named "refraction".

= 0.1.1 =
* Fix: the Refraction menu was missing from the WordPress admin sidebar. It is now a visible top-level menu (Home, Settings, Tools, Saved Templates, Floating Elements, Role Manager, System Info) that respects user capabilities; editors see Home and Saved Templates.
* New: local Refraction home screen with quick links.
* Fix: the Settings link on the Plugins screen opens the Refraction settings page.
* Tweak: removed the duplicate in-page navigation sidebar, which also carried an upgrade prompt.

= 0.1.0 =
* Initial fork of the GPL-3.0-or-later code base credited in NOTICE (upstream version 4.4.0).
* Removed the Atomic Editor.
* Removed all calls to the upstream project's servers and its upsell prompts.
* Added a self-hosted update check against GitHub releases (can be disabled with REFRACTION_DISABLE_UPDATE_CHECK).
