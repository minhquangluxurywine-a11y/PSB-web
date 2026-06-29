---
baseline_commit: NO_VCS
---

# Story 4.2: Comparison Table Management

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn quản lý các dòng bảng so sánh và các cột gói dịch vụ,  
để khách truy cập có thể so sánh offer PSB chính xác mà không cần sửa code.

## Acceptance Criteria

1. Given một user có quyền nội dung mở Comparison Table Management, when trang load, then họ thấy các bảng so sánh hiện có, các dòng so sánh, package columns được chọn cho từng bảng, nhãn dòng rõ ràng và Sales không truy cập được surface này.
2. Given user thêm, sửa, xóa mềm hoặc đổi thứ tự một comparison row, when họ save draft, then draft được persist, input đang sửa được giữ nếu có lỗi, and public comparison table không đổi cho tới khi publish.
3. Given user chọn Service Packages xuất hiện trong một table, when họ save draft, then selected package columns được lưu theo thứ tự, and hidden/archived packages không thể bị publish vô tình mà không có warning hoặc blocker rõ ràng.
4. Given comparison table draft được preview, when user kiểm tra desktop/tablet/mobile, then layout vẫn đọc được, không làm vỡ viewport bằng horizontal overflow ngoài ý muốn, and row labels/cell values vẫn align đúng với headers.
5. Given user publish comparison table draft hợp lệ, when write hoàn tất, then revision history record before/after table state, public pages dùng table đó render published data, and draft changes sau publish không leak ra public cho tới lần publish tiếp theo.

## Tasks / Subtasks

- [x] Mở rộng pricing schema và migration cho comparison tables (AC: 1, 2, 3, 5)
  - [x] Thêm bảng draft/admin cho comparison table config và rows trong `src/db/schema/pricing.ts`; giữ cùng pricing domain với Service Package, không tạo domain song song.
  - [x] Thêm bảng published snapshot tương ứng để public pages chỉ đọc dữ liệu đã publish.
  - [x] Model tối thiểu cần phân biệt ít nhất 2 table key hiện có: `full` cho `/giai-phap` và `quick` cho `/website-mau`.
  - [x] Row cần có `id`, `tableKey`, `label`, `values` theo package id hoặc ordered cells, `displayOrder`, `visibility`, `updatedByUserId`, `publishedByUserId`, `createdAt`, `updatedAt`, `publishedAt`.
  - [x] Table config cần lưu selected package ids theo thứ tự; không hardcode headers từ `src/data/content.ts` sau khi đã có published snapshot.
  - [x] Generate Drizzle migration bằng `npm run db:generate`; không sửa migration cũ.

- [x] Thêm pricing server contracts cho comparison tables (AC: 1, 2, 3, 5)
  - [x] Mở rộng `src/server/pricing/pricing.types.ts`, `schemas.ts`, `queries.ts`, `service.ts`, `public.ts` với comparison table types, Zod schemas, admin read models, write services và public helper.
  - [x] Actions/services đề xuất: `saveComparisonTableDraft`, `publishComparisonTable`, `archiveComparisonRow` hoặc soft-hide row, `updateComparisonRowOrder`.
  - [x] Mọi mutation phải qua `actions.pricing`, enforce `requireRole(CONTENT_ADMIN_ROLES, ...)`, và trả shape nhất quán với Story 4.1: `values`/`message` on success, `fieldErrors?`, `formError`, `retryable?`, `blockers?` on failure.
  - [x] Save draft cho phép incomplete row/cell ở mức hợp lý; publish phải validate row label, selected packages, cell/header count alignment và package visibility.
  - [x] Publish phải chạy trong transaction/advisory lock chung hoặc tương thích với pricing writes để tránh package columns đổi giữa save/publish.
  - [x] Revision `entityType` phải là `comparison_table`; `previousSnapshot` là published snapshot trước đó hoặc `null`; `newSnapshot` là snapshot đã persist sau publish.

- [x] Xây admin UI trong `/admin/pricing` bằng primitives hiện có (AC: 1, 2, 3, 4)
  - [x] Không thay `/admin/pricing` thành SPA mới; mở rộng page Astro hiện có bằng section/panel cho Comparison Table Management bên cạnh Service Package Management.
  - [x] Tạo components trong `src/components/admin/pricing/`, ví dụ `ComparisonTableEditor.astro` hoặc island chỉ nếu cần state phức tạp thật.
  - [x] UI phải hiển thị table key/name, selected packages, row label, cell values, display order, lifecycle/status, updated/published metadata và empty/no-match states.
  - [x] Cho phép edit theo ý định người dùng: chọn table (`full`/`quick`), chọn package columns, sửa rows/cells, reorder rows, save draft, preview, publish.
  - [x] Hidden/archived package trong selected columns phải được badge/cảnh báo rõ; publish phải block hoặc require explicit confirmation theo service validation.
  - [x] Destructive row hide/archive phải confirm bằng tên row/table và hậu quả public.
  - [x] Dùng `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, `admin-button-*`, `form-field`; không dùng hero/landing layout trong admin.

- [x] Wire public-safe comparison table rendering (AC: 3, 4, 5)
  - [x] `src/server/pricing/public.ts` là helper public duy nhất cho comparison data; public pages không import admin queries/actions/Drizzle.
  - [x] Helper đề xuất `getPublishedComparisonTable(tableKey, options?)` trả `{ source: "published" | "fallback", tableKey, headers, rows }`.
  - [x] Trước publish lần đầu hoặc DB unavailable trong public runtime, fallback sang `comparisonRows` và `quickComparisonRows` từ `src/data/content.ts`.
  - [x] Update `/giai-phap` để dùng published `full` comparison table, nhưng vẫn giữ section visibility từ fixed page content.
  - [x] Update `/website-mau` để dùng published `quick` comparison table, nhưng không đụng Sample Website CRUD trong story này.
  - [x] `PricingTable.astro` chỉ nhận data đã align headers/rows; nếu component cần responsive fix, giữ API nhỏ và tránh rewrite public layout ngoài phạm vi.

- [x] Preview, lifecycle và revision guardrails (AC: 2, 3, 4, 5)
  - [x] Preview comparison table dùng draft data trong admin context; không thay đổi public output.
  - [x] Preview phải có kiểm tra desktop/tablet/mobile ở mức đủ để chứng minh table không vỡ viewport; có thể dùng toggle nội bộ hoặc source-level contract nếu chưa cần route riêng.
  - [x] Draft save sau publish không tự đổi public table cho tới publish tiếp theo.
  - [x] Package columns public phải theo published service packages; nếu selected package bị hidden/archived sau publish package, comparison publish phải cảnh báo/block trước khi public table chứa cột không còn visible.
  - [x] Không triển khai Sample Website CRUD, bulk commercial publish, approval workflow, full media picker, restore/diff UI hoặc comparison analytics trong story này.

- [x] Thêm focused tests và chạy verification (AC: 1, 2, 3, 4, 5)
  - [x] Mở rộng `tests/e2e/admin-service-packages.spec.ts` hoặc tạo `tests/e2e/admin-comparison-tables.spec.ts`.
  - [x] Source-contract tests: schema/migration có comparison draft/published tables; actions index export pricing actions; `/admin/pricing` có comparison management; public routes import `@server/pricing/public` và không import admin pricing queries/actions/Drizzle.
  - [x] Service tests bằng mock DB: save draft persists rows/selected package ids/order; publish blocks empty labels, count mismatch, stale package ids, hidden/archived selected packages; publish writes snapshot and revision; retryable failure không partial-publish.
  - [x] Public helper tests: fallback trước first publish; published `full`/`quick` tables render đúng; row cells align with headers; hidden/archived package columns không xuất hiện sau publish.
  - [x] UI/source tests: admin comparison editor uses admin primitives, status text labels, field-level errors, destructive confirmation, no landing-page classes.
  - [x] Run `npm run check`, `npm run build`, focused comparison/pricing spec, Story 4.1 regression spec, admin shell/dashboard/revisions regressions, and recommended full Chromium regression before code review.

### Review Findings

- [x] [Review][Patch] Guard comparison draft row ownership before upsert [src/server/pricing/service.ts:1284]
- [x] [Review][Patch] Scope comparison row archive and order updates by tableKey [src/server/pricing/service.ts:1485]
- [x] [Review][Patch] Mark comparison table dirty after archive/order row mutations [src/server/pricing/service.ts:1485]
- [x] [Review][Patch] Reject duplicate comparison row display orders in order/publish paths [src/server/pricing/schemas.ts:439]
- [x] [Review][Patch] Reconcile row cells when package columns change in editor [src/components/admin/pricing/ComparisonTableEditor.astro:390]
- [x] [Review][Patch] Acquire package-compatible lock during comparison publish [src/server/pricing/service.ts:88]

## Dev Notes

### Current Repository State

- Workspace hiện không phải Git repository; story dùng `baseline_commit: NO_VCS` và không thể dựa vào git diff/commit history.
- `project-context.md` không tồn tại; context được lấy từ PRD, addendum, architecture, UX docs, Story 4.1 và code inspection.
- Story 4.1 đã hoàn tất và đặt nền pricing domain: `src/db/schema/pricing.ts`, `src/actions/pricing.ts`, `src/server/pricing/*`, `src/components/admin/pricing/*`, `/admin/pricing`, migration `drizzle/0013_slimy_liz_osborn.sql`.
- `/admin/pricing` hiện quản lý Service Packages; Story 4.2 phải mở rộng surface này cho Comparison Table, không tạo route riêng nếu không có lý do rõ.
- Current public comparison data vẫn hardcoded trong `src/data/content.ts`: `comparisonRows` dùng ở `/giai-phap`, `quickComparisonRows` dùng ở `/website-mau`.
- `src/components/PricingTable.astro` hiện nhận `headers: string[]`, `rows: { label: string; values: string[] }[]`, `showCta?`; table có `min-w-[720px]` trong `.table-scroll`.
- `/giai-phap` hiện dùng `getPublishedServicePackages()` để tạo headers khi package count khớp row width, fallback sang static packages để tránh desync. Story 4.2 nên thay logic này bằng published comparison helper.
- `/website-mau` hiện vẫn hardcode headers `["Starter", "Pro", "Authority"]` và rows `quickComparisonRows`.
- `src/server/pricing/public.ts` hiện chỉ có `getPublishedServicePackages`; public package fallback chỉ xảy ra khi chưa có published package rows hoặc DB unavailable, không hồi sinh fallback khi all rows hidden/archived.
- Existing source files có vài chuỗi tiếng Việt bị mojibake từ trước. Không biến story này thành encoding cleanup; nếu sửa copy gần code đang touch, giữ thay đổi scoped và test bằng `npm run check`.

### Source Requirements

- Epic Story 4.2 yêu cầu Admin/Editor quản lý comparison rows và package columns để visitor so sánh PSB offers chính xác. [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.2: Comparison Table Management`]
- FR-13 yêu cầu Admin/Editor thêm/xóa/sửa dòng Comparison Table và chọn Service Package nào xuất hiện trong từng bảng; bảng đầy đủ và bảng nhanh có thể dùng cấu hình khác nhau; dữ liệu hiển thị đúng trên mobile bằng layout responsive. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.5 Service Package and Pricing Management`]
- FR-30/FR-32 yêu cầu Comparison Table có revision và public website chỉ hiển thị nội dung đã publish. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`]
- Addendum yêu cầu mutable public content không tiếp tục phụ thuộc vào hardcoded TypeScript khi admin thật hoạt động. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md#Current Public Website Data Sources`]
- Architecture đặt Service Package and Comparison Table trong `src/pages/admin/pricing`, `src/actions/pricing.ts`, `src/server/pricing`, `src/components/admin/pricing`, `src/db/schema/pricing.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- UX UJ-1 yêu cầu pricing update theo edit -> save draft -> preview/check -> publish -> revision record -> public update. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 1 - UJ-1. Quang cập nhật bảng giá trước khi chạy chiến dịch`]

### Recommended Data Model Contract

Implementation may adjust names, but preserve the behavior below:

```ts
export const comparisonTables = pgTable("comparison_tables", {
  tableKey: text("table_key").primaryKey(), // "full" | "quick"
  title: text("title"),
  selectedPackageIds: jsonb("selected_package_ids").$type<string[]>().notNull(),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
  publishedByUserId: text("published_by_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

export const comparisonTableRows = pgTable("comparison_table_rows", {
  id: text("id").primaryKey(),
  tableKey: text("table_key").notNull(),
  label: text("label"),
  values: jsonb("values").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
  visibility: text("visibility").notNull().default("visible"),
  displayOrder: integer("display_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
```

Published snapshot may use one table per table key with embedded ordered rows, or normalized published tables. The critical rule is public helpers read a coherent published snapshot: ordered package ids + headers + rows/cells from the same publish transaction.

### Service And Action Contract

- Keep `actions.pricing` as the action namespace; do not introduce `actions.comparison` unless architecture is updated.
- Use Zod at form/action boundaries. Parse dynamic row/cell inputs with structured names or JSON, but tests must prove blank/stale/mismatched payloads fail safely.
- Save draft must preserve attempted row/cell inputs on validation failure.
- Publish validation must block:
  - missing table key,
  - no selected packages,
  - selected package id not found,
  - selected package hidden/archived or not safely publishable,
  - empty row label,
  - row values missing or extra for selected package columns,
  - duplicate row ids/order payloads.
- Write/revision failure must rollback the whole publish; do not catch revision errors inside the transaction and then report failure after writes commit.
- Use `recordRevision` with `entityType: "comparison_table"` and useful `entityLabel`, e.g. `"Bảng so sánh đầy đủ"` or `"Bảng so sánh nhanh"`.
- Public helper should return rows already projected to `PricingTable` shape: `headers: string[]`, `rows: { label: string; values: string[] }[]`; public pages should not reconstruct row alignment themselves.

### Admin UI And UX Requirements

- Surface can remain titled "Service Package Management" in existing code initially, but the story should improve visible copy toward "Gói dịch vụ & Bảng giá" / "Comparison Table" where practical.
- UI should feel like an internal tool: dense panels, tables/forms, small headings; no marketing hero or oversized decorative cards.
- Use table-key tabs/segmented controls for `full` and `quick`, package selection checkboxes or ordered controls, row editor table for labels/cells, and explicit Save draft / Preview / Publish actions.
- Status must have text labels, not color only: Nháp, Có thay đổi nháp, Công khai, Ẩn, Lưu trữ, Cần kiểm tra.
- Preview should make mobile readability easy to verify. If using existing `PricingTable`, ensure `.table-scroll` contains horizontal scrolling and does not overflow the viewport itself.
- Destructive row archive/remove must confirm with row label and affected table.
- Publish blockers must be shown near publish action and include affected public surface: `/giai-phap#bang-gia` for full table, `/website-mau` quick comparison for quick table.

### Previous Story Intelligence

- Story 4.1 already established the draft/published split for pricing and should be extended, not bypassed.
- Review patch learning: public package cards must use published snapshots, not fixed-page section items. Apply the same rule to comparison tables: public comparison sections must use published comparison snapshots, not admin draft data.
- Review patch learning: when all rows are hidden/archived, public sections should not render broken empty blocks; hide or fallback only according to source semantics. For comparison tables, fallback before first publish is OK; after published rows exist, hidden/archived rows should disappear without resurrecting hardcoded rows.
- Review patch learning: order forms must not treat empty strings as successful `0` values; parse dynamic row/package order strictly.
- Review patch learning: filtered admin views need accurate no-match states and action feedback even when a save/publish result moves the entity out of the current filter.
- Story 4.1 focused tests now cover package schemas/actions/public helper. Story 4.2 tests should preserve those regressions while adding comparison coverage.

### Anti-Patterns And Scope Boundaries

- Do not call Drizzle from `.astro` pages or components.
- Do not import admin pricing queries/actions from public pages.
- Do not use `comparisonRows` or `quickComparisonRows` as the source of truth after a published comparison table exists; use them only as pre-publish/runtime fallback.
- Do not publish comparison rows directly from client payload; publish must load draft/server state and validate it server-side.
- Do not implement Sample Website CRUD, sample ordering, full commercial bulk publish, approval workflow, media picker, restore/diff UI, REST API layer, TanStack Query adoption, or a full React SPA admin in this story.
- Do not break Story 4.1 behavior: service package create/edit/publish/archive/order, public package fallback, hidden/archived package filtering, and admin filters must keep passing.

### Expected File Changes

Likely new files:

- `src/components/admin/pricing/ComparisonTableEditor.astro`
- `src/components/admin/pricing/ComparisonTablePreview.astro` or equivalent if preview needs separation
- possibly `tests/e2e/admin-comparison-tables.spec.ts`
- new Drizzle migration and meta snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/4-2-comparison-table-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/pricing.ts`
- `src/db/schema/pricing.ts`
- `src/pages/admin/pricing/index.astro`
- `src/pages/giai-phap.astro`
- `src/pages/website-mau.astro`
- `src/server/pricing/pricing.types.ts`
- `src/server/pricing/public.ts`
- `src/server/pricing/queries.ts`
- `src/server/pricing/schemas.ts`
- `src/server/pricing/service.ts`
- `tests/e2e/admin-service-packages.spec.ts` if keeping pricing coverage together

### Latest Technical Information

Verified on 2026-06-24 from local `package.json` and official docs:

- Repo pins Astro `^6.4.8`; Astro Actions are the right mutation boundary for type-safe backend functions, parsing and input validation. Do not upgrade Astro for this story. Source: https://docs.astro.build/en/guides/actions/
- Repo pins Drizzle ORM `^0.45.2` and Drizzle Kit `^0.31.10`; Drizzle transactions commit/rollback as one logical unit, and migrations should be generated/committed through Drizzle Kit. Sources: https://orm.drizzle.team/docs/transactions, https://orm.drizzle.team/docs/migrations
- Repo pins Zod `^4.4.3`; use Zod schemas and `.safeParse()` style handling at action boundaries. Sources: https://zod.dev/, https://zod.dev/basics
- Repo pins Playwright `^1.61.0`; keep focused E2E/source-contract tests under `tests/e2e` and use Chromium project commands already established by previous stories. Source: https://playwright.dev/docs/release-notes

### Testing Requirements

Required before review:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-comparison-tables.spec.ts --project=chromium --reporter=line` or the equivalent focused pricing spec
- `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`

Recommended before review:

- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor can view and mutate comparison tables; Sales cannot.
- Draft save persists selected package ids, row labels, row values, visibility and display order while public output remains unchanged.
- Publish blocks missing labels, mismatched cell/header counts, stale package ids and hidden/archived package columns.
- Successful publish writes published snapshot, creates `comparison_table` revision and public pages render the published table.
- Public helper falls back to static comparison arrays before first publish/DB unavailable and never reads draft tables directly.
- Existing service package behavior and public package fallback remain intact.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 4.2: Comparison Table Management`
- Epic 4 context: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`
- PRD FR-13: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.5 Service Package and Pricing Management`
- PRD FR-30/FR-32: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- PRD addendum content model: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md#Content Model Notes`
- Architecture pricing module mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- UX pricing flow: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 1 - UJ-1. Quang cập nhật bảng giá trước khi chạy chiến dịch`
- UX publishing safety: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Publishing Safety`
- Design admin components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous completed pricing story: `_bmad-output/implementation-artifacts/4-1-service-package-management.md`
- Existing local code to inspect before implementation: `src/components/PricingTable.astro`, `src/data/content.ts`, `src/pages/giai-phap.astro`, `src/pages/website-mau.astro`, `src/server/pricing/*`, `src/actions/pricing.ts`, `src/db/schema/pricing.ts`

### Project Structure Notes

- Alignment: Story 4.2 belongs in the existing pricing domain from architecture and Story 4.1.
- Detected variance: architecture listed React islands for pricing, but Story 4.1 used Astro form components successfully. Prefer Astro/server forms unless comparison editing truly needs richer client state.
- Detected variance: current public comparison rows are static arrays. Keep them as fallback only after adding published comparison helper.
- Detected variance: Story 4.1 public `/giai-phap` currently has a defensive header fallback for static `comparisonRows`; Story 4.2 should replace this temporary guard with a coherent published comparison table model.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run db:generate` with `DATABASE_URL=postgres://user:pass@localhost:5432/psb` generated `drizzle/0014_colorful_human_robot.sql` and `drizzle/meta/0014_snapshot.json`.
- `npm run test:e2e -- tests/e2e/admin-comparison-tables.spec.ts --project=chromium --reporter=line` failed first as expected before implementation because `getPublishedComparisonTable` was missing, then passed after implementation: 7 passed.
- `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line`: 12 passed.
- `npm run check`: 0 errors, 0 warnings, 0 hints.
- `npm run build`: completed successfully.
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`: 23 passed, 11 skipped.
- `npm run test:e2e -- --project=chromium --reporter=line`: 119 passed, 38 skipped.

### Completion Notes List

- Implemented draft/admin comparison tables, draft rows, and published comparison snapshot tables inside the existing pricing schema/domain.
- Added comparison table Zod schemas, server services, admin read models, Astro actions, public helper, revision recording, advisory-lock publish/write flow, and publish blockers for stale/hidden/unpublished packages and row/header mismatches.
- Extended `/admin/pricing` with a server-rendered Comparison Table Management editor using existing admin primitives, package column ordering, row editing/reordering, archive confirmation, publish controls, and desktop/tablet/mobile previews.
- Updated `/giai-phap` and `/website-mau` to read comparison data only through `getPublishedComparisonTable`, preserving static fallback before first publish or public DB runtime failure.
- Preserved Story 4.1 service package behavior; focused service package regression and full Chromium suite passed.

### File List

- `_bmad-output/implementation-artifacts/4-2-comparison-table-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0014_colorful_human_robot.sql`
- `drizzle/meta/0014_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/pricing.ts`
- `src/components/PricingTable.astro`
- `src/components/admin/pricing/ComparisonTableEditor.astro`
- `src/db/schema/pricing.ts`
- `src/pages/admin/pricing/index.astro`
- `src/pages/giai-phap.astro`
- `src/pages/website-mau.astro`
- `src/server/pricing/pricing.types.ts`
- `src/server/pricing/public.ts`
- `src/server/pricing/queries.ts`
- `src/server/pricing/schemas.ts`
- `src/server/pricing/service.ts`
- `tests/e2e/admin-comparison-tables.spec.ts`

### Change Log

- 2026-06-25: Implemented Story 4.2 comparison table management and moved story to review after full validation.
- 2026-06-25: Applied code review patches, reran validation, and moved story to done.
