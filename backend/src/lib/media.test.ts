import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createApp } from '../app';
import { authorizeUpload, InvalidImage, managedImageKey, maxBytes, validateImage, verifyAttachment } from './media';

const base = 'https://images.example.org';
const key = 'items/' + 'a'.repeat(64) + '/v42/original.jpg';
Object.assign(process.env, {
  CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), R2_PUBLIC_URL: base, R2_BUCKET_NAME: 'delivery',
  R2_STAGING_BUCKET_NAME: 'staging', R2_ACCESS_KEY_ID: 'fixture', R2_SECRET_ACCESS_KEY: 'fixture',
});

test('only canonical Worker references qualify for attachment', async () => {
  const image = base + '/' + key;
  assert.equal(managedImageKey(image), key);
  await verifyAttachment(7, { image }, { image });
  for (const value of [image + '?other', 'https://example.org/' + key, base + '/staging/file']) {
    await assert.rejects(verifyAttachment(7, { image: value }), InvalidImage);
  }
});

test('signs only private user-scoped PUTs and limits size and type', async () => {
  const { uploadUrl, uploadId } = await authorizeUpload(7, 'image/png', 100);
  const url = new URL(uploadUrl);
  assert.ok(url.hostname.startsWith('staging.') || url.pathname.startsWith('/staging/'));
  assert.ok(url.pathname.endsWith('/7/' + uploadId));
  assert.equal(url.searchParams.get('X-Amz-Expires'), '300');
  assert.equal(url.searchParams.get('X-Amz-SignedHeaders'), 'content-length;content-type;host');
  await assert.rejects(authorizeUpload(7, 'image/png', maxBytes + 1), InvalidImage);
  await assert.rejects(authorizeUpload(7, 'image/svg+xml', 100), InvalidImage);
});

test('decodes images and rejects corruption, MIME mismatches and excessive dimensions', async () => {
  const png = (width: number) => sharp({ create: { width, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
  const good = await png(64);
  assert.equal(await validateImage(good, 'image/png'), 'png');
  await assert.rejects(validateImage(good, 'image/jpeg'), InvalidImage);
  await assert.rejects(validateImage(good.subarray(0, 40), 'image/png'), InvalidImage);
  await assert.rejects(validateImage(await png(8193), 'image/png'), InvalidImage);
});

test('anonymous upload requests stop before database or object storage access', async t => {
  const app = await createApp({ logger: false, enableSwaggerUi: false });
  t.after(() => app.close());
  for (const [endpoint, payload] of [
    ['authorize', { contentType: 'image/png', size: 100 }],
    ['complete', { uploadId: crypto.randomUUID() }],
  ] as const) {
    const res = await app.inject({ url: '/api/uploads/' + endpoint, method: 'POST', payload });
    assert.equal(res.statusCode, 401);
  }
});

test('item creators receive a private R2 upload authorization', async t => {
  const { db } = await import('../db/index');
  const { signToken } = await import('./jwt');
  const app = await createApp({ logger: false, enableSwaggerUi: false });
  t.after(() => app.close());
  t.mock.method(db, 'select', () => ({
    from: () => ({ innerJoin: () => ({ where: async () => [{ permission: 'ITEMCREATE' }] }) }),
  }));
  const headers = { authorization: 'Bearer ' + signToken({ userId: 7, email: 'test@example.org' }) };
  const post = (endpoint: string, payload = {}) => app.inject({
    method: 'POST', url: '/api/uploads/' + endpoint, payload, headers,
  });
  const file = { contentType: 'image/png', size: 100 };
  const auth = await post('authorize', file);
  assert.equal(auth.statusCode, 200);
  assert.equal(auth.json().provider, 'r2');
  assert.equal(auth.headers['cache-control'], 'no-store');
  assert.ok(auth.json().uploadId);
  assert.ok(auth.json().uploadUrl);
});
