---
baseline_commit: NO_VCS
---

# Story 5.2: Knowledge Article Draft Editor

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or Editor,  
I want to create and edit knowledge article drafts,  
So that PSB can prepare SEO content before publishing.

## Acceptance Criteria

1. Given một người dùng có quyền nội dung tạo bài viết, when họ nhập title, slug, category, excerpt, content, featured image reference, SEO title và meta description, then họ lưu được bài ở trạng thái draft, and bài xuất hiện trong admin list với trạng thái draft.
2. Given slug đã tồn tại, when người dùng lưu, then lỗi field-level xuất hiện cạnh slug, and không có slug trùng nào được persisted.
3. Given thiếu các field bắt buộc của bài viết, when người dùng lưu draft hoặc chạy đường validation chuẩn bị cho publish ở Story 5.3, then lỗi field-level xuất hiện, and dirty input được giữ nguyên.
4. Given người dùng sửa nội dung dài và rời trang khi form đang dirty, when navigation được thử, then editor yêu cầu xác nhận trước khi rời và không làm mất content âm thầm.
5. Given save thất bại, when action trả về transient error, then editor giữ toàn bộ input hiện tại và hiển thị thông báo có thể retry.

## Tasks / Subtasks

- [x] Thêm schema và migration cho Knowledge article draft (AC: 1, 2, 3)
  - [x] Mở rộng `src/db/schema/knowledge.ts` với `knowledgeArticles` map tới table `knowledge_articles`.
  - [x] Dùng text id do server tạo bằng `randomUUID()` như `sampleWebsites` và `knowledgeCategories`; không nhận client-supplied id cho row mới.
  - [x] Cột đề xuất: `id`, `title`, `slug`, `categoryId`, `excerpt`, `content`, `featuredImageRef`, `seoTitle`, `metaDescription`, `status`, `updatedByUserId`, `publishedByUserId`, `createdAt`, `updatedAt`, `publishedAt`.
  - [x] Lưu `status` bằng constrained text. UI active trong story này chỉ save `draft`; có thể chuẩn bị giá trị `draft`, `hidden`, `archived` nếu có tests. Không đánh dấu bài viết là public ở Story 5.2.
  - [x] Thêm unique constraint/index cho `slug`; thêm indexes cho `status + updated_at`, `category_id`, `slug`, và `published_at`.
  - [x] `categoryId` reference `knowledgeCategories.id`. Service phải block category missing/archived; hidden category vẫn dùng được trong admin.
  - [x] Export schema cập nhật từ `src/db/schema/index.ts` và generate Drizzle SQL migration + meta snapshot tiếp theo. Migration mới nhất hiện tại là `0016_glamorous_ender_wiggin.sql`.
  - [x] Không thêm public/published article table trừ khi thật sự cần cho draft editor. Story 5.3 sở hữu preview/publish/public snapshot cho article.

- [x] Thêm types, schemas và validation contract cho article (AC: 1, 2, 3, 5)
  - [x] Mở rộng `src/server/knowledge/knowledge.types.ts` với draft values, rows, list items, field errors, mutation results, status presentation và revision snapshot payload types cho article.
  - [x] Mở rộng `src/server/knowledge/schemas.ts` với `saveKnowledgeArticleDraftSchema`.
  - [x] Required fields khi save: `title`, effective `slug`, `categoryId`, `excerpt`, `content`, `featuredImageRef`, `seoTitle`, `metaDescription`.
  - [x] Bounds đề xuất: title 160, slug 160, excerpt 600, content 50000, featured image reference 2048, SEO title 120, meta description 300. Nếu chọn khác, document bằng tests.
  - [x] Reuse Knowledge slug normalization hiện có hoặc extract một helper nhỏ trong `src/server/knowledge`; không tạo slugifier thứ hai có hành vi khác.
  - [x] Raw slug người dùng nhập phải có chữ hoặc số trước normalization. Slug như `###` phải trả lỗi `slug` và UI phải giữ nguyên raw attempted value.
  - [x] Featured image dùng MVP-1 media reference rules: site-root hoặc `http(s)` image URL/reference, chỉ image extension. Reuse `IMAGE_MEDIA_EXTENSIONS`/`isSupportedMediaReference` từ `src/server/media/schemas.ts`, loại `.ico` và `.pdf` cho article image.
  - [x] Thêm helper validation publish reusable cho các required article fields để Story 5.3 wire publish blockers mà không duplicate rules. Active publish action/UI vẫn out of scope ở Story 5.2.

- [x] Thêm article queries và draft write service (AC: 1, 2, 3, 5)
  - [x] Mở rộng `src/server/knowledge/queries.ts` với `getDefaultKnowledgeArticleDraftValues()`, `getKnowledgeArticleAdminListPage()`, và `getKnowledgeArticleDraftById()`.
  - [x] `getKnowledgeArticleAdminListPage()` default 25 item/page, order recent updates trước, và hỗ trợ ít nhất `status`, `categoryId`, `search` ở query layer để Story 5.5 bổ sung UI filters mà không rework.
  - [x] List item phải có category name/slug, status label/variant, updated timestamp label, author metadata nếu có, và edit link data.
  - [x] Dùng `getKnowledgeCategoryOptions()` cho category select. Default bao gồm visible + hidden, loại archived cho draft mới.
  - [x] Khi edit draft cũ có category đã archived sau đó, chỉ include category archived đó để render current value và show blocker tới khi user chọn category không archived.
  - [x] Mở rộng `src/server/knowledge/service.ts` với `saveKnowledgeArticleDraft(input, options)`.
  - [x] Production writes phải nằm trong Drizzle transaction và advisory lock riêng cho article, lock key đề xuất `psb-knowledge-articles`, để duplicate slug check + write chống race.
  - [x] Create validation failure không được trả generated id. Chỉ generate id sau khi schema/service validation pass.
  - [x] Stale `id` update phải trả `formError` và không insert row mới.
  - [x] Duplicate slug phải trả `fieldErrors.slug` và không insert/update article row.
  - [x] Missing category, archived category, missing required fields, invalid media và invalid slug phải trả field-level errors kèm attempted values.
  - [x] Transient database/revision failure phải trả `{ success: false, values, formError, retryable: true }` và giữ toàn bộ string đã submit, gồm cả long `content`.
  - [x] Sau save thành công, record revision `knowledge_article` với change type `draft_saved`. `previousSnapshot` có thể `null`; `newSnapshot` bắt buộc là object non-null vì `recordRevision()` reject null new snapshots.

- [x] Thêm Astro Action có role guard cho article draft save (AC: 1, 2, 3, 5)
  - [x] Mở rộng `src/actions/knowledge.ts` với `actions.knowledge.saveKnowledgeArticleDraft`.
  - [x] Dùng `defineAction({ accept: "form", input: saveKnowledgeArticleDraftSchema })`.
  - [x] Giữ `CONTENT_ADMIN_ROLES` là role set duy nhất. Admin và Editor save được draft; Sales direct post phải bị deny trước service write.
  - [x] Không phá existing category actions.
  - [x] Giữ action result shape đồng bộ với các action hiện có: `success`, `message`, `values`, `fieldErrors`, `formError`, `retryable`.

- [x] Xây admin article list và editor UI (AC: 1, 3, 4, 5)
  - [x] Di chuyển category manager hiện tại khỏi default `/admin/knowledge` article surface mà không làm mất nó. Path ưu tiên: thêm `src/pages/admin/knowledge/categories.astro` và reuse/extract category page code/components hiện tại.
  - [x] Update `src/pages/admin/knowledge/index.astro` để default Knowledge surface là article list/workflow, không còn category-only management.
  - [x] Thêm `src/pages/admin/knowledge/[id].astro` cho article editor. Treat `/admin/knowledge/new` là create mode và `/admin/knowledge/{id}` là edit mode.
  - [x] Update quick action `addKnowledgeArticle` trong `src/server/dashboard/dashboard.queries.ts` từ `/admin/knowledge?action=create` sang `/admin/knowledge/new`.
  - [x] Thêm `src/components/admin/knowledge/KnowledgeArticleForm.astro` và `KnowledgeArticleList.astro` hoặc component tương đương trong cùng folder.
  - [x] Dùng existing admin primitives: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, `form-field`, và admin button classes.
  - [x] Group editor fields theo user intent: article basics, content, media, SEO, save state. Không group chỉ theo database column order.
  - [x] Hiển thị persistent labels, required markers, helper/error text gần field, visible focus, và text status badges. Không chỉ dựa vào màu.
  - [x] Dùng textarea cho long `content` với stable height. Dirty long content phải còn visible sau input errors, duplicate slug, stale ids, permission errors và retryable failures.
  - [x] Thêm dirty-state indicator và confirmation guard. Dùng inline script nhỏ trừ khi user đã approve thêm React island; repo hiện không có React hoặc React Hook Form dependencies.
  - [x] Attach `beforeunload` chỉ khi form dirty, remove sau successful save/clean state, và intercept internal editor/list navigation để dirty content không bị mất âm thầm.
  - [x] List phải show draft đã save với draft status và edit link. Empty state nên có create action cho Admin/Editor.
  - [x] Giữ category management reachable từ Knowledge list qua link vận hành rõ ràng như "Manage categories".

- [x] Giữ public boundary và defer publish/public rendering (AC: 1, 3)
  - [x] Không expose draft article rows qua `/kien-thuc.astro` hoặc bất kỳ public page nào.
  - [x] Không implement public article detail route, article preview, publish action, featured article selection, public article list filters, hoặc thay static article cards trong story này.
  - [x] Public `/kien-thuc.astro` tiếp tục dùng `@server/knowledge/public` chỉ cho category metadata và giữ static article content tới Stories 5.3/5.5.

- [x] Focused tests và verification (AC: 1, 2, 3, 4, 5)
  - [x] Thêm `tests/e2e/admin-knowledge-articles.spec.ts`.
  - [x] Source-contract tests phải assert schema/table/migration/action/UI locations và public pages không import `@server/knowledge/queries`, `@server/knowledge/service`, draft article schema, hoặc `actions.knowledge`.
  - [x] Test article schema reject blank required fields, invalid raw slug, overlong fields, invalid category id shape nếu có, invalid media reference và non-image reference.
  - [x] Test service tạo article draft với generated id, normalized slug, category id, status `draft`, actor metadata, và revision `knowledge_article` `draft_saved`.
  - [x] Test duplicate slug trả `fieldErrors.slug` và không write.
  - [x] Test stale update id trả form error và không insert.
  - [x] Test missing/archived category trả category field error; visible/hidden category options được phép.
  - [x] Test transient save failure preserve mọi submitted field, gồm long content, và trả `retryable: true`.
  - [x] Test action source dùng `CONTENT_ADMIN_ROLES` và direct-post deny messaging cho Sales.
  - [x] Test dashboard quick action trỏ tới `/admin/knowledge/new`.
  - [x] Test dirty-state source/UI contract: article form có dirty indicator, bind input/change, dùng `beforeunload` chỉ khi dirty, và confirm internal navigation khi dirty.
  - [x] Giữ `tests/e2e/admin-knowledge-categories.spec.ts` passing sau route/category manager change.
  - [x] Run `npm run check`.
  - [x] Run `npm run build`.
- [x] Run `npm run test:e2e -- tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line`.
- [x] Run regressions liên quan: `admin-knowledge-categories`, `admin-dashboard`, `admin-revisions`, và public Knowledge source-boundary tests.

### Review Findings

- [x] [Review][Patch] Archived category options leak into every edit form [src/pages/admin/knowledge/[id].astro:65]
- [x] [Review][Patch] Draft save accepts non-draft status transitions [src/server/knowledge/schemas.ts:124]
- [x] [Review][Patch] Non-input action and permission errors clear submitted article values [src/pages/admin/knowledge/[id].astro:71]
- [x] [Review][Patch] Retryable save failures rehydrate trimmed values instead of raw submitted strings [src/pages/admin/knowledge/[id].astro:79]
- [x] [Review][Patch] Failed save returns the form as clean and disables the dirty guard [src/components/admin/knowledge/KnowledgeArticleForm.astro:331]
- [x] [Review][Patch] Dashboard DB-backed E2E still expects the old quick-action route [tests/e2e/admin-dashboard.spec.ts:274]

## Dev Notes

### Current Repository State

- Workspace không phải Git repository; dùng `baseline_commit: NO_VCS` và dựa vào file inspection thay vì git history.
- Không tìm thấy `project-context.md`. Context đến từ PRD, addendum, architecture, UX docs, Story 5.1 đã hoàn tất, code hiện tại, local package versions, và official docs đã kiểm tra ngày 2026-06-25.
- Stack hiện có từ `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`, Better Auth `^1.6.20`, Tailwind `^4.3.1`.
- Repo hiện không có React, React Hook Form, TanStack Query hoặc Astro React integration. Architecture có nhắc selective React islands, nhưng các admin surfaces đã implement đang dùng Astro forms, Astro Actions và inline scripts nhỏ.
- `src/pages/admin/knowledge/index.astro` hiện là category manager từ Story 5.1. Story 5.2 không được xoá/regress category management khi chuyển default Knowledge surface sang article.
- `src/server/dashboard/dashboard.queries.ts` hiện có quick action `addKnowledgeArticle` trỏ tới `/admin/knowledge?action=create`; sau Story 5.1 đường này mở category-create intent, nên Story 5.2 phải retarget.
- `src/server/revisions/revisions.types.ts` đã có `knowledge_article` trong `REVISION_ENTITY_TYPES`, và `src/pages/admin/revisions.astro` đã có label Knowledge Article.

### Existing Code To Inspect Before Implementation

- Existing Knowledge category domain:
  - `src/db/schema/knowledge.ts`
  - `src/server/knowledge/knowledge.types.ts`
  - `src/server/knowledge/schemas.ts`
  - `src/server/knowledge/queries.ts`
  - `src/server/knowledge/service.ts`
  - `src/server/knowledge/public.ts`
  - `src/actions/knowledge.ts`
  - `src/pages/admin/knowledge/index.astro`
  - `src/components/admin/knowledge/KnowledgeCategoryForm.astro`
  - `src/components/admin/knowledge/KnowledgeCategoryList.astro`
  - `tests/e2e/admin-knowledge-categories.spec.ts`
- Closest article-like patterns:
  - `src/db/schema/samples.ts`
  - `src/server/samples/samples.types.ts`
  - `src/server/samples/schemas.ts`
  - `src/server/samples/queries.ts`
  - `src/server/samples/service.ts`
  - `src/actions/samples.ts`
  - `src/pages/admin/samples/index.astro`
  - `src/components/admin/samples/SampleWebsiteForm.astro`
  - `tests/e2e/admin-sample-websites.spec.ts`
- Revision/media/security patterns:
  - `src/server/revisions/service.ts`
  - `src/server/revisions/queries.ts`
  - `src/server/media/schemas.ts`
  - `src/server/auth/permissions.ts`
  - `src/server/auth/guards.ts`
  - `src/server/dashboard/dashboard.queries.ts`

### Current Behavior To Preserve

- `getKnowledgeCategoryOptions()` là handoff cho category select của article editor từ Story 5.1. Default gồm visible + hidden và loại archived trừ khi explicitly requested.
- Category save/archive từ Story 5.1 phải giữ nguyên: duplicate name/slug blockers, archived save-path blocker, archive confirmation, archived categories bị loại khỏi editor options, và public category helper filtering.
- Public `/kien-thuc.astro` hiện import static `articles`/`freeResources`, fixed page content, và `getPublicKnowledgeCategories()` chỉ cho category cards. Không import draft/admin article modules ở Story 5.2.
- Admin pages/components không gọi Drizzle trực tiếp. Reads qua query helpers; writes qua `actions.knowledge` và `src/server/knowledge/service.ts`.
- Server-side role checks là security boundary. Sales không được access route hoặc save action qua direct URL/form post.
- Source-contract test style hiện tại là intentional; tests mới có thể dùng service mocks và source reads khi DB-backed browser flow không có sẵn.

### Source Requirements

- Epic 5 bao phủ Knowledge Content Management: Editor/Admin quản lý SEO content qua articles, categories, featured posts, preview và publish workflows cho Knowledge page. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 5: Knowledge Content Management`]
- Story 5.2 bao phủ FR-16, UX-DR10 và UX-DR14: create/edit article drafts, field-level validation, dirty-state confirmation và retryable save failure preservation. [Source: `_bmad-output/planning-artifacts/epics.md#Story 5.2: Knowledge Article Draft Editor`]
- PRD UJ-2 mô tả Editor tạo Knowledge article với category, title, excerpt, content, featured image, SEO title/meta description, preview, save draft hoặc publish. Story 5.2 implement lát cắt draft/editor; preview/publish thuộc Story 5.3. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#UJ-2`]
- PRD FR-16 yêu cầu Knowledge Article có title, unique slug, category, excerpt, featured image, content, SEO title, meta description, status và publish date. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-16`]
- PRD role matrix cho phép Admin/Editor manage Knowledge Article và Category; Sales không có access. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`]
- PRD FR-30 đưa Knowledge Article vào MVP-1 revision history. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-30`]
- PRD FR-32 yêu cầu public website chỉ hiển thị published content. Draft articles phải ở admin-only. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-32`]
- UX yêu cầu editor panels group theo user intent, dirty state visible, confirm trước khi rời dirty page, field-level validation và retryable save failure giữ input. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`]
- UX flow UJ-2 nêu rõ slug duplicate/SEO metadata warnings và preserve content khi thiếu category hoặc slug trùng. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 2 - UJ-2`]
- Architecture map Knowledge Articles/Categories tới `src/pages/admin/knowledge`, `src/actions/knowledge.ts`, `src/server/knowledge`, `src/components/admin/knowledge`, và `src/db/schema/knowledge.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]

### Architecture Compliance

- Dùng PostgreSQL + Drizzle schema trong `src/db/schema`, generated migrations trong `drizzle`, table/column snake_case.
- Dùng Zod ở Astro Action boundaries và service-level validation cho cross-row checks như duplicate slug/category status.
- Dùng Astro Actions cho admin mutations. Không thêm ad hoc API route cho article draft save.
- Giữ domain separation: `queries.ts` sở hữu read models; `schemas.ts` sở hữu input validation; `service.ts` sở hữu writes, transactions, duplicate checks và revision capture.
- Dùng `requireRole(CONTENT_ADMIN_ROLES, ...)` cho route/action authorization.
- Public routes chỉ đọc public-safe helpers. Draft/admin reads nằm sau auth.
- Revision capture nằm trong `saveKnowledgeArticleDraft()`, không nằm trong UI components.
- Không thêm cache, queue, external CMS, approval workflow, full media picker, page builder, hoặc full SPA admin route cho Story 5.2.

### Data and Service Contract

Suggested article types; exact names có thể khác nếu tests document contract:

```ts
export const KNOWLEDGE_ARTICLE_STATUSES = [
  "draft",
  "hidden",
  "archived",
] as const;

export interface KnowledgeArticleDraftValues {
  id?: string;
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  content: string;
  featuredImageRef: string;
  seoTitle: string;
  metaDescription: string;
  status: KnowledgeArticleStatus;
}

export type KnowledgeArticleFieldErrors = Partial<
  Record<keyof KnowledgeArticleDraftValues, string>
>;
```

Service behavior:

- `saveKnowledgeArticleDraft(input, { actorUserId })` create/update admin draft row trong article advisory lock.
- Service normalize title whitespace và slug, validate category existence/status, detect duplicate slug, persist chỉ sau khi validation pass, record `knowledge_article` `draft_saved` revision, rồi trả saved list-like item.
- Với create validation failure, `values.id` phải vẫn undefined để corrected resubmit không thành stale update.
- Với stale update ids, trả `formError` và không insert row với id đó.
- Revision snapshots nên bỏ volatile actor metadata trừ khi thật sự cần; include article content fields, category id, status, slug và updated timestamp.
- `entityLabel` nên là article title nếu có, nếu không dùng id hoặc fallback ngắn "Untitled knowledge article".

### Admin UI and UX Requirements

- First viewport của `/admin/knowledge` sau story này phải là article list/workflow đang dùng được, không phải placeholder hoặc category-only screen.
- Article editor route phải show save state rõ: clean/saved, dirty/unsaved, field errors, retryable failure, và saved draft success.
- Copy ngắn, vận hành, không biến màn hình editor thành tài liệu giải thích dài.
- Long content editor không được resize layout thất thường; set stable textarea dimensions và responsive constraints.
- Dirty guard phải bao phủ browser close/reload qua `beforeunload` và internal navigation từ editor sang list/category/public links. Vì `beforeunload` không đáng tin ở một số mobile path, dùng nó như guard chống mất dữ liệu, không phải persistence.
- Không clear form inputs khi validation failure, duplicate slug, archived category, permission failure hoặc transient save failure.
- Category manager có thể nằm ở `/admin/knowledge/categories`; nếu chọn route/tab khác, vẫn phải giữ `/admin/knowledge` article-focused và toàn bộ Story 5.1 category tests passing.

### Previous Story Intelligence

- Story 5.1 đã lập `src/server/knowledge` và namespace `actions.knowledge`. Extend các module này; không tạo namespace song song cho article.
- Code review Story 5.1 phát hiện returning generated ids trên failed creates làm corrected resubmits thành stale updates. Với Story 5.2, chỉ generate article ids sau validation pass.
- Code review Story 5.1 phát hiện raw invalid form values có thể bị mất khi page code coerce inputs. Với Story 5.2, preserve raw invalid slug/media/content values trong UI sau `isInputError()` và service failures.
- Story 5.1 block archive qua normal category save path. Story 5.2 cũng không nên cho status transitions qua generic save control trừ khi explicit tests.
- Story 5.1 làm `getKnowledgeCategoryOptions()` exclude archived categories by default; dùng helper đó cho article category selection.
- Story 4.3/4.5 sample services là pattern gần nhất: structured action results, transaction/advisory lock, list page read model, source-contract tests, và revision capture trên `draft_saved`.
- Revision service yêu cầu `newSnapshot` là object non-null; tests cần bắt accidental null snapshots.

### Latest Technical Information

- Official Astro Actions docs mô tả Actions là backend functions type-safe, tự validate JSON/form inputs với Zod và dùng được từ HTML form actions. Tiếp tục dùng `defineAction` với `accept: "form"` cho article draft saves. Source: https://docs.astro.build/en/guides/actions/
- Astro Actions API reference nói `accept: "form"` parse `FormData` qua Zod object validator. Điều này khớp pattern admin form-action hiện tại. Source: https://docs.astro.build/en/reference/modules/astro-actions/
- Official Drizzle transactions docs dùng `db.transaction(async (tx) => ...)` làm commit/rollback boundary. Giữ duplicate checks, article writes và revision insert trong một service-owned transaction cho production writes. Source: https://orm.drizzle.team/docs/transactions
- Official Drizzle indexes/constraints docs bao phủ uniqueness và constraints. Dùng unique slug constraint và status/category indexes, không chỉ service-only uniqueness. Source: https://orm.drizzle.team/docs/indexes-constraints
- Official Zod docs mô tả schemas cho validation và TypeScript inference. Giữ schemas ở action boundaries và infer input types từ schema. Source: https://zod.dev/api
- MDN ghi `beforeunload` nên gọi `preventDefault()` và set `returnValue` cho legacy support; listener chỉ nên attach khi có unsaved changes vì reliability/performance limitations. Source: https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event

### Anti-Patterns and Scope Boundaries

- Không implement Story 5.3 article preview, active publish action, public article route, hoặc published article helper.
- Không implement Story 5.4 featured article selection.
- Không implement Story 5.5 public list filters hoặc thay static public article cards.
- Không thêm React/React Hook Form/TanStack Query dependencies nếu user chưa explicit approve dependency change. Current repo patterns không cần chúng cho story này.
- Không expose draft article rows qua public pages.
- Không hard-delete articles hoặc categories.
- Không đổi Lead, Pricing, Sample Website, Page Content, Media, Auth hoặc Revision UI behavior ngoài việc tests/source contracts nhận biết `knowledge_article` revisions hoặc dashboard quick action href.

### Expected File Changes

Likely new files:

- `src/pages/admin/knowledge/[id].astro`
- `src/pages/admin/knowledge/categories.astro`
- `src/components/admin/knowledge/KnowledgeArticleForm.astro`
- `src/components/admin/knowledge/KnowledgeArticleList.astro`
- `tests/e2e/admin-knowledge-articles.spec.ts`
- next Drizzle SQL migration and meta snapshot

Likely updates:

- `src/db/schema/knowledge.ts`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/schemas.ts`
- `src/server/knowledge/queries.ts`
- `src/server/knowledge/service.ts`
- `src/actions/knowledge.ts`
- `src/pages/admin/knowledge/index.astro`
- `src/server/dashboard/dashboard.queries.ts`
- `_bmad-output/implementation-artifacts/5-2-knowledge-article-draft-editor.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

Avoid:

- `src/pages/kien-thuc.astro` changes that import draft article data.
- Public article detail pages.
- Active publish or preview routes.
- New dependencies without explicit approval.

### Testing Requirements

Required before moving to review:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line`

Recommended before review:

- `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor save được article drafts qua guarded route/action.
- Sales không save được article drafts bằng direct action request.
- Duplicate slugs là field-level blockers và không persisted duplicate.
- Required field errors preserve dirty input, gồm long content.
- Transient failures trả retryable feedback và preserve values.
- Article save record `knowledge_article` `draft_saved` revisions.
- Dashboard quick action target article create route.
- Public Knowledge pages không import admin/draft article modules.
- Category manager từ Story 5.1 vẫn hoạt động.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 5.2: Knowledge Article Draft Editor`
- Epic 5 context: `_bmad-output/planning-artifacts/epics.md#Epic 5: Knowledge Content Management`
- PRD UJ-2: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#UJ-2`
- PRD Knowledge requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.7 Knowledge Content Management`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD revision/public publish requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- Architecture data flow: `_bmad-output/planning-artifacts/architecture.md#Data Flow`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Architecture knowledge mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX component/state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- Previous story: `_bmad-output/implementation-artifacts/5-1-knowledge-category-management.md`
- Astro Actions docs: `https://docs.astro.build/en/guides/actions/`
- Astro Actions API reference: `https://docs.astro.build/en/reference/modules/astro-actions/`
- Drizzle transactions docs: `https://orm.drizzle.team/docs/transactions`
- Drizzle indexes and constraints docs: `https://orm.drizzle.team/docs/indexes-constraints`
- Zod API docs: `https://zod.dev/api`
- MDN `beforeunload`: `https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event`

### Project Context Reference

Không tìm thấy `project-context.md`. Story này dựa trên PRD, addendum, architecture, UX design, Story 5.1 đã hoàn tất, repository inspection hiện tại, local package versions và official docs liệt kê ở trên.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Implementation Plan

- Them bang `knowledge_articles` va migration Drizzle, giu draft article tach khoi public/published surface.
- Mo rong Knowledge domain voi article types, Zod schema, publish-validation helper, queries, write service, revision capture va Astro Action guard.
- Chuyen `/admin/knowledge` thanh article list/editor workflow, dua category manager sang `/admin/knowledge/categories`, va giu public `/kien-thuc` khong doc draft article.
- Them source-contract va service tests cho duplicate slug, stale update, category blockers, transient retryable failures, dirty guard source, dashboard quick action va public boundary.

### Debug Log References

- 2026-06-25: Red phase confirmed with `npm run test:e2e -- tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line`; failed because `getKnowledgeArticleAdminListPage` was not exported yet.
- 2026-06-25: `npm run db:generate` initially failed because `DATABASE_URL` was required by `drizzle.config.ts`; reran generation with a local placeholder URL and created the next Drizzle migration.
- 2026-06-25: Focused Story 5.2 spec passed: 11 passed.
- 2026-06-25: `npm run check` passed with 0 errors, 0 warnings, 0 hints.
- 2026-06-25: `npm run build` passed.
- 2026-06-25: Category regression passed: `admin-knowledge-categories` 11 passed.
- 2026-06-25: Dashboard + revisions regression passed: 19 passed, 7 skipped.
- 2026-06-25: Full Chromium regression passed: 172 passed, 38 skipped.

### Completion Notes List

- Implemented admin-only knowledge article draft storage with unique slug, category FK, status constraint, indexes, generated server ids after validation, and no public article table/route.
- Added article validation and save service covering required fields, invalid media, invalid raw slug, duplicate slug, stale id update, missing/archived category, hidden category allowance, retryable transient failure preservation, and `knowledge_article` `draft_saved` revision snapshots.
- Added article list/editor UI, dirty-state indicator plus `beforeunload`/internal navigation confirmation, and preserved category management at `/admin/knowledge/categories`.
- Updated dashboard quick action to `/admin/knowledge/new` and kept public Knowledge imports draft-free.

### File List

- `drizzle/0017_clean_beast.sql`
- `drizzle/meta/0017_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/knowledge.ts`
- `src/components/admin/knowledge/KnowledgeArticleForm.astro`
- `src/components/admin/knowledge/KnowledgeArticleList.astro`
- `src/db/schema/knowledge.ts`
- `src/pages/admin/knowledge/[id].astro`
- `src/pages/admin/knowledge/categories.astro`
- `src/pages/admin/knowledge/index.astro`
- `src/server/dashboard/dashboard.queries.ts`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/queries.ts`
- `src/server/knowledge/schemas.ts`
- `src/server/knowledge/service.ts`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-knowledge-articles.spec.ts`
- `tests/e2e/admin-knowledge-categories.spec.ts`

## Change Log

- 2026-06-25: Created Story 5.2 and marked it ready for development.
- 2026-06-25: Implemented Story 5.2 article draft editor and marked ready for review.
