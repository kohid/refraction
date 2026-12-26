// Written by scripts/build-brand.py, like the ones in core/utils/brand.php (the same animation, printed by PHP).
const LINES = [ 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5L9.6 223.3L9.6 78.3Z', 'M128 8.5L9.6 223.3', 'M128 8.5L246.4 223.3', 'M128 8.5L128 81.3', 'M71 189.9L128 81.3L185 189.9', 'M9.6 78.3L65.6 121.7', 'M246.4 78.3L190.4 121.7', 'M9.6 223.3L71 189.9L128 221.1L185 189.9L246.4 223.3', 'M71 189.9L128 291.5', 'M128 291.5L185 189.9', 'M128 221.1L128 291.5' ];
const LIGHT = [ 'M128 8.5L9.6 78.3L9.6 223.3L128 291.5', 'M128 8.5L9.6 223.3L71 189.9L128 291.5', 'M128 8.5L128 81.3L71 189.9L128 221.1', 'M128 8.5L128 81.3L185 189.9L128 221.1', 'M128 8.5L246.4 223.3L185 189.9L128 291.5', 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5' ];
const WORD = [ 'M14 164L14 14L90 59L14 104M52 82L90 164', 'M124 114L202 114L202 87L163 64L124 87L124 141L163 164L202 141', 'M252 164L252 37L288 16M230 64L282 64', 'M316 164L316 64M316 91L360 65', 'M470 164L470 64M470 87L431 64L392 87L392 141L431 164L470 141', 'M582 87L543 64L504 87L504 141L543 164L582 141', 'M630 26L630 141L666 162M608 64L660 64', 'M696 164L696 64M696 38L696 20', 'M730 141L730 87L769 64L808 87L808 141L769 164Z', 'M842 164L842 64M842 87L881 64L920 87L920 164' ];

const paths = ( list ) => list.map( ( d, i ) => <path key={ d } pathLength="1" style={ { '--i': i } } d={ d } /> );

export default function RefractionLoading( props ) {
	return (
		<div className="refraction-loading">
			<div className="refraction-loader-wrapper">
				<div className="refraction-loader" aria-hidden="true">
					<svg className="refraction-loader__mark" viewBox="0 0 256 300" focusable="false">
						<g className="refraction-loader__lines">{ paths( LINES ) }</g>
						<g className="refraction-loader__light">{ paths( LIGHT ) }</g>
					</svg>
					<svg className="refraction-loader__word" viewBox="0 0 934 178" focusable="false">{ paths( WORD ) }</svg>
				</div>
				<div className="refraction-loading-title">{ props.loadingText }</div>
			</div>
		</div>
	);
}

RefractionLoading.propTypes = {
	loadingText: PropTypes.string,
};

RefractionLoading.defaultProps = {
	loadingText: __( 'Loading', 'refraction' ),
};
