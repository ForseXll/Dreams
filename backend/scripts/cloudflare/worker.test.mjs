import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const path = '/items/' + 'a'.repeat(64) + '/v42/original.jpg';
const request = (part, method = 'GET') => new Request('https://example.org' + part, { method });

test('only reads catalog image paths', async () => {
  for (const part of ['/', '/staging/test.png', path + '?override', path + '.svg', '/items/secret/original.jpg']) {
    assert.equal((await worker.fetch(request(part))).status, 404);
  }
  assert.equal((await worker.fetch(request(path, 'PUT'))).status, 405);
});

test('cache serves GET and HEAD, missing keys stay uncached', async t => {
  const store = new Map();
  globalThis.caches = { default: {
    match: async key => store.get(key.url)?.clone(),
    put: async (key, value) => store.set(key.url, value),
  } };
  t.after(() => { delete globalThis.caches; });
  let reads = 0;
  const env = { IMAGES: { get: async key => {
    reads++;
    return key === path.slice(1) ? { body: 'bytes', httpEtag: '"abc"' } : null;
  } } };
  const ctx = { waitUntil: promise => promise };
  const response = await worker.fetch(request(path), env, ctx);
  assert.equal(response.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(await response.text(), 'bytes');
  assert.equal((await worker.fetch(request(path, 'HEAD'), env, ctx)).body, null);
  assert.equal(await (await worker.fetch(request(path), env, ctx)).text(), 'bytes');
  assert.equal(reads, 1);
  assert.equal((await worker.fetch(request(path.replace('jpg', 'png')), env, ctx)).status, 404);
  assert.equal(store.size, 1);
});
