---
baseline_commit: NO_VCS
---

# Story 4.4: Sample Website Ordering and Industry Filters

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn sắp xếp thứ tự và lọc website mẫu theo ngành nghề,  
để khách truy cập thấy những mẫu phù hợp nhất trước tiên.

## Acceptance Criteria

1. Given các Sample Website đã tồn tại, when Admin hoặc Editor mở danh sách admin, then họ có thể lọc theo ngành nghề và trạng thái; search text hiện tại không bị xóa ngoài ý muốn khi đổi filter.
2. Given user thay đổi thứ tự hiển thị, when họ lưu thứ tự, then thứ tự được persist trong admin; các published sample đã có snapshot được đồng bộ `displayOrder` để public `/website-mau` dùng cùng thứ tự mà không publish lén nội dung draft khác.
3. Given không có sample nào khớp bộ lọc, when filter được áp dụng, then list hiển thị no-match empty state rõ ràng, giữ filter bar/search visible và có reset phù hợp.
4. Given một ngành không có published sample, when public filtering được dùng, then public UI không render group/card rỗng hoặc hỏng layout, và không expose hidden/draft/admin-only sample.
5. Given danh sách sample vượt quá một trang, when admin list render, then pagination giữ pattern 25 item/page, filter/search/page query phối hợp ổn định và phản hồi phù hợp với dữ liệu MVP dưới 5.000 rows.

## Tasks / Subtasks

- [x] Mở rộng query model cho admin sample list (AC: 1, 3, 5)
  - [x] Mở rộng `src/server/samples/queries.ts` để nhận `search`, `industry`, `visibility`, `page`, `limit`; filter dùng draft/admin table, sort mặc định `displayOrder ASC`, rồi `updatedAt DESC`.
  - [x] Thêm helper lấy danh sách ngành có trong draft/admin rows để render filter options; trim/normalize ngành, bỏ blank, sort ổn định theo tiếng Việt hoặc sort đơn giản đủ deterministic.
  - [x] Giữ `visibility=public` là filter dựa trên `published_sample_websites.visibility = "visible"` như review patch Story 4.3 đã sửa; không đổi public filter thành draft visibility.
  - [x] Search tối thiểu match `name`, `industry`, `priceFrom`, `shortDescription` bằng query Drizzle phù hợp; không cần full-text search hoặc cache trong MVP.
  - [x] Pagination 25 item/page mặc định; khi filter/search thay đổi, URL reset về page 1; khi đổi page, giữ nguyên `search`, `industry`, `visibility`.

- [x] Thêm filter bar/admin UI cho Website mẫu (AC: 1, 3, 5)
  - [x] Update `src/pages/admin/samples/index.astro` để parse `search` và `industry` từ `Astro.url.searchParams`, preserve chúng trong filter links, pagination và reset.
  - [x] Tạo hoặc mở rộng component, ví dụ `src/components/admin/samples/SampleWebsiteFilters.astro`, dùng form GET với search input, industry select, status select, reset link và result count.
  - [x] Không làm mất create intent `?action=create`; nếu filter/search đang active và tạo draft mới, vẫn giữ create panel hoạt động.
  - [x] `SampleWebsiteList.astro` phải hiển thị no-match copy có nghĩa: list đại diện cho Website mẫu, filter hiện tại không có kết quả, và reset đưa về `/admin/samples`.
  - [x] Tránh hover-only controls; row/card actions hiện có phải vẫn keyboard reachable và usable ở tablet.

- [x] Thêm order update contract cho samples (AC: 2)
  - [x] Thêm schema `updateSampleWebsiteOrderSchema` trong `src/server/samples/schemas.ts`, ưu tiên pattern đã review ở pricing: hỗ trợ named inputs hoặc `orderJson`, parse strict, không biến chuỗi rỗng thành `0`.
  - [x] Schema phải reject duplicate sample ids, duplicate display orders trong payload, missing/blank id, non-integer order, order < 0 hoặc > 9999.
  - [x] Thêm type result trong `src/server/samples/samples.types.ts`, ví dụ `UpdateSampleWebsiteOrderResult`, với `success`, `message` hoặc `formError`, `retryable`.
  - [x] Thêm service `updateSampleWebsiteOrder` trong `src/server/samples/service.ts` chạy trong cùng advisory lock `psb-sample-websites`.
  - [x] Service phải update từng draft row theo id, fail nếu id stale/not found, và rollback toàn bộ nếu bất kỳ update/revision/sync nào fail.
  - [x] Đồng bộ `displayOrder` sang `published_sample_websites` cho các id đã có published snapshot, chỉ đổi order metadata; không copy draft field, visibility, media, CTA hoặc description sang public snapshot.
  - [x] Record revision `entityType: "sample_website"`, `changeType: "updated"` cho order change với before/after gồm `id`, `name`, old/new `displayOrder`; nếu implementation chọn một revision tổng hợp thì phải vẫn dùng entity type hợp lệ và dữ liệu audit đọc được.
  - [x] Thêm action `samples.updateSampleWebsiteOrder` trong `src/actions/samples.ts`, dùng `CONTENT_ADMIN_ROLES`, message deny riêng cho sắp xếp website mẫu.

- [x] Thêm order controls vào admin UI (AC: 2, 5)
  - [x] Tạo `src/components/admin/samples/SampleWebsiteOrderControls.astro` hoặc tương đương, dựa trên `src/components/admin/pricing/ServicePackageOrderControls.astro`.
  - [x] Control hiển thị sample name, industry, status/lifecycle text label, current display order và input order.
  - [x] Sync hidden JSON/order payload trước submit như pricing, nhưng giữ strict empty handling: empty input phải fail validation thay vì thành `0`.
  - [x] Hiển thị success/error của order action rõ ràng ở gần order panel, không nuốt generic action errors.
  - [x] Copy cần nói rõ: order lưu sẽ ảnh hưởng public order cho các sample đã publish, còn nội dung draft khác vẫn chỉ đổi public sau publish sample tương ứng.

- [x] Mở rộng public helper và `/website-mau` industry filtering (AC: 2, 4)
  - [x] Mở rộng `getPublishedSampleWebsites(options?)` trong `src/server/samples/public.ts` để nhận `industry?: string | null` và trả thêm danh sách `industries` từ visible published samples khi hữu ích.
  - [x] Nếu không có published rows nào, fallback static `sampleWebsites` vẫn hoạt động và có thể filter theo industry trên fallback.
  - [x] Nếu đã có published snapshot nhưng industry filter không có visible rows, trả `source: "published"` và `items: []`; không hồi sinh fallback.
  - [x] `/website-mau.astro` đọc `?industry=...`, render filter chips/select gần `#thu-vien`, highlight industry đang chọn, reset được về tất cả mẫu, và chỉ render cards từ public helper.
  - [x] Public industry/audience cards nên link tới `/website-mau?industry=<encoded>#thu-vien` nếu match được industry; nếu không match thì link vẫn an toàn và không tạo broken section.
  - [x] Không dùng `src/server/samples/queries.ts`, draft table, actions hoặc Drizzle trực tiếp trong public pages.

- [x] Giữ regression với featured sample surfaces (AC: 2, 4)
  - [x] Home `/` và `/giai-phap` vẫn lấy featured samples từ `getPublishedSampleWebsites()` và chỉ slice 3 theo published order.
  - [x] Nếu public helper trả empty visible items sau khi published snapshots đều hidden/archived, các public sections liên quan phải không render card/wrapper rỗng.
  - [x] Không thay đổi pricing package/comparison behavior, không sửa `src/server/pricing/*` ngoài test import scan nếu thật sự cần.

- [x] Focused tests và verification (AC: 1, 2, 3, 4, 5)
  - [x] Mở rộng `tests/e2e/admin-sample-websites.spec.ts` cho schema/action/service/source contracts của filter/order.
  - [x] Test admin query filter theo industry, status/public, search và pagination giữ query params.
  - [x] Test order schema reject empty/non-number/duplicate ids/duplicate orders/stale id; service rollback nếu một id không tồn tại.
  - [x] Test order update syncs existing published snapshot `displayOrder` without copying draft-only fields into public snapshot.
  - [x] Test public helper filter by industry trên fallback trước publish, trên published snapshot sau publish, và không fallback khi published snapshot tồn tại nhưng industry không có visible rows.
  - [x] Test `/website-mau` imports only `@server/samples/public`, renders filter UI/no-match/reset, and never imports sample draft/admin paths.
  - [x] Chạy verification bắt buộc trước review: `npm run check`, `npm run build`, focused sample spec, media/pricing regressions, shell/dashboard/revisions regressions.

### Review Findings

- [x] [Review][Patch] Harden order schema so JSON booleans/arrays cannot coerce into valid display orders [src/server/samples/schemas.ts:41]
- [x] [Review][Patch] Validate order updates against the full draft order set, not only submitted ids, to prevent stale-form duplicate display orders [src/server/samples/service.ts:817]
- [x] [Review][Patch] Preserve submitted order values and field feedback after invalid order action input [src/pages/admin/samples/index.astro:95]
- [x] [Review][Patch] Avoid rendering up to 5,000 order rows inside every paginated admin sample list page [src/pages/admin/samples/index.astro:114]
- [x] [Review][Patch] Clamp or recover out-of-range admin sample pages so filters do not show false no-match states [src/server/samples/queries.ts:309]
- [x] [Review][Patch] Add a stable public sample ordering tie-breaker beyond `displayOrder` [src/server/samples/public.ts:121]
- [x] [Review][Patch] Render the public sample grid only when matching samples exist [src/pages/website-mau.astro:123]
- [x] [Review][Patch] Normalize selected public industry chip comparison to match helper filtering [src/pages/website-mau.astro:112]
- [x] [Review][Patch] Add behavioral tests for admin sample filter/search/page query behavior beyond source-string checks [tests/e2e/admin-sample-websites.spec.ts:157]
- [x] [Review][Patch] Add order rollback and direct-post authorization tests for the sample order action [tests/e2e/admin-sample-websites.spec.ts:450]

## Dev Notes

### Current Repository State

- Workspace hiện không phải Git repository; dùng `baseline_commit: NO_VCS` và dựa vào story/code inspection thay vì git history.
- `project-context.md` không tồn tại; context lấy từ PRD, addendum, architecture, UX docs, readiness report, completed stories và code hiện tại.
- Story 4.3 đã tạo sample domain hoàn chỉnh: `src/db/schema/samples.ts`, `src/server/samples/*`, `src/actions/samples.ts`, admin UI ở `/admin/samples`, public helper `src/server/samples/public.ts`, và test `tests/e2e/admin-sample-websites.spec.ts`.
- Draft/admin table `sample_websites` và published snapshot `published_sample_websites` đều đã có `industry`, `visibility`, `displayOrder` và indexes theo visibility/order/industry. Không cần tạo bảng mới cho story này trừ khi migration chỉ thêm index tối ưu.
- `getSampleWebsiteAdminListPage()` hiện chỉ hỗ trợ `visibility`, `page`, `limit`; filter `public` đã join published snapshot. Chưa có search, industry filter, result count, distinct industry options hoặc order action.
- `/admin/samples/index.astro` hiện dùng pill filters `All/Public/Draft/Visible/Hidden/Archived`, create panel, list pagination và form CRUD. Nhãn UI còn nhiều tiếng Anh/ASCII từ story trước; story này có thể chỉnh copy trong sample surface đang touch nhưng không làm encoding cleanup toàn dự án.
- `SampleWebsiteForm.astro` hiện có field `Display order` trên từng draft form. Story 4.4 cần thêm order panel chuyên biệt để update nhiều rows an toàn, không chỉ save từng sample một.
- `getPublishedSampleWebsites()` hiện đọc all published rows, sort theo `displayOrder`, filter visible trong memory, fallback sang `src/data/content.ts` khi DB lỗi hoặc chưa có published row. Chưa support industry filter/options.
- `/website-mau.astro` hiện render toàn bộ published samples nếu `publishedSamples.length > 0`; chưa đọc query ngành và chưa có public filter UI.
- `/`, `/giai-phap`, `/website-mau` đã import `@server/samples/public` và không được quay lại đọc `sampleWebsites` trực tiếp ngoài public helper fallback.

### Source Requirements

- Epic 4 yêu cầu PSB quản lý service packages, comparison tables và sample websites xuất hiện trên public commercial surfaces. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`]
- Story 4.4 yêu cầu Admin/Editor order và filter sample websites by industry; order public phải khớp published order, no-match state rõ ràng, public filtering không expose hidden/draft samples, pagination 25 item/page. [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.4: Sample Website Ordering and Industry Filters`]
- FR-15 yêu cầu Admin/Editor sắp xếp thứ tự hiển thị và lọc Sample Website theo ngành nghề; thứ tự trong admin khớp với Public Website. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.6 Sample Website Management`]
- NFR-8 yêu cầu Sample Website list phân trang 25 item/page và search/filter phản hồi dưới 1 giây với dữ liệu MVP dưới 5.000 rows. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]
- UX-DR7/8/17/26 yêu cầu table/list có search/filter/pagination, filter không xóa search bất ngờ, touch không phụ thuộc hover-only, no-match state giữ filter visible và có reset. [Source: `_bmad-output/planning-artifacts/epics.md#UX Design Requirements`]
- Architecture đặt Sample Website Management tại `src/pages/admin/samples`, `src/actions/samples.ts`, `src/server/samples`, `src/components/admin/samples`, `src/db/schema/samples.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- Architecture boundary: actions -> Zod -> role guard -> domain service -> Drizzle transaction -> revision; public pages chỉ đọc public-safe helpers. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Flow`]

### Architecture Compliance

- Keep sample logic inside `src/server/samples`; do not move it into pricing/content/media domains.
- Astro pages/components must not call Drizzle directly. Admin page loads query helpers; mutations go through `actions.samples`.
- Public pages must use `src/server/samples/public.ts` only. Do not import `@db/schema/samples`, `src/server/samples/queries.ts`, `src/actions/samples.ts` or draft/admin table code from public pages.
- Use Zod at action/form boundaries; use service-level validation again for stale IDs/order sync.
- Use transactions plus existing advisory lock for multi-row order writes and published order sync.
- Database/table/column names stay snake_case; TypeScript/action payloads stay camelCase.
- No new cache, REST API layer, queue, TanStack Query, global client state, full SPA admin or external UI library.

### Data and Service Contract

Suggested implementation shape:

```ts
export interface SampleWebsiteOrderItem {
  id: string;
  displayOrder: number;
}

export interface UpdateSampleWebsiteOrderInput {
  order: SampleWebsiteOrderItem[];
}
```

Service behavior:

- `updateSampleWebsiteOrder(input, { actorUserId })` updates draft `sample_websites.displayOrder` for every row in one transaction.
- If any id is stale, duplicate, blank, or any order value invalid, no rows should commit.
- Sync `published_sample_websites.displayOrder` for matching published rows after draft update in the same transaction. This satisfies FR-15 public order without publishing other draft fields.
- Existing visible published rows remain filtered by published `visibility`; draft `visibility = "visible"` alone is not public.
- Record revisions with `changeType: "updated"` because `REVISION_CHANGE_TYPES` currently allows only `created`, `updated`, `draft_saved`, `published`, `hidden`, `archived`.
- If revision recording fails, rollback order and published order sync.

Public helper behavior:

- `getPublishedSampleWebsites({ industry })` returns only visible published rows matching industry when published snapshot rows exist.
- Fallback rows from `src/data/content.ts` are allowed only before first publish or DB runtime failure without injected `dbClient`.
- Industry matching should be trimmed and case-insensitive enough for admin-entered Vietnamese labels; do not require slug migration unless implementation chooses to add a non-breaking helper.
- Public no-match must not leak whether draft/hidden samples exist for that industry.

### Admin UI and UX Requirements

- Build a real filter bar: search input, industry select/chips, status select, reset, result count, and preserved query params.
- Keep the interface dense and operational. No marketing hero, no decorative gradient/orb, no nested cards, no public landing layout inside `/admin`.
- Status must have text labels, not color only.
- Use numeric order controls or up/down actions; drag/drop is not the primary MVP primitive.
- Empty state copy should be direct Vietnamese operational copy, for example: "Không có website mẫu phù hợp bộ lọc." Keep filters visible and provide reset.
- Save/order/publish failures must preserve attempted input. Toast or top message is not enough if a field/order payload is invalid.
- Touch/tablet behavior must not depend on hover-only controls.

### Previous Story Intelligence

- Story 4.3 established sample CRUD, draft/published split, public helper fallback, revision capture and public card rendering. Extend it; do not create a parallel samples domain.
- Story 4.3 review patch fixed admin `public` filter to read published snapshot, public cards to render published media refs, public sections to avoid empty wrappers, and pagination beyond 25 rows. Do not regress these.
- Story 4.1 order review is directly relevant: order actions must reject empty/duplicate/stale IDs and not treat empty input as order `0`. Reuse the pattern in `ServicePackageOrderControls.astro`, `updateServicePackageOrderSchema`, and `updateServicePackageOrder`.
- Story 4.1 also synced published package order metadata so public order matched admin order without publishing unrelated draft content. Apply the same principle for sample website order.
- Story 4.2 review learning: scope order updates by owner/key where relevant and reject duplicate display orders. Samples have no parent table key, but stale id and duplicate order handling still apply.
- Story 2.3 media validators are already reused by samples. Do not add upload, storage provider, full picker, external thumbnail fetching or media delete behavior in this story.

### Anti-Patterns and Scope Boundaries

- Do not implement Story 4.5 bulk commercial publish or multi-entity publish orchestration.
- Do not change sample publish validation, media required fields, archive behavior or draft/public snapshot semantics except order metadata sync.
- Do not make public `/website-mau` read draft/admin rows.
- Do not use `src/data/content.ts` as source of truth after published sample rows exist; it remains fallback only inside public helper.
- Do not implement full Media Library, upload endpoint, drag/drop ordering, SEO changes, article/category work, lead work, approval workflow, restore/diff UI or sample analytics.
- Do not hard-delete sample rows.
- Do not rewrite public page visual design beyond adding scoped filter/no-match UI for sample library.

### Expected File Changes

Likely updates:

- `_bmad-output/implementation-artifacts/4-4-sample-website-ordering-and-industry-filters.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/samples.ts`
- `src/components/admin/samples/SampleWebsiteList.astro`
- `src/components/admin/samples/SampleWebsiteForm.astro` if field copy/order helper needs adjustment
- `src/components/admin/samples/SampleWebsitePublishPanel.astro` only if order copy/status needs alignment
- `src/pages/admin/samples/index.astro`
- `src/pages/website-mau.astro`
- `src/server/samples/queries.ts`
- `src/server/samples/samples.types.ts`
- `src/server/samples/schemas.ts`
- `src/server/samples/service.ts`
- `src/server/samples/public.ts`
- `tests/e2e/admin-sample-websites.spec.ts`

Likely new files:

- `src/components/admin/samples/SampleWebsiteFilters.astro`
- `src/components/admin/samples/SampleWebsiteOrderControls.astro`
- Possibly a migration/meta snapshot only if adding an index or schema support not already present.

Avoid:

- `src/server/pricing/*`
- `src/pages/api/media/upload.ts`
- `public/assets/uploads`
- `src/config/site.ts`
- New public CRUD routes
- Any public page import of admin sample query/action/db modules

### Latest Technical Information

Verified on 2026-06-25 from local `package.json`, npm registry checks and official docs:

- Repo pins Astro `^6.4.8`; npm latest is `7.0.2`. Do not upgrade Astro in this story. Astro Actions remain the correct mutation boundary for type-safe backend functions, form actions and input validation. Source: https://docs.astro.build/en/guides/actions/
- Repo pins Drizzle ORM `^0.45.2` and Drizzle Kit `^0.31.10`; both match npm latest. Use Drizzle transactions for atomic order/update/revision rollback and Drizzle Kit for generated SQL migrations if schema changes. Sources: https://orm.drizzle.team/docs/transactions, https://orm.drizzle.team/docs/migrations
- Repo pins Zod `^4.4.3`, matching npm latest. Use Zod schemas/refinements for order JSON/form parsing and keep service validation for stale IDs. Source: https://zod.dev/api
- Repo pins Better Auth `^1.6.20`, matching npm latest. Keep existing `requireRole(CONTENT_ADMIN_ROLES, ...)`; do not introduce parallel auth. Source: https://www.better-auth.com/docs/adapters/drizzle
- Repo pins Playwright `^1.61.0`; npm latest is `1.61.1`. Keep existing project test commands and Chromium coverage; no Playwright upgrade is required for this story. Source: https://playwright.dev/docs/release-notes

### Testing Requirements

Required before moving to review:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-media.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts tests/e2e/admin-comparison-tables.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`

Recommended before review:

- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor can filter/search/order Sample Websites; Sales cannot direct-post the order action with otherwise-valid payload.
- Filter changes preserve search text and pagination/filter query params behave predictably.
- No-match admin state keeps filters visible and reset available.
- Order update persists draft order, syncs existing published sample order, rejects invalid/stale/duplicate payloads and rolls back on partial failure.
- Public `/website-mau` industry filtering reads only published/fallback public helper data, handles empty industries safely and does not expose draft/hidden samples.
- Home and Giai Phap featured sample sections keep published-order behavior and do not render empty wrappers.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 4.4: Sample Website Ordering and Industry Filters`
- Epic 4 context: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`
- Neighbor Story 4.3: `_bmad-output/implementation-artifacts/4-3-sample-website-crud-and-media-references.md`
- Neighbor Story 4.5 scope boundary: `_bmad-output/planning-artifacts/epics.md#Story 4.5: Publish Commercial Content to Public Surfaces`
- PRD FR-15: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.6 Sample Website Management`
- PRD NFR-8: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`
- PRD addendum content model: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md`
- Architecture boundaries and data flow: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Architecture sample module mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX filter/list patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- UX state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- Design admin components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Service package order precedent: `src/components/admin/pricing/ServicePackageOrderControls.astro`, `src/server/pricing/schemas.ts`, `src/server/pricing/service.ts`
- Existing sample code to inspect before implementation: `src/server/samples/*`, `src/actions/samples.ts`, `src/pages/admin/samples/index.astro`, `src/components/admin/samples/*`, `src/pages/website-mau.astro`, `src/pages/index.astro`, `src/pages/giai-phap.astro`, `tests/e2e/admin-sample-websites.spec.ts`

### Project Structure Notes

- Alignment: Story 4.4 belongs entirely in the existing `samples` domain introduced by Story 4.3.
- Detected variance: architecture mentions React islands as an option, but current samples/pricing/admin surfaces are Astro form driven. Prefer Astro/server forms and small inline scripts unless implementation proves richer state is necessary.
- Detected variance: current code stores `displayOrder` per sample form already. Story 4.4 should keep per-sample draft save but add a safer multi-row ordering workflow so list/public order can be managed efficiently.
- Detected variance: `src/data/content.ts` static sample industries are fallback-only after published sample snapshots exist.

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, addendum, architecture, UX design, implementation readiness report, completed Stories 2.3, 4.1, 4.2, 4.3, current repository inspection, npm version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line` failed RED first because `updateSampleWebsiteOrder` export did not exist.
- `npm run check` passed.
- `npm run build` passed.
- `$env:BETTER_AUTH_URL='http://127.0.0.1:4322'; npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line` passed: 16 passed.
- `$env:BETTER_AUTH_URL='http://127.0.0.1:4322'; npm run test:e2e -- tests/e2e/admin-media.spec.ts tests/e2e/admin-service-packages.spec.ts tests/e2e/admin-comparison-tables.spec.ts tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` passed: 53 passed, 14 skipped.
- `$env:BETTER_AUTH_URL='http://127.0.0.1:4322'; npm run test:e2e -- --project=chromium --reporter=line` passed: 139 passed, 38 skipped.
- Note: focused and regression Playwright runs used port 4322 because a stale local node process was listening on port 4321 on `::1` while `127.0.0.1:4321` did not respond.
- Review patch verification: `npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium` passed: 19 passed.
- Review patch verification: `npm run check` passed.
- Review patch verification: `npm run build` passed.
- Review patch verification: `npm run test:e2e -- --project=chromium` passed: 142 passed, 38 skipped.

### Completion Notes List

- Added admin sample search/industry/visibility filtering with preserved query params, pagination links and no-match reset state.
- Added sample order schema/action/service with strict parsing, duplicate rejection, stale-id prevalidation, advisory-lock transaction behavior, published snapshot `displayOrder` sync only and `sample_website` revision records.
- Added admin filter and order controls for sample websites.
- Extended public sample helper and `/website-mau` to support industry filtering, public industry chips, fallback filtering and published no-match behavior without reading draft/admin sample paths.
- Extended sample website E2E/source-contract coverage and ran focused, required regression and full Chromium suites.
- Applied all 10 Story 4.4 code-review patches and moved the story to done.

### File List

- `_bmad-output/implementation-artifacts/4-4-sample-website-ordering-and-industry-filters.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/samples.ts`
- `src/components/admin/samples/SampleWebsiteFilters.astro`
- `src/components/admin/samples/SampleWebsiteList.astro`
- `src/components/admin/samples/SampleWebsiteOrderControls.astro`
- `src/pages/admin/samples/index.astro`
- `src/pages/website-mau.astro`
- `src/server/samples/public.ts`
- `src/server/samples/queries.ts`
- `src/server/samples/samples.types.ts`
- `src/server/samples/schemas.ts`
- `src/server/samples/service.ts`
- `tests/e2e/admin-sample-websites.spec.ts`

## Change Log

- 2026-06-25: Created Story 4.4 and marked it ready for development.
- 2026-06-25: Implemented Story 4.4 sample ordering, admin filters, public industry filtering and verification; marked ready for review.
- 2026-06-25: Applied Story 4.4 review patches, re-ran verification and marked done.
