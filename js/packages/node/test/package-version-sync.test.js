import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const read = (file) => readFileSync(path.join(repo, file), 'utf8');

// All packages are released together under one git tag.
test('every liblouis-env package declares the same version', () => {
    const expected = JSON.parse(read('js/packages/node/package.json')).version;
    const webLock = JSON.parse(read('js/packages/web/package-lock.json'));
    const tomlVersion = (file) => read(file).match(/^version\s*=\s*"([^"]+)"/m)?.[1];

    assert.deepEqual(
        {
            web: JSON.parse(read('js/packages/web/package.json')).version,
            webLock: webLock.version,
            webLockRoot: webLock.packages[''].version,
            pyproject: tomlVersion('python/pyproject.toml'),
            pixi: tomlVersion('python/pixi.toml'),
        },
        {
            web: expected,
            webLock: expected,
            webLockRoot: expected,
            pyproject: expected,
            pixi: expected,
        }
    );
});
