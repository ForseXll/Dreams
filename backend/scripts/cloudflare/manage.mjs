import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { verify } from './verify.mjs';

const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_WORKER_NAME: worker,
  R2_BUCKET_NAME: images, R2_STAGING_BUCKET_NAME: staging, FRONTEND_URL: frontend } = process.env;
const mode = process.argv[2];
const apply = mode === 'provision';

function check(ok, message) {
  if (!ok) throw new Error(message);
}

async function api(path, method = 'GET', data, optional = false) {
  const headers = { Authorization: 'Bearer ' + token };
  let body = data;
  if (data && !(data instanceof FormData) && !Buffer.isBuffer(data)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(data);
  }
  if (Buffer.isBuffer(data)) headers['Content-Type'] = 'application/octet-stream';
  const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + id + path, {
    method, headers, body, redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  if (optional && res.status === 404) return null;
  const json = await res.json().catch(() => null);
  check(res.ok && (json?.success || res.status === 204),
    method + ' ' + path + ' HTTP ' + res.status + ' codes ' + json?.errors?.map(e => e.code));
  return json?.result;
}

async function main() {
  check(['inspect', 'plan', 'provision', 'verify'].includes(mode), 'Unknown mode');
  check(/^[a-f0-9]{32}$/.test(id) && token, 'Missing account configuration');
  check([images, staging, worker].every(n => n && /^[a-z0-9-]{3,63}$/.test(n)) && images !== staging, 'Invalid names');
  const { subdomain } = await api('/workers/subdomain');
  const host = worker + '.' + subdomain + '.workers.dev';
  const url = 'https://' + host;
  const script = '/workers/scripts/' + worker;
  const transformations = '/settings/transformations/workers/' + worker;
  const bucket = '/r2/buckets/';
  const names = (await api('/r2/buckets')).buckets.map(b => b.name);
  const existing = (await api('/workers/scripts')).find(s => s.id === worker);
  console.log({ url, workerExists: !!existing, images: names.includes(images), staging: names.includes(staging) });
  check(!process.env.R2_PUBLIC_URL || process.env.R2_PUBLIC_URL === url, 'Unexpected delivery URL');
  const tag = 'dreams-image-delivery';
  check(!existing || existing.tags?.includes(tag), 'Unmanaged Worker name collision');
  const origins = [...new Set(['http://localhost:7777', 'http://127.0.0.1:7777',
    ...(frontend || '').split(',').map(s => s.trim()).filter(Boolean)])];
  check(origins.every(s => /^https?:/.test(s) && new URL(s).origin === s), 'Invalid frontend origin');
  const cors = { allowed: { origins, methods: ['PUT'], headers: ['Content-Type'] }, maxAgeSeconds: 600 };
  const expiry = { id: 'dreams-staging-expiration', enabled: true, conditions: { prefix: '' },
    deleteObjectsTransition: { condition: { type: 'Age', maxAge: 86400 } } };
  const changes = [];
  async function change(label, fn) {
    changes.push(label);
    if (apply) await fn();
  }
  for (const name of [images, staging]) {
    const path = bucket + name;
    if (!names.includes(name)) {
      await change('create ' + name, () => api('/r2/buckets', 'POST', { name, storageClass: 'Standard' }));
      if (!apply) continue;
    }
    const managed = await api(path + '/domains/managed');
    const custom = await api(path + '/domains/custom');
    check(managed.enabled === false && !custom.domains.length, 'Unexpected public bucket ' + name);
    const rules = (await api(path + '/lifecycle')).rules ?? [];
    if (name === images) {
      check(!rules.some(r => r.enabled && r.deleteObjectsTransition), 'Delivery bucket expires objects');
      continue;
    }
    const current = (await api(path + '/cors', 'GET', undefined, true))?.rules ?? [];
    if (!current.length) await change('set staging CORS', () => api(path + '/cors', 'PUT', { rules: [cors] }));
    else check(isDeepStrictEqual(current, [cors]), 'Review existing staging CORS');
    const found = rules.find(r => r.id === expiry.id);
    if (!found) {
      const contents = await api(path + '/objects?limit=1');
      check(Array.isArray(contents) && !contents.length, 'Refusing to expire existing objects');
      await change('expire staging objects', () => api(path + '/lifecycle', 'PUT', { rules: [...rules, expiry] }));
    } else check(isDeepStrictEqual(found, expiry), 'Review existing lifecycle');
  }

  const code = await readFile(new URL('./worker.mjs', import.meta.url));
  const hash = 'source-' + (await import('node:crypto')).createHash('sha256').update(code).update(images).digest('hex').slice(0, 24);
  if (!existing?.tags?.includes(hash)) {
    await change('publish Worker', async () => {
      const form = new FormData();
      form.set('metadata', JSON.stringify({ main_module: 'worker.mjs', compatibility_date: '2025-09-01',
        tags: [tag, hash], bindings: [{ name: 'IMAGES', type: 'r2_bucket', bucket_name: images }] }));
      form.set('worker.mjs', new Blob([code], { type: 'application/javascript+module' }), 'worker.mjs');
      await api(script, 'PUT', form);
    });
  }
  if (existing || apply) {
    if (apply || existing?.tags?.includes(hash)) {
      const { bindings } = await api(script + '/settings');
      check(bindings.length === 1 && bindings[0].name === 'IMAGES' &&
        bindings[0].type === 'r2_bucket' && bindings[0].bucket_name === images, 'Unexpected Worker binding');
    }
    const route = await api(script + '/subdomain');
    if (!route.enabled || route.previews_enabled) await change('enable workers.dev', () =>
      api(script + '/subdomain', 'POST', { enabled: true, previews_enabled: false }));
    const settings = await api(transformations, 'GET', undefined, true);
    if (!settings?.enabled || !isDeepStrictEqual(settings.allowed_origins, [host])) {
      await change('enable restricted transformations', () =>
        api(transformations, 'PUT', { enabled: true, allowed_origins: [host] }));
    }
  }
  console.log(apply ? 'Applied' : 'Pending', changes);
  if (mode === 'verify') {
    check(!changes.length, 'Provisioning incomplete');
    for (const origin of [...origins, 'https://example.invalid']) {
      const response = await fetch('https://' + id + '.r2.cloudflarestorage.com/' + staging + '/preflight', {
        method: 'OPTIONS', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { Origin: origin, 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type' },
      });
      const allowed = response.headers.get('access-control-allow-origin');
      check(origins.includes(origin) ? response.ok && allowed === origin : !allowed, 'Unexpected staging CORS response');
    }
    console.log('Staging preflight checks passed');
    await verify(api, url, bucket + images, check);
  }
}
main().catch(err => { console.error(err.message, err.cause?.code ?? ''); process.exitCode = 1; });
