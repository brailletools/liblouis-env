import { test } from 'node:test';
import assert from 'node:assert/strict';

import { patchEasyApi } from '../src/patchEasyApi.js';
import { FAKE_UNPATCHED_EASY_API, FAKE_PATCHED_EASY_API } from './fixtures/fakeEasyApi.js';

test('patchEasyApi fixes the output-buffer sizing and the failure-path leak', () => {
    assert.equal(patchEasyApi(FAKE_UNPATCHED_EASY_API), FAKE_PATCHED_EASY_API);
});

// Run the patched translateString against a recording stand-in for the WASM
// module and return the sizes (bytes) and lengths (widechars) it used.
function runPatched(charSize, input) {
    const impl = new Function(`${patchEasyApi(FAKE_UNPATCHED_EASY_API)}\nreturn IMPL.lou;`)();
    const allocations = [];
    const values = new Map();
    let call;
    const api = {
        charSize: () => charSize,
        capi: {
            _malloc: (bytes) => allocations.push(bytes), // pointer = 1-based index
            _free: () => {},
            setValue: (ptr, value) => values.set(ptr, value),
            ccall: (name, returnType, argTypes, args) => {
                const [, , inLengthPtr, outPtr, outLengthPtr] = args;
                call = {
                    inLength: values.get(inLengthPtr),
                    outLength: values.get(outLengthPtr),
                    outBytes: allocations[outPtr - 1],
                };
                return 1;
            },
        },
        mem: {
            getBufferLength: (s) => (s.length + 1) * charSize,
            transfer(capi, s) {
                return capi._malloc(this.getBufferLength(s));
            },
            read: () => [],
            buffToString: () => '',
        },
    };
    impl.translateString.call(api, 'table', input);
    return call;
}

for (const charSize of [2, 4]) {
    test(`patched translateString passes widechar lengths on ${charSize}-byte builds`, () => {
        for (const input of ['hi', 'x'.repeat(1000)]) {
            const { inLength, outLength, outBytes } = runPatched(charSize, input);
            assert.equal(inLength, input.length);
            assert.equal(outBytes, outLength * charSize, 'declared capacity must match the allocation');
            assert.ok(outLength >= Math.max(input.length * 32, 2048));
        }
    });
}

test('patched translateString counts a surrogate pair as one UTF-32 widechar', () => {
    assert.equal(runPatched(4, 'a\u{1F600}').inLength, 2);
    assert.equal(runPatched(2, 'a\u{1F600}').inLength, 3);
});

test('patchEasyApi normalizes CRLF input the same as LF input', () => {
    const crlf = FAKE_UNPATCHED_EASY_API.replace(/\n/g, '\r\n');
    assert.equal(patchEasyApi(crlf), FAKE_PATCHED_EASY_API);
});

test('patchEasyApi is idempotent-safe: throws rather than silently no-op patching already-patched or unrecognized content', () => {
    assert.throws(() => patchEasyApi(FAKE_PATCHED_EASY_API), /buggy translateString block not found/);
    assert.throws(() => patchEasyApi('// totally unrelated content'), /buggy translateString block not found/);
});
