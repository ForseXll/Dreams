import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { config } from 'dotenv';
import { z } from 'zod';
import { buildManifest } from './manifest';
import { listAssets, listRows } from './sources';

let step = 'arguments';
async function main() {
  const { values } = parseArgs({ options: {
    'read-sources': { type: 'boolean' }, origin: { type: 'string' }, help: { type: 'boolean' },
  } });
  if (values.help || !values['read-sources']) {
    console.log('Offline. To read Cloudinary metadata and PostgreSQL, pass --read-sources [--origin https://images.example.com]');
    return;
  }
  const origin = values.origin;
  if (origin && (!origin.startsWith('https://') || new URL(origin).origin !== origin)) {
    throw new Error();
  }
  step = 'local configuration (see inventory README)';
  config({ quiet: true });
  const required = z.string().min(1);
  const env = z.object({
    CLOUDINARY_CLOUD_NAME: z.string().regex(/^[\w-]+$/),
    CLOUDINARY_API_KEY: required, CLOUDINARY_API_SECRET: required,
    DATABASE_HOST: required, DATABASE_NAME: required, DATABASE_USER: required, DATABASE_PASSWORD: required,
    DATABASE_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  }).parse(process.env);
  step = 'Cloudinary resource listing';
  const assets = await listAssets(env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET);
  step = 'PostgreSQL read-only snapshot';
  const rows = await listRows({
    host: env.DATABASE_HOST, port: env.DATABASE_PORT, database: env.DATABASE_NAME,
    user: env.DATABASE_USER, password: env.DATABASE_PASSWORD,
  });
  step = 'mapping';
  const report = buildManifest(assets, rows, env.CLOUDINARY_CLOUD_NAME, origin);
  step = 'local report output';
  const timestamp = new Date().toISOString();
  const file = 'cloudinary-inventory/' + timestamp.replaceAll(':', '-') + '.json';
  await mkdir('cloudinary-inventory', { recursive: true, mode: 0o700 });
  await writeFile(file, JSON.stringify({ timestamp, ...report }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log(file, report.summary);
}

main().catch(() => {
  console.error('Inventory failed during ' + step + '. Check configuration and permissions. No source changes requested.');
  process.exitCode = 1;
});
