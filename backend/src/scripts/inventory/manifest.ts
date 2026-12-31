import { createHash } from 'node:crypto';
import type { Asset, Row } from './sources';

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

// Never include URL credentials, query tokens or signed paths in a report.
function display(value: string | null) {
  if (!value) return value;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash ||
        !['http:', 'https:'].includes(url.protocol) || /\/s--[^/]+--\//.test(url.pathname)) {
      return '[redacted]';
    }
    return value;
  } catch {
    return value.startsWith('/') && !/[?#@]/.test(value) ? value : '[redacted]';
  }
}

export function buildManifest(assets: Asset[], rows: Row[], cloud: string, origin?: string) {
  const prefix = '/' + cloud + '/image/upload/';
  const byPath = new Map<string, Asset[]>();
  const byId = new Map(assets.map(asset => [asset.asset_id, asset]));
  const usage = new Map<string, { items: number; order_items: number; rows: Set<string> }>();
  for (const asset of assets) {
    usage.set(asset.asset_id, { items: 0, order_items: 0, rows: new Set() });
    const url = new URL(asset.secure_url);
    if (asset.type !== 'upload' || asset.resource_type !== 'image' ||
        url.host !== 'res.cloudinary.com' || !url.pathname.startsWith(prefix)) continue;
    const path = decodeURIComponent(url.pathname.slice(prefix.length));
    const id = path.replace(/^v\d+\//, '');
    if (id !== asset.public_id + '.' + asset.format) continue;
    byPath.set(id, [...(byPath.get(id) ?? []), asset]);
  }

  function classify(value: string | null): { kind: string; asset?: Asset; version?: string; variant?: string } {
    if (!value?.trim()) return { kind: 'empty' };
    if (/^\/(?!\/)/.test(value)) return { kind: 'local' };
    let url: URL;
    let path: string;
    try {
      url = new URL(value);
      path = decodeURIComponent(url.pathname);
    } catch {
      return { kind: 'malformed' };
    }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return { kind: 'malformed' };
    if (url.host !== 'res.cloudinary.com') {
      return { kind: /(^|\.)cloudinary\.com$/.test(url.hostname) ? 'other-cloudinary-host' : 'external' };
    }
    if (!path.startsWith('/' + cloud + '/')) return { kind: 'other-cloud' };
    if (!path.startsWith(prefix)) return { kind: 'unsupported-delivery' };
    if (display(value) === '[redacted]' || /%2f|%5c/i.test(url.pathname)) return { kind: 'signed-or-parameterized' };

    // Only an exact original path can be proposed. Suffix matches are review hints.
    const parts = path.slice(prefix.length).split('/');
    const matches = parts.flatMap((_, index) =>
      (byPath.get(parts.slice(index).join('/')) ?? []).map(asset => ({ asset, index })));
    if (!matches.length) return { kind: 'unmatched' };
    if (matches.length > 1) return { kind: 'ambiguous' };
    const { asset, index } = matches[0];
    const options = parts.slice(0, index);
    const version = /^v\d+$/.test(options.at(-1) ?? '') ? options.pop().slice(1) : undefined;
    const variant = options.join('/');
    const detail = { asset, version, variant };
    if (asset.access_control?.length || (asset.access_mode && asset.access_mode !== 'public')) {
      return { ...detail, kind: 'restricted' };
    }
    if (variant) return { ...detail, kind: 'transformed-or-prefixed' };
    if (version && version !== String(asset.version)) return { ...detail, kind: 'version-mismatch' };
    if (!/^(jpe?g|png|webp|gif|avif)$/i.test(asset.format ?? '')) return { ...detail, kind: 'review-format' };
    return { ...detail, kind: version ? 'versioned-original' : 'original' };
  }

  const counts: Record<string, number> = {};
  const targets = new Map<string, { key: string; url: string | null; references: number }>();
  const references = rows.flatMap(row => (['image', 'large_image'] as const).map(column => {
    const value = row[column];
    const { asset, kind, version, variant } = classify(value);
    const conflict = !!row.imported_id && column === 'image' && asset?.asset_id !== row.imported_id;
    const original = kind === 'original' || kind === 'versioned-original';
    const action = conflict ? 'review' : original ? 'propose' :
      ['external', 'local', 'empty'].includes(kind) ? 'preserve' : 'review';
    counts[kind] = (counts[kind] ?? 0) + 1;
    if (asset) {
      const stats = usage.get(asset.asset_id);
      stats[row.table_name]++;
      stats.rows.add(row.table_name + '/' + row.id);
      if (action === 'propose') {
        const key = `items/${digest(asset.asset_id)}/v${asset.version}/original.${asset.format.toLowerCase()}`;
        const target = targets.get(asset.asset_id) ?? { key, url: origin ? origin + '/' + key : null, references: 0 };
        target.references++;
        targets.set(asset.asset_id, target);
      }
    }
    return {
      table: row.table_name, id: row.id, column, source: display(value),
      sourceHash: value === null ? null : digest(value), kind, action, version, variant,
      candidateAssetId: asset?.asset_id, importedId: row.imported_id, importedIdConflict: conflict,
      distinctLargeImage: column === 'large_image' && !!value && value !== row.image,
    };
  }));
  const imported = new Set(rows.map(row => row.imported_id).filter(Boolean));
  const inventory = assets.map(asset => {
    const { items, order_items, rows: usedBy } = usage.get(asset.asset_id);
    const { access_control, secure_url, ...metadata } = asset;
    return {
      ...metadata, source: display(secure_url), accessRules: access_control?.length ?? 0,
      itemFields: items, orderFields: order_items, shared: usedBy.size > 1,
      orderOnly: !items && !!order_items, noKnownReference: !usedBy.size && !imported.has(asset.asset_id),
      target: targets.get(asset.asset_id) ?? null,
    };
  });
  const proposed = inventory.filter(asset => asset.target);
  return {
    schemaVersion: 1, dryRun: true, origin: origin ?? null,
    summary: {
      assets: assets.length, totalBytes: assets.reduce((n, asset) => n + asset.bytes, 0),
      proposedOriginals: proposed.length, proposedBytes: proposed.reduce((n, asset) => n + asset.bytes, 0),
      fourWidthsPerProposedOriginal: proposed.length * 4,
      noKnownReference: inventory.filter(a => a.noKnownReference).length,
      shared: inventory.filter(a => a.shared).length, orderOnly: inventory.filter(a => a.orderOnly).length,
      missingImportIds: [...imported].filter(id => !byId.has(id)).length,
      fields: references.length, counts, reviewFields: references.filter(r => r.action === 'review').length,
      distinctLargeImages: references.filter(r => r.distinctLargeImage).length,
    },
    inventory, references,
  };
}
