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
propagation. No catalog, database or billing operations are included.

## Application settings

The backend needs CLOUDFLARE_ACCOUNT_ID, R2_BUCKET_NAME, R2_STAGING_BUCKET_NAME,
R2_PUBLIC_URL, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY. Use the Worker HTTPS origin
without a trailing slash. Scope the object credentials to the two buckets. The temporary
CLOUDFLARE_API_TOKEN is only for infrastructure operations.

The browser uploads directly to staging with a five-minute PUT authorization.
The backend validates static JPEG, PNG and WebP files up to 10 MiB, 25 megapixels and
8192 pixels per side, then publishes a verified snapshot and checks ownership on attachment.
Store original Worker URLs in the catalog and orders.

For another deployment, set NEXT_PUBLIC_IMAGE_ORIGIN to the same public Worker origin
when building the frontend. The default points to the Dreams development Worker.
The browser selects among the widths in frontend/lib/imageWidths.json. If optimization
fails, the component retries the original URL. To serve all originals directly,
set NEXT_PUBLIC_IMAGE_TRANSFORMATIONS=false and rebuild the frontend.
