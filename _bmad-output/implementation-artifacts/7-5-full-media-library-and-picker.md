---
baseline_commit: NO_VCS
---

# Story 7.5: Full Media Library and Picker

Status: done

## Story

La Admin hoac Editor,
toi muon co Media Library day du va picker co the tim kiem,
de tai san media duoc upload, tai su dung va xoa an toan tren cac noi dung cua PSB.

## Acceptance Criteria

1. Given full Media Library scope is enabled, when Admin/Editor uploads a supported asset, then the asset is stored with name, reference/path, file type, size, alt text, upload date and uploader; unsupported type or over-limit file is blocked with field-level guidance and the attempted metadata is preserved.
2. Given media assets exist, when Admin/Editor searches, filters by media kind/type, or pages through the library, then matching assets are shown with 25 items/page, stable ordering, result count, and a no-match state with reset.
3. Given an editor opens a media field in Page Content, Knowledge Article, Sample Website or Team, when they use the picker, then they can select an existing compatible media asset and the parent form saves the selected reference through the existing parent action/service field.
4. Given an asset is referenced by published content, when Admin/Editor attempts to delete it, then hard deletion is blocked and the UI explains the known usage locations when available.
5. Given an asset is unreferenced by published content and allowed for removal, when Admin/Editor confirms deletion, then the media asset record is removed safely, the stored file is deleted or marked unavailable according to the storage adapter, and no parent content reference is broken.
6. Given Sales or an unauthenticated user attempts to access Media Library route/actions, when they direct-open route or submit actions, then server-side guards deny access and no media data or file operation is exposed.
7. Given media metadata is created, updated or deleted, when the write completes, then revision/audit history can trace the actor, timestamp, action, previous snapshot and new snapshot where the revision model supports media asset auditing.

## Tasks / Subtasks

- [x] Extend Media Asset model and storage configuration (AC: 1, 2, 5, 7)
  - [x] Update `src/db/schema/media.ts` instead of creating a parallel media table. Preserve existing `media_assets` rows created by Story 2.3 minimal references.
  - [x] Add columns needed for full library without breaking current rows: recommended `file_name`, `storage_key`, `public_path`, `mime_type`, `byte_size`, `original_file_name`, `status`, `deleted_at`, `created_by_user_id`, `updated_by_user_id`, `created_at`, `updated_at`; keep existing `label`, `reference`, `media_kind`, `extension`, `alt_text`.
  - [x] Add indexes for `media_kind`, `extension`, `updated_at`, and search-friendly fields where useful; default list order should be newest `updated_at` then stable `id`.
  - [x] Add storage env config to `.env.example` and `src/config/env.ts` only if implementation needs runtime configuration. Prefer explicit names such as `MEDIA_UPLOAD_DIR`, `MEDIA_PUBLIC_BASE_PATH`, `MEDIA_MAX_IMAGE_BYTES`, `MEDIA_MAX_DOCUMENT_BYTES`.
  - [x] Do not add a cloud storage SDK or external upload dependency unless the user explicitly approves it. If production storage remains unselected, implement a small storage adapter boundary in `src/server/media/storage.ts` and a local filesystem adapter for configured dev/test storage.
  - [x] Generate a Drizzle migration. If `DATABASE_URL` is missing during generation, use the local placeholder URL pattern from prior stories for generation only; do not run production migrations in this story.

- [x] Add full Media domain schemas, queries and services (AC: 1, 2, 4, 5, 7)
  - [x] Extend `src/server/media/schemas.ts`, `media.types.ts`, `queries.ts`, and `service.ts`; create new files only when they remove real complexity, for example `storage.ts` or `usage.ts`.
  - [x] Keep current helper exports `IMAGE_MEDIA_EXTENSIONS`, `DOCUMENT_MEDIA_EXTENSIONS`, `getMediaReferenceMetadata()`, `isSupportedMediaReference()` and `isBlankOrSupportedMediaReference()` compatible with existing parent schemas.
  - [x] Upload validation must enforce whitelist and limits from NFR-9: image extensions SVG/PNG/WEBP/JPG/JPEG/AVIF/ICO up to 5MB; document PDF up to 20MB. Check both extension and MIME type when a real `File` is present.
  - [x] Add schemas for upload/create, metadata update/rename/alt text update, list filters, picker filters and delete confirmation.
  - [x] List query must support search by label/file/reference/alt text, filter by `mediaKind` and extension, pagination at 25/page, and deterministic no-match/reset state.
  - [x] Service writes must run through server-side role-guarded actions and keep Drizzle inside `src/server/media`; UI/pages must not import Drizzle directly.
  - [x] Preserve retryable error style and submitted values on validation/persistence failures.
  - [x] Add media revision/audit recording inside media services if `media_asset` is added to revision entity types; do not record revisions from UI components.

- [x] Implement upload and metadata Astro Actions (AC: 1, 5, 6, 7)
  - [x] Update `src/actions/media.ts` with role-guarded actions under the existing `media` namespace: recommended `uploadMediaAsset`, `updateMediaAssetMetadata`, `deleteMediaAsset`, plus keep or adapt `createMediaReference` for backward compatibility.
  - [x] Actions must use `CONTENT_ADMIN_ROLES` and deny Sales/unauthenticated users before service writes or file operations.
  - [x] Upload form actions must use `accept: "form"` and multipart form handling. If validating `File` through Zod, forms must include `enctype="multipart/form-data"`.
  - [x] Delete action must require a confirmation value that includes the asset label or id and must re-check usage on the server immediately before deletion.
  - [x] Delete must be hard-delete only for unreferenced assets. If physical file removal fails after DB delete, return/record a retryable operational error or use a transaction/order that prevents broken metadata.

- [x] Build full admin Media Library UI (AC: 1, 2, 4, 5, 6)
  - [x] Update `src/pages/admin/media.astro` from MVP-1 reference-only copy to full library scope. Keep route guarded by `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` before querying.
  - [x] Replace or extend `MediaReferenceForm.astro` and `MediaReferenceList.astro` with library components under `src/components/admin/media/`: recommended `MediaUploadForm.astro`, `MediaLibraryFilters.astro`, `MediaAssetGrid.astro` or dense list/table, `MediaAssetMetadataForm.astro`, `MediaDeletePanel.astro`, and `MediaPickerDialog.astro` if shared.
  - [x] UI must include upload, search, media-kind/type filter, pagination, metadata edit for label/alt text, preview/thumbnail, and delete confirmation.
  - [x] Show images as thumbnails only when safe to render. Documents should show file-type treatment, not attempt image preview.
  - [x] Empty and no-match states must be short Vietnamese operational copy, keep filters visible, and include reset.
  - [x] Field errors must be adjacent to file/label/alt/reference fields. Save/upload/delete failures must preserve entered metadata and show retryable copy when appropriate.
  - [x] Keep admin visual style dense and work-focused: no marketing hero layout, no nested cards, no decorative gradients, status with text labels, keyboard-reachable controls and no hover-only actions.

- [x] Add reusable Media Picker and integrate with parent editors (AC: 3)
  - [x] Build a picker that can be reused by media reference fields without turning admin into a full SPA. Prefer progressive enhancement or an Astro/vanilla dialog; only add a React island if existing code patterns show it is necessary.
  - [x] Picker input contract should accept allowed media kinds/extensions so a PDF cannot be selected for image-only fields.
  - [x] Picker selection must write the selected asset's existing `reference`/`publicPath` value into the parent form field. Do not force parent entities to store a new asset id unless all existing parent schemas and public renderers are migrated safely.
  - [x] Integrate picker controls into:
    - [x] Page Content hero media in `src/components/admin/pages/PageSeoHeroForm.astro`.
    - [x] Knowledge Article featured image in `src/components/admin/knowledge/KnowledgeArticleForm.astro`.
    - [x] Sample Website thumbnail/desktop/mobile fields in `src/components/admin/samples/SampleWebsiteForm.astro`.
    - [x] Team member image reference in `src/components/admin/team-timeline/TeamMemberForm.astro`.
  - [x] Keep existing text inputs editable for manual URL/reference fallback. Picker adds selection support; it must not remove existing validation or dirty-state behavior.
  - [x] Parent save/publish services must continue to validate selected references through their existing image/document whitelist helpers.

- [x] Implement reference-aware delete and usage reporting (AC: 4, 5)
  - [x] Add a usage helper such as `src/server/media/usage.ts` that checks references by comparing asset `reference` and `public_path` against all relevant published tables and, where useful, draft/admin tables for warning copy.
  - [x] Required published usage checks for this story:
    - [x] `published_pages.hero_media_ref` and media refs inside published page sections JSON.
    - [x] `published_knowledge_articles.featured_image_ref`.
    - [x] `published_sample_websites.thumbnail_ref`, `desktop_image_ref`, `mobile_image_ref`.
    - [x] `published_team_members.image_ref`.
    - [x] Current free resources if document media is in scope: `published_free_resources.file_ref`.
  - [x] If published usage exists, block hard delete and return locations such as "Page Content: Trang chu hero", "Knowledge Article: <title>", "Sample Website: <name>", "Team: <name>", or a best-effort entity type/id if title is unavailable.
  - [x] If only draft usage exists, warn clearly before delete or block according to the safer existing pattern. Do not silently break draft references.
  - [x] Do not attempt to scan arbitrary prose content by fragile string search unless the field is known to store a media reference.

- [x] Wire revisions, permissions and public-safety boundaries (AC: 6, 7)
  - [x] If auditing media through existing revision UI, add `media_asset` to `REVISION_ENTITY_TYPES` and `CONTENT_REVISION_ENTITY_TYPES` in `src/server/revisions/revisions.types.ts`.
  - [x] Update `src/pages/admin/revisions.astro` labels/filter text and focused revision tests for media assets.
  - [x] Keep Media nav available to Admin/Editor only in `src/server/auth/permissions.ts`; Sales must not see nav and direct-open must route to no-permission.
  - [x] Public pages must keep rendering already-published references safely; this story should not expose draft media, admin asset metadata, uploader ids or revision data to public pages.

- [x] Tests and verification (AC: all)
  - [x] Expand `tests/e2e/admin-media.spec.ts` from MVP-1 reference contracts to full library contracts.
  - [x] Add tests for upload schema validation: valid image/document, unsupported extension, MIME mismatch where testable, image >5MB, document >20MB, unsafe path/protocol and overlong metadata.
  - [x] Add query tests for search/filter/pagination/no-match/reset contracts.
  - [x] Add service tests for metadata update, retryable persistence failure, delete blocked by published usage, delete blocked/warned by draft usage, and safe delete of unreferenced asset.
  - [x] Add source-contract tests proving picker is integrated into Page Content, Knowledge Article, Sample Website and Team forms without removing manual inputs.
  - [x] Add route/action role tests: Admin/Editor can access upload/library/picker; Sales cannot access route or submit direct action.
- [x] Add revision tests if `media_asset` is wired into revision entity types.
- [x] Run `npm run db:generate`, `npm run check`, `npm run build`, focused `tests/e2e/admin-media.spec.ts`, impacted parent specs (`admin-pages`, `admin-knowledge-articles`, `admin-sample-websites`, `admin-team-timeline`, `admin-shell`, `admin-revisions` if changed), and full Chromium regression if feasible.

### Review Findings

- [x] [Review][Patch] Add revision audit for manual media reference creation. [src/server/media/service.ts:268]
- [x] [Review][Patch] Make media create/update/delete DB, storage, and revision writes transactional or compensating so failed revision/storage steps cannot leave inconsistent active rows or orphaned files. [src/server/media/service.ts:359]
- [x] [Review][Patch] Close delete and update races by constraining active-row mutation and rechecking usage within the delete operation. [src/server/media/service.ts:521]
- [x] [Review][Patch] Add picker search or server-backed selection so older assets beyond the initial recent limit can be found. [src/components/admin/media/MediaPickerDialog.astro:67]
- [x] [Review][Patch] Pass extension constraints into picker integrations whose form validators reject ICO files. [src/components/admin/pages/PageSeoHeroForm.astro:286]
- [x] [Review][Patch] Surface metadata edit validation and service failures beside the submitted fields while preserving attempted values. [src/components/admin/media/MediaAssetTable.astro:62]
- [x] [Review][Patch] Handle invalid media filter query params without throwing the admin media page. [src/pages/admin/media.astro:128]
- [x] [Review][Patch] Clamp or recover out-of-range media list pages after filters/search reduce the result set. [src/server/media/queries.ts:204]
- [x] [Review][Patch] Harden storage path resolution against sibling-prefix paths by checking relative path traversal, not only string prefix. [src/server/media/storage.ts:127]
- [x] [Review][Patch] Limit usage scanning to known media-reference fields instead of recursively matching every arbitrary section string. [src/server/media/usage.ts:30]
- [x] [Review][Patch] Add direct-submit role enforcement coverage for upload, update, delete, and reference actions. [tests/e2e/admin-media.spec.ts:804]

## Dev Notes

### Source Requirements

- Epic source: `_bmad-output/planning-artifacts/epics.md`, Story 7.5 "Full Media Library and Picker".
- PRD source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`, FR-28, FR-29, NFR-6, NFR-7, NFR-8, NFR-9 and Media Library screen.
- Architecture source: `_bmad-output/planning-artifacts/architecture.md`, especially Media Handling mapping, Astro Actions, service/query boundaries, DB schema/migrations, admin/public read separation and asset organization.
- UX source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md` and `DESIGN.md`, especially Media surface behavior, filters, validation, destructive confirmation, accessibility and dense admin style.

### Current Repository State

- Workspace has no `.git` metadata; `baseline_commit` is `NO_VCS`. Use file inspection, previous story records and tests instead of git diff.
- No `project-context.md` exists in this workspace.
- Actual package stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`. Do not add new UI/form/state/storage libraries without explicit approval.
- Current Media implementation is Story 2.3 minimal reference handling:
  - `src/db/schema/media.ts` defines `media_assets` with `id`, `label`, `reference`, `media_kind`, `extension`, `alt_text`, user metadata and timestamps.
  - `src/server/media/schemas.ts` validates safe URL/path references and exports image/document extension whitelists.
  - `src/server/media/service.ts` has `createMediaReference()` only; it stores metadata but does not upload files, search, edit, delete or track usage.
  - `src/server/media/queries.ts` has `listRecentMediaAssets(limit = 25)` only.
  - `src/actions/media.ts` exposes `media.createMediaReference`, guarded by `CONTENT_ADMIN_ROLES`.
  - `src/pages/admin/media.astro` renders MVP-1 reference-only copy, `MediaReferenceForm` and `MediaReferenceList`.
- Media nav is already enabled for Admin/Editor and denied for Sales in `src/server/auth/permissions.ts`.

### Existing Media Reference Consumers

- Page Content:
  - `src/components/admin/pages/PageSeoHeroForm.astro` has `heroMediaRef` text input.
  - `src/server/content/schemas.ts` validates hero media with image extensions excluding `.ico`.
  - `src/server/content/page-sections.ts` also validates section fields of type `mediaRef`/`reference`; public preview warnings use `getMediaReferenceMetadata()`.
- Knowledge Article:
  - `src/components/admin/knowledge/KnowledgeArticleForm.astro` has required `featuredImageRef`.
  - `src/server/knowledge/schemas.ts` validates image references and rejects `.ico` and `.pdf`.
- Sample Website:
  - `src/components/admin/samples/SampleWebsiteForm.astro` has `thumbnailRef`, `desktopImageRef`, `mobileImageRef`.
  - `src/server/samples/schemas.ts` validates image references and rejects `.ico`/PDF.
- Team:
  - `src/components/admin/team-timeline/TeamMemberForm.astro` has `imageRef`.
  - `src/server/team-timeline/schemas.ts` validates image references using `IMAGE_MEDIA_EXTENSIONS`.
- Free Resource:
  - `published_free_resources.file_ref` stores PDF document references after Stories 7.1/7.2. Include this in delete usage checks if the Media Library handles documents.

### Implementation Guidance

- Extend the existing `media_assets` model. Do not create a separate "uploads" table unless the implementation needs an internal child table; the Media Library should be the authoritative media asset surface.
- Keep backward compatibility: existing records may have `reference` but no stored file metadata. The full library must list them and allow metadata edit/delete checks where possible.
- Store parent field values as reference/path strings for this story. Migrating all parent entities to asset ids would be larger than Story 7.5 and risks breaking public renderers.
- Storage provider is still an architecture open choice. The safe implementation path is a thin storage adapter boundary plus local configured storage for dev/test. Avoid hardcoding Vercel filesystem persistence assumptions.
- Reference-aware delete must be server-owned and must check actual published content before every delete. A UI warning from stale page data is not enough.
- Physical file deletion should never run from UI components. It belongs in `src/server/media/service.ts` or the storage adapter.
- Search/filter should be server-side or action/query-backed; do not require a global client state store or TanStack Query for this story.
- Keep manual text input fallback next to picker controls so users can paste a URL/reference when needed and so existing validation/test paths keep working.
- Deleting media is destructive. Require confirmation that names the asset and consequence, and do not rely on color-only warning.

### Previous Story Intelligence

- Story 7.4 established Team/Timeline as the newest media-consuming domain; integrate picker into `TeamMemberForm.astro` and include `published_team_members.image_ref` in usage checks.
- Story 7.4 review fixed lifecycle/audit bugs around using the actual published row for hide snapshots. Apply the same discipline when building media delete revisions: snapshots must reflect the actual asset row and storage status.
- Story 7.3 and 7.4 both fixed fallback resurrection problems after admin-published empty/hidden state. Media delete usage checks must avoid resurrecting static references or silently breaking published state.
- Story 7.2 review found public helpers must revalidate persisted media/file references before exposing download behavior. The Media Library must not assume old references are safe merely because they are persisted.
- Story 7.1 and 7.2 separated admin content actions from public visitor actions. Media upload/edit/delete stays admin-only under `CONTENT_ADMIN_ROLES`.
- Recent stories rely on source-contract Playwright tests plus focused service tests with mock clients. Follow that pattern and add full browser role tests where DB-backed env is available.

### Architecture Compliance

- Admin routes stay under `/admin`; media route is `/admin/media`.
- Astro pages/components should load read models through server query helpers and action results. They must not import Drizzle tables directly.
- Actions validate input, enforce role guards, then call media services. Services own writes, storage operations, reference checks and revision records.
- Database table/column names use snake_case. TypeScript/action payloads use camelCase.
- Public routes render published content references only and must not expose admin media metadata, draft references, uploader ids or revision data.
- Upload limits and validation errors must follow NFR-6, NFR-7, NFR-8 and NFR-9.

### UX Guidance

- Media Library is an internal work tool: dense filters, table/grid/list, upload panel, metadata edit and clear destructive states. Do not use a landing-page hero or decorative layout.
- Filter bar should preserve typed search when filters change, show result count, offer reset and communicate no-match state.
- Every asset status and type must have text labels, not color alone.
- File/metadata validation appears beside the field. Toast-only validation is not sufficient.
- Picker dialog/sheet must be keyboard reachable, trap focus if modal, close with Escape except during destructive confirmation, and return focus to opener.
- Touch targets for picker/delete controls should be at least 44px on touch surfaces.

### Latest Technical Notes

- Astro Actions support validated form data and HTML form actions, and docs call out `enctype="multipart/form-data"` for file uploads recognized by `z.instanceof(File)`. Source: https://docs.astro.build/en/guides/actions/
- Astro Actions docs include authorization guidance inside action handlers; keep `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)` before media writes or file operations. Source: https://docs.astro.build/en/guides/actions/
- Drizzle supports PostgreSQL insert `.returning()` for created rows and transactions for multi-step logical writes; use transactions around DB metadata changes and reference/delete decisions where the current db client supports it. Sources: https://orm.drizzle.team/docs/insert and https://orm.drizzle.team/docs/transactions
- Drizzle delete supports `where(...)` and PostgreSQL `.returning()`; use this only after server-side usage checks pass. Source: https://orm.drizzle.team/docs/delete
- Zod 4 refinements should return falsy values rather than throw; keep upload/reference checks in schema/service validation with explicit field messages. Source: https://zod.dev/api

### Expected File Touches

- New or substantially expanded:
  - `src/server/media/storage.ts`
  - `src/server/media/usage.ts`
  - `src/components/admin/media/MediaUploadForm.astro`
  - `src/components/admin/media/MediaLibraryFilters.astro`
  - `src/components/admin/media/MediaAssetGrid.astro` or `MediaAssetTable.astro`
  - `src/components/admin/media/MediaAssetMetadataForm.astro`
  - `src/components/admin/media/MediaDeletePanel.astro`
  - `src/components/admin/media/MediaPickerDialog.astro`
- Updated:
  - `src/db/schema/media.ts`
  - `src/db/schema/index.ts`
  - `src/server/media/schemas.ts`
  - `src/server/media/media.types.ts`
  - `src/server/media/queries.ts`
  - `src/server/media/service.ts`
  - `src/actions/media.ts`
  - `src/actions/index.ts` if action exports change
  - `src/pages/admin/media.astro`
  - `src/components/admin/media/MediaReferenceForm.astro`
  - `src/components/admin/media/MediaReferenceList.astro`
  - `src/components/admin/pages/PageSeoHeroForm.astro`
  - `src/components/admin/knowledge/KnowledgeArticleForm.astro`
  - `src/components/admin/samples/SampleWebsiteForm.astro`
  - `src/components/admin/team-timeline/TeamMemberForm.astro`
  - `src/server/revisions/revisions.types.ts` and `src/pages/admin/revisions.astro` if `media_asset` revisions are added
  - `.env.example` and `src/config/env.ts` if local storage config is required
  - generated Drizzle migration files under `drizzle/`
  - `tests/e2e/admin-media.spec.ts`
  - impacted tests: `tests/e2e/admin-pages.spec.ts`, `tests/e2e/admin-knowledge-articles.spec.ts`, `tests/e2e/admin-sample-websites.spec.ts`, `tests/e2e/admin-team-timeline.spec.ts`, `tests/e2e/admin-shell.spec.ts`, `tests/e2e/admin-revisions.spec.ts` if revision UI changes

## Testing

Minimum verification before marking done:

- `npm run db:generate` after schema changes.
- `npm run check`.
- `npm run build`.
- `npx playwright test tests/e2e/admin-media.spec.ts --project=chromium --reporter=line`.
- Focused impacted parent specs for picker integration and unchanged validations.
- Focused admin shell permission tests.
- Focused revision tests if `media_asset` revision support is wired.
- Full Chromium regression if feasible.

## Definition of Done

- All acceptance criteria are implemented and covered by focused tests.
- Admin/Editor can upload supported assets, search/filter/page through Media Library, edit metadata, use picker in all required parent editors, and delete only unreferenced assets after confirmation.
- Sales and unauthenticated users cannot access Media Library data, route or actions.
- Published content references are protected from hard deletion and usage copy is useful enough for an editor to find the blocker.
- Existing manual media reference fields and validation helpers still work.
- File List and Dev Agent Record are updated during implementation.
- `npm run check` and `npm run build` pass.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED confirmed: `npx playwright test tests/e2e/admin-media.spec.ts --project=chromium --grep "validates upload|media queries|media services|usage helper|uses media action|picker is integrated|revision history" --reporter=line` failed before implementation because `src/server/media/usage` did not exist.
- Focused media contracts after implementation: `npx playwright test tests/e2e/admin-media.spec.ts --project=chromium --grep "validates upload|media queries|media services|usage helper|uses media action|picker is integrated|revision history|media storage config|media schema" --reporter=line` -> 9 passed.
- Full media spec: `npx playwright test tests/e2e/admin-media.spec.ts --project=chromium --reporter=line` -> 14 passed, 3 skipped local DB-backed role tests.
- Impacted parent/revision/shell specs: `npx playwright test tests/e2e/admin-pages.spec.ts tests/e2e/admin-knowledge-articles.spec.ts tests/e2e/admin-sample-websites.spec.ts tests/e2e/admin-team-timeline.spec.ts tests/e2e/admin-shell.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` -> 94 passed, 11 skipped.
- Migration verification: `$env:DATABASE_URL='postgres://postgres:postgres@localhost:5432/psb_generate'; npm run db:generate` -> no additional schema changes after `0027_wonderful_nova`.
- Static checks: `npm run check` -> 0 errors, 0 warnings.
- Production build: `npm run build` -> passed.
- Full Chromium regression: `npx playwright test --project=chromium --reporter=line` -> 261 passed, 38 skipped.
- Review patch verification: `npm run check` -> 0 errors, 0 warnings.
- Review patch focused media spec: `npx playwright test tests/e2e/admin-media.spec.ts` -> 15 passed, 3 skipped local DB-backed role tests.
- Review patch impacted parent/admin specs: `npx playwright test tests/e2e/admin-pages.spec.ts tests/e2e/admin-knowledge-articles.spec.ts tests/e2e/admin-sample-websites.spec.ts tests/e2e/admin-team-timeline.spec.ts tests/e2e/admin-shell.spec.ts tests/e2e/admin-revisions.spec.ts` -> 94 passed, 11 skipped local DB-backed role tests.
- Review patch production build: `npm run build` -> passed.

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created for Story 7.5.
- Implemented full Media Library model/storage expansion with local filesystem adapter boundary and no new storage dependency.
- Added upload, metadata update, list/filter/picker/delete schemas, queries, services and role-guarded Astro Actions under the existing `media` namespace.
- Replaced `/admin/media` MVP-1 page with upload, filters, paged table, metadata edit and reference-aware delete while preserving manual reference creation.
- Added reusable Astro/vanilla Media Picker and integrated it into Page Content hero, Knowledge featured image, Sample Website media fields and Team member image fields without changing parent storage contracts.
- Added usage scanning across published and draft Pages, Knowledge, Samples, Team and Free Resources; hard delete is blocked when known usage exists.
- Added `media_asset` revision support and service-owned audit recording for media upload/update/delete.
- Code review patches applied: manual reference audit, transaction-aware media mutations, soft delete race guards, picker search/extension constraints, metadata error preservation, safe filter/page handling, hardened storage path checks, schema-aware usage scanning and direct-submit role coverage.

### File List

- `.env.example`
- `drizzle/0027_wonderful_nova.sql`
- `drizzle/meta/0027_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/media.ts`
- `src/components/admin/knowledge/KnowledgeArticleForm.astro`
- `src/components/admin/media/MediaAssetMetadataForm.astro`
- `src/components/admin/media/MediaAssetTable.astro`
- `src/components/admin/media/MediaDeletePanel.astro`
- `src/components/admin/media/MediaLibraryFilters.astro`
- `src/components/admin/media/MediaPickerDialog.astro`
- `src/components/admin/media/MediaUploadForm.astro`
- `src/components/admin/pages/PageSeoHeroForm.astro`
- `src/components/admin/samples/SampleWebsiteForm.astro`
- `src/components/admin/samples/SampleWebsiteList.astro`
- `src/components/admin/team-timeline/TeamMemberForm.astro`
- `src/components/admin/team-timeline/TeamTimelineList.astro`
- `src/config/env.ts`
- `src/db/schema/media.ts`
- `src/pages/admin/knowledge/[id].astro`
- `src/pages/admin/media.astro`
- `src/pages/admin/pages/[slug].astro`
- `src/pages/admin/revisions.astro`
- `src/pages/admin/samples/index.astro`
- `src/pages/admin/team-timeline/index.astro`
- `src/server/media/media.types.ts`
- `src/server/media/queries.ts`
- `src/server/media/schemas.ts`
- `src/server/media/service.ts`
- `src/server/media/storage.ts`
- `src/server/media/usage.ts`
- `src/server/revisions/revisions.types.ts`
- `tests/e2e/admin-media.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`

## Change Log

- 2026-06-27: Created comprehensive Story 7.5 context and moved story to ready-for-dev.
- 2026-06-27: Implemented full Media Library upload/search/picker/delete/audit workflow and moved story to review.
- 2026-06-27: Applied all code review findings, verified focused checks/build, and moved story to done.
