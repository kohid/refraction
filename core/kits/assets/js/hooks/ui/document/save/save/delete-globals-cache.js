import After from 'refraction-api/modules/hooks/data/after';

export class KitDeleteGlobalsCache extends After {
	getCommand() {
		return 'document/save/save';
	}

	getConditions( args ) {
		const { status, document = refraction.documents.getCurrent() } = args;
		return 'publish' === status && 'kit' === document.config.type;
	}

	getId() {
		return 'document/save/save::update-globals-cache';
	}

	apply() {
		refraction.kitManager.globals.onSaved();
	}
}

export default KitDeleteGlobalsCache;
