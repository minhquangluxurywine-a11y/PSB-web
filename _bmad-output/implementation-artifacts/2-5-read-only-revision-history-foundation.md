---
baseline_commit: NO_VCS
---

# Story 2.5: Read-Only Revision History Foundation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or content-authorized Editor,  
I want to view revision history for important content entities,  
so that PSB can trace who changed what and when.

## Acceptance Criteria

1. Given a supported entity is saved or published, when the write service commits the change, then a revision record is created with entity type, entity id, author, timestamp, previous snapshot and new snapshot, and the UI does not create revision records manually.
2. Given an authenticated Admin, when they open Revision History, then they can view revisions for Global Settings, Page Content, Service Package, Comparison Table, Sample Website and Knowledge Article, and revisions can be filtered by entity type and recent activity.
3. Given an authenticated Editor, when they open Revision History, then they can view revisions allowed by their content scope, and Lead/user-management data is not exposed.
4. Given MVP-1 revision history is read-only, when a user views a revision, then the screen communicates that restore/diff UI is deferred, and no restore action is shown.
5. Given an unauthenticated or unauthorized visitor, when they request revision data directly, then access is denied, and no snapshot data is leaked.

## Tasks / Subtasks

- [x] Add a generic revision data model and migration (AC: 1, 2, 3)
  - [x] Add `src/db/schema/revisions.ts` and export it from `src/db/schema/index.ts`.
  - [x] Create a `revisions` table with at least: `id`, `entity_type`, `entity_id`, `entity_label`, `change_type`, `previous_snapshot`, `new_snapshot`, `created_by_user_id`, `created_at`.
  - [x] Use Drizzle PostgreSQL `jsonb(...).$type<...>()` for snapshots so revision payloads stay typed as serializable objects, not `unknown` blobs in service/query code.
  - [x] Store database names in snake_case and TypeScript names in camelCase.
  - [x] Reference `user.id` from `created_by_user_id` with `onDelete: "set null"` so revisions survive disabled/deleted author records.
  - [x] Add useful indexes for recent list/filter queries: `created_at`, `(entity_type, created_at)`, and `(entity_type, entity_id, created_at)`.
  - [x] Generate the next Drizzle migration under `drizzle/`; do not hand-write it unless `drizzle-kit generate` cannot run.

- [x] Add server-side revision contracts, service helper and read models (AC: 1, 2, 3, 5)
  - [x] Add `src/server/revisions/revisions.types.ts` or equivalent focused types.
  - [x] Define `RevisionEntityType` as a closed union for MVP-1 supported types:
    - `global_settings`
    - `page_content`
    - `service_package`
    - `comparison_table`
    - `sample_website`
    - `knowledge_article`
  - [x] Define `RevisionChangeType` with explicit values such as `draft_saved`, `published`, `updated`, `created`, `hidden`, `archived`.
  - [x] Add `recordRevision()` in `src/server/revisions/service.ts`. Domain services call this after validation and as part of the same write transaction when possible.
  - [x] `recordRevision()` must require entity type/id, label, change type, actor user id, previous snapshot and new snapshot. It must not infer actor from UI state.
  - [x] Add `getRevisionList()` and optional `getRevisionDetail()` in `src/server/revisions/queries.ts`; sort newest first and default to a bounded page size of 25.
  - [x] Join author email/name from the auth `user` table where possible, while preserving revisions if the user reference is null.
  - [x] Apply role/entity filtering in the query layer or immediately before query execution: Admin can see all MVP-1 revision types; Editor can see content revision types only and must not see `global_settings`, Lead, or user-management snapshots.
  - [x] Do not create public, unauthenticated, or client-callable revision endpoints in this story.

- [x] Integrate revision capture into existing Global Settings write services (AC: 1)
  - [x] Update `updateCompanyContactSettings()` to capture a `global_settings` revision with `changeType: "draft_saved"` after the draft row changes successfully.
  - [x] Update `updateBrandSeoSettings()` to capture a `global_settings` revision with `changeType: "draft_saved"` after the draft row changes successfully.
  - [x] Update `publishGlobalSettings()` to capture a `global_settings` revision with `changeType: "published"` in the same logical transaction as the published snapshot update.
  - [x] Capture previous and new snapshots from persisted rows, not from browser-submitted hidden fields. If no previous persisted row exists, use `previousSnapshot: null`.
  - [x] For draft saves, snapshot the persisted `site_settings` draft state. For publish, snapshot the previous and new `published_site_settings` state.
  - [x] Do not record a revision when validation fails, publish is blocked, permission is denied, or persistence throws.
  - [x] Keep Story 2.4's advisory lock/transaction behavior intact; do not reintroduce a publish race while adding revision writes.

- [x] Replace the revisions placeholder with a read-only admin surface (AC: 2, 3, 4, 5)
  - [x] Update `src/pages/admin/revisions.astro`; keep `export const prerender = false`.
  - [x] Guard the page with `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`. Sales and unauthenticated visitors must not render revision data.
  - [x] Use existing admin primitives: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminEmptyState`, `AdminInlineMessage`, `AdminStatusBadge`, table/list styling from current admin CSS.
  - [x] Show a compact filter bar with entity type and recent ordering. Default view is recent revisions.
  - [x] Render a dense list/table with entity label, entity type label, change type label, author, timestamp and a read-only action/link to inspect the snapshot.
  - [x] Render revision detail or expanded snapshot content read-only. A basic before/after JSON/details view is acceptable for MVP-1; do not build a visual diff UI.
  - [x] Show clear Vietnamese copy that MVP-1 supports tracing/manual correction only and restore/diff UI is deferred to MVP-2.
  - [x] Do not render any button, action, form or link that implies restore, rollback, apply, revert, diff, delete, or edit revision.
  - [x] Empty state must explain what revision history will contain once supported write services start recording revisions.

- [x] Preserve authorization and navigation behavior (AC: 2, 3, 5)
  - [x] Keep `/admin/revisions` in the enabled MVP-1 nav for Admin and Editor only; Sales must not see it.
  - [x] Ensure direct URL access by Sales redirects or shows no-permission without leaking revision data.
  - [x] Do not expose Lead, user/account, auth session, password, or token data in revision snapshots or UI labels.
  - [x] If future domains need revision history links, keep them server-side and role-aware; this story should not add links from every domain placeholder.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-revisions.spec.ts` or a focused revisions section in an existing admin spec.
  - [x] Test the permission model: Admin and Editor can access `/admin/revisions`; Sales cannot; unknown/loose prefixes remain denied.
  - [x] Test schema/migration source includes `revisions`, `jsonb` snapshots, author FK, and expected indexes.
  - [x] Test `recordRevision()` writes entity type/id, label, change type, actor, previous snapshot and new snapshot.
  - [x] Test revision queries filter by entity type, newest-first ordering and role-allowed entity types.
  - [x] Test settings draft save and publish service paths call revision capture only after successful writes and not after validation/persistence failures.
  - [x] Test `/admin/revisions` source/UI contains read-only/deferred restore copy and does not contain restore/diff action affordances.
  - [x] Add DB-backed browser coverage when the local env is configured: Admin/Editor can open the revisions page and filter revisions; Sales is denied.
  - [x] Run `npm run check`, `npm run build`, `npm run test:e2e -- tests/e2e/admin-revisions.spec.ts --project=chromium` and relevant regressions (`admin-settings.spec.ts`, `admin-shell.spec.ts`). Run full Chromium Playwright when local runtime permits.

### Review Findings

- [x] [Review][Patch] Successful settings writes can skip required revision records for insert-only clients [src/server/settings/service.ts:558]
- [x] [Review][Patch] Explicit draft publish path bypasses the settings advisory lock/transaction [src/server/settings/service.ts:712]
- [x] [Review][Patch] `newSnapshot` is nullable and can be silently skipped despite the non-null revision schema [src/server/revisions/revisions.types.ts:43]
- [x] [Review][Patch] Global Settings snapshots expose persisted user IDs in rendered snapshot JSON [src/server/settings/service.ts:439]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6 and Stories 2.1 through 2.4 are done. The workspace is not a Git repository, so use `baseline_commit: NO_VCS` and rely on story/code inspection rather than commit history.
- Sprint selected this story because `2-5-read-only-revision-history-foundation` is the first `backlog` story in `_bmad-output/implementation-artifacts/sprint-status.yaml`.
- `src/pages/admin/revisions.astro` currently renders `AdminPagePlaceholder`. It already uses `CONTENT_ADMIN_ROLES`, which allows Admin and Editor and excludes Sales.
- `src/server/auth/permissions.ts` already enables `/admin/revisions` for `CONTENT_ADMIN_ROLES`; `admin-shell.spec.ts` expects Admin and Editor to see the nav item and Sales not to see it.
- No `src/db/schema/revisions.ts` or `src/server/revisions` module exists yet.
- `src/db/schema/index.ts` currently exports auth, media and settings schemas only. Add revisions there so Drizzle migrations see the new table.
- Current settings tables:
  - `site_settings` is the draft singleton for global settings.
  - `published_site_settings` is the public snapshot introduced in Story 2.4.
- Current settings write services live in `src/server/settings/service.ts`. They own writes and already use `withSettingsDraftLock()` for production draft/publish serialization. Preserve that behavior.
- Story 2.4 code review fixed the publish race by serializing draft saves and publishes through the settings draft advisory lock. Do not move revision capture outside the locked/transactional write path.
- Current local full Chromium run after Story 2.4: 52 passed / 25 skipped. Skipped tests are DB-backed flows gated on env vars.

### Story Scope Boundaries

Do include:

- A generic revision table and server helper usable by later domains.
- Actual revision capture for the existing Global Settings draft save and publish flows.
- Read-only `/admin/revisions` list/detail/filter surface.
- Role-safe revision filtering: Admin all MVP-1 revision types; Editor content revision types only; Sales none.
- Snapshot storage that supports before/after values without building a diff renderer.

Do not include:

- Restore, rollback, revert, apply, delete revision or visual diff UI. Story 7.6 owns restore/diff.
- Revision support for domains that do not exist yet, except defining supported types and helper contracts.
- Lead, user-management, auth/session, password or token audit snapshots.
- Public revision routes, public preview tokens, client-side mutation endpoints or a REST API.
- Full audit log/export, notifications, approval workflow or detailed permission matrix.
- A new UI library, React island or global client state store unless implementation proves the Astro page cannot meet the read-only UX.

### Recommended Data Contract

Use explicit, narrow revision types so future stories reuse the same foundation instead of inventing separate history tables.

```ts
export type RevisionEntityType =
  | "global_settings"
  | "page_content"
  | "service_package"
  | "comparison_table"
  | "sample_website"
  | "knowledge_article";

export type RevisionChangeType =
  | "created"
  | "updated"
  | "draft_saved"
  | "published"
  | "hidden"
  | "archived";

export type RevisionSnapshot = Record<string, unknown> | null;

export interface RevisionListItem {
  id: string;
  entityType: RevisionEntityType;
  entityId: string;
  entityLabel: string;
  changeType: RevisionChangeType;
  createdAt: Date;
  createdAtLabel: string;
  createdByUserId: string | null;
  createdByEmail: string | null;
}
```

Recommended table shape:

```ts
export const revisions = pgTable(
  "revisions",
  {
    id: text("id").primaryKey(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    entityLabel: text("entity_label").notNull(),
    changeType: text("change_type").notNull(),
    previousSnapshot: jsonb("previous_snapshot").$type<RevisionSnapshot>(),
    newSnapshot: jsonb("new_snapshot").$type<RevisionSnapshot>().notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    createdAtIdx: index("revisions_created_at_idx").on(table.createdAt),
    entityTypeCreatedAtIdx: index("revisions_entity_type_created_at_idx").on(
      table.entityType,
      table.createdAt,
    ),
    entityLookupIdx: index("revisions_entity_lookup_idx").on(
      table.entityType,
      table.entityId,
      table.createdAt,
    ),
  }),
);
```

If Drizzle's generated index syntax differs, follow current `drizzle-kit generate` output and keep the same query intent.

### Revision Capture Rules

- Domain services own revision capture. UI pages/components must never insert revisions directly.
- Capture revision after validation passes and inside the same transaction/logical write path whenever the domain write touches more than one table.
- Snapshot data must be serializable, bounded and safe for Admin/Editor display. Do not include secrets, password hashes, session tokens or Lead/user private data.
- For Global Settings:
  - Draft save previous snapshot: persisted `site_settings` row before the update, or `null` if none existed.
  - Draft save new snapshot: persisted `site_settings` row after the update.
  - Publish previous snapshot: persisted `published_site_settings` row before the publish, or `null` if none existed.
  - Publish new snapshot: persisted `published_site_settings` row after the publish.
- Do not treat `siteConfig` fallback defaults as an existing persisted previous snapshot.
- A blocked publish or failed save must not create a revision.
- If a write updates optional nullable values, normalize UI read models separately; revision snapshots should reflect persisted values clearly enough for tracing.

### UI Requirements

- Keep `/admin/revisions` a dense internal history surface, not a landing page.
- Use existing admin tokens and primitives; cards are allowed only for individual panels/detail blocks, not nested decoration.
- Default heading/copy should be direct Vietnamese operational copy, e.g. "Lịch sử chỉnh sửa", "Chỉ xem trong MVP-1", "Khôi phục và diff chi tiết thuộc MVP-2."
- Every status/change type must have a text label, not color alone.
- Table/list rows must have useful accessible names and keyboard-reachable snapshot detail links.
- Detail view can be same-page query driven (`?id=...`) or inline expanded content. It must not require client JS.
- Snapshot rendering may use `<pre>`/structured sections for MVP-1, but labels must make before/after understandable.
- Empty and no-match states must be explicit and offer reset if filters are active.
- Avoid hover-only row actions. Touch targets for links/buttons remain at least 44px where they are actionable controls.

### Previous Story Intelligence

- Story 2.4 established the draft/published split for global settings, public-safe reads and Admin-only settings preview.
- Story 2.4 moved all public global settings reads to `getPublishedGlobalSettings()` and added a fallback for missing local DB env.
- Story 2.4 service code now serializes draft saves and publish with an advisory lock. Revision capture should integrate with that pattern rather than bypass it.
- Story 2.4 review found and fixed stale publish race, trailing-slash preview permissions, stale E2E copy, missing publish-to-public browser coverage and one-read contact page settings.
- Story 2.3 added minimal media reference validation; do not expand media library behavior in this story.
- Story 1.6 established admin primitives and UX constraints. Use existing admin components and CSS instead of adding a design system.
- DB-backed E2E flows skip locally without env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- The workspace has no git repository, so no commit history is available.

### Latest Technical Information

Verified from local `package.json`, `npm view` and official docs on 2026-06-21:

- `astro`: local `^6.4.8`, latest `6.4.8`
- `@astrojs/vercel`: local `^10.0.8`, latest `10.0.8`
- `drizzle-orm`: local `^0.45.2`, latest `0.45.2`
- `drizzle-kit`: local `^0.31.10`, latest `0.31.10`
- `zod`: local `^4.4.3`, latest `4.4.3`
- `better-auth`: local `^1.6.20`, latest `1.6.20`
- `@playwright/test` / `playwright`: local `^1.61.0`, latest `1.61.0`

Official docs checked:

- Drizzle PostgreSQL column docs include `jsonb` and typed `.$type<...>()`, which fits revision before/after snapshots. Source: https://orm.drizzle.team/docs/column-types/pg
- Drizzle transactions group statements into one logical commit/rollback unit; use transactions when combining domain writes and revision records. Source: https://orm.drizzle.team/docs/transactions
- Astro Actions support type-safe backend functions and validation; this story should not create a new REST layer for revision reads. Source: https://docs.astro.build/en/guides/actions/
- Playwright locators are auto-waiting and retryable; prefer role/text/test-id locators over brittle CSS in browser tests. Source: https://playwright.dev/docs/locators

### Expected File Changes

Likely new files:

- `src/db/schema/revisions.ts`
- `src/server/revisions/revisions.types.ts`
- `src/server/revisions/service.ts`
- `src/server/revisions/queries.ts`
- `tests/e2e/admin-revisions.spec.ts`
- New Drizzle migration and snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/2-5-read-only-revision-history-foundation.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/db/schema/index.ts`
- `src/pages/admin/revisions.astro`
- `src/server/settings/service.ts`
- `src/server/settings/queries.ts` if persisted snapshot helpers are needed
- `tests/e2e/admin-settings.spec.ts`
- `tests/e2e/admin-shell.spec.ts` if route/nav permission behavior changes
- `drizzle/meta/_journal.json`

Avoid:

- `src/pages/api/*` revision endpoints.
- Restore/diff UI or mutation actions.
- Lead/user/auth snapshot storage.
- New frontend dependencies.
- Direct Drizzle calls from `.astro` UI components.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-revisions.spec.ts --project=chromium`
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --project=chromium`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium`

Recommended:

- Full `npm run test:e2e -- --project=chromium` before moving to review.

Tests must prove:

- Revision schema and migration include typed JSON snapshots, author FK and filter-friendly indexes.
- Global Settings draft save and publish create revisions only after successful writes.
- Failed validation, blocked publish and persistence errors do not create revisions.
- Revision list defaults to recent revisions and supports entity-type filtering.
- Admin can see all MVP-1 supported revision types.
- Editor cannot see `global_settings`, Lead, user-management or auth data.
- Sales and unauthenticated users cannot access revision data.
- The UI communicates read-only/manual-fix MVP-1 behavior and does not expose restore/diff actions.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 2.5: Read-Only Revision History Foundation`
- Epic 2 context: `_bmad-output/planning-artifacts/epics.md#Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation`
- Previous story context: `_bmad-output/implementation-artifacts/2-4-draft-preview-and-publish-global-settings.md`
- PRD Revision History and Publishing: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- Architecture API/public/draft pattern: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture service/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- Architecture revision placement: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX revision read-only state: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX key flow UJ-4: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Key Flows`
- UX visual components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Implementation readiness: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.6 and 2.1 through 2.4, current repository inspection, installed package inspection, npm registry version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` - RED phase failed as expected before implementation because `src/server/revisions/queries` did not exist.
- `npm run db:generate` with temporary local `DATABASE_URL` generated `drizzle/0008_wonderful_red_ghost.sql`.
- `npm run test:e2e -- tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` - passed, 9 passed / 3 skipped.
- `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- `npm run build` - passed, server build complete.
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` - passed, 4 passed / 4 skipped.
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --project=chromium --reporter=line` - passed, 23 passed / 7 skipped.
- `npm run test:e2e -- --project=chromium --reporter=line` - passed, 61 passed / 28 skipped.
- Code review patch validation: `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- Code review patch validation: `npm run test:e2e -- tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` - passed, 12 passed / 3 skipped.
- Code review patch validation: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --project=chromium --reporter=line` - passed, 23 passed / 7 skipped.
- Code review patch validation: `npm run build` - passed, server build complete.
- Code review patch validation: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` - passed, 4 passed / 4 skipped.
- Code review patch validation: `npm run test:e2e -- --project=chromium --reporter=line` - passed, 64 passed / 28 skipped.

### Completion Notes List

- Added a generic `revisions` table with typed JSONB before/after snapshots, author FK and recent/filter indexes.
- Added server revision contracts, `recordRevision()`, role-safe `getRevisionList()` and `getRevisionDetail()` helpers with Admin/Editor entity scoping.
- Integrated Global Settings draft save and publish revision capture in the existing locked/transactional write path; insert-only clients now fail retryably instead of reporting success without a revision.
- Replaced the `/admin/revisions` placeholder with a read-only Admin/Editor page with entity filter, recent list and snapshot detail; no mutation endpoint, restore flow or public API was added.
- Added focused revisions coverage plus DB-backed browser-role tests that skip locally when the configured DB/auth environment is unavailable.
- Applied code review patches: settings writes no longer report success with insert-only clients, explicit draft publish stays inside the settings lock, revision `newSnapshot` is non-null by type and runtime guard, and Global Settings snapshot JSON no longer stores persisted user id fields.

### File List

- `_bmad-output/implementation-artifacts/2-5-read-only-revision-history-foundation.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0008_wonderful_red_ghost.sql`
- `drizzle/meta/0008_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/db/schema/index.ts`
- `src/db/schema/revisions.ts`
- `src/pages/admin/revisions.astro`
- `src/server/revisions/queries.ts`
- `src/server/revisions/revisions.types.ts`
- `src/server/revisions/service.ts`
- `src/server/settings/service.ts`
- `tests/e2e/admin-settings.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`

## Change Log

- 2026-06-21: Created Story 2.5 and marked it ready for development.
- 2026-06-21: Implemented revision schema, server helpers, Global Settings revision capture, read-only revisions UI and verification; moved story to review.
- 2026-06-21: Applied all code review patch findings, reverified, and moved story to done.
