# Application compatibility and Stage 5 upload cutover

Keep Cloudinary credentials and existing routes available throughout the migration.
Deploy backend support before updating the browser client. No schema changes are required.
The item and order fields remain absolute URLs. A managed object key is the canonical
path after the delivery origin, excluding the leading slash.

| Setting | Default | Scope |
| --- | --- | --- |
| IMAGE_UPLOAD_PROVIDER | cloudinary | Backend. Set to r2 only at write cutover. |
| VERIFIED_IMAGE_MAP_FILE | unset | Backend. Optional local JSON file of exact Cloudinary URL to verified R2 key pairs. |
| R2_PUBLIC_URL | configured in backend/.env | Backend. HTTPS Worker origin without trailing slash. |
| NEXT_PUBLIC_IMAGE_ORIGIN | Dreams development Worker | Frontend build. Must match R2_PUBLIC_URL. |
| NEXT_PUBLIC_IMAGE_TRANSFORMATIONS | unset | Frontend build. Only true enables four-width transformation delivery. |

Restart the backend after changing its settings. Rebuild the frontend after changing
public settings. Never copy account tokens or R2 keys into the frontend.

The new client asks POST /api/uploads/authorize for the provider and upload instructions.
Cloudinary still handles its signed POST. R2 uses a five-minute signed PUT with a signed
content length and type. Staging keys include the authenticated user ID. Completion reads
only that user's upload, decodes it and promotes the validated snapshot to an immutable
URL. The object owner is checked when attaching a newly supplied managed image to an item.
Staging expires after 24 hours. Unattached delivery objects still require a future
reference-aware cleanup pass.

R2 accepts static JPEG, PNG and WebP up to 10 MiB, 25 megapixels and 8192 pixels per side.
Cloudinary's existing format behavior is unchanged. Review these limits before cutover.
Stage 5 selects IMAGE_UPLOAD_PROVIDER=r2 in backend/.env. Both legacy Cloudinary
upload endpoints return HTTP 409 for authorized clients in this mode. Refresh old browser
tabs before uploading. Previously issued Cloudinary signatures may still work directly
at Cloudinary, so repeat the read-only inventory before migrating any references.
Keep VERIFIED_IMAGE_MAP_FILE unset during Stage 5. Run pnpm --filter backend test:media
to test both provider modes without production credentials.

The verified map is independent of upload selection and applies to order snapshots,
Stripe Checkout creation and delayed checkout completion. Only use exact verified pairs
from a future copy pass, including separate mappings for intentionally preserved derivatives.
Never point it at the Stage 1 report. Leave the map unset until those objects exist.

Rollback by restoring Cloudinary uploads and disabling transformations. Keep the mixed-read
release and Worker available for already published R2 URLs. An in-flight R2 completion
after disabling R2 uploads returns 409 and requires reselecting the file.

## Stage 6 reference migration

Run from backend using Node 24. The migration is scoped to the reviewed 72-item snapshot
and refuses unexpected rows, order items or reference values. The local batch directory
under cloudinary-inventory contains rollback.json (both URL pairs and checksums) and
verified.json (the exact source URL to object key mapping). Keep a secure copy of both.
The two 1000px variants use their own content-addressed JPEGs, preserving the original
detail images independently of the responsive loader.

Use the same batch identifier for every command. The completed batch is refs-1798699319.
For read-only verification after the cutover run

```sh
node --env-file=.env scripts/cloudflare/references.mjs verify refs-1798699319
```

prepare creates the private records and copies missing approved variants without overwriting.
rehearse exercises both directions inside a rolled-back transaction. apply performs the guarded
update. Neither writes to Cloudinary. Configure VERIFIED_IMAGE_MAP_FILE to point to this batch's
verified.json for delayed Stripe sessions and restart the backend. This file is local, so
other environments must receive it separately. Normal current checkouts use the item URLs.

For an explicitly authorized rollback, unset VERIFIED_IMAGE_MAP_FILE, restart the backend
and use the rollback action with the same batch ID. It only updates rows matching the
migrated URL pair. If the catalog or order scope has changed, reconcile the batch first.
Keep R2 available for new uploads. No upload switch or schema migration is part of this script.

Storefront queries omit the optional Cloudinary import ID. The pre-existing cart upsert still
requires a unique index on cart_items(user_id, item_id). Check the actual schema and duplicate
cart lines before considering migration 0001 separately.
