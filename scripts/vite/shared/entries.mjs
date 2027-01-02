import { resolveFromRoot } from './paths.mjs';

export const PRODUCTION_SUFFIX = '.min';

/**
 * Entries of the `base` bundle: editor, admin, app and module specific scripts.
 *
 * `editor` intentionally lists three sources; they are concatenated into a single bundle in
 * declaration order, which the jQuery plugins it opens with depend on.
 */
export const BASE_ENTRIES = {
	editor: [
		'assets/dev/js/editor/utils/jquery-serialize-object.js',
		'assets/dev/js/editor/utils/jquery-html5-dnd.js',
		'assets/dev/js/editor/editor.js',
	],
	admin: 'assets/dev/js/admin/admin.js',
	'admin-feedback': 'assets/dev/js/admin/admin-feedback.js',
	common: 'core/common/assets/js/common.js',
	'vendors-redux': 'core/common/assets/js/vendors-redux.js',
	'dev-tools': 'modules/dev-tools/assets/js/index.js',
	'refraction-admin-bar': 'modules/admin-bar/assets/js/frontend/module.js',
	gutenberg: 'assets/dev/js/admin/gutenberg.js',
	'new-template': 'assets/dev/js/admin/new-template/new-template.js',
	app: 'app/assets/js/index.js',
	'app-loader': 'app/assets/js/app-loader',
	'app-packages': 'app/assets/js/app-packages',
	'beta-tester': 'assets/dev/js/admin/beta-tester/beta-tester.js',
	'common-modules': 'core/common/assets/js/modules',
	'editor-modules': 'assets/dev/js/editor/modules.js',
	'admin-modules': 'assets/dev/js/admin/modules.js',
	'editor-document': 'assets/dev/js/editor/editor-document.js',
	'admin-top-bar': 'modules/admin-top-bar/assets/js/admin.js',
	checklist: 'modules/checklist/assets/js/editor.js',
	'nested-elements': 'modules/nested-elements/assets/js/editor/index.js',
	'nested-tabs': 'modules/nested-tabs/assets/js/editor/index.js',
	'nested-accordion': 'modules/nested-accordion/assets/js/editor/index.js',
	'off-canvas': 'modules/off-canvas/assets/js/editor/index.js',
	'mega-menu': 'modules/mega-menu/assets/js/editor/index.js',
	'nested-carousel': 'modules/nested-carousel/assets/js/editor/index.js',
	'flip-book': 'modules/flip-book/assets/js/editor/index.js',
	'timed-slides': 'modules/timed-slides/assets/js/editor/index.js',
	'image-stack': 'modules/image-stack/assets/js/editor/index.js',
	'accordion-panels': 'modules/accordion-panels/assets/js/editor/index.js',
	'scroll-gallery': 'modules/scroll-gallery/assets/js/editor/index.js',
	'dynamic-tabs': 'modules/dynamic-tabs/assets/js/editor/index.js',
	'ring-diagram': 'modules/ring-diagram/assets/js/editor/index.js',
	'focus-stack': 'modules/focus-stack/assets/js/editor/index.js',
	'showcase-wheel': 'modules/showcase-wheel/assets/js/editor/index.js',
	'dynamic-container': 'modules/dynamic-container/assets/js/editor/index.js',
	'floating-container': 'modules/floating-container/assets/js/editor/index.js',
	'content-text': 'modules/content-text/assets/js/editor.js',
	'user-profile': 'modules/user-profile/assets/js/editor.js',
	timeline: 'modules/timeline/assets/js/editor/index.js',
	'connector-steps': 'modules/connector-steps/assets/js/editor/index.js',
	'pin-board': 'modules/pin-board/assets/js/editor/index.js',
	'hotspot-editor': 'modules/pro-widgets/assets/js/editor/hotspot/index.js',
	'records-dashboard': 'modules/records-dashboard/assets/js/editor/index.js',
	'container-converter': 'modules/container-converter/assets/js/editor/module.js',
	'web-cli': 'modules/web-cli/assets/js/index.js',
	'import-export-admin': 'app/modules/import-export/assets/js/admin.js',
	'import-export-customization-admin': 'app/modules/import-export-customization/assets/js/admin.js',
	'editor-one-admin': 'modules/editor-one/assets/js/admin.js',
	'kit-elements-defaults-editor': 'modules/kit-elements-defaults/assets/js/editor/index.js',
	'editor-loader': 'core/editor/loader/js/editor-loader.js',
	'editor-environment': 'core/editor/loader/js/editor-environment.js',
	'responsive-bar': 'assets/dev/js/editor/regions/responsive-bar/index.js',
	'element-manager-admin': 'modules/element-manager/assets/js/admin.js',
	'media-hints': 'assets/dev/js/admin/hints/media.js',
	styleguide: 'modules/styleguide/assets/js/styleguide.js',
	'styleguide-app-initiator': 'modules/styleguide/assets/js/styleguide-app-initiator.js',
	'refraction-workspace': 'modules/editor-one/assets/js/workspace.js',
	'site-settings': 'modules/site-settings/assets/js/app.js',
	'editor-one-menu': 'modules/editor-one/assets/js/admin-menu/app.js',
	'e-wc-product-editor': 'modules/wc-product-editor/assets/js/e-wc-product-editor.js',
	'floating-elements-modal': 'assets/dev/js/admin/floating-elements/new-floating-elements.js',
	'assets-manager': 'modules/assets-manager/assets/js/assets-manager.js',
	'theme-builder-editor': 'modules/theme-builder/assets/js/index.js',
	'header-scroll-frontend': 'modules/theme-builder/assets/js/header/frontend.js',
	'header-scroll-editor': 'modules/theme-builder/assets/js/header/editor.js',
	'theme-builder-admin': 'modules/theme-builder/assets/js/admin.js',
	'woocommerce-frontend': 'modules/woocommerce/assets/js/woocommerce-frontend.js',
	'loop-builder-editor': 'modules/loop-builder/assets/js/editor.js',
	'loop-builder-frontend': 'modules/loop-builder/assets/js/frontend.js',
	'forms-frontend': 'modules/forms/assets/js/frontend.js',
	'popups-frontend': 'modules/popups/assets/js/frontend.js',
	'custom-code-admin': 'modules/custom-code/assets/js/admin.js',
	'form-builder-admin': 'modules/form-builder/assets/js/admin.js',
	'form-builder-frontend': 'modules/form-builder/assets/js/frontend.js',
	'form-builder-editor': 'modules/form-builder/assets/js/editor/index.js',
	'form-builder-wizard': 'modules/form-builder/assets/js/wizard.js',
	'display-conditions-editor': 'modules/display-conditions/assets/js/editor.js',
	'custom-css-editor': 'modules/custom-css/assets/js/editor.js',
	'motion-effects-frontend': 'modules/motion-effects/assets/js/motion.js',
	'reveal-frontend': 'modules/motion-effects/assets/js/reveal.js',
	'grow-frontend': 'modules/motion-effects/assets/js/grow.js',
	'grow-editor': 'modules/motion-effects/assets/js/grow-editor.js',
	'page-scroll-frontend': 'modules/motion-effects/assets/js/page-scroll.js',
	'page-scroll-editor': 'modules/motion-effects/assets/js/page-scroll-editor.js',
	'build-scene-frontend': 'modules/build-scene/assets/js/frontend.js',
	'product-viewer-frontend': 'modules/build-scene/assets/js/product/loader.js',
	'scroll-sequence-frontend': 'modules/build-scene/assets/js/sequence-frontend.js',
	'build-scene-editor': 'modules/build-scene/assets/js/editor.js',
	'ask-claude-screen': 'modules/ask-claude/assets/js/screen.js',
	'ask-claude-admin-bar': 'modules/ask-claude/assets/js/admin-bar.js',
	'sticky-frontend': 'modules/motion-effects/assets/js/sticky.js',
	'card-stack-frontend': 'modules/card-motion/assets/js/card-stack.js',
	'slides-cards-frontend': 'modules/card-motion/assets/js/slides-cards.js',
	'marquee-frontend': 'modules/interactions/assets/js/marquee.js',
	'interactions-frontend': 'modules/interactions/assets/js/interactions.js',
	'vendors-anime': 'assets/dev/js/frontend/vendors-anime.js',
	'hover-motion-frontend': 'modules/hover-motion/assets/js/hover-motion.js',
	'design-copy-frontend': 'modules/design-copy/assets/js/frontend.js',
	'floating-motion-frontend': 'modules/floating-motion/assets/js/floating-motion.js',
	'skeleton-frontend': 'modules/skeleton/assets/js/skeleton.js',
	'editor-refresh': 'modules/editor-refresh/assets/js/index.js',
	'pages-frontend': 'modules/interactions/assets/js/pages.js',
	'doors-frontend': 'modules/interactions/assets/js/doors.js',
	'doors-editor': 'modules/interactions/assets/js/doors-editor.js',
	'phone-showcase-frontend': 'modules/interactions/assets/js/phone-showcase.js',
	'dashboard-frontend': 'modules/dashboard-widgets/assets/js/dashboard.js',
	'dashboard-editor': 'modules/dashboard-widgets/assets/js/dashboard-editor.js',
	'highlight-preview': 'modules/highlight-words/assets/js/highlight-preview.js',
	'live-background-frontend': 'modules/live-background/assets/js/live-background.js',
	'organic-fx': 'modules/organic-fx/assets/js/organic-fx.js',
	'organic-fx-editor': 'modules/organic-fx/assets/js/organic-fx-editor.js',
	'connector-editor': 'modules/connector/assets/js/editor.js',
	'animated-button-editor': 'modules/animated-button/assets/js/editor.js',
	'library-images': 'modules/image-optimizer/assets/js/admin/library-images.js',
	'agents-ready': 'modules/agents/assets/js/admin/agents-ready.js',
};

/**
 * Entries of the `frontend` bundle. Built separately from `base` so that the two groups
 * cannot collide, matching the distinct Webpack `uniqueName` values they used to carry.
 */
export const FRONTEND_ENTRIES = {
	'frontend-modules': 'assets/dev/js/frontend/modules.js',
	frontend: 'assets/dev/js/frontend/frontend.js',
};

export const QUNIT_ENTRIES = {
	'vendors-redux': BASE_ENTRIES[ 'vendors-redux' ],
	'dev-tools': BASE_ENTRIES[ 'dev-tools' ],
	'common-modules': BASE_ENTRIES[ 'common-modules' ],
	'web-cli': BASE_ENTRIES[ 'web-cli' ],
	common: BASE_ENTRIES.common,
	'editor-modules': BASE_ENTRIES[ 'editor-modules' ],
	'editor-document': BASE_ENTRIES[ 'editor-document' ],
	'qunit-tests': 'tests/qunit/main.js',
};

export function toEntrySources( entry ) {
	return ( Array.isArray( entry ) ? entry : [ entry ] ).map( ( source ) => resolveFromRoot( source ) );
}

export function withProductionSuffix( entryName ) {
	return `${ entryName }${ PRODUCTION_SUFFIX }`;
}
