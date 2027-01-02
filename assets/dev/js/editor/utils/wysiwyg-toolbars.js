/**
 * The small boxes WordPress's text editor opens at the words (Insert/edit link, and a link's own: edit, remove) are
 * made for its wide editor. In the narrow panel it puts them in the middle of the page when they do not fit. Here they
 * are as wide as the editor at most and stay inside it, with the arrow still at the words (--rf-mce-arrow).
 *
 * @param {Object} editor TinyMCE editor.
 */
export function keepToolbarsInside( editor ) {
	closeOnlyTheBox();

	const fit = ( toolbar ) => {
		const box = toolbar.getEl();
		const frame = editor.getContainer().getBoundingClientRect();

		if ( ! box || ! box.offsetWidth || ! frame.width ) {
			return;
		}

		box.style.maxWidth = frame.width + 'px';

		const inFrame = editor.iframeElement.getBoundingClientRect().left;
		const words = ( editor.$( 'a[data-wplink-edit]' )[ 0 ] || editor.selection.getNode() ).getBoundingClientRect();
		const middle = inFrame + words.left + ( words.width / 2 );
		const left = Math.min( Math.max( middle - ( box.offsetWidth / 2 ), frame.left ), frame.right - box.offsetWidth );

		box.classList.remove( 'mce-arrow-left', 'mce-arrow-right', 'mce-arrow-full' );
		box.style.left = left + window.pageXOffset + 'px';
		box.style.setProperty( '--rf-mce-arrow', Math.min( Math.max( middle - left, 16 ), box.offsetWidth - 16 ) + 'px' );
	};

	// After the plugins' own "wptoolbar" handlers, which choose the toolbar: they are added before "init".
	editor.on( 'init', () => editor.on( 'wptoolbar', ( { toolbar } ) => {
		if ( ! toolbar || toolbar.rfInside ) {
			return;
		}

		const place = toolbar.reposition;

		toolbar.rfInside = true;
		toolbar.reposition = function() {
			// First as narrow as the editor: its height decides above or below the words.
			this.getEl().style.maxWidth = editor.getContainer().offsetWidth + 'px';
			place.call( this );
			fit( this );

			return this;
		};
	} ) );
}

let listening = false;

/** Escape in the box or in Link options closes that alone: it does not reach the editor's own (leave the widget). */
function closeOnlyTheBox() {
	if ( listening ) {
		return;
	}

	listening = true;

	// On the document: after the box's own handlers, before the shortcuts, which listen on the window.
	document.addEventListener( 'keydown', ( event ) => {
		if ( 'Escape' === event.key && event.target.closest?.( '.mce-inline-toolbar-grp, #wp-link-wrap' ) ) {
			event.stopPropagation();
		}
	} );
}
