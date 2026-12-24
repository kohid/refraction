<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Starting lists of fields by kind of business, for Profile Details' "Use these fields" button. A list asks only for
 * what that business needs to serve the person; rows are plain rows of the widget and can all be changed.
 */
class Presets {

	/** Business => name. */
	public static function names(): array {
		return array_map( static fn( array $preset ): string => $preset[0], self::all() );
	}

	/** Business => rows, for the editor. */
	public static function rows(): array {
		return array_map( static fn( array $preset ): array => $preset[1], self::all() );
	}

	private static function own( string ...$fields ): array {
		return array_map( static fn( string $field ): array => [ 'field' => $field ], $fields );
	}

	private static function add( string $key, string $label, string $type = 'text', array $more = [] ): array {
		if ( isset( $more['options'] ) ) {
			$more['options'] = implode( "\n", $more['options'] );
		}

		return [ 'field' => 'custom', 'key' => $key, 'label' => $label, 'type' => $type ] + $more;
	}

	private static function contact(): array {
		return self::add( 'contact_by', __( 'How should we contact you?', 'refraction' ), 'choices', [ 'options' => [ __( 'Email', 'refraction' ), __( 'Phone', 'refraction' ), __( 'Text message', 'refraction' ) ] ] );
	}

	private static function news(): array {
		return self::add( 'newsletter', __( 'Newsletter', 'refraction' ), 'select', [ 'options' => [ __( 'Every week', 'refraction' ), __( 'Once a month', 'refraction' ), __( 'Never', 'refraction' ) ] ] );
	}

	private static function all(): array {
		$person = self::own( 'first_name', 'last_name', 'email', 'phone' );
		$home = self::own( 'address', 'city', 'zip_code' );
		$staff = [ 'who' => 'staff' ];
		$wide = [ 'wide' => 'yes' ];
		$birthday = self::add( 'birthday', __( 'Date of birth', 'refraction' ), 'date' );
		$emergency = self::add( 'emergency_contact', __( 'Emergency contact', 'refraction' ), 'text', [ 'help' => __( 'A name and a phone number', 'refraction' ) ] );

		return [
			'any' => [ __( 'Any business', 'refraction' ), array_merge( $person, $home, [ self::contact(), self::news() ] ) ],
			'beauty' => [ __( 'Salon, barber or spa', 'refraction' ), array_merge( $person, [
				$birthday,
				self::add( 'stylist', __( 'Favourite stylist or therapist', 'refraction' ) ),
				self::add( 'allergies', __( 'Allergies or sensitivities', 'refraction' ), 'textarea', $wide ),
				self::contact(),
			] ) ],
			'clinic' => [ __( 'Clinic, dentist or therapist', 'refraction' ), array_merge( $person, [ $birthday ], $home, [
				$emergency,
				self::add( 'practitioner', __( 'Your practitioner', 'refraction' ), 'text', $staff ),
				self::add( 'access_needs', __( 'Access needs', 'refraction' ), 'textarea', $wide ),
				self::contact(),
			] ) ],
			'fitness' => [ __( 'Gym, studio or sports club', 'refraction' ), array_merge( $person, [
				self::add( 'plan', __( 'Membership', 'refraction' ), 'text', $staff ),
				self::add( 'renews', __( 'Renews on', 'refraction' ), 'date', $staff ),
				self::add( 'goal', __( 'Main goal', 'refraction' ), 'select', [ 'options' => [ __( 'Get stronger', 'refraction' ), __( 'Lose weight', 'refraction' ), __( 'Move better', 'refraction' ), __( 'Train for an event', 'refraction' ) ] ] ),
				$emergency,
			] ) ],
			'food' => [ __( 'Restaurant, cafe or catering', 'refraction' ), array_merge( $person, [
				self::add( 'diet', __( 'Diet', 'refraction' ), 'choices', [ 'options' => [ __( 'Vegetarian', 'refraction' ), __( 'Vegan', 'refraction' ), __( 'Gluten free', 'refraction' ), __( 'Dairy free', 'refraction' ), __( 'Halal', 'refraction' ), __( 'Kosher', 'refraction' ) ] ] + $wide ),
				self::add( 'allergies', __( 'Allergies', 'refraction' ) ),
				self::add( 'table', __( 'Favourite table', 'refraction' ) ),
				self::add( 'birthday', __( 'Birthday', 'refraction' ), 'date' ),
			] ) ],
			'property' => [ __( 'Property or letting agent', 'refraction' ), array_merge( $person, [
				self::add( 'looking_to', __( 'I want to', 'refraction' ), 'choices', [ 'options' => [ __( 'Buy', 'refraction' ), __( 'Rent', 'refraction' ), __( 'Sell', 'refraction' ), __( 'Let', 'refraction' ) ] ] ),
				self::add( 'budget', __( 'Highest price', 'refraction' ), 'number' ),
				self::add( 'areas', __( 'Areas I like', 'refraction' ) ),
				self::add( 'bedrooms', __( 'Bedrooms at least', 'refraction' ), 'number' ),
				self::add( 'agent', __( 'Your agent', 'refraction' ), 'text', $staff ),
			] ) ],
			'motor' => [ __( 'Garage, car hire or taxi', 'refraction' ), array_merge( $person, $home, [
				self::add( 'vehicle', __( 'Vehicle', 'refraction' ), 'text', [ 'help' => __( 'Make and model', 'refraction' ) ] ),
				self::add( 'registration', __( 'Registration', 'refraction' ) ),
				self::add( 'service_due', __( 'Next service', 'refraction' ), 'date', $staff ),
			] ) ],
			'home' => [ __( 'Cleaning, trades or home services', 'refraction' ), array_merge( $person, $home, [
				self::add( 'property_type', __( 'Type of property', 'refraction' ), 'select', [ 'options' => [ __( 'Flat', 'refraction' ), __( 'House', 'refraction' ), __( 'Office', 'refraction' ), __( 'Shop', 'refraction' ) ] ] ),
				self::add( 'parking', __( 'Parking', 'refraction' ) ),
				self::add( 'pets', __( 'Pets at home', 'refraction' ), 'toggle' ),
				self::add( 'notes', __( 'What should we know before we visit?', 'refraction' ), 'textarea', $wide ),
			] ) ],
			'learning' => [ __( 'School, tutor or courses', 'refraction' ), array_merge( $person, [
				self::add( 'level', __( 'Level', 'refraction' ), 'text', $staff ),
				self::add( 'subjects', __( 'Subjects', 'refraction' ) ),
				$emergency,
				self::add( 'about_learning', __( 'What helps you learn?', 'refraction' ), 'textarea', $wide ),
			] ) ],
			'office' => [ __( 'Lawyer, accountant or agency', 'refraction' ), array_merge( $person, [
				self::add( 'company', __( 'Company', 'refraction' ) ),
				self::add( 'job_title', __( 'Job title', 'refraction' ) ),
				self::add( 'tax_number', __( 'Company tax number', 'refraction' ) ),
				self::add( 'manager', __( 'Your contact here', 'refraction' ), 'text', $staff ),
				self::contact(),
			] ) ],
			'travel' => [ __( 'Hotel, travel or tours', 'refraction' ), array_merge( $person, [
				self::add( 'nationality', __( 'Nationality', 'refraction' ) ),
				self::add( 'room', __( 'Room I prefer', 'refraction' ), 'select', [ 'options' => [ __( 'Quiet', 'refraction' ), __( 'With a view', 'refraction' ), __( 'Near the lift', 'refraction' ), __( 'Step-free', 'refraction' ) ] ] ),
				self::add( 'diet', __( 'Diet', 'refraction' ) ),
				$emergency,
			] ) ],
			'pets' => [ __( 'Vet, groomer or pet care', 'refraction' ), array_merge( $person, [
				self::add( 'pet_name', __( 'Pet\'s name', 'refraction' ) ),
				self::add( 'pet_kind', __( 'Animal and breed', 'refraction' ) ),
				self::add( 'pet_birthday', __( 'Pet\'s date of birth', 'refraction' ), 'date' ),
				self::add( 'vaccination', __( 'Next vaccination', 'refraction' ), 'date', $staff ),
				self::add( 'pet_notes', __( 'Behaviour, food or medicine', 'refraction' ), 'textarea', $wide ),
			] ) ],
			'community' => [ __( 'Charity, church or association', 'refraction' ), array_merge( $person, $home, [
				self::add( 'helps_with', __( 'I can help with', 'refraction' ), 'choices', [ 'options' => [ __( 'Events', 'refraction' ), __( 'Driving', 'refraction' ), __( 'Fundraising', 'refraction' ), __( 'Teaching', 'refraction' ) ] ] ),
				self::add( 'member_since', __( 'Member since', 'refraction' ), 'date', $staff ),
				self::news(),
			] ) ],
			'shop' => [ __( 'Shop', 'refraction' ), array_merge( $person, $home, [
				self::add( 'size', __( 'My size', 'refraction' ) ),
				self::add( 'birthday', __( 'Birthday', 'refraction' ), 'date', [ 'help' => __( 'For a birthday treat', 'refraction' ) ] ),
				self::news(),
			] ) ],
		];
	}
}
