---
baseline_commit: NO_VCS
---

# Story 7.1: Free Resource Management

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn quản lý tài liệu miễn phí có thể tải xuống,  
để PSB có thể xuất bản lead magnet khi phạm vi MVP-2 được promote.

## Acceptance Criteria

1. Given MVP-2 Free Resource scope is enabled, when Admin or Editor opens Free Resource Management, then they can create, edit and hide resources with name, description, file reference and display status, and the surface is not active in MVP-1 unless explicitly promoted.
2. Given the user attaches an unsupported file, when they save, then validation blocks the file and allowed file type/size guidance is shown.
3. Given a resource is hidden, when public/resource surfaces render, then the resource is not shown publicly and remains manageable in admin.
4. Given unauthorized role attempts to manage resources, when action submitted, then server denies and no resource changes persist.
5. Given resource saved or published, when revision support enabled for resources, changes are traceable according to revision pattern.

## Tasks / Subtasks

- [x] Add Free Resource data model and migration (AC: 1, 3, 5)
  - [x] Add `src/db/schema/free-resources.ts` with draft table `free_resources` and published snapshot table `published_free_resources`.
  - [x] Use snake_case database columns and camelCase TypeScript fields. Minimum columns: `id`, `name`, `description`, `file_ref`, `visibility`, `updated_by_user_id`, `published_by_user_id`, `created_at`, `updated_at`, `published_at`.
  - [x] Use the existing soft visibility lifecycle: `draft`, `visible`, `hidden`, `archived`; do not add hard delete.
  - [x] Add visibility/timestamp indexes equivalent to `sample_websites` where useful for admin list and public helper reads.
  - [x] Export the schema from `src/db/schema/index.ts` and run `npm run db:generate`.

- [x] Build the Free Resource domain module (AC: 1, 2, 3, 5)
  - [x] Add `src/server/free-resources/free-resources.types.ts`, `schemas.ts`, `queries.ts`, `service.ts`, and `public.ts`.
  - [x] Reuse the `samples` draft/published/service pattern for save draft, publish, hide/archive, read models, retryable errors, and revision snapshots.
  - [x] Validate `fileRef` as a downloadable document reference, not an image. Reuse `DOCUMENT_MEDIA_EXTENSIONS` and `isBlankOrSupportedMediaReference()` from `src/server/media/schemas.ts`; current whitelist is PDF only.
  - [x] Keep save-draft permissive for incomplete drafts, but block publish when `name`, `description`, or `fileRef` is blank or invalid.
  - [x] Unsupported file refs such as `.exe`, unsupported external media, unsafe protocols, or overlong refs must fail Zod validation with field-level guidance that mentions allowed document type and the 20MB document limit from NFR-9.
  - [x] Generate server ids with `randomUUID()` and reject client-supplied ids that do not already exist, matching the sample website protection against injected ids.
  - [x] Ensure hiding a previously published resource updates public state immediately: either publish a hidden snapshot or update the published snapshot visibility to `hidden` in the hide action.
  - [x] Add `getPublishedFreeResources()` that returns only published `visible` resources ordered by newest `publishedAt` then `id`, and returns an empty list before first publish; do not invent static fallback free resources.

- [x] Add actions and route authorization (AC: 1, 4)
  - [x] Add `src/actions/free-resources.ts` and export `freeResources` from `src/actions/index.ts`.
  - [x] All Free Resource actions must use `accept: "form"`, Zod input schemas, and `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)` before calling services.
  - [x] Add `/admin/free-resources` to `ADMIN_NAV_ITEMS` with label `Tài liệu miễn phí` as an enabled promoted MVP-2 item for `CONTENT_ADMIN_ROLES` only.
  - [x] Confirm `canAccessAdminRoute("admin", "/admin/free-resources")` and Editor are true, while Sales and unknown routes are false.
  - [x] Do not expose Free Resource management in Sales dashboard/nav/action lists.

- [x] Build the admin management UI (AC: 1, 2, 3)
  - [x] Add `src/pages/admin/free-resources/index.astro` guarded by `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` before any resource query or action-result rendering.
  - [x] Add components under `src/components/admin/free-resources/`, for example `FreeResourceForm.astro`, `FreeResourceList.astro`, and `FreeResourcePublishPanel.astro` if the page needs a separate publish/hide control.
  - [x] Reuse existing admin primitives: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, and `AdminEmptyState`.
  - [x] The UI must support create, edit, publish/update public snapshot, and hide without delete. Hidden resources remain visible in admin list.
  - [x] Show field-level errors near `name`, `description`, `fileRef`, and `visibility`; failed saves must preserve submitted values and show retryable copy without clearing the form.
  - [x] Keep the admin surface dense and operational. No hero layout, landing-page card sections, nested cards, toast-only validation, React island, client-side store, or new REST endpoint.
  - [x] Complex authoring can stay desktop-first, but visible actions must be keyboard reachable and not hover-only.

- [x] Wire public-safe read behavior without pulling in Story 7.2 (AC: 3)
  - [x] Public/resource reads may import only `src/server/free-resources/public.ts`, never admin queries, actions, or Drizzle tables directly.
  - [x] If an existing public Free Resource section is wired in this story, render only `getPublishedFreeResources().items`; if there are no visible resources, render no downloadable item and no hidden resource metadata.
  - [x] Do not implement the lead capture form, download gating, source tracking on Lead, or form configuration from Story 7.2.
  - [x] Do not expose raw `fileRef` for hidden, draft, archived, missing, or unauthorized resources.

- [x] Extend revision support for Free Resource (AC: 5)
  - [x] Add `"free_resource"` to `REVISION_ENTITY_TYPES` and `CONTENT_REVISION_ENTITY_TYPES` in `src/server/revisions/revisions.types.ts`.
  - [x] Record revisions inside Free Resource services, not UI/actions.
  - [x] Record `draft_saved` on save, `published` on public snapshot update, `hidden` or `archived` on hide/archive, with before/after snapshots and `actorUserId`.
  - [x] Ensure Editor can view Free Resource revisions through existing content revision permissions; Sales still receives no revision access.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-free-resources.spec.ts` with source-contract tests for schema exports, migrations, actions, admin route/components, public helper, and revision entity type.
  - [x] Add schema/service tests proving unsupported file refs are rejected, valid PDF refs are accepted, server ids are generated, injected missing ids are rejected, publish blocks missing required fields, and each mutation records revisions.
  - [x] Add public helper tests proving hidden, draft, and archived resources are excluded and no fallback items appear before first publish.
  - [x] Extend `tests/e2e/admin-shell.spec.ts` nav expectations for Admin/Editor to include `/admin/free-resources` and keep Sales nav unchanged.
  - [x] Add role tests proving Sales cannot access `/admin/free-resources` and unauthorized direct action attempts do not call/persist service changes.
  - [x] Run `npm run check`, `npm run build`, `npx playwright test tests/e2e/admin-free-resources.spec.ts --project=chromium --reporter=line`, `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line`, and the full Chromium suite before review.

### Review Findings

- [x] [Review][Patch] Public Free Resource section still imports static resources and renders the Story 7.2 lead form instead of `getPublishedFreeResources().items`. [src/pages/kien-thuc.astro:7]
- [x] [Review][Patch] Draft revision snapshots omit `publishedAt` when an already-published Free Resource is edited or hidden. [src/server/free-resources/service.ts:203]
- [x] [Review][Patch] Required unauthorized direct action tests are missing; current coverage only checks route permission helpers. [tests/e2e/admin-free-resources.spec.ts:172]
- [x] [Review][Patch] Public helper tests do not include a `draft` published snapshot exclusion case. [tests/e2e/admin-free-resources.spec.ts:378]
- [x] [Review][Patch] File validation tests miss explicit unsupported external media and overlong reference cases required by the story. [tests/e2e/admin-free-resources.spec.ts:183]

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); use file inspection and story history instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`.
- No `project-context.md` exists in this workspace at story creation time.
- This story is the explicit promotion of Free Resource Management from MVP-2 backlog into active admin scope. It promotes FR-19 only.
- Story 7.2 owns Free Resource lead form configuration, lead source tracking, and gated download flow. Do not implement those here.

### Existing Patterns To Reuse

- `src/db/schema/samples.ts` is the closest data model pattern: draft and published tables, soft visibility, user/timestamp metadata, and published snapshot indexes.
- `src/server/samples/service.ts` is the closest write/revision pattern: transaction wrapper, advisory lock, server-generated ids, injected-id rejection, retryable result shape, publish blockers, and revision snapshots.
- `src/server/samples/public.ts` is the closest public helper pattern, but Free Resource must not use a static fallback list. Empty before first publish is expected.
- `src/actions/samples.ts` is the closest action pattern: `defineAction({ accept: "form", input, handler })`, `requireRole(CONTENT_ADMIN_ROLES)`, `ActionError` on unauthorized roles, then domain service call.
- `src/pages/admin/samples/index.astro` and `src/components/admin/samples/*` show the admin page/form/list feedback pattern. Reuse the structure, not the sample-specific industry/order/media-image fields.
- `src/server/media/schemas.ts` already defines `DOCUMENT_MEDIA_EXTENSIONS = [".pdf"]`, `SUPPORTED_MEDIA_EXTENSIONS`, `isSupportedMediaReference()`, and `isBlankOrSupportedMediaReference()`. Free Resource file validation should reuse these helpers.
- `src/server/auth/permissions.ts` already defines `CONTENT_ADMIN_ROLES = ["admin", "editor"]`; use it for route and action authorization.

### Suggested Domain Shape

Exact internal names may vary, but keep the split explicit enough for source tests.

```ts
export const FREE_RESOURCE_VISIBILITIES = [
  "draft",
  "visible",
  "hidden",
  "archived",
] as const;

export interface FreeResourceDraftValues {
  id?: string;
  name: string;
  description: string;
  fileRef: string;
  visibility: FreeResourceVisibility;
}

export interface PublicFreeResource {
  id: string;
  name: string;
  description: string;
  fileRef: string;
}
```

Recommended actions:

```ts
actions.freeResources.saveFreeResourceDraft
actions.freeResources.publishFreeResource
actions.freeResources.hideFreeResource
```

Recommended route:

```txt
/admin/free-resources
```

### Validation Details

- `name`: required for publish, max 120 chars.
- `description`: required for publish, max 600 chars.
- `fileRef`: required for publish, max 2048 chars, PDF/document reference only with the current media whitelist.
- `visibility`: enum `draft | visible | hidden | archived`; default `draft`.
- Save draft may preserve incomplete work, but it must still reject unsupported file refs when a non-blank `fileRef` is submitted.
- File guidance must mention PDF/document-only behavior and 20MB document limit. The existing media system stores references, so this story should not create a full upload library or picker.

### Public Behavior Details

- Public helper must filter on `published_free_resources.visibility === "visible"` and must not return draft table rows.
- Public helper order should be `publishedAt` descending, then `id` ascending. Do not add manual ordering controls or `displayOrder` unless implementation discovers an existing shared pattern that requires it for published resources.
- Hidden resources remain manageable in admin but are not returned by public helper.
- If an already visible resource is hidden, the public helper must stop returning it after the hide action without requiring a separate later publish.
- Do not add fallback lead magnets from copy, page-section defaults, or static arrays. A missing published table or empty publish state should produce an empty resource list.

### Revision Details

- `free_resource` must be a first-class revision entity type for query filtering and type safety.
- Save draft snapshot should include id, name, description, fileRef, visibility, updatedAt, and publishedAt when present.
- Published snapshot should include id, name, description, fileRef, visibility, publishedByUserId, and publishedAt.
- Hide/archive revisions should capture the previous public/draft state and new hidden/archived state.
- Keep revision restore/diff UI out of scope; Story 7.6 owns FR-31.

### Source Requirements

- Epic 7 objective: when PSB promotes MVP-2 scope, admin expands into lead magnets, FAQ/team/timeline, full media library, revision restore/diff and detailed user management. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 7: Deferred Growth CMS & Recovery Extensions`]
- Story 7.1 requires Free Resource Management for Admin/Editor with create, edit, hide, file reference, display status, role denial, hidden public filtering, and revision traceability. [Source: `_bmad-output/planning-artifacts/epics.md#Story 7.1: Free Resource Management`]
- FR-19 says Admin and Editor can create, edit and hide Free Resource; each has name, description, downloadable file and display status. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-19`]
- FR-20 is next story scope: lead form configuration and Lead source tracking for each Free Resource. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-20`]
- Role matrix allows Admin/Editor to manage Free Resource in MVP-2 and denies Sales. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`]
- NFR-6 requires validation before save and field-adjacent errors; NFR-7 requires failed saves to preserve dirty state and retryable error copy; NFR-9 limits downloadable documents to 20MB and whitelisted formats. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]

### Architecture Compliance

- Admin routes stay under `/admin`; SSR pages read action results with `Astro.getActionResult()` and server-side guards before data access. [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`]
- Domain code should follow `src/server/{domain}/{queries,schemas,service}.ts`; Drizzle schema belongs under `src/db/schema`; actions belong under `src/actions`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- UI pages/components must not import Drizzle directly. Actions call services; services own writes, transactions and revision records. [Source: `_bmad-output/planning-artifacts/architecture.md#Service Boundaries`]
- Table/column names use snake_case while TypeScript/action payloads use camelCase. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]
- MVP-2 deferred features must not appear as active routes until promoted. Story 7.1 is that promotion for Free Resource Management only. [Source: `_bmad-output/planning-artifacts/architecture.md#MVP-2 Extensions`]

### UX Guidance

- Admin UI should be calm, dense and operational; avoid hero/landing-page patterns inside `/admin`. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Brand & Style`]
- Sidebar MVP-2 items should be hidden or disabled until promoted. After this story, Free Resource Management can be enabled for Admin/Editor only. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Global IA`]
- Errors should appear near the field, status must use visible text labels, and controls should not rely on hover-only affordances. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Interaction Primitives`]
- Form failure behavior should preserve submitted input and keep the user in context. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Error and Empty States`]

### Previous Story Intelligence

- Story 6.5 completed with full Chromium regression passing and no git metadata available.
- Recent stories rely heavily on source-contract Playwright tests that read file contents. When adding Free Resource, update both implementation and contract tests for schema exports, actions index, nav arrays, route permissions and public helper imports.
- Story 4.3-4.5 sample website work established the safest draft/published/public-helper pattern for CMS content that may be hidden publicly while remaining manageable in admin.
- Story 6.5 reinforced role-boundary testing: unauthorized roles must be blocked by server route/action guards, not by hidden UI alone.

### Project Structure Notes

- Expected new files:
  - `src/db/schema/free-resources.ts`
  - `src/server/free-resources/free-resources.types.ts`
  - `src/server/free-resources/schemas.ts`
  - `src/server/free-resources/queries.ts`
  - `src/server/free-resources/service.ts`
  - `src/server/free-resources/public.ts`
  - `src/actions/free-resources.ts`
  - `src/pages/admin/free-resources/index.astro`
  - `src/components/admin/free-resources/FreeResourceForm.astro`
  - `src/components/admin/free-resources/FreeResourceList.astro`
  - `tests/e2e/admin-free-resources.spec.ts`
- Expected updates:
  - `src/db/schema/index.ts`
  - `src/actions/index.ts`
  - `src/server/auth/permissions.ts`
  - `src/server/revisions/revisions.types.ts`
  - `tests/e2e/admin-shell.spec.ts`
  - generated Drizzle migration files under `drizzle/`
- Do not modify unrelated lead, sample, knowledge, pricing, or media behavior except where shared permission/revision/nav contracts require updates.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 7.1: Free Resource Management`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 7: Deferred Growth CMS & Recovery Extensions`
- PRD Free Resource requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-19`, `#FR-20`
- PRD role matrix and NFRs: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`, `#6. Cross-Cutting Non-Functional Requirements`
- Architecture actions/boundaries: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`, `#Service Boundaries`, `#Data Boundaries`
- UX behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md`
- Existing sample model/publish pattern: `src/db/schema/samples.ts`, `src/server/samples/service.ts`, `src/server/samples/public.ts`, `src/actions/samples.ts`, `src/pages/admin/samples/index.astro`
- Existing media validation helpers: `src/server/media/schemas.ts`
- Existing permission model: `src/server/auth/permissions.ts`, `tests/e2e/admin-shell.spec.ts`

## Change Log

- 2026-06-26: Created Story 7.1 context for promoted Free Resource Management, document-file validation, Admin/Editor role boundary, public hidden filtering, and revision traceability.
- 2026-06-26: Implemented Story 7.1 Free Resource data model, admin management UI, public-safe helper, role/action guards, revision support, and regression coverage.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED focused: `npx playwright test admin-free-resources.spec.ts --project=chromium --reporter=line` failed because `src/server/free-resources/public` did not exist.
- GREEN focused: `npx playwright test admin-free-resources.spec.ts --project=chromium --reporter=line` passed 10/10.
- GREEN focused: `npx playwright test admin-shell.spec.ts --project=chromium --reporter=line` passed 4, skipped 4.
- Quality: `npm run check` passed with 0 errors, 0 warnings and 0 hints after adding the Free Resource revision label.
- Build: `npm run build` passed.
- GREEN focused: `npx playwright test admin-revisions.spec.ts --project=chromium --reporter=line` passed 12, skipped 3 after updating the revision entity expected list.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 222 tests, skipped 38.
- Code review patch verification: `npx playwright test tests/e2e/admin-free-resources.spec.ts --project=chromium --reporter=line` passed 12/12.
- Code review patch verification: `npx playwright test tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` passed 11/11.
- Code review patch verification: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Code review patch verification: `npm run build` passed.
- Code review patch verification: `npm run test:e2e -- --project=chromium --reporter=line` passed 224 tests, skipped 38.

### Completion Notes List

- Added Free Resource draft and published snapshot tables with Drizzle migration `0022_tense_pet_avengers.sql`, schema exports and generated Drizzle metadata.
- Implemented `src/server/free-resources` domain with Zod validation, admin queries, save/publish/hide services, public helper, retryable service results and revision recording.
- Added Astro Actions and `/admin/free-resources` admin route for Admin/Editor only; Sales remains denied by route/action permissions.
- Added admin Free Resource form/list/publish-hide UI using shared admin primitives, field-level errors and preserved submitted values on validation failures.
- Added `free_resource` revision support and Revision History label/filter coverage.
- Added source/service/public helper tests for schema, actions, permissions, PDF-only validation, publish blockers, server id generation, hidden public filtering and revision records.
- Kept Story 7.2 scope out: no lead capture form, download gating, Lead source tracking or form configuration was implemented.
- Review patches wired the public Knowledge Free Resource section to published snapshots only, removed the lead form from Story 7.1 scope, preserved `publishedAt` in draft/hide revision snapshots, and expanded required action/public-helper/file-validation coverage.

### File List

- `_bmad-output/implementation-artifacts/7-1-free-resource-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0022_tense_pet_avengers.sql`
- `drizzle/meta/0022_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/free-resources.ts`
- `src/actions/index.ts`
- `src/components/admin/free-resources/FreeResourceForm.astro`
- `src/components/admin/free-resources/FreeResourceList.astro`
- `src/components/admin/free-resources/FreeResourcePublishPanel.astro`
- `src/db/schema/free-resources.ts`
- `src/db/schema/index.ts`
- `src/pages/admin/free-resources/index.astro`
- `src/pages/kien-thuc.astro`
- `src/pages/admin/revisions.astro`
- `src/server/auth/permissions.ts`
- `src/server/free-resources/free-resources.types.ts`
- `src/server/free-resources/public.ts`
- `src/server/free-resources/queries.ts`
- `src/server/free-resources/schemas.ts`
- `src/server/free-resources/service.ts`
- `src/server/revisions/revisions.types.ts`
- `tests/e2e/admin-free-resources.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`
- `tests/e2e/admin-shell.spec.ts`
