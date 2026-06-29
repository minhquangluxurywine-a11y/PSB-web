---
baseline_commit: NO_VCS
---

# Story 6.4: Lead Notes

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Sales user hoặc Admin,  
tôi muốn thêm và quản lý ghi chú trên từng lead,  
để ngữ cảnh follow-up được giữ lại cho cả đội.

## Acceptance Criteria

1. Given Sales/Admin opens lead detail, when they add a non-empty note, then the note is saved with author and created timestamp, and it appears in the lead note history.
2. Given the note body is empty or invalid, when the user saves, then field-level validation blocks the save, and the typed content remains in the form.
3. Given a Sales user created a note, when they edit their own note, then the edit is allowed, and updated metadata is recorded where supported.
4. Given a Sales user attempts to edit another user's note, when the action is submitted, then the server denies the edit, and the original note remains unchanged.
5. Given an Admin edits any lead note, when the action succeeds, then the note is updated, and authorship/history remains clear enough for audit.

## Tasks / Subtasks

- [x] Add lead note action schemas and result contracts (AC: 1, 2, 3, 4, 5)
  - [x] Extend `src/server/leads/schemas.ts` with `createLeadNoteSchema` and `updateLeadNoteSchema`.
  - [x] Accept `leadId`, optional `noteId` for edit, and `body`. Trim ids; do not accept author id from form data.
  - [x] Prefer schema validation for shape and maximum length, then service validation for empty body so failed saves can return attempted `values.body` and preserve dirty text in the form.
  - [x] Add `CreateLeadNoteInput` / `UpdateLeadNoteInput` exports from the schemas file.
  - [x] Extend `src/server/leads/leads.types.ts` with note mutation values/results such as `LeadNoteValues`, `SaveLeadNoteResult`, `LeadNoteFieldErrors`, and add `updatedAtLabel` / `wasEdited` to `LeadDetailNote` if the UI needs to show edit metadata.

- [x] Implement lead note service functions (AC: 1, 2, 3, 4, 5)
  - [x] Extend `src/server/leads/service.ts`; do not create a second lead service module unless the file becomes genuinely unwieldy.
  - [x] Import `leadNotes` from `@db/schema/leads` and keep all Drizzle writes inside this service.
  - [x] Implement `createLeadNote(input, { actorUserId, now?, dbClient? })`.
  - [x] Implement `updateLeadNote(input, { actorUserId, actorRole, now?, dbClient? })`.
  - [x] Read the lead by exact id before create; missing lead returns a safe non-success result such as "Không tìm thấy lead cần ghi chú." and writes nothing.
  - [x] For create, insert one `leadNotes` row with `randomUUID()`, `leadId`, trimmed `body`, `createdByUserId = actorUserId`, `createdAt`, and `updatedAt`.
  - [x] For update, read the target note by exact `noteId`; require it belongs to the submitted `leadId`; missing/mismatched note returns a safe non-success result.
  - [x] Enforce ownership: `actorRole === "admin"` may update any note; `actorRole === "sales"` may update only notes where `createdByUserId === actorUserId`; all other roles should be unreachable through the action guard but still fail closed in service logic.
  - [x] For update, keep `createdByUserId` and `createdAt` unchanged; update only `body` and `updatedAt`.
  - [x] Wrap production writes in a transaction-capable client. If supporting injected test clients, make the atomicity expectation explicit in types or helper names.
  - [x] Return structured `{ success, values, noteId, message, fieldErrors, formError, retryable }` results for both create and update paths.

- [x] Add note actions under the existing leads namespace (AC: 1, 2, 3, 4, 5)
  - [x] Extend `src/actions/leads.ts` with `createLeadNote` and `updateLeadNote` actions inside the existing exported `leads` object.
  - [x] Reuse the existing `requireLeadAction(context.request.headers)` pattern and `LEAD_ADMIN_ROLES`.
  - [x] Pass `session.user.id` as `actorUserId` and `session.user.role` as `actorRole`; never trust actor/role from form data.
  - [x] Use action-specific permission messages, for example "Không có quyền thêm ghi chú lead." and "Không có quyền sửa ghi chú lead."
  - [x] Preserve `leads.updateLeadStatus`; do not regress Story 6.3 action behavior or exports in `src/actions/index.ts`.

- [x] Add note create/edit UI on lead detail (AC: 1, 2, 3, 4, 5)
  - [x] Update `src/pages/admin/leads/[id].astro` to read action results for `actions.leads.createLeadNote` and `actions.leads.updateLeadNote` alongside the existing status action result.
  - [x] Pass note action results and input errors into `LeadDetail.astro` or a small note-focused component.
  - [x] Add `src/components/admin/leads/LeadNoteForm.astro` or equivalent small Astro component; reuse `AdminPanel`, `AdminInlineMessage`, `AdminEmptyState`, `form-field`, and existing button classes.
  - [x] Render create-note form near the existing "Ghi chú" panel, not in the contact/status aside. Keep contact/status first on mobile as established in Stories 6.2 and 6.3.
  - [x] Use a labelled textarea, helper/error text near the field, `method="POST"`, `actions.leads.createLeadNote`, hidden `leadId`, and a submit button with at least 44px touch target.
  - [x] Preserve typed body on validation or retryable service failure; show success/error copy inline near the note form.
  - [x] For existing notes, show author, created time, and updated/edited metadata when `updatedAt` differs from `createdAt`.
  - [x] Provide edit affordance for each note that the current user may edit: Admin can edit all notes; Sales can edit own notes only.
  - [x] Keep edit UI simple and accessible. A per-note inline edit form is acceptable; avoid hover-only controls and avoid nested cards inside cards.
  - [x] Do not add React, TanStack Query, a global store, optimistic UI, toast-only validation, or a new route layer for this story.

- [x] Preserve privacy, scope, and data boundaries (AC: 1, 2, 3, 4, 5)
  - [x] Keep all note reads and writes limited to `LEAD_ADMIN_ROLES = ["admin", "sales"]`.
  - [x] Do not expose lead notes in public pages, dashboard panels visible to Editor, content-only admin screens, or revision list.
  - [x] Do not change `leads.submittedPayload`, lead status, or status history while saving notes.
  - [x] Do not implement lead note delete, lead assignment, lead export, notifications, CRM/Zalo/email automation, or Free Resource lead configuration in this story.
  - [x] Do not generate a migration unless implementation discovers a real schema gap; `lead_notes` already exists from Story 6.2.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-leads.spec.ts` source contracts for note schemas, actions, service functions, result handling, create/edit form rendering, and permission boundaries.
  - [x] Test `createLeadNote()` valid path: writes exactly one note with lead id, trimmed body, actor, createdAt and updatedAt.
  - [x] Test create validation paths: missing lead writes nothing; blank/invalid body returns field-level error and preserves attempted body.
  - [x] Test `updateLeadNote()` valid owner/Admin paths: Sales updates own note; Admin updates any note; `createdByUserId` and `createdAt` are preserved; `updatedAt` changes.
  - [x] Test update denial paths: Sales editing another user's note is non-success and does not update; note/lead mismatch is non-success and writes nothing.
  - [x] Test UI/source contracts: note form posts `actions.leads.createLeadNote`, edit forms post `actions.leads.updateLeadNote`, no direct Drizzle import in `.astro` pages, and no public/Editor lead note exposure.
  - [x] Keep existing Story 6.1-6.3 lead tests green, especially status update, dashboard counts, detail payload safety and mobile-first contact/status layout.
  - [x] Run `npm run check`, `npm run build`, `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`, and the full Chromium suite before moving to review.

### Review Findings

- [x] [Review][Patch] Schema-level invalid note body can drop typed content and show body errors on every edit form [src/server/leads/schemas.ts:18]
- [x] [Review][Patch] Failed inline note edits render inside closed details, hiding the error and preserved draft [src/components/admin/leads/LeadDetail.astro:123]
- [x] [Review][Patch] Invalid note-body preservation is not covered through action/result UI plumbing [tests/e2e/admin-leads.spec.ts:854]

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); rely on file inspection and story history instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`.
- No `project-context.md` exists in this workspace at story creation time.
- Story 6.2 already added `leadNotes` and `leadStatusHistory` in `src/db/schema/leads.ts` and migration `0021_elite_sabra`; note writes should reuse `leadNotes` instead of adding duplicate tables.
- Story 6.2 detail query already loads notes through `selectLeadNotes()` ordered by `asc(leadNotes.createdAt), asc(leadNotes.id)`, joined to `user` for author label fallback.
- Story 6.3 already added `src/actions/leads.ts`, `src/server/leads/schemas.ts`, `src/server/leads/service.ts`, `LeadStatusUpdateForm.astro`, and action result wiring in `src/pages/admin/leads/[id].astro`.
- Story 6.3 review patches added `previousStatus` to status form/schema and tightened status write transactions. Do not remove these.
- Deferred lead-list hardening remains out of scope unless directly touched: list query still selects `submittedPayload`, unknown read statuses normalize to `new`, filter option distinct scans are unbounded, huge page offsets are possible, and inverted date ranges return no results.

### Existing Files To Update

- `src/db/schema/leads.ts`
  - Current state: has `leads`, `leadNotes`, and `leadStatusHistory`. `leadNotes` columns are `id`, `leadId`, `body`, `createdByUserId`, `createdAt`, `updatedAt`; author FK uses `onDelete: "set null"` and there is `idx_lead_notes_lead_created_at`.
  - This story changes: usually none.
  - Preserve: existing table/column names, FK behavior and indexes. Generate a migration only if a real schema gap is found.

- `src/server/leads/leads.types.ts`
  - Current state: canonical statuses, list/detail types, `LeadDetailNote` with `id`, `body`, `authorLabel`, `createdAt`, `createdAtLabel`, and status mutation result types.
  - This story changes: add note mutation values/results and likely `updatedAt`, `updatedAtLabel`, `wasEdited`, `createdByUserId` or `canEdit` support if UI needs ownership-aware edit controls.
  - Preserve: `LEAD_STATUSES` as the single canonical status array and existing `UpdateLeadStatus*` contracts.

- `src/server/leads/queries.ts`
  - Current state: owns lead list/detail read models, date/status presentation, `selectLeadNotes()`, `toLeadDetailNote()`, and `getLeadAdminDetailById()`.
  - This story changes: expose enough note metadata for edit affordances and edited labels.
  - Preserve: exact-id detail lookup, safe `null` behavior, escaped payload display, `Asia/Ho_Chi_Minh` labels, list filtering, and status history display.

- `src/server/leads/schemas.ts`
  - Current state: exports `leadStatusSchema`, `leadStatusUpdateSchema`, and `LeadStatusUpdateInput`.
  - This story changes: add note create/update input schemas.
  - Preserve: status schema behavior from Story 6.3, including `previousStatus`.

- `src/server/leads/service.ts`
  - Current state: owns `updateLeadStatus()` with transaction-capable status writes, same-status no-op, stale form detection and status history insert.
  - This story changes: add note create/update services.
  - Preserve: status service behavior and retryable error shape.

- `src/actions/leads.ts`
  - Current state: `leads.updateLeadStatus` with `requireLeadAction()` and Admin/Sales guard.
  - This story changes: add `leads.createLeadNote` and `leads.updateLeadNote`.
  - Preserve: existing `updateLeadStatus` and `src/actions/index.ts` export.

- `src/pages/admin/leads/[id].astro`
  - Current state: protected route, calls `requireRole(LEAD_ADMIN_ROLES)` before action result/detail read, maps status action result/input errors and renders `LeadDetail`.
  - This story changes: add create/update note action result handling.
  - Preserve: role guard before lead read, safe not-found copy, no direct Drizzle import.

- `src/components/admin/leads/LeadDetail.astro`
  - Current state: renders original payload, read-only notes, read-only status history and contact/status aside. Contact/status aside is `order-first` on mobile and includes `LeadStatusUpdateForm`.
  - This story changes: add note create/edit controls in the notes panel and display updated metadata.
  - Preserve: original submitted payload display, status form, sanitized `tel:`, encoded `mailto:`, and mobile-first contact/status placement.
  - Note: `statusInputErrors` currently uses `Partial<Record<"leadId" | "status", string[]>>`; if touched, align it with `UpdateLeadStatusValues` so `previousStatus` stays typed.

- `tests/e2e/admin-leads.spec.ts`
  - Current state: source-contract/read-model/service tests for lead list, detail, status update and dashboard-related lead behavior.
  - This story changes: extend the same focused spec with note schema/service/action/UI contracts and ownership tests.
  - Preserve: existing tests and mocks; adapt write mocks thoughtfully for transactions and note insert/update chains.

### Suggested Data Contracts

Exact names may vary, but keep equivalent semantics so the page/action/service tests can assert stable behavior.

```ts
export interface LeadNoteValues {
  leadId: string;
  noteId?: string;
  body: string;
}

export type LeadNoteFieldErrors = Partial<Record<keyof LeadNoteValues, string>>;

export interface SaveLeadNoteResult {
  success: boolean;
  values: LeadNoteValues;
  noteId?: string;
  message?: string;
  fieldErrors?: LeadNoteFieldErrors;
  formError?: string;
  retryable?: boolean;
}
```

Recommended detail note extension:

```ts
export interface LeadDetailNote {
  id: string;
  body: string;
  authorLabel: string;
  createdByUserId: string | null;
  createdAt: Date;
  createdAtLabel: string;
  updatedAt: Date;
  updatedAtLabel: string;
  wasEdited: boolean;
  canEdit?: boolean;
}
```

If `canEdit` is computed in the component instead of the query, pass the current `session.user` or an `editableNoteIds` set down from the page. Do not compute ownership in client-side code only; the service must enforce it server-side.

### Service Behavior Details

- Create valid note:
  - Input `leadId = "lead-a"`, `body = "  Đã gọi lần 1  "`.
  - Lead exists.
  - Insert row has generated id, `leadId = "lead-a"`, `body = "Đã gọi lần 1"`, `createdByUserId = session.user.id`, `createdAt = now`, `updatedAt = now`.
  - Result success message can be `Đã thêm ghi chú cho lead.`.
- Create blank note:
  - No insert.
  - Result has `success: false`, `values.body` equal to the submitted body, `fieldErrors.body`, and direct copy such as `Nhập nội dung ghi chú.`.
- Update own note as Sales:
  - Target note belongs to the submitted lead and `createdByUserId === actorUserId`.
  - Update `body` and `updatedAt`; preserve `createdByUserId` and `createdAt`.
  - Result success message can be `Đã cập nhật ghi chú lead.`.
- Update another user's note as Sales:
  - No update.
  - Return non-success with safe permission copy; do not reveal unrelated lead/note data.
- Update any note as Admin:
  - Allowed if note exists and belongs to the submitted lead.
  - Preserve original author metadata so the note remains attributable to the creator, with edited metadata shown via `updatedAt`.
- Transient failure:
  - Return `retryable: true`, preserve attempted `values.body`, and keep existing note display bound to server-read data.

### Source Requirements

- Epic 6 goal: Sales/Admin process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`]
- Story 6.4 requires add/manage lead notes, non-empty validation, Sales-own/Admin-any edit ownership, server-side denial for unauthorized edits and clear authorship/history. [Source: `_bmad-output/planning-artifacts/epics.md#Story 6.4: Lead Notes`]
- FR-24 requires Sales/Admin to add notes per lead; notes have creator/time metadata; notes cannot be edited by non-author Sales users, while Admin can edit any note. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-24`]
- Role matrix allows Admin and Sales to update lead status and notes; Editor has no lead access. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`]
- NFR-2 requires lead data only visible to Admin and Sales; NFR-6 requires field-level validation; NFR-7 requires failed saves to preserve dirty input and show retryable errors; NFR-5 says mobile is supportive, with urgent lead workflows prioritized. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]
- Lead export and lead notification are MVP-2 deferred; do not implement them here. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#8.2 MVP-2 Deferred`]

### Architecture Compliance

- Admin mutations use Astro Actions in `src/actions/*` with Zod validation, server-side role guards and domain services. [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`]
- Lead management belongs under `src/pages/admin/leads`, `src/actions/leads.ts`, `src/server/leads`, `src/components/admin/leads`, and `src/db/schema/leads.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- UI components and Astro pages must not import Drizzle directly. Actions call services; services own writes/transactions. [Source: `_bmad-output/planning-artifacts/architecture.md#Service Boundaries`]
- Lead data must only be returned from Admin/Sales-approved query paths. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]
- Database table/column names use snake_case; TypeScript/action payloads use camelCase. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]
- Architecture allows React islands for rich lead note/status controls, but current status form is Astro-only and this story can remain Astro-only unless an actual dirty-state/edit interaction need justifies an island.

### UX Guidance

- Admin UI should be dense, calm and operational; do not create a marketing hero or decorative layout inside `/admin`. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Brand & Style`]
- Forms require persistent labels, helper/error text near fields, visible focus and field-level validation. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Component Appearance Guidance`]
- Voice should be direct Vietnamese operational copy, for example `Đã thêm ghi chú cho lead.` or `Chưa lưu được. Thử lại.` rather than generic English success/failure. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Voice and Tone`]
- Lead detail flow expects Huy to view form data, call the customer, add a note and change status; on failure, note text remains for retry. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 3 - UJ-3. Huy xử lý lead tư vấn mới`]
- Buttons/actions on touch surfaces must be at least 44px and must not depend on hover-only controls. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Accessibility Floor`]

### Latest Technical Notes

- Astro Actions support form submissions through `defineAction({ accept: "form", input, handler })`; pages can read results with `Astro.getActionResult()`. Use this existing path instead of adding an endpoint. Source: https://docs.astro.build/en/guides/actions/
- Drizzle transactions wrap dependent writes and can roll back on thrown errors. Use a transaction for production note writes if create/update grows beyond one statement or must read before write for ownership checks. Source: https://orm.drizzle.team/docs/transactions
- Drizzle update queries support `returning()` on PostgreSQL. Use it to confirm an update happened before returning success for note edits. Source: https://orm.drizzle.team/docs/update
- Zod string schemas support trimming, min/max and preprocessing; use them for action boundary shape limits, while preserving attempted note body in service results for retry UX. Source: https://zod.dev/api?id=strings

### Previous Story Intelligence

- Story 6.3 introduced the `leads` action namespace and `updateLeadStatus` service; 6.4 should extend those files instead of creating another namespace.
- Story 6.3 code review fixed:
  - Status forms now submit observed `previousStatus` to prevent stale overwrites.
  - Injected status write clients must expose `transaction()`.
  - Dashboard lead counts use one grouped query snapshot.
- Preserve Story 6.3 verification baseline:
  - `npm run check`
  - `npm run build`
  - `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`
  - `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line`
  - `npm run test:e2e -- --project=chromium --reporter=line`
- Story 6.2 code review fixed mobile detail layout, URL-encoded detail links, safe non-object payload rendering, sanitized phone hrefs and encoded email hrefs. Preserve all of these while adding note forms.
- Story 6.2 intentionally kept notes read-only and deferred note actions to Story 6.4. This story is the intended place to add note mutation controls.

### Project Structure Notes

- New files expected:
  - `src/components/admin/leads/LeadNoteForm.astro` or a similarly small note component.
- Update files expected:
  - `src/actions/leads.ts`
  - `src/server/leads/schemas.ts`
  - `src/server/leads/service.ts`
  - `src/server/leads/leads.types.ts`
  - `src/server/leads/queries.ts`
  - `src/components/admin/leads/LeadDetail.astro`
  - `src/pages/admin/leads/[id].astro`
  - `tests/e2e/admin-leads.spec.ts`
- Usually no DB migration expected because `lead_notes` already exists.
- No git repository is available, so dev/review must use file inspection and story history instead of git diff.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 6.4: Lead Notes`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`
- PRD lead notes requirement: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-24`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- Architecture actions/patterns: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture structure mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX lead flow: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 3 - UJ-3. Huy xử lý lead tư vấn mới`
- Existing lead schema: `src/db/schema/leads.ts`
- Existing lead read model: `src/server/leads/queries.ts`
- Existing lead service/actions: `src/server/leads/service.ts`, `src/actions/leads.ts`
- Existing detail route/component: `src/pages/admin/leads/[id].astro`, `src/components/admin/leads/LeadDetail.astro`
- Existing status form: `src/components/admin/leads/LeadStatusUpdateForm.astro`
- Focused lead spec: `tests/e2e/admin-leads.spec.ts`
- Previous story: `_bmad-output/implementation-artifacts/6-3-lead-status-updates-and-history.md`

## Change Log

- 2026-06-26: Created Story 6.4 context for lead note create/edit actions, ownership rules, dirty-state validation and detail-page note management UI.
- 2026-06-26: Implemented Story 6.4 lead note schemas, transactional services, actions, detail create/edit UI, ownership enforcement and focused regression coverage.
- 2026-06-26: Applied code-review fixes for long note validation preservation, failed edit visibility and regression coverage.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line -g "lead note mutations"` passed 1/1 for note schema contracts.
- `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line -g "lead note mutations"` passed 4/4 for note schema/service contracts.
- `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 16/16.
- `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- `npm run build` passed.
- `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9, skipped 4.
- `npm run test:e2e -- --project=chromium --reporter=line` passed 210 tests, skipped 38.
- Review patch verification: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 16/16.
- Review patch verification: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Review patch verification: `npm run build` passed.
- Review patch verification: `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9, skipped 4.
- Review patch verification: `npm run test:e2e -- --project=chromium --reporter=line` passed 210 tests, skipped 38.

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created.
- Added Story 6.4 lead note schemas and mutation result/detail metadata contracts.
- Implemented transactional lead note create/update services with Sales-owner/Admin-any edit enforcement.
- Added Astro lead note create/edit actions, read-model edit metadata and inline note forms on lead detail.
- Verified Story 6.4 with focused lead tests, dashboard regression, Astro check/build and full Chromium suite.
- Review patches moved long-body validation into the note service so invalid submissions preserve typed body and target the correct form, keep failed edit details open, and add regression coverage.

### File List

- `_bmad-output/implementation-artifacts/6-4-lead-notes.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/server/leads/leads.types.ts`
- `src/server/leads/queries.ts`
- `src/server/leads/schemas.ts`
- `src/server/leads/service.ts`
- `src/actions/leads.ts`
- `src/components/admin/leads/LeadDetail.astro`
- `src/components/admin/leads/LeadNoteForm.astro`
- `src/pages/admin/leads/[id].astro`
- `tests/e2e/admin-leads.spec.ts`
