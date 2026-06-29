---
baseline_commit: NO_VCS
---

# Story 4.3: Sample Website CRUD and Media References

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn tạo và chỉnh sửa các website mẫu,  
để PSB có thể hiển thị ví dụ phù hợp theo ngành mà không cần sửa code.

## Acceptance Criteria

1. Given một user có quyền nội dung mở Sample Website Management, when trang load, then họ thấy danh sách website mẫu hiện có với tên, ngành, giá từ, trạng thái hiển thị, lifecycle publish, media summary và updated metadata; Sales không thấy nav này và direct URL/action bị từ chối.
2. Given user tạo hoặc chỉnh sửa một sample, when họ nhập name, industry, starting price, short description, thumbnail reference, desktop/mobile image references, demo link, quote CTA label/href và visibility, then field bắt buộc được đánh dấu rõ và save draft cho phép giữ incomplete draft hợp lý mà không chạm public site.
3. Given user submit sample draft hợp lệ, when save draft thành công, then sample được persist trong admin list, dirty input được giữ khi validation/persistence lỗi, server tự sinh id cho sample mới, và revision `sample_website` được ghi với before/after draft state.
4. Given demo link, quote CTA hoặc media reference không hợp lệ, when user save hoặc publish, then field-level error xuất hiện cạnh field liên quan, attempted input vẫn còn trong form, và invalid data không được ghi vào published snapshot.
5. Given user xem preview sample card trong admin, when kiểm tra desktop/tablet/mobile, then thumbnail/desktop/mobile reference được trình bày dễ đọc, broken/blank media có fallback rõ, và layout không làm vỡ viewport ngang ngoài ý muốn.
6. Given user publish một sample draft hợp lệ, when write hoàn tất, then published snapshot được cập nhật qua sample-specific service, public Website mẫu/featured sample blocks chỉ đọc snapshot đã publish qua public helper, revision `sample_website` được ghi, và các draft edit sau đó không leak ra public cho tới publish tiếp theo.
7. Given user ẩn hoặc lưu trữ một sample, when action được confirm bằng tên sample và hậu quả public, then record không bị hard-delete, admin vẫn trace được qua list/filter/revision, và public helper loại bỏ sample khỏi output sau khi hidden/archived state được publish.
8. Given user mở route dashboard quick action hoặc metric link như `/admin/samples?action=create` hoặc `/admin/samples?visibility=public`, when page render, then UI đưa họ tới đúng trạng thái tạo hoặc list đã lọc theo lifecycle/status mà không cần triển khai industry ordering/filter đầy đủ của Story 4.4.

## Tasks / Subtasks

- [x] Thêm sample website schema và migration (AC: 1, 2, 3, 6, 7)
  - [x] Tạo `src/db/schema/samples.ts` và export từ `src/db/schema/index.ts`; generate Drizzle migration bằng `npm run db:generate`, không sửa migration cũ.
  - [x] Thêm bảng draft/admin `sample_websites` với tối thiểu: `id`, `name`, `industry`, `priceFrom` hoặc `startingPrice`, `shortDescription`, `thumbnailRef`, `desktopImageRef`, `mobileImageRef`, `demoHref`, `quoteCtaLabel`, `quoteCtaHref`, `visibility`, `displayOrder`, `updatedByUserId`, `publishedByUserId`, `createdAt`, `updatedAt`, `publishedAt`.
  - [x] Thêm bảng published snapshot `published_sample_websites` hoặc shape tương đương để public pages đọc một snapshot nhất quán, không đọc draft/admin table.
  - [x] Published snapshot phải giữ đủ metadata/visibility để phân biệt "chưa từng publish" với "đã publish nhưng tất cả rows đang hidden/archived"; nếu không, public fallback có thể hồi sinh sample tĩnh sai.
  - [x] Dùng lifecycle tương thích pricing hiện có: `draft`, `visible`, `hidden`, `archived`; UI có thể label `visible` là "Công khai/Hiển thị" theo ngữ cảnh.
  - [x] Soft delete là `visibility = "archived"`; không hard-delete sample rows trong story này.
  - [x] Thêm index cho `visibility`, `displayOrder`, `industry`, `updatedAt`, `publishedAt` đủ cho list 25 item/page và public reads.

- [x] Thêm sample server contracts trong domain riêng (AC: 1, 2, 3, 4, 6, 7, 8)
  - [x] Tạo `src/server/samples/{samples.types.ts,schemas.ts,queries.ts,service.ts,public.ts}` hoặc tên tương đương nhất quán với repo.
  - [x] `schemas.ts` dùng Zod cho action payloads: save draft, publish sample, archive sample, list filter/page params nếu cần.
  - [x] Reuse `isSafeCtaHref` từ `@server/content/schemas` cho CTA; demo link phải là safe `http(s)` hoặc site-root URL, không nhận `javascript:`, `data:`, `mailto:`, protocol-relative `//`, backslash hoặc hash-only placeholder.
  - [x] Reuse media validators từ `@server/media/schemas`; thumbnail/desktop/mobile chỉ nhận image refs (`svg/png/webp/jpg/jpeg/avif`, loại document/PDF và không biến Story 4.3 thành upload/picker).
  - [x] Save draft được phép incomplete nhưng vẫn validate max length, URL/media format nếu field có giá trị; publish phải require name, industry, price, short description, thumbnail, desktop/mobile images, demo link và quote CTA pair.
  - [x] Services đề xuất: `saveSampleWebsiteDraft`, `publishSampleWebsite`, `archiveSampleWebsite`, `getSampleWebsiteAdminList`, `getSampleWebsiteDraftById`, `getPublishedSampleWebsites`.
  - [x] Mọi write chạy trong transaction; nếu revision write lỗi thì rollback write chính, không commit xong rồi trả failure giả.
  - [x] Record revisions trong service với `entityType: "sample_website"` cho draft save, publish và archive.

- [x] Thêm Astro Actions cho sample mutations (AC: 1, 3, 4, 6, 7)
  - [x] Tạo `src/actions/samples.ts`, export `samples` từ `src/actions/index.ts`.
  - [x] Mỗi action dùng `defineAction({ accept: "form", input, handler })`, enforce `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)` và truyền `actorUserId` vào service.
  - [x] Action names đề xuất: `saveSampleWebsiteDraft`, `publishSampleWebsite`, `archiveSampleWebsite`.
  - [x] Result shape nhất quán với pricing/media: success trả `values`/`item` hoặc `draft`, `message`; failure trả `values`/`draft`, `fieldErrors?`, `formError`, `retryable?`, `blockers?` khi publish bị chặn.
  - [x] Sales direct-post phải bị deny bằng otherwise-valid payload và không mutate DB.

- [x] Thay `/admin/samples` placeholder bằng CRUD admin UI (AC: 1, 2, 3, 4, 5, 7, 8)
  - [x] Update `src/pages/admin/samples/index.astro`; giữ `prerender = false` và `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`.
  - [x] Tạo components trong `src/components/admin/samples/`, ví dụ `SampleWebsiteList.astro`, `SampleWebsiteForm.astro`, `SampleWebsitePublishPanel.astro`, `SampleWebsitePreview.astro`.
  - [x] Dùng admin primitives hiện có: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, `.form-field`, `.admin-field-help`, `.admin-button-*`.
  - [x] UI phải hiển thị list 25 item/page, empty/no-match states, create intent từ `?action=create`, status/lifecycle badges, updated/published timestamps và row edit entry.
  - [x] Hỗ trợ filter tối thiểu theo visibility/lifecycle để dashboard link `?visibility=public` có nghĩa; không triển khai industry filtering, public industry groups hoặc drag/drop ordering của Story 4.4.
  - [x] Form group field theo ý định người dùng: "Thông tin chính", "Media", "Demo & CTA", "Trạng thái"; label luôn hiện, required markers rõ, lỗi cạnh field.
  - [x] Draft save/publish failure phải giữ toàn bộ input; không clear form sau lỗi.
  - [x] Archive/hide destructive action phải confirm bằng tên sample và nêu hậu quả public sau publish.

- [x] Wire public-safe sample rendering (AC: 5, 6, 7)
  - [x] `src/server/samples/public.ts` là public helper duy nhất cho sample data; public pages không import admin queries/actions/Drizzle.
  - [x] Helper đề xuất `getPublishedSampleWebsites(options?)` trả `{ source: "published" | "fallback", items }`.
  - [x] Trước publish lần đầu hoặc DB unavailable trong public runtime, fallback sang `sampleWebsites` từ `src/data/content.ts`; sau khi đã có published snapshot, hidden/archived rows không được hồi sinh hardcoded fallback.
  - [x] Helper phải kiểm tra snapshot existence bằng toàn bộ published rows/marker, không chỉ số visible rows, để trạng thái intentionally empty vẫn không fallback về data tĩnh.
  - [x] Update `/website-mau` sample library để dùng public helper, giữ fixed page section visibility/copy từ `getPublishedFixedPageContent`.
  - [x] Update `/`, `/giai-phap` featured/sample blocks nếu chúng render sample cards từ `sampleWebsites`; giữ current section item overrides nhưng source entity data phải là public-safe helper.
  - [x] Nếu media ref trống/broken, dùng `ImagePlaceholder` hoặc fallback hiện có; không fetch remote media server-side và không render draft-only refs.
  - [x] Preserve responsive public card behavior: mobile card xếp dọc, CTA không overflow, image area có stable dimensions.

- [x] Revision, dashboard và lifecycle integration (AC: 1, 3, 6, 7, 8)
  - [x] Reuse existing `src/server/revisions` allowlist (`sample_website` đã tồn tại); không tạo revisions table mới.
  - [x] `/admin/revisions` đã có label/filter `sample_website`; sample services chỉ cần ghi revision đúng shape.
  - [x] Dashboard hiện có metric/quick action trỏ tới `/admin/samples?visibility=public` và `/admin/samples?action=create`; story này có thể giữ metric count tĩnh nếu dashboard aggregation chưa được scope, nhưng route phải xử lý các query đó tử tế.
  - [x] Lifecycle labels cần phân biệt "Chưa publish", "Công khai", "Có thay đổi nháp", "Ẩn", "Lưu trữ" bằng text label, không chỉ màu.

- [x] Thêm focused tests và verification (AC: 1, 2, 3, 4, 5, 6, 7, 8)
  - [x] Tạo `tests/e2e/admin-sample-websites.spec.ts` với source-contract, service và DB-backed role coverage theo pattern `admin-media`, `admin-service-packages`, `admin-comparison-tables`.
  - [x] Test schema/migration có `sample_websites`, published snapshot, visibility checks/indexes, schema index export.
  - [x] Test action namespace `samples`, role guard `CONTENT_ADMIN_ROLES`, `/admin/samples` không còn placeholder và dùng admin primitives.
  - [x] Test save draft persists fields/media/CTA/visibility, server generates IDs, invalid fields preserve attempted values, and revision `sample_website` is recorded.
  - [x] Test publish blocks missing required fields, invalid media, invalid demo/CTA and archived/hidden publish where applicable; successful publish writes coherent snapshot and revision.
  - [x] Test archive/hide is soft state, requires confirmation in UI/source contract, records revision and does not hard-delete.
  - [x] Test public helper fallback before first publish/DB unavailable, published output after publish, no draft/admin imports in `/`, `/giai-phap`, `/website-mau`, and hidden/archived samples excluded after publish.
  - [x] Run required validation listed below before moving story to review.

### Review Findings

- [x] [Review][Patch] Public sample sections can render section-only cards or empty wrappers when published samples are intentionally empty [`src/pages/index.astro:74`]
- [x] [Review][Patch] Published sample media references are not rendered on public sample cards [`src/pages/website-mau.astro:84`]
- [x] [Review][Patch] Admin public filter reads draft visibility instead of the published snapshot used by public pages [`src/server/samples/queries.ts:222`]
- [x] [Review][Patch] Admin sample list caps at 25 records without pagination or next-page access [`src/server/samples/queries.ts:211`]

## Dev Notes

### Current Repository State

- Workspace hiện không phải Git repository; story dùng `baseline_commit: NO_VCS` và không thể dựa vào git diff/commit history.
- `project-context.md` không tồn tại; context lấy từ PRD, epics, architecture, UX docs, completed stories và code inspection.
- Story 4.1 và 4.2 đã hoàn tất. Pricing domain hiện có draft/published split, public helpers, publish validation, advisory-lock write flow và revision capture trong `src/server/pricing/*`.
- `/admin/samples/index.astro` hiện chỉ là placeholder có `requireRole(CONTENT_ADMIN_ROLES, ...)` và copy nói không đọc/ghi sample data.
- `src/server/auth/permissions.ts` đã có nav/route `/admin/samples` cho Admin và Editor; Sales bị loại khỏi content nav.
- `src/actions/index.ts` hiện export `content`, `media`, `pricing`, `settings`, `users`; Story 4.3 cần thêm `samples`.
- `src/db/schema/index.ts` hiện export auth/media/pages/pricing/revisions/settings; Story 4.3 cần export samples.
- `src/server/revisions/revisions.types.ts` đã có `sample_website` trong `REVISION_ENTITY_TYPES` và `CONTENT_REVISION_ENTITY_TYPES`.
- `src/pages/admin/revisions.astro` đã có label/filter cho `sample_website`.
- Dashboard hiện có metric/action trỏ tới `/admin/samples?visibility=public` và `/admin/samples?action=create`, nhưng count vẫn là static zero.
- Public sample data hiện là `sampleWebsites` hardcoded trong `src/data/content.ts`.
- `/website-mau.astro` dùng `sampleWebsites` trực tiếp cho sample library, đồng thời đã dùng `getPublishedComparisonTable("quick")` và `getPublishedServicePackages()`.
- `/index.astro` và `/giai-phap.astro` cũng render featured/sample cards từ `sampleWebsites` hoặc fixed section items; cần chuyển entity data qua public-safe sample helper nếu Story 4.3 publish public samples.
- Existing source files có một số chuỗi tiếng Việt bị mojibake từ trước. Không biến story này thành encoding cleanup; chỉ sửa copy trong file đang touch khi thật sự cần và verify bằng tests.

### Source Requirements

- Epic 4 yêu cầu PSB quản lý service packages, comparison tables và sample websites xuất hiện trên public pages. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`]
- Story 4.3 yêu cầu Admin/Editor tạo/sửa Sample Website entries với media references, demo link, quote CTA, status, soft delete/archive và Sales denial. [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.3: Sample Website CRUD and Media References`]
- FR-14 yêu cầu mỗi Sample Website có tên, ngành nghề, giá từ, mô tả ngắn, thumbnail, desktop/mobile images, demo link, CTA báo giá và trạng thái nháp/công khai/ẩn. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.6 Sample Website Management`]
- PRD content model cho biết Sample Website có thể tham chiếu Media Asset cho thumbnail, desktop preview và mobile preview. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.3 Core Entity Relationships`]
- FR-30/FR-32 yêu cầu Sample Website có revision và public website chỉ hiển thị nội dung đã publish. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`]
- NFR-6/NFR-7 yêu cầu field-level validation và save failure giữ dirty state. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]
- NFR-8 yêu cầu Sample Website list phân trang 25 item/page và filter/search đáp ứng dưới 1 giây với dữ liệu MVP dưới 5.000 rows. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`]
- Architecture đặt Sample Website Management tại `src/pages/admin/samples`, `src/actions/samples.ts`, `src/server/samples`, `src/components/admin/samples`, `src/db/schema/samples.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]
- Architecture boundary: actions -> Zod -> role guard -> domain service -> Drizzle transaction -> revision; public pages chỉ đọc public-safe helpers. [Source: `_bmad-output/planning-artifacts/architecture.md#Data Flow`]
- UX yêu cầu admin Website mẫu là CRUD sample website, ngành nghề, giá từ, hình ảnh, demo link, thứ tự, visibility; full media library là MVP-2. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Admin Information Architecture`]
- UX component/state patterns yêu cầu data table, form-field, editor-panel, status badge text labels, destructive confirmation, toast không thay validation, hidden/archived vẫn thấy qua admin filter và public không render. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`]

### Suggested Data Contract

Implementation may adjust names, but preserve behavior and public/draft separation:

```ts
type SampleWebsiteVisibility = "draft" | "visible" | "hidden" | "archived";

interface SampleWebsiteDraftValues {
  id?: string;
  name: string;
  industry: string;
  priceFrom: string;
  shortDescription: string;
  thumbnailRef: string;
  desktopImageRef: string;
  mobileImageRef: string;
  demoHref: string;
  quoteCtaLabel: string;
  quoteCtaHref: string;
  visibility: SampleWebsiteVisibility;
  displayOrder: number;
}

interface PublishedSampleWebsite {
  id: string;
  name: string;
  industry: string;
  priceFrom: string;
  shortDescription: string;
  thumbnailRef: string;
  desktopImageRef: string;
  mobileImageRef: string;
  demoHref: string;
  quoteCtaLabel: string;
  quoteCtaHref: string;
}
```

Use `randomUUID()` server-side for new rows if no existing id helper is introduced. Do not trust client-provided IDs for create.

### Service And Publish Contract

- Keep sample logic in `src/server/samples`, not in pricing/content/media domains.
- Public helper should map current fallback `sampleWebsites` shape (`name`, `industry`, `price`, `caption`) into the new public model when no published snapshot exists.
- Save draft should record a `draft_saved` revision against draft/admin state.
- Publish should load draft from DB, validate server-side, write/update published snapshot, mark draft `publishedAt`/`publishedByUserId`, and record `published` revision with previous published snapshot.
- Archive should set `visibility: "archived"` on draft/admin row and record `archived` revision. If sample had a published snapshot, public removal occurs only after publish of the archived/hidden state or a sample-specific publish service explicitly removes/deactivates the published row in the same transaction.
- Do not publish directly from client payload; publish uses persisted draft state.
- Public helper must exclude hidden/archived published samples. It must not read `sample_websites` draft rows.
- If all previously published samples become hidden/archived, public helper returns empty items or an intentional empty state; do not resurrect hardcoded fallback after first successful publish snapshot exists.

### Admin UI And UX Requirements

- Admin surface should feel like a dense internal tool: no landing hero, no public marketing section classes, no card-inside-card.
- Use form inputs/selects/checkboxes, not fake disabled affordances. Use icon buttons only if an icon library already fits; current admin patterns are text/form-first.
- For media fields, show helper copy with allowed image formats and link/reference examples. Do not render arbitrary external image thumbnails; local site-root previews can be small and must gracefully fall back.
- Preview should show how the sample card reads with current draft values and media fallbacks, but preview does not change public output.
- Dirty state / leave confirmation is recommended if client script is introduced. At minimum, all failed submissions must preserve attempted values.
- Status badges must include text. Labels should distinguish visibility from lifecycle so a `visible` draft with unpublished changes is not mislabeled as fully public.
- Keep phone authoring modest. Tablet/desktop must be usable for list/edit; public sample cards must remain clean on mobile.

### Previous Story Intelligence

- Story 2.3 established minimal media reference validation and `/admin/media`. Reuse it; do not add upload, storage provider, full picker, search/delete media library, local file writes, arbitrary external thumbnails, or media hard-delete behavior.
- Story 2.3 review learning: reject protocol-relative, backslash, unsupported extension and unsafe schemes; direct-post auth tests must use otherwise-valid payloads.
- Story 4.1 established server-generated IDs, draft/published split, public helpers with fallback before first publish, and service-level revision capture for commercial content.
- Story 4.1 review learning: public package cards use published snapshots, not fixed-page section item text as source of truth.
- Story 4.2 established comparison tables in pricing domain and public `website-mau`/`giai-phap` comparison rendering through `@server/pricing/public`; do not regress those imports or fallback semantics.
- Story 4.2 review learning: guard ownership before update/upsert, scope destructive/order mutations by parent/key, mark parent lifecycle dirty after child mutations, reject duplicate display orders, reconcile dynamic UI state before serialization, and use compatible advisory locks where related commercial writes race.
- Story 4.3 should not modify pricing package/comparison behavior beyond regressions/tests.

### Anti-Patterns And Scope Boundaries

- Do not use draft/admin sample data on public pages.
- Do not make public pages depend on `src/server/samples/queries.ts`, `src/actions/samples.ts`, Drizzle tables or admin action result shapes.
- Do not break Story 4.1 service package behavior, published package fallback, hidden/archived package filtering or Story 4.2 comparison public helper.
- Do not implement Story 4.4 industry filtering/order management beyond minimal route query handling needed for dashboard links and list usability.
- Do not implement Story 4.5 bulk commercial publish, global commercial publish dashboard, approval workflow, restore/diff UI or multi-entity publish orchestration.
- Do not implement full Media Library, upload endpoint, drag/drop, storage provider, media delete/reference usage graph or picker modal.
- Do not introduce React, TanStack Query, REST API layer, cache, queue or new UI library unless architecture is updated.
- Do not call Drizzle from `.astro` pages/components.
- Do not edit `src/data/content.ts` as the new source of truth; keep it only as pre-publish/runtime fallback.
- Do not touch `PricingTable.astro`, comparison rendering or service package public helpers unless a focused regression requires a tiny compatibility change.
- Do not use public-page hero/landing classes in admin screens.
- Do not hard-delete sample rows.

### Expected File Changes

Likely new files:

- `src/actions/samples.ts`
- `src/db/schema/samples.ts`
- `src/server/samples/samples.types.ts`
- `src/server/samples/schemas.ts`
- `src/server/samples/queries.ts`
- `src/server/samples/service.ts`
- `src/server/samples/public.ts`
- `src/components/admin/samples/SampleWebsiteList.astro`
- `src/components/admin/samples/SampleWebsiteForm.astro`
- `src/components/admin/samples/SampleWebsitePublishPanel.astro`
- `src/components/admin/samples/SampleWebsitePreview.astro`
- `tests/e2e/admin-sample-websites.spec.ts`
- new Drizzle migration and meta snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/4-3-sample-website-crud-and-media-references.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/index.ts`
- `src/db/schema/index.ts`
- `src/pages/admin/samples/index.astro`
- `src/pages/website-mau.astro`
- `src/pages/index.astro`
- `src/pages/giai-phap.astro`
- possibly `src/server/dashboard/dashboard.queries.ts` if metric count is promoted from static zero in this story
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-shell.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`

Avoid:

- `src/pages/api/media/upload.ts`
- `public/assets/uploads`
- `src/config/site.ts`
- new public sample CRUD routes
- `src/server/pricing/*` changes except regression-safe public imports/tests if needed

### Latest Technical Information

Verified on 2026-06-25 from local `package.json` and official docs:

- Repo pins Astro `^6.4.8`; Astro Actions remain the right mutation boundary for type-safe backend functions, form handling and input validation. Do not upgrade Astro for this story. Source: https://docs.astro.build/en/guides/actions/
- Repo pins Drizzle ORM `^0.45.2` and Drizzle Kit `^0.31.10`; use Drizzle transactions for atomic writes/rollbacks and generate migrations through Drizzle Kit. Sources: https://orm.drizzle.team/docs/transactions, https://orm.drizzle.team/docs/migrations
- Repo pins Zod `^4.4.3`; use Zod schemas/refinements and `safeParse`/flattened errors at action/service boundaries. Sources: https://zod.dev/, https://zod.dev/api
- Repo pins Playwright `^1.61.0`; keep focused E2E/source-contract tests under `tests/e2e` and use the Chromium project commands established by previous stories. Source: https://playwright.dev/docs/release-notes
- Repo uses Better Auth with Drizzle; keep route/action auth through existing `requireRole` helpers and do not add a parallel auth path. Source: https://better-auth.com/docs/adapters/drizzle

### Testing Requirements

Required before review:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-media.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts tests/e2e/admin-comparison-tables.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`

Recommended before review:

- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor can view/mutate Sample Websites; Sales cannot access UI or direct-post actions.
- Draft save persists all FR-14 fields and preserves failed input.
- Invalid media/demo/CTA values show field-level errors and never publish.
- Publish writes a public-safe snapshot, creates `sample_website` revision and updates public sample cards without draft leakage.
- Archive/hide is soft, confirm-protected, revisioned and public-safe after publish.
- Public pages use only `@server/samples/public` for sample entity data and keep pricing comparison/package helpers intact.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 4.3: Sample Website CRUD and Media References`
- Epic 4 context: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`
- Neighbor Story 4.4 scope boundary: `_bmad-output/planning-artifacts/epics.md#Story 4.4: Sample Website Ordering and Industry Filters`
- Neighbor Story 4.5 scope boundary: `_bmad-output/planning-artifacts/epics.md#Story 4.5: Publish Commercial Content to Public Surfaces`
- PRD FR-14/FR-15: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.6 Sample Website Management`
- PRD entity relationships: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.3 Core Entity Relationships`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD FR-30/FR-32 and NFRs: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- Architecture boundaries and data flow: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Architecture sample module mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX admin IA and component/state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md`
- Design components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Media foundation: `_bmad-output/implementation-artifacts/2-3-minimal-media-url-and-asset-reference-handling.md`
- Pricing/package foundation: `_bmad-output/implementation-artifacts/4-1-service-package-management.md`
- Comparison foundation: `_bmad-output/implementation-artifacts/4-2-comparison-table-management.md`
- Existing code to inspect before implementation: `src/pages/admin/samples/index.astro`, `src/data/content.ts`, `src/pages/website-mau.astro`, `src/pages/index.astro`, `src/pages/giai-phap.astro`, `src/server/media/*`, `src/server/revisions/*`, `src/server/pricing/public.ts`, `src/actions/index.ts`, `src/db/schema/index.ts`

### Project Structure Notes

- Alignment: Story 4.3 belongs in a new `samples` domain, separate from pricing/content/media but reusing media and revision helpers.
- Detected variance: architecture mentions media upload endpoint as possible route semantics, but Story 2.3 explicitly deferred upload/storage/picker. Story 4.3 should keep URL/reference fields only.
- Detected variance: architecture lists React islands as an option, but current admin pricing/media surfaces work with Astro forms and small inline scripts. Prefer Astro/server forms unless sample preview/edit state truly needs richer client behavior.
- Detected variance: public sample cards are static arrays today. After Story 4.3, static arrays should remain fallback only, not the source of truth once published sample snapshots exist.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line` (RED): failed on missing `src/server/samples/public` before implementation.
- `npm run db:generate`: generated Drizzle migration for `sample_websites` and `published_sample_websites`.
- `npm run check`: initially caught missing Astro frontmatter and result union typing issues; fixed and reran with 0 errors/warnings/hints.
- `npm run build`: passed.
- `npm run test:e2e -- tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line`: 11 passed.
- `npm run test:e2e -- tests/e2e/admin-media.spec.ts tests/e2e/admin-service-packages.spec.ts tests/e2e/admin-comparison-tables.spec.ts tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`: 53 passed, 14 skipped.
- `npm run test:e2e -- --project=chromium --reporter=line`: 134 passed, 38 skipped.
- Code review patch verification: `npm run check`, `npm run build`, focused sample spec, related admin regressions, and full Chromium suite all passed again on 2026-06-25.

### Completion Notes List

- Added a dedicated Sample Website domain with draft/admin and published snapshot tables, Zod validation, role-guarded Astro actions, transactional services, and `sample_website` revision capture for save, publish, and archive.
- Replaced `/admin/samples` placeholder with CRUD-oriented admin UI using existing admin primitives, list/filter/create query handling, field-level errors, publish blockers, archive confirmation, and mobile-readable draft preview.
- Wired public sample cards through `getPublishedSampleWebsites()` on `/`, `/giai-phap`, and `/website-mau`; static `sampleWebsites` now stays inside the public helper as pre-publish/runtime fallback only.
- Preserved Story 4.1/4.2 commercial behavior with focused regression coverage for service packages, comparison tables, media, shell, dashboard, and revisions.
- Addressed code review findings: public sample sections now require published items, public cards render published media refs with fallback, admin public filter reads published snapshots, and admin sample list has previous/next pagination.

### File List

- `_bmad-output/implementation-artifacts/4-3-sample-website-crud-and-media-references.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0015_foamy_warpath.sql`
- `drizzle/meta/0015_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/index.ts`
- `src/actions/samples.ts`
- `src/components/SampleWebsiteMedia.astro`
- `src/components/admin/samples/SampleWebsiteForm.astro`
- `src/components/admin/samples/SampleWebsiteList.astro`
- `src/components/admin/samples/SampleWebsitePreview.astro`
- `src/components/admin/samples/SampleWebsitePublishPanel.astro`
- `src/db/schema/index.ts`
- `src/db/schema/samples.ts`
- `src/pages/admin/samples/index.astro`
- `src/pages/giai-phap.astro`
- `src/pages/index.astro`
- `src/pages/website-mau.astro`
- `src/server/samples/public.ts`
- `src/server/samples/queries.ts`
- `src/server/samples/samples.types.ts`
- `src/server/samples/schemas.ts`
- `src/server/samples/service.ts`
- `tests/e2e/admin-sample-websites.spec.ts`

### Change Log

- 2026-06-25: Created Story 4.3 and marked it ready for development.
- 2026-06-25: Implemented Sample Website CRUD, published snapshot rendering, revision capture, migration, admin UI, public helper wiring, and regression coverage; marked ready for review.
- 2026-06-25: Resolved code review patch findings and marked Story 4.3 done.
