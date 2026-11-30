import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { zipSync } from 'fflate';

import { cacheDir } from '../src/cacheDir.js';
import { fetchWindows } from '../src/fetch.js';
import { resolveLouTranslate } from '../src/index.js';

// Simulate 64-bit Windows with an empty PATH and a scratch %LOCALAPPDATA%.
function fakeWindows(t) {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'liblouis-env-wincache-'));
    const platform = Object.getOwnPropertyDescriptor(process, 'platform');
    const arch = Object.getOwnPropertyDescriptor(process, 'arch');
    const env = { ...process.env };
    const originalFetch = globalThis.fetch;

    Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
    Object.defineProperty(process, 'arch', { value: 'x64', configurable: true });
    delete process.env.LOU_TRANSLATE_PATH;
    process.env.PATH = scratch;
    process.env.LOCALAPPDATA = scratch;

    t.after(() => {
        Object.defineProperty(process, 'platform', platform);
        Object.defineProperty(process, 'arch', arch);
        for (const key of ['LOU_TRANSLATE_PATH', 'PATH', 'LOCALAPPDATA']) {
            if (env[key] === undefined) delete process.env[key];
            else process.env[key] = env[key];
        }
        globalThis.fetch = originalFetch;
        fs.rmSync(scratch, { recursive: true, force: true });
    });
    return scratch;
}

test('resolveLouTranslate finds the binary a Windows fetch cached', async (t) => {
    fakeWindows(t);
    const zipBuf = zipSync({ 'bin/lou_translate.exe': new TextEncoder().encode('fake binary') });
    globalThis.fetch = async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => zipBuf.buffer.slice(zipBuf.byteOffset, zipBuf.byteOffset + zipBuf.byteLength),
    });

    const fetched = await fetchWindows(cacheDir());
    globalThis.fetch = async () => assert.fail('resolveLouTranslate must not touch the network');

    assert.equal(resolveLouTranslate(), fetched);
});

test('resolveLouTranslate returns null on an empty Windows cache without creating it', (t) => {
    const scratch = fakeWindows(t);

    assert.equal(resolveLouTranslate(), null);
    assert.deepEqual(fs.readdirSync(scratch), []);
});
