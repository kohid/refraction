# Ask Claude

A panel opened from the **WordPress admin bar** (**Ask Claude**, on the site's pages and in wp-admin; since 0.152.5, it was in the editor before) that builds with Refraction's own widgets from a prompt: a **whole page**, a **new section** (after a chosen section, or at the end), or a **new version of a chosen section** (**Change a section**). What Claude builds is saved to the page as ordinary, editable elements. Added in 0.19.0; module `modules/ask-claude`.

## The Claude screen (0.226.0)

Refraction > Claude (`refraction-claude`, needs `edit_posts`; `&post=ID` opens that page; the tab is kept in the address).

- **Build**: the same composer as the panel (`composer.js`), with a page picker, and the look of the site beside it.
- **Requests**: every request on pages the person may edit (`GET ask-claude/jobs/all`), with Insert, View, Use again, Undo.
- **Connect**: administrators who may create users press once (`POST ask-claude/connect`): a user with the role
  `refraction_claude_builder` (the first one there is, else `claude-code`) gets an Application Password. It is shown
  once, in the command to run, and never stored readable. WordPress allows Application Passwords only over https.
- **Settings**: how closely results follow Site Settings, and the API key (encrypted, never sent to the browser).

**Undo**: `Page_Rest::put()` keeps `_refraction_ask_undo` = the revision before the result and a mark of the page after it.
Undo is offered only while the page is unchanged since. **Use again** (`GET jobs/ID/again`) fills the composer.

**Following Site Settings** (`classes/site-style.php`, option read by `Key_Store::follow()`): every result, from the
panel, Claude Code or MCP, passes it when saved. `link` (default): a color or font equal to a global becomes a
reference to it. `strict`: close colors become the site's too, and fonts the site does not have are left out. `off`.
Answers carry `site_style`: what was linked, and the colors and fonts that are not the site's. `get_site` has
`site_settings` (`classes/site-report.php`): the look in force, and the level.

Check: `scripts/check-claude-screen.mjs`, with `check-ask-claude.mjs` for the panel and `check-mcp.mjs` for MCP.

## Building from a document (0.152.6)

**Attach a document** (under the description; or drop a file on its box) takes a Word file (.docx; from Google Docs: File > Download > Microsoft Word), Markdown or text, up to 20 MB. `Classes\Document_Import` (`POST ask-claude/document`, people who may upload files) turns it into text Claude reads well, with `Classes\Docx_Reader` for Word: headings as `#`, list items as `-`, bold as `**`, tables as `| rows |`, content controls read through. Its pictures (PNG, JPEG, GIF, WebP; up to 20, 10 MB each) go into the media library with their description from the document as title and alt text, and are marked where they were: `[Picture: media id 123 - A clean kitchen]`. The panel shows the file, its length and how many pictures were added, and sends the text after the person's own words (or after "Build this from the attached document." when they wrote none) under `CONTENT DOCUMENT`, which tells Claude to keep its wording, sections and order, invent no other copy, and use each picture in its place. The description and the document together must fit the 60,000-character limit; the panel says so before sending. The XML is read with `LIBXML_NONET`, the document part is limited to 15 MB, and paths that leave the archive are refused.

## The interface theme (0.152.6)

The panel follows the person's Refraction interface theme (Settings > Theme) on the site and in wp-admin: the module loads `assets/ui-theme/ui-themes.css` and the admin bar script sets `data-refraction-theme` on the panel's host (not on the page, so the site keeps its look), and `assets/scss/editor.scss` maps the theme's `--rf-*` tokens onto the panel's colors. Its menus open inside the host so they take the theme too. Automatic sets nothing (the light look). The panel's type is its own: an ID-scoped rule keeps the site's or kit's fonts, heading sizes and letter spacing out of it.

## What Claude works on (0.152.5)

The panel starts with **What should Claude do?**:

- **Edit this page** (on a page the person may edit with Refraction): changes the live page. Before each change a WordPress revision of the page is saved (with its Refraction content, `modules/history/revisions-manager.php`), so **Revisions** bring the old version back. When the panel is open on that very page, **Reload to see it** shows the result.
- **Make a draft**: copies this page as a draft (its Refraction content, page settings and template) and changes the copy; the live page stays as it is. The panel shows the draft's **Preview** and **Edit with Refraction** links.
- **Create a new page** (the only choice in wp-admin and on pages that are not Refraction pages): a new draft page, with an optional title, for Claude to build.

**Change a section** and **Add a section** pick a section from the page's top-level sections, named by their first heading (`Section 2: Our services`); a new section goes after the chosen one, else at the end. Every result is put into the page on the server (`Classes\Page_Rest`: `ask-claude/page`, `ask-claude/workspace`, `ask-claude/apply`), checked again by `Layout_Sanitizer` there; a widget answer for a section is wrapped in a container of its own, and every element gets an id.

Tests: `php scripts/test-ask-claude.php` (layout checker, sending turns back, reading pasted chat answers), browser check `node scripts/check-ask-claude.mjs --site DIR --port N` (against a fake Anthropic API in `scripts/fixtures/fake-anthropic.mjs`, so it costs nothing).

## Two ways to reach Claude

The panel's first switch picks one of three (remembered per browser; a site with a key starts on API key, otherwise on Claude Code):

- **Claude Code** (on the person's Claude Pro or Max plan, like Sprint Illustrations' piece requests): see the next section.

- **API key**: the site calls Anthropic's API with its own key and builds in one step. Paid as API credit on console.anthropic.com, which a Claude.ai plan does not include.
- **Claude.ai chat**: for people with a Claude.ai Pro or Max plan and no API credit. **Copy prompt for Claude.ai** puts one self-contained prompt on the clipboard (or saves `refraction-prompt.txt` when the browser has no clipboard access): the task, the description, the page or selected element as JSON, the widget catalog, **every control** of the container and of each widget (the settings every widget shares are listed once), the library images (id, title, alt), the site styles and the answer format (one `json` code block with `elements` and `summary`). About 30,000 tokens for a full page brief, which counts against the plan's usage. The person pastes it into a new chat (attaching reference images there), then pastes Claude's reply into **Claude's answer** and presses **Insert into the page**. The REST route `chat-import` finds the JSON (the longest `json` block, or the text from the first bracket to the last; an answer cut off halfway is refused with a message) and checks it with the same `Layout_Sanitizer` as the API mode. **The site calls nobody in this mode**, it needs no key and no PHP 8.1 (the SDK is not loaded), and there is no hourly limit. Prompts are built by `Classes\Prompt_Builder`, shared with the API mode.

## Claude Code

No API key or credit: the request waits on the site and a Claude Code session (claude.ai/code, the desktop app or the CLI, all included in Claude Pro and Max) builds it.

1. **Send to Claude Code** queues the request (`POST refraction/v1/ask-claude/jobs`: the description, mode, page or selected element as JSON, site styles switch and, for "Change selected", the element's id). Stored as the private post type `refraction_ai_job` (author = who asked, parent = the page, meta `_refraction_job`); at most 5 waiting per person and 20 an hour.
2. The session runs `/ask-claude-watch` (`.claude/commands/ask-claude-watch.md`), which keeps a Monitor on `node scripts/claude/ask-claude-queue.mjs watch`. Every 5 s the watcher calls `POST …/jobs/watch`: that beats the heartbeat (option `refraction_ask_claude_watcher`; the panel shows "Claude Code is watching" while it is under 30 s old), puts requests stuck in "building" for 30 minutes back in the queue, and lists what waits; the script prints one JSON line per newly waiting request.
3. For each one the session runs `start <id>` (the panel shows "Claude is building"), `brief <id>` (`GET …/jobs/<id>/brief`: the same self-contained prompt as the Claude.ai chat mode, built for that page), writes the answer to a file and sends it with `result <id> --file F`. The answer is read and checked by `Layout_Sanitizer` before it is stored; when nothing usable is left (or not exactly one element for "Change selected") it is refused with the reason and the request stays open, so the session fixes it and resends. `decline <id> --note …` explains what can not be built.
   Before sending, the session looks at its answer: `preview <id> --file F [--shots DIR]` (`POST …/jobs/<id>/preview`) checks the answer like a result, saves it into a hidden draft copy of the page (the whole page, the page plus the new section, or the page with the selected element replaced; the page's template and background are copied) and returns a secret preview link (`Draft_Preview`); `--shots` saves full-page screenshots at 1440px and 390px after scrolling through, and reports a page wider than the phone. The person's page is never touched. The draft is deleted when the result or a decline is sent, or the request is removed. The workflow (`.claude/commands/ask-claude-watch.md`) asks for at least two rounds of preview and review before the result.
4. **The result goes on the page by itself (0.152.7).** When `result` is accepted, `Queue_Rest::put_on_page()` saves it into the page the request was made for, through `Page_Rest::put()` (the same code as the panel's Put it on the page: checked again, a revision first, "Whole page" replaces the page, "Add a section" goes after the chosen section, "Change a section" replaces it). It runs as the person who asked (`wp_set_current_user` to the request's author, only while they can edit that page): the Claude Code account itself never edits anyone's page. "Edit this page" therefore edits the live page; "Make a draft" and "Create a new page" edit that draft. No extra draft is made. The request becomes **applied** and the script prints it; the panel (polling every 5 s while open) shows **On the page** with Claude's summary, **View the page** and **Clear**, and reads the page again so "Reload to see it" appears. When it can not go on the page (the section to change is gone, the person may no longer edit it) it stays **Ready** with **Put it on the page** and **Discard**, and a ready result may be sent again. MCP proposals are never put on a page by themselves. A waiting request can be cancelled; a declined one shows the note.

The rules (states queued → building → ready → applied, declined; requeue after 30 minutes; the 30 s watching window) are pure in `Classes\Job_Rules`; storage is `Classes\Job_Queue`, the routes `Classes\Queue_Rest`.

**Set up** (an administrator; the panel shows the same steps while nobody watches): create a user with the role **Claude Code builder (Refraction)** (`refraction_claude_builder`: only `read` and `refraction_claude_build`, so its Application Password can't do anything else), add an Application Password to it, and start Claude Code on this repository with `REFRACTION_REST_URL` (the site, https), `REFRACTION_REST_USER` and `REFRACTION_REST_PASSWORD`. In a Claude Code cloud environment, allow the site's host in the network policy (or let the proxy add the credential, in which case the user and password can be left out). Then type `/ask-claude-watch`. Administrators can also watch with their own Application Password.

## Design guide (0.64.0)

`classes/design-guide.php` (`Design_Guide`) is added to every prompt (API key, Claude.ai chat, Claude Code brief, MCP `get_format`) after the content rules:

- **DESIGN DIRECTION**: decide the page's idea and mood first; a palette of ink, paper, accent and tint; a type scale with numbers (hero 64-88px, phone 38-42); an 8px spacing rhythm with section paddings; varied section shapes; one signature moment; restrained motion; user-friendly rules (one main action, 48px buttons, tappable contact links); icons and phone rules.
- **SIGNATURE FEATURES**: what makes Refraction pages stand out, with the exact settings: text reveals, two-tone headings, animated headlines, marquee bands, parallax presets and mouse tilt, sticky columns, magnetic buttons and cursor labels, scroll doors, gradient and slideshow backgrounds, shape dividers, bento grids, and the experience widgets.
- **SECTION RECIPES**: thirteen sections as element JSON (moving pictures hero (Scroll Gallery), pictures that open (Accordion Panels), picture that fills the screen (`rf_grow`), floating gallery hero, typographic index, image stack (the Image Stack widget, a container per picture), ring carousel (the Ring Carousel widget, a container per point), scroll door, split hero, marquee band, bento, sticky story, closing call). `scripts/check-ask-claude.mjs` runs each one through the `Layout_Sanitizer` and fails if any setting or value would be left out.
- **Retired settings**: a section marked `rf_retired` (the Image widget's old Card stack, replaced by Image Stack in 0.152.0) is kept so pages that use it keep working, and the sanitizer still accepts its settings when an existing element is changed; but it is never listed to Claude (`Prompt_Builder::retired_sections()`, so neither `get_widget_controls` nor the brief offers it), and the settings map marks it retired.
- **REVIEW BEFORE ANSWERING**: a seven-point checklist (specific to the subject, hierarchy, one signature moment, rhythm, phones, contrast, no invented facts).

The sanitizer also reports the settings it leaves out (`ignored_settings`: unknown names, or `name (value)` when the value does not fit) to Claude, in the `preview`, `result` and MCP `save_draft` answers. The person's panel still lists only left-out widgets. Box and text shadows and visual-choice controls (shape dividers) are now accepted; before 0.64.0 they were always dropped.

## Page settings (0.65.0)

A whole-page answer may hold `"page_settings": {...}` next to `"elements"`. Only the settings `Widget_Specs::page_controls()` allows are kept (the page template, pages side by side `rf_hp`, the loading screen `rf_loader`, the background, page scrolling `rf_page_scroll`, Live Background `rf_live`, floating shapes and text `rf_fs` / `rf_ft`, margin and padding, and on templates the header's `rf_header_` and the popup's `rp_` settings), each cleaned like an element setting; anything else is named back to Claude as `page: <name>`. The chat prompt and the Claude Code brief list them in a PAGE SETTINGS part (whole-page requests only); MCP `get_format` lists those of the front page, and `save_draft` and `propose_to_page` take `page_settings`. Insert in the editor applies them to the document in the same undo step as the elements. The API-key mode does not set page settings yet.

## MCP server

Refraction is also an MCP server (Model Context Protocol, Streamable HTTP, stateless JSON) at `/wp-json/refraction/v1/mcp` (or `/?rest_route=/refraction/v1/mcp`), so Claude Code can work on the site directly instead of answering in one go: read the widgets and pages, build a **draft page**, open its preview in a browser, compare it with a reference and save again until it matches. `Classes\Mcp_Server` (transport and JSON-RPC), `Classes\Mcp_Protocol` (versions and headers) and `Classes\Mcp_Tools` (the tools).

**Protocol (0.216.0)**: both generations of MCP. A client of 2026-07-28 sends its version with every request (`_meta` and the headers `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`, which must agree with the body) and may ask `server/discover`; its answers carry `resultType`, and lists say how long they may be kept (`ttlMs`, `cacheScope`). Older clients shake hands with `initialize` (2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05). Notifications get 202, GET gets 405, an unknown version or header mismatch 400, and a request from a web page of another origin 403. Every tool has a title and says whether it only reads, can replace something, or goes to another site.

| Tool | Does |
| --- | --- |
| `get_format`, `get_site`, `list_widgets`, `get_widget_controls` | the element format and content rules, version, global colors and fonts, the site's real screen sizes (`breakpoints`), the business details from Site Settings (`business`), the widget catalog, and compact settings of chosen widgets (`*` = has tablet/mobile copies; `[tablet and mobile: ...]` when those take other values, such as `no`). With the `id` of a page or template: its own page settings and the widgets that work there (0.216.0) |
| `list_media`, `upload_media` | library files (images, video, .glb, PDF) with ids; add a file from a URL or base64 (normal upload checks) |
| `list_pages`, `list_templates`, `get_page` | pages; templates with their display conditions (0.216.0); one of them with its status, template, page settings and elements. `view: "outline"` gives only id, kind, name and first words of each element, `element` only that element |
| `list_content` | (0.222.0) what widgets show by id: without `kind` the kinds there are (post types visitors can open, their categories and tags, `menu`), with `kind` the entries by name, 50 a page (`Classes\Site_Content`). Bookings, answers, orders and the waiting list are not viewable post types, so they are never a kind; another person's drafts are not listed |
| `save_draft` | creates or replaces a draft page made through MCP (never publishes, never touches other pages), checked by `Layout_Sanitizer`; returns a **secret preview link** (`?page_id=ID&rf_preview=KEY`, `Classes\Draft_Preview`: works without login, renewed on every save, noindex, no-store) and what was left out |
| `copy_page` | (0.216.0) a draft copy of a page or template with all it has; the original is not touched |
| `edit_draft` | (0.216.0) changes parts of an MCP draft: `set` (with `unset`), `replace`, `insert`, `move`, `remove`, by element id, all or none (`Classes\Element_Tree`) |
| `propose_to_page` | offers elements, or a draft by its id (0.216.0), to an existing page as a ready request in that page's Ask Claude panel (Claude Code), for whoever edits the page to insert |
| `list_requests`, `get_request`, `answer_request`, `decline_request` | the Claude Code queue |
| `open_editor` | (0.176.0) a link that opens a post in the page builder's **Edit Mode** in a browser (`Classes\Editor_Login`): `<home>/?rf_editor_login=TOKEN` (0.195.0; before, `wp-login.php?rf_editor_login=`, which login-page plugins redirect away, so the browser landed signed out on their sign-in page; old links still work where wp-login.php is not moved, handled on `init` priority 1 and `login_init`) signs that browser in as the MCP account (`wp_set_auth_cookie`, session cookie) and redirects to the editor. Single use, 2 minutes, bound to that user and post, only a hash of the token is stored (transient). A Refraction page the account may not edit opens as a **study copy**: a private draft owned by the account (`_refraction_study_of`, one per page, its `_refraction_*` meta and template copied fresh from the page on every call, `_refraction_css` left to regenerate); the page itself is never changed. Turn it off with `add_filter( 'refraction/ask_claude/editor_login', '__return_false' )`. Why: an Application Password works only for REST, so a browser driven by Claude could never open the editor |

It runs as the user of the Application Password. The **Claude Code builder (Refraction)** role now also holds `edit_pages` (its own drafts), `edit_posts` (0.176.0: the editor's own REST endpoints ask for it, see lessons) and `upload_files`, still no publishing and no other people's pages. Media settings now accept the file types a control asks for (a .glb for the 3D Build Scene, video for the Scroll Sequence), not only images. `upload_media` with a `url` is the only outbound request, made when the connected client asks for it.

**Templates (0.216.0)**: the widgets only templates have are kept in the kinds of template the page builder offers them in, and `get_widget_controls` describes them (0.218.0). `save_draft` with `type` (header, footer, single, archive, search-results, error-404, popup, loop-item, section, container) makes a draft template. Its preview link shows only the template (`Draft_Preview`, through the filter `refraction/template_library/show_on_frontend`). Display conditions are read, never set: the person publishes the template and chooses where it shows.

**What is on, and ids with names (0.222.0)**: `get_site` also gives `addons` (each with `on`, and `needs` when it waits for a plugin), `woocommerce` and `template_types`. With WooCommerce `save_draft` also takes `product-archive`, `product`, `cart`, `checkout`, `purchase-summary` and `my-account`. A choice that is an id is listed as `12=Summer card` (`Layout_Sanitizer::option_words()`); `12` and `12=Summer card` are both accepted. Choices that do not exist are named in `ignored_settings`. A plugin adds lines about its own widgets to the design guide with the filter `refraction/ask_claude/design_notes`.

**Widgets and effects by job (0.229.0)**: `list_widgets` takes `for` (page, form, event, dashboard, profile, store, header, footer, post) and answers first with the jobs of that kind, the widgets for each and the effects that suit it (`Classes\Widget_Picks`; the same text stands before the catalog in Ask Claude's prompts). "(inside)" marks a widget that works only in a draft of its own kind. `save_draft` and `edit_draft` answer with `widget_use`: `own`, `basic`, `better`, `not_used`, `effects`, `effects_unused`. It is advice; nothing is refused. `save_draft` also takes `rfb-form`, `dashboard` and `user-profile` where their add-on is on, and `get_site` has `site_effects` (cursor, page transition, skeletons: read only). A new widget is added to `Widget_Picks::NEEDS`; `check-mcp-pro.mjs` (Refraction Pro) fails when a name there does not exist.

**Read and saved again unchanged (0.216.0)**: `Layout_Sanitizer` now keeps what the page builder saves and the settings list does not show: element ids (when asked: MCP and page mode), names in Structure (`_title`), hidden settings of the page builder itself (`KEEP_HIDDEN`), device copies, move/rotate/scale popovers, older gap values, links to other pages and other safe dynamic tags (`TAGS`). Raw code, shortcodes and unknown tags are still refused. Settings left out are named, also a library file or global color the site does not have.

**Check**: `node scripts/check-mcp.mjs --site DIR --port N` (protocol, tools, templates, previews on desktop and phone, Edit Mode) and `php scripts/test-ask-claude.php`.

**Connect Claude Code**: `claude mcp add --transport http refraction https://SITE/wp-json/refraction/v1/mcp --header "Authorization: Basic BASE64"` where BASE64 is `user:application-password` in base64 (`printf '%s' 'claude-builder:xxxx xxxx xxxx xxxx xxxx xxxx' | base64`). Sessions that can not add an MCP server use the same tools through `node scripts/claude/refraction-mcp.mjs tools | call <tool> '<json>'` with `REFRACTION_REST_URL`, `REFRACTION_REST_USER` and `REFRACTION_REST_PASSWORD`. Claude.ai's own connectors need OAuth, which this server does not offer.

## The design skill (`/refraction-design`)

One Claude Code skill for all design work in Refraction, in `.claude/skills/refraction-design`. `/refraction-design <what you want>` builds, changes or audits a page, section, header, footer, popup, template, form, booking, dashboard or store page, or answers waiting requests, over the MCP server. `SKILL.md` holds the steps and the rules that decide most results; `references/` is read only when needed (`what-to-build.md` per kind of design, `craft.md` with the checklist, `pitfalls.md`, `connect.md`). `scripts/look.mjs <address>` scrolls a page at 1440, 1024, 768 and 390 wide, saves pictures and measures overflow, headings, contrast, alt texts, tap sizes, script errors, placeholders left and the page's size (elements, containers, which widgets weigh most, containers around one thing). For each section that waits while the page scrolls it also saves the start, the middle and the end, and names a title that a fixed header covers there. Settings are not copied into the skill: they come from `get_format` and `get_widget_controls`, so the skill does not age with them.

In this repository it is there already. Anywhere else: `npx skills add https://github.com/kohid/refraction --skill refraction-design`.

**Check**: `node scripts/check-design-skill.mjs` (environment as `scripts/claude/refraction-mcp.mjs`, a test site with Refraction Pro and WooCommerce): every tool, widget, setting and template type the skill names exists, and its links open.

## Remote calls (owner-approved exception)

Refraction otherwise makes no remote calls besides the update check. Ask Claude calls Anthropic's API (`api.anthropic.com`), **only when someone presses Generate**, with the site's own API key. Nothing is sent at any other time.

What is sent: the prompt, the chosen reference images (library images, scaled to 1568 px JPEG), the page or the selected element as JSON (for "Add a section" and "Change selected"), the list of widgets, their controls (looked up by Claude), the site's global colors and fonts, and the titles/alt texts of library images (looked up by Claude).

## Setup and permissions

- **API key**: an administrator pastes it in the panel (or its settings button). It is encrypted at rest with libsodium (a key derived from the site's `SECURE_AUTH` salt; changing the salts makes it unreadable, so it must be pasted again), never sent to the browser (only `sk-ant-…wxyz`), and can be replaced or removed.
- **Who may generate**: anyone who can edit the page (`edit_posts` and `edit_post` for that page). Only administrators (`manage_options`) see and change the key and the default model.
- **Limit**: 40 generations per person per hour (each spends credits on the key). A description can be up to 60,000 characters (a full brief with sections, copy and stages, about 15,000 tokens); the box shows a live count and can be pulled taller, and a longer description is refused with a message, never cut.
- **Look**: the panel and its model menu take their colors from the editor palette (`--e-a-*`) where it is defined, else from light defaults (`assets/scss/editor.scss`); over the site it sits above sticky theme headers (z-index 99998) and under the admin bar.
- **Model**: Claude Opus 5.5 by default (best design); Sonnet 5.5 and Haiku 5.5 can be chosen per request or as the site default. Effort is `high`; thinking is adaptive (always on for Opus 5.5). On Opus 5.5 and Sonnet 5.5 the request turns on Anthropic's **server-side fallback** (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`), so a request a safety classifier declines can be finished by another model instead of failing; a request that is still declined shows "Claude declined this request".
- **Requirements**: PHP 8.1+ with the sodium extension (Anthropic's official PHP SDK needs PHP 8.1). On older PHP the panel says so and nothing is called; the rest of Refraction works on PHP 7.4.

## How a request works

1. The REST route `refraction/v1/ask-claude/generate` (cookie nonce, permission check, hourly limit) loads the bundled SDK (`vendor-prefixed/claude-sdk/autoload.php`) and calls the beta Messages API with three tools: `get_widget_controls` (the real controls of the widgets Claude wants to use, from `Classes\Widget_Specs`), `list_images` (library images) and `submit_elements` (the result). The instructions (format, workflow, content and design rules, the widget catalog and the site styles) are prompt-cached.
2. Claude looks up controls and images (a few turns; thinking blocks are sent back unchanged; after a server-side fallback only text from before the marker is sent back), then submits the elements and a short summary.
3. `Classes\Layout_Sanitizer` checks everything before it reaches the page: only containers and widgets that exist and that the user may use (raw HTML, shortcodes and legacy WordPress widgets are never generated, not even for administrators; form fields only on a Form page); only settings that are real controls of that element, each cleaned for its type (options from the control, numbers within limits, colors, units from the control, links to pages/anchors/mail/phone only, icons from the bundled libraries, repeater items with their own fields, `__globals__` only to existing global colors and fonts); media only as images already in the library, with the URL taken from the library; at most 600 elements and 8 levels; fresh ids. Dropped items are listed in the panel. If nothing usable is left, Claude gets one chance to correct it.
4. Errors from Anthropic are shown as plain messages: no credit on the key's account (error code `refraction_ask_claude_no_credit`: the message says a Claude plan does not pay for API calls and the panel offers **Use Claude Code** and **Use Claude.ai chat**, which keep the description; or add credit at console.anthropic.com, Settings > Billing), a refused key, rate limits, Claude busy (500/503/529), or Anthropic's own one-line message for anything else (`Claude_Builder::explain()`).
5. The panel sends the checked elements to `ask-claude/apply`, which checks them again, saves a revision of the page, and saves the page (`Document::save()`).

Content rules given to Claude: write real copy for the subject; never invent facts about the business (prices, addresses, phone numbers, clients, testimonials, ratings, awards, statistics) and use bracketed placeholders like `[Phone number]` instead, named in the summary; one h1, headings in order, alt text, readable contrast; use the 3D Build Scene and Scroll Sequence only when asked for that kind of experience.

## The bundled SDK

Anthropic's official PHP SDK (`anthropic-ai/sdk` 1.3, MIT) and Nyholm PSR-7 are installed from `scripts/claude-sdk/composer.json` (locked) and copied with every namespace under `Refraction\Vendor\` by Strauss (`node scripts/build-claude-sdk.mjs`, run by the release build; it takes several minutes and is skipped while the lock file is unchanged). So they never clash with another plugin that bundles the same libraries. The SDK sends requests through `Classes\Wp_Http_Client`, a PSR-18 client on WordPress's HTTP API (the site's proxy and certificates apply), found by the SDK's discovery through `Classes\Discovery_Strategy`. The SDK adds about 4 MB to the plugin zip.

Tests point the SDK at a local fake API with the constant `REFRACTION_CLAUDE_BASE_URL` (defined by the browser check in a must-use plugin); sites never set it.

## Not yet

- Seedance video through Claude (roadmap B9): Claude would generate hero or background videos with the site's Seedance key and put them in the media library for the Scroll Sequence and video backgrounds.
- Streaming progress (the panel shows elapsed time while the request runs; a whole page can take a few minutes).
- Generating images (Claude uses library images or leaves image settings empty and says which to add).

## Refraction's icons and Form Canvas (0.91.0)

- Results and proposals keep icons from Refraction's own sets: **Solar** (libraries `solar-bold-duotone`, `solar-line-duotone`, `solar-bold`, `solar-linear`, `solar-outline`, `solar-broken`; value `rf-solar rf-solar-<name>`) and **Phosphor** (`phosphor-regular`, `-bold`, `-fill`, `-duotone`, `-light`, `-thin`; value `rf-ph rf-ph-<name>`). `Classes\Icon_Sets` checks the name against the set's list (`assets/lib/<set>/<style>.json`), so a made-up icon is left out, as before. Font Awesome and `rficons` are still accepted.
- MCP tool **list_icons** (`search`): the Solar and Phosphor icons whose names contain every word, as ready values.
- The design guide now asks for Refraction's icons first (one set and style per page), Font Awesome for brands only, and icon boxes with layered icons (`icons_layout` "free", `more_icons`).
- **Form Canvas** (`rfb-form-canvas`) is offered on ordinary pages (it was left out with the form fields), so a proposal can place a Form Builder form, with **Answers filled in on this page**.
- Tests: `php scripts/test-ask-claude.php`.

### Replacing and withdrawing proposals (0.148.0)

`propose_to_page` deletes this account's earlier proposals for the same page that are still ready (not inserted) and lists them under `replaced`; `decline_request` on such a proposal withdraws it (`{"withdrawn": id}`). Other requests are declined as before.

## Business details in designs

An answer may show the site's business details (Site Settings > Business Details) live instead of as typed text: on a control that takes dynamic content, `"__dynamic__": {"<control>": {"tag": "business-detail", "detail": "phone", "fallback": "020 7946 0000"}}` for text, or `{"tag": "business-link", "detail": "phone"}` for a link (phone, whatsapp, email, address, facebook, instagram). `before` / `after` are allowed too, and the shortcode form `[refraction-tag ...]` is read as well. The post's, author's, archive's and site's own details, the date, links to a page and a popup's link work the same way (0.216.0, `Layout_Sanitizer::TAGS`). Any other tag, a detail that does not exist, or a control without dynamic content is dropped (listed as ignored). Keep the control's own value filled with the same text, so the page reads right on a site without the details. `get_site` returns the current details under `business`.
