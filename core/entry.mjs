// Whether a module is the script node was started with, for files that are both a runnable hook and an importable module.
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// `url`: the module's import.meta.url. An importer's argv[1] need not be a file: omp's compiled binary reports a virtual
// `B:\~BUN\…` path and an editor's extension host may pass a flag, so a realpath that fails means "imported", never an
// error (a throw here fails the import, e.g. omp's extension load, and with it every /enhance-* command).
export function isEntry(url) {
	if (!process.argv[1]) return false;
	try {
		return url === pathToFileURL(realpathSync(process.argv[1])).href;
	} catch {
		return false;
	}
}
