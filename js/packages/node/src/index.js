import { cachePath } from './cacheDir.js';
import { ensureInstalled, findCachedWindowsBinary, LiblouisNotFoundError, which } from './fetch.js';
import { LIBLOUIS_VERSION } from './version.js';

export { LIBLOUIS_VERSION, ensureInstalled, LiblouisNotFoundError };

/**
 * Resolve a working lou_translate binary path, without installing anything.
 *
 * Resolution order:
 *   1. LOU_TRANSLATE_PATH env var, if set
 *   2. lou_translate already on PATH
 *   3. Windows only: the binary a previous fetch left in the cache directory
 *      (macOS/Linux installs go through a package manager, not the cache)
 *
 * Returns null if none is found — never fetches/installs, never touches the
 * network. Safe to call from inside a CLI tool that shouldn't surprise users with
 * network access or sudo prompts.
 */
export function resolveLouTranslate() {
    if (process.env.LOU_TRANSLATE_PATH) return process.env.LOU_TRANSLATE_PATH;
    const found = which('lou_translate');
    if (found) return found;
    if (process.platform === 'win32') return findCachedWindowsBinary(cachePath());
    return null;
}

/**
 * Return a usable path to the lou_translate binary, fetching/installing it if needed.
 * The Node.js analog of Python's get_lou_translate().
 */
export async function getLouTranslate() {
    return resolveLouTranslate() ?? (await ensureInstalled());
}
