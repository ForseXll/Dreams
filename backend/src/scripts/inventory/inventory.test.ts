import assert from 'node:assert/strict';
import test from 'node:test';
import { buildManifest } from './manifest';
import { listAssets, type Asset, type Row } from './sources';

const base = 'https://res.cloudinary.com/demo/image/upload/';
function asset(id: string): Asset {
  return {
    asset_id: id, public_id: id, resource_type: 'image', type: 'upload',
    version: 42, format: 'jpg', bytes: 90, secure_url: base + 'v42/' + id + '.jpg',
  };
}
const a = asset('folder/item');
const b = asset('old');
function row(image: string, large: string | null = null): Row {
  return { id: 1, table_name: 'items', image, large_image: large, imported_id: null };
}

test('maps both fields across tables, counts unique bytes and preserves historical assets', () => {
  const rows: Row[] = [
    row(a.secure_url, base + 'folder/item.jpg'),
    { ...row(b.secure_url, a.secure_url), table_name: 'order_items' },
  ];
  const { inventory, summary, references } = buildManifest([a, b, asset('unused')], rows, 'demo', 'https://img.example.com');
  assert.equal(summary.fields, 4);
  assert.equal(summary.shared, 1);
  assert.equal(summary.orderOnly, 1);
  assert.equal(summary.proposedBytes, 180);
  assert.equal(summary.noKnownReference, 1);
  assert.equal(summary.reviewFields, 0);
  assert.equal(inventory[0].target.references, 3);
  assert.match(inventory[0].target.url, /^https:\/\/img.example.com\/items\/[a-f0-9]{64}\/v42\/original.jpg$/);
  assert.equal(inventory[0].target.key, buildManifest([a], rows, 'demo').inventory[0].target.key);
  assert.equal(references[1].kind, 'original');
  assert.equal(references[3].distinctLargeImage, true);
});

test('never proposes an uncertain derivative, mismatched identity or stale version', () => {
  const result = buildManifest([a], [
    row(base + 'w_800,c_fill/v42/folder/item.jpg', base + 'v9/folder/item.jpg'),
    { ...row(a.secure_url, base + 'gone.png'), imported_id: 'missing' },
  ], 'demo');
  assert.equal(result.summary.reviewFields, 4);
  assert.equal(result.summary.proposedOriginals, 0);
  assert.equal(result.references[0].variant, 'w_800,c_fill');
  assert.equal(result.references[1].kind, 'version-mismatch');
  assert.equal(result.references[2].importedIdConflict, true);
  assert.equal(result.references[3].kind, 'unmatched');
  assert.equal(buildManifest([a, asset('item')], [row(a.secure_url)], 'demo').references[0].kind, 'ambiguous');
});

test('redacts URL tokens, preserves unrelated values and flags restricted assets', () => {
  const report = buildManifest([{ ...a, access_control: [{ token: 'sensitive' }] }], [
    row(a.secure_url, base + 's--sensitive--/v42/folder/item.jpg'),
    row('https://elsewhere.example/test?key=sensitive', '/favicon.png'),
    row('', null),
  ], 'demo');
  assert.doesNotMatch(JSON.stringify(report), /sensitive/);
  assert.deepEqual(report.references.map(r => r.kind),
    ['restricted', 'signed-or-parameterized', 'external', 'local', 'empty', 'empty']);
  assert.equal(report.summary.proposedBytes, 0);
});

test('GET metadata only, following cursors separately for each resource type', async () => {
  const paths: string[] = [];
  const assets = await listAssets('demo', 'fake', 'fake', async (input, init) => {
    assert.equal(init.method, 'GET');
    assert.equal(init.redirect, 'error');
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://api.cloudinary.com');
    paths.push(url.pathname + url.search);
    return Response.json(paths.length === 1 ? { resources: [a], next_cursor: 'next' } : { resources: [] });
  });
  assert.equal(assets.length, 1);
  assert.deepEqual(paths, ['image?max_results=500', 'image?max_results=500&next_cursor=next',
    'video?max_results=500', 'raw?max_results=500'].map(p => '/v1_1/demo/resources/' + p));
});

test('rejects failed, malformed and looping metadata pages', async () => {
  for (const response of [() => new Response(null, { status: 429 }), () => Response.json({}),
    () => Response.json({ resources: [], next_cursor: 'loop' })]) {
    await assert.rejects(listAssets('demo', 'fake', 'fake', async () => response()));
  }
});
