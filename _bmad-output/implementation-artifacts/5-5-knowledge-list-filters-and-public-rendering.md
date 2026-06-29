---
baseline_commit: NO_VCS
---

# Story 5.5: Knowledge List, Filters and Public Rendering

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn quản lý danh sách bài viết và kiểm chứng cách trang Kiến thức công khai render bài/chuyên mục,  
để nội dung kiến thức của PSB dễ tìm, rõ trạng thái vận hành và không lộ dữ liệu nháp.

## Acceptance Criteria

1. Given nhiều bài viết tồn tại, when admin list render, then list hỗ trợ search/filter theo status/category khi hữu ích, giữ page size mặc định 25 item/page, and navigation trang giữ nguyên filter hiện tại.
2. Given không có bài viết nào khớp filter hiện tại, when admin list render, then UI hiển thị no-match state rõ ràng, giữ filter bar visible, truyền đạt result count/no-match, and có reset.
3. Given public visitor mở trang `/kien-thuc`, when page render, then chỉ published articles và visible categories được hiển thị, category/search filter trên public page hoạt động bằng URL query, and featured articles vẫn tuân thủ giới hạn tối đa 3 cùng thứ tự featured đã publish.
4. Given article/category data thay đổi, when public rendering dùng published read path, then draft data bị loại trừ, hidden/archived/future-dated article không xuất hiện trong list/detail/featured, and hidden/archived category không xuất hiện như active filter.
5. Given admin list hoặc public list không có item, when surface render, then surface hiển thị empty state hữu ích thay vì trông vỡ layout; no-match do filter phải khác với empty state chưa có nội dung.

## Tasks / Subtasks

- [x] Hoàn thiện admin article list filter/pagination theo UX-DR7/8/26 (AC: 1, 2, 5)
  - [x] Audit và giữ lại `getKnowledgeArticleAdminListPage()` trong `src/server/knowledge/queries.ts` làm source cho admin list; không tạo query path mới song song.
  - [x] Giữ page size mặc định `25`, normalize page nhỏ nhất là `1`, và order ổn định theo `updatedAt desc`, `title asc`, `id asc` hoặc tie-break unique tương đương.
  - [x] Bổ sung result count cho filter hiện tại nếu chưa có, ví dụ `totalCount` trên `KnowledgeArticleListPage`; count phải dùng cùng điều kiện search/status/category với items.
  - [x] Đảm bảo filter form trên `src/pages/admin/knowledge/index.astro` preserve `search`, `status`, `categoryId` khi chuyển page; submit filter nên reset về page 1 để tránh trang rỗng giả.
  - [x] `KnowledgeArticleList.astro` phải phân biệt empty unfiltered với no-match filtered: no-match giữ filter bar phía trên, nêu filter đang áp dụng/result count và có reset link.
  - [x] Không thay đổi role guard hiện có: `/admin/knowledge` vẫn chỉ cho `CONTENT_ADMIN_ROLES`, Sales không đọc được list nội dung.

- [x] Thêm contract lọc public-safe cho Knowledge article list (AC: 3, 4, 5)
  - [x] Mở rộng `src/server/knowledge/public.ts` với options lọc public, ví dụ `search?: string | null`, `categorySlug?: string | null`, `limit?: number`, `page?: number` nếu implementation chọn public pagination.
  - [x] Tất cả public article list/filter phải đọc từ `published_knowledge_articles` join `knowledge_categories`, không import/query draft-only `knowledge_articles`.
  - [x] Điều kiện public-safe bắt buộc: `publishedKnowledgeArticles.status = "published"`, `publishedAt is not null`, `publishedAt <= now`, và `knowledgeCategories.visibility = "visible"`.
  - [x] Category filter dùng public category slug visible; search filter dùng Drizzle `ilike`/`or` trên title, slug, excerpt, SEO title/meta description và có thể category name nếu cần.
  - [x] Filter không được làm yếu behavior của `getPublicFeaturedKnowledgeArticles()` hoặc `getPublicKnowledgeArticleBySlug()`; featured vẫn explicit, max 3, ordered theo `featuredOrder`.
  - [x] Preserve fallback từ các story trước: khi chưa có published DB article và không có filter active, trang vẫn có static/fixed-page fallback; khi filter active không khớp, hiển thị no-match thay vì tự đổ lại list unfiltered gây hiểu nhầm.

- [x] Wire public `/kien-thuc` search/category filter bằng GET query (AC: 3, 4, 5)
  - [x] Trong `src/pages/kien-thuc.astro`, đọc `Astro.url.searchParams` cho `search` và `category`/`categorySlug`; normalize trim, bỏ giá trị rỗng.
  - [x] Chuyển ô search hiện đang tĩnh thành `<form method="GET">` có input `name="search"`, giữ category đang chọn bằng hidden input khi phù hợp, và có reset link về `/kien-thuc#bai-viet`.
  - [x] Category cards link đến URL query thật, ví dụ `/kien-thuc?category=<slug>#bai-viet`, đồng thời preserve typed search khi đổi category.
  - [x] Hiển thị active category/search state, result count, và reset action gần danh sách bài; không phụ thuộc hover-only affordance.
  - [x] Article list dùng output đã filter từ public helper; không filter client-side bằng JavaScript bắt buộc, không dùng admin query/service/action trên public page.
  - [x] Khi filter không khớp, render no-match state tiếng Việt rõ ràng trong section `#bai-viet`; khi không có bài công khai và không active filter, render empty state riêng.

- [x] Bảo vệ public rendering và fallback khỏi regression (AC: 3, 4, 5)
  - [x] `getPublicKnowledgeCategories()` chỉ trả visible categories hoặc fallback safe categories; hidden/archived categories không xuất hiện như filter active.
  - [x] `/kien-thuc/[slug].astro` tiếp tục dùng `getPublicKnowledgeArticleBySlug()` và trả 404 an toàn cho unknown/draft/hidden/archived/future/category-hidden article.
  - [x] Không reintroduce implicit featured selection từ article list như `publishedArticleCards.slice(0, 3)`; featured section chỉ dùng `getPublicFeaturedKnowledgeArticles()` khi source là `published`, fallback fixed-page khi chưa có featured DB rows public-safe.
  - [x] Nếu public list source là fallback, filter fallback data chỉ trong phạm vi static safe data hiện có; tuyệt đối không đọc draft/admin data để “lấp” kết quả.
  - [x] Không đưa Free Resource management, lead form backend, full media library, hoặc public pagination phức tạp vào story này nếu không cần để đạt AC.

- [x] Mở rộng focused tests và verification (AC: 1, 2, 3, 4, 5)
  - [x] Mở rộng `tests/e2e/admin-knowledge-articles.spec.ts` cho admin query/page contract: search/status/category/page size 25, stable pagination hrefs preserve filters, out-of-range page recovery, total/result count, no-match/reset state.
  - [x] Thêm public helper tests cho category slug filter, search filter, combined search+category, hidden category exclusion, hidden/archived/future article exclusion, và active-filter no-match không trả unfiltered fallback.
  - [x] Thêm public page source tests chứng minh `/kien-thuc.astro` dùng `Astro.url.searchParams`, form GET thật, category query links, reset href, result/no-match/empty text, và không import `@server/knowledge/queries`, `@server/knowledge/service`, `@db/schema/knowledge`, `actions.knowledge`, hoặc `knowledgeArticles`.
  - [x] Giữ và mở rộng regression tests hiện có cho featured explicit max-three/order và public detail safe 404.
  - [x] Chạy `npm run check`, `npm run build`, và focused Playwright spec `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line`.

### Review Findings

- [x] [Review][Patch] Public active filters skip fallback-safe content when no published DB rows exist [src/server/knowledge/public.ts:355]
- [x] [Review][Patch] Fallback category cards link with section IDs instead of filterable public category slugs [src/pages/kien-thuc.astro:66]
- [x] [Review][Patch] Static featured fallback can exceed the max-three featured limit [src/pages/kien-thuc.astro:46]
- [x] [Review][Patch] Empty category query suppresses the valid categorySlug fallback alias [src/pages/kien-thuc.astro:23]
- [x] [Review][Patch] Unknown or hidden category slug is rendered as an active public filter [src/pages/kien-thuc.astro:76]

## Dev Notes

### Current Repository State

- Repo không có `.git` metadata trong workspace (`baseline_commit: NO_VCS`); dùng file inspection và story history thay cho git diff.
- Stack hiện tại từ `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`, Better Auth `^1.6.20`, Tailwind `^4.3.1`.
- Story 5.4 đã thêm featured metadata vào `published_knowledge_articles`, admin featured form, `getPublicFeaturedKnowledgeArticles()`, và tests trong `tests/e2e/admin-knowledge-articles.spec.ts`.
- Admin Knowledge list hiện đã có một phần scope của story này: `/admin/knowledge` đọc `search`, `status`, `categoryId`, `page`; `getKnowledgeArticleAdminListPage()` dùng `limit = 25`; `KnowledgeArticleList.astro` có empty/no-match copy và pagination links. Story này nên hoàn thiện/kiểm thử, không viết lại.
- Public `/kien-thuc` hiện có search input tĩnh và category links trỏ `#bai-viet`; chưa có filter bằng URL query/result count/no-match state.

### Existing Code To Build On

- Admin list/query: `src/server/knowledge/queries.ts`, `src/pages/admin/knowledge/index.astro`, `src/components/admin/knowledge/KnowledgeArticleList.astro`.
- Knowledge public helpers: `src/server/knowledge/public.ts` với `getPublicKnowledgeCategories()`, `getPublicKnowledgeArticles()`, `getPublicFeaturedKnowledgeArticles()`, `getPublicKnowledgeArticleBySlug()`.
- Public pages: `src/pages/kien-thuc.astro`, `src/pages/kien-thuc/[slug].astro`.
- Knowledge schema/types: `src/db/schema/knowledge.ts`, `src/server/knowledge/knowledge.types.ts`.
- Existing tests: `tests/e2e/admin-knowledge-articles.spec.ts`.
- Static fallback data: `src/data/content.ts` exports `articles` và `categories`; fallback exists for the pre-CMS public site and must remain public-safe.

### Current Behavior To Preserve

- Public article list and detail read from `published_knowledge_articles`, not `knowledge_articles`.
- Public-safe rows require published status, current `publishedAt`, and visible category.
- `getPublicFeaturedKnowledgeArticles()` returns at most 3 explicit featured rows ordered by `featuredOrder`, then deterministic tie-breaks; if no public-safe featured DB row exists, `/kien-thuc` keeps fixed-page/static featured fallback.
- `getPublicKnowledgeArticleBySlug()` returns `null` for unsafe rows and `/kien-thuc/[slug].astro` responds with a generic public 404.
- Admin list remains under `CONTENT_ADMIN_ROLES`; public page must not call admin actions or role-protected server query helpers.

### Implementation Guidance

- Prefer server-side filtering in `src/server/knowledge/public.ts`. Public page code should build query params and render state; it should not know Drizzle schema or draft tables.
- Reuse the existing `normalizeOptionalText`, `isPublicArticleRow`, `toPublicArticle`, and `selectPublicArticleRows` patterns in `public.ts` instead of duplicating mapping code.
- If adding `totalCount`, keep the count query tied to the same condition builder as item query to prevent mismatched result count. With current MVP volume under 5,000 records, a simple count query is acceptable.
- Build URL helpers with `URLSearchParams` in the Astro page, matching the existing admin `buildListHref()` style. Search/category changes must preserve the other filter and omit empty params.
- Public category filters should use slugs, not internal IDs. Admin category filters can keep IDs because they are role-protected.
- Public no-match copy should be operational and Vietnamese, e.g. "Không có bài viết phù hợp bộ lọc hiện tại." Keep reset visible.

### Project Structure Notes

- Keep server read logic in `src/server/knowledge/public.ts` for public and `src/server/knowledge/queries.ts` for admin.
- Keep public UI in `src/pages/kien-thuc.astro`; do not add a React island for simple GET filters.
- Keep admin UI in existing Astro components; do not introduce a new table/filter library.
- Keep tests in `tests/e2e/admin-knowledge-articles.spec.ts` unless a new focused public spec becomes clearly cleaner.
- No migration should be required unless implementation adds database indexes for public search/category. If adding an index, generate a new Drizzle migration and do not edit old migrations.

### Previous Story Intelligence

- Story 5.4 code review added missing unknown featured article ID coverage. Continue testing negative public/query cases explicitly; source-contract tests alone are not enough for unsafe rows.
- Story 5.4 preserved the rule that featured display is explicit. Do not turn normal article list order into featured selection.
- Story 5.3/5.4 established that public fallback exists only to keep the site presentable before CMS content exists. Once DB content/filter state exists, do not let fallback hide a real no-match state.
- Existing Knowledge tests use lightweight select/mutation mocks. Extend those mocks carefully for count/filter cases instead of introducing a database-dependent test harness.

### Latest Technical Notes

- Astro render context exposes current page URL through the `Astro` global, suitable for reading `Astro.url.searchParams` in `.astro` pages: https://docs.astro.build/en/reference/api-reference/
- Astro forms work with plain HTML forms and named inputs; basic validation can remain native when no client island is needed: https://docs.astro.build/en/recipes/build-forms/
- Drizzle `select().where(...)` uses filter operators such as `eq`, `lte`, `and`, `or`, and `ilike`; keep query filters parameterized through these operators: https://orm.drizzle.team/docs/select and https://orm.drizzle.team/docs/operators
- Drizzle conditional filters can be composed with optional conditions using `and()`/`or()`; this matches the current admin query pattern: https://orm.drizzle.team/docs/guides/conditional-filters-in-query
- For limit/offset pagination, Drizzle recommends stable ordering with a unique tie-breaker to avoid inconsistent page results: https://orm.drizzle.team/docs/guides/limit-offset-pagination

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 5.5: Knowledge List, Filters and Public Rendering`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 5: Knowledge Content Management`
- PRD requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-16`, `#FR-17`, `#FR-18`
- PRD public page content: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.3 Content Model Overview`
- UX filter/list rules: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`, `#State Patterns`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Previous implementation context: `_bmad-output/implementation-artifacts/5-4-featured-article-selection.md`

## Change Log

- 2026-06-26: Created Story 5.5 context for Knowledge list filters and public rendering.
- 2026-06-26: Implemented Story 5.5 admin/public filters, public rendering states, and regression tests.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED: `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` failed as expected on missing `totalCount`, `hasActiveFilters`, public filter contract and `/kien-thuc` source markers.
- GREEN focused: `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` passed 30/30.
- Quality: `npm run check` passed with 0 errors/warnings/hints.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 191, skipped 38.
- Review patch verification: `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` passed 31/31.
- Review patch quality: `npm run check` passed with 0 errors/warnings/hints.
- Review patch build: `npm run build` passed.
- Review patch regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 192, skipped 38.

### Completion Notes List

- Added admin article list `totalCount` support tied to the same search/status/category conditions as paged rows, and surfaced result count/no-match copy in `KnowledgeArticleList`.
- Extended public Knowledge article helper with public-safe `search` and `categorySlug` filters, `hasActiveFilters`, `totalCount`, fallback filtering, and active-filter no-match behavior that does not resurrect unfiltered fallback rows.
- Wired `/kien-thuc` to use GET query filters via `Astro.url.searchParams`, preserve search when changing category, expose reset/result count states, and render distinct no-match vs empty states.
- Preserved public/draft separation: public list/detail/featured still read `published_knowledge_articles`; featured selection remains explicit with max-three/order semantics.
- Expanded focused Knowledge tests for admin count/page behavior, public helper filters/no-match, and public page source contracts; full E2E regression passed.
- Resolved code-review findings by filtering fallback-safe content when no public DB content exists, aligning fallback category slugs with public category slugs, capping static featured fallback to 3, preserving `categorySlug` alias when `category` is empty, and ignoring unknown/hidden category query slugs as active filters.

### File List

- `_bmad-output/implementation-artifacts/5-5-knowledge-list-filters-and-public-rendering.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/components/admin/knowledge/KnowledgeArticleList.astro`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/kien-thuc.astro`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/public.ts`
- `src/server/knowledge/queries.ts`
- `tests/e2e/admin-knowledge-articles.spec.ts`
