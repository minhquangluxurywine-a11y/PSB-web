---
baseline_commit: NO_VCS
---

# Story 6.2: Lead Detail and Original Submission Data

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Sales user hoặc Admin,  
tôi muốn mở màn hình chi tiết của một lead,  
để hiểu đầy đủ nhu cầu khách đã gửi trước khi follow-up.

## Acceptance Criteria

1. Given a Sales user or Admin opens a lead row, when the detail loads, then it shows original form data, contact info, source, interested needs, budget and submitted goals where available, and no original submission data is lost or overwritten by later notes/status changes.
2. Given the lead has notes or status history, when the detail renders, then notes and history are visible in chronological or clearly ordered sections, and each entry shows author/time metadata.
3. Given the lead id does not exist, when the detail route is opened, then the user sees a safe not-found state, and no unrelated lead data is displayed.
4. Given an unauthorized role or unauthenticated visitor requests lead detail, when the request is made, then access is denied, and the response does not confirm sensitive lead details.
5. Given the detail is viewed on tablet/mobile support surfaces, when the layout renders, then critical contact/status information remains usable, and complex nonessential authoring UI can be simplified.

## Tasks / Subtasks

- [x] Add read-only detail persistence foundation for history sections (AC: 1, 2)
  - [x] Extend `src/db/schema/leads.ts` with `leadNotes` and `leadStatusHistory` tables, or equivalent plural snake_case tables `lead_notes` and `lead_status_history`.
  - [x] Keep the existing `leads` table and Story 6.1 indexes intact. Do not rewrite `drizzle/0020_large_dormammu.sql`.
  - [x] Add `lead_id` foreign keys to `leads.id`; use `created_by_user_id` references to `user.id` with `onDelete: "set null"` for author metadata, matching the revision pattern.
  - [x] Store note body in `lead_notes.body`, created timestamp in `created_at`, and `updated_at` only if needed for future edit support.
  - [x] Store status transitions in `lead_status_history` with `previous_status`, `new_status`, `created_by_user_id`, `created_at`; use the same canonical status values from `LEAD_STATUSES`.
  - [x] Add practical indexes: `idx_lead_notes_lead_created_at`, `idx_lead_status_history_lead_created_at`, plus author indexes only if the implementation needs author lookup performance.
  - [x] Generate the next Drizzle migration under `drizzle/` and update Drizzle meta files. Do not hand-edit prior migrations.

- [x] Add lead detail read model (AC: 1, 2, 3, 4)
  - [x] Extend `src/server/leads/leads.types.ts` with detail-specific types such as `LeadDetail`, `LeadDetailNote`, `LeadStatusHistoryEntry` and `LeadSubmittedPayloadEntry`.
  - [x] Add `getLeadAdminDetailById({ id, dbClient = db })` to `src/server/leads/queries.ts`.
  - [x] Return `null` for blank, malformed or missing lead ids instead of throwing a data-revealing error.
  - [x] Select the lead by exact id and never fall back to another lead. Use `limit(1)`.
  - [x] Include contact info, source, status label/variant, field, budget, created/updated labels and the full `submittedPayload` transformed into safe key/value display entries.
  - [x] Preserve every original payload key that can be displayed safely. Do not filter unknown form fields out of the detail view merely because Story 6.1 did not use them.
  - [x] Render nested objects/arrays as escaped text, for example `JSON.stringify(value, null, 2)`, not raw HTML.
  - [x] Load notes and status history in clearly ordered sections. Prefer ascending `createdAt` for timeline readability unless the UI labels newest-first explicitly.
  - [x] Join author metadata from `user` when available; fall back to "Không rõ" or equivalent direct Vietnamese copy if the user row is missing.
  - [x] Reuse `getLeadStatusPresentation()` and the existing `Asia/Ho_Chi_Minh` date/time formatting behavior from Story 6.1.

- [x] Create protected lead detail route and UI (AC: 1, 2, 3, 4, 5)
  - [x] Add `src/pages/admin/leads/[id].astro` with `export const prerender = false`.
  - [x] Call `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)` before any lead detail query.
  - [x] Read `Astro.params.id`, call `getLeadAdminDetailById()`, and render a safe not-found state when it returns `null`.
  - [x] Add `src/components/admin/leads/LeadDetail.astro` or a small set of lead detail components under `src/components/admin/leads`.
  - [x] Use existing admin primitives: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminStatusBadge`, `AdminEmptyState` and `AdminInlineMessage` where appropriate.
  - [x] Show a clear back link to `/admin/leads`. Preserve simple navigation; do not add breadcrumbs or a new router.
  - [x] Group the detail by user intent: contact summary, lead context, original submission data, notes, status history.
  - [x] Keep status and notes sections read-only in this story. Do not add status-change forms, note-create forms, note edit UI, optimistic updates or Astro Actions.
  - [x] On tablet/mobile, keep phone, email, status, source and budget visible before long payload/history content. Use stacked sections and avoid hover-only controls.
  - [x] Keep all sensitive lead data behind the protected route. Do not expose detail payloads to dashboard, public pages, revisions list or content-role-only screens.

- [x] Connect the list to detail safely (AC: 1, 4, 5)
  - [x] Update `src/components/admin/leads/LeadList.astro` so each populated row has an accessible detail affordance using the existing `lead.detailHref`.
  - [x] Prefer an explicit link in the lead name or an action cell with accessible text such as "Mở chi tiết lead {name}".
  - [x] Keep `submittedPayload` out of list rendering. Story 6.2 may show payload only on `/admin/leads/[id]`.
  - [x] Do not make the entire table row depend on hover-only behavior. Links/buttons must remain keyboard-accessible.

- [x] Preserve privacy and scope boundaries (AC: 3, 4)
  - [x] Keep `/admin/leads/[id]` within `LEAD_ADMIN_ROLES = ["admin", "sales"]`; `src/server/auth/permissions.ts` already grants `/admin/leads` by prefix, so update only if tests reveal a gap.
  - [x] Do not create public lead helpers or endpoints.
  - [x] Do not import `@db/schema/leads` directly from `.astro` pages or client-side scripts.
  - [x] Do not add `src/actions/leads.ts` for this story unless the implementation discovers a genuine read-only need; mutations belong to Stories 6.3 and 6.4.
  - [x] Not-found and no-permission states must not echo the requested id in a way that confirms whether a sensitive lead exists.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-leads.spec.ts` for source contracts, detail read model and privacy boundaries.
  - [x] Assert schema/migration include `lead_notes`, `lead_status_history`, lead foreign keys, author references and lead/time indexes.
  - [x] Test `getLeadAdminDetailById()` returns contact/source/status/field/budget, submitted payload entries, notes and status history without mutating the lead.
  - [x] Test `getLeadAdminDetailById()` returns `null` for a missing id and does not return unrelated rows.
  - [x] Test route/source contract: `/admin/leads/[id].astro` uses `requireRole(LEAD_ADMIN_ROLES)` before querying, uses `Astro.params.id`, renders safe not-found copy and does not import Drizzle directly.
  - [x] Test list/source contract: `LeadList.astro` uses `detailHref` and still does not render `submittedPayload`.
  - [x] Extend permission assertions so Admin/Sales can access `/admin/leads/{id}` and Editor cannot.
  - [x] Run `npm run check`, `npm run build`, focused Playwright spec `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`, and the full Chromium suite before moving to review.

### Review Findings

- [x] [Review][Patch] Mobile layout renders contact/status summary after long detail content [src/components/admin/leads/LeadDetail.astro:15]
- [x] [Review][Patch] Detail links do not URL-encode lead ids [src/server/leads/queries.ts:306]
- [x] [Review][Patch] Non-object `submitted_payload` values can be hidden or mislabelled in detail payload entries [src/server/leads/queries.ts:216]
- [x] [Review][Patch] Phone number is used directly in the `tel:` href [src/components/admin/leads/LeadDetail.astro:136]
- [x] [Review][Patch] Email is used directly in the `mailto:` href [src/components/admin/leads/LeadDetail.astro:146]
- [x] [Review][Defer] List query still selects `submittedPayload` for list rows [src/server/leads/queries.ts:310] - deferred, pre-existing
- [x] [Review][Defer] Unknown lead statuses are silently normalized to `new` [src/server/leads/queries.ts:78] - deferred, pre-existing
- [x] [Review][Defer] Filter option queries are unbounded distinct scans [src/server/leads/queries.ts:563] - deferred, pre-existing
- [x] [Review][Defer] Extremely large list page numbers can create excessive offsets [src/server/leads/queries.ts:459] - deferred, pre-existing
- [x] [Review][Defer] Inverted `createdFrom`/`createdTo` filters return an impossible date range [src/server/leads/queries.ts:390] - deferred, pre-existing

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); rely on file inspection and story history instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`.
- The current `package.json` does not include React, `@astrojs/react`, React Hook Form or TanStack Query. Architecture allows selective islands when needed, but this read-only story should stay Astro/server-rendered unless there is a concrete reason to add dependencies.
- Story 6.1 is complete and verified. It added:
  - `src/db/schema/leads.ts` with `leads` table and `submittedPayload` JSONB.
  - `src/server/leads/leads.types.ts` and `src/server/leads/queries.ts`.
  - `src/pages/admin/leads/index.astro`.
  - `src/components/admin/leads/LeadFilters.astro` and `LeadList.astro`.
  - `tests/e2e/admin-leads.spec.ts`.
- Latest migration is `drizzle/0020_large_dormammu.sql`; generate the next migration rather than editing old migrations.
- Existing `LeadListItem.detailHref` is already `/admin/leads/{row.id}`, but `LeadList.astro` currently does not expose it as a link. Story 6.2 should connect this affordance.
- `src/server/auth/permissions.ts` defines `LEAD_ADMIN_ROLES = ["admin", "sales"]` and an enabled nav item for `/admin/leads` with prefix matching, so `/admin/leads/[id]` should already be covered by the permission model.

### Existing Files To Update

- `src/db/schema/leads.ts`
  - Current state: contains only the primary `leads` table with `id`, `fullName`, `phone`, `email`, `source`, `status`, `field`, `budget`, `submittedPayload`, `createdAt`, `updatedAt`, canonical status check and list/filter indexes.
  - This story changes: add read-only persistence foundations for notes and status history if they do not exist.
  - Preserve: existing table name/columns/check/indexes and `submittedPayload` as the immutable original submission source.

- `src/server/leads/leads.types.ts`
  - Current state: list-focused types only. `LeadRow` includes `submittedPayload`, while `LeadListItem` intentionally omits it.
  - This story changes: add detail/timeline/payload display types.
  - Preserve: no payload leakage from list item types.

- `src/server/leads/queries.ts`
  - Current state: owns list read model, filter normalization, follow-up queue mapping, Vietnam date/time formatting, status presentation and filter option loading.
  - This story changes: add a detail read model. Keep Drizzle inside this server module.
  - Preserve: Story 6.1 behavior, especially `getLeadAdminListPage()`, `getLeadStatusPresentation()`, `getLeadDateFilter()`, literal search escaping and `Asia/Ho_Chi_Minh` date labels.

- `src/pages/admin/leads/index.astro`
  - Current state: protected list route, calls `requireRole(LEAD_ADMIN_ROLES)` before list queries.
  - This story changes: usually none. Only update if list/detail navigation requires shared helper cleanup.
  - Preserve: no direct Drizzle import and no lead query before role guard.

- `src/components/admin/leads/LeadList.astro`
  - Current state: renders lead rows, status badges, pagination and no-match state; `detailHref` is available in props but unused.
  - This story changes: add a safe keyboard-accessible detail link.
  - Preserve: horizontal overflow behavior and no `submittedPayload` rendering.

- `tests/e2e/admin-leads.spec.ts`
  - Current state: source-contract and read-model tests for Story 6.1.
  - This story changes: extend the same focused spec rather than adding a DB-dependent harness unless absolutely necessary.
  - Preserve: existing tests should remain green.

### Source Requirements

- Epic 6 goal: Sales and Admin can process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`]
- Story 6.2 requires a lead detail view showing original form data, contact info, source, interested needs, budget, submitted goals, notes/status history, safe not-found behavior, role denial and tablet/mobile usability. [Source: `_bmad-output/planning-artifacts/epics.md#Story 6.2: Lead Detail and Original Submission Data`]
- FR-22 requires Sales/Admin lead detail with full form data, interested needs, customer goals and note history without losing original submitted data. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-22`]
- NFR-2 requires Lead data visible only to Admin and Sales. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]
- UX Lead Detail surface should show form data, notes, status history and follow-up context. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture`]
- UX mobile support prioritizes Lead list/detail/status on small screens; detail must keep critical contact/status information usable. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Responsive & Platform`]

### Architecture Compliance

- Admin pages/components must not call Drizzle directly. `src/pages/admin/leads/[id].astro` should load through `src/server/leads/queries.ts`.
- Server-side role checks are the source of truth. The detail route must run `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)` before reading lead data.
- Lead data must not be exposed to Editor, unauthenticated visitors, public routes, dashboard non-lead panels, revision list or content admin screens.
- Database table/column names for new lead domain tables should use plural snake_case: `lead_notes`, `lead_status_history`, `lead_id`, `created_by_user_id`, `created_at`.
- TypeScript/read-model values should use camelCase.
- Actions are for mutations. This story is read-only, so do not add status update or note mutation action surfaces.
- Do not add a full SPA router, global client store, TanStack Query or new UI library for a read-only detail page.
- If the developer adds note/history tables in this story, Stories 6.3 and 6.4 should later reuse those tables for writes rather than creating duplicate persistence.

### Suggested Data Contract

Exact names may vary, but tests should document an equivalent contract.

```ts
export interface LeadSubmittedPayloadEntry {
  key: string;
  label: string;
  value: string;
}

export interface LeadDetailNote {
  id: string;
  body: string;
  authorLabel: string;
  createdAt: Date;
  createdAtLabel: string;
}

export interface LeadStatusHistoryEntry {
  id: string;
  previousStatus: LeadStatus | null;
  previousStatusLabel: string;
  newStatus: LeadStatus;
  newStatusLabel: string;
  authorLabel: string;
  createdAt: Date;
  createdAtLabel: string;
}

export interface LeadDetail {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string;
  status: LeadStatus;
  statusLabel: string;
  statusVariant: LeadStatusVariant;
  field: string;
  budget: string;
  createdAt: Date;
  createdAtLabel: string;
  updatedAt: Date;
  updatedAtLabel: string;
  submittedPayloadEntries: LeadSubmittedPayloadEntry[];
  notes: LeadDetailNote[];
  statusHistory: LeadStatusHistoryEntry[];
}
```

### Suggested Schema Shape

Use existing Drizzle conventions and adjust only if implementation finds a better project-aligned reason.

```ts
export const leadNotes = pgTable(
  "lead_notes",
  {
    id: text("id").primaryKey(),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_lead_notes_lead_created_at").on(table.leadId, table.createdAt),
  ],
);

export const leadStatusHistory = pgTable(
  "lead_status_history",
  {
    id: text("id").primaryKey(),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    previousStatus: text("previous_status"),
    newStatus: text("new_status").notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("lead_status_history_previous_status_check", leadStatusConstraint(table.previousStatus)),
    check("lead_status_history_new_status_check", leadStatusConstraint(table.newStatus)),
    index("idx_lead_status_history_lead_created_at").on(table.leadId, table.createdAt),
  ],
);
```

If nullable `previousStatus` and the current `leadStatusConstraint()` helper do not compose cleanly with `NULL`, use a separate check such as `previous_status is null or previous_status in (...)`.

### UI Guidance

- The first viewport should make the lead identity obvious: name, phone, email if any, current status, source, field, budget and created time.
- Use dense admin layout, not a marketing hero. A practical two-column desktop layout is acceptable: left/main for original submission and notes, right/aside for contact/status summary and metadata.
- Original submission data should be in a key/value table or definition-list style with escaped text values. It should remain readable for arbitrary form fields.
- Empty notes/history sections should use direct copy such as "Chưa có ghi chú cho lead này." and "Chưa có lịch sử trạng thái.".
- Safe not-found copy should be direct and non-confirming, for example "Không tìm thấy lead hoặc bạn không có quyền xem lead này." with a link back to `/admin/leads`.
- No status-change CTA or note form yet. If the UI needs to hint future behavior, keep it read-only and avoid dead controls.

### Scope Boundaries

- Do not implement lead status mutation. Story 6.3 owns `leads.updateLeadStatus`, status history writes and list/dashboard refresh behavior.
- Do not implement lead note creation or editing. Story 6.4 owns note actions, validation and edit ownership rules.
- Do not implement lead export, notification, assignment, CRM integration, SLA reminders or Free Resource lead configuration.
- Do not add lead detail data to public pages, revision list, dashboard recent panels or content-role-only screens.
- Do not remove or overwrite `submittedPayload`; this is the original submission source of truth.

### Latest Technical Notes

- Astro on-demand dynamic routes use bracket file names such as `[id].astro`; for server-rendered/on-demand dynamic routes, `getStaticPaths()` should not be used. Use `Astro.params.id` in `src/pages/admin/leads/[id].astro`. Source: https://docs.astro.build/en/guides/routing/
- Astro Actions are type-safe backend functions for mutations and form submissions, but this story is read-only. Keep actions for Stories 6.3 and 6.4. Source: https://docs.astro.build/en/guides/actions/
- Drizzle join syntax supports SQL-like joins with type safety. Use joins or separate bounded selects for author metadata instead of querying from Astro pages. Source: https://orm.drizzle.team/docs/joins

### Previous Story Intelligence

- Story 6.1 added the `leads` table and deliberately kept `submittedPayload` out of list rendering. Story 6.2 is the first place where full original submission data should be displayed.
- Story 6.1 code review fixed:
  - Queue/status conflict in list URLs.
  - Vietnam date bounds and date labels.
  - Invalid date query handling.
  - Visible active filter label.
  - Empty GET param cleanup.
  - Distinct filter option queries.
  - Literal `%`/`_` search matching.
- Preserve all Story 6.1 tests and behaviors. Detail work should be additive.
- Story 6.1 verification passed:
  - `npm run check`
  - `npm run build`
  - `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`
  - `npm run test:e2e -- --project=chromium --reporter=line`

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 6.2: Lead Detail and Original Submission Data`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`
- PRD lead detail requirement: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-22`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- Architecture lead examples: `_bmad-output/planning-artifacts/architecture.md#Pattern Examples`
- UX Lead Detail: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture`
- UX responsive behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Responsive & Platform`
- Previous story: `_bmad-output/implementation-artifacts/6-1-lead-list-with-filters.md`
- Existing lead schema: `src/db/schema/leads.ts`
- Existing lead read model: `src/server/leads/queries.ts`
- Existing list route: `src/pages/admin/leads/index.astro`
- Existing lead list component: `src/components/admin/leads/LeadList.astro`
- Existing focused spec: `tests/e2e/admin-leads.spec.ts`
- Admin role/nav baseline: `src/server/auth/permissions.ts`
- Existing protected detail route pattern: `src/pages/admin/knowledge/[id].astro`

## Change Log

- 2026-06-26: Created Story 6.2 context for read-only lead detail, original submission data, notes/status history display and privacy-safe route behavior.
- 2026-06-26: Implemented read-only lead detail route, original payload display, notes/status history read models, list-to-detail links and focused regression tests.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` failed because `getLeadAdminDetailById` was not implemented yet.
- GREEN focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 7/7.
- Quality: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 199 tests, skipped 38.

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created.
- Added `lead_notes` and `lead_status_history` Drizzle schema tables and generated migration `0021_elite_sabra`.
- Added read-only `getLeadAdminDetailById()` with exact-id lookup, safe `null` behavior, original payload entries, author labels, notes and status history.
- Added protected `/admin/leads/[id]` route and `LeadDetail.astro` using existing admin primitives without status/note mutation controls.
- Connected lead list rows to protected detail pages through keyboard-accessible links while keeping `submittedPayload` out of the list.
- Extended focused Playwright tests for schema/migration contracts, detail read model, missing-id behavior, route privacy and list-detail affordance.

### File List

- `_bmad-output/implementation-artifacts/6-2-lead-detail-and-original-submission-data.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0021_elite_sabra.sql`
- `drizzle/meta/0021_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/components/admin/leads/LeadDetail.astro`
- `src/components/admin/leads/LeadList.astro`
- `src/db/schema/leads.ts`
- `src/pages/admin/leads/[id].astro`
- `src/server/leads/leads.types.ts`
- `src/server/leads/queries.ts`
- `tests/e2e/admin-leads.spec.ts`
