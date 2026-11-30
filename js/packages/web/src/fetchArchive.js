import fs from 'node:fs';
import path from 'node:path';

import { unzipSync } from 'fflate';

import { cacheDir } from './cacheDir.js';
import { JS_BUILD_ARCHIVE_URL, JS_BUILD_REF } from './jsBuildVersion.js';

const DONE_MARKER = '.complete';

// Resolve an archive entry name under root, rejecting any ("../", absolute
// path, ...) that would be written outside it ("Zip Slip").
function safeEntryPath(root, name) {
    const out = path.resolve(root, name);
    const relative = path.relative(root, out);
    if (
        relative === '' ||
        relative === '..' ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
    ) {
        throw new Error(`Refusing to extract ${JSON.stringify(name)}: path escapes ${root}`);
    }
    return out;
}

/**
 * Download and extract the pinned liblouis/js-build archive, caching the result
 * on disk keyed by JS_BUILD_REF. Returns the path to the extracted directory
 * (with the archive's single top-level wrapper directory stripped).
 */
export async function fetchJsBuildArchive() {
    const extractDir = path.join(cacheDir(JS_BUILD_REF), 'js-build');
    const donePath = path.join(extractDir, DONE_MARKER);
    if (fs.existsSync(donePath)) return extractDir;

    const res = await fetch(JS_BUILD_ARCHIVE_URL);
    if (!res.ok) {
        throw new Error(`Failed to download ${JS_BUILD_ARCHIVE_URL}: HTTP ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const entries = unzipSync(buf);

    // GitHub archive zips wrap contents in a single top-level dir
    // (e.g. js-build-0ae2413/...); strip it. Validate every entry before
    // writing any of them.
    const files = Object.entries(entries)
        .filter(([name]) => !name.endsWith('/'))
        .map(([name, data]) => [name.split('/').slice(1).join('/'), data])
        .filter(([relative]) => relative)
        .map(([relative, data]) => [safeEntryPath(extractDir, relative), data]);
    for (const [out, data] of files) {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, data);
    }
    fs.writeFileSync(donePath, '');

    return extractDir;
}
