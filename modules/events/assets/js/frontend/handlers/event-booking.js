import Base from 'refraction-frontend/handlers/base';

/**
 * The minus and plus beside Tickets on an event's booking form (Event Details, Event Button): one ticket less or more,
 * from 1 to the most this visitor can book.
 */
export default class EventBooking extends Base {
	getDefaultSettings() {
		return { selectors: { counts: '.rfe-book__count' } };
	}

	getDefaultElements() {
		return { $counts: this.findElement( this.getSettings( 'selectors' ).counts ) };
	}

	bindEvents() {
		this.elements.$counts.on( 'click', '.rfe-book__step', ( event ) => {
			const input = event.currentTarget.parentNode.querySelector( 'input' );

			input[ event.currentTarget.dataset.step > 0 ? 'stepUp' : 'stepDown' ]();
			input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		} );
	}
}
