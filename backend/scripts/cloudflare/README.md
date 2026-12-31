# Dreams development image delivery

Use Node 24 and the backend environment variables in .env.example. The CLI uses an account-scoped
Cloudflare API token with Workers Scripts and Workers R2 Storage write permissions. Keep this
temporary token local and remove it after provisioning and verification. The deployed Worker
uses an R2 binding and does not need the token or application S3 keys.

A workers.dev account subdomain must already exist. Its name is public. Set R2_PUBLIC_URL
to the HTTPS URL printed by inspect after confirming it belongs to the right account.

Run from the repository root.

| Command | Effect |
| --- | --- |
| pnpm --filter backend cloudflare:inspect | Read account settings and report pending changes |
| pnpm --filter backend cloudflare:plan | Same read-only check before applying |
| pnpm --filter backend cloudflare:provision | Create missing buckets, configure staging and publish the Worker |
| pnpm --filter backend cloudflare:verify | Check configuration, then upload, serve, resize and delete a synthetic image |
| node backend/scripts/cloudflare/worker.test.mjs | Offline route and cache tests |

Use dedicated bucket names. The staging lifecycle applies to every object in that bucket after
24 hours. The Worker exposes only the delivery bucket, under /items/{id}/original.{ext} or
/items/{id}/v{version}/original.{ext}. IDs are hex hashes or UUIDs. Use immutable keys.
Both buckets must have public bucket domains disabled. The public Worker and transformed
URLs can be requested by anyone. The allowed source is restricted to the Worker hostname.
This does not limit the number of widths a visitor can request.

Verification uses one random object key and makes two requests for the same transformed size.
Cached synthetic bytes may persist after the R2 object is deleted. Cloudflare can take time
to activate a new TLS certificate. If HTTPS fails before the upload, rerun verify after
propagation. No catalog, database, Cloudinary or billing operations are included.
