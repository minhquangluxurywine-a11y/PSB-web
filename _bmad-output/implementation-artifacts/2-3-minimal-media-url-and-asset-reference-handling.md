---
baseline_commit: NO_VCS
---

# Story 2.3: Minimal Media URL and Asset Reference Handling

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or Editor,  
I want to attach media by URL or minimal asset reference,  
so that content can use images/files before the full Media Library exists.

## Acceptance Criteria

1. Given a settings/content form with a media field, when the user enters a valid media URL or supported asset reference, then the media value can be saved with the parent entity, and the UI displays the value in a recognizable preview or reference summary.
2. Given the user enters an unsupported file type or over-limit media reference, when they save, then the field shows allowed format and size guidance, and the attempted URL/reference remains in the form.
3. Given a saved media reference is used by a published setting/content entity, when the user views the editor later, then the reference is visible and editable, and the system does not require uploading the same media again.
4. Given MVP-1 media handling is minimal, when the user opens media management, then the UI communicates that full searchable library features are deferred, and active routes do not imply unavailable MVP-2 behavior.
5. Given a non-authorized role attempts to attach media to content, when the mutation is submitted, then the server denies the mutation, and no media reference is persisted.

## Tasks / Subtasks

- [x] Extract a shared minimal media reference contract (AC: 1, 2, 3)
  - [x] Add `src/server/media/schemas.ts` with reusable validation helpers for URL/path references instead of duplicating the current logo/favicon parser in `src/server/settings/schemas.ts`.
  - [x] Accept only trimmed `http(s)` URLs or site-root paths beginning with a single `/`; reject protocol-relative `//...`, `data:`, `blob:`, `javascript:`, `mailto:`, `ftp:`, hash-only values, malformed URLs and overlong references.
  - [x] Detect reference kind from pathname extension, ignoring query/hash. MVP-1 whitelist: images `.svg`, `.png`, `.webp`, `.jpg`, `.jpeg`, `.avif`, `.ico`; documents `.pdf` only unless architecture/PRD is explicitly updated.
  - [x] Keep reference strings max 2048 characters. Show image 5MB and document 20MB guidance from NFR-9, but do not fetch remote URLs or pretend to know byte size for URL-only references.
  - [x] If an upload `File` or explicit `sizeBytes` metadata is introduced by implementation, enforce image <= 5MB and document <= 20MB at the schema/service boundary. Binary upload itself is not required by this story.
  - [x] Update `updateBrandSeoSettingsSchema` to reuse the shared helper for `logoRef` and `faviconRef` while preserving Story 2.2 behavior and tests.

- [x] Add minimal Media Asset persistence for reusable references (AC: 1, 3, 5)
  - [x] Create `src/db/schema/media.ts` with a `media_assets` table for reference metadata. Suggested columns: `id`, `label`, `reference`, `media_kind`, `extension`, `alt_text`, `created_by_user_id`, `updated_by_user_id`, `created_at`, `updated_at`.
  - [x] Use snake_case database columns and camelCase TypeScript fields. Add check constraints for `media_kind in ('image', 'document')`; add a reference uniqueness guard only if service behavior intentionally reuses existing references instead of creating duplicates.
  - [x] Reference `user.id` for creator/updater with `onDelete: "set null"` to match settings audit columns.
  - [x] Export the schema from `src/db/schema/index.ts` and generate a Drizzle migration under the existing `drizzle/` output folder. Do not hand-write the migration unless `drizzle-kit generate` cannot run.
  - [x] Add `src/server/media/{queries,service}.ts` and a small type contract. Query helpers should list the most recent 25 references for `/admin/media`; services should create or reuse a media reference and return structured success/failure results.
  - [x] Do not add hard delete, reference usage tracking, asset rename workflow, search/filter, storage provider, image optimization or upload endpoints in this story. Full Media Library and deletion semantics remain Epic 7.

- [x] Add a Media Astro Action with server-side role enforcement (AC: 1, 2, 5)
  - [x] Create `src/actions/media.ts` with a `media.createMediaReference` action using `defineAction({ accept: "form", input, handler })`.
  - [x] Reuse `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)` so Admin and Editor can register references and Sales/unauthenticated users are denied server-side.
  - [x] Pass the authenticated actor id into the media service for `createdByUserId`/`updatedByUserId`.
  - [x] Return results consistent with existing settings/user action style: `success`, `values`, optional `fieldErrors`, `formError`, `retryable`, and success `message`.
  - [x] Export `media` from `src/actions/index.ts`. Do not expose a REST API for URL/reference registration.

- [x] Replace the `/admin/media` placeholder with the MVP-1 reference surface (AC: 1, 2, 3, 4)
  - [x] Update `src/pages/admin/media.astro`; keep `prerender = false` and `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`.
  - [x] Add `src/components/admin/media/MediaReferenceForm.astro` and, if useful, `MediaReferenceList.astro`.
  - [x] Use existing admin primitives/classes (`AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `.form-field`, `.admin-field-help`, `.admin-field-message-error`, `.admin-button-primary`, `.admin-status-badge`).
  - [x] Form fields should cover: label/name, media URL or site-root asset reference, optional alt text. Derive media kind/extension from the reference; do not ask the user to pick a fake library type.
  - [x] Preserve attempted values after input validation errors or retryable persistence failures. Field errors must appear beside fields, not only in top-level copy.
  - [x] Show a recognizable summary for saved references: label, kind/extension badge, reference text/link, optional alt text and created/updated context when available. For image references, an inline thumbnail preview is acceptable if it stays small and gracefully handles broken external URLs.
  - [x] Keep visible Vietnamese copy that full searchable library, upload, picker, rename and delete are deferred. The route must not show upload controls, search/filter UI, drag/drop, delete buttons or a picker affordance.

- [x] Preserve current settings/public behavior while integrating the shared validator (AC: 1, 2, 3)
  - [x] `/admin/settings` remains Admin-only. Story 2.3 must not make Website Settings editable by Editor just because the shared media validator supports Editor-owned media references elsewhere.
  - [x] Keep existing brand/SEO saves, validation, retry behavior and DB-backed tests passing after moving media-reference validation into `src/server/media/schemas.ts`.
  - [x] For AC 3 in this story, use the currently available parent media fields (`logoRef` and `faviconRef`) plus the `/admin/media` reference registry to prove saved references remain visible/editable. Do not build Story 2.4 publish state or Epic 3 content editors early just to create a published parent entity.
  - [x] Do not switch public components/routes from `siteConfig` to unpublished media/settings values. Story 2.4 owns draft/preview/publish and public-safe rendering.
  - [x] Do not edit `src/config/site.ts` to store admin-entered media references.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-media.spec.ts` or an equivalent focused suite for media reference schema, persistence contract, route UI and role denial.
  - [x] Test valid `http(s)` image URL, valid site-root image path, valid PDF reference and extension normalization with query strings.
  - [x] Test rejection of unsupported extensions, protocol-relative URLs, non-http protocols, script-like values, hash-only values, malformed references and references over 2048 characters.
  - [x] Test that validation failure preserves attempted form input and shows format/size guidance.
  - [x] Test service failure returns retryable failure and preserves attempted values.
  - [x] Test media schema and migration include `media_assets` and the expected columns/checks.
  - [x] Test `/admin/media` communicates MVP-1 minimal scope and does not include upload/search/delete/full-library affordances.
  - [x] Add DB-backed E2E when env vars are configured: Admin and Editor can register a media reference, reload `/admin/media`, and see the saved summary; Sales direct-open is denied.
  - [x] Add direct-post checks that Sales cannot call the media action and no media reference is persisted.
  - [x] Keep `tests/e2e/admin-settings.spec.ts` passing after validator reuse and update static import expectations if helper locations change.
  - [x] Run `npm run check`, `npm run build`, `npm run test:e2e -- tests/e2e/admin-media.spec.ts --workers=1 --reporter=line`, `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line`, and full Playwright when local runtime permits.

### Review Findings

- [x] [Review][Patch] Reject malformed slash/backslash media references that bypass single-slash path validation [src/server/media/schemas.ts]
- [x] [Review][Patch] Make optional `altText` truly optional for direct/action submissions [src/server/media/schemas.ts]
- [x] [Review][Patch] Prove denied Sales direct-post payload is not persisted [tests/e2e/admin-media.spec.ts]
- [x] [Review][Patch] Do not render arbitrary external image URLs as admin preview thumbnails [src/components/admin/media/MediaReferenceList.astro]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6, 2.1 and 2.2 are done. The workspace is not a Git repository, so use `baseline_commit: NO_VCS` and rely on story/code inspection rather than git history.
- Sprint selected this story because `2-3-minimal-media-url-and-asset-reference-handling` was the first `backlog` story in `_bmad-output/implementation-artifacts/sprint-status.yaml` at creation time.
- `/admin/media` already exists as a placeholder in `src/pages/admin/media.astro`. It is guarded with `CONTENT_ADMIN_ROLES` and currently renders `AdminPagePlaceholder` only; it does not read, validate, save or list media.
- `src/server/auth/permissions.ts` already includes the Media nav item and route access for Admin + Editor. Sales must remain excluded.
- `src/actions/index.ts` currently exports only `settings` and `users`. Add `media` there.
- `src/db/schema/index.ts` currently exports auth and settings schema. Add media schema there.
- `src/server/settings/schemas.ts` currently owns private helpers for brand URL and logo/favicon reference validation. The important recent code-review fix is `value.startsWith("/") && !value.startsWith("//")`; do not regress protocol-relative rejection when extracting shared helpers.
- `src/components/admin/settings/BrandSeoSettingsForm.astro` contains asset-reference helper copy and dirty-state handling. Preserve the Admin-only form behavior while reusing the shared validator.
- `tests/e2e/admin-shell.spec.ts` already expects Media in Admin and Editor navigation. Do not remove or disable the route.
- `tests/e2e/admin-settings.spec.ts` has static and DB-backed coverage for `logoRef`/`faviconRef`; update it carefully if helper imports move.

### Story Scope Boundaries

Do include:

- Minimal URL/path reference validation.
- A small reusable media asset/reference metadata table and service abstraction.
- `/admin/media` as an Admin/Editor surface for registering and viewing recent references.
- Shared validator reuse by settings logo/favicon fields.
- Field-level validation, retryable failure behavior and role-denial tests.

Do not include:

- Binary upload implementation, `src/pages/api/media/upload.ts`, storage provider selection, local file writes, cloud storage, image processing or generated thumbnails.
- Full searchable Media Library, media picker dialog, rename flow, alt-text bulk editing, delete/archive UI, reference usage tracking or hard-delete safety. Those belong to Epic 7 Story 7.5 unless a later course correction promotes them.
- Page Content, Sample Website, Knowledge Article or Team editors. Those later stories will consume this media reference foundation.
- Draft/publish/public rendering semantics. Story 2.4 owns publish state and public-safe reads.
- Revision snapshots. Story 2.5 owns read-only revision foundation.
- React, React Hook Form, TanStack Query or new UI libraries. They are not installed and are unnecessary for this Astro form surface.

### Suggested Data Contract

Use this as the implementation target unless code inspection reveals a smaller compatible shape:

```ts
export type MediaReferenceKind = "image" | "document";

export interface MediaReferenceFormValues {
  label: string;
  reference: string;
  altText: string;
}

export interface MediaAssetListItem {
  id: string;
  label: string;
  reference: string;
  mediaKind: MediaReferenceKind;
  extension: string;
  altText: string;
  updatedAt: Date;
  updatedAtLabel: string;
}
```

Suggested DB columns:

```ts
id: text("id").primaryKey(),
label: text("label").notNull(),
reference: text("reference").notNull(),
mediaKind: text("media_kind").notNull(),
extension: text("extension").notNull(),
altText: text("alt_text"),
createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
```

Use `node:crypto` `randomUUID()` in the service if the project has no existing id helper. Keep all Drizzle access inside `src/server/media/*`.

### Validation Rules

- `label`: required, trimmed, max 120.
- `reference`: required, trimmed, max 2048, `http(s)` URL or site-root path beginning with `/`, but not `//`.
- Image extensions: `.svg`, `.png`, `.webp`, `.jpg`, `.jpeg`, `.avif`, `.ico`.
- Document extensions: `.pdf`.
- Reject unsupported or dangerous schemes, protocol-relative references, missing pathnames, hash-only strings and malformed URLs.
- `altText`: optional, trimmed, max 180. For image references, show helper copy encouraging meaningful alt text; do not block save if blank in MVP-1 unless later accessibility rules promote it to required for published content.
- URL-only references cannot prove remote file byte size. Show NFR-9 guidance in helper/error copy and enforce actual bytes only if a future upload input exists.

### Architecture Guardrails

- Astro pages load read models through server query helpers; UI components do not call Drizzle directly.
- Admin writes go through Astro Actions, Zod input validation, `requireRole`, domain service and Drizzle.
- DB schema belongs under `src/db/schema`; migrations are generated to the actual configured folder `drizzle/` from `drizzle.config.ts`.
- Database/table/column names use snake_case; TypeScript values use camelCase.
- Public reads must stay separate from admin/draft reads. Do not expose unpublished media/settings values to public pages.
- `public/assets/uploads` is only an architecture option if upload storage is later selected. Vercel + SSR is the primary deployment target, so do not assume writable local storage for MVP-1.

### UX Requirements

- Admin UI remains a dense internal tool: no hero layout, marketing copy, decorative gradients or card-inside-card patterns.
- Media form fields need persistent Vietnamese labels, helper/error text near the field, visible focus, `aria-invalid`, and `aria-describedby`.
- Save failures preserve input and show retryable copy.
- Dirty state is recommended for the media form if the implementation adds client-side script, following settings forms. At minimum, validation failures must preserve all attempted values.
- Every status/message must include text, not color alone.
- `/admin/media` must clearly say this is MVP-1 minimal reference handling and that full library capabilities are deferred, without presenting disabled dead-end controls.

### Previous Story Intelligence

- Story 2.2 established the current brand/SEO settings path and tests. Do not rewrite it wholesale.
- The logo/favicon validation parser in Story 2.2 is the wheel to reuse. Extract it into `src/server/media/schemas.ts` or call a shared exported helper from there.
- Story 2.2 code review specifically caught protocol-relative `//cdn.example.com/logo.svg` being accepted as a site-root path. Keep explicit tests for this in both media and settings validation.
- Story 2.2 uses separate settings forms on `/admin/settings`; tests must scope assertions when multiple forms are present.
- Direct-post authorization tests should use otherwise-valid payloads so 401/403 cannot be masked by validation failure.
- Existing DB-backed E2E flows skip locally without env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Current Vietnamese string literals show mojibake in some files/tool output. Preserve existing file encoding behavior and verify tests against actual rendered labels.

### Latest Technical Information

Verified from `package.json` and `npm view` on 2026-06-21:

- `astro`: local `^6.4.8`, latest `6.4.8`
- `@astrojs/vercel`: local `^10.0.8`, latest `10.0.8`
- `drizzle-orm`: local `^0.45.2`, latest `0.45.2`
- `drizzle-kit`: local `^0.31.10`, latest `0.31.10`
- `zod`: local `^4.4.3`, latest `4.4.3`
- `better-auth` / `@better-auth/drizzle-adapter`: local `^1.6.20`, latest `1.6.20`
- `@playwright/test` / `playwright`: local `^1.61.0`, latest `1.61.0`

Official docs checked on 2026-06-21:

- Astro Actions support type-safe backend functions, form actions, input validation and handler-side authorization. Source: https://docs.astro.build/en/guides/actions/
- Astro `astro:actions` reference covers action organization and server action APIs. Source: https://docs.astro.build/en/reference/modules/astro-actions/
- Astro endpoints are for route semantics; this story should not add a media upload endpoint because upload/storage is out of scope. Source: https://docs.astro.build/en/guides/endpoints/
- Drizzle Kit owns migration generation/execution, and the project config outputs migrations to `./drizzle`. Source: https://orm.drizzle.team/docs/migrations
- Drizzle PostgreSQL schema uses `pgTable`, `text`, `timestamp`, `check`, `index` and related helpers. Source: https://orm.drizzle.team/docs/column-types/pg
- Zod 4 supports string trim/max/refine and URL-oriented validation; note that generic `z.url()` is permissive, so keep explicit `http(s)` and site-root checks. Source: https://zod.dev/api
- Better Auth Drizzle adapter remains the auth/database integration in use. Source: https://better-auth.com/docs/adapters/drizzle

### Expected File Changes

Likely new files:

- `src/actions/media.ts`
- `src/db/schema/media.ts`
- `src/server/media/schemas.ts`
- `src/server/media/queries.ts`
- `src/server/media/service.ts`
- `src/server/media/media.types.ts` or equivalent colocated types
- `src/components/admin/media/MediaReferenceForm.astro`
- `src/components/admin/media/MediaReferenceList.astro` if a separate list component improves clarity
- `tests/e2e/admin-media.spec.ts`
- New Drizzle migration and snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `src/actions/index.ts`
- `src/db/schema/index.ts`
- `src/pages/admin/media.astro`
- `src/server/settings/schemas.ts`
- `src/components/admin/settings/BrandSeoSettingsForm.astro` if helper/error copy changes
- `tests/e2e/admin-settings.spec.ts`
- `_bmad-output/implementation-artifacts/2-3-minimal-media-url-and-asset-reference-handling.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

Avoid:

- `src/pages/api/media/upload.ts`
- `public/assets/uploads`
- `src/config/site.ts`
- Public pages/layouts/components unless a test-only import scan proves they are untouched.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-media.spec.ts --workers=1 --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line`

Recommended:

- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` if nav/permission files are touched.
- Full `npm run test:e2e -- --workers=1 --reporter=line` before moving to review.

Tests must prove:

- Admin and Editor can access `/admin/media`; Sales cannot.
- Valid references save and reload into a recognizable summary.
- Invalid references preserve attempted input and do not persist.
- Direct-post non-authorized attempts return denial and do not mutate `media_assets`.
- Settings logo/favicon behavior and Story 2.2 protocol-relative rejection continue to pass after shared helper extraction.
- No upload/search/delete/full-library affordance appears on `/admin/media` in MVP-1.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 2.3: Minimal Media URL and Asset Reference Handling`
- Epic 2 context: `_bmad-output/planning-artifacts/epics.md#Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation`
- Previous story context: `_bmad-output/implementation-artifacts/2-2-manage-brand-links-logo-favicon-and-default-seo.md`
- PRD Media Library: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.11 Media Library`
- PRD NFR-8/NFR-9: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`
- PRD addendum media notes: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md`
- Architecture media mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- Architecture asset organization: `_bmad-output/planning-artifacts/architecture.md#Asset Organization`
- UX media surface: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Admin Information Architecture`
- UX state pattern: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Implementation readiness: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.6 and 2.1 through 2.2, current repository inspection, installed package inspection, npm registry version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED media suite: `npm run test:e2e -- tests/e2e/admin-media.spec.ts --workers=1 --reporter=line` failed because `src/db/schema/media` did not exist yet.
- Generated migration: `$env:DATABASE_URL='postgresql://user:password@localhost:5432/psb_test'; npm run db:generate` created `drizzle/0006_greedy_meteorite.sql`.
- GREEN media suite after model/action/UI work: `npm run test:e2e -- tests/e2e/admin-media.spec.ts --workers=1 --reporter=line` passed with 7 passed and 3 skipped DB-backed flows.
- Regression settings suite: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 16 passed and 6 skipped DB-backed flows.
- Type check: `npm run check` initially passed with 0 errors, 0 warnings and 1 Zod deprecation hint; after replacing `error.flatten()` with `z.flattenError(error)`, `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Production build: `npm run build` completed successfully.
- Admin shell regression: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` passed with 4 passed and 4 skipped DB-backed flows.
- Full Playwright suite: `npm run test:e2e -- --workers=1 --reporter=line` passed with 45 passed and 24 skipped DB-backed flows.
- Review patch media suite: `npm run test:e2e -- tests/e2e/admin-media.spec.ts --workers=1 --reporter=line` passed with 7 passed and 3 skipped DB-backed flows.
- Review patch regression: `npm run check` passed with 0 errors, 0 warnings and 0 hints; `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 16 passed and 6 skipped DB-backed flows.
- Review patch production build: `npm run build` completed successfully.
- Review patch full Playwright suite: `npm run test:e2e -- --workers=1 --reporter=line` passed with 45 passed and 24 skipped DB-backed flows.

### Completion Notes List

- Added shared media reference validation in `src/server/media/schemas.ts` for trimmed `http(s)` URLs and single-slash site-root paths, with extension-based image/document detection and protocol-relative/script-like rejection.
- Reused the shared media validator from `src/server/settings/schemas.ts` so Story 2.2 logo/favicon behavior and protocol-relative rejection stay covered by existing settings tests.
- Added `media_assets` Drizzle schema, generated migration/snapshot, list mapping, service write path, retryable failure handling and typed action result contract.
- Added `actions.media.createMediaReference` with server-side `CONTENT_ADMIN_ROLES` enforcement for Admin and Editor while keeping Sales denied.
- Replaced the `/admin/media` placeholder with an MVP-1 reference form and recent reference summary list using existing admin primitives, field-level errors and input preservation.
- Added focused media tests for schema validation, unsafe references, service persistence contract, route/action/static UI contract, DB-backed Admin/Editor flows and Sales denial.
- Preserved public/settings scope: no upload endpoint, no storage provider, no picker, no delete/search/full-library behavior and no public rendering changes.
- Resolved code review findings by rejecting backslash media references, allowing omitted `altText` as blank, proving denied Sales direct posts do not persist, and preventing arbitrary external image URL thumbnail loads in the admin media list.

### File List

- `_bmad-output/implementation-artifacts/2-3-minimal-media-url-and-asset-reference-handling.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0006_greedy_meteorite.sql`
- `drizzle/meta/0006_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/index.ts`
- `src/actions/media.ts`
- `src/components/admin/media/MediaReferenceForm.astro`
- `src/components/admin/media/MediaReferenceList.astro`
- `src/db/schema/index.ts`
- `src/db/schema/media.ts`
- `src/pages/admin/media.astro`
- `src/server/media/media.types.ts`
- `src/server/media/queries.ts`
- `src/server/media/schemas.ts`
- `src/server/media/service.ts`
- `src/server/settings/schemas.ts`
- `tests/e2e/admin-media.spec.ts`

## Change Log

- 2026-06-21: Created Story 2.3 and marked it ready for development.
- 2026-06-21: Implemented Story 2.3 and moved it to review.
- 2026-06-21: Applied code review patches, reran verification, and marked Story 2.3 done.
