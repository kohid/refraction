<?php
namespace Refraction\Modules\TabbedMenu\Widgets;

use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\ProWidgets\Base\Pro_Widget;
use Refraction\Modules\TabbedMenu\Classes\Controls;
use Refraction\Modules\TabbedMenu\Classes\Menu_Tree;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Tabbed Menu: a button, a panel of tabs, links and their submenus. */
class Tabbed_Menu extends Pro_Widget {

	use Controls;

	const ROOT = '{{WRAPPER}} .rf-tm';

	/** Stands for the lines while the Button widget draws the button. */
	const MARK = 'rf-tm-mark-here';

	const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5l5 5 5-5"/></svg>';

	/** @var int Counts the submenus, for their ids. */
	private $subs = 0;

	public function get_name() {
		return 'refraction-tabbed-menu';
	}

	public function get_title() {
		return esc_html__( 'Tabbed Menu', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-tabs';
	}

	public function get_keywords() {
		return [ 'menu', 'navigation', 'nav', 'tabs', 'submenu', 'hamburger', 'burger', 'dropdown', 'links', 'header', 'panel' ];
	}

	/** It marks the page somebody is on: never kept in the element cache. */
	protected function is_dynamic_content(): bool {
		return true;
	}

	public function get_style_depends(): array {
		return [ 'widget-tabbed-menu' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$tabs = Menu_Tree::from_rows( (array) ( $s['items'] ?? [] ), static fn( string $menu ): array => '' === $menu ? [] : (array) wp_get_nav_menu_items( $menu, [ 'update_post_term_cache' => false ] ) );

		if ( ! $tabs ) {
			$this->render_editor_hint( __( 'Add a tab and links to this menu.', 'refraction' ) );
			return;
		}

		[ $tabs, $open ] = Menu_Tree::mark( $tabs, $this->here(), home_url( '/' ) );
		$open = 'first' === $s['first'] ? 0 : $open;
		$id = 'rf-tm-' . $this->get_id();
		$button = 'button' === $s['display'];
		$many = count( $tabs ) > 1;
		$this->subs = 0;

		$this->add_render_attribute( 'root', [
			'class' => [ 'rf-tm', $button ? 'rf-tm--button' : 'rf-tm--page', 'rf-tm--arrow-' . $s['arrow_place'], 'rf-tm--hover-' . $s['link_hover'], 'yes' === $s['arrow_turn'] ? 'rf-tm--turn' : '' ],
			'aria-label' => $s['nav_label'],
			'data-side' => $s['panel_side'],
			'data-sub' => 'under',
			'data-tm' => (string) wp_json_encode( [
				'sub' => $s['sub_open'],
				'side' => $s['sub_side'],
				'hold' => (int) ( $s['sub_hold']['size'] ?? 300 ),
				'press' => $s['press'],
				'opens' => $s['opens'],
				'changes' => $s['changes'],
				'follow' => 'yes' === $s['follow'],
				'speed' => max( 1, (int) ( $s['duration']['size'] ?? 260 ) ),
				'preview' => $s['preview'],
				'words' => [ __( 'Open menu', 'refraction' ), __( 'Close menu', 'refraction' ) ],
			] ),
		] );
		?>
		<nav <?php $this->print_render_attribute_string( 'root' ); ?>>
			<?php $button && $this->print_button( $s, $id ); ?>
			<div class="rf-tm__panel" id="<?php echo esc_attr( $id ); ?>"<?php echo $button ? ' hidden' : ''; ?>>
				<?php if ( $many ) : ?>
					<div class="rf-tm__tabs" role="tablist" aria-label="<?php echo esc_attr( $s['nav_label'] ); ?>">
						<?php foreach ( $tabs as $i => $tab ) : ?>
							<button type="button" role="tab" class="rf-tm__tab" id="<?php echo esc_attr( "$id-t$i" ); ?>" aria-controls="<?php echo esc_attr( "$id-s$i" ); ?>" aria-selected="<?php echo $i === $open ? 'true' : 'false'; ?>" tabindex="<?php echo $i === $open ? '0' : '-1'; ?>" data-row="<?php echo (int) $tab['row']; ?>"><?php $this->print_words( $tab ); ?></button>
						<?php endforeach; ?>
					</div>
				<?php endif; ?>
				<div class="rf-tm__sheets">
					<?php foreach ( $tabs as $i => $tab ) : ?>
						<div class="rf-tm__sheet" id="<?php echo esc_attr( "$id-s$i" ); ?>"<?php echo $many ? ' role="tabpanel" aria-labelledby="' . esc_attr( "$id-t$i" ) . '"' : ''; ?><?php echo $i === $open ? '' : ' hidden'; ?>>
							<ul class="rf-tm__list"><?php $this->print_links( $tab['links'], $id, $s ); ?></ul>
						</div>
					<?php endforeach; ?>
				</div>
			</div>
		</nav>
		<?php
	}

	/** The address of the page being shown. In Edit Mode, the one being edited. */
	private function here(): string {
		if ( \Refraction\Plugin::$instance->editor->is_edit_mode() || wp_doing_ajax() ) {
			return (string) get_permalink();
		}

		$home = wp_parse_url( home_url() );

		return ( $home['scheme'] ?? 'http' ) . '://' . ( $home['host'] ?? '' ) . esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ?? '/' ) );
	}

	private function print_button( array $s, string $id ): void {
		$words = trim( (string) ( $s['opn_text'] ?? '' ) );
		$icon = static fn( $value ) => '<span class="rf-tm__icon">' . Icons_Manager::try_get_icon_html( (array) $value, [ 'aria-hidden' => 'true' ] ) . '</span>';

		switch ( $s['mark'] ) {
			case 'none':
				$mark = '';
				$words = '' === $words ? __( 'Menu', 'refraction' ) : $words;
				break;
			case 'icon':
				$mark = $icon( $s['mark_icon'] ) . $icon( $s['mark_icon_open'] );
				break;
			default:
				$mark = str_repeat( '<i></i>', 'two' === $s['mark'] ? 2 : 3 );
		}

		$html = Part_Render::as_button( Part_Render::html( $this, 'button', 'opn', $s, [ 'text' => self::MARK, 'link' => [] ] ), 'rf-tm__button', array_filter( [
			'aria-expanded' => 'false',
			'aria-controls' => $id,
			'aria-label' => '' === $words ? __( 'Open menu', 'refraction' ) : '',
		] ) );
		$html = str_replace( self::MARK, ( $mark ? '<span class="rf-tm__mark rf-tm__mark--' . esc_attr( $s['mark'] ) . '" aria-hidden="true">' . $mark . '</span>' : '' ) . ( '' === $words ? '' : '<span class="rf-tm__label">' . esc_html( $words ) . '</span>' ), $html );

		echo '<div class="rf-tm__open' . ( '' === $words ? '' : ' has-label' ) . '">' . $html . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built by the Button widget; the words are escaped above.
	}

	/** Icon and words of a tab or link; typing its text in the panel changes it in place. */
	private function print_words( array $one ): void {
		if ( ! empty( $one['icon']['value'] ) ) {
			echo '<span class="rf-tm__icon">';
			Icons_Manager::render_icon( $one['icon'], [ 'aria-hidden' => 'true' ] );
			echo '</span>';
		}

		$bind = '';

		if ( $one['row'] && \Refraction\Plugin::$instance->editor->is_edit_mode() ) {
			$bind = sprintf( ' data-binding-type="repeater-item" data-binding-repeater-name="items" data-binding-index="%d" data-binding-setting="label" data-binding-config="%s"', $one['row'], esc_attr( wp_json_encode( [ 'label' => [ 'editType' => 'lines', 'emptyRenders' => true ] ] ) ) );
		}

		// The words of a WordPress menu may hold markup, as in the Nav Menu widget.
		echo '<span class="rf-tm__text"' . $bind . '>' . ( $one['row'] ? esc_html( $one['label'] ) : wp_kses_post( $one['label'] ) ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the binding is escaped above.
	}

	private function print_links( array $links, string $id, array $s ): void {
		foreach ( $links as $link ) {
			$has = (bool) $link['links'];
			$sub = $has ? $id . '-m' . ( ++$this->subs ) : '';
			$name = wp_strip_all_tags( $link['label'] );
			?>
			<li class="rf-tm__item<?php echo $has ? ' has-sub' : ''; ?>" data-row="<?php echo (int) $link['row']; ?>">
				<div class="rf-tm__row">
					<?php $this->print_link( $link ); ?>
					<?php if ( $has ) : ?>
						<button type="button" class="rf-tm__more" aria-expanded="false" aria-controls="<?php echo esc_attr( $sub ); ?>" aria-label="<?php /* translators: %s: The name of a link. */ echo esc_attr( sprintf( __( 'Links under %s', 'refraction' ), $name ) ); ?>"><span class="rf-tm__arrow" aria-hidden="true">
						<?php
						if ( empty( $s['arrow_icon']['value'] ) ) {
							echo self::ARROW; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a constant.
						} else {
							Icons_Manager::render_icon( $s['arrow_icon'], [ 'aria-hidden' => 'true' ] );
						}
						?>
						</span></button>
					<?php endif; ?>
				</div>
				<?php if ( $has ) : ?>
					<ul class="rf-tm__sub" id="<?php echo esc_attr( $sub ); ?>"><?php $this->print_links( $link['links'], $id, $s ); ?></ul>
				<?php endif; ?>
			</li>
			<?php
		}
	}

	private function print_link( array $link ): void {
		$class = 'rf-tm__link' . ( $link['state'] ? ' is-current is-' . $link['state'] : '' );
		$tag = 'span';
		$attributes = 'class="' . esc_attr( $class ) . '"';

		if ( '' !== $link['url'] ) {
			$tag = 'a';
			$key = 'link' . $link['row'] . '-' . $this->subs . '-' . md5( $link['url'] . $link['label'] );
			$this->add_render_attribute( $key, 'class', $class, true );

			if ( $link['link'] ) {
				$this->add_link_attributes( $key, $link['link'], true );
			} else {
				$this->add_render_attribute( $key, 'href', esc_url( $link['url'] ), true );
				$link['new'] && $this->add_render_attribute( $key, 'target', '_blank', true );
				$link['rel'] && $this->add_render_attribute( $key, 'rel', $link['rel'], true );
			}

			if ( 'current' === $link['state'] ) {
				$this->add_render_attribute( $key, 'aria-current', 'page', true );
			}

			$attributes = $this->get_render_attribute_string( $key );
		}

		echo '<' . $tag . ' ' . $attributes . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- attributes are escaped by get_render_attribute_string().
		$this->print_words( $link );
		echo '</' . $tag . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a or span.
	}
}
