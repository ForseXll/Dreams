# Dreams image inventory

Stage 1 only. No R2 credentials, domain, storage access or Cloudflare account are required.
From the repository root, these commands stay offline and use no project credentials.

```sh
pnpm --filter backend cloudinary:inventory
pnpm --filter backend test:inventory
```

## Later source inventory

Only run the following after authorizing a source read. The process reads environment variables
or backend/.env. Supply CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET
with Admin API resource listing access. Supply DATABASE_HOST, DATABASE_NAME, DATABASE_USER,
DATABASE_PASSWORD and optionally DATABASE_PORT (5432 by default). Prefer a dedicated PostgreSQL
role with schema usage and SELECT on main.items and main.order_items. Use a trusted database
connection. No schema migration is needed for the optional cloudinary_asset_id field.

```sh
pnpm --filter backend cloudinary:inventory --read-sources
```

Optionally append `--origin https://images.example.com` to preview absolute URLs. Use the actual
intended HTTPS origin without a trailing slash. The tool only formats it as text.

The run lists Cloudinary image, video and raw metadata across delivery types using paginated GETs.
It then reads the two tables in one PostgreSQL READ ONLY transaction. It never downloads an
asset or visits URLs found in rows. These are separate snapshots. Rerun if sources changed.
Listing consumes Admin API quota. A failed page or database query stops report generation.

## Review

Find the timestamped JSON under backend/cloudinary-inventory/. Keep it private. It contains
asset identifiers, URLs and row IDs. Only summary counts and the file path go to stdout.

- Check summary.fields against twice the combined row count. Inspect counts and reviewFields.
- Join references.candidateAssetId to inventory.asset_id. Only action=propose references use
  the suggested target. A target can coexist with review references to the same asset.
  Keys use a stable hash of asset identity and the source version. sourceHash identifies the
  exact database string, not image bytes. Content integrity and public accessibility are unverified.
- Review distinctLargeImage, importedIdConflict, unmatched, ambiguous, transformed, signed,
  restricted and version-mismatched references before deciding how to preserve them.
  Changed extensions can appear as unmatched. Nonstandard delivery domains may appear as
  external. Inspect those separately. Some sensitive URLs are redacted.
- Check orderOnly and shared assets. noKnownReference means no detected link, never permission
  to delete. An unresolved URL might refer to one of these objects.
- proposedBytes counts unique suggested originals only. fourWidthsPerProposedOriginal is a
  four-size scenario, excluding unresolved derivatives. It is not measured traffic.
- Validate access policies and any account-level transformations separately. The list response
  cannot establish effective permissions, historical versions or all eager derivatives.

Do not use this report as an executable copy or database update plan.
