---
name: refraction-design
description: Use when designing, building, restyling, reviewing or auditing anything made with Refraction (the WordPress page builder) - a page, homepage, hero, section, header, footer, popup, post or archive template, form, booking, event, dashboard, profile or store page - or when answering a site's waiting Ask Claude requests, or when a Refraction design looks plain, templated, crowded, or broken on a phone or in Edit Mode.
---

# Refraction design

One command for all design work in Refraction. **Look, decide, build with real widgets, look again.** A design is
finished when you have seen it at every width, not when `save_draft` answers.

`/refraction-design <what you want>`: the words after it decide the job.

| The request | Job |
|---|---|
| "create", "build", "new", "like this reference" | **Build**: all steps |
| "improve", "redesign", "change", "fix", a page that exists | **Change**: start with `copy_page`, then all steps |
| "review", "audit", "check", "why does it look..." | **Audit**: steps 1, 2 and 6, then report. Change nothing unless asked |
| "requests", "what is waiting" | **Requests**: `list_requests`, `get_request`, all steps, `answer_request` |

## Before the first step

The work goes through the site's Refraction MCP server (`get_site`, `save_draft`...). No such tools here? In the
Refraction repository use `node scripts/claude/refraction-mcp.mjs tools`. Elsewhere tell the person how to connect
([references/connect.md](references/connect.md)) and stop: never write HTML in its place.

## Steps

1. **Read the site.** `get_site` (colors, fonts, add-ons, WooCommerce, business details), `get_format` once (the
   format, every showpiece with its settings, section recipes), `list_content` for what is really there. For a page
   that exists: `get_page` with `view: "outline"`, and open it in a browser.
2. **Read the part for what you are making** in [references/what-to-build.md](references/what-to-build.md), and
   [references/craft.md](references/craft.md). For a hero or a whole page look at three or more real sites of that
   kind first, and take structure from them, never their words or pictures.
3. **Write the plan before any JSON**, and show it to the person in this shape:
   - Idea: one sentence that fits only this subject.
   - Palette: ink, paper, accent, tint, **each with the global color it is** (`primary`, `e5e9c34`...). Type: the site's
     fonts and the sizes. A color or font the site does not have yet: list it for the person to add in Site Settings
     (no tool can), and use its plain value until then.
   - Sections in order, each with its job **and its layout**. Two neighbours never share a layout.
   - Signature moment: one, and why it belongs to this subject.
   - Widgets: one line per section, `job: widget chosen (the one or two it was compared with)`, from `list_widgets` with
     `for` = what you are making. A basic heading, text, icon box or picture in that line says why none of them does it.
   - Effects: one line per kind (background, entrance, scroll, pointer, shape, floating) with the section it is in, or "none"
     and why. `get_site` > `site_effects` has the cursor, page transition and skeletons: ask the owner for one that is off.
   - Unknown facts: the `[bracketed]` placeholders.
4. **Build.** `get_widget_controls` for every widget before using it; `save_draft`. Fix everything in `dropped` and
   `ignored_settings` before going on: a setting named there did not happen. Then read `widget_use` in the same answer:
   change what `better` names, and try what `effects_unused` offers, wherever it reads better with the real content.
5. **Look.** `node <this skill>/scripts/look.mjs "<preview link>" --out <folder>` (needs Playwright; without it open
   the link in any browser tool at 1440, 1024, 768 and 390 wide). Open every picture it saves. Fix what it lists and what
   you see with `edit_draft`, then look again. At least two rounds.
6. **Judge** with the checklist in craft.md. Then `open_editor` and see that it also shows in Edit Mode.
7. **Hand over.** The preview link, the idea in one sentence, the placeholders to fill, what you could not check.
   `propose_to_page` when it belongs to a page that exists. Publishing, display conditions and the front page are
   the person's to do: say where (Refraction > Theme Builder, Store Builder, Settings > Reading).

## Rules that decide most results

- **Working things, not pictures of them.** A form, calendar, product, map, menu or dashboard in the design is the
  widget itself. A screenshot of one is a fault, also on a page that only advertises it.
- **Real or bracketed.** Prices, numbers, names, reviews, awards, addresses come from the site or the person.
  Anything else is `[Price]`. Samples say they are samples.
- **Rich, and nothing lost.** A redesign keeps every fact, item and link of the old page.
- **One signature moment.** The rest stays quiet. No element carries two effects.
- **The phone is designed, not shrunk**: `_tablet` and `_mobile` values for every row, size and padding. The site's own
  screen sizes are in `get_site` > `breakpoints`; each name there is a suffix (`padding_phone_lg`).
- **Use the site's own system**, so that a change in Site Settings changes the page: every repeated color through
  `__globals__`, no `font_family` unless the person asked for another font, business details through
  `__dynamic__`, products and posts through their widgets. From 0.226.0 the server ties equal colors and fonts to the
  site's when it saves: `site_style` in its answer names the ones that are not the site's, so correct those or list them;
  `get_site` > `site_settings` is the look already in force.
- **Light.** The fewest elements that give the design: one widget that holds the whole group before several (see
  "Light pages" in craft.md), no container around one thing. Aim under 1,400 elements on a page; look.mjs counts.
- **Plain words.** Sentence case, no label above every heading, no arrows typed in buttons, a button says what it does.

## Common mistakes

| What happens | Do this |
|---|---|
| The hero is a heading, a line and two buttons on a gradient | Return to step 2: pick one of the hero layouts and show the subject itself |
| Only headings, texts, icon boxes and plain buttons, though there are 190 widgets | `widget_use` > `better` says which of ours does the same job; `list_widgets` with `for` has them by job |
| Every section is a heading with three cards | Change the layout, not the colors: see "Layouts" in craft.md |
| "Saved" is taken as "done" | Step 5. Empty bands, wraps and dead colors only show in the picture |
| The full-page picture shows gaps | Reveals and pinned sections wait for the scroll; look.mjs scrolls first, and saves the start, middle and end of each pinned one |
| A setting has no effect | It is in `ignored_settings`, or its switch is missing (`background_background`, `typography_typography`, `border_border`) |
| A whole page is sent again for one change | `edit_draft` with the element's id |
| A widget is not in `list_widgets` | Its add-on is off, or it only works in its own template: save the draft, then `list_widgets` with its id |

More that was learned the hard way: [references/pitfalls.md](references/pitfalls.md).
