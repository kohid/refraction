# Shared parts: a widget's button, heading, text and container are the core widgets

Owner's rule (0.152.0-foundation.6): every widget that has a button gives it the Button widget's settings, on the Content, Style and Advanced tabs; the same for headings (the Heading widget), descriptions and texts (the Text Editor widget) and boxes (the Container). When a core widget gets a new feature or a fix, every widget using it gets it too, with no change to them.

## How it works

`includes/widgets/parts/`:

- `Part_Controls::add( $widget, $core, $prefix, $sections, $args )` reads the core widget's registered controls at run time (its own stack: its code and every module's hooks on it) and adds the chosen sections to the widget under a prefix: same types, options, defaults, per-device copies, Normal / Hover tabs and popovers. Ids, conditions, tabs and parents are prefixed; selectors are scoped to the part (`{{WRAPPER}}` becomes `{{WRAPPER}} .rf-part-<prefix>`); a class the core widget puts on its wrapper (`prefix_class`) goes on the part's wrapper. `exclude` leaves settings out (a slide's own text and link), `defaults` changes starting values, `global_defaults => false` drops the kit's global colors and fonts as starting values (a global wins over the part's own setting until cleared), `condition` shows the sections only when needed, `root` (the core widget's root class) is for a part printed without its wrapper, the element carrying the part's class itself (Content Text).
- `Part_Render::html()` / `print()` draws the part with the core widget's own markup: a hidden instance of the core widget gets the part's settings without the prefix (plus `override`, such as a slide's own text and link) and renders inside `<div class="rf-part rf-part--<core> rf-part-<prefix>">`, so the CSS the scoped selectors write styles it exactly like the core widget. The core widget needs a public `render_part()` (the Button has it).
- `Controls_Stack::migrate_settings()` renames saved settings on load (editor and site read the element through it); `Pro_Widget::settings_renames()` and `button_style_renames( old, new )` map a widget's old button style settings to the part's names, so saved pages keep their look.
- Pro widgets: `button_part( $prefix, $text, [ 'which' => 'content' | 'style', 'label', 'exclude', 'defaults', 'condition' ] )` and `render_button_part( $settings, $prefix, $classes, $override )`. Add `Part_Controls::style_depends( 'button' )` to the widget's style dependencies.

Never write a button's, heading's or text's controls by hand again: use a part, so it keeps up with the core widget.

## Done

| Widget | Part | Notes |
| --- | --- | --- |
| Call to Action | `btn` (Content + Style) | old `button_*` style settings migrated |
| Flip Box | `btn` | back side's button; old styles migrated |
| Price Table | `btn` | footer's button; old styles migrated |
| Records Table | `tbtn`, `xbtn` (style only) | toolbar and pager buttons are `<button>`s with the Button's classes inside the part wrapper (`display: contents`); `global_defaults => false` keeps the table's look until set |
| Content Text | `hd`, `sh` (Heading), `ds`, `tx` (Text Editor), `li` (Icon List: Layout, Apply Link On, List, Icon, Text) | printed without the part wrapper: `root` aims the selectors at the element itself (0.186.0-ui.3); the Icon List part's `<ul>` carries `rf-part-li` and the classes of its content settings (0.192.0) |
| Content Text, Image Or Icon (0.223.0) | `im` (Image: content, style, Shape Mask, Deco Blob, Caption), `ic` (Icon: content, style) | `selectors` gives Width to the part's box (a share of the widget), `hover_with` starts the hover settings from the whole widget; `refraction/widgets/part_attributes` hands the mask and blob to `organic-fx` |
| Slides | `btn`, `btn2` | each slide keeps its own texts and links; type, size, icon and every style setting shared; old styles migrated |

## Still to convert (by phase)

Buttons (Button widget):

- Form Builder buttons (`modules/form-builder/classes/form-buttons.php`: Submit, Steps Back / Next / Submit, Repeater Add / Remove) are a hand-made copy of the Button's settings: replace with parts and migrate.
- Image Box, Icon Box (their buttons), Phone Showcase (`button_html`), Login, Search Form, Off-Canvas and Sidebar Panel triggers, Event Button and event fields, Link in Bio, Floating Bars and Contact Buttons (keep their special floating looks as extra settings), Share Buttons and Facebook Button (keep their network looks), Gallery filters and Blockquote's tweet button (buttons in a row: style part only), Mega Menu / Nav Menu toggles.

Headings (Heading widget, a `render_part()` to add): Call to Action, Flip Box, Price Table, Slides, Price List, Testimonial, Counter, Alert, Accordion / Toggle titles, Posts and archive titles, Phone Showcase, Pin Board, Table of Contents, Image Box, Icon Box, and the widgets with "Title" sections in `widget-settings-map.md`.

Descriptions and texts (Text Editor widget): the "Description" / "Text" style sections in `widget-settings-map.md` (about a hundred widgets): typography, color, columns, drop cap, Text Display effects.

Containers (Container element): widgets whose boxes have their own background, border, radius, padding and shadow (`box_style()`, `Box_Style`): give them the Container's Style settings as a part (the Container is an element, not a widget: Part_Controls reads its stack the same way).

Each phase: convert, migrate the old settings (`settings_renames()`), check the panel, Edit Mode and the site at desktop and phone width (`scripts/check-button-parts.mjs`), regenerate `widget-settings-map.md`.

## Parts drawn by a script's markup (0.172.0)

Records widgets draw their buttons on the server again when a script asks for a record (no widget at hand):
`Records_View::part_button()` renders the real Button through `Part_Render::markup()` (the part's settings without the
prefix; the markup-changing ones, `Records_View::PART_MARKUP`, travel in the widget's signed config via `part_looks()`)
and turns the Button's `<a role="button">` into a `<button>`. So every part keeps the Button's icon, size, type and
hover animation. Record Status's status buttons are one part (`stbtn`), each status's color its starting look and the
status's own icon its icon; Confirm Booking and Edit (`cbtn`, `ebtn`, `vbtn`, `xbtn`), Mark as (`sbtn`) and the
Records Table (`tbtn`, `xbtn`) the same.

- A part that leaves a Button setting out (`exclude`, e.g. `text`) also drops the conditions that ask about it, or a
  setting such as Icon Position (condition `text!` => '') would never apply.
- `global_defaults` false removes only the kit default: an empty `global` array would reach the editor as `[]` and
  replace the color control's own `{ active: true }`, taking the globe away.

## Small parts: `Part_Style` (0.204.0)

Arrows, dots, badges, rows and calendars are no core widget, so `Part_Controls` does not fit them. `Includes\Widgets\Parts\Part_Style::add( $widget, $prefix, $selector, $what, $options )` gives them the same settings everywhere: font, color, background, border, corners, shadow, padding, with Hover colors on request. New widgets use it directly. For the parts existing widgets lacked, `modules/part-styles/classes/parts.php` is the one list (widget, Style section, part, what is missing); the module adds them to that section. Checks: `scripts/audit-widget-styling.mjs` (what is missing) and `scripts/check-part-styles.mjs` (what is listed works).

## Per screen size (0.215.0)

`Includes\Widgets\Parts\Per_Device` gives `device_args` for `add_responsive_control()`: `choice( $options )` for a SELECT (smaller screens start with "As on the larger screen", and a "None" that is an empty value becomes `none` there) and `toggle()` for a switch (As on the larger screen, On, Off: `''`, `yes`, `no`). The desktop control and saved pages stay as they are. `any( $settings, 'dots' )` says whether a switch is on for any size, to print its markup.

A part's settings per screen size come from the core widget (`Part_Controls::source()`, kept per duplication mode). Check: `scripts/check-per-device-settings.mjs`.
