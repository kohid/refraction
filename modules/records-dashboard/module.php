<?php
namespace Refraction\Modules\RecordsDashboard;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\RecordsDashboard\Classes\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Records Dashboard (0.129.0): pages for working with Form Builder records (bookings and the like) on the site.
 *
 * - Sidebar Panel: a container docked to the left or right edge, floating beside it or kept in the page, that folds
 *   into a button and a drawer on small screens (a menu on the left, details on the right).
 * - Records Table: a collection's records with the columns you arrange, search, status and date filters, sorting,
 *   pages and a CSV export; a row opens an Off-Canvas and shows the record in Record Details.
 * - Record Details: the chosen record laid out in sections, with Call / Email and status buttons.
 *
 * - Record fields (0.168.0): one widget for each Form Builder field type, showing that field of the chosen record.
 *
 * The Records widgets and the Record fields are offered only while a Dashboard template is edited (dashboard-pages).
 *
 * Records are never public: each widget says who may see them (signed in at least) and the server checks it again.
 */
class Module extends BaseModule {

	const CATEGORY = 'refraction-records';

	/** One Record field widget for each Form Builder field type (0.168.0), in the Record Fields category. */
	const FIELD_WIDGETS = [ 'Record_Actions', 'Record_Status', 'Record_Reference', 'Record_Total_Amount', 'Record_Itemization', 'Record_Field_Text', 'Record_Field_Address', 'Record_Field_Textarea', 'Record_Field_Name', 'Record_Field_Number', 'Record_Field_Currency', 'Record_Field_Email', 'Record_Field_Phone', 'Record_Field_Url', 'Record_Field_Country', 'Record_Field_Date', 'Record_Field_Time', 'Record_Field_Datetime', 'Record_Field_Select', 'Record_Field_Radio', 'Record_Field_Checkbox', 'Record_Field_Choice_Set', 'Record_Field_Toggle', 'Record_Field_Rating', 'Record_Field_File', 'Record_Field_Signature', 'Record_Field_Hidden', 'Record_Field_Total', 'Record_Field_Promo', 'Record_Field_Account' ];

	public function get_name() {
		return 'records-dashboard';
	}

	protected function get_widgets() {
		return array_merge( [ 'Sidebar_Panel', 'Records_Table', 'Record_Details' ], self::FIELD_WIDGETS );
	}

	public function __construct() {
		parent::__construct();

		new Ajax();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );

		add_action( 'refraction/elements/categories_registered', static function ( $elements_manager ) {
			$elements_manager->add_category( self::CATEGORY, [
				'title' => esc_html__( 'Records', 'refraction' ),
				'icon' => 'rficon-table',
				'active' => true,
			] );
			$elements_manager->add_category( Base\Record_Field::CATEGORY, [
				'title' => esc_html__( 'Record Fields', 'refraction' ),
				'icon' => 'rficon-form-horizontal',
				'active' => true,
			] );
		} );

		add_action( 'refraction/editor/before_enqueue_scripts', function () {
			wp_enqueue_script( $this->get_name(), $this->get_js_assets_url( $this->get_name() ), [
				'nested-elements',
			], REFRACTION_VERSION, true );
			wp_add_inline_script( $this->get_name(), 'window.refractionRecordsFields = ' . wp_json_encode( Classes\Records_View::fields_by_collection() ) . ';', 'before' );
		} );
	}

	/**
	 * At build time `/modules/records-dashboard/assets/scss/frontend.scss` is compiled to
	 * `/assets/css/widget-records-dashboard.min.css`.
	 */
	public function register_styles() {
		wp_register_style(
			'widget-records-dashboard',
			$this->get_css_assets_url( 'widget-records-dashboard', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}
