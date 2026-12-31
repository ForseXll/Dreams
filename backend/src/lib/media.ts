import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import sharp from 'sharp';
import { z } from 'zod';

export const maxBytes = 10 * 1024 * 1024;
const formats = { jpeg: 'jpg', png: 'png', webp: 'webp' };
const keyPattern = /^items\/[a-f0-9-]{32,64}\/(?:v\d+\/)?original\.(jpg|jpeg|png|webp|avif|gif)$/;

export function uploadProvider() {
  return z.enum(['cloudinary', 'r2']).default('cloudinary').parse(process.env.IMAGE_UPLOAD_PROVIDER);
}

function origin() {
  const value = process.env.R2_PUBLIC_URL;
  if (!value?.startsWith('https://') || new URL(value).origin !== value) throw Error('Invalid R2 origin');
  return value;
}

let client: S3Client;
function storage() {
  const env = z.object({
    CLOUDFLARE_ACCOUNT_ID: z.string().regex(/^[a-f0-9]{32}$/),
    R2_ACCESS_KEY_ID: z.string().min(1), R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET_NAME: z.string().min(1), R2_STAGING_BUCKET_NAME: z.string().min(1),
  }).parse(process.env);
  if (env.R2_BUCKET_NAME === env.R2_STAGING_BUCKET_NAME) throw Error('Separate buckets required');
  client ??= new S3Client({
    endpoint: 'https://' + env.CLOUDFLARE_ACCOUNT_ID + '.r2.cloudflarestorage.com',
    region: 'auto', requestChecksumCalculation: 'WHEN_REQUIRED',
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
  });
  return { client, staging: env.R2_STAGING_BUCKET_NAME, delivery: env.R2_BUCKET_NAME };
}

export class InvalidImage extends Error {}

export async function authorizeUpload(userId: number, type: string, size: number) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type) ||
      !Number.isInteger(size) || size < 1 || size > maxBytes) {
    throw new InvalidImage('Choose a JPEG, PNG or WebP file up to 10 MiB.');
  }
  origin();
  const { client, staging } = storage();
  const uploadId = randomUUID();
  const command = new PutObjectCommand({
    Bucket: staging, Key: userId + '/' + uploadId, ContentType: type, ContentLength: size,
  });
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: 300, signableHeaders: new Set(['content-type', 'content-length']),
  });
  return { provider: 'r2', uploadId, uploadUrl };
}

export async function validateImage(bytes: Uint8Array, type: string) {
  try {
    if (!bytes.length || bytes.length > maxBytes) throw Error();
    const input = sharp(bytes, { limitInputPixels: 25_000_000, failOn: 'warning' });
    const { format, width, height, pages } = await input.metadata();
    if (!Object.hasOwn(formats, format) || type !== 'image/' + format ||
        width > 8192 || height > 8192 || (pages ?? 1) !== 1) throw Error();
    // Decode the entire file before publishing any bytes. Preserve the original encoding.
    await input.stats();
    return formats[format];
  } catch {
    throw new InvalidImage('Invalid, animated or oversized image.');
  }
}

export async function completeUpload(userId: number, uploadId: string, store = storage()) {
  const base = origin();
  const { client, staging, delivery } = store;
  const object = await client.send(new GetObjectCommand({
    Bucket: staging, Key: userId + '/' + z.string().uuid().parse(uploadId),
  }));
  if (!object.ContentLength || object.ContentLength > maxBytes) {
    if (object.Body && 'destroy' in object.Body) object.Body.destroy();
    throw new InvalidImage('Invalid upload size.');
  }
  const bytes = await object.Body.transformToByteArray();
  const extension = await validateImage(bytes, object.ContentType);
  // Hash the validated snapshot, so a second PUT to staging cannot replace a published image.
  const id = createHash('sha256').update(userId + '/' + uploadId).update(bytes).digest('hex');
  const key = 'items/' + id + '/original.' + extension;
  await client.send(new PutObjectCommand({
    Bucket: delivery, Key: key, Body: bytes, ContentType: object.ContentType,
    Metadata: { owner: String(userId) },
  }));
  // Staging expires automatically, allowing a lost completion response to be retried.
  const image = base + '/' + key;
  return { image, largeImage: image };
}

type References = { image?: string; largeImage?: string };

// Only newly attached managed objects require an ownership check. Existing catalog
// references remain editable even when they originated from the historical import.
export async function verifyAttachment(userId: number, data: References, previous: References = {}, getStore = storage) {
  const checked = new Set<string>();
  for (const field of ['image', 'largeImage'] as const) {
    const value = data[field];
    if (!value || value === previous[field]) continue;
    const url = URL.parse(value);
    if (!process.env.R2_PUBLIC_URL || url?.hostname !== new URL(origin()).hostname) {
      if (uploadProvider() === 'r2') throw new InvalidImage('Complete the image upload first.');
      continue;
    }
    const key = url.pathname.slice(1);
    if (!keyPattern.test(key) || value !== origin() + '/' + key) throw new InvalidImage('Invalid image URL.');
    if (checked.has(key)) continue;
    const { client, delivery } = getStore();
    const head = await client.send(new HeadObjectCommand({ Bucket: delivery, Key: key }));
    if (head.Metadata?.owner !== String(userId)) throw new InvalidImage('Image belongs to a different uploader.');
    checked.add(key);
  }
}

// Only exact, explicitly verified pairs are eligible. Never consume the dry-run manifest.
export function legacyResolver(path = process.env.VERIFIED_IMAGE_MAP_FILE) {
  if (!path) return (value: string) => value;
  const pairs = z.record(z.string()).parse(JSON.parse(readFileSync(path, 'utf8')));
  const base = origin();
  const map = new Map<string, string>();
  for (const [source, key] of Object.entries(pairs)) {
    if (!/^https?:\/\/res\.cloudinary\.com\//.test(source) || !keyPattern.test(key) ||
        (base + '/' + key).length > 500) throw Error('Invalid verified image mapping');
    map.set(source, base + '/' + key);
  }
  return (value: string) => map.get(value) ?? value;
}
