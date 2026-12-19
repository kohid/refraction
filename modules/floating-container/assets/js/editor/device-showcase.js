import View from './views/view';

/**
 * Device Showcase in the editor (0.187.0): a device with floating cards, each card an empty container placed by its
 * own Advanced > Position (drag its handle in the preview). The cards go into .rf-fc, beside the device.
 */
export class DeviceShowcase extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-device-showcase';
	}

	getView() {
		return View;
	}
}

export default DeviceShowcase;
