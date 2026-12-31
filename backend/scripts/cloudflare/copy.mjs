// Stage 4 only. No database client, Cloudinary management calls or overwrite path.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const sha = data => createHash('sha256').update(data).digest('hex');
function check(ok, message) {
  if (!ok) throw new Error(message);
}
const env = process.env;
const Bucket = env.R2_BUCKET_NAME;
const apply = process.argv[2] === '--copy';
const dir = 'cloudinary-inventory';
const name = process.argv[3];
const client = new S3Client({
  region: 'auto', endpoint: 'https://' + env.CLOUDFLARE_ACCOUNT_ID + '.r2.cloudflarestorage.com',
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
  requestChecksumCalculation: 'WHEN_REQUIRED', maxAttempts: 3,
});

async function download(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
      check(res.status === 200, 'HTTP ' + res.status);
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      if (attempt === 2) throw error;
      await wait(500 * 2 ** attempt);
    }
  }
}

async function readBack(Key) {
  try {
    const object = await client.send(new GetObjectCommand({ Bucket, Key }));
    return { type: object.ContentType, digest: sha(await object.Body.transformToByteArray()) };
  } catch (error) {
    if (error.name === 'NoSuchKey') return null;
    throw error;
  }
}

async function transfer(asset, result) {
  const Key = asset.target.key;
  const type = asset.format === 'jpg' ? 'image/jpeg' : 'image/png';
  result.step = 'source';
  const bytes = await download(asset.source);
  const meta = await sharp(bytes).metadata();
  check(bytes.length === asset.bytes && meta.width === asset.width && meta.height === asset.height &&
    'image/' + meta.format === type, 'Source metadata mismatch');
  result.sha256 = sha(bytes);
  result.step = 'destination';
  let remote = await readBack(Key);
  if (!remote && apply) {
    result.step = 'copy';
    await client.send(new PutObjectCommand({
      Bucket, Key, IfNoneMatch: '*', Body: bytes, ContentType: type,
      CacheControl: 'public, max-age=86400, immutable',
    }));
    result.created = true;
    result.step = 'readback';
    remote = await readBack(Key);
  }
  check(remote && remote.type === type && remote.digest === result.sha256, 'Missing or conflicting object');
  result.r2Sha256 = remote.digest;
  result.step = 'worker';
  result.workerSha256 = sha(await download(asset.target.url));
  check(result.workerSha256 === result.sha256, 'Worker bytes differ');
  result.step = 'verified';
}

async function main() {
  check((apply || process.argv[2] === '--verify') && /^[0-9TZ.-]+\.json$/.test(name ?? ''),
    'Expected --copy or --verify and a timestamped inventory filename');
  const report = JSON.parse(await readFile(dir + '/' + name, 'utf8'));
  check(Bucket === 'dreams-images' && env.R2_STAGING_BUCKET_NAME !== Bucket &&
    /^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID) && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY &&
    report.origin === env.R2_PUBLIC_URL && new URL(report.origin).origin === report.origin &&
    report.origin.startsWith('https://') && /^[\w-]+$/.test(env.CLOUDINARY_CLOUD_NAME), 'Check storage configuration');
  const assets = report.inventory;
  check(assets.length === 68 && new Set(assets.map(a => a.asset_id)).size === 68 &&
    assets.reduce((n, a) => n + a.bytes, 0) === 29730020, 'Inventory outside approved scope');
  for (const a of assets) {
    const url = new URL(a.source);
    const expected = 'items/' + sha(a.asset_id) + '/v' + a.version + '/original.' + a.format;
    check(a.resource_type === 'image' && a.type === 'upload' && !a.accessRules &&
      (!a.access_mode || a.access_mode === 'public') && ['jpg','png'].includes(a.format) &&
      Number.isSafeInteger(a.version) && url.origin === 'https://res.cloudinary.com' &&
      !url.username && !url.password && !url.search && !url.hash &&
      decodeURIComponent(url.pathname) === '/' + env.CLOUDINARY_CLOUD_NAME + '/image/upload/v' +
      a.version + '/' + a.public_id + '.' + a.format &&
      a.target.key === expected && a.target.url === report.origin + '/' + expected, 'Unexpected asset');
  }
  const out = dir + '/copy-' + Date.now();
  await mkdir(out, { mode: 0o700 });
  console.log('Local evidence:', out);
  const results = [];
  let next = 0;
  async function work() {
    while (next < assets.length) {
      const index = next++;
      const asset = assets[index];
      const result = { key: asset.target.key, source: asset.source, bytes: asset.bytes, created: false };
      try {
        await transfer(asset, result);
      } catch (error) {
        result.error = error.name + ' ' + (error.$metadata?.httpStatusCode ?? error.cause?.code ?? '');
        console.error('Failed index', index, result.step, result.error);
      }
      await writeFile(out + '/' + index + '.json', JSON.stringify(result), { mode: 0o600 });
      results.push(result);
      if (results.length % 10 === 0) console.log('Processed', results.length);
    }
  }
  await Promise.all(Array.from({ length: 4 }, work));
  const verified = results.filter(r => r.step === 'verified');
  const summary = { inventory: name, Bucket, created: results.filter(r => r.created).length,
    verified: verified.length, failed: results.length - verified.length,
    bytes: verified.reduce((n, r) => n + r.bytes, 0) };
  console.log(summary);
  await writeFile(out + '/summary.json', JSON.stringify(summary, null, 2), { mode: 0o600 });
  check(verified.length === assets.length, 'Incomplete verification. No map published.');
  const pairs = Object.fromEntries(verified.map(r => [r.source, r.key]));
  for (const ref of report.references.filter(r => r.action === 'propose')) {
    check(pairs[ref.source] && assets.some(a => a.asset_id === ref.candidateAssetId &&
      a.target.key === pairs[ref.source]), 'Review source aliases before publishing map');
  }
  await writeFile(out + '/verified.json', JSON.stringify(pairs, null, 2), { mode: 0o600 });
}
main().catch(error => {
  console.error(error.name === 'Error' ? error.message : error.name);
  process.exitCode = 1;
});
