import fs from 'node:fs';
import path from 'node:path';

import { cacheDir } from './cacheDir.js';
import { EASY_API_RAW_URL, EASY_API_REF } from './easyApiVersion.js';
import { EASY_API_PATCH_VERSION, patchEasyApi } from './patchEasyApi.js';

/**
 * Download and cache the pinned easy-api.js from liblouis/liblouis-js, with
 * the translateString/backTranslateString buffer-overflow fix (see
 * patchEasyApi.js) applied before caching.
 * Returns the path to the cached file on disk.
 */
export async function fetchEasyApi() {
    const dir = cacheDir(`easy-api-${EASY_API_REF}-patch${EASY_API_PATCH_VERSION}`);
    const dest = path.join(dir, 'easy-api.js');
    if (fs.existsSync(dest)) return dest;

    const res = await fetch(EASY_API_RAW_URL);
    if (!res.ok) {
        throw new Error(`Failed to download ${EASY_API_RAW_URL}: HTTP ${res.status}`);
    }
    const source = Buffer.from(await res.arrayBuffer()).toString('utf8');
    fs.writeFileSync(dest, patchEasyApi(source));
    return dest;
}
