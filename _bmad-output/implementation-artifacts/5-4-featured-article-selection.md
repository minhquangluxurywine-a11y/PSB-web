---
baseline_commit: NO_VCS
---

# Story 5.4: Featured Article Selection

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn đánh dấu tối đa 3 bài viết kiến thức là nổi bật,  
để trang Kiến thức nhấn mạnh các nội dung quan trọng nhất của PSB.

## Acceptance Criteria

1. Given có các bài viết đã publish, when người dùng đánh dấu một bài là nổi bật, then bài đó xuất hiện trong tập bài nổi bật, and public Knowledge page có thể render bài đó sau publish.
2. Given đã có 3 bài nổi bật, when người dùng cố feature bài thứ tư, then hệ thống block action hoặc yêu cầu bỏ featured một bài khác trước, and giải thích giới hạn tối đa 3 bài nổi bật.
3. Given một bài nổi bật bị hidden hoặc archived, when thay đổi được lưu/publish, then bài đó bị loại khỏi public featured display, and trạng thái trong admin vẫn dễ hiểu.
4. Given featured ordering được hỗ trợ, when người dùng đổi thứ tự featured, then thứ tự được persist, and public featured list theo đúng thứ tự đã publish.
5. Given Sales user cố thay đổi featured articles, when request được submit, then server deny action, and featured state không đổi.

## Tasks / Subtasks

- [x] Thêm metadata featured vào published article model (AC: 1, 2, 3, 4)
  - [x] Mở rộng `src/db/schema/knowledge.ts` cho `publishedKnowledgeArticles` với `isFeatured` ánh xạ `is_featured boolean not null default false` và `featuredOrder` ánh xạ `featured_order integer` nullable.
  - [x] Thêm index phục vụ public featured lookup, ví dụ `published_knowledge_articles_featured_order_idx` trên `isFeatured`, `featuredOrder`, `publishedAt`; giữ index `status + published_at` hiện có.
  - [x] Generate migration Drizzle tiếp theo và metadata snapshot bằng `npm run db:generate`; không sửa migration/snapshot cũ.
  - [x] Mở rộng `PublishedKnowledgeArticleRow`, `PublicKnowledgeArticle` và các admin read model liên quan với `isFeatured: boolean` và `featuredOrder: number | null`.
  - [x] Xem `published_knowledge_articles` là source of truth cho featured state public. Không dùng draft-only `knowledge_articles` để render public featured content.

- [x] Thêm contract, service workflow và action cho featured selection (AC: 1, 2, 3, 4, 5)
  - [x] Thêm `saveFeaturedKnowledgeArticlesSchema` trong `src/server/knowledge/schemas.ts`. Nên dùng ba slot form optional rõ ràng như `slot1ArticleId`, `slot2ArticleId`, `slot3ArticleId`; normalize giá trị blank thành `undefined`.
  - [x] Thêm result/error types trong `src/server/knowledge/knowledge.types.ts`, gồm `success`, slot values được preserve, `fieldErrors`, `formError`, `retryable` và success `message`.
  - [x] Implement `saveFeaturedKnowledgeArticles(input, options)` trong `src/server/knowledge/service.ts`, dùng advisory lock `psb-knowledge-articles` và Drizzle transaction hiện có.
  - [x] Validate server-side: selected ids phải unique, tối đa 3, tồn tại trong `published_knowledge_articles`, có `status = "published"`, có `publishedAt <= now`, và thuộc category `visible`. Block selection không hợp lệ bằng field/form errors rõ ràng.
  - [x] Trong cùng transaction, clear featured state cho rows không còn được chọn và set selected rows thành `isFeatured = true`, `featuredOrder = 1..3` theo slot form.
  - [x] Ghi revision `knowledge_article` với `changeType: "updated"` cho rows có featured state thay đổi. Snapshot before/after phải gồm featured metadata. Không ghi revision nếu submitted set không thay đổi.
  - [x] Giữ semantics publish hiện có: `publishKnowledgeArticle()` phải preserve `isFeatured`/`featuredOrder` hiện có khi republish snapshot đã featured. First publish mặc định non-featured.
  - [x] Thêm `actions.knowledge.saveFeaturedKnowledgeArticles` guard bằng `CONTENT_ADMIN_ROLES`; Sales và anonymous direct post phải bị deny trước khi service write.

- [x] Thêm admin featured selection UI trên Knowledge surface (AC: 1, 2, 3, 4, 5)
  - [x] Thêm query helper như `getFeaturedKnowledgeArticleAdminModel()` trong `src/server/knowledge/queries.ts`, trả về current featured slots và eligible published article options.
  - [x] Eligible options là public-safe published snapshots: `status = "published"`, `publishedAt <= now`, category visible. Current selected rows nếu về sau không còn public-safe vẫn cần được thể hiện bằng warning state để admin hiểu chuyện gì xảy ra.
  - [x] Thêm component như `src/components/admin/knowledge/KnowledgeFeaturedArticleForm.astro` và render từ `src/pages/admin/knowledge/index.astro` phía trên article list.
  - [x] Dùng admin primitives hiện có: `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `admin-button-*`, `form-field`. Đây là control vận hành, không phải layout marketing.
  - [x] UI phải thể hiện đúng 3 slots hoặc control tương đương max-three, giải thích "Tối đa 3 bài nổi bật", preserve attempted selections sau validation/action failure, và có cách unfeature một slot rõ ràng.
  - [x] Admin list hoặc summary phải hiển thị featured count/status bằng text, không chỉ dựa vào màu.
  - [x] Giữ category management và article create/edit/publish links hoạt động; không biến `/admin/knowledge` thành featured-only surface.

- [x] Thêm public featured helper và wire public Knowledge page (AC: 1, 3, 4)
  - [x] Thêm `getPublicFeaturedKnowledgeArticles(options)` trong `src/server/knowledge/public.ts`.
  - [x] Helper này chỉ đọc `published_knowledge_articles`, join category state, filter `isFeatured = true`, `status = "published"`, `publishedAt is not null`, `publishedAt <= now`, và category visible.
  - [x] Helper trả tối đa 3 articles, order theo `featuredOrder` tăng dần, rồi tie-break deterministic như `publishedAt desc`, `title asc`, `id asc`.
  - [x] Nếu không có featured DB article public-safe, public `/kien-thuc` phải giữ fixed-page/static featured fallback hiện có. Không auto-select ba bài published đầu tiên.
  - [x] Update `src/pages/kien-thuc.astro` để section "Bài viết nổi bật" dùng explicit featured DB articles khi có; normal article list vẫn dùng `getPublicKnowledgeArticles()`.
  - [x] Featured rows hidden, archived, future-dated, category-hidden hoặc unsafe không được render public và không được leak draft content.

- [x] Bảo vệ behavior publish/list hiện có khỏi regression (AC: 1, 3, 4)
  - [x] Public detail route `/kien-thuc/[slug].astro` phải tiếp tục dùng `getPublicKnowledgeArticleBySlug()` và giữ source-safety.
  - [x] Fallback behavior từ Story 5.3 phải giữ nguyên: static article fallback xuất hiện tới khi có ít nhất một public-safe published DB article.
  - [x] Publish validation hiện có cho title, slug, category, excerpt, content, image, SEO title và meta description không được duplicate hoặc làm yếu đi.
  - [x] Save draft tiếp tục coerce status về `draft`; featured selection là workflow riêng trên published snapshot và không được tin client-supplied article content.

- [x] Thêm focused tests và verification (AC: 1, 2, 3, 4, 5)
  - [x] Mở rộng source-contract coverage trong `tests/e2e/admin-knowledge-articles.spec.ts` cho schema fields/index mới, migration, action registration, role guard, admin featured form và public helper boundary.
  - [x] Thêm service tests cho successful featured save, slot ordering, duplicate ids, unknown/unpublished/hidden/category-hidden selections, max-three enforcement, clearing slot, no-op submissions và revision chỉ ghi cho changed rows.
  - [x] Thêm publish service regression test chứng minh republish preserve featured metadata hiện có.
  - [x] Thêm public helper tests chứng minh featured output tối đa 3, đúng `featuredOrder`, filter unsafe rows, và fallback khi không có public-safe featured articles.
  - [x] Thêm page/source tests chứng minh `/kien-thuc.astro` dùng explicit featured helper và không dùng `publishedArticleCards.slice(0, 3)` hoặc implicit featured selection tương tự.
  - [x] Chạy `npm run check`, `npm run build`, và focused Playwright specs cho Knowledge article/featured behavior.

### Review Findings

- [x] [Review][Patch] Add missing service test for unknown featured article IDs [tests/e2e/admin-knowledge-articles.spec.ts:1004]

## Dev Notes

### Current Repository State

- Repo là Astro SSR/on-demand app với Vercel adapter và Drizzle/Postgres. Version hiện tại từ `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`, Better Auth `^1.6.20`, Tailwind `^4.3.1`.
- Knowledge screens hiện chưa dùng React hoặc React Hook Form. Existing Knowledge UI dùng Astro components, Astro Actions và inline script nhỏ; giữ Story 5.4 nhất quán với pattern này nếu không có lý do mạnh.
- Workspace không có git repository (`baseline_commit: NO_VCS`), nên dùng file inspection và previous story history thay cho git history.
- `sprint-status.yaml` cho thấy Story 5.1, 5.2 và 5.3 đã done; đây là backlog story đầu tiên sau article publishing.

### Existing Code To Build On

- Knowledge schema: `src/db/schema/knowledge.ts`.
- Knowledge contracts: `src/server/knowledge/knowledge.types.ts`, `src/server/knowledge/schemas.ts`.
- Knowledge reads: `src/server/knowledge/queries.ts`, gồm `getKnowledgeArticleAdminListPage()` và `getKnowledgeArticleDraftById()`.
- Knowledge writes: `src/server/knowledge/service.ts`, gồm `saveKnowledgeArticleDraft()`, `publishKnowledgeArticle()` và shared article advisory lock.
- Knowledge actions: `src/actions/knowledge.ts`, gồm local `requireKnowledgeAction()` helper và `CONTENT_ADMIN_ROLES` guard.
- Admin Knowledge surface: `src/pages/admin/knowledge/index.astro`, `src/components/admin/knowledge/KnowledgeArticleList.astro`.
- Article editor/publish surface: `src/pages/admin/knowledge/[id].astro`, `KnowledgeArticleForm.astro`, `KnowledgeArticlePublishPanel.astro`.
- Public Knowledge helpers/pages: `src/server/knowledge/public.ts`, `src/pages/kien-thuc.astro`, `src/pages/kien-thuc/[slug].astro`.
- Focused tests: `tests/e2e/admin-knowledge-articles.spec.ts`.

### Current Behavior To Preserve

- `getPublicKnowledgeArticles()` đọc từ `published_knowledge_articles`, filter public-safe rows, và trả static fallback tới khi có ít nhất một public-safe published DB article.
- `src/pages/kien-thuc.astro` hiện dùng fixed-page/static fallback cho featured section và DB published articles cho normal article list. Story 5.3 đã cố ý loại bỏ implicit `slice(0, 3)` featured selection.
- Public article detail dùng `getPublicKnowledgeArticleBySlug()` và trả generic safe 404 cho unknown, draft, hidden, archived, future-dated hoặc category-hidden content.
- `publishKnowledgeArticle()` ghi published snapshot, update draft article row sang `published`, và ghi `knowledge_article` revision trong một transaction.
- Article draft save vẫn coerce status về `draft`. Không đưa featured state thành field chỉnh nội dung trong article editor trừ khi implementation cố ý mirror read-only status để admin dễ hiểu.

### Recommended Data Model

- Thêm featured fields vào `published_knowledge_articles`, không chỉ vào `knowledge_articles`, vì public featured rendering phải đến từ public snapshot.
- Shape khuyến nghị:
  - `is_featured boolean not null default false`
  - `featured_order integer null`
- Service validation sở hữu rule max-three và unique ordering. DB index chỉ hỗ trợ public reads.
- Nếu implementation mirror featured data vào `knowledge_articles` để tiện admin list, published snapshot vẫn phải là authoritative source và cần ghi rõ lý do mirror.

### Architecture And Scope Rules

- Public/draft separation là bắt buộc. Public featured helpers không được query draft-only `knowledge_articles` để lấy public content.
- Astro pages/components không được import Drizzle schema hoặc direct SQL. Pages gọi query/action helpers; actions gọi services; services sở hữu writes, transactions và revisions.
- Dùng Zod ở action boundary. Không nhận article title/content/category từ client trong featured selection; chỉ server-loaded published rows đáng tin mới được feature.
- Dùng article advisory lock `psb-knowledge-articles` cho featured writes để tránh race với article publish.
- Giữ Story 5.5 ngoài scope: không thêm full public category/search filter UX. Story này chỉ làm explicit featured selection và public featured rendering.
- Giữ Story 7/MVP-2 media picker, revision restore/diff và free resource management ngoài scope.

### Public Rendering Details

- Public featured display phải explicit. Public page chỉ render DB featured cards khi `getPublicFeaturedKnowledgeArticles()` trả public-safe featured rows.
- Nếu không có DB featured row public-safe, giữ fixed-page/static featured cards hiện có để Knowledge page không trông bị trống trước khi content được curate.
- Normal article list vẫn lấy từ `getPublicKnowledgeArticles()` và không bị rút gọn thành chỉ featured articles.
- Featured card links phải dùng `href` thật từ public helper.

### Previous Story Intelligence

- Story 5.3 code review đã tìm và sửa hai rủi ro liên quan public page: public list links phải dùng article URLs, và Story 5.3 không được auto-select ba published articles đầu tiên làm featured. Không reintroduce hai regression này.
- Story 5.3 cũng sửa public fallback: fallback phải tồn tại tới khi có ít nhất một public-safe DB article. Featured fallback nên dùng cùng nguyên tắc.
- Story 5.3 publish fix đảm bảo first-publish revisions có draft before-state và stale update failures rollback transactionally. Nếu featured service ghi revisions, giữ pattern này.
- Existing tests trong `tests/e2e/admin-knowledge-articles.spec.ts` dùng source-contract và service mocks. Mở rộng pattern này thay vì thêm test harness không liên quan.

### Latest Technical Notes

- Astro Actions vẫn là mutation boundary đúng cho admin workflow dạng form; official docs mô tả Actions là type-safe backend functions có hỗ trợ input validation: https://docs.astro.build/en/guides/actions/
- Drizzle schema files là source of truth cho migration diffs và phải export models để Drizzle Kit đọc được: https://orm.drizzle.team/docs/sql-schema-declaration
- Drizzle hỗ trợ PostgreSQL indexes/constraints trong schema definitions; dùng cho featured lookup index: https://orm.drizzle.team/docs/indexes-constraints
- Drizzle transactions nên nhóm featured set updates và revision records để featured state commit/rollback như một đơn vị: https://orm.drizzle.team/docs/transactions

### Project Structure Notes

- Giữ Knowledge feature code trong `src/server/knowledge`, `src/actions/knowledge.ts`, `src/components/admin/knowledge`, `src/pages/admin/knowledge`, và `src/pages/kien-thuc.astro`.
- Giữ migration mới trong `drizzle/` và `drizzle/meta/`; không sửa migration cũ.
- Ưu tiên admin primitives/classes hiện có: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, `admin-button-primary`, `admin-button-secondary`, `form-field`.
- Microcopy user-facing nên là tiếng Việt vận hành khi thực tế; nếu đổi riêng vài label làm trang không nhất quán với Knowledge copy hiện có thì giữ gần pattern hiện tại và chỉnh đồng bộ trong implementation.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 5.4: Featured Article Selection`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 5: Knowledge Content Management`
- PRD requirement: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-18`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- UX key flow UJ-2: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow-2---UJ-2.-Mai-xuất-bản-bài-kiến-thức-mới`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Requirements-to-Structure-Mapping`
- Previous implementation context: `_bmad-output/implementation-artifacts/5-3-article-preview-and-publishing.md`

## Change Log

- 2026-06-25: Created Story 5.4 context for featured article selection.
- 2026-06-25: Implemented Story 5.4 featured article selection, public rendering, migrations, UI, and tests.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED: `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` failed before implementation because `getFeaturedKnowledgeArticleAdminModel` was not exported.
- Migration: `npm run db:generate` required `DATABASE_URL`; reran with a process-local dummy `DATABASE_URL` and generated `drizzle/0019_faithful_bloodscream.sql`.
- GREEN focused: `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` passed 27/27.
- Quality: `npm run check` passed with 0 errors/warnings/hints.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 188, skipped 38.
- Review patch: `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` passed 27/27 after adding unknown featured article ID coverage.

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created.
- Added featured metadata to published article snapshots and generated Drizzle migration `0019_faithful_bloodscream`.
- Implemented three-slot featured article save workflow with server-side validation, article advisory lock, transactional updates, and revision records only for changed rows.
- Preserved featured metadata on republish while first publish defaults to non-featured.
- Added admin featured selection UI on `/admin/knowledge` with public-safe options, unsafe selected warnings, count/status text, and selection preservation after failures.
- Added explicit public featured helper and wired `/kien-thuc` to use curated DB featured articles only when available, keeping static featured fallback otherwise.
- Expanded Knowledge article tests for schema/action contracts, admin model, service edge cases, republish regression, public helper behavior, and public page wiring.
- Resolved code review finding by adding explicit unknown published article ID coverage for featured selection validation.

### File List

- `_bmad-output/implementation-artifacts/5-4-featured-article-selection.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0019_faithful_bloodscream.sql`
- `drizzle/meta/0019_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/knowledge.ts`
- `src/components/admin/knowledge/KnowledgeFeaturedArticleForm.astro`
- `src/db/schema/knowledge.ts`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/kien-thuc.astro`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/public.ts`
- `src/server/knowledge/queries.ts`
- `src/server/knowledge/schemas.ts`
- `src/server/knowledge/service.ts`
- `tests/e2e/admin-knowledge-articles.spec.ts`
