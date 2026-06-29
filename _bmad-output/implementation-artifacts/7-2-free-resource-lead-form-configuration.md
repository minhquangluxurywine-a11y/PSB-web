---
baseline_commit: NO_VCS
---

# Story 7.2: Free Resource Lead Form Configuration

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn cấu hình form thu Lead cho từng tài liệu miễn phí,  
để lượt tải tài liệu tạo Lead có nguồn tài liệu rõ ràng cho Sales/Admin xử lý.

## Acceptance Criteria

1. Given một Free Resource tồn tại, when Admin/Editor cấu hình lead form, then họ có thể chọn schema form được hỗ trợ trong MVP-2, thấy rõ các trường Lead bắt buộc và lưu cấu hình đó cùng draft.
2. Given visitor submit form của một Free Resource đang visible/published, when form thành công, then một Lead được tạo với source trỏ tới resource, public UI chỉ hiển thị link tải sau khi Lead tạo thành công, và không render direct PDF download link trước submit.
3. Given form config còn thiếu, when Admin/Editor publish resource form, then publish bị chặn, missing configuration hiển thị rõ tại field/publish blocker và public snapshot không bị ghi mới.
4. Given notification/export vẫn deferred, when resource leads được tạo, then Dashboard và Lead Management vẫn là bề mặt xử lý chính; không thêm email/Zalo/CSV/export/notification integration ngoài phạm vi.
5. Given Sales xem Lead từ tài liệu, when lọc theo source, then Lead có nguồn tài liệu có thể tìm được trong Lead Management mà không lộ Free Resource management controls cho Sales.

## Tasks / Subtasks

- [x] Extend Free Resource model with lead form configuration (AC: 1, 3)
  - [x] Add a Drizzle migration that extends both `free_resources` and `published_free_resources` with lead form configuration columns.
  - [x] Recommended minimum columns: `lead_form_schema`, `lead_form_title`, `lead_form_description`, `lead_form_submit_label`, and `lead_form_privacy_note`.
  - [x] Keep database names snake_case and TypeScript fields camelCase.
  - [x] Define one supported MVP-2 schema, for example `basic_free_resource_lead`; do not add a dynamic form builder.
  - [x] New draft defaults may prefill the supported schema and sensible Vietnamese copy, but publish validation must still fail if required config is blank or missing on old rows.
  - [x] Extend revision snapshots so `draft_saved`, `published`, and `hidden` records include lead form config fields when present.

- [x] Update Free Resource domain types, schemas, queries and publish service (AC: 1, 3)
  - [x] Extend `FreeResourceDraftValues`, draft/published row types, `FreeResourceListItem`, `PublicFreeResource` or a new public-safe resource model with lead form config.
  - [x] Add lead form validation in `src/server/free-resources/schemas.ts`: schema enum, title max 120, description/privacy max 600, submit label max 80, and trimmed string normalization consistent with existing fields.
  - [x] Save draft may keep incomplete work, but it must preserve submitted values and reject invalid overlong config fields with field-level errors.
  - [x] Publish validation must block missing `name`, `description`, `fileRef`, and required lead form config.
  - [x] Publish blockers should point to stable field targets such as `#free-resource-{id}-leadFormSchema` and say which public surface/download flow is affected.
  - [x] Keep the existing advisory lock/write service pattern and do not move Drizzle writes into Astro pages or UI components.

- [x] Build admin lead form configuration UI (AC: 1, 3)
  - [x] Update `/admin/free-resources` submitted-value reconstruction to include the lead form fields on validation failure.
  - [x] Update `FreeResourceForm.astro` or a small child component to show a compact "Lead form" section below document fields.
  - [x] Use a select or read-only segmented choice for the single supported schema `basic_free_resource_lead`; show required fields as visible text: `fullName` and `phone`.
  - [x] Show optional fields as visible text: `email`, `field`, `budget`, and `goal`/message if implemented.
  - [x] Show field-adjacent errors beside config fields; do not rely on toast-only feedback or hover-only controls.
  - [x] Keep Admin/Editor management guarded by `CONTENT_ADMIN_ROLES`; Sales must not receive Free Resource admin forms, actions, or nav entries.

- [x] Add public Free Resource Lead submission service (AC: 2, 4, 5)
  - [x] Add a Lead submission schema under `src/server/leads/schemas.ts` or a dedicated free-resource lead module.
  - [x] Required visitor fields: `resourceId`, `fullName`, and `phone`. Optional fields: `email`, `field`, `budget`, and `goal`/message.
  - [x] Add a service such as `createFreeResourceLead(input, options)` that validates the target against the published visible configured resource snapshot before inserting a Lead.
  - [x] Insert into existing `leads` table with `status` defaulting to `new`, `source` using the stable format `free-resource:<resourceId>`, and `submittedPayload` containing resource id, resource name, resource file reference, schema id, and normalized submitted form values.
  - [x] Return the download URL only after the Lead insert succeeds; invalid/hidden/unconfigured resources must return a safe public error and insert no Lead.
  - [x] Do not add notification, export, email, webhook, CRM, or automation side effects in this story.

- [x] Add a public Astro Action and wire `/kien-thuc` download gating (AC: 2, 4)
  - [x] Prefer a separate public action namespace, for example `actions.freeResourceLeads.submitFreeResourceLead`, rather than mixing unauthenticated visitor writes into the guarded admin `freeResources` action file.
  - [x] Use `defineAction({ accept: "form", input, handler })` and Zod validation; this action is intentionally public but must not expose Lead reads or admin data.
  - [x] Export the new action from `src/actions/index.ts`.
  - [x] Replace the current direct `<a href={item.fileRef}>` rendering in `src/pages/kien-thuc.astro` with a form/card component that posts `resourceId`.
  - [x] Do not include `fileRef` in hidden inputs or pre-submit public markup. The visible download link/button should be rendered only from the action success result for the matching resource.
  - [x] If multiple resources render on the page, success/error state must attach to the submitted resource instead of all cards.
  - [x] Do not reuse `ContactForm.astro` as the persistence layer unless it is refactored to post the new action; the current component is display-only and uses `type="button"`.

- [x] Preserve Lead Management and Sales boundaries (AC: 4, 5)
  - [x] Confirm existing `getLeadAdminListPage({ source })` can filter exact `free-resource:<resourceId>` sources.
  - [x] Confirm `getLeadFilterOptions()` surfaces the new source values once Lead rows exist.
  - [x] Ensure Lead list still omits raw `submittedPayload`; Lead detail may show resource metadata through the existing original-payload display.
  - [x] Sales may view/filter resource-origin Leads through `/admin/leads`; Sales must still fail `canAccessAdminRoute("sales", "/admin/free-resources")`.
  - [x] Dashboard Lead metrics should count resource-origin Leads automatically through existing Lead status queries; do not create a separate Free Resource notification/export surface.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-free-resources.spec.ts` for schema/migration/config fields, save draft preservation, publish blockers, and revision snapshots.
  - [x] Add or extend Lead tests proving `createFreeResourceLead` inserts `source: "free-resource:<resourceId>"`, stores resource metadata in `submittedPayload`, returns the download URL only after success, and inserts nothing for hidden/unconfigured resources.
  - [x] Add source-contract tests proving `/kien-thuc` imports the public helper/action component, no longer renders direct `href={item.fileRef}` before submit, and does not place `fileRef` in a hidden field.
  - [x] Add action tests proving the public submit action does not use `CONTENT_ADMIN_ROLES`/`LEAD_ADMIN_ROLES` while admin Free Resource actions remain role guarded.
  - [x] Add Lead Management tests proving source filtering finds `free-resource:<resourceId>` Leads and list rows still do not expose raw `submittedPayload`.
  - [x] Run `npm run db:generate`, `npm run check`, `npm run build`, focused specs for Free Resource/Lead/Shell/Dashboard, and the full Chromium suite before review.

### Review Findings

- [x] [Review][Patch] Public lead submit needs MVP light abuse controls [src/actions/free-resource-leads.ts:7] -- resolved decision: add a simple honeypot field plus practical duplicate-submit mitigation.
- [x] [Review][Patch] Public lead target trusts persisted `fileRef` without revalidating the media whitelist [src/server/free-resources/public.ts:28]
- [x] [Review][Patch] Hidden/unconfigured submitted resource can drop the safe public error from the response [src/pages/kien-thuc.astro:84]
- [x] [Review][Patch] Optional public lead fields do not render field-level validation errors [src/components/FreeResourceLeadForm.astro:134]
- [x] [Review][Patch] Public submit response exposes the new Lead ID [src/server/leads/leads.types.ts:193]
- [x] [Review][Patch] Lead Management test coverage does not prove filtering by `free-resource:<resourceId>` [tests/e2e/admin-leads.spec.ts:719]

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); rely on file inspection, story history and test output instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`.
- No `project-context.md` exists in this workspace at story creation time.
- Story 7.1 is done. It created Free Resource draft/published tables, admin actions/UI, public helper, revision support, and wired `/kien-thuc` to `getPublishedFreeResources()`.
- Current public Free Resource section still renders direct PDF anchors from `item.fileRef`; this story must replace that behavior with lead capture before download.
- Current `ContactForm.astro` is a static display form with a `type="button"` submit control; it does not create Leads.

### Existing Files To Update

- `src/db/schema/free-resources.ts`
  - Current state: draft/published tables share `id`, `name`, `description`, `fileRef`, and `visibility`; no lead form config fields.
  - This story changes: add lead form config columns to both draft and published snapshots.
  - Preserve: soft visibility lifecycle, published snapshot table, visibility checks and timestamp indexes.

- `src/server/free-resources/free-resources.types.ts`
  - Current state: `FreeResourceDraftValues` and `PublicFreeResource` contain only document fields.
  - This story changes: add lead form value/config/read models and publish blockers for config fields.
  - Preserve: result shapes for save/publish/hide and revision type aliases.

- `src/server/free-resources/schemas.ts`
  - Current state: validates document fields and PDF reference.
  - This story changes: validate lead form schema/copy fields and export constants/helpers for supported form schema.
  - Preserve: PDF validation helpers and visibility schema behavior.

- `src/server/free-resources/service.ts`
  - Current state: saves drafts, blocks publish on missing document fields, writes published snapshot, hides public snapshot and records revisions.
  - This story changes: persist lead form config, include it in snapshots, and block publish when config is incomplete.
  - Preserve: advisory lock, retryable result style, server-generated ids, missing-id protection and revision recording inside services.

- `src/server/free-resources/public.ts`
  - Current state: returns visible published resources including `fileRef`.
  - This story changes: return public form config needed to render the card; avoid exposing `fileRef` in the pre-submit page model if practical, or at minimum ensure `/kien-thuc` does not render direct download markup before a successful Lead action.
  - Preserve: no static fallback and only `published_free_resources.visibility === "visible"` rows.

- `src/actions/free-resources.ts`
  - Current state: all actions are guarded by `CONTENT_ADMIN_ROLES`.
  - This story changes: admin actions accept config fields. Do not add unauthenticated visitor submit to this guarded action namespace unless the guard separation remains obvious.
  - Preserve: guard-before-service ordering.

- `src/actions/index.ts`
  - Current state: exports `freeResources` and `leads`.
  - This story changes: export the new public submit action namespace if created.

- `src/pages/admin/free-resources/index.astro`
  - Current state: reconstructs submitted document values only.
  - This story changes: reconstruct config values so failed validation keeps dirty form state.

- `src/components/admin/free-resources/FreeResourceForm.astro`
  - Current state: document fields and visibility only.
  - This story changes: add lead form config controls and required-field summary.

- `src/components/admin/free-resources/FreeResourcePublishPanel.astro`
  - Current state: shows publish/hide feedback and blockers.
  - This story changes: ensure blockers for lead form config are listed clearly and link to stable targets.

- `src/pages/kien-thuc.astro`
  - Current state: maps `publishedFreeResources` to direct PDF anchors.
  - This story changes: render lead capture forms/cards and success download link after public action result.

- `src/server/leads/schemas.ts` and `src/server/leads/service.ts`
  - Current state: only admin Lead note/status mutations exist.
  - This story changes: add public Free Resource Lead submission validation/service without broadening Lead read access.

- `tests/e2e/admin-free-resources.spec.ts`, `tests/e2e/admin-leads.spec.ts`, `tests/e2e/admin-shell.spec.ts`, `tests/e2e/admin-dashboard.spec.ts`
  - Current state: already cover Free Resource management, Lead privacy/list/detail, role nav and dashboard metrics.
  - This story changes: add focused coverage for form config, public submit, source filtering and Sales boundary.

### Supported Lead Form Schema

Use a fixed MVP-2 schema instead of a form builder:

```ts
export const FREE_RESOURCE_LEAD_FORM_SCHEMA = "basic_free_resource_lead";

export const FREE_RESOURCE_LEAD_FORM_REQUIRED_FIELDS = [
  "fullName",
  "phone",
] as const;

export const FREE_RESOURCE_LEAD_FORM_OPTIONAL_FIELDS = [
  "email",
  "field",
  "budget",
  "goal",
] as const;
```

- `fullName`: required, max 120.
- `phone`: required, max 40.
- `email`: optional, max 160 and email-shaped when non-blank.
- `field`: optional, max 120.
- `budget`: optional, max 120.
- `goal`: optional, max 1000.
- The public action should normalize blank optional values to `null` or omit them consistently in `submittedPayload`.

### Lead Source Contract

- Use `free-resource:<resourceId>` as the canonical Lead source string.
- Do not use resource name as the source because names can change and duplicate.
- Store human-readable resource metadata in `submittedPayload`, for example:

```ts
{
  sourceType: "free_resource",
  freeResourceId: "resource-seo",
  freeResourceName: "SEO checklist",
  freeResourceFileRef: "/assets/media/seo-checklist.pdf",
  leadFormSchema: "basic_free_resource_lead",
  fullName: "Nguyen Van A",
  phone: "0353668823",
  email: "a@example.com",
  field: "BDS",
  budget: "10 - 20 trieu",
  goal: "Toi muon audit website."
}
```

### Public Flow Details

- The public page may show resource name, description, form title/description and required fields before submit.
- The public page must not offer a clickable PDF download before the Lead insert succeeds.
- The action success result should include enough data to render a download link for only the submitted resource, for example `{ resourceId, resourceName, downloadUrl }`.
- If the resource becomes hidden between page render and submit, return a safe error such as `Tài liệu này hiện không khả dụng.` and do not create a Lead.
- Public submit does not require login, but it must never expose Lead list/detail data, admin resource rows, revision data or user data.

### Source Requirements

- Epic 7 expands admin into deferred growth CMS surfaces including Free Resource lead magnets when MVP-2 is promoted. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 7: Deferred Growth CMS & Recovery Extensions`]
- Story 7.2 requires Admin/Editor to attach a lead form to a Free Resource so downloads generate trackable Leads. [Source: `_bmad-output/planning-artifacts/epics.md#Story 7.2: Free Resource Lead Form Configuration`]
- FR-20 says Admin/Editor can configure a lead form for each Free Resource, v1 uses the same basic schema for every document, and Lead from Free Resource records source document. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-20`]
- FR-21 requires Sales/Admin Lead list filtering by source and other operational fields. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-21`]
- FR-22 requires Lead detail to preserve original submitted data. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-22`]
- Role matrix allows Admin/Editor to manage Free Resource and Admin/Sales to view/process Leads; Sales must not manage Free Resources. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`]
- NFR-2 protects Lead data; NFR-6 requires validation before save and field-adjacent errors; NFR-7 requires failed saves to preserve dirty state and retryable copy. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]

### Architecture Compliance

- Admin mutations use Astro Actions in `src/actions/*` with Zod validation, server-side role guards and domain services. Public visitor mutation may also use Astro Actions, but must remain write-only and safe. [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`]
- Domain code should follow `src/server/{domain}/{queries,schemas,service}.ts`; Drizzle schema belongs under `src/db/schema`; actions belong under `src/actions`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- UI pages/components must not import Drizzle directly. Actions call services; services own writes, transactions and revision records. [Source: `_bmad-output/planning-artifacts/architecture.md#Service Boundaries`]
- Public and admin reads must stay separate. Public routes should read only published visible content and should not expose draft/admin data. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]
- Database table/column names use snake_case while TypeScript/action payloads use camelCase. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Boundaries`]

### UX Guidance

- Admin UI should stay calm, dense and operational; do not add marketing hero/card-heavy layouts inside `/admin`. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Brand & Style`]
- Errors should appear near the field, preserve submitted input and keep the user in context. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Error and Empty States`]
- Status and blockers should use visible text labels, not color alone. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Interaction Primitives`]
- Sales role UX should show Dashboard and Lead surfaces only, with no content publishing or Free Resource management controls. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Role and Permission Behavior`]
- Public form copy should be direct Vietnamese operational copy; avoid verbose explanation text inside the app.

### Latest Technical Notes

- Astro Actions support `defineAction({ accept: "form", input, handler })`, form POST usage, and page readback through `Astro.getActionResult()`. Keep this flow instead of adding a new REST endpoint. Source: https://docs.astro.build/en/guides/actions/
- Drizzle supports PostgreSQL inserts and `onConflictDoUpdate()` for upsert behavior; existing Free Resource publish services already use this pattern. Source: https://orm.drizzle.team/docs/insert
- Zod 4 remains the validation boundary for untrusted form inputs; use existing `z.preprocess`, trimmed strings, enums and inferred types consistently. Source: https://zod.dev/api

### Previous Story Intelligence

- Story 7.1 added Free Resource management and explicitly deferred lead capture, gated downloads, source tracking and form configuration to Story 7.2.
- Story 7.1 review patched `/kien-thuc` to use `getPublishedFreeResources().items` and removed static fallback resources. Preserve that no-fallback behavior.
- Story 7.1 public helper returns only visible published resources, ordered by newest `publishedAt` then id.
- Story 7.1 currently exposes `fileRef` to the public card because downloads were direct; this story should move download URL disclosure to the successful Lead submission result.
- Story 6.5 split Lead list/detail read models so Lead list does not select `submittedPayload`; preserve that privacy boundary.
- Story 6.1-6.5 already established Lead source filtering, Dashboard metrics, Sales mobile Lead list/detail access and Admin/Sales-only Lead routes.
- Recent stories rely on source-contract Playwright tests that inspect files as well as service tests with lightweight mock clients. Follow that local testing style.

### Project Structure Notes

- Expected new files:
  - `src/actions/free-resource-leads.ts` or equivalent public action namespace
  - `src/components/FreeResourceLeadForm.astro` or equivalent public form/card component
  - optionally `src/server/free-resources/lead-form.ts` or `src/server/leads/free-resource-leads.ts` if keeping the submit service separate improves boundaries
- Expected updates:
  - `src/db/schema/free-resources.ts`
  - `src/db/schema/index.ts` only if generated metadata requires no manual change; schema export already exists from Story 7.1
  - `src/server/free-resources/free-resources.types.ts`
  - `src/server/free-resources/schemas.ts`
  - `src/server/free-resources/queries.ts`
  - `src/server/free-resources/service.ts`
  - `src/server/free-resources/public.ts`
  - `src/actions/free-resources.ts`
  - `src/actions/index.ts`
  - `src/pages/admin/free-resources/index.astro`
  - `src/components/admin/free-resources/FreeResourceForm.astro`
  - `src/components/admin/free-resources/FreeResourcePublishPanel.astro`
  - `src/pages/kien-thuc.astro`
  - `src/server/leads/schemas.ts`
  - `src/server/leads/service.ts`
  - `tests/e2e/admin-free-resources.spec.ts`
  - `tests/e2e/admin-leads.spec.ts`
  - `tests/e2e/admin-shell.spec.ts`
  - `tests/e2e/admin-dashboard.spec.ts` if metric/source regression coverage needs tightening
  - generated Drizzle migration files under `drizzle/`
- Do not add React islands, a client-side store, TanStack Query, a REST endpoint, upload library, dynamic form builder, notification worker, export pipeline or CRM integration.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 7.2: Free Resource Lead Form Configuration`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 7: Deferred Growth CMS & Recovery Extensions`
- PRD Free Resource/Lead requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-20`, `#FR-21`, `#FR-22`
- PRD role matrix and NFRs: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`, `#6. Cross-Cutting Non-Functional Requirements`
- Architecture actions/boundaries: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`, `#Service Boundaries`, `#Data Boundaries`
- UX behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md`
- Previous story: `_bmad-output/implementation-artifacts/7-1-free-resource-management.md`
- Existing Free Resource files: `src/db/schema/free-resources.ts`, `src/server/free-resources/*`, `src/actions/free-resources.ts`, `src/pages/admin/free-resources/index.astro`, `src/components/admin/free-resources/*`, `src/pages/kien-thuc.astro`
- Existing Lead files: `src/db/schema/leads.ts`, `src/server/leads/*`, `src/actions/leads.ts`, `src/pages/admin/leads/index.astro`, `src/components/admin/leads/*`
- Focused specs: `tests/e2e/admin-free-resources.spec.ts`, `tests/e2e/admin-leads.spec.ts`, `tests/e2e/admin-shell.spec.ts`, `tests/e2e/admin-dashboard.spec.ts`

## Change Log

- 2026-06-27: Created Story 7.2 context for Free Resource lead form configuration, gated public download, Lead source tracking, publish blockers and Sales Lead Management filtering.
- 2026-06-27: Implemented Story 7.2 Free Resource lead form configuration, gated public download action, resource-origin Lead creation and regression coverage.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Implementation Plan

- Add Free Resource lead form config columns and migration, then extend draft/published read/write models and revision snapshots.
- Keep admin configuration under existing `CONTENT_ADMIN_ROLES` Free Resource actions while adding a separate unauthenticated public action namespace for visitor submissions.
- Create Leads with stable source `free-resource:<resourceId>` and resource metadata in `submittedPayload`; return the PDF URL only from successful submit result.
- Replace `/kien-thuc` direct PDF anchors with a public form component that never puts `fileRef` in pre-submit markup.

### Debug Log References

- RED focused: `npx playwright test tests/e2e/admin-free-resources.spec.ts --project=chromium --reporter=line` failed because `FREE_RESOURCE_LEAD_FORM_SCHEMA` did not exist.
- RED focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` failed because `createFreeResourceLead` did not exist.
- Migration: `npm run db:generate` initially failed because `DATABASE_URL` was not set; reran with a local placeholder URL for offline Drizzle generation and created `0023_small_norman_osborn.sql`.
- GREEN focused: `npx playwright test tests/e2e/admin-free-resources.spec.ts --project=chromium --reporter=line` passed 13/13.
- GREEN focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 21/21.
- Focused role shell: `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` passed 4, skipped 4.
- Focused dashboard: `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed 9, skipped 4.
- Quality: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 228 tests, skipped 38.

### Completion Notes List

- Added Free Resource lead form config columns to draft and published snapshot tables with schema constraints and Drizzle migration.
- Extended Free Resource save/publish/hide services, public helper, admin query model and revision snapshots to carry lead form config.
- Added publish blockers for missing/unsupported lead form schema, missing title, missing submit label and missing privacy note.
- Added admin lead form configuration controls with visible required fields `fullName` and `phone`, optional fields `email`, `field`, `budget`, `goal`, and field-adjacent errors.
- Added public `freeResourceLeads.submitFreeResourceLead` Astro Action and `createFreeResourceLead()` service that validates visible configured published resources before inserting Leads.
- Created resource-origin Leads with source `free-resource:<resourceId>` and preserved resource/form metadata in `submittedPayload`.
- Replaced direct `/kien-thuc` PDF links with `FreeResourceLeadForm`; download URL is rendered only after successful Lead creation.
- Kept Sales restricted to Dashboard and Lead Management surfaces; no Free Resource management, notification, export or automation integration was introduced.

### File List

- `_bmad-output/implementation-artifacts/7-2-free-resource-lead-form-configuration.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0023_small_norman_osborn.sql`
- `drizzle/meta/0023_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/free-resource-leads.ts`
- `src/actions/index.ts`
- `src/components/FreeResourceLeadForm.astro`
- `src/components/admin/free-resources/FreeResourceForm.astro`
- `src/db/schema/free-resources.ts`
- `src/pages/admin/free-resources/index.astro`
- `src/pages/kien-thuc.astro`
- `src/server/free-resources/free-resources.types.ts`
- `src/server/free-resources/public.ts`
- `src/server/free-resources/queries.ts`
- `src/server/free-resources/schemas.ts`
- `src/server/free-resources/service.ts`
- `src/server/leads/leads.types.ts`
- `src/server/leads/schemas.ts`
- `src/server/leads/service.ts`
- `tests/e2e/admin-free-resources.spec.ts`
- `tests/e2e/admin-leads.spec.ts`
