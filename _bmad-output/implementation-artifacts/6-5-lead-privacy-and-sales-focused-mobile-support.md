---
baseline_commit: NO_VCS
---

# Story 6.5: Lead Privacy and Sales-Focused Mobile Support

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là PSB,  
tôi muốn quyền truy cập dữ liệu lead và các luồng lead khẩn cấp được giới hạn chặt chẽ,  
để thông tin khách hàng nhạy cảm vẫn riêng tư trong khi Sales có thể xử lý nhanh trên mobile.

## Acceptance Criteria

1. Given any Lead query, detail or mutation path, when request is made, then server verifies Admin or Sales role, and Editor/unauthenticated users receive no lead payload.
2. Given a Sales user opens admin on a mobile viewport, when they view lead list/detail, then they can see essential contact/status information and update lead status, and UI avoids hover-only controls.
3. Given a lead action succeeds, when feedback is shown, then microcopy is direct Vietnamese operational copy such as "Lead đã chuyển sang Đang tư vấn" and status is communicated with text, not color alone.
4. Given a network/server failure occurs during lead update, when action fails, then view preserves attempted note/status context and user can retry.
5. Given a lead metric on dashboard is activated, when Sales opens filtered lead list, then filter reflects the metric selected, and no unrelated content admin actions are exposed.

## Tasks / Subtasks

- [x] Audit and enforce lead access boundaries end to end (AC: 1, 5)
  - [x] Confirm `/admin/leads` and `/admin/leads/[id]` call `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)` before any lead query or action-result rendering.
  - [x] Confirm `src/actions/leads.ts` uses `requireLeadAction()` for `updateLeadStatus`, `createLeadNote`, and `updateLeadNote`; denied Editor/unauthenticated requests must become `ActionError` without calling services.
  - [x] Confirm dashboard lead counts are only loaded for `LEAD_ADMIN_ROLES`; Editor must not trigger `getDashboardLeadMetricCounts()` and must not receive lead metric/link data.
  - [x] Add or tighten source tests asserting Editor cannot access `/admin/leads` or `/admin/leads/{id}` and that direct URL attempts route to the no-permission surface without lead text.
  - [x] Add source contracts that no public page, content admin route, revision route, dashboard component visible to Editor, or shell nav item exposes lead payload, lead notes, lead action names, or lead detail links.
  - [x] Keep all Drizzle lead reads inside `src/server/leads/*` and all lead writes inside `src/server/leads/service.ts`; `.astro` pages/components and `src/actions/leads.ts` must not import `@db/schema/leads`.

- [x] Split sensitive lead list and detail read models (AC: 1)
  - [x] Refactor `src/server/leads/queries.ts` so lead list queries do not select `leads.submittedPayload`; only detail lookup may select and transform original submitted payload.
  - [x] Replace the current shared `LeadRow` usage with separate list/detail row shapes such as `LeadListRow` and `LeadDetailRow`, or an equivalent split that makes payload leakage impossible in list tests.
  - [x] Keep `LeadListItem` free of `submittedPayload`, notes, status history, and other full-form values.
  - [x] Preserve `getLeadAdminDetailById()` original payload behavior from Story 6.2, including safe display for non-object payload values.
  - [x] Handle unsupported persisted lead statuses defensively on read paths; do not silently label unknown values as `Mới`. Prefer an explicit "Trạng thái không hỗ trợ" presentation and prevent mutation until data is fixed.
  - [x] Keep list pagination default at 25 rows and do not broaden list payloads for convenience.

- [x] Make the Sales lead list usable on mobile without hover-only controls (AC: 2, 3)
  - [x] Update `src/components/admin/leads/LeadList.astro` so `<768px` users can scan each lead's name, phone, email when present, source, status text, created time, and a visible detail action without horizontal scrolling as the only path.
  - [x] Keep the desktop/tablet data table for larger viewports, but use a stacked repeated-item layout or equivalent mobile treatment for the phone viewport.
  - [x] Ensure every mobile action has a visible label, keyboard focus state, and at least 44px target height; no row action may be hover-only.
  - [x] Keep status labels visible inside `AdminStatusBadge`; do not rely on color alone.
  - [x] Preserve URL-encoded detail links for ids with `/`, `?`, or `#`.
  - [x] Keep filter form usable when entered from dashboard metric links; hidden `queue` must not override explicit non-`all` status selection.

- [x] Make lead detail/status/note workflows reliable on mobile and failure paths (AC: 2, 3, 4)
  - [x] Preserve the `order-first` contact/status aside in `LeadDetail.astro` so mobile users see contact info and status update before long payload/history content.
  - [x] Ensure the status select, save button, phone/email links, note create button, and note edit summary/button meet the 44px touch target floor.
  - [x] Confirm status success copy remains direct Vietnamese, e.g. `Lead đã chuyển sang Đang tư vấn.`, and same-status copy remains informational rather than celebratory.
  - [x] Confirm status failure keeps the visible committed badge bound to server-read `lead.status` while preserving the attempted select value for retry.
  - [x] Confirm note create/edit failures preserve attempted `body`, keep the relevant edit panel open, and show inline retryable/error copy near the form.
  - [x] Do not add toast-only validation, optimistic UI, a client-side store, React, TanStack Query, or a new REST endpoint for this story.

- [x] Lock dashboard metric-to-filter behavior for Sales (AC: 5)
  - [x] Keep `newLeads` dashboard metric and quick action linked to `/admin/leads?status=new`.
  - [x] Keep `followUpLeads` dashboard metric and quick action linked to `/admin/leads?queue=follow-up`.
  - [x] Ensure `LeadFilters.astro` and `LeadList.astro` reflect the selected metric in visible text such as `Bộ lọc: Mới` or `Bộ lọc: hàng chờ follow-up`.
  - [x] Ensure Sales dashboard contains only lead metrics/quick actions and no content publishing actions, content recent panels, media links, sample website actions, pricing actions, or knowledge actions.
  - [x] Ensure Editor dashboard still contains no lead metrics, lead quick actions, lead counts, or lead links.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-leads.spec.ts` with source/read-model tests proving list queries do not select `submittedPayload` while detail queries still do.
  - [x] Add a read-model test for unsupported persisted lead status so it is not presented as `Mới`.
  - [x] Add source/UI tests for mobile lead list markup: visible contact/status/detail action on mobile, no hover-only dependency, status text present, and 44px action classes or computed size coverage where practical.
  - [x] Add or tighten status/note failure tests proving attempted status/body survives retryable failures.
  - [x] Extend `tests/e2e/admin-dashboard.spec.ts` to assert Sales metric links land on the exact lead filter URLs and Sales receives no content actions.
  - [x] Extend `tests/e2e/admin-shell.spec.ts` if needed to keep Sales nav as `Tổng quan` + `Lead tư vấn` and Editor blocked from direct lead routes.
  - [x] Run `npm run check`, `npm run build`, `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`, `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line`, `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line`, and the full Chromium suite before review.

### Review Findings

- [x] [Review][Patch] Mobile lead detail/contact actions do not consistently meet the 44px touch-target and focus requirements [src/components/admin/leads/LeadDetail.astro:220]
- [x] [Review][Patch] Mobile lead cards can emit invalid `tel:` links and allow long source text to overflow [src/components/admin/leads/LeadList.astro:75]
- [x] [Review][Patch] List read-model tests still use payload-bearing `LeadRow` fixtures, weakening the AC1 payload-isolation proof [tests/e2e/admin-leads.spec.ts:270]
- [x] [Review][Patch] Note create/update retryable failure tests are missing attempted-body preservation coverage [tests/e2e/admin-leads.spec.ts:958]
- [x] [Review][Patch] Editor direct-open coverage misses the `/admin/leads/{id}` no-permission redirect path [tests/e2e/admin-shell.spec.ts:317]

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); rely on file inspection and story history instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`.
- No `project-context.md` exists in this workspace at story creation time.
- `src/server/auth/permissions.ts` already defines `LEAD_ADMIN_ROLES = ["admin", "sales"]`, Sales nav as Dashboard + Lead, and Editor without lead access.
- `src/pages/admin/leads/index.astro` and `src/pages/admin/leads/[id].astro` already use `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)`.
- `src/actions/leads.ts` already has `updateLeadStatus`, `createLeadNote`, and `updateLeadNote` actions with `requireLeadAction()` and role-scoped messages.
- `src/components/admin/leads/LeadDetail.astro` already places contact/status in `aside class="order-first space-y-6 xl:order-none"` and includes status + note forms from Stories 6.3 and 6.4.
- Deferred hardening from Story 6.2 still exists in current `queries.ts`: list selection uses a shared `selectLeadRows()` that includes `submittedPayload`, unknown persisted statuses normalize to `new`, filter-option distinct scans are unbounded, huge page offsets are possible, and inverted date ranges return no results. This story should fix the list payload leak and unknown status fallback. Treat the other deferred items as optional only if directly touched.

### Existing Files To Update

- `src/server/leads/leads.types.ts`
  - Current state: `LeadRow` includes `submittedPayload`; `LeadListItem` does not expose it; `LeadDetail` exposes transformed payload entries.
  - This story changes: split row/source types so list rows cannot carry raw submitted payload. Consider adding an explicit unsupported-status presentation contract if needed.
  - Preserve: `LEAD_STATUSES`, canonical status labels, note/result contracts, and existing public `LeadListItem`/`LeadDetail` semantics.

- `src/server/leads/queries.ts`
  - Current state: shared `selectLeadRows()` powers both list and detail and selects `leads.submittedPayload`; `normalizeStatus()` maps unknown statuses to `new`.
  - This story changes: create separate list/detail select helpers; remove raw payload from list select; make unknown status visible as unsupported or fail closed on read.
  - Preserve: `FOLLOW_UP_LEAD_STATUSES`, URL-encoded detail hrefs, search/date filters, Vietnamese time labels, note/status history read models, and safe detail payload formatting.

- `src/pages/admin/leads/index.astro`
  - Current state: parses query params, calls filter options/list page, and renders `LeadFilters` + `LeadList`.
  - This story changes: usually minor, mostly for metric filter reflection or mobile copy.
  - Preserve: `requireRole(LEAD_ADMIN_ROLES)` before data reads and `queue` behavior where `status !== "all"` disables queue.

- `src/components/admin/leads/LeadList.astro`
  - Current state: desktop-style table with `min-w-[58rem]` inside horizontal overflow.
  - This story changes: add a mobile-friendly lead summary/list treatment for `<768px`, or an equivalent no-horizontal-scroll path for essential info and `Mở` action.
  - Preserve: desktop table density, empty states, pagination controls, `AdminStatusBadge`, and active filter text.

- `src/components/admin/leads/LeadDetail.astro`
  - Current state: original payload, note create/edit, status history, and mobile-first contact/status aside.
  - This story changes: touch-target/failure-state refinements only if current markup misses the AC.
  - Preserve: sanitized `tel:`, encoded `mailto:`, `LeadStatusUpdateForm`, `LeadNoteForm`, note edit ownership UI, and original payload read-only display.

- `src/components/admin/leads/LeadStatusUpdateForm.astro`
  - Current state: posts `actions.leads.updateLeadStatus`, includes `previousStatus`, preserves attempted select on failed target result, and uses inline messages.
  - This story changes: only if tests reveal mobile/touch/copy gaps.
  - Preserve: stale previous-status behavior from Story 6.3 review patch.

- `src/components/admin/leads/LeadNoteForm.astro`
  - Current state: posts create/update note actions, preserves failed body, and uses inline messages.
  - This story changes: only if tests reveal mobile/touch/failure gaps.
  - Preserve: long-body validation preservation and failed edit visibility from Story 6.4 review patch.

- `src/server/dashboard/dashboard.queries.ts`
  - Current state: role-scoped metrics/actions; Admin and Sales receive lead metrics; Sales quick actions are only lead actions; Editor receives content metrics/actions only.
  - This story changes: tighten contracts and tests; only modify code if metric/filter behavior or role scoping regresses.
  - Preserve: grouped lead-count query from Story 6.3 review patch and `canRenderDashboardHref()` allow-listing.

- `tests/e2e/admin-leads.spec.ts`, `tests/e2e/admin-dashboard.spec.ts`, `tests/e2e/admin-shell.spec.ts`
  - Current state: source/read-model/service tests cover lead list/detail/status/note/dashboard/shell behavior.
  - This story changes: add privacy, mobile, unsupported-status, failure-retention, and metric-filter assertions.
  - Preserve: all existing Story 6.1-6.4 tests.

### Suggested Read-Model Contract

Exact names may vary, but keep the split explicit enough that tests can assert list reads never include raw submission data.

```ts
type LeadListRow = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string;
  status: string;
  field: string | null;
  budget: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type LeadDetailRow = LeadListRow & {
  submittedPayload: unknown;
};
```

Recommended unknown-status behavior:

```ts
function getLeadStatusPresentation(status: string) {
  if (!(LEAD_STATUSES as readonly string[]).includes(status)) {
    return {
      label: "Trạng thái không hỗ trợ",
      variant: "danger" as const,
      unsupported: true,
    };
  }

  // canonical cases...
}
```

If introducing `unsupported`, keep mutation schema unchanged: direct mutation inputs must still accept only `LEAD_STATUSES`.

### Privacy Behavior Details

- List page may show only operational summary fields: id, name, phone, email, source, status label, field, budget, created time, detail href.
- Detail page may show original submitted payload only after the Admin/Sales role guard succeeds.
- Dashboard may show lead counts and lead links only to Admin/Sales. Editor should not even receive lead count values in the overview object.
- Action handlers should fail before service calls for unauthorized roles. Do not rely on hidden form controls or UI omission for security.
- No lead payload should be exposed in public pages, content admin surfaces, revision pages, media pages, sample/knowledge/pricing pages, or Editor-visible dashboard data.

### Mobile Behavior Details

- Mobile lead list should answer three questions without horizontal scrolling: who is the lead, how to contact them, and what status/action is next.
- Lead detail mobile order should remain: contact/status controls first, then notes/original payload/history.
- Use text labels for status, not just badge color.
- Use visible links/buttons for call/email/detail/status/note actions. `summary` controls are acceptable for note edit if they are keyboard reachable and have visible text.
- Do not optimize full content authoring for phone in this story; PSB mobile MVP scope is urgent lead/dashboard workflows.

### Source Requirements

- Epic 6 goal: Sales/Admin process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`]
- Story 6.5 requires Admin/Sales-only lead query/detail/mutation access, Sales mobile lead list/detail/status support, direct Vietnamese feedback, retryable failure preservation, and dashboard metric-to-filter behavior. [Source: `_bmad-output/planning-artifacts/epics.md#Story 6.5: Lead Privacy and Sales-Focused Mobile Support`]
- FR-21 requires Sales/Admin lead list filtering by status/source/field/budget/created time with name, phone, email, source, status and created time in list. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-21`]
- FR-22 requires Sales/Admin lead detail with full submitted form data, needs/goals and notes history; original submitted data must not be lost. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-22`]
- FR-23 requires canonical status updates and history; FR-24 requires note metadata and Sales-owner/Admin-any edit rules. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-23` and `#FR-24`]
- Role matrix allows Admin/Sales to view/update lead status/notes and denies Editor lead access. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`]
- NFR-2 requires lead data only visible to Admin and Sales; NFR-5 says mobile under 768px prioritizes lead/dashboard urgent workflows; NFR-7 requires failed saves to preserve dirty input and retry. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]

### Architecture Compliance

- Admin mutations use Astro Actions in `src/actions/*` with Zod validation, server-side role guards, and domain services. [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`]
- Lead management belongs under `src/pages/admin/leads`, `src/actions/leads.ts`, `src/server/leads`, `src/components/admin/leads`, and `src/db/schema/leads.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- UI components and Astro pages must not import Drizzle directly. Actions call services; services own writes/transactions. [Source: `_bmad-output/planning-artifacts/architecture.md#Service Boundaries`]
- Lead data must only be returned from Admin/Sales-approved query paths; public/draft/admin reads must stay separate. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]
- Database table/column names use snake_case; TypeScript/action payloads use camelCase. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]

### UX Guidance

- Admin UI should be dense, calm and operational; do not create hero/landing-page patterns inside `/admin`. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Brand & Style`]
- Every status must have a text label; do not communicate status by color alone. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Colors`]
- Voice should be direct Vietnamese operational copy, for example `Lead đã chuyển sang Đang tư vấn.` and `Bạn không có quyền xem Lead tư vấn.`. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Voice and Tone`]
- Touch viewport row actions must not depend on hover-only affordances, and touch targets should be at least 44px. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Interaction Primitives` and `#Accessibility Floor`]
- `<768px` mobile support is limited to dashboard read-only metrics, lead list/detail/status, and urgent checks; complex authoring may stay desktop-first. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Responsive & Platform`]
- Sales role UX should show Dashboard and Lead surfaces only, with no content publishing/media management actions. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Role and Permission Behavior`]

### Latest Technical Notes

- Astro Actions support `defineAction({ accept: "form", input, handler })` and page readback with `Astro.getActionResult()`. Keep existing form-action flow rather than adding an endpoint. Source: https://docs.astro.build/en/guides/actions/
- Astro middleware/route guards should keep protected admin access centralized and fail before rendering sensitive content. Source: https://docs.astro.build/en/guides/middleware/
- Playwright viewport emulation can set mobile viewport/device characteristics for regression tests around `<768px` layouts. Source: https://playwright.dev/docs/emulation
- Drizzle select projections should be explicit. Split list/detail projections rather than selecting raw JSON payloads for all lead reads. Source: https://orm.drizzle.team/docs/select

### Previous Story Intelligence

- Story 6.4 implemented lead note schemas, transactional services, actions, detail create/edit UI, ownership enforcement and focused tests.
- Story 6.4 review patches fixed long note body preservation, failed edit visibility through open `<details>`, and regression coverage. Preserve those.
- Story 6.4 verification passed: lead focused spec 16/16, `npm run check`, `npm run build`, dashboard focused spec 9 passed/4 skipped, and full Chromium suite 210 passed/38 skipped.
- Story 6.3 introduced `leads.updateLeadStatus`, stale `previousStatus` protection, transaction-only status writes, and grouped dashboard lead metric counts. Preserve those.
- Story 6.2 fixed mobile detail ordering, URL-encoded detail links, non-object payload rendering, sanitized phone hrefs and encoded email hrefs. Preserve those.
- Deferred lead-list hardening from Story 6.2 is now relevant to this story: remove raw `submittedPayload` from list reads and stop presenting unsupported statuses as `Mới`.

### Project Structure Notes

- New files usually not required.
- Expected updates:
  - `src/server/leads/leads.types.ts`
  - `src/server/leads/queries.ts`
  - `src/components/admin/leads/LeadList.astro`
  - `src/components/admin/leads/LeadDetail.astro` if touch/failure tests require it
  - `src/components/admin/leads/LeadStatusUpdateForm.astro` if touch/copy tests require it
  - `src/components/admin/leads/LeadNoteForm.astro` if touch/failure tests require it
  - `src/server/dashboard/dashboard.queries.ts` only if role/link contract gaps are found
  - `tests/e2e/admin-leads.spec.ts`
  - `tests/e2e/admin-dashboard.spec.ts`
  - `tests/e2e/admin-shell.spec.ts` if route/nav coverage needs tightening
- No DB migration expected.
- No git repository is available, so dev/review must use file inspection and story history instead of git diff.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 6.5: Lead Privacy and Sales-Focused Mobile Support`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`
- PRD lead requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-21`, `#FR-22`, `#FR-23`, `#FR-24`
- PRD role matrix and NFRs: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`, `#6. Cross-Cutting Non-Functional Requirements`
- Architecture actions/boundaries: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`, `#Service Boundaries`, `#Data Boundaries`
- UX behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md`
- Existing lead read/action/service files: `src/server/leads/queries.ts`, `src/actions/leads.ts`, `src/server/leads/service.ts`
- Existing lead UI files: `src/components/admin/leads/LeadList.astro`, `src/components/admin/leads/LeadDetail.astro`, `src/components/admin/leads/LeadStatusUpdateForm.astro`, `src/components/admin/leads/LeadNoteForm.astro`
- Existing dashboard files: `src/server/dashboard/dashboard.queries.ts`, `src/components/admin/dashboard/DashboardMetricCard.astro`, `src/components/admin/dashboard/DashboardQuickActions.astro`
- Focused specs: `tests/e2e/admin-leads.spec.ts`, `tests/e2e/admin-dashboard.spec.ts`, `tests/e2e/admin-shell.spec.ts`
- Previous story: `_bmad-output/implementation-artifacts/6-4-lead-notes.md`

## Change Log

- 2026-06-26: Created Story 6.5 context for lead privacy hardening, Sales mobile lead workflow, direct Vietnamese feedback, retry preservation and dashboard metric-filter contracts.
- 2026-06-26: Implemented Story 6.5 lead list/detail privacy split, unsupported status handling, mobile lead list, dashboard metric contracts and regression coverage.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` failed 4 expected tests for missing list/detail row split, raw payload list select, unsupported status fallback, and mobile list markers.
- GREEN focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 18/18.
- GREEN focused: `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9, skipped 4.
- Quality: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Focused role regression: `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` passed 4, skipped 4.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 212 tests, skipped 38.
- Code review patch verification: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 18/18; `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` passed 4, skipped 4; `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9, skipped 4; `npm run check`, `npm run build`, and full Chromium suite passed.

### Completion Notes List

- Ultimate context engine analysis completed - implementation followed Story 6.5 tasks and preserved prior Story 6.2-6.4 behavior.
- Split lead list and detail read projections so lead list reads no longer select raw `submittedPayload`, while detail still renders original submitted payload safely.
- Added explicit unsupported persisted status presentation (`Trạng thái không hỗ trợ`) and prevented detail status mutation when read data has drifted outside canonical statuses.
- Added a mobile lead list layout with visible contact/status/detail actions and preserved the desktop data table for larger viewports.
- Applied code review patches for mobile contact touch targets, safer dial links, source wrapping, stricter list/detail fixtures, retryable note failure coverage, and direct detail-route denial coverage.
- Tightened dashboard tests for Sales metric-to-filter URLs and content-action exclusion.
- Verified focused lead/dashboard/shell specs, `astro check`, production build and full Chromium regression suite.

### File List

- `_bmad-output/implementation-artifacts/6-5-lead-privacy-and-sales-focused-mobile-support.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/server/leads/leads.types.ts`
- `src/server/leads/queries.ts`
- `src/components/admin/leads/LeadList.astro`
- `src/components/admin/leads/LeadDetail.astro`
- `tests/e2e/admin-leads.spec.ts`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-shell.spec.ts`
