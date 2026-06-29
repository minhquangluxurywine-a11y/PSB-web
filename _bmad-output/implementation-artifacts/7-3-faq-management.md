---
baseline_commit: NO_VCS
---

# Story 7.3: FAQ Management

Status: done

## Story

La Admin hoac Editor,
toi muon quan ly cac cau hoi FAQ tai su dung duoc,
de cac cau hoi/tra loi pho bien co the hien thi dung thu tu tren cac trang public duoc cau hinh.

## Acceptance Criteria

1. Admin/Editor co the tao va sua FAQ voi cac truong bat buoc: cau hoi, cau tra loi, thu tu hien thi, trang hien thi, va trang thai hien/hidden; mot FAQ co the duoc gan vao mot hoac nhieu trang public duoc ho tro.
2. Khi thieu cau hoi, cau tra loi, trang hien thi, hoac thu tu khong hop le, save/publish bi chan, hien loi gan dung truong, va giu lai noi dung nguoi dung vua nhap.
3. FAQ hidden hoac chua publish khong xuat hien tren public pages; layout public van hop le, khong co khoang trong/accordion rong gay loi hien thi.
4. Khi doi thu tu FAQ, public display theo dung thu tu duoc cau hinh, voi tie-breaker on dinh; dieu khien thu tu dung numeric input hoac up/down control, khong phu thuoc drag-only.
5. Vi Epic 7 da duoc promote vao luong MVP-2, FAQ Management route duoc enable trong admin nav cho Admin/Editor; Sales khong thay nav item va bi chan khi direct-open route/action.
6. Moi thay doi quan trong cua FAQ (save, publish, hide/unhide, order/page placement change) ghi revision audit voi entity type `faq`, user, timestamp, va snapshot du lieu can thiet de review sau nay.

## Tasks / Subtasks

- [x] Add FAQ persistence model and migration
  - [x] Tao Drizzle schema moi trong `src/db/schema/faqs.ts` va export tu `src/db/schema/index.ts`.
  - [x] Tao bang draft/admin `faqs` gom id, question, answer, visibility/status, display_order, created/updated/published metadata, updated_by_user_id, published_by_user_id.
  - [x] Tao bang `faq_page_placements` de gan mot FAQ vao nhieu page slug; enforce unique `(faq_id, page_slug)`.
  - [x] Tao bang public snapshot `published_faqs` va `published_faq_page_placements` de public pages chi doc noi dung da publish.
  - [x] Dung convention schema hien co: plural snake_case table names, snake_case columns, `idx_{table}_{columns}` indexes, timestamps theo pattern dang co.
  - [x] Generate migration bang Drizzle Kit va commit migration file trong thu muc migrations hien co.

- [x] Add FAQ domain module
  - [x] Tao `src/server/faqs/faqs.types.ts`, `schemas.ts`, `queries.ts`, `service.ts`, va `public.ts`.
  - [x] Zod schema validate: question required/max length, answer required/max length, displayOrder la integer trong range hop ly, pageSlugs non-empty/unique/supported, visibility/status thuoc enum duoc phep.
  - [x] Supported public page slugs cho story nay: `home`, `giai-phap`, `lien-he`; chi mo them `kien-thuc` neu current page/section support FAQ ro rang trong codebase.
  - [x] Service save/publish/hide/order chay trong transaction, dung advisory lock rieng cho FAQ (vi du `psb-faqs`) de tranh race condition khi update order/snapshot.
  - [x] Publish copy draft FAQ va placements sang published snapshot; public query khong doc truc tiep draft table.
  - [x] Hide/unhide update draft state va public snapshot sao cho hidden FAQ khong duoc public helper tra ve.
  - [x] Revision helper ghi snapshot truoc/sau cho `faq` khi save, publish, hide/unhide, va thay doi order/page placement.

- [x] Add Astro Actions
  - [x] Tao `src/actions/faqs.ts` va export trong `src/actions/index.ts`.
  - [x] Actions can co role guard `CONTENT_ADMIN_ROLES`, khong cho Sales.
  - [x] Actions tra ve field errors gan dung field va submitted values de admin form render lai noi dung vua nhap.
  - [x] Actions gom toi thieu: save draft/update, publish, hide/unhide hoac set visibility, delete/archive neu codebase pattern yeu cau soft delete.

- [x] Build admin FAQ route and UI
  - [x] Tao `/admin/faqs` route voi `src/pages/admin/faqs/index.astro`, server-rendered theo pattern cac admin content routes hien co.
  - [x] Dung existing admin components/style tokens: `AdminPageHeader`, `AdminPanel`, `AdminStatusBadge`, `AdminInlineMessage`, `AdminEmptyState` neu phu hop.
  - [x] Tao components trong `src/components/admin/faqs/` cho form/list/publish controls neu can.
  - [x] UI cho phep Admin/Editor tao moi, sua FAQ hien co, chon nhieu page placements, dat numeric display order, toggle hidden/visible, publish.
  - [x] Validation errors hien gan field; after failed submit, question/answer/page/order values van duoc giu lai.
  - [x] Empty state giai thich ngan gon khi chua co FAQ nao; khong dung marketing hero/card qua lon trong admin surface.
  - [x] Khong them React/RHF/TanStack neu package hien tai chua co; follow existing Astro Actions + server-rendered form pattern.

- [x] Enable navigation and permissions
  - [x] Them FAQ nav item trong `src/server/auth/permissions.ts` cho Admin/Editor.
  - [x] Dam bao Sales khong thay FAQ nav item va direct route/action bi redirect/403 theo pattern hien co.
  - [x] FAQ nav item phai active/usable, khong phai disabled dead-end, vi story nay promote MVP-2 FAQ management.

- [x] Integrate FAQ with public pages
  - [x] Implement `getPublishedFaqsForPage(pageSlug)` trong `src/server/faqs/public.ts`.
  - [x] Update `src/pages/index.astro`, `src/pages/giai-phap.astro`, va `src/pages/lien-he.astro` de lay FAQ tu public helper.
  - [x] Neu chua co published FAQ snapshot cho page, co the giu fallback hien co tu Page Content/static content de khong lam trong trang dang song.
  - [x] Khi da co published snapshot cho page, chi hien FAQ visible trong snapshot; khong merge fallback static lam hidden FAQ van con xuat hien.
  - [x] Render FAQ section chi khi section duoc enable va co item de hien thi; neu khong co item thi layout public van sach, khong accordion rong.
  - [x] Public helper tra ve shape phu hop voi `FaqAccordion.astro` va khong expose admin-only fields.

- [x] Wire revisions UI
  - [x] Them `faq` vao `REVISION_ENTITY_TYPES` va content revision filters/labels.
  - [x] Update `src/pages/admin/revisions.astro` va test lien quan de FAQ revision co the xem/filter duoc.

- [x] Tests and verification
  - [x] Them focused tests cho FAQ admin route/action/public helper, uu tien source-contract + service tests theo pattern hien co.
  - [x] Test Admin/Editor access duoc FAQ nav/route/action; Sales khong thay nav va bi chan direct route/action.
  - [x] Test validation thieu question/answer/page/order hien field errors va preserve submitted values.
  - [x] Test publish tao public snapshot; hidden/unpublished FAQ khong duoc public helper tra ve.
  - [x] Test page placement: FAQ gan `home` khong leak sang `giai-phap`/`lien-he`.
  - [x] Test ordering public theo display_order asc va tie-breaker on dinh.
  - [x] Update admin shell tests de FAQ nav xuat hien cho Admin/Editor va khong xuat hien cho Sales.
  - [x] Run `npm run check`.
  - [x] Run `npm run build`.
  - [x] Run focused FAQ/admin shell/public tests.
  - [x] Run full Chromium regression neu thoi gian cho phep.

### Review Findings

- [x] [Review][Patch] Blank display order is accepted as 0 and invalid order text is not preserved [src/server/faqs/schemas.ts:54]
- [x] [Review][Patch] Removing the last published placement for a page can resurrect static fallback FAQs [src/server/faqs/public.ts:95]

## Dev Notes

### Source Requirements

- Epic source: `_bmad-output/planning-artifacts/epics.md`, Story 7.3 "FAQ Management".
- PRD source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`, FR-25 and section "FAQ, Team, Timeline Management".
- Architecture source: `_bmad-output/planning-artifacts/architecture.md`, implementation conventions for Drizzle schema, Astro Actions, service boundaries, admin/public data boundaries.
- UX source: `_bmad-output/planning-artifacts/ux/EXPERIENCE.md` and `DESIGN.md`, especially MVP-2 nav handling, validation states, ordering controls, and admin visual density.

### Current Code Context

- Current public FAQ is static/Page Content based:
  - `src/data/content.ts` exports static `faqs`.
  - `src/components/FaqAccordion.astro` accepts `{ question, answer }` items.
  - `src/pages/index.astro`, `src/pages/giai-phap.astro`, and `src/pages/lien-he.astro` render FAQ sections today.
  - `src/server/content/page-sections.ts` contains current fixed FAQ section items.
- Current admin/domain patterns to reuse:
  - Free Resource admin route and service are the closest MVP-2 content pattern: `src/pages/admin/free-resources/index.astro`, `src/server/free-resources/*`, `src/actions/free-resources.ts`, and `src/components/admin/free-resources/*`.
  - Admin nav/permissions live in `src/server/auth/permissions.ts`.
  - Revision entity types live in `src/server/revisions/revisions.types.ts`.
- Actual package stack uses Astro, Drizzle ORM, Zod, Better Auth, Tailwind, and lucide. Do not introduce React form libraries unless the repository already adds them separately.
- Repository currently has no `.git` directory available in this workspace, so baseline is recorded as `NO_VCS`.
- No `project-context.md`, `CLAUDE.md`, or memory file was found in this workspace during story creation.

### Implementation Guidance

- Keep public reads separated from admin draft reads. Public pages should call `getPublishedFaqsForPage(pageSlug)` and should not know draft/admin persistence details.
- Prefer a published snapshot model over exposing draft rows publicly. This matches prior content workflows and prevents accidental public leaks.
- Preserve current public FAQ fallback only before a page has any published FAQ snapshot. Once a page has published FAQ records, the admin-configured published/hidden state must be authoritative.
- Use soft states (`draft`, `visible/published`, `hidden`, optionally `archived`) rather than hard deleting as the primary admin flow.
- Page placement should be controlled by fixed known public page slugs, not arbitrary URLs.
- Ordering must be accessible and deterministic: numeric input or explicit up/down buttons, keyboard reachable, and tested. Do not rely on drag/drop as the only control.
- Keep form validation field-adjacent and preserve submitted values after failed actions.
- Use existing admin visual grammar: dense controls, restrained panels, 8px-or-less radius, clear status badges, and no marketing-style hero section inside admin.

### Latest Technical Notes

- Astro Actions docs confirm `defineAction`, form submissions, and `Astro.getActionResult()` patterns; follow the repo's existing Actions usage: https://docs.astro.build/en/guides/actions/
- Drizzle insert/upsert docs cover insert and conflict handling if needed for snapshot tables: https://orm.drizzle.team/docs/insert
- Zod API docs cover object/string/enum validation patterns; keep schemas typed and shared by actions/services where useful: https://zod.dev/api

### Previous Story Intelligence

- Story 7.2 review found that public helpers should not expose internal data unnecessarily and must revalidate persisted references before public rendering. Apply that lesson to FAQ page placement and published helper output.
- Recent admin content stories used source-contract tests to catch missing nav wiring, permission gaps, and route/action export drift. Add similar coverage for FAQ.
- The project favors deterministic public ordering and explicit visibility filters. FAQ public queries should include stable tie-breakers and should filter hidden/unpublished rows at query level.

## Testing

Minimum verification before marking done:

- `npm run check`
- `npm run build`
- Focused FAQ tests added for admin route/actions/service/public helper.
- Focused admin shell/nav test update.
- Focused public page tests for `home`, `giai-phap`, and `lien-he` FAQ rendering.
- Full Chromium regression if feasible.

## Expected File Touches

- New:
  - `src/db/schema/faqs.ts`
  - new Drizzle migration file
  - `src/server/faqs/faqs.types.ts`
  - `src/server/faqs/schemas.ts`
  - `src/server/faqs/queries.ts`
  - `src/server/faqs/service.ts`
  - `src/server/faqs/public.ts`
  - `src/actions/faqs.ts`
  - `src/pages/admin/faqs/index.astro`
  - `src/components/admin/faqs/*`
  - `tests/e2e/admin-faqs.spec.ts` or equivalent focused FAQ tests
- Updated:
  - `src/db/schema/index.ts`
  - `src/actions/index.ts`
  - `src/server/auth/permissions.ts`
  - `src/server/revisions/revisions.types.ts`
  - `src/pages/admin/revisions.astro`
  - `src/pages/index.astro`
  - `src/pages/giai-phap.astro`
  - `src/pages/lien-he.astro`
  - relevant admin shell/public/revision tests

## Definition of Done

- Acceptance criteria are implemented and covered by tests.
- Admin/Editor can manage FAQ end-to-end without dead-end routes.
- Sales cannot access FAQ management.
- Public pages use published FAQ data when available and respect hidden/unpublished state.
- FAQ revisions are recorded and visible in revisions tooling.
- `npm run check` and `npm run build` pass.

## Dev Agent Record

### Implementation Plan

- Followed the existing Free Resource pattern: draft/admin tables, published snapshot tables, Astro Actions, server-rendered admin UI, and revision audit.
- Kept public FAQ reads behind `getPublishedFaqsForPage(pageSlug)` with fallback behavior before the first published snapshot and authoritative published/hidden state after snapshot exists.
- Added source-contract and service tests first, confirmed RED phase with missing FAQ module, then implemented schema/domain/actions/UI/public integration until tests passed.

### Debug Log

- RED phase: `npx playwright test tests/e2e/admin-faqs.spec.ts --project=chromium --grep "FAQ schemas"` failed because `src/server/faqs/public` did not exist.
- Generated migration with `DATABASE_URL=postgres://user:pass@localhost:5432/psb npm run db:generate`; Drizzle created `drizzle/0024_plain_tenebrous.sql` and `drizzle/meta/0024_snapshot.json`.
- First full regression failed only because `tests/e2e/admin-revisions.spec.ts` expected the old revision entity allowlist without `faq`; updated expected Admin/Editor allowlists.

### Completion Notes

- Implemented FAQ persistence with draft tables, page placement tables, published snapshot tables, indexes, constraints, and generated migration.
- Added FAQ domain module with schemas, admin queries, save/publish/hide services, public helper, page placement validation, hidden filtering, stable ordering, and revision recording.
- Added `faqs` Astro Actions protected by `CONTENT_ADMIN_ROLES`.
- Added `/admin/faqs` with create/edit forms, page placement checkboxes, numeric order input, publish/hide controls, summary badges, empty state, field-adjacent errors, and submitted value reconstruction.
- Enabled FAQ navigation for Admin/Editor and kept Sales excluded from nav/route access.
- Integrated public FAQ rendering on home, giai-phap, and lien-he pages with fallback before first snapshot and published-only behavior after snapshot exists.
- Added `faq` to revision entity types, content revision scope, revision filter UI, and tests.
- Review fix: blank display order now fails validation instead of coercing to `0`, and invalid order input is preserved for rerender after input errors.
- Review fix: added per-page published FAQ snapshot markers so removing the final placement for a page keeps the page authoritative and prevents static fallback resurrection.

### Validation

- `npx playwright test tests/e2e/admin-faqs.spec.ts --project=chromium --grep "FAQ schemas"`: 5 passed.
- `npx playwright test tests/e2e/admin-faqs.spec.ts --project=chromium`: 10 passed.
- `npm run check`: 0 errors, 0 warnings, 0 hints.
- `npm run build`: passed.
- `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --grep "admin route permission model"`: 2 passed.
- `npx playwright test tests/e2e/admin-revisions.spec.ts --project=chromium --grep "role-safe entity"`: 1 passed.
- `npx playwright test --project=chromium`: 239 passed, 38 skipped.
- Review fix: `npx playwright test tests/e2e/admin-faqs.spec.ts`: 12 passed.
- Review fix: `npm run check`: 0 errors, 0 warnings, 0 hints.
- Review fix: `npm run build`: passed.

## File List

- `drizzle/0024_plain_tenebrous.sql`
- `drizzle/0025_wild_tomorrow_man.sql`
- `drizzle/meta/0024_snapshot.json`
- `drizzle/meta/0025_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/faqs.ts`
- `src/actions/index.ts`
- `src/components/admin/faqs/FaqForm.astro`
- `src/components/admin/faqs/FaqList.astro`
- `src/components/admin/faqs/FaqPublishPanel.astro`
- `src/db/schema/faqs.ts`
- `src/db/schema/index.ts`
- `src/pages/admin/faqs/index.astro`
- `src/pages/admin/revisions.astro`
- `src/pages/giai-phap.astro`
- `src/pages/index.astro`
- `src/pages/lien-he.astro`
- `src/server/auth/permissions.ts`
- `src/server/faqs/faqs.types.ts`
- `src/server/faqs/public.ts`
- `src/server/faqs/queries.ts`
- `src/server/faqs/schemas.ts`
- `src/server/faqs/service.ts`
- `src/server/revisions/revisions.types.ts`
- `tests/e2e/admin-faqs.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`
- `tests/e2e/admin-shell.spec.ts`

## Change Log

- 2026-06-27: Implemented Story 7.3 FAQ Management end-to-end and moved story to review.
- 2026-06-27: Applied code-review fixes for display order validation/preservation and per-page FAQ snapshot fallback behavior; moved story to done.
