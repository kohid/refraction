<?php
/**
 * One of everything Site Settings style, for the preview of Refraction > Site Settings. Shown in this site's own
 * theme and CSS, without its header and footer.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}
$rf_kit = \Refraction\Plugin::$instance->kits_manager->get_active_kit_for_frontend();
$rf_heads = [
	'h1' => __( 'Heading 1: the title of a page', 'refraction' ),
	'h2' => __( 'Heading 2: the start of a section', 'refraction' ),
	'h3' => __( 'Heading 3: a smaller title', 'refraction' ),
	'h4' => __( 'Heading 4: a card or a list', 'refraction' ),
	'h5' => __( 'Heading 5', 'refraction' ),
	'h6' => __( 'Heading 6', 'refraction' ),
];
?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="robots" content="noindex">
	<title><?php echo esc_html__( 'Style samples', 'refraction' ); ?></title>
	<?php wp_head(); ?>
	<style>
		.rf-samples { padding-block: 40px; }
		.rf-samples > .e-con-inner, .rf-samples-in { width: min(100% - 40px, var(--container-max-width, 1140px)); margin-inline: auto; display: grid; gap: 40px; }
		.rf-samples :is(h1, h2, h3, h4, h5, h6) { margin-block: 0 12px; }
		.rf-samples-colors { display: flex; flex-wrap: wrap; gap: 12px; list-style: none; margin: 0; padding: 0; }
		.rf-samples-colors li { display: grid; gap: 6px; font-size: 13px; }
		.rf-samples-colors i { width: 88px; height: 56px; border-radius: 6px; border: 1px solid rgba(128,128,128,.3); }
		.rf-samples-row { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
		.rf-samples-form { display: grid; gap: 16px; max-width: 520px; }
		.rf-samples-form :is(input:not([type=checkbox]), select, textarea) { width: 100%; box-sizing: border-box; }
		/* What the Button widget gives itself until Buttons is the default. */
		body:not(.rf-theme-buttons) .rf-samples a.refraction-button { background: var(--e-global-color-accent); color: #fff; text-decoration: none; }
		.rf-samples svg { display: block; width: 100%; height: auto; }
		.rf-samples-picture { max-width: 420px; }
	</style>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<main class="rf-samples e-con">
	<div class="rf-samples-in">
		<ul class="rf-samples-colors" id="global-colors">
			<?php foreach ( array_merge( (array) $rf_kit->get_settings( 'system_colors' ), (array) $rf_kit->get_settings( 'custom_colors' ) ) as $rf_color ) : ?>
				<?php if ( ! empty( $rf_color['_id'] ) ) : ?>
					<li><i style="background: var(--e-global-color-<?php echo esc_attr( $rf_color['_id'] ); ?>)"></i><?php echo esc_html( $rf_color['title'] ?? '' ); ?></li>
				<?php endif; ?>
			<?php endforeach; ?>
		</ul>
		<section>
			<?php foreach ( $rf_heads as $rf_tag => $rf_text ) : ?>
				<<?php echo $rf_tag; // phpcs:ignore WordPress.Security.EscapeOutput ?>><?php echo esc_html( $rf_text ); ?></<?php echo $rf_tag; // phpcs:ignore WordPress.Security.EscapeOutput ?>>
			<?php endforeach; ?>
			<p><?php echo esc_html__( 'This is body text. It is what people read most, so look at its size, its color on the background and the space between the lines. A paragraph goes on for a few lines to show how the text sits in the width of the content.', 'refraction' ); ?></p>
			<p><?php echo esc_html__( 'A second paragraph, with', 'refraction' ); ?> <a href="#global-colors"><?php echo esc_html__( 'a link inside it', 'refraction' ); ?></a>.</p>
		</section>
		<div class="rf-samples-row">
			<div class="refraction-element refraction-widget refraction-widget-button"><div class="refraction-widget-container"><div class="refraction-button-wrapper"><a class="refraction-button refraction-button-link refraction-size-sm" href="#global-colors"><span class="refraction-button-content-wrapper"><span class="refraction-button-text"><?php echo esc_html__( 'Button widget', 'refraction' ); ?></span></span></a></div></div></div>
			<button type="button"><?php echo esc_html__( 'Plain button', 'refraction' ); ?></button>
		</div>
		<div class="rf-samples-picture refraction-widget-image"><img alt="<?php echo esc_attr__( 'A sample picture', 'refraction' ); ?>" width="840" height="500" src="<?php echo esc_url( REFRACTION_ASSETS_URL . 'images/placeholder.png' ); ?>"></div>
		<form class="rf-samples-form" onsubmit="return false">
			<p><label for="rf-s-name"><?php echo esc_html__( 'Name', 'refraction' ); ?></label><input id="rf-s-name" type="text" placeholder="<?php echo esc_attr__( 'Your name', 'refraction' ); ?>"></p>
			<p><label for="rf-s-what"><?php echo esc_html__( 'Choose one', 'refraction' ); ?></label><select id="rf-s-what"><option><?php echo esc_html__( 'First choice', 'refraction' ); ?></option><option><?php echo esc_html__( 'Second choice', 'refraction' ); ?></option></select></p>
			<p><label for="rf-s-text"><?php echo esc_html__( 'Message', 'refraction' ); ?></label><textarea id="rf-s-text" rows="3"></textarea></p>
		</form>
	</div>
</main>
<?php wp_footer(); ?>
</body>
</html>
