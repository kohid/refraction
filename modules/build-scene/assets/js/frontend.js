import { boot } from './boot.js';
import { BuildScene } from './scene.js';
import { ProductViewer } from './product/viewer.js';

// The 3D library is in this one script. A page with a 3D Product Viewer loads it when the viewer comes near the screen
// (product/loader.js) and takes the class from here.
window.refraction3d = { ProductViewer };

boot( '.rf3d[data-rf3d]', BuildScene, 'build-scene' );
