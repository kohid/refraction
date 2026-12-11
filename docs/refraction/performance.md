# Performance: the first screen (0.146.0)

## Animations On The First Screen

Settings > Performance > Animations On The First Screen (`refraction_first_screen_animations`, default `1`).

An element with an entrance animation used to be printed with `refraction-invisible` (`visibility: hidden`) until the
frontend script, loaded at the end of the page, animated it in. On the first screen that delays what the visitor sees
and what speed tests measure (Largest Contentful Paint: a hero heading or picture with an animation counted only once
the scripts had run).

With the setting on (`modules/first-screen`):

- the element is printed visible with `rf-intro` instead (`Element_Base`);
- a short inline script in `wp_footer` (priority 1, before the frontend scripts) sorts them while the page is read:
  on screen now gets `rf-intro-skip` (shown, never animated: the global handler skips it), the rest gets
  `refraction-invisible` and animates when scrolled to, as before;
- the body gets `rf-first-screen`: Pin Board's reveal and Dynamic Container's entrance show at once what is on screen
  when the page opens (and the Pin Board lines between those notes);
- without JavaScript nothing stays hidden;
- the editor and its preview keep the animations as set; changing the setting clears the cached element markup.

Every visitor gets the same page: there is no detection of speed-test tools (serving them something else would make
the score describe a page nobody gets, and Google's ranking uses real visitors' measurements anyway).

## Google Fonts: swap by default

`refraction_font_display` defaults to `swap` (was `auto`): text shows at once in a fallback font while a Google Font
loads. A value saved in Settings is kept.

## Already there

Settings > Performance also has: CSS Print Method (external file), Optimized Image Loading, Optimized Gutenberg Loading,
Lazy Load Background Images, Load Google Fonts Locally; Features (experiments) has Inline Font Icons and Optimized
Markup.

Check: `node scripts/check-first-screen.mjs --site DIR --port N`.

## Page size: fewer nodes (0.178.1)

Measured on a page with every widget at its defaults (`scripts/check-dom-size.mjs`): widgets drew 4,016 nodes, now
3,246; the page went from 5,160 to 4,390. On the live Lets Clean It home page (about 1,450 nodes) the wrapper and
icon changes save roughly 100.

- **No inner wrapper on Refraction's own widgets.** With optimized markup on (the default), a widget from a module
  (`Refraction\Modules\...`) no longer draws `<div class="refraction-widget-container">` inside its element
  (`Widget_Base::has_widget_inner_wrapper()`), as the core widgets already did. Its Advanced padding, background and
  border go on the element itself (the `common-optimized` stack). A widget that needs the wrapper overrides the method.
  The version change clears the CSS files and the cached element markup, so saved pages get the new selectors.
  Scripts and styles that look for the wrapper accept both (`:scope > .rf-x, :scope > .refraction-widget-container > .rf-x`).
- **Country field: the list is built when it first opens.** It held about 250 countries with a flag picture each
  (750 nodes) from page load; the real select (250 options) is all that is drawn until a visitor opens it.
- **Phosphor icons without the `<g>` wrapper.** The icon data wraps every body in `<g fill="currentColor">`; the
  renderers (PHP and the editor's `icon-svg-bodies.js`) put the fill on the `<svg>` instead.
- **Device mode read once per width.** `refractionFrontend.getCurrentDeviceMode()` read a computed style (which makes
  the browser recalculate styles) every time a handler asked, between DOM changes; it is kept until the window width
  changes.

Looked at and kept: Flatpickr builds its calendar (70 to 270 nodes) when a date box is set up, because the friendly
date box is part of that set-up; Dynamic Tabs' fill, arrow and timer spans and Ring Diagram's arrows are switched by
CSS classes in the editor without redrawing, so they stay in the markup.
