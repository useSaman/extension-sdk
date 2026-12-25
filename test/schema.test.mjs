import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const manifest = JSON.parse(read('schemas/manifest.schema.json'));

// saman reads these exact keys (camelCase) and refuses a manifest with any other: a spelling that differs
// between the schema and the documents makes a valid-looking manifest fail at install.
const KEYS = ['memoryMib', 'timeoutMs', 'fuel'];

function limits(node) {
  if (node && typeof node === 'object') {
    if (node.limits?.properties) return node.limits.properties;
    for (const v of Object.values(node)) {
      const found = limits(v);
      if (found) return found;
    }
  }
  return undefined;
}

test('the schema names the wasm limits as saman reads them', () => {
  assert.deepEqual(Object.keys(limits(manifest)).sort(), [...KEYS].sort());
});

test('the documents use the same names for the limits', () => {
  const doc = read('docs/wasm.md');
  for (const key of KEYS) assert.ok(doc.includes(`\`${key}\``) || doc.includes(`"${key}"`), key);
  assert.ok(!/memoryMiB/.test(doc + read('README.md') + read('docs/manifest.md')));
});

test('every schema is valid JSON with an id', () => {
  for (const f of ['manifest', 'repository']) {
    const s = JSON.parse(read(`schemas/${f}.schema.json`));
    assert.match(s.$id, /\.schema\.json$/);
  }
});
