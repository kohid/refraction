/**
 * The shared animejs (0.152.0): every animated feature (Hover animation, the Before and After entrance, and those
 * that follow) reads it from `window.refractionVendors.anime` instead of bundling its own copy. The build maps every
 * `animejs` and `animejs/...` import to that global (scripts/vite/shared/externals.mjs), and a script that uses it
 * lists the `refraction-anime` handle as a dependency, so pages without animation never load it.
 *
 * Only the parts Refraction animates with are published (about 27 KB gzipped, against 43 KB for all of animejs):
 * animations, values that follow (createAnimatable, 0.199.0), timelines, timers, eases and springs, stagger and the
 * utils, scroll-linked playback, SVG (line drawing, morphing, motion paths), text splitting and scopes. Draggable,
 * layout and WAAPI are left out: a feature that needs one adds it here.
 */
import {
	animate,
	createAnimatable,
	createTimeline,
	createTimer,
	createScope,
	engine,
	stagger,
	utils,
	eases,
	spring,
	cubicBezier,
	steps,
	linear,
	irregular,
	onScroll,
	svg,
	splitText,
} from 'animejs';

window.refractionVendors = window.refractionVendors || {};
window.refractionVendors.anime = {
	animate,
	createAnimatable,
	createTimeline,
	createTimer,
	createScope,
	engine,
	stagger,
	utils,
	eases,
	spring,
	cubicBezier,
	steps,
	linear,
	irregular,
	onScroll,
	svg,
	splitText,
};
