import postgres from 'postgres';
import { z } from 'zod';

const resource = z.object({
  asset_id: z.string().min(1),
  public_id: z.string().min(1),
  resource_type: z.enum(['image', 'video', 'raw']),
  type: z.string(),
  version: z.number().int(),
  secure_url: z.string().url(),
  format: z.string().optional(),
  bytes: z.number().int().nonnegative(),
  width: z.number().optional(),
  height: z.number().optional(),
  access_mode: z.string().optional(),
  access_control: z.array(z.unknown()).nullish(),
});
const page = z.object({
  resources: z.array(resource),
  next_cursor: z.string().nullish(),
});
export type Asset = z.infer<typeof resource>;
export type Row = {
  table_name: 'items' | 'order_items';
  id: number;
  image: string | null;
  large_image: string | null;
  imported_id: string | null;
};

export async function listAssets(cloud: string, key: string, secret: string, get = fetch) {
  const assets = new Map<string, Asset>();
  const authorization = 'Basic ' + Buffer.from(key + ':' + secret).toString('base64');
  for (const kind of ['image', 'video', 'raw']) {
    const url = new URL(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/resources/${kind}`);
    url.searchParams.set('max_results', '500');
    const seen = new Set<string>();
    while (true) {
      const response = await get(url, {
        method: 'GET', headers: { authorization }, redirect: 'error', signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`Cloudinary HTTP ${response.status}`);
      const data = page.parse(await response.json());
      for (const asset of data.resources) {
        if (assets.has(asset.asset_id) || asset.resource_type !== kind) {
          throw new Error('Inconsistent Cloudinary inventory');
        }
        assets.set(asset.asset_id, asset);
      }
      if (!data.next_cursor) break;
      if (seen.has(data.next_cursor)) throw new Error('Repeated Cloudinary cursor');
      seen.add(data.next_cursor);
      url.searchParams.set('next_cursor', data.next_cursor);
    }
  }
  return [...assets.values()].sort((a, b) => a.asset_id.localeCompare(b.asset_id));
}

export async function listRows(config: postgres.Options<Record<string, never>>) {
  const sql = postgres({ ...config, max: 1, connect_timeout: 10, onnotice: () => undefined });
  try {
    return await sql.begin('read only', tx => tx.unsafe<Row[]>(`
      SELECT 'items' AS table_name, id, image, large_image,
             to_jsonb(i)->>'cloudinary_asset_id' AS imported_id
      FROM main.items i
      UNION ALL
      SELECT 'order_items', id, image, large_image, NULL
      FROM main.order_items
      ORDER BY table_name, id
    `));
  } finally {
    await sql.end();
  }
}
