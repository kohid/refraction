<?php

use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

\Refraction\Plugin::$instance->frontend->add_body_class( 'refraction-template-canvas' );

?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<?php if ( ! current_theme_supports( 'title-tag' ) ) : ?>
		<title><?php echo wp_get_document_title(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></title>
	<?php endif; ?>
	<?php wp_head(); ?>
	<?php

	// Keep the following line after `wp_head()` call, to ensure it's not overridden by another templates.
	Utils::print_unescaped_internal_string( Utils::get_meta_viewport( 'canvas' ) );
	?>
</head>
<body <?php body_class(); ?>>
	<?php
	wp_body_open();

	/**
	 * Before canvas page template content.
	 *
	 * Fires before the content of Refraction canvas page template.
	 *
	 * @since 1.0.0
	 */
	do_action( 'refraction/page_templates/canvas/before_content' );

	$module = apply_filters( 'refraction/render_mode/module', 'page-templates' );

	$printer = \Refraction\Plugin::$instance->modules_manager->get_modules( $module );

	if ( method_exists( $printer, 'print_main' ) ) {
		$printer->print_main();
	} else {
		$printer->print_content();
	}

	/**
	 * After canvas page template content.
	 *
	 * Fires after the content of Refraction canvas page template.
	 *
	 * @since 1.0.0
	 */
	do_action( 'refraction/page_templates/canvas/after_content' );

	wp_footer();
	?>
	</body>
</html>
