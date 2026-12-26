/**
 * The rustle of a page, made of filtered noise: nothing is downloaded. Browsers only let it sound after a press or a
 * swipe, which is when it is asked for.
 */
let sound;

export function paperSound( time = 900 ) {
	try {
		sound = sound || new AudioContext();
		sound.resume();

		const length = Math.round( sound.sampleRate * Math.min( 0.5, Math.max( 0.18, time / 2800 ) ) );
		const buffer = sound.createBuffer( 1, length, sound.sampleRate );
		const data = buffer.getChannelData( 0 );

		for ( let i = 0; i < length; i++ ) {
			data[ i ] = ( ( Math.random() * 2 ) - 1 ) * ( Math.sin( Math.PI * i / length ) ** 2 ) * ( 0.6 + ( 0.4 * Math.sin( i / 310 ) ) );
		}

		const source = sound.createBufferSource();
		const filter = sound.createBiquadFilter();
		const level = sound.createGain();

		source.buffer = buffer;
		filter.type = 'bandpass';
		filter.frequency.value = 2600;
		filter.Q.value = 0.6;
		level.gain.value = 0.22;
		source.connect( filter ).connect( level ).connect( sound.destination );
		source.start();
	} catch ( e ) {
		// No sound on this device.
	}
}
