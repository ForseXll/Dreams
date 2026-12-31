// Stage 6 is pinned to the reviewed Dreams snapshot. A changed source set requires a new review.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import postgres from 'postgres';
import sharp from 'sharp';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const env = process.env;
const [action, batch] = process.argv.slice(2);
const origin = env.R2_PUBLIC_URL;
const directory = 'cloudinary-inventory/';
const evidence = directory + 'copy-1798697433163/';
const Bucket = env.R2_BUCKET_NAME;
const sha = value => createHash('sha256').update(value).digest('hex');
const read = async file => JSON.parse(await readFile(file, 'utf8'));
const save = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
const check = (condition, message) => { if (!condition) throw new Error(message); };

async function download(url) {
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  check(res.status === 200, 'Image HTTP ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}

async function verifyImages(objects, createVariants = false) {
  const client = new S3Client({
    endpoint: 'https://' + env.CLOUDFLARE_ACCOUNT_ID + '.r2.cloudflarestorage.com',
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
    region: 'auto', requestChecksumCalculation: 'WHEN_REQUIRED',
  });
  let index = 0;
  async function worker() {
    while (index < objects.length) {
      const { key: Key, digest, variant } = objects[index++];
      const get = () => client.send(new GetObjectCommand({ Bucket, Key }));
      let object;
      try {
        object = await get();
      } catch (error) {
        if (!createVariants || !variant || error.name !== 'NoSuchKey') throw error;
        await client.send(new PutObjectCommand({
          Bucket, Key, Body: variant, IfNoneMatch: '*', ContentType: 'image/jpeg',
          CacheControl: 'public, max-age=86400, immutable',
        }));
        object = await get();
      }
      check(sha(await object.Body.transformToByteArray()) === digest, 'Storage checksum mismatch');
      const publicBytes = await download(origin + '/' + Key);
      check(sha(publicBytes) === digest, 'Worker checksum mismatch');
      await sharp(publicBytes).stats();
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log('Verified R2, Worker and image decoding:', objects.length);
}

async function buildPlan() {
  const inventory = await read(directory + '2026-12-31T06-09-43.484Z.json');
  const map = await read(evidence + 'verified.json');
  check(inventory.origin === origin && inventory.inventory.length === 68 &&
    inventory.references.length === 144 && Object.keys(map).length === 68, 'Unexpected scope');
  const objects = [];
  for (let i = 0; i < 68; i++) {
    const proof = await read(evidence + i + '.json');
    check(proof.step === 'verified' && proof.sha256 === proof.r2Sha256 && proof.sha256 === proof.workerSha256 &&
      map[proof.source] === proof.key, 'Invalid copy evidence');
    objects.push({ key: proof.key, digest: proof.sha256 });
  }
  const rows = new Map();
  for (const ref of inventory.references) {
    const { id, column, source } = ref;
    check(ref.table === 'items' && ['image', 'large_image'].includes(column) && sha(source) === ref.sourceHash,
      'Unexpected reference');
    if (ref.action === 'review') {
      const asset = inventory.inventory.find(a => a.asset_id === ref.candidateAssetId);
      check([1, 2].includes(id) && column === 'large_image' && ref.variant === 'c_scale,q_auto,w_1000' &&
        source === asset.source.replace('/image/upload/', '/image/upload/c_scale,q_auto,w_1000/') &&
        new URL(source).origin === 'https://res.cloudinary.com', 'Unreviewed derivative');
      const variant = await download(source);
      const { format, width, height } = await sharp(variant).metadata();
      check(format === 'jpeg' && width === 1000 && height === (id === 1 ? 562 : 1640), 'Unexpected dimensions');
      const digest = sha(variant);
      const key = 'items/' + digest + '/original.jpg';
      map[source] = key;
      objects.push({ key, digest, variant });
    } else check(ref.action === 'propose', 'Unapproved reference');
    const key = map[source];
    check(/^items\/[a-f0-9]{64}\/(v\d+\/)?original\.(jpg|png)$/.test(key) &&
      objects.some(o => o.key === key), 'Missing verified target');
    const row = rows.get(id) ?? { id, before: {}, after: {} };
    row.before[column] = source;
    row.after[column] = origin + '/' + key;
    rows.set(id, row);
  }
  check(rows.size === 72 && new Set(objects.map(o => o.key)).size === 70 &&
    [...rows.values()].every(r => r.before.image && r.before.large_image), 'Incomplete mapping');
  await verifyImages(objects, true);
  return { map, rows: [...rows.values()], objects: objects.map(({ key, digest }) => ({ key, digest })) };
}

async function snapshot(tx) {
  return tx`select id, image, large_image, (to_jsonb(i) - 'image' - 'large_image')::text as rest
    from main.items i order by id`;
}

async function update(tx, rows, from, to) {
  const input = rows.map(row => ({ id: row.id, old_image: row[from].image, old_large: row[from].large_image,
    new_image: row[to].image, new_large: row[to].large_image }));
  const changed = await tx`update main.items i set image = p.new_image, large_image = p.new_large
    from jsonb_to_recordset(${tx.json(input)}::jsonb)
    as p(id integer, old_image text, old_large text, new_image text, new_large text)
    where i.id = p.id and i.image = p.old_image and i.large_image = p.old_large returning i.id`;
  check(changed.length === rows.length, 'Concurrent change, rolling back');
}

async function main() {
  check(['prepare', 'rehearse', 'apply', 'verify', 'rollback'].includes(action) &&
    /^refs-\d+$/.test(batch) && Bucket === 'dreams-images' &&
    origin === 'https://dreams-images.dev-lab-50c12166.workers.dev' &&
    /^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID), 'Unexpected configuration');
  const path = directory + batch + '/';
  const file = path + 'rollback.json';
  const plan = action === 'prepare' ? await buildPlan() : await read(file);
  check(plan.rows.length === 72 && plan.objects.length === 70 &&
    plan.rows.every(row => ['image','large_image'].every(col =>
      row.before[col].startsWith('https://res.cloudinary.com/') &&
      row.after[col] === origin + '/' + plan.map[row.before[col]])), 'Invalid plan');
  if (action === 'verify') await verifyImages(plan.objects);
  const sql = postgres({ host: env.DATABASE_HOST, port: Number(env.DATABASE_PORT || 5432),
    database: env.DATABASE_NAME, user: env.DATABASE_USER, password: env.DATABASE_PASSWORD, max: 1, connect_timeout: 10 });
  const rehearsal = new Error('Rehearsal complete');
  try {
    const readOnly = action === 'prepare' || action === 'verify';
    await sql.begin(readOnly ? 'isolation level repeatable read read only' : 'isolation level serializable', async tx => {
      await tx`set local lock_timeout = '5s'`;
      const rows = await snapshot(tx);
      const [orders] = await tx`select count(*)::int as n from main.order_items`;
      check(orders.n === 0 && rows.length === 72, 'Catalog or order scope changed');
      const from = action === 'rollback' || action === 'verify' ? 'after' : 'before';
      const to = from === 'before' ? 'after' : 'before';
      const matches = (current, side) => current.length === plan.rows.length && current.every((item, i) => {
        const row = plan.rows[i];
        return item.id === row.id && item.image === row[side].image && item.large_image === row[side].large_image;
      });
      check(matches(rows, from), 'Source values changed');
      const fingerprint = sha(JSON.stringify(rows.map(row => row.rest)));
      if (action === 'prepare') {
        await mkdir(path, { mode: 0o700 });
        await save(file, { ...plan, fingerprint });
        await save(path + 'verified.json', plan.map);
        return;
      }
      if (action !== 'rollback') check(fingerprint === plan.fingerprint, 'Other columns changed');
      if (readOnly) return;
      await update(tx, plan.rows, from, to);
      const changed = await snapshot(tx);
      check(matches(changed, to) && changed.every((row, i) => row.rest === rows[i].rest), 'Unexpected write');
      if (action === 'rehearse') {
        await update(tx, plan.rows, to, from);
        check(isDeepStrictEqual([...(await snapshot(tx))], [...rows]), 'Reverse check failed');
        throw rehearsal;
      }
    });
  } catch (error) {
    if (error !== rehearsal) throw error;
    console.log('Forward and reverse matched. Transaction rolled back.');
  } finally {
    await sql.end();
  }
  console.log(action, batch, '72 items, 144 references, 0 order items');
}
main().catch(error => { console.error(error.constructor === Error ? error.message : error.name, error.code ?? ''); process.exitCode = 1; });
