import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Loads a .glb, also one saved small with Draco or Meshopt compression (most models from shops and 3D libraries are).
 * The Draco decoder is a file of the plugin (assets/lib/draco), fetched only for a model that needs it.
 *
 * @param {string}   url        The model.
 * @param {string}   dracoPath  Address of the decoder's folder, ending in a slash.
 * @param {Function} onProgress Called with 0 to 1 while it downloads (only when the server says how large it is).
 * @return {Promise<{scene: Object3D, animations: Array}>} The model.
 */
export async function loadModel( url, dracoPath, onProgress = () => {} ) {
	const draco = new DRACOLoader().setDecoderPath( dracoPath ).setWorkerLimit( 2 );

	try {
		return await new GLTFLoader()
			.setDRACOLoader( draco )
			.setMeshoptDecoder( MeshoptDecoder )
			.loadAsync( url, ( e ) => e.lengthComputable && e.total && onProgress( Math.min( 1, e.loaded / e.total ) ) );
	} finally {
		draco.dispose();
	}
}
