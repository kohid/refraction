// Written by scripts/build-brand.py, like the ones in core/utils/brand.php (the same animation, printed by PHP).
const LINES = [ 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5L9.6 223.3L9.6 78.3Z', 'M128 8.5L9.6 223.3', 'M128 8.5L246.4 223.3', 'M128 8.5L128 81.3', 'M71 189.9L128 81.3L185 189.9', 'M9.6 78.3L65.6 121.7', 'M246.4 78.3L190.4 121.7', 'M9.6 223.3L71 189.9L128 221.1L185 189.9L246.4 223.3', 'M71 189.9L128 291.5', 'M128 291.5L185 189.9', 'M128 221.1L128 291.5' ];
const LIGHT = [ 'M128 8.5L9.6 78.3L9.6 223.3L128 291.5', 'M128 8.5L9.6 223.3L71 189.9L128 291.5', 'M128 8.5L128 81.3L71 189.9L128 221.1', 'M128 8.5L128 81.3L185 189.9L128 221.1', 'M128 8.5L246.4 223.3L185 189.9L128 291.5', 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5' ];
const WORD = [ 'M14 164V55A41 41 0 0 1 55 14H60A41 41 0 0 1 60 96H48M60 96L100 164', 'M134 136L220 96A48 48 0 1 0 212 147', 'M274 164V44A28 28 0 0 1 302 16H306M252 68H302', 'M334 164V68M334 112A44 44 0 0 1 378 68', 'M496 116A48 48 0 1 1 400 116A48 48 0 1 1 496 116ZM496 68V164', 'M612 82A48 48 0 1 0 612 150', 'M664 30V136A28 28 0 0 0 692 164H696M642 68H692', 'M734 68V164M734 30V30.1', 'M864 116A48 48 0 1 1 768 116A48 48 0 1 1 864 116Z', 'M900 164V68M900 112A44 44 0 0 1 988 112V164' ];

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
					<svg className="refraction-loader__word" viewBox="0 0 1002 178" focusable="false">{ paths( WORD ) }</svg>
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
