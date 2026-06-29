---
baseline_commit: NO_VCS
---

# Story 7.6: Revision Restore and Diff

Status: done

## Story

La Admin,
toi muon so sanh va khoi phuc revision truoc do,
de PSB co the sua lai noi dung bi cap nhat sai nhanh hon ma van giu day du lich su audit.

## Acceptance Criteria

1. Given revision restore scope is enabled, when Admin opens a revision, then they can view before/after differences in a readable format, and the UI identifies entity type, entity name, author, timestamp and change type.
2. Given Admin chooses to restore a revision, when they confirm the restore action, then the selected revision's content is applied as the correct current draft/admin state or published state according to the revision target rules, and a new `restored` revision record is created without deleting old history.
3. Given an Editor opens Revision History, when restore is Admin-only, then Editor can view allowed history and readable diffs for allowed content types but cannot see or submit restore controls, and server-side authorization enforces this.
4. Given restore would conflict with deleted/missing related entities, unsupported snapshot shape, stale schema, missing media/file data or ambiguous target state, when Admin attempts restore, then the system blocks or warns clearly and no partial restore corrupts draft or published content.
5. Given MVP-1 read-only tracing still needs to work, when restore/diff UI is unavailable for a role/entity/scope, then the existing revision list/detail remains usable, no restore action is exposed, and read-only tracing still works.

## Tasks / Subtasks

- [x] Extend revision contracts for diff and restore (AC: 1, 2, 3, 5)
  - [x] Add `restored` to `REVISION_CHANGE_TYPES` in `src/server/revisions/revisions.types.ts` and update labels/tests in `src/pages/admin/revisions.astro` and `tests/e2e/admin-revisions.spec.ts`.
  - [x] Add focused restore/diff types such as `RevisionDiffItem`, `RevisionRestoreTarget`, `RevisionRestoreResult` and `RestorableRevisionEntityType`; keep existing `RevisionDetail` compatible.
  - [x] Add `src/server/revisions/schemas.ts` with a Zod form schema for restore: `id`, optional `targetState`, and `confirmation`. Confirmation must require the entity label or id, or an explicit phrase such as `RESTORE`.
  - [x] Add a small in-repo diff helper, for example `src/server/revisions/diff.ts`, instead of adding a new dependency. It should compare `previousSnapshot` and `newSnapshot`, flatten nested object paths, mark `added | removed | changed | unchanged`, and keep JSON values bounded/readable.
  - [x] Extend revision queries only as needed: preserve current role filtering, newest-first order and 25-item default; add pagination and/or search by entity label/id if the UI needs access beyond the first 25 rows.

- [x] Add restore orchestration with per-entity adapters (AC: 2, 4)
  - [x] Add a server-only restore service, for example `src/server/revisions/restore.ts`, or extend `src/server/revisions/service.ts` if it stays small. Astro pages/components must not write Drizzle directly.
  - [x] Fetch the revision inside the restore service with Admin role semantics. Do not trust hidden form fields for entity type, entity id, label, snapshots or target state.
  - [x] Derive restore target from current product rules:
    - `published` revisions restore to the published snapshot table for that entity when the adapter can validate the snapshot safely.
    - `draft_saved`, `created` and normal `updated` revisions restore to the current draft/admin table.
    - `hidden`, `unhidden` and `archived` revisions use adapter-specific lifecycle rules; if the snapshot does not make the source table obvious, block rather than guessing.
    - `media_asset` restore is metadata-only for an active asset unless storage can be verified. Do not recreate or undelete a physical file from revision JSON alone.
  - [x] Implement adapters for current revision entity types where safe: `global_settings`, `page_content`, `service_package`, `comparison_table`, `sample_website`, `knowledge_article`, `faq`, `free_resource`, `team_member`, `timeline_milestone`, and guarded `media_asset` metadata restore.
  - [x] Each adapter must whitelist allowed snapshot fields and validate with the current domain schemas/helpers before writing. Never blindly spread `revision.newSnapshot` into a table.
  - [x] Each restore write must read the current persisted target state first, write the restored state, then call `recordRevision()` with `changeType: "restored"`, `previousSnapshot` from the current target and `newSnapshot` from the persisted restored row.
  - [x] Wrap multi-table writes and the restore revision record in one transaction/logical write path. If an adapter cannot guarantee this, it must return a retryable failure and avoid partial writes.
  - [x] Preserve domain invariants: public routes still read only published helpers; draft/admin data remains auth-protected; actor/user metadata uses the restoring Admin and current timestamp, not old snapshot user ids.

- [x] Add Admin-only Astro Action (AC: 2, 3, 4)
  - [x] Create `src/actions/revisions.ts` with `revisions.restoreRevision`.
  - [x] Export `revisions` from `src/actions/index.ts`.
  - [x] Use `defineAction({ accept: "form" })`, the restore schema, and `requireRole(ADMIN_ONLY_ROLES, context.request.headers)` before any restore service call.
  - [x] Convert auth failures to `ActionError` with `UNAUTHORIZED` or `FORBIDDEN`, matching existing action style.
  - [x] Return structured action data with `success`, `values`, `fieldErrors`, `formError`, `retryable`, `blocked`, and `message` where useful. Preserve submitted confirmation on validation/service failure.
  - [x] Add direct-submit tests proving Editor, Sales and unauthenticated users cannot restore even if they can craft the POST.

- [x] Build readable diff and restore UI in `/admin/revisions` (AC: 1, 2, 3, 5)
  - [x] Update `src/pages/admin/revisions.astro` to import `actions` and `isInputError`, read `Astro.getActionResult(actions.revisions.restoreRevision)`, and pass result state into the detail/restore UI.
  - [x] Use existing admin primitives: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminEmptyState`, `AdminStatusBadge`; keep dense internal tool layout, no hero/marketing treatment.
  - [x] Replace raw-only before/after `<pre>` as the primary view with a readable diff table or field list. Raw JSON may remain as a secondary `details` section for troubleshooting.
  - [x] Detail header must show entity type label, entity label, entity id, author, timestamp and change type.
  - [x] Admin sees a restore panel only when the selected revision is restorable and conflict checks pass or can be explained. The restore button must use `admin-button-danger` because restore can overwrite current content.
  - [x] Editor can view allowed diffs but must not see a restore form/button. Sales/unauthenticated users must not render revision data.
  - [x] Unsupported entity/snapshot states must show concise Vietnamese operational copy such as "Revision nay chi co the xem lai; khong du dieu kien khoi phuc an toan."
  - [x] Keep keyboard-reachable controls, field-adjacent confirmation errors, text labels for all states, and no hover-only actions.

- [x] Handle restore conflicts and schema drift explicitly (AC: 4)
  - [x] Block restore if the revision id is missing, the entity type is not in the current allowlist, the snapshot is null/invalid for the target, or the selected target state is not allowed for that revision.
  - [x] Block restore if related entities are missing, for example Knowledge `categoryId`, Comparison `selectedPackageIds`, fixed Page Content slug/section schema, media/file references, FAQ page placements or Team/Timeline media references.
  - [x] Block or warn before changing published state if the adapter cannot reconstruct the exact published snapshot. Do not silently downgrade public content to a draft or resurrect static fallback.
  - [x] For media assets, do not restore deleted file state unless the storage adapter can verify the file. Metadata restore should not bypass Story 7.5 usage/delete safeguards.
  - [x] Return clear `formError` or `fieldErrors` and leave current content unchanged on every blocked restore.

- [x] Tests and verification (AC: all)
  - [x] Expand `tests/e2e/admin-revisions.spec.ts` with source-contract, unit-like service tests and DB-backed role coverage where env is available.
  - [x] Test `REVISION_CHANGE_TYPES` includes `restored` and labels/options render it.
  - [x] Test diff helper output for changed, added, removed, nested object, array and null snapshots.
  - [x] Test restore schema confirmation validation and submitted value preservation.
  - [x] Test restore service success path for at least representative adapters: `global_settings`, `page_content`, one repeated content entity such as `sample_website` or `team_member`, and guarded `media_asset` metadata behavior.
  - [x] Test conflict paths: missing related category/package/page/media, unsupported entity type, invalid snapshot shape, ambiguous target state and persistence failure. Assert no target write and no `restored` revision are recorded on failure.
  - [x] Test action source/behavior: `actions.revisions.restoreRevision` exists, uses `ADMIN_ONLY_ROLES`, and direct-submit role enforcement denies Editor/Sales/unauthenticated users.
  - [x] Test UI source/contract: readable diff view exists, Admin restore form exists for restorable revisions, Editor view has no restore form/button, Sales route remains denied, and raw JSON is not the only readable comparison.
  - [x] Run `npm run check`.
  - [x] Run `npm run build`.
  - [x] Run `npx playwright test tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`.
  - [x] Run impacted specs for restore adapters touched: settings, pages, pricing/commercial, samples, knowledge, FAQs, free resources, team-timeline, media, admin-shell.
  - [x] Run full Chromium regression if feasible.

### Review Findings

- [x] [Review][Patch] Enforce derived restore target; do not let submitted targetState override revision rules [src/server/revisions/restore.ts:723]
- [x] [Review][Patch] Split draft/published page and knowledge restore field whitelists to avoid writing fields absent from target tables [src/server/revisions/restore.ts:1660]
- [x] [Review][Patch] Return retryable failure when transaction support is unavailable instead of running multi-write restores non-transactionally [src/server/revisions/restore.ts:1805]
- [x] [Review][Patch] Refresh FAQ published page snapshots for both old and restored placements [src/server/revisions/restore.ts:1617]
- [x] [Review][Patch] Reject snapshots whose entity identity does not match the selected revision entityId [src/server/revisions/restore.ts:1107]
- [x] [Review][Patch] Write validated/normalized restore values instead of raw picked snapshot fields in generic adapters [src/server/revisions/restore.ts:880]
- [x] [Review][Patch] Verify related media/file references before restoring content that points at them [src/server/revisions/restore.ts:460]
- [x] [Review][Patch] Gate the Admin restore panel by restorable/safe revision state and show view-only copy for unsupported states [src/pages/admin/revisions.astro:148]
- [x] [Review][Patch] Preserve submitted confirmation and targetState values after restore validation/service failures [src/pages/admin/revisions.astro:463]
- [x] [Review][Patch] Add real direct-submit role-denial coverage for Editor, Sales, and unauthenticated restore attempts [tests/e2e/admin-revisions.spec.ts:907]

## Dev Notes

### Source Requirements

- Epic source: `_bmad-output/planning-artifacts/epics.md`, Story 7.6 "Revision Restore and Diff", plus Epic 7 context.
- PRD source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`, UJ-4, Role-Permission Matrix, FR-30, FR-31, SM-4, NFR-3 and MVP scope.
- Architecture source: `_bmad-output/planning-artifacts/architecture.md`, especially Astro Actions, service/query boundaries, public/draft read separation, revision capture, role checks and project structure.
- UX source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md` and `DESIGN.md`, especially Revision read-only state, Flow 4, destructive confirmation, dense admin UI and accessibility rules.

### Discovery Results

- Loaded sprint status from `_bmad-output/implementation-artifacts/sprint-status.yaml`; first backlog story was `7-6-revision-restore-and-diff`.
- Loaded planning context from `_bmad-output/planning-artifacts/epics.md`, `architecture.md`, PRD shard folder, UX design folder and implementation readiness report.
- Loaded previous implementation intelligence from `_bmad-output/implementation-artifacts/2-5-read-only-revision-history-foundation.md`, `7-4-team-and-timeline-management.md` and `7-5-full-media-library-and-picker.md`.
- Inspected current revision code: `src/db/schema/revisions.ts`, `src/server/revisions/*`, `src/pages/admin/revisions.astro`, `tests/e2e/admin-revisions.spec.ts`, `src/actions/index.ts` and action patterns from neighboring domains.
- Inspected current revision-producing domain schemas/services enough to identify restore adapters and conflict risks: settings, content/pages, pricing/comparison, samples, knowledge, FAQs, free resources, team-timeline and media.

### Current Repository State

- Workspace has no `.git` metadata; `baseline_commit` is `NO_VCS`. Use file/story/code inspection rather than git diff.
- No `project-context.md` exists in this workspace.
- Actual package stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`. Do not add a diff/UI/state library without explicit approval.
- Current revisions implementation:
  - `src/db/schema/revisions.ts` stores `entity_type`, `entity_id`, `entity_label`, `change_type`, `previous_snapshot`, `new_snapshot`, `created_by_user_id`, `created_at` with JSONB snapshots and useful recent/filter indexes.
  - `src/server/revisions/revisions.types.ts` currently allows `global_settings`, `page_content`, `service_package`, `comparison_table`, `sample_website`, `knowledge_article`, `faq`, `free_resource`, `media_asset`, `team_member`, `timeline_milestone`.
  - `REVISION_CHANGE_TYPES` currently has `created`, `updated`, `draft_saved`, `published`, `hidden`, `unhidden`, `archived`; add `restored`.
  - `src/server/revisions/service.ts` only has `recordRevision()` and rejects null `newSnapshot`.
  - `src/server/revisions/queries.ts` has role-safe list/detail helpers. Admin sees all current revision entity types, Editor sees content types only, Sales sees none.
  - `src/pages/admin/revisions.astro` is read-only, uses `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`, lists recent 25 revisions and shows raw before/after JSON.
  - `tests/e2e/admin-revisions.spec.ts` currently asserts no `actions.revisions` and no POST form. This must change for Admin restore while preserving Editor/Sales safety.
- Current `src/actions/index.ts` exports many action namespaces but not `revisions`.

### Restore Scope And Target Rules

- Diff/readable comparison applies to every revision detail the current role may view.
- Restore is Admin-only and should be available only for entities/adapters that can validate and write safely.
- The system must not restore Lead, user-management, auth/session, password, token or private lead data. Those are not current revision types and should remain out of scope.
- Target state must not be guessed from UI fields. Fetch the revision and inspect `entityType`, `changeType`, snapshot keys and adapter support on the server.
- Published restore is destructive because it changes public content immediately. Require explicit confirmation and record a `restored` revision with the current Admin as actor.
- Draft restore should update only draft/admin tables and should not publish public content unless the selected revision target is explicitly published and the adapter supports published restore.
- If the implementation cannot safely support published restore for an entity in this story, it should block that entity/target with clear copy rather than silently doing a draft restore.

### Entity Adapter Guidance

- `global_settings`: Admin-only. Restore draft saves to `site_settings`; restore published snapshots to `published_site_settings`. Do not persist old `updatedByUserId` or `publishedByUserId` from snapshots; use current Admin and now.
- `page_content`: Validate `pageSlug` against `src/server/content/page-registry.ts` and sections via existing page section parsing. Restore draft SEO/hero/sections to `pages`; restore published snapshots to `published_pages` only when the published snapshot is complete.
- `service_package`: Validate package fields with pricing schemas. Published restore writes `published_service_packages`; draft restore writes `service_packages`.
- `comparison_table`: Validate `tableKey`, selected package ids and rows. Block if selected packages no longer exist unless the current comparison service already permits that state.
- `sample_website`: Validate media refs and URLs with existing sample schemas. Restore order/visibility carefully and preserve stable ordering.
- `knowledge_article`: Block if `categoryId` no longer exists. Validate slug/featured image/status with existing knowledge schemas.
- `faq`: Restore FAQ content and page placements together. Block if page placement is not in `FAQ_SUPPORTED_PAGE_SLUGS`.
- `free_resource`: Validate document/file refs and lead form schema. Do not expose public visitor lead actions from admin restore.
- `team_member` and `timeline_milestone`: Reuse Story 7.4 lifecycle rules. Published hidden/archived/empty state must not resurrect static About fallback.
- `media_asset`: Restore metadata only when asset/storage state is safe. Do not hard-delete, undelete, or recreate files from snapshot JSON.

### Previous Story Intelligence

- Story 2.5 created the read-only revision foundation and explicitly deferred restore/diff. It also fixed review issues around transactional settings revisions, non-null new snapshots and avoiding persisted user ids in Global Settings snapshots.
- Story 7.4 added Team/Timeline revisions and review fixes for lifecycle/audit accuracy: hide revisions must snapshot the actual published row, not only draft values.
- Story 7.5 added `media_asset` revisions and review fixes for transaction-aware media mutations, race guards, reference-aware delete and direct-submit role coverage.
- Recent stories use source-contract Playwright tests plus focused service tests with mock clients. Follow that style and add DB-backed role E2E only when env is configured.

### Architecture Compliance

- UI/pages/components must not import Drizzle tables directly.
- Actions validate input and enforce roles, then call server services.
- Restore service/adapters own writes, conflict checks, transactions and `recordRevision()` calls.
- Public routes keep reading published content through existing public helpers; no public revision or restore endpoint is introduced.
- Database table/column names stay snake_case; TypeScript/action payloads stay camelCase.
- Preserve structured result shape: `fieldErrors`, `formError`, `retryable`, and useful `data/message`.
- No new cache, queue, SPA router, REST layer, global client state store or frontend dependency is needed for this story.

### UX Guidance

- Revision History remains a dense internal work surface: filter/list/detail/diff/restore confirmation.
- Primary comparison should be readable without parsing raw JSON. Use field path, before value, after value and change status labels.
- Raw snapshots may be shown in collapsed `details` for debugging, but they are not sufficient as the only diff UI.
- Restore must require confirmation naming the entity/action and show the consequence. Use danger styling only for the confirmed destructive path.
- Editor receives read-only diff only. Sales receives no revision route/data.
- Copy should be short Vietnamese operational copy without marketing tone. This story file uses ASCII Vietnamese to avoid encoding churn; app copy may follow existing project encoding/style.
- Keyboard must reach filters, selected revision link, raw/details toggles and restore confirmation. No hover-only restore controls.

### Latest Technical Notes

- Astro Actions official docs cover `defineAction`, `accept: "form"`, `Astro.getActionResult()` and server-side validation; follow the existing repo pattern rather than creating a REST endpoint. Source: https://docs.astro.build/en/guides/actions/
- Drizzle transactions group dependent DB statements into one commit/rollback unit; use them for restore target write plus `restored` revision record when the db client supports transactions. Source: https://orm.drizzle.team/docs/transactions
- Drizzle update docs support `update(...).set(...).where(...).returning()` for PostgreSQL; use `returning()` where adapters need the persisted restored row for the new revision snapshot. Source: https://orm.drizzle.team/docs/update
- Zod 4 docs support object schemas, enums, preprocess and discriminated unions; use Zod at the action/adapter boundary instead of ad hoc JSON checks. Source: https://zod.dev/api

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 7.6: Revision Restore and Diff`
- Revision foundation source: `_bmad-output/planning-artifacts/epics.md#Story 2.5: Read-Only Revision History Foundation`
- Epic 7 context: `_bmad-output/planning-artifacts/epics.md#Epic 7: Deferred Growth CMS & Recovery Extensions`
- PRD Revision History and Publishing: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- Architecture action/service boundary: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture project boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- UX revision state and UJ-4 flow: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Key Flows`
- UX visual system and destructive action guidance: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Current revision implementation: `src/server/revisions/revisions.types.ts`, `src/server/revisions/queries.ts`, `src/server/revisions/service.ts`, `src/pages/admin/revisions.astro`
- Previous story intelligence: `_bmad-output/implementation-artifacts/2-5-read-only-revision-history-foundation.md`, `_bmad-output/implementation-artifacts/7-4-team-and-timeline-management.md`, `_bmad-output/implementation-artifacts/7-5-full-media-library-and-picker.md`

### Expected File Touches

- New:
  - `src/server/revisions/schemas.ts`
  - `src/server/revisions/diff.ts`
  - `src/server/revisions/restore.ts` or a similarly focused restore service file
  - `src/actions/revisions.ts`
  - Optional `src/components/admin/revisions/RevisionDiffTable.astro`
  - Optional `src/components/admin/revisions/RevisionRestorePanel.astro`
- Updated:
  - `src/actions/index.ts`
  - `src/server/revisions/revisions.types.ts`
  - `src/server/revisions/queries.ts`
  - `src/server/revisions/service.ts` if restore is not separated
  - `src/pages/admin/revisions.astro`
  - `tests/e2e/admin-revisions.spec.ts`
  - Impacted domain tests for any adapter touched: settings, pages, pricing/commercial, samples, knowledge, FAQs, free resources, team-timeline, media.
- Drizzle migration is not expected unless implementation changes schema. Adding `restored` to a TypeScript union does not require a migration because `revisions.change_type` is currently text without a DB enum/check constraint.

## Testing

Minimum verification before marking done:

- `npm run check`
- `npm run build`
- `npx playwright test tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`
- Focused impacted specs for every adapter whose write path changes.
- `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` if permissions/nav behavior changes.
- Full Chromium regression if feasible.

## Definition of Done

- Admin can open a revision detail, understand before/after differences without parsing raw JSON, and see actor/entity metadata.
- Admin can restore supported revisions only after explicit confirmation; restore writes the correct target state and creates a new `restored` revision.
- Editor can view allowed diffs but cannot see or submit restore; Sales and unauthenticated users cannot access revision data or restore actions.
- Unsupported, stale, ambiguous or conflict-prone snapshots are blocked with clear copy and no partial writes.
- Existing read-only revision tracing still works for all allowed roles.
- No public route exposes draft/admin/revision snapshot data.
- `npm run check` and `npm run build` pass.

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Story 2.5, completed Epic 7 Stories 7.4 and 7.5, current repository inspection, installed package inspection and official docs listed above.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- `npm run build` - passed.
- `npx playwright test tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` - passed, 19 passed / 3 skipped.
- Impacted Chromium suite for settings, pages, pricing/commercial, samples, knowledge, FAQs, free resources, team-timeline, media and admin-shell - passed, 205 passed / 22 skipped.
- `npx playwright test --project=chromium --reporter=line` - passed, 269 passed / 38 skipped.
- Code review patches: `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- Code review patches: `npm run build` - passed.
- Code review patches: `npx playwright test tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` - passed, 24 passed / 4 skipped.
- Code review patches: `npx playwright test --project=chromium --reporter=line` - passed, 274 passed / 39 skipped.

### Completion Notes List

- Added readable flattened revision diffs with bounded JSON labels and kept raw snapshots as secondary troubleshooting detail.
- Added Admin-only `revisions.restoreRevision` Astro Action with server-side `ADMIN_ONLY_ROLES` enforcement and structured restore results.
- Added restore orchestration with target derivation, explicit confirmation, transaction-aware write path, `restored` audit records and server-side conflict blocking.
- Implemented restore adapters/guards for current revision entity types, including custom multi-table handling for comparison tables and FAQs, metadata-only media restore, page section schema validation, package/category/page/media guardrails and snapshot schema drift blocking.
- Updated `/admin/revisions` to show entity metadata, diff table, Admin restore panel and Editor read-only behavior while preserving existing role-filtered list/detail tracing.
- Expanded revision tests for diff, schema, restore service, default page/media adapters, action/UI source contracts and role-gated E2E coverage where DB-backed env is configured.

### File List

- `src/server/revisions/revisions.types.ts`
- `src/server/revisions/schemas.ts`
- `src/server/revisions/diff.ts`
- `src/server/revisions/restore.ts`
- `src/actions/revisions.ts`
- `src/actions/index.ts`
- `src/pages/admin/revisions.astro`
- `tests/e2e/admin-revisions.spec.ts`
- `_bmad-output/implementation-artifacts/7-6-revision-restore-and-diff.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

## Change Log

- 2026-06-29: Created Story 7.6 and marked it ready for development.
- 2026-06-29: Implemented revision diff/restore workflow and marked story ready for review.
- 2026-06-29: Applied code review restore hardening patches and marked story done.
