# Content Text widget (0.186.0-ui.3)

Owner's request: a text widget that keeps the page's elements down. It starts with a **Heading** and a **Description**;
**Add element** asks which element to add: **Sub Heading**, **Description**, **Text Editor**, **Icon List** (or another
**Heading**). The elements are rows of one repeater, so they can be dragged into any order.

Files: `modules/content-text/` (module, `widgets/content-text.php`, `assets/js/editor.js` for the Add element menu,
`assets/scss/frontend.scss`, `assets/scss/editor.scss`). Check: `scripts/check-content-text.mjs`.

## Fewer elements

The widget has no inner wrapper (`has_widget_inner_wrapper()` false) and each element is printed straight into it, one
element each: `<h2>`, `<h4>`, `<p>`, `<div>` (rich text), `<ul>` (one `<li>` per line). Two Heading widgets and a Text
Editor are three widget wrappers plus their contents; here they are one widget.

## Settings

| Tab | Section | Settings |
| --- | --- | --- |
| Content | Content | Elements (repeater): Element (type), Text, HTML Tag (Auto: Heading H2, Sub Heading H4), Link, List items (one per line), Icon, Space above (per screen size) |
| Content | Layout | Alignment, Space between elements (14 / 12 / 10 px), Text width |
| Style | Heading, Sub Heading | the Heading widget's Style settings (shared part `hd`, `sh`; Alignment is Layout's) |
| Style | Description, Text Editor | the Text Editor widget's Style settings (shared part `ds`, `tx`) |
| Style | Icon List | Space between items, Icon colour, size, space after it, position, Text colour and typography |

Each element carries its part's class (`rf-part-hd`...), so the core widgets' selectors aim at it (`root` in
`Part_Controls`, see `shared-parts.md`). The editor renders the widget on the server (no `content_template`), so Edit
Mode shows exactly the site's markup; style settings apply live.

## Phones

Every element is a block that wraps; the gap gets smaller on tablet and phone; list lines wrap beside their icon.
Checked at 390 px (no horizontal overflow).

## Content widget (0.190.0)

Owner's request: a widget to reduce the page's DOM, empty until you choose its elements, with a **Select** (Heading,
Paragraph, Icon List) and an **Add Content** button, used again and again.

`widgets/content-blocks.php`, `Content_Blocks extends Content_Text` (widget name `content-blocks`, title Content):
the same output (each element straight into the widget, no inner wrapper; `rf-ctx-*` classes, shared parts `hd`, `ds`)
with fewer types (`types()`: heading, description shown as **Paragraph**, list), an empty start (`blocks_args()`), and
the picker before the list (`before_blocks()`): `cb_pick` (SELECT, `rf-cb-pick`) and `cb_add` (BUTTON, event
`refraction:contentBlocksAdd`, `rf-cb-add`), side by side (editor.scss). `assets/js/editor.js` hears the event and runs
`document/repeater/insert` with the chosen element's starting words (so it can be undone); the choice stays, so a
second press adds another; with nothing chosen it opens the Select. The list's own Add button is hidden
(`rf-cb-blocks`). Style: Heading, Paragraph (the core Text Editor's settings), Icon List.

Empty: in the editor a dashed box says what to do (`.rf-cb-empty`, editor and preview only); on the site the widget
prints nothing, so Refraction leaves its wrapper out too (zero elements).

Content Text's hooks for this: `types()`, `type_labels()` (both `static::`), `before_blocks()`, `blocks_args()`,
`register_style_controls()` / `register_list_style()` protected. Check: `scripts/check-content-blocks.mjs` (site,
phone, Edit Mode, the picker, adding each kind, Style sections); the saved-page `text` preset has one too.
