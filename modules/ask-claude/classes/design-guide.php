<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * How Ask Claude should design, shared by every mode (API key, Claude.ai chat, Claude Code queue, MCP). It is a
 * design direction, a list of what makes Refraction pages stand out (with the exact settings), recipes of whole
 * sections, and a checklist to review the result against. The recipes are data: scripts/check-ask-claude-design.mjs
 * runs each through the Layout_Sanitizer and fails when a setting or option value would be dropped.
 */
class Design_Guide {

	const DIRECTION = "DESIGN DIRECTION\nAim for a modern, confident page a design studio would sign: it should look made for this subject, not like a template.\n- Rich, never thin. When the request is about an existing business or page, carry over every real fact and item: every service, product, tour, vehicle, price, person, address, phone number, opening time and page link, in the business's own words (tidied, not shortened into slogans). Then add more that helps visitors, built from those same facts: the numbers as counters, an FAQ answering real questions from the facts, the latest posts (posts widget), the app on a phone (refraction-phone-showcase), a map (google_maps), partners and community, contact cards. A redesign that drops content is a failure, however good it looks.\n- Many items, few elements: a card is one image-box or icon-box widget (image or icon, title, full description, link and a text button), not a container of four widgets; this keeps a long page fast to edit.\n- Before building, decide in one sentence the page's idea and mood (for example \"a late-night city ride: deep ink navy, a warm amber accent, big quiet type\"), then hold every choice to it.\n- Palette: one dark ink, one light paper, one accent with a pale tint of it; at most one more color. Use the site's global colors when they suit; otherwise set exact colors. Text on any background must stay easy to read.\n- Type: a clear scale with real contrast. Hero heading 64-88px (tablet 52, phone 38-42), section headings 40-52px (phone 30-32), body 17-18px with line height 1.6, small labels 13-14px. Big headings bold (700-800) with letter spacing -1 to -2px and line height 1-1.1; body regular. Keep lines of text under about 65 characters (a max width on text, or a narrower column).\n- Space: an 8px rhythm. Sections 112-140px top and bottom on desktop, 88 on tablet, 64-72 on phone; boxed width 1200-1280px; gaps 24-32px in grids, 48-80px between a text column and a picture.\n- Composition: vary the rhythm of sections (light, dark, accent band, light again) and their shapes (a split hero, a full-width band, a bento grid with one big tile, a sticky column beside a scrolling one). Never more than one grid of identical cards per page. Leave room: one idea per section.\n- One signature moment per page that people remember (see SIGNATURE FEATURES): pick the one that fits the subject, build it properly, and keep everything else calm.\n- Live background (any container): rf_live \"soft\"|\"silk\"|\"fog\"|\"waves\"|\"particles\"|\"petals\" (cherry blossom)|\"snow\"|\"lines\"|\"lights\"|\"drops\" moves behind the content; rf_live_palette \"site\" uses the site's global colors (also lagoon, dusk, ember, meadow, candy, ice, ink); rf_live_where \"edges\" keeps it calm behind text; rf_live_opacity 5-100. One section per page at most, with text that stays readable over it.\n- Motion with restraint: a text reveal on the hero heading, the cards of a grid coming in one after another, a magnetic main button, slow parallax on decorative pictures only. Do not stack several effects on one element, and do not animate body text.\n- User friendly: one clear main action per screen with the same wording each time it appears, a secondary action that looks secondary, buttons at least 48px tall, links that say where they go, contact details as tappable links (tel:, mailto:), and important information above the fold.\n- Text over photos: a gradient overlay (background_overlay_background \"gradient\") that is darkest where the text sits: angle 180 for text at the bottom of a card (about 0.2 to 0.94 alpha), 90 for text on the left of a banner. Whole cards can be links: html_tag \"a\" with link, and no buttons inside them.\n- Booking first: a service business shows how to book (call, app, online) in the hero and again near the end, with real tel: links.\n- Icons: Refraction's own sets first: Solar ({\"value\": \"rf-solar rf-solar-plane\", \"library\": \"solar-bold-duotone\"}; styles bold-duotone, line-duotone, bold, linear, outline, broken) and Phosphor ({\"value\": \"rf-ph rf-ph-airplane-landing\", \"library\": \"phosphor-duotone\"}; weights regular, bold, fill, duotone, light, thin), one set and style per page; Font Awesome 5 free names (\"fas fa-phone\") only for brands. An icon box can layer several icons into a small scene (icons_layout \"free\" with more_icons). There are no number icons, so give steps a meaningful icon or write the number as a heading.\n- Phones: every row container also gets flex_direction_mobile \"column\" (or a one-column grid), smaller _mobile font sizes and paddings, centered or left text that does not wrap one word per line, and nothing wider than the screen.";

	const SIGNATURE = "SIGNATURE FEATURES (exact settings; any widget or container accepts the motion ones)\n- Text reveal: rf_reveal_text \"lines\"|\"words\"|\"chars\" with rf_reveal_text_effect \"mask\" (or fade-up, blur, rise...) on a heading; rf_reveal \"fade-up\"|\"zoom-in\"|\"blur\"|\"wipe-up\"... on any element; rf_reveal_children on a container brings its elements in one after another (rf_reveal_stagger 80-120 ms). rf_reveal_trigger \"scroll\" ties it to the scroll instead of playing once.\n- Grows with the scroll (containers): rf_grow \"edges\" (a picture section widens to the screen's edges as it comes up) or \"fill\" (the page waits while it grows to the whole screen). Give the container a background picture, video or color and its words inside; rf_grow_width, rf_grow_height ({unit \"%\", size}, the starting box), rf_grow_corners, rf_grow_around (the color of the next section), rf_grow_text \"end\"|\"always\"|\"start\". Nothing around it may have Overflow Hidden. Once per page, never together with rf_door.\n- Two-tone heading (heading widget): rf_dual \"yes\", rf_dual_text = the highlighted words, rf_dual_after = text after them; rf_dual_fill \"color\" (rf_dual_color) or \"gradient\" (rf_dual_grad_a, rf_dual_grad_b); rf_dual_mark \"marker\"|\"underline\"|\"round\"|\"block\" with rf_dual_mark_color and rf_dual_draw \"yes\" (the mark draws in).\n- Animated headline (refraction-animated-headline): rotating words (animation_type \"clip\"|\"typing\"|\"slide\"|\"flip\", rotating_text one per line) or a hand-drawn shape (\"underline\"|\"circle\"|\"highlight\") around highlighted_text.\n- Accordion Panels (refraction-accordion-panels): look \"pictures\"|\"features\"|\"chapters\" (as tall as the screen)|\"quotes\"|\"rows\"; items with item_title, subtitle, text, image, panel_color and panel_text, and a container each for more (one empty container per item when there is nothing more); the open one grows. Three to five panels side by side. On a dark page set item_color, subtitle_color, text_color, number_color and line_color: the words start in the site's Text color.\n- Scroll Gallery (refraction-scroll-gallery): five to eight pictures that move as the page scrolls, round ONE container (its heading, line and button): move \"gather\"|\"grid\" (the first picture fills the screen; light text)|\"orbit\"|\"diagonal\"|\"trio\"; items with image, image_alt, link. \"gather\" starts empty, so never the first section: open a page with \"diagonal\" (align the text at the start, text_width 440). \"grid\" looks whole with nine pictures (show and show_mobile: 9, a plain number). Under a fixed header \"trio\" needs edge 112 (92 on a phone) or the header covers its title. One on a page, never next to another pinned section, and nothing around it may have Overflow Hidden.\n- Scroll Container (refraction-scroll-container): the same five movements with a container of any widgets in each place: steps, services, prices, people. One row in items and one child container for each, in the same order (item_title for the row; the row with role \"middle\" holds the words, first of all). Keep each short (a heading, a line, a button): one that does not fit beside the others is shown one after another instead, and on a phone most are. Give them one look with box_background \"classic\" and box_color, round, box_padding, box_shadow_box_shadow_type \"yes\".\n- Text effects (refraction-text-effects): one heading, hd_title (before), text (the moving words, 1 to 3), text_after; effect is one of 36, such as \"circle-it\", \"underline\", \"word-wheel\" (words, one per line), \"edits\", \"ai-stream\", \"soft-reveal\", \"scroll-fill\", \"dock\", \"repel\", \"copied\" (a button that copies copy_text); play \"loop\"|\"view\"|\"hover\", accent its color. At most one on a page, \"view\" for a calm page.\n- Marquee band (refraction-marquee): items of text, icons or logos running across the page; tilt for a slanted ribbon, rows \"2\" running opposite ways, scroll \"boost\" to speed up with the scroll, outline on alternate items, separator \"icon\".\n- Parallax and scroll effects: rf_scroll_preset \"far\"|\"mid\"|\"near\"|\"float\"|\"drift-left\"|\"drift-right\"|\"depth\" on pictures and shapes; rf_mouse_tilt \"yes\" on a product picture or card.\n- Floating: rf_float \"bob\"|\"sway\"|\"drift\"|\"orbit\"|\"breathe\"|\"rock\" makes any element drift gently and endlessly (a badge, a picture, a shape; one or two per page, not every card); rf_float_when \"always\"|\"hover\"|\"active\"|\"selected\", rf_float_distance {\"unit\":\"px\",\"size\":8-16}, rf_float_duration {\"unit\":\"px\",\"size\":3-6} (seconds). Widgets' own entrances (Image Stack, Ring Diagram, Chart, Stat Card) are off unless set.\n- Sticky: rf_sticky \"top\" with rf_sticky_parent \"yes\" keeps a column in place while the one beside it scrolls (a story, steps, a pinned picture).\n- Magnetic main button: rf_magnetic \"yes\" (rf_magnetic_strength {\"unit\":\"px\",\"size\":30}); rf_cursor_label shows a word in the cursor over an element (\"View\", \"Drag\").\n- Scroll doors (container): rf_door \"left\"|\"right\"|\"push\"|\"slide\"|\"book\"|\"zoom\"|\"slide-right\"|\"lift\"|\"cover-left\"|\"cover-right\"|\"split\"|\"cube\"|\"fade\"|\"circle\"|\"zoom-out\" turns the container into a door that opens onto the next section as the page scrolls; best on one full-height section.\n- Backgrounds: background_background \"gradient\" (background_color, background_color_b, background_gradient_angle), an image with a background_overlay_* gradient for legible text, or \"slideshow\" with background_slideshow_ken_burns \"yes\"; shape_divider_top/bottom (\"waves\", \"curve\", \"tilt\", \"mountains\"...) between sections, with shape_divider_top_color set to the background of the section above (otherwise it shows white).\n- Grids: a container with container_type \"grid\" has two rows unless grid_rows_grid says otherwise, so a one-row grid of cards needs grid_rows_grid {\"unit\":\"fr\",\"size\":1} (or it leaves a tall empty row). Bento grids: container_type \"grid\" and grid_columns_grid; a tile spans cells with grid_column and grid_row (\"2\" = two cells; set grid_column_mobile \"1\" for phones, and grid_rows_grid_mobile {\"unit\":\"fr\",\"size\":1} so phone tiles take their own height).\n- Whole-page experiences (whole-page answers only, through \"page_settings\", see PAGE SETTINGS): pages that slide in side by side or turn like a book (rf_hp), a loading screen (rf_loader), the canvas template for a landing page. Design each top-level container as one full screen when you use rf_hp.\n- Experience widgets, when the subject calls for them: refraction-phone-showcase (an app on a phone with steps), refraction-timed-slides (auto-playing story slides), refraction-hotspot (points on a picture), refraction-flip-box, refraction-testimonial-carousel, refraction-nested-carousel (containers as slides), build-scene (a 3D model assembling with the scroll), counter (numbers that count up).
- More showpieces (look up their settings first): refraction-flip-book (pages that turn, look \"hard\"|\"soft\"|\"ring\", from containers or source \"pdf\" with pdf_file); refraction-device-showcase (screens on a laptop, tablet or phone with floating cards, card_motion \"orbit\"|\"parallax\"|\"wave\"...); refraction-floating-container (containers that float over each other); refraction-pin-board (notes with pins and lines, layout \"zigzag\"|\"grid\"|\"free\"); refraction-showcase-wheel (one product after another on a turning wheel); refraction-focus-stack (one slide in focus, the others waiting beside it); refraction-before-after (two pictures and a handle); refraction-connector (an arrow from one element to another by their _element_id, from_id and to_id).
- Working parts: refraction-dynamic-tabs (tabs, a strip, an accordion or a dropdown, per screen size, from containers or posts), refraction-dynamic-container (a grid that becomes a swiped row on phones: layout_mobile \"scroll\"), content-text (a heading, texts and lists in one widget, with one image or icon: media \"image\"|\"icon\" with im_image or ic_selected_icon, position \"inline-start\"|\"inline-end\"|\"block-start\"|\"block-end\", and a box for it all: ctx_box_bg_*, ctx_box_border_*, ctx_box_radius, ctx_box_padding, ctx_box_hover_*), blog-posts (layout \"lead\"|\"mosaic\"|\"index\"|\"timeline\"...), refraction-animated-button (its design changes how it moves; one design per page), refraction-dual-button (two buttons as one pair, a main one and a quiet one: look \"joined\"|\"slant\"|\"slide\"|\"store\"|\"round\"..., between \"text\" for an \"or\", direction_mobile \"column\"), refraction-login-register (sign in and create an account, on the page, in a popup or a drawer), refraction-tabbed-menu (a menu button that opens a panel with tabs).
- Headers: rf_header_position and the header's scroll settings are in its own template settings (get_format with its id); a container in a header has its own look before and after scrolling (rf_onscroll_top_*, rf_onscroll_scrolled_*). Keep it one row on a phone, with the menu behind a button.
- Glass (container): rf_glass \"yes\" shows what is behind it, blurred, in place of its background color: rf_glass_tint (a see-through color), rf_glass_blur {\"unit\":\"px\",\"size\":18}, rf_glass_edge, rf_glass_solid (close to the tint, for visitors who ask for less transparency). For a menu bar or controls over a picture, not behind long text.
- Questions and details (nested-accordion): item_look \"card\" (a box for each item, drawn by what you set: item_background_normal_background \"classic\" with item_background_normal_color, item_border_normal_border \"solid\" with item_border_normal_width and item_border_normal_color) or \"panel\" (one box with lines: panel_background_*, panel_border_*), item_numbers \"yes\" when the items are steps. Marquee of pictures: image_names \"yes\" puts each name under its picture; pause_button \"yes\" for slow readers. Gradients can turn on a phone: background_gradient_angle_mobile.
- An element visitors may copy into their own Refraction site: rf_copy \"yes\" (rf_copy_label, rf_copy_place, rf_copy_on \"above\" when a menu or button is in that corner). Only when the page is about designs to take.
- A link that is only an icon (icon widget with link) needs link_name, the words read aloud for it.";

	const CHECKLIST = "REVIEW BEFORE ANSWERING (fix anything that fails)\n1. Is every real fact, item and link from the request and the current page still there (nothing cut), and does the page add something useful?\n2. Could this page belong to any other business? If yes, sharpen the copy, the palette or the signature moment.\n3. Is the hierarchy obvious in a two-second glance: one h1, a clear main action, a scale from big to small?\n4. Is there exactly one signature moment, and is the motion restrained (no element with two effects)?\n5. Are section paddings, gaps and widths consistent with the 8px rhythm, with a different rhythm or shape from one section to the next?\n6. Does every row work on a phone (flex_direction_mobile column, _mobile sizes, no overflow, buttons easy to tap)?\n7. Contrast: is all text easy to read on its background, including over pictures?\n8. Facts: no invented prices, numbers, names, reviews or awards; placeholders in brackets instead.\n9. Widgets: for every job, is it the Refraction widget made for it (WIDGETS FOR THIS in the list of widgets), and a basic heading, text or icon box only where none fits? Are several kinds of effects used, each where it suits, and none on fields or long text?";

	/**
	 * Sections that use the signature features well, as elements. Each is checked by the design test, so their
	 * settings are always valid; a page combines and restyles them instead of copying them as they are.
	 */
	public static function recipes(): array {
		$px = static function ( $size ) {
			return [ 'unit' => 'px', 'size' => $size ];
		};
		$pad = static function ( $y, $x = 24 ) {
			return [ 'unit' => 'px', 'top' => (string) $y, 'right' => (string) $x, 'bottom' => (string) $y, 'left' => (string) $x, 'isLinked' => false ];
		};
		$type = static function ( $size, $weight, $mobile = null, $extra = [] ) use ( $px ) {
			return array_merge( [ 'typography_typography' => 'custom', 'typography_font_size' => $px( $size ), 'typography_font_weight' => (string) $weight ], null !== $mobile ? [ 'typography_font_size_mobile' => $px( $mobile ) ] : [], $extra );
		};

		$hero = [
			'elType' => 'container',
			'settings' => [
				'content_width' => 'boxed',
				'boxed_width' => $px( 1240 ),
				'min_height' => [ 'unit' => 'vh', 'size' => 88 ],
				'flex_direction' => 'row',
				'flex_direction_mobile' => 'column',
				'flex_align_items' => 'center',
				'flex_gap' => [ 'unit' => 'px', 'row' => '40', 'column' => '64', 'isLinked' => false ],
				'padding' => $pad( 120 ),
				'padding_mobile' => $pad( 72, 20 ),
				'background_background' => 'gradient',
				'background_color' => '#0E1324',
				'background_color_b' => '#1B2340',
				'background_gradient_angle' => [ 'unit' => 'deg', 'size' => 160 ],
			],
			'elements' => [
				[
					'elType' => 'container',
					'settings' => [ 'width' => [ 'unit' => '%', 'size' => 58 ], 'width_mobile' => [ 'unit' => '%', 'size' => 100 ], 'flex_direction' => 'column', 'flex_gap' => [ 'unit' => 'px', 'row' => '24', 'column' => '24', 'isLinked' => true ], 'rf_reveal_children' => 'fade-up', 'rf_reveal_stagger' => 110 ],
					'elements' => [
						[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[Short promise]', 'header_size' => 'h1', 'title_color' => '#F5F1E8', 'rf_dual' => 'yes', 'rf_dual_text' => '[the key words]', 'rf_dual_mark' => 'marker', 'rf_dual_mark_color' => '#F2A93B', 'rf_dual_draw' => 'yes', 'rf_reveal_text' => 'words', 'rf_reveal_text_effect' => 'mask' ], $type( 80, 800, 40, [ 'typography_line_height' => [ 'unit' => 'em', 'size' => 1.04 ], 'typography_letter_spacing' => $px( -2 ) ] ) ), 'elements' => [] ],
						[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => array_merge( [ 'editor' => '<p>[One or two sentences on what the visitor gets and why it is different.]</p>', 'text_color' => '#C9CCD6' ], $type( 19, 400, 17 ) ), 'elements' => [] ],
						[
							'elType' => 'container',
							'settings' => [ 'flex_direction' => 'row', 'flex_wrap' => 'wrap', 'flex_gap' => [ 'unit' => 'px', 'row' => '12', 'column' => '12', 'isLinked' => true ] ],
							'elements' => [
								[ 'elType' => 'widget', 'widgetType' => 'button', 'settings' => array_merge( [ 'text' => '[Main action]', 'link' => [ 'url' => '#contact' ], 'size' => 'lg', 'background_background' => 'classic', 'background_color' => '#F2A93B', 'button_text_color' => '#0E1324', 'border_radius' => [ 'unit' => 'px', 'top' => '999', 'right' => '999', 'bottom' => '999', 'left' => '999', 'isLinked' => true ], 'rf_magnetic' => 'yes', 'rf_magnetic_strength' => $px( 30 ) ], $type( 16, 700 ) ), 'elements' => [] ],
								[ 'elType' => 'widget', 'widgetType' => 'button', 'settings' => [ 'text' => '[Second action]', 'link' => [ 'url' => '#how' ], 'size' => 'lg', 'background_background' => 'classic', 'background_color' => 'rgba(255,255,255,0)', 'button_text_color' => '#F5F1E8', 'border_border' => 'solid', 'border_width' => [ 'unit' => 'px', 'top' => '1', 'right' => '1', 'bottom' => '1', 'left' => '1', 'isLinked' => true ], 'border_color' => 'rgba(245,241,232,0.35)', 'border_radius' => [ 'unit' => 'px', 'top' => '999', 'right' => '999', 'bottom' => '999', 'left' => '999', 'isLinked' => true ] ], 'elements' => [] ],
							],
						],
					],
				],
				[
					'elType' => 'container',
					'settings' => [ 'width' => [ 'unit' => '%', 'size' => 42 ], 'width_mobile' => [ 'unit' => '%', 'size' => 100 ], 'flex_direction' => 'column' ],
					'elements' => [
						[ 'elType' => 'widget', 'widgetType' => 'image', 'settings' => [ 'image_border_radius' => [ 'unit' => 'px', 'top' => '28', 'right' => '28', 'bottom' => '28', 'left' => '28', 'isLinked' => true ], 'rf_scroll_preset' => 'float', 'rf_mouse_tilt' => 'yes' ], 'elements' => [] ],
					],
				],
			],
		];

		$marquee = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'padding' => $pad( 0, 0 ), 'background_background' => 'classic', 'background_color' => '#F2A93B' ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'refraction-marquee', 'settings' => array_merge( [
					'items' => [ [ 'type' => 'text', 'text' => '[Service one]' ], [ 'type' => 'text', 'text' => '[Service two]', 'outline' => 'yes' ], [ 'type' => 'text', 'text' => '[Service three]' ], [ 'type' => 'text', 'text' => '[Area served]', 'outline' => 'yes' ] ],
					'separator' => 'icon',
					'separator_icon' => [ 'value' => 'fas fa-asterisk', 'library' => 'fa-solid' ],
					'speed' => $px( 60 ),
					'scroll' => 'boost',
					'tilt' => [ 'unit' => 'deg', 'size' => -2 ],
					'band_bg' => '#F2A93B',
					'text_color' => '#0E1324',
					'separator_color' => '#0E1324',
				], [ 'text_typography_typography' => 'custom', 'text_typography_font_size' => $px( 44 ), 'text_typography_font_size_mobile' => $px( 28 ), 'text_typography_font_weight' => '800' ] ), 'elements' => [] ],
			],
		];

		$stat = static function ( $label ) use ( $type ) {
			return [ 'elType' => 'widget', 'widgetType' => 'counter', 'settings' => array_merge( [ 'starting_number' => 0, 'ending_number' => 0, 'suffix' => '+', 'title' => $label, 'number_color' => '#0E1324', 'title_color' => '#5B6070' ], [ 'typography_number_typography' => 'custom', 'typography_number_font_size' => [ 'unit' => 'px', 'size' => 56 ], 'typography_number_font_weight' => '800' ] ), 'elements' => [] ];
		};

		$bento = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1240 ), 'flex_direction' => 'column', 'flex_gap' => [ 'unit' => 'px', 'row' => '48', 'column' => '48', 'isLinked' => true ], 'padding' => $pad( 128 ), 'padding_mobile' => $pad( 72, 20 ), 'background_background' => 'classic', 'background_color' => '#F7F4EE', '_element_id' => 'how' ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[What makes it work]', 'header_size' => 'h2', 'title_color' => '#0E1324', 'rf_reveal_text' => 'lines', 'rf_reveal_text_effect' => 'mask' ], $type( 48, 800, 32, [ 'typography_letter_spacing' => $px( -1 ) ] ) ), 'elements' => [] ],
				[
					'elType' => 'container',
					'settings' => [ 'container_type' => 'grid', 'grid_columns_grid' => [ 'unit' => 'fr', 'size' => 3 ], 'grid_columns_grid_mobile' => [ 'unit' => 'fr', 'size' => 1 ], 'grid_rows_grid' => [ 'unit' => 'fr', 'size' => 2 ], 'grid_rows_grid_mobile' => [ 'unit' => 'fr', 'size' => 1 ], 'grid_gaps' => [ 'unit' => 'px', 'row' => '24', 'column' => '24', 'isLinked' => true ], 'rf_reveal_children' => 'fade-up', 'rf_reveal_stagger' => 90 ],
					'elements' => [
						[ 'elType' => 'container', 'settings' => [ 'flex_direction' => 'column', 'flex_justify_content' => 'flex-end', 'min_height' => $px( 360 ), 'padding' => $pad( 40, 40 ), 'background_background' => 'classic', 'background_color' => '#0E1324', 'border_radius' => [ 'unit' => 'px', 'top' => '28', 'right' => '28', 'bottom' => '28', 'left' => '28', 'isLinked' => true ], 'grid_column' => '2', 'grid_row' => '2', 'grid_column_mobile' => '1', 'grid_row_mobile' => '1' ], 'elements' => [
							[ 'elType' => 'widget', 'widgetType' => 'icon-box', 'settings' => [ 'selected_icon' => [ 'value' => 'fas fa-bolt', 'library' => 'fa-solid' ], 'position' => 'block-start', 'text_align' => 'start', 'title_text' => '[The main benefit]', 'description_text' => '[Why it matters, in one sentence.]', 'primary_color' => '#F2A93B', 'title_color' => '#F5F1E8', 'description_color' => '#C9CCD6' ], 'elements' => [] ],
						] ],
						[ 'elType' => 'container', 'settings' => [ 'flex_direction' => 'column', 'padding' => $pad( 32, 32 ), 'background_background' => 'classic', 'background_color' => '#FFFFFF', 'border_radius' => [ 'unit' => 'px', 'top' => '28', 'right' => '28', 'bottom' => '28', 'left' => '28', 'isLinked' => true ] ], 'elements' => [ $stat( '[Number to confirm]' ) ] ],
						[ 'elType' => 'container', 'settings' => [ 'flex_direction' => 'column', 'padding' => $pad( 32, 32 ), 'background_background' => 'classic', 'background_color' => '#FBE3BC', 'border_radius' => [ 'unit' => 'px', 'top' => '28', 'right' => '28', 'bottom' => '28', 'left' => '28', 'isLinked' => true ] ], 'elements' => [
							[ 'elType' => 'widget', 'widgetType' => 'icon-box', 'settings' => [ 'selected_icon' => [ 'value' => 'fas fa-clock', 'library' => 'fa-solid' ], 'position' => 'block-start', 'text_align' => 'start', 'title_text' => '[A second benefit]', 'description_text' => '[One sentence.]', 'primary_color' => '#0E1324' ], 'elements' => [] ],
						] ],
					],
				],
			],
		];

		$story = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1240 ), 'flex_direction' => 'row', 'flex_direction_mobile' => 'column', 'flex_align_items' => 'flex-start', 'flex_gap' => [ 'unit' => 'px', 'row' => '40', 'column' => '80', 'isLinked' => false ], 'padding' => $pad( 128 ), 'padding_mobile' => $pad( 72, 20 ) ],
			'elements' => [
				[ 'elType' => 'container', 'settings' => [ 'width' => [ 'unit' => '%', 'size' => 40 ], 'width_mobile' => [ 'unit' => '%', 'size' => 100 ], 'flex_direction' => 'column', 'rf_sticky' => 'top', 'rf_sticky_parent' => 'yes', 'rf_sticky_offset' => 120, 'rf_sticky_on' => [ 'desktop', 'tablet' ] ], 'elements' => [
					[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[How it works, in three steps]', 'header_size' => 'h2', 'title_color' => '#0E1324' ], $type( 48, 800, 32 ) ), 'elements' => [] ],
				] ],
				[ 'elType' => 'container', 'settings' => [ 'width' => [ 'unit' => '%', 'size' => 60 ], 'width_mobile' => [ 'unit' => '%', 'size' => 100 ], 'flex_direction' => 'column', 'flex_gap' => [ 'unit' => 'px', 'row' => '56', 'column' => '56', 'isLinked' => true ], 'rf_reveal_children' => 'fade-up' ], 'elements' => [
					[ 'elType' => 'widget', 'widgetType' => 'icon-box', 'settings' => [ 'selected_icon' => [ 'value' => 'fas fa-phone', 'library' => 'fa-solid' ], 'view' => 'stacked', 'shape' => 'circle', 'position' => 'inline-start', 'title_text' => '[Step one]', 'description_text' => '[What the visitor does and what happens next.]', 'primary_color' => '#0E1324', 'secondary_color' => '#F2A93B' ], 'elements' => [] ],
					[ 'elType' => 'widget', 'widgetType' => 'icon-box', 'settings' => [ 'selected_icon' => [ 'value' => 'fas fa-calendar-check', 'library' => 'fa-solid' ], 'view' => 'stacked', 'shape' => 'circle', 'position' => 'inline-start', 'title_text' => '[Step two]', 'description_text' => '[One sentence.]', 'primary_color' => '#0E1324', 'secondary_color' => '#F2A93B' ], 'elements' => [] ],
				] ],
			],
		];

		$cta = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1000 ), 'flex_direction' => 'column', 'flex_align_items' => 'center', 'flex_gap' => [ 'unit' => 'px', 'row' => '28', 'column' => '28', 'isLinked' => true ], 'padding' => $pad( 140 ), 'padding_mobile' => $pad( 88, 20 ), 'background_background' => 'classic', 'background_color' => '#0E1324', 'shape_divider_top' => 'curve', 'shape_divider_top_color' => '#F7F4EE', '_element_id' => 'contact' ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'refraction-animated-headline', 'settings' => array_merge( [ 'animation_type' => 'clip', 'before_text' => '[Ready when you are,]', 'rotating_text' => "[day]\n[night]\n[weekend]", 'header_tag' => 'h2', 'headline_align' => 'center', 'headline_color' => '#F5F1E8', 'dynamic_color' => '#F2A93B' ], [ 'headline_typography_typography' => 'custom', 'headline_typography_font_size' => $px( 56 ), 'headline_typography_font_size_mobile' => $px( 34 ), 'headline_typography_font_weight' => '800' ] ), 'elements' => [] ],
				[ 'elType' => 'widget', 'widgetType' => 'button', 'settings' => [ 'text' => '[Main action]', 'link' => [ 'url' => 'tel:[Phone number]' ], 'size' => 'xl', 'align' => 'center', 'background_background' => 'classic', 'background_color' => '#F2A93B', 'button_text_color' => '#0E1324', 'rf_magnetic' => 'yes', 'rf_cursor_label' => 'Call' ], 'elements' => [] ],
			],
		];

		// A small picture floating at a spot around a centred headline, drifting with the mouse (positions in %).
		$float = static function ( $x, $y, $size, $speed, $preset, $phone = true ) use ( $px ) {
			return [ 'elType' => 'widget', 'widgetType' => 'image', 'settings' => array_merge( [
				'width' => $px( $size ),
				'width_mobile' => $px( (int) round( $size * 0.6 ) ),
				'height' => $px( $size ),
				'height_mobile' => $px( (int) round( $size * 0.6 ) ),
				'object-fit' => 'cover',
				'image_border_radius' => [ 'unit' => 'px', 'top' => '18', 'right' => '18', 'bottom' => '18', 'left' => '18', 'isLinked' => true ],
				'_position' => 'absolute',
				'_offset_orientation_h' => 'start',
				'_offset_x' => [ 'unit' => '%', 'size' => $x ],
				'_offset_orientation_v' => 'start',
				'_offset_y' => [ 'unit' => '%', 'size' => $y ],
				'_z_index' => 0,
				'rf_mouse_track' => 'yes',
				'rf_mouse_track_speed' => $speed,
				'rf_scroll_preset' => $preset,
			], $phone ? [] : [ 'hide_mobile' => 'hidden-mobile' ] ), 'elements' => [] ];
		};

		$floating = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'min_height' => [ 'unit' => 'vh', 'size' => 92 ], 'flex_direction' => 'column', 'flex_justify_content' => 'center', 'flex_align_items' => 'center', 'flex_gap' => [ 'unit' => 'px', 'row' => '24', 'column' => '24', 'isLinked' => true ], 'padding' => $pad( 120 ), 'padding_mobile' => $pad( 140, 20 ), 'overflow' => 'hidden', 'background_background' => 'classic', 'background_color' => '#F3F1EC' ],
			'elements' => [
				$float( 8, 10, 120, 1, 'float' ),
				$float( 78, 8, 150, 2, 'drift-left' ),
				$float( 4, 62, 160, 2, 'mid', false ),
				$float( 84, 60, 130, 1, 'float', false ),
				$float( 22, 80, 100, 3, 'near', false ),
				$float( 66, 82, 110, 3, 'drift-right' ),
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[A short line about what people find here]', 'header_size' => 'h1', 'align' => 'center', 'title_color' => '#141414', '_z_index' => 2, '_element_width' => 'initial', '_element_custom_width' => [ 'unit' => '%', 'size' => 56 ], '_element_custom_width_mobile' => [ 'unit' => '%', 'size' => 100 ], 'rf_reveal_text' => 'words', 'rf_reveal_text_effect' => 'blur' ], $type( 72, 700, 38, [ 'typography_line_height' => [ 'unit' => 'em', 'size' => 1.05 ], 'typography_letter_spacing' => $px( -2 ) ] ) ), 'elements' => [] ],
				[ 'elType' => 'widget', 'widgetType' => 'button', 'settings' => [ 'text' => '[Main action]', 'link' => [ 'url' => '#start' ], 'size' => 'lg', 'align' => 'center', 'background_background' => 'classic', 'background_color' => '#141414', 'button_text_color' => '#FFFFFF', 'border_radius' => [ 'unit' => 'px', 'top' => '999', 'right' => '999', 'bottom' => '999', 'left' => '999', 'isLinked' => true ], '_z_index' => 2, 'rf_magnetic' => 'yes' ], 'elements' => [] ],
			],
		];

		$index_row = static function ( $name, $note ) use ( $px, $type ) {
			return [ 'elType' => 'container', 'settings' => [ 'flex_direction' => 'row', 'flex_justify_content' => 'space-between', 'flex_align_items' => 'center', 'flex_gap' => [ 'unit' => 'px', 'row' => '8', 'column' => '24', 'isLinked' => false ], 'padding' => [ 'unit' => 'px', 'top' => '18', 'right' => '0', 'bottom' => '18', 'left' => '0', 'isLinked' => false ], 'border_border' => 'solid', 'border_width' => [ 'unit' => 'px', 'top' => '0', 'right' => '0', 'bottom' => '1', 'left' => '0', 'isLinked' => false ], 'border_color' => 'rgba(20,20,20,0.18)', 'html_tag' => 'a', 'link' => [ 'url' => '#' ], 'rf_cursor_label' => 'Open' ], 'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => $name, 'header_size' => 'h3', 'title_color' => '#141414' ], $type( 64, 300, 32, [ 'typography_letter_spacing' => $px( -2 ), 'typography_line_height' => [ 'unit' => 'em', 'size' => 1.05 ] ] ) ), 'elements' => [] ],
				[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => array_merge( [ 'editor' => '<p>' . $note . '</p>', 'text_color' => '#6B6B6B' ], $type( 15, 400, 14 ) ), 'elements' => [] ],
			] ];
		};

		$index = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1240 ), 'flex_direction' => 'column', 'padding' => $pad( 128 ), 'padding_mobile' => $pad( 72, 20 ), 'rf_reveal_children' => 'fade-up', 'rf_reveal_stagger' => 70 ],
			'elements' => [ $index_row( '[First item name]', '[Year or kind]' ), $index_row( '[Second item name]', '[Year or kind]' ), $index_row( '[Third item name]', '[Year or kind]' ), $index_row( '[See all]', '[How many]' ) ],
		];

		// Image Stack (0.152.0): one row per picture, each with its own container, shown beside the stack while that
		// picture is in front. Never the Image widget's retired Card stack (rf_stack).
		$card = static function ( string $title, string $text ) use ( $type ): array {
			return [
				'elType' => 'container',
				'settings' => [ 'content_width' => 'full', 'flex_direction' => 'column', 'flex_gap' => [ 'unit' => 'px', 'row' => '16', 'column' => '16', 'isLinked' => true ] ],
				'elements' => [
					[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => $title, 'header_size' => 'h2', 'title_color' => '#141414' ], $type( 44, 800, 30 ) ), 'elements' => [] ],
					[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => array_merge( [ 'editor' => '<p>' . $text . '</p>', 'text_color' => '#5B6070' ], $type( 18, 400, 16 ) ), 'elements' => [] ],
				],
			];
		};
		$stack = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1240 ), 'flex_direction' => 'column', 'padding' => $pad( 128 ), 'padding_mobile' => $pad( 72, 20 ) ],
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'refraction-image-stack',
					'settings' => [
						'items' => [
							[ 'item_title' => '[First place]' ],
							[ 'item_title' => '[Second place]' ],
							[ 'item_title' => '[Third place]' ],
						],
						'layout' => 'classic',
						'content_position' => 'left',
						'stack' => 'fan',
						'autoplay' => 'yes',
						'ratio' => '3/4',
						'card_radius' => [ 'size' => 22 ],
					],
					'elements' => [
						$card( '[First place]', '[Two sentences about it. Each picture brings its own text.]' ),
						$card( '[Second place]', '[Two sentences about it.]' ),
						$card( '[Third place]', '[Two sentences about it.]' ),
					],
				],
			],
		];

		// Ring Carousel (0.152.0): points around a ring; the hub in the middle shows the current point's container.
		$point = static function ( string $title, string $text ) use ( $type ): array {
			return [
				'elType' => 'container',
				'settings' => [ 'content_width' => 'full', 'flex_direction' => 'column', 'flex_align_items' => 'center', 'flex_gap' => [ 'unit' => 'px', 'row' => '8', 'column' => '8', 'isLinked' => true ] ],
				'elements' => [
					[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => $title, 'header_size' => 'h3', 'align' => 'center' ], $type( 26, 700, 22 ) ), 'elements' => [] ],
					[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => [ 'editor' => '<p style="text-align:center">' . $text . '</p>' ], 'elements' => [] ],
				],
			];
		};
		$ring = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1240 ), 'flex_direction' => 'column', 'flex_align_items' => 'center', 'padding' => $pad( 112 ), 'padding_mobile' => $pad( 64, 20 ) ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[How it works, in four steps]', 'header_size' => 'h2', 'align' => 'center', 'title_color' => '#141414' ], $type( 48, 800, 32 ) ), 'elements' => [] ],
				[
					'elType' => 'widget',
					'widgetType' => 'refraction-ring-diagram',
					'settings' => [
						'items' => [
							[ 'item_title' => '[Step one]', 'media' => 'number' ],
							[ 'item_title' => '[Step two]', 'media' => 'number' ],
							[ 'item_title' => '[Step three]', 'media' => 'number' ],
							[ 'item_title' => '[Step four]', 'media' => 'number' ],
						],
						'layout' => 'cards',
						'autoplay' => 'yes',
						'effect' => 'slide',
						'arrows' => 'yes',
						'hub_background_background' => 'gradient',
						'hub_background_color' => '#1F3A2C',
						'hub_background_color_b' => '#3F8F5A',
					],
					'elements' => [
						$point( '[Step one]', '[One or two sentences.]' ),
						$point( '[Step two]', '[One or two sentences.]' ),
						$point( '[Step three]', '[One or two sentences.]' ),
						$point( '[Step four]', '[One or two sentences.]' ),
					],
				],
			],
		];

		$doors = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'min_height' => [ 'unit' => 'vh', 'size' => 100 ], 'flex_direction' => 'column', 'flex_justify_content' => 'center', 'flex_align_items' => 'center', 'padding' => $pad( 96 ), 'background_background' => 'classic', 'background_color' => '#141414', 'rf_door' => 'book', 'rf_door_shade' => 'yes' ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[One big statement]', 'header_size' => 'h2', 'align' => 'center', 'title_color' => '#FFFFFF' ], $type( 80, 800, 40, [ 'typography_letter_spacing' => $px( -2 ) ] ) ), 'elements' => [] ],
			],
		];

		// Scroll Gallery (0.228.0): the page waits while the pictures move round one container with the words.
		$gallery = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'padding' => $pad( 0, 0 ), 'background_background' => 'classic', 'background_color' => '#EAF0EC' ],
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'refraction-scroll-gallery',
					'settings' => [
						'move' => 'diagonal',
						'items' => [ [ 'image_alt' => '[What the first picture shows]' ], [ 'image_alt' => '[Second]' ], [ 'image_alt' => '[Third]' ], [ 'image_alt' => '[Fourth]' ], [ 'image_alt' => '[Fifth]' ], [ 'image_alt' => '[Sixth]' ] ],
						'text_width' => $px( 440 ),
					],
					'elements' => [
						[
							'elType' => 'container',
							'settings' => [ 'content_width' => 'full', 'flex_direction' => 'column', 'flex_align_items' => 'flex-start', 'flex_gap' => [ 'unit' => 'px', 'row' => '18', 'column' => '18', 'isLinked' => true ] ],
							'elements' => [
								[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[Short promise]', 'header_size' => 'h1', 'title_color' => '#12261C' ], $type( 56, 700, 34, [ 'typography_line_height' => [ 'unit' => 'em', 'size' => 1.08 ] ] ) ), 'elements' => [] ],
								[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => array_merge( [ 'editor' => '<p>[One sentence on what the visitor gets.]</p>', 'text_color' => '#40554A' ], $type( 18, 400, 16 ) ), 'elements' => [] ],
								[ 'elType' => 'widget', 'widgetType' => 'button', 'settings' => [ 'text' => '[Main action]', 'link' => [ 'url' => '#contact' ], 'size' => 'lg', 'background_background' => 'classic', 'background_color' => '#12261C', 'button_text_color' => '#FFFFFF' ], 'elements' => [] ],
							],
						],
					],
				],
			],
		];

		// Scroll Container (0.234.0): one row and one container for each, the words first.
		$step = static fn ( string $name ): array => [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'flex_direction' => 'column', 'flex_justify_content' => 'space-between' ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => $name, 'header_size' => 'h3', 'title_color' => '#12261C' ], $type( 28, 700, 24 ) ), 'elements' => [] ],
				[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => array_merge( [ 'editor' => '<p>[One sentence on what happens.]</p>', 'text_color' => '#40554A' ], $type( 17, 400, 16 ) ), 'elements' => [] ],
			],
		];
		$steps = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'padding' => $pad( 0, 0 ) ],
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'refraction-scroll-container',
					'settings' => [
						'move' => 'trio',
						'items' => [ [ 'item_title' => 'Words', 'role' => 'middle' ], [ 'item_title' => '[First step]' ], [ 'item_title' => '[Second]' ], [ 'item_title' => '[Third]' ], [ 'item_title' => '[Fourth]' ] ],
						'text_width' => $px( 720 ),
						'box_background' => 'classic',
						'box_color' => '#EAF0EC',
						'box_padding' => $pad( 28, 28 ),
						'round' => $px( 20 ),
						'ratio' => '1',
					],
					'elements' => [
						[
							'elType' => 'container',
							'settings' => [ 'content_width' => 'full' ],
							'elements' => [
								[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[How it goes, in a few words]', 'header_size' => 'h2', 'align' => 'center', 'title_color' => '#12261C' ], $type( 48, 700, 32 ) ), 'elements' => [] ],
							],
						],
						$step( '[First step]' ),
						$step( '[Second step]' ),
						$step( '[Third step]' ),
						$step( '[Fourth step]' ),
					],
				],
			],
		];

		// Accordion Panels (0.225.0): one row per panel and one container per panel, empty when the texts say it all.
		$room = [ 'elType' => 'container', 'settings' => [ 'content_width' => 'full' ], 'elements' => [] ];
		$panels = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'boxed', 'boxed_width' => $px( 1240 ), 'flex_direction' => 'column', 'flex_gap' => [ 'unit' => 'px', 'row' => '40', 'column' => '40', 'isLinked' => true ], 'padding' => $pad( 128 ), 'padding_mobile' => $pad( 72, 20 ) ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[Where to go, or what you do]', 'header_size' => 'h2', 'title_color' => '#12261C' ], $type( 48, 700, 32 ) ), 'elements' => [] ],
				[
					'elType' => 'widget',
					'widgetType' => 'refraction-accordion-panels',
					'settings' => [
						'look' => 'pictures',
						'items' => [
							[ 'item_title' => '[First place]', 'subtitle' => '[Region or kind]', 'text' => '[One sentence about it.]' ],
							[ 'item_title' => '[Second place]', 'subtitle' => '[Region or kind]', 'text' => '[One sentence about it.]' ],
							[ 'item_title' => '[Third place]', 'subtitle' => '[Region or kind]', 'text' => '[One sentence about it.]' ],
							[ 'item_title' => '[Fourth place]', 'subtitle' => '[Region or kind]', 'text' => '[One sentence about it.]' ],
						],
					],
					'elements' => [ $room, $room, $room, $room ],
				],
			],
		];

		// Grows with the scroll (0.227.0): a container with a picture that reaches the whole screen while the page waits.
		$grow = [
			'elType' => 'container',
			'settings' => [ 'content_width' => 'full', 'flex_direction' => 'column', 'flex_justify_content' => 'center', 'flex_align_items' => 'center', 'flex_gap' => [ 'unit' => 'px', 'row' => '16', 'column' => '16', 'isLinked' => true ], 'padding' => $pad( 96 ), 'background_background' => 'classic', 'background_color' => '#12261C', 'background_position' => 'center center', 'background_size' => 'cover', 'background_overlay_background' => 'classic', 'background_overlay_color' => '#0B1811', 'background_overlay_opacity' => $px( 0.5 ), 'rf_grow' => 'fill', 'rf_grow_width' => [ 'unit' => '%', 'size' => 46 ], 'rf_grow_height' => [ 'unit' => '%', 'size' => 56 ], 'rf_grow_around' => '#FFFFFF', 'rf_grow_text' => 'end' ],
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => array_merge( [ 'title' => '[One statement about this place]', 'header_size' => 'h2', 'align' => 'center', 'title_color' => '#FFFFFF' ], $type( 64, 700, 36 ) ), 'elements' => [] ],
				[ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => array_merge( [ 'editor' => '<p>[One sentence that belongs to the picture.]</p>', 'text_color' => '#FFFFFF', 'align' => 'center' ], $type( 18, 400, 16 ) ), 'elements' => [] ],
			],
		];

		return [
			'moving pictures hero: one line of pictures crosses the screen beside the words while the page waits (Scroll Gallery widget; set each image)' => $gallery,
			'steps that come with the scroll: one container after another grows in the middle while the page waits (Scroll Container widget)' => $steps,
			'pictures that open: four places or services side by side, the pressed one grows and shows its sentence, one under the other on phones (Accordion Panels widget; set each image)' => $panels,
			'picture that fills the screen: it starts as a box in the middle and grows while the page waits, then the words come (set background_image)' => $grow,
			'floating gallery hero: a centred headline with six small pictures around it that drift with the mouse and the scroll (set each image; three hide on phones)' => $floating,
			'typographic index: big light names as full-width link rows with a thin line under each, coming in one after another (a menu of projects, tours, rooms, services)' => $index,
			'image stack: real pictures fanned out as a stack of cards (Image Stack widget), each with its own text beside it while it is in front (set each picture)' => $stack,
			'ring carousel: steps or features around a ring, the current one\'s text in the round hub; they take turns, and on phones the hub is a card with the steps as chips (Ring Carousel widget)' => $ring,
			'scroll door: one full-screen statement that opens like a book onto the next section as the page scrolls' => $doors,
			'hero: split, two-tone h1 that reveals word by word, magnetic main button, floating tilted picture' => $hero,
			'marquee band: a slanted ribbon of services that speeds up with the scroll' => $marquee,
			'bento: one big dark tile spanning two rows beside smaller tiles that come in one after another' => $bento,
			'story: a sticky heading beside steps that scroll past (sticky on desktop and tablet only)' => $story,
			'closing call: rotating words over a curved divider, a magnetic call button with a cursor label' => $cta,
		];
	}

	/** The recipes as text: one line of name and one line of JSON each. */
	public static function recipes_text(): string {
		$out = [ "SECTION RECIPES (valid settings to start from: change the colors, copy, sizes and order to fit the page; never paste all of them as they are)" ];

		foreach ( self::recipes() as $name => $element ) {
			$out[] = '- ' . $name . "\n" . wp_json_encode( $element );
		}

		return implode( "\n", $out );
	}

	/** Everything above, for a prompt. */
	public static function text( bool $with_recipes = true ): string {
		/**
		 * More lines for the guide, from the plugins that add widgets.
		 *
		 * @param string[] $notes Each one line, "What it is: widget names and exact settings".
		 */
		$notes = array_filter( (array) apply_filters( 'refraction/ask_claude/design_notes', [] ), 'is_string' );

		return implode( "\n\n", array_filter( [ self::DIRECTION, self::SIGNATURE, $notes ? "WIDGETS FOR SPECIAL WORK (only what is on here)\n- " . implode( "\n- ", $notes ) : '', $with_recipes ? self::recipes_text() : '', self::CHECKLIST ] ) );
	}
}
