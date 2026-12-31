import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../app';
import { authorizeUpload, InvalidImage, legacyResolver, maxBytes, uploadProvider, validateImage, verifyAttachment } from './media';

const base = 'https://images.example.org';
const key = 'items/' + 'a'.repeat(64) + '/v42/original.jpg';
const legacy = 'https://res.cloudinary.com/demo/image/upload/v42/test.jpg';
Object.assign(process.env, {
  CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), R2_PUBLIC_URL: base, R2_BUCKET_NAME: 'delivery',
  R2_STAGING_BUCKET_NAME: 'staging', R2_ACCESS_KEY_ID: 'fixture', R2_SECRET_ACCESS_KEY: 'fixture',
});
delete process.env.IMAGE_UPLOAD_PROVIDER;

test('defaults to Cloudinary and leaves previously stored images editable', async () => {
  assert.equal(uploadProvider(), 'cloudinary');
  await verifyAttachment(7, { image: legacy });
  const image = base + '/' + key;
  await verifyAttachment(7, { image }, { image });
  await assert.rejects(verifyAttachment(7, { image: image + '?other' }), InvalidImage);
  process.env.IMAGE_UPLOAD_PROVIDER = 'r2';
  try {
    await assert.rejects(verifyAttachment(7, { image: legacy }), InvalidImage);
    await verifyAttachment(7, { image: legacy }, { image: legacy });
  } finally {
    delete process.env.IMAGE_UPLOAD_PROVIDER;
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

test('delayed checkout resolves only exact verified URLs and preserves variants', t => {
  const dir = mkdtempSync(join(tmpdir(), 'dreams-test-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'verified.json');
  writeFileSync(file, JSON.stringify({ [legacy]: key }));
  const resolve = legacyResolver(file);
  assert.equal(resolve(legacy), base + '/' + key);
  const large = legacy.replace('/v42/', '/w_1000/v42/');
  assert.equal(resolve(large), large);
  assert.equal(legacyResolver('')(legacy), legacy);
  writeFileSync(file, JSON.stringify({ dryRun: true, references: [] }));
  assert.throws(() => legacyResolver(file));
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

test('R2 cutover blocks legacy writes and rollback restores signing', async t => {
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
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  Object.assign(process.env, {
    IMAGE_UPLOAD_PROVIDER: 'r2', CLOUDINARY_API_KEY: 'fixture',
    CLOUDINARY_CLOUD_NAME: 'fixture', CLOUDINARY_API_SECRET: 'fixture',
  });
  const file = { contentType: 'image/png', size: 100 };
  const auth = await post('authorize', file);
  assert.equal(auth.statusCode, 200);
  assert.equal(auth.json().provider, 'r2');
  assert.equal(auth.headers['cache-control'], 'no-store');
  assert.equal((await post('cloudinary/sign')).statusCode, 409);
  assert.equal((await post('cloudinary')).statusCode, 409);
  process.env.IMAGE_UPLOAD_PROVIDER = 'cloudinary';
  assert.equal((await post('authorize', file)).json().provider, 'cloudinary');
  assert.equal((await post('cloudinary/sign')).statusCode, 200);
  assert.equal((await post('complete', { uploadId: auth.json().uploadId })).statusCode, 409);
});

test('storefront item queries omit the optional import ID even on insert', async () => {
  const { catalogTable } = await import('../db/schema');
  const { db } = await import('../db/index');
  const table = catalogTable();
  const queries = [
    db.select().from(table),
    db.insert(table).values({ title: 'Fixture', description: '', price: 100, userId: 1 }).returning(),
    db.update(table).set({ image: base + '/' + key }).returning(),
  ];
  for (const query of queries) {
    const statement = query.toSQL().sql;
    assert.doesNotMatch(statement, /cloudinary_asset_id/);
    assert.match(statement, /large_image/);
  }
});
