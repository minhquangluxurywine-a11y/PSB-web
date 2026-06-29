---
baseline_commit: NO_VCS
---

# Story 3.3: Fixed Section Editor and Section Visibility

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn chỉnh các section theo template cố định của từng trang,  
để PSB có thể cập nhật nội dung trang mà không cần dùng page builder tự do nhiều rủi ro.

## Acceptance Criteria

1. Với một trang có schema section cố định, khi người dùng mở section editor, hệ thống chỉ cho chỉnh các section và field được phép bởi schema của trang đó, và không dùng tên database/internal key làm nhãn section hiển thị cho người dùng.
2. Với section có hỗ trợ bật/tắt, khi người dùng tắt section và bản nháp sau đó được publish, projection dùng cho publish/render loại section đó khỏi public rendering, đồng thời dữ liệu đã lưu của section vẫn còn trong admin.
3. Với section quan trọng cho chuyển đổi như contact form, pricing hoặc final CTA, khi người dùng tắt section, UI hiển thị cảnh báo rõ tác động và yêu cầu người dùng xác nhận có chủ ý khi phù hợp.
4. Với section có item lặp lại, khi người dùng đổi thứ tự item, thứ tự được điều khiển bằng số, nút lên/xuống hoặc một cơ chế chính không dùng drag/drop, và thứ tự vẫn được giữ sau khi lưu.
5. Với field section bắt buộc bị thiếu, khi chạy publish validation cho trang, publish bị chặn bằng field-level errors và publish checklist. Story 3.5 sẽ gắn validation này vào Publish action thật.

## Tasks / Subtasks

- [x] Mở rộng draft model hiện có cho fixed sections (AC: 1, 2, 4, 5)
  - [x] Cập nhật `src/db/schema/pages.ts` bằng một cột JSONB nullable trên bảng `pages`, tên khuyến nghị: `sectionsDraft: jsonb("sections_draft").$type<PageSectionsDraftState>()`.
  - [x] Không tạo song song `page_content` hoặc `page_sections` persistence system trừ khi JSONB thật sự không đáp ứng được fixed-template contract. Story 3.2 đã xác lập `pages` row là draft source cho fixed-page content.
  - [x] Giữ tên DB dạng snake_case và TypeScript/service/action values dạng camelCase.
  - [x] Generate migration kế tiếp bằng `npm run db:generate`; nếu Drizzle cần env, dùng temporary local `DATABASE_URL` giống cách Story 3.2 đã làm.
  - [x] Save section draft phải giữ nguyên SEO/hero fields, `status`, `publishedAt`, `publishedByUserId`, `createdAt` và public-route behavior hiện có.

- [x] Thêm fixed section schema, defaults và publish projection helpers (AC: 1, 2, 4, 5)
  - [x] Thêm `src/server/content/page-sections.ts` hoặc file tương đương làm single source of truth cho section definitions, page-to-section mapping, default section draft values, section labels, criticality và repeatable item metadata.
  - [x] Tạo defaults từ public content hiện tại trong `src/pages/*.astro`, `src/data/content.ts`, `src/config/site.ts` và SEO/hero defaults của Story 3.2. Không parse Astro files ở runtime.
  - [x] Chỉ model fixed-schema sections. Không cho tạo section tùy ý, block layout tùy ý hoặc page-builder behavior.
  - [x] Không duplicate hero editor của Story 3.2. Hero fields do `PageSeoHeroForm` quản lý; section publish validation có thể đọc hero values nhưng section form không được tạo data source thứ hai cho hero.
  - [x] Thêm helper thuần như `getPublishablePageSections(draft)` để trả về enabled sections đã sort theo `order` và enabled/reordered repeatable items. Story 3.5 sẽ dùng projection này cho public rendering.
  - [x] Thêm helper thuần như `validatePageContentForPublish({ seoHero, sections })` hoặc `validatePageSectionsForPublish(...)` để trả về checklist và field-level errors cho required fields bị thiếu hoặc critical sections bị tắt.

- [x] Thêm section draft validation và action/service write path (AC: 1, 2, 3, 4, 5)
  - [x] Mở rộng `src/server/content/content.types.ts` với `PageSectionDefinition`, `PageSectionDraftState`, `PageSectionDraftValues`, field-error và action-result types.
  - [x] Mở rộng `src/server/content/schemas.ts` với `updatePageSectionsDraftSchema` cho Astro Action `accept: "form"`.
  - [x] Ưu tiên flat form fields được parse theo fixed definitions, ví dụ `section__{sectionKey}__enabled`, `section__{sectionKey}__order`, `field__{sectionKey}__{fieldKey}`, `item__{sectionKey}__{itemId}__order`; reject page slug, section key, field key và item id không thuộc schema.
  - [x] Nếu dùng JSON payload field, Zod boundary phải parse JSON string, validate payload theo fixed section definitions và trả stable field paths cho UI errors.
  - [x] Thêm `updatePageSectionsDraft(input, { actorUserId })` trong `src/server/content/service.ts`.
  - [x] Upsert vào `pages` bằng stable page id/slug khi row chưa tồn tại, dùng fixed registry metadata và `status: "draft"`.
  - [x] Khi save sections, chỉ update `sectionsDraft`, `updatedByUserId` và `updatedAt`; giữ nguyên SEO/hero draft columns và publish metadata.
  - [x] Sau khi save thành công, ghi revision `page_content` với `changeType: "draft_saved"`, previous section snapshot, new section snapshot, `entityId` là page slug và `entityLabel` là nhãn trang tiếng Việt.
  - [x] Thêm `actions.content.updatePageSectionsDraft` trong `src/actions/content.ts` với `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)`.

- [x] Thêm section editor UI vào page editor hiện có (AC: 1, 2, 3, 4, 5)
  - [x] Cập nhật `src/pages/admin/pages/[slug].astro` để load `getPageSectionsDraftBySlug(slug)` cùng với SEO/hero draft hiện tại.
  - [x] Giữ `export const prerender = false`, guard `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`, safe 404 cho unknown slug và status metadata panel hiện có.
  - [x] Thêm `src/components/admin/pages/PageSectionsForm.astro` theo pattern Astro form của `PageSeoHeroForm.astro`: persistent labels, helper text, field errors gần field, success/error messages, dirty indicator, giữ submitted input sau lỗi và `beforeunload` protection.
  - [x] Group field theo ý nghĩa public/user intent, không theo database schema. Nhãn hiển thị phải là tiếng Việt dễ hiểu như `Nhóm khách hàng`, `Bảng giá`, `Quy trình`, `Form tư vấn`, `CTA cuối trang`; không hiển thị key như `final_cta`, `service_package_block` hoặc raw column names.
  - [x] Visibility controls phải là toggle/checkbox rõ ràng và có text status. Disabled state không được xóa field data.
  - [x] Với conversion-critical sections, khi tắt phải hiện warning và yêu cầu deliberate confirmation trước khi save, ví dụ checkbox xác nhận người dùng hiểu tác động chuyển đổi.
  - [x] Repeatable item order phải dùng numeric inputs, nút lên/xuống hoặc control chính không drag/drop. Không implement drag/drop làm primitive chính.
  - [x] Hiển thị publish checklist không mutate dữ liệu, tạo từ validation helper. Không thêm Publish button hoặc protected preview route trong story này.
  - [x] Thay informational copy “Story 3.3...” trong `[slug].astro` bằng section editor thật; chỉ giữ scope messaging cho Story 3.4/3.5 nếu cần nói rõ preview/publish chưa active.

- [x] Giữ đúng ranh giới scope cho các story sau (AC: 2, 5)
  - [x] Không đổi public routes trong `src/pages/*.astro` để đọc draft `sectionsDraft`; public rendering từ database thuộc Story 3.5.
  - [x] Không thêm `/admin/preview`, viewport preview controls hoặc public-like draft rendering; Story 3.4 sở hữu preview.
  - [x] Không thêm Publish, unpublish, revision restore/diff, media picker, service package CRUD, sample website CRUD, article CRUD, FAQ CRUD, team CRUD, delete/archive/create-page/duplicate controls hoặc REST API.
  - [x] Không thêm React, React Hook Form, TanStack Query hoặc UI library mới cho story này. Page-content work hiện tại dùng Astro forms và inline scripts nhỏ.
  - [x] Không nới quyền `/admin/pages`; Admin và Editor được edit, Sales và unauthenticated users không được thấy draft data.

- [x] Thêm focused tests và verification (AC: 1, 2, 3, 4, 5)
  - [x] Mở rộng `tests/e2e/admin-pages.spec.ts` hoặc thêm focused page-section editor spec.
  - [x] Test schema/migration contracts: `sections_draft` JSONB tồn tại trên `pages`, migration có column này và schema export typed section draft data.
  - [x] Test fixed section definitions: đúng 6 fixed pages được support; mỗi page chỉ expose allowed sections; labels là user-facing tiếng Việt và không lộ internal key names.
  - [x] Test validation reject unknown page slug, section key, field key và item id.
  - [x] Test disabled section persistence: draft save giữ dữ liệu của disabled section, publish/render projection bỏ disabled section nhưng admin read vẫn giữ fields đã lưu.
  - [x] Test critical-disable confirmation: pricing/service package blocks, contact form, lead/resource form và final CTA yêu cầu warning + intentional confirmation khi bị tắt.
  - [x] Test repeatable item order: numeric/up/down order persist sau save/reload; section editor source không có builder affordance kiểu `drag`/`drop`.
  - [x] Test publish validation helper: missing required section fields và missing existing hero publish-required fields tạo field-level errors + checklist entries; không thêm publish mutation thật.
  - [x] Test action/service bằng mocks: save upsert missing page row, chỉ update section draft metadata, giữ SEO/hero và publish metadata, ghi `page_content` revision.
  - [x] Thêm DB-backed browser coverage khi env vars có cấu hình: Admin hoặc Editor chỉnh section, tắt noncritical section, confirm critical disable, reorder repeatable items, save, reload và thấy persisted values; Sales vẫn bị deny.
  - [x] Chạy `npm run check`, `npm run build`, `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium` và mọi focused spec mới.

### Review Findings

- [x] [Review][Patch] Failed section validation drops submitted draft state and can hide critical-disable confirmation errors [src/pages/admin/pages/[slug].astro:53]
- [x] [Review][Patch] Section validation errors flatten to `sectionsJson` and do not reach per-field UI paths [src/server/content/schemas.ts:177]
- [x] [Review][Patch] Truncated payload can omit fixed sections, items or fields and reset saved values to defaults [src/server/content/page-sections.ts:813]
- [x] [Review][Patch] Section and item order accepts zero, negative, decimal and duplicate values server-side [src/server/content/page-sections.ts:689]
- [x] [Review][Patch] Duplicate allowed item IDs are not rejected before normalization overwrites values [src/server/content/page-sections.ts:716]
- [x] [Review][Patch] Explicit validation tests are missing for unknown page slug, field key, item id and hero publish-required blockers [tests/e2e/admin-page-sections.spec.ts:171]
- [x] [Review][Patch] Section-path user-facing error strings contain mojibake in new messages [src/server/content/schemas.ts:167]

## Dev Notes

### Current Repository State

- Stories 3.1 và 3.2 đã done. Workspace này không phải Git repository, nên dùng `baseline_commit: NO_VCS` và dựa vào file/story inspection thay vì commit history.
- Story 3.1 đã tạo fixed six-page registry, admin page list, stable editor route và bảng `pages`.
- Story 3.2 đã mở rộng chính bảng `pages` với SEO/hero draft columns, thêm `PageSeoHeroForm.astro`, `actions.content.updatePageSeoHeroDraft`, `getPageSeoHeroDraftBySlug()`, `updatePageSeoHeroDraft()`, validation helpers và `page_content` revision capture.
- `/admin/pages/[slug].astro` hiện đã guard route, load page status metadata, xử lý SEO/hero action result, render `PageSeoHeroForm`, và còn một info line nói Story 3.3 sẽ thêm fixed section editing. Thay line đó bằng section form mới.
- Public pages hiện vẫn render hardcoded/static content. Giữ nguyên cho tới Story 3.5.

### Story Scope Boundaries

Trong scope:

- Fixed section schema definitions cho cả 6 public pages.
- Draft editing cho non-hero section fields được phép.
- Section visibility toggles nhưng vẫn giữ dữ liệu.
- Critical-section disable warnings/confirmations.
- Repeatable item ordering bằng non-drag controls.
- Save draft action/service/revision flow.
- Publish validation helper/checklist cho Story 3.5.

Ngoài scope:

- Free-form page builder, arbitrary block creation, drag/drop layout editing hoặc raw database-field editing.
- Hero editor thứ hai hoặc duplicated hero draft storage.
- Public database-backed rendering hoặc publish mutation thật.
- Draft preview route.
- CRUD cho service packages, comparison rows, sample websites, articles, FAQ, team, timeline hoặc media picker; các phần này thuộc story/epic sau.

### Fixed Section Mapping

Dùng PRD page-to-section mapping và public pages hiện tại làm nguồn default schema. Section editor nên model non-hero sections vì hero đã được Story 3.2 xử lý.

| Page | Sections cho Story 3.3 |
|---|---|
| `home` | `Nhóm khách hàng`, `Lợi ích`, `Gói dịch vụ`, `Quy trình`, `Website mẫu nổi bật`, `Giá trị PSB`, `Cam kết`, `CTA cuối trang`, `FAQ` |
| `giai-phap` | `Nhóm khách theo giai đoạn`, `Bảng so sánh gói`, `Kết quả khách hàng nhận được`, `Website mẫu`, `Quy trình`, `FAQ`, `CTA cuối trang` |
| `website-mau` | `Nhóm ngành`, `Thư viện website mẫu`, `Carousel màn hình`, `So sánh nhanh`, `Gói thường chọn`, `CTA cuối trang` |
| `kien-thuc` | `Bài nổi bật`, `Chuyên mục`, `Danh sách bài viết`, `Form tài liệu miễn phí`, `CTA cuối trang` |
| `gioi-thieu` | `Câu chuyện PSB`, `Triết lý`, `Giá trị cốt lõi`, `Tầm nhìn`, `Đội ngũ`, `Timeline`, `CTA cuối trang` |
| `lien-he` | `Lợi ích tư vấn`, `Form tư vấn`, `Liên hệ nhanh`, `Giờ làm việc`, `FAQ`, `CTA cuối trang` |

Critical disable rules:

- Không thể tắt: hero. Hero do Story 3.2 quản lý và không nên xuất hiện như toggleable section ở form này.
- Cảnh báo và yêu cầu confirmation trước save: service package/pricing blocks, comparison table blocks, contact/lead form blocks, lead/resource capture forms và final CTA sections.
- Có thể tắt không cần extra confirmation: audience groups, benefits/value lists, process steps, sample website blocks, article/category lists, FAQ, team/timeline và informational sections.

### Recommended Data Contract

Giữ saved state gọn và schema-driven. Definitions sở hữu labels, allowed fields, validation và criticality; saved draft state chỉ sở hữu user values.

```ts
export type PageSectionFieldType =
  | "text"
  | "textarea"
  | "url"
  | "mediaRef"
  | "reference";

export interface PageSectionFieldDefinition {
  key: string;
  label: string;
  type: PageSectionFieldType;
  requiredForPublish?: boolean;
  maxLength?: number;
  help?: string;
}

export interface PageSectionItemDraft {
  id: string;
  order: number;
  fields: Record<string, string>;
}

export interface PageSectionDraft {
  key: string;
  enabled: boolean;
  order: number;
  fields: Record<string, string>;
  items?: PageSectionItemDraft[];
}

export interface PageSectionsDraftState {
  version: 1;
  sections: PageSectionDraft[];
}
```

Implementation requirements:

- Store section keys, field keys và item ids nội bộ, nhưng render chỉ dùng user-facing labels từ definitions.
- Sort sections và items bằng numeric `order`; normalize duplicate/blank order values deterministic trong validation.
- Draft save có thể cho phép thiếu required-for-publish fields nếu publish validation report rõ. Draft save vẫn phải block unknown keys, unsafe URLs và malformed payloads.
- Giữ disabled sections và fields của chúng trong `sectionsDraft`; chỉ publish/render projection mới filter chúng ra.

### Current File Intelligence

- `src/db/schema/pages.ts` hiện có `seoTitle`, `metaDescription`, hero/CTA/media columns và chưa có section column.
- `src/server/content/queries.ts` hiện trả fixed page status rows và SEO/hero draft values; extend thêm `getPageSectionsDraftBySlug()` thay vì đọc Drizzle trong `.astro` pages.
- `src/server/content/service.ts` hiện có `updatePageSeoHeroDraft()` với transaction, upsert, revision snapshot và retryable failure result; mirror pattern này cho sections.
- `src/actions/content.ts` hiện chỉ có `updatePageSeoHeroDraft`; thêm `updatePageSectionsDraft` dưới cùng `content` action group.
- `src/components/admin/pages/PageSeoHeroForm.astro` đã có local form pattern: `AdminPanel`, field-level errors, `data-initial-snapshot`, dirty indicator và `beforeunload`.
- `tests/e2e/admin-pages.spec.ts` hiện assert placeholder Story 3.3 và không có `SectionEditor`; update các contract này để expect section editor thật trong khi vẫn cấm publish/preview/page-builder controls.

### Architecture Compliance

- Giữ DB access trong `src/server/content`; Astro pages gọi query helpers và render components.
- Admin mutations dùng Astro Actions trong `src/actions/*`, Zod input validation và server-side `CONTENT_ADMIN_ROLES` checks.
- Domain services sở hữu writes, transactions và revision capture. UI components không write Drizzle rows trực tiếp.
- Draft/admin reads phải nằm sau auth guards. Public pages không được đọc draft `sectionsDraft`.
- Dùng generated Drizzle migrations cho schema changes.
- Dùng admin primitives và Tailwind styles hiện có. Không thêm component library.
- Giữ action result shape tương thích page-content patterns hiện có: `{ success, values, message }` hoặc `{ success: false, values, fieldErrors?, formError?, retryable? }`.

### UX Requirements

- Editor nên là CMS surface gọn, dày thông tin, không phải marketing page.
- Group sections theo public meaning và user intent. Không expose database hoặc internal schema names.
- Mọi editable control cần label tiếng Việt cố định, helper text và error text gần field.
- Visibility state phải có text, ví dụ `Đang hiển thị` / `Đã tắt`, không chỉ dựa vào màu.
- Critical disable warning copy nên trực tiếp, ví dụ: `Tắt section này có thể làm giảm chuyển đổi vì khách hàng không còn thấy form/bảng giá/CTA trên bản publish.`
- Save failure phải giữ dirty state và submitted values.
- Publish checklist phải non-mutating và nói rõ publishing thuộc Story 3.5.
- Tablet layout phải dùng được; tránh hover-only controls.

### Previous Story Intelligence

- Story 3.2 review đã sửa dirty-state regression: sau failed save, form phải so submitted values với last saved baseline, không được coi failed values là clean.
- Story 3.2 trim `pageSlug` trước khi service write. Reuse fixed-slug normalization đó.
- Story 3.1 cố ý tránh DB writes từ GET page renders. Giữ rule này: GET có thể show default section values; POST/action mới upsert page row.
- Story 2.5 revision history đã support `page_content`; dùng entity type này thay vì tạo revision type riêng cho section.
- DB-backed E2E flows skip local nếu thiếu env vars nhưng enforced trong CI khi có cấu hình. Theo pattern `pageContentEnvConfigured` hiện có.

### Latest Technical Information

Verified on 2026-06-22 từ local `package.json` và official docs:

- Astro `^6.4.8`: Astro Actions là mutation path hiện có. Actions support typed backend functions và input validation; handler nhận validated input khi có input validator. Sources: https://docs.astro.build/en/guides/actions/ và https://docs.astro.build/en/reference/modules/astro-actions/
- Drizzle ORM `^0.45.2`: PostgreSQL `jsonb()` support `.$type<...>()` cho compile-time insert/select typing, nhưng runtime validation vẫn phải do Zod/service code xử lý. Source: https://orm.drizzle.team/docs/column-types/pg
- Zod `^4.4.3`: Dùng Zod schemas cho nested object/array validation và refinements ở mutation boundary. Source: https://zod.dev/api
- Playwright `^1.61.0`: Tiếp tục dùng focused E2E/source-contract tests trong `tests/e2e/admin-pages.spec.ts`.

### Expected File Changes

Likely new files:

- `src/components/admin/pages/PageSectionsForm.astro`
- `src/server/content/page-sections.ts`
- New Drizzle migration và snapshot trong `drizzle/` và `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/3-3-fixed-section-editor-and-section-visibility.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/content.ts`
- `src/db/schema/pages.ts`
- `src/pages/admin/pages/[slug].astro`
- `src/server/content/content.types.ts`
- `src/server/content/queries.ts`
- `src/server/content/schemas.ts`
- `src/server/content/service.ts`
- `tests/e2e/admin-pages.spec.ts` hoặc focused page-section spec mới
- `drizzle/meta/_journal.json`

Avoid:

- Public route imports của draft section query helpers.
- `src/pages/api/*` page-content endpoints.
- React/RHF/TanStack additions.
- Publish/preview controls làm như later stories đã complete.
- Builder-style words/controls như `add block`, `layout`, `drag`, `drop`, `duplicate page` hoặc `create new page`.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium`
- Mọi focused spec mới, ví dụ `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts --project=chromium`

Recommended:

- Full `npm run test:e2e -- --project=chromium` trước khi chuyển sang review.

Tests must prove:

- Admin/Editor save được section drafts và Sales/unauthenticated users không access được draft data.
- Chỉ allowed sections/fields của fixed page được editable.
- Section data persist theo page và reload đúng.
- Disabled sections giữ saved data và bị omit bởi publish/render projection.
- Critical disable warnings require confirmation.
- Repeatable item order persist mà không dùng drag/drop làm primitive chính.
- Publish validation trả field-level errors và checklist entries, nhưng story này không thêm publish/public rendering.
- SEO/hero editor hiện có vẫn hoạt động.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 3.3: Fixed Section Editor and Section Visibility`
- Epic 3 context: `_bmad-output/planning-artifacts/epics.md#Epic 3: Fixed Public Page Content Management`
- PRD Page Content Management / FR-10: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.4 Page Content Management`
- PRD addendum fixed section model: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md`
- Architecture action/service/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Architecture Page Content mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX content editing model: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Content Editing Model`
- UX state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- Previous completed story: `_bmad-output/implementation-artifacts/3-2-seo-and-hero-editor-for-fixed-pages.md`
- Current public content sources: `src/pages/*.astro`, `src/data/content.ts`, `src/config/site.ts`

### Project Structure Notes

- Alignment: story này extend pattern hiện có trong `src/server/content`, `src/actions/content.ts`, `src/components/admin/pages`, `src/pages/admin/pages`, `src/db/schema/pages.ts` và `tests/e2e/admin-pages.spec.ts`.
- Detected variance: architecture cho phép React islands cho editor phức tạp, nhưng page-content implementation và dependencies hiện tại dùng Astro forms không React. Theo Astro pattern hiện có cho story này để tránh thêm frontend stack risk.
- Không tìm thấy `project-context.md`, nên story này dựa vào PRD, addendum, architecture, UX, epics, implementation readiness notes, completed Stories 3.1/3.2, current repository inspection và official docs.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts --project=chromium --reporter=line` - RED trước triển khai: fail do thiếu `src/server/content/page-sections`.
- `$env:DATABASE_URL='postgres://user:password@localhost:5432/psb_dev'; npm run db:generate` - tạo migration `0011_dazzling_sandman`.
- `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts --project=chromium --reporter=line` - PASS: 8 passed, 2 skipped.
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - PASS: 15 passed, 4 skipped.
- `npm run check` - PASS: 0 errors, 0 warnings, 0 hints.
- `npm run build` - PASS.
- `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - PASS: 23 passed, 6 skipped.
- `npm run test:e2e -- --project=chromium --reporter=line` - PASS: 87 passed, 34 skipped.
- `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts --project=chromium --reporter=line` - PASS sau review patches: 8 passed, 2 skipped.
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - PASS sau review patches: 15 passed, 4 skipped.
- `npm run check` - PASS sau review patches: 0 errors, 0 warnings, 0 hints.
- `npm run build` - PASS sau review patches.
- `npm run test:e2e -- --project=chromium --reporter=line` - PASS sau review patches: 87 passed, 34 skipped.

### Implementation Plan

- Mirror Story 3.2 page-content draft architecture by adding a `sections_draft` JSONB column on `pages`, keeping all writes behind content service/action boundaries and preserving SEO/hero and publish metadata.
- Add a pure fixed-section registry/helper module as the single source of truth for six-page section definitions, defaults, normalization, publish projection and publish validation.
- Render the editor as an Astro form inside the existing admin page editor, using user-facing Vietnamese labels, visibility toggles, critical-disable confirmation, numeric ordering and non-mutating publish checklist output.
- Cover the new behavior with focused section tests, existing admin page source-contract tests, optional DB-backed browser flow coverage and full Chromium regression.

### Completion Notes List

- Added fixed section draft persistence through `pages.sections_draft` and generated Drizzle migration metadata.
- Implemented schema-driven section definitions/defaults for all six fixed public pages, including disabled-section preservation, publishable projection and publish validation checklist/errors.
- Added server validation, content action and service write path for section draft saves with `page_content` revision capture.
- Added `PageSectionsForm.astro` to the existing admin page editor with fixed labels, dirty-state handling, critical confirmation, numeric ordering and no publish/preview/public route changes.
- Added focused tests for schema/migration contracts, definitions, validation, projection, service writes, UI source contract and optional DB-backed browser flow.
- Addressed code review findings: failed section submissions now preserve submitted draft state, nested validation errors map to field-level UI paths, truncated payloads/invalid order/duplicate item cases are rejected, and focused tests cover the missing validation cases.

### File List

- `_bmad-output/implementation-artifacts/3-3-fixed-section-editor-and-section-visibility.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0011_dazzling_sandman.sql`
- `drizzle/meta/0011_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/content.ts`
- `src/components/admin/pages/PageSectionsForm.astro`
- `src/db/schema/pages.ts`
- `src/pages/admin/pages/[slug].astro`
- `src/server/content/content.types.ts`
- `src/server/content/page-sections.ts`
- `src/server/content/queries.ts`
- `src/server/content/schemas.ts`
- `src/server/content/service.ts`
- `tests/e2e/admin-page-sections.spec.ts`
- `tests/e2e/admin-pages.spec.ts`

## Change Log

- 2026-06-22: Implemented Story 3.3 fixed section editor, section visibility controls, section draft save path, publish validation helpers and focused regression coverage; marked ready for review.
- 2026-06-22: Addressed code review findings and marked Story 3.3 done after full validation passed.
- 2026-06-22: Created Story 3.3 and marked it ready for development.
