---
baseline_commit: NO_VCS
---

# Story 6.3: Lead Status Updates and History

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Sales user hoặc Admin,  
tôi muốn cập nhật trạng thái lead,  
để PSB có thể theo dõi tiến độ follow-up.

## Acceptance Criteria

1. Given Sales/Admin opens lead detail, when they change status to `new`, `contacted`, `consulting`, `won` or `unqualified`, then lead status is updated and the displayed Vietnamese label matches the canonical value.
2. Given a status change succeeds, when the write completes, then a status history entry is recorded with previous status, new status, author and timestamp, and the lead list reflects the new status.
3. Given a status change fails, when the action returns an error, then the UI does not show the new status as committed and the user can retry.
4. Given an invalid status is submitted by direct action call, when the server validates the request, then the mutation is rejected and no status history entry is created.
5. Given a lead moves out of the `new` queue, when dashboard or lead filters refresh, then new/waiting metrics update consistently and the lead no longer appears in the old filtered queue.

## Tasks / Subtasks

- [x] Add lead status mutation boundary (AC: 1, 3, 4)
  - [x] Create `src/server/leads/schemas.ts` with a `leadStatusUpdateSchema` that accepts `leadId` and `status`.
  - [x] Use `z.enum(LEAD_STATUSES)` for status. Do not use `normalizeStatus()` for mutation input; direct invalid values must fail validation before any write.
  - [x] Trim `leadId` and require a non-empty id with a field-level error.
  - [x] Create `src/actions/leads.ts` with `leads.updateLeadStatus = defineAction({ accept: "form", input: leadStatusUpdateSchema, ... })`.
  - [x] Enforce `requireRole(LEAD_ADMIN_ROLES, context.request.headers)` inside the action before calling the service.
  - [x] Convert `requireRole` `Response` failures into `ActionError` with `UNAUTHORIZED` for login redirects and `FORBIDDEN` for denied roles, matching existing action files.
  - [x] Pass `session.user.id` as the actor user id. Do not trust actor id from form data.
  - [x] Export `leads` from `src/actions/index.ts` so components can use `actions.leads.updateLeadStatus`.

- [x] Implement transactional status update service (AC: 1, 2, 3, 4)
  - [x] Create `src/server/leads/service.ts` with `updateLeadStatus(input, { actorUserId, now, dbClient? })`.
  - [x] Import `randomUUID` from `node:crypto` for `lead_status_history.id`, following existing service id patterns.
  - [x] Read the lead by exact id inside the service. Return a safe non-success result if not found; do not expose unrelated lead data.
  - [x] Validate the persisted current status against `LEAD_STATUSES`. If persisted data has drifted to an unsupported status, return a non-success result and do not write history.
  - [x] Treat same-status submit as a no-op: return success/informational result with `changed: false`, keep the current status, and do not create a history row.
  - [x] For an actual change, update `leads.status` and `leads.updatedAt`, then insert one `leadStatusHistory` row with `leadId`, `previousStatus`, `newStatus`, `createdByUserId`, and `createdAt` in the same DB transaction.
  - [x] Prevent stale previous-status history during concurrent updates. Use a row lock or a conditional update that only updates when `leads.status` still equals the status read earlier; if the row changed concurrently, return a retryable non-success result and create no history row.
  - [x] If the history insert or lead update throws, let the transaction roll back and return `{ success: false, retryable: true, formError: ... }`.
  - [x] Keep all Drizzle writes in this service. No `.astro` page, component, or action should update tables directly.

- [x] Add status update UI on lead detail (AC: 1, 3)
  - [x] Update `src/pages/admin/leads/[id].astro` to import `actions` and `isInputError`, call `Astro.getActionResult(actions.leads.updateLeadStatus)`, and pass the result/input errors into the detail component.
  - [x] Update `src/components/admin/leads/LeadDetail.astro` or add a small `LeadStatusUpdateForm.astro` under `src/components/admin/leads/`.
  - [x] Render the form in the existing contact/status aside so mobile users see contact and status controls before long payload/history content.
  - [x] Use `actions.leads.updateLeadStatus`, `method="POST"`, hidden `leadId`, and a status `<select>` with the five canonical values and Vietnamese labels from the shared status presentation source.
  - [x] Keep the visible current badge bound to the server-read `lead.status`. On failed action, do not change the badge to the attempted status.
  - [x] Preserve the attempted select value and show retryable error copy when the service returns failure.
  - [x] Show success copy such as `Lead đã chuyển sang Đang tư vấn.` only after the action succeeds and the detail read model has refreshed.
  - [x] Use existing admin primitives (`AdminPanel`, `AdminStatusBadge`, `AdminInlineMessage`) and form classes. Keep touch targets at least 44px and avoid hover-only controls.
  - [x] Do not add React, TanStack Query, a global store, optimistic UI, toast-only validation, or a new route layer.

- [x] Refresh lead list and dashboard metrics from the updated status (AC: 2, 5)
  - [x] Confirm `getLeadAdminListPage()` reads `leads.status` from the database after refresh, so a lead moved away from `new` no longer appears at `/admin/leads?status=new`.
  - [x] Update dashboard lead metrics from live lead counts for Admin/Sales. `newLeads` should count `status = "new"`; `followUpLeads` should count `FOLLOW_UP_LEAD_STATUSES` (`new`, `contacted`, `consulting`) unless product docs are changed.
  - [x] Preserve role filtering: Editor must not receive lead metric data or links.
  - [x] Avoid making existing no-DB dashboard unit/source tests unexpectedly require `DATABASE_URL`. Prefer a mockable helper such as `getDashboardLeadMetricCounts({ dbClient = db })` and have `/admin/index.astro` pass live counts into `getDashboardOverview()`, or provide an equivalent injection/fallback that keeps tests deterministic.
  - [x] Update metric `value` and `statusLabel` consistently, e.g. `3 lead mới` and `5 lead cần follow-up`; keep existing empty text for zero.

- [x] Preserve privacy and scope boundaries (AC: 3, 4)
  - [x] Keep all status mutation access limited to `LEAD_ADMIN_ROLES = ["admin", "sales"]`.
  - [x] Do not expose lead mutation action names or lead payload data from public pages, content-only admin pages, revisions, or dashboard panels visible to Editor.
  - [x] Do not implement lead notes, note edit ownership, lead export, notifications, lead assignment, CRM/Zalo/email automation, or free-resource lead configuration in this story.
  - [x] Do not change the immutable `submittedPayload` while changing status.
  - [x] Do not generate a new migration unless implementation discovers a real schema gap; `lead_status_history` already exists from Story 6.2.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-leads.spec.ts` source contracts for `src/actions/leads.ts`, `src/server/leads/schemas.ts`, `src/server/leads/service.ts`, action export, route action-result handling, and detail status form.
  - [x] Update the previous Story 6.2 assertion that `LeadDetail.astro` does not contain `<form`; Story 6.3 should now expect only the status form, not notes/forms outside scope.
  - [x] Test valid service update: lead status changes, `updatedAt` changes, and exactly one status history row is inserted with previous status, new status, actor and timestamp.
  - [x] Test invalid direct action status: schema/action rejects it and the mocked service/write layer is not called.
  - [x] Test failure/no-op paths: missing lead returns safe error; same status creates no history; transient write error returns retryable result and UI keeps current committed badge.
  - [x] Test dashboard lead counts with a mock DB client or injected counts and assert Editor still has no lead metrics.
  - [x] Keep Admin/Sales access assertions for `/admin/leads` and `/admin/leads/{id}` green.
  - [x] Run `npm run check`, `npm run build`, `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`, `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line`, and the full Chromium suite before review.

### Review Findings

- [x] [Review][Patch] Stale status forms do not submit the observed previous status, so concurrent changes can be overwritten [src/components/admin/leads/LeadStatusUpdateForm.astro:60]
- [x] [Review][Patch] Injected lead status clients can bypass the transaction around status/history writes [src/server/leads/service.ts:64]
- [x] [Review][Patch] Dashboard lead metrics run as two independent queries and can render an impossible count snapshot [src/server/dashboard/dashboard.queries.ts:261]

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); rely on file inspection and story history instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`.
- The current `package.json` does not include React, `@astrojs/react`, React Hook Form or TanStack Query. Do not add them for this form.
- Story 6.2 already added `leadNotes` and `leadStatusHistory` in `src/db/schema/leads.ts`, generated migration `0021_elite_sabra`, and rendered read-only status history on lead detail.
- Existing lead detail route `src/pages/admin/leads/[id].astro` already calls `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)` before querying and renders safe not-found copy.
- Existing `src/components/admin/leads/LeadDetail.astro` renders contact/status summary in `aside class="order-first space-y-6 xl:order-none"`. Preserve that mobile-first ordering.
- Existing `src/server/dashboard/dashboard.queries.ts` returns static zero lead metrics. Story 6.3 must make the production dashboard route reflect live lead status counts.
- Deferred hardening from Story 6.2 remains out of scope unless touched: list select still includes `submittedPayload`, unknown read statuses normalize to `new`, filter option distinct scans are unbounded, huge page offsets are possible, and inverted date ranges return no results. For this story, mutation validation must not rely on the read-side fallback that maps unknown statuses to `new`.

### Existing Files To Update

- `src/actions/index.ts`
  - Current state: exports `commercial`, `content`, `knowledge`, `media`, `pricing`, `samples`, `settings`, `users`.
  - This story changes: import/export the new `leads` action namespace.
  - Preserve: existing action namespaces and order unless formatting requires otherwise.

- `src/pages/admin/leads/[id].astro`
  - Current state: protected detail route, reads `Astro.params.id`, calls `getLeadAdminDetailById`, renders `LeadDetail`.
  - This story changes: wire `Astro.getActionResult(actions.leads.updateLeadStatus)` and input errors into the detail form.
  - Preserve: role guard before lead read, safe not-found copy, no direct Drizzle import.

- `src/components/admin/leads/LeadDetail.astro`
  - Current state: read-only original submission, notes, status history and contact/status aside.
  - This story changes: add only the status update form/control surface.
  - Preserve: original submitted payload display, notes/history ordering, sanitized `tel:` and encoded `mailto:`, mobile-first contact/status placement.

- `src/server/leads/leads.types.ts`
  - Current state: canonical statuses, list/detail/read model types.
  - This story changes: add mutation result/value types if useful, e.g. `UpdateLeadStatusResult` with `success`, `leadId`, `status`, `statusLabel`, `changed`, `message`, `fieldErrors`, `formError`, `retryable`.
  - Preserve: `LEAD_STATUSES` as the single canonical status array.

- `src/server/leads/queries.ts`
  - Current state: read model, status presentation, `FOLLOW_UP_LEAD_STATUSES`, list filters and detail history display.
  - This story changes: usually none beyond exporting/reusing status helpers if the form needs labels.
  - Preserve: list behavior, `Asia/Ho_Chi_Minh` labels, URL-encoded `detailHref`, no public data leakage.

- `src/server/dashboard/dashboard.queries.ts` and `src/pages/admin/index.astro`
  - Current state: dashboard role filtering with static zero metrics.
  - This story changes: add live lead count injection/helper for Admin/Sales production rendering.
  - Preserve: link allow-listing, role-based metric visibility, recent panel array isolation, no lead panels for Editor.

- `tests/e2e/admin-leads.spec.ts` and `tests/e2e/admin-dashboard.spec.ts`
  - Current state: source-contract and read-model tests for lead list/detail and dashboard role filtering.
  - This story changes: update contracts to expect the lead status action/form/service and live metric behavior.
  - Preserve: existing role access and no public/Editor lead exposure assertions.

### Suggested Data Contract

Exact names may vary, but keep the same semantics so UI and tests have a stable shape.

```ts
export interface UpdateLeadStatusValues {
  leadId: string;
  status: LeadStatus;
}

export interface UpdateLeadStatusResult {
  success: boolean;
  leadId: string;
  status: LeadStatus;
  statusLabel: string;
  previousStatus?: LeadStatus;
  previousStatusLabel?: string;
  changed?: boolean;
  message?: string;
  fieldErrors?: Partial<Record<keyof UpdateLeadStatusValues, string>>;
  formError?: string;
  retryable?: boolean;
}
```

### Service Behavior Details

- Valid update from `new` to `contacted`:
  - Lead row ends as `status = "contacted"` and `updatedAt = now`.
  - One `lead_status_history` row exists with `previous_status = "new"`, `new_status = "contacted"`, `created_by_user_id = session.user.id`, `created_at = now`.
  - Result success message can be `Lead đã chuyển sang Đã liên hệ.`
- Same-status submit:
  - No DB update is required.
  - No history row is created because no status change occurred.
  - Result should be informational, for example `Trạng thái lead đang là Mới.`
- Missing lead:
  - Return non-success with safe copy such as `Không tìm thấy lead cần cập nhật.`
  - Do not reveal whether an unauthorized user would have been able to see the lead; role guard should already have run in the action.
- Transient failure:
  - Return non-success with `retryable: true`.
  - UI keeps the committed badge from `lead.status`, not the attempted status.

### Source Requirements

- Epic 6 goal: Sales/Admin process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`]
- Story 6.3 requires canonical status update, matching Vietnamese labels, status history with previous/new/author/time, retryable failure behavior, direct-call invalid status rejection, and dashboard/filter refresh consistency. [Source: `_bmad-output/planning-artifacts/epics.md#Story 6.3: Lead Status Updates and History`]
- FR-23 requires Sales/Admin to update lead status among `new`, `contacted`, `consulting`, `won`, `unqualified`, and every change must be recorded in Lead history. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-23`]
- Canonical mapping: `new` = `Mới`, `contacted` = `Đã liên hệ`, `consulting` = `Đang tư vấn`, `won` = `Đã chốt`, `unqualified` = `Không phù hợp`. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#Canonical Lead status mapping`]
- NFR-2 requires lead data only visible to Admin and Sales; NFR-5 requires lead view/status support on mobile; NFR-6/NFR-7 require validation near fields and retryable save failure without clearing dirty state; NFR-8 requires lead list/filter performance under MVP data volume. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]
- MVP-2/deferred scope includes lead export and notifications; do not implement them here. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#8.2 MVP-2 Deferred`]

### Architecture Compliance

- Admin mutations use Astro Actions with Zod input validation, role guard, and domain services for writes. [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`]
- `leads.updateLeadStatus` is explicitly called out as a good pattern: check Admin/Sales role and write status history in the same service transaction. [Source: `_bmad-output/planning-artifacts/architecture.md#Pattern Examples`]
- Do not call Drizzle from `.astro` pages or UI components. [Source: `_bmad-output/planning-artifacts/architecture.md#Pattern Examples`]
- Keep admin routes server-rendered/on-demand with selective client enhancement only where needed. No full SPA router or broad REST layer for this story.

### UX Guidance

- Lead status form belongs near the contact/status summary, not below long original submission payloads.
- Status badge must always include text, not color only.
- Failure copy should appear near the form and support retry; success copy can be inline on the form/panel.
- Do not use toast as the only validation/error surface.
- Keep controls dense and work-focused. This is an internal admin workflow, not a marketing page.

### Latest Technical Notes

- Astro Actions support `defineAction`, form submissions with `accept: "form"`, and page readback via `Astro.getActionResult()`. Use this for the status mutation instead of adding an endpoint. Source: https://docs.astro.build/en/guides/actions/
- Drizzle transactions should wrap dependent writes that must commit/rollback together; use a transaction for status update plus history insert. Source: https://orm.drizzle.team/docs/transactions
- Drizzle update queries support `returning()` on PostgreSQL, which is useful for confirming an update happened before inserting history. Source: https://orm.drizzle.team/docs/update
- Zod enums are the right boundary for canonical string sets; use `z.enum(LEAD_STATUSES)` so unsupported direct-call values are rejected before service writes. Source: https://zod.dev/api?id=enums

### Previous Story Intelligence

- Story 6.2 intentionally kept status and notes read-only and explicitly deferred `src/actions/leads.ts` to Story 6.3.
- Story 6.2 code review fixed:
  - Mobile detail layout now shows contact/status before long detail content.
  - Detail links URL-encode lead ids.
  - Non-object `submittedPayload` values display safely.
  - Phone and email hrefs are sanitized/encoded.
- Preserve those fixes while adding the status form.
- Story 6.2 verification passed:
  - `npm run check`
  - `npm run build`
  - `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`
  - `npm run test:e2e -- --project=chromium --reporter=line`

### Project Structure Notes

- New files expected:
  - `src/actions/leads.ts`
  - `src/server/leads/schemas.ts`
  - `src/server/leads/service.ts`
  - Optional: `src/components/admin/leads/LeadStatusUpdateForm.astro`
- Update files expected:
  - `src/actions/index.ts`
  - `src/pages/admin/leads/[id].astro`
  - `src/components/admin/leads/LeadDetail.astro`
  - `src/server/leads/leads.types.ts`
  - `src/server/dashboard/dashboard.queries.ts`
  - `src/pages/admin/index.astro`
  - `tests/e2e/admin-leads.spec.ts`
  - `tests/e2e/admin-dashboard.spec.ts`
- No project-context.md exists in this workspace at story creation time.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 6.3: Lead Status Updates and History`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`
- PRD lead status requirement: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-23`
- PRD canonical status mapping: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#Canonical Lead status mapping`
- Architecture actions/patterns: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture lead transaction example: `_bmad-output/planning-artifacts/architecture.md#Pattern Examples`
- Existing lead schema: `src/db/schema/leads.ts`
- Existing lead read model: `src/server/leads/queries.ts`
- Existing detail route: `src/pages/admin/leads/[id].astro`
- Existing detail component: `src/components/admin/leads/LeadDetail.astro`
- Existing action patterns: `src/actions/users.ts`, `src/actions/knowledge.ts`
- Existing service transaction patterns: `src/server/users/service.ts`, `src/server/knowledge/service.ts`
- Existing dashboard read model: `src/server/dashboard/dashboard.queries.ts`
- Existing focused specs: `tests/e2e/admin-leads.spec.ts`, `tests/e2e/admin-dashboard.spec.ts`
- Previous story: `_bmad-output/implementation-artifacts/6-2-lead-detail-and-original-submission-data.md`

## Change Log

- 2026-06-26: Created Story 6.3 context for lead status mutation, transactional status history, lead detail status form and dashboard/list refresh behavior.
- 2026-06-26: Implemented Story 6.3 lead status action/service/UI, live dashboard lead counts and focused regression coverage.
- 2026-06-26: Applied code-review fixes for stale status form detection, transaction-only status writes and single-query dashboard lead counts.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` failed because `src/server/leads/schemas.ts` did not exist yet.
- GREEN focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 12/12.
- GREEN focused: `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9 and skipped 4.
- Quality: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 206 tests, skipped 38.
- Review patch verification: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Review patch verification: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 12/12.
- Review patch verification: `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9 and skipped 4.
- Review patch verification: `npm run build` passed.
- Review patch verification: `npm run test:e2e -- --project=chromium --reporter=line` passed 206 tests, skipped 38.

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created.
- Added `leads.updateLeadStatus` Astro Action with Admin/Sales guard and Zod canonical status validation.
- Added transactional `updateLeadStatus()` service with same-status no-op, stale-update retry handling, persisted-status drift guard and status history writes.
- Added lead detail status form in the existing mobile-first contact/status aside without adding React or optimistic UI.
- Added live dashboard lead metric counts for Admin/Sales while preserving Editor privacy and no-DB dashboard unit defaults.
- Extended lead and dashboard Playwright specs for schema/action/service/source contracts, service edge cases, dashboard count injection and full regression coverage.
- Review patches added observed previous-status validation to prevent stale form overwrites, required injected status clients to expose `transaction()`, and changed dashboard lead counts to one grouped query snapshot.

### File List

- `_bmad-output/implementation-artifacts/6-3-lead-status-updates-and-history.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/index.ts`
- `src/actions/leads.ts`
- `src/components/admin/leads/LeadDetail.astro`
- `src/components/admin/leads/LeadStatusUpdateForm.astro`
- `src/pages/admin/index.astro`
- `src/pages/admin/leads/[id].astro`
- `src/server/dashboard/dashboard.queries.ts`
- `src/server/leads/leads.types.ts`
- `src/server/leads/schemas.ts`
- `src/server/leads/service.ts`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-leads.spec.ts`
