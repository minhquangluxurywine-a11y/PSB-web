---
baseline_commit: NO_VCS
---

# Story 3.5: Publish Fixed Page Content to Public Site

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn publish nội dung fixed page đã được validate,  
để Public Website hiển thị các thay đổi đã duyệt mà không cần sửa code hoặc deploy lại.

## Acceptance Criteria

1. Given một page draft pass validation, when Admin hoặc Editor publish, then public route tương ứng đọc nội dung vừa published, and draft-only fields không bị expose qua public rendering.
2. Given page draft thiếu hero title, hero description hoặc primary CTA, when user publish, then publish bị chặn, and blocker chỉ rõ field thiếu và trang/public surface bị ảnh hưởng.
3. Given một page được publish thành công, when write completes, then revision `page_content` được tạo với before/after snapshots, and page row/admin editor hiển thị status, timestamp và editor/publisher đã cập nhật.
4. Given public visitor mở một fixed public page, when page renders, then page chỉ dùng published content hoặc fallback static/default an toàn, and hidden/disabled sections không render.
5. Given publish persistence fails, when action returns a retryable error, then draft vẫn nguyên vẹn, published snapshot hiện có không bị thay đổi, and user có thể retry publish mà không nhập lại dữ liệu.

## Tasks / Subtasks

- [x] Thêm published snapshot persistence cho fixed pages, không dùng draft columns làm public source (AC: 1, 3, 4, 5)
  - [x] Mở rộng `src/db/schema/pages.ts` với published snapshot riêng. Khuyến nghị theo pattern Epic 2: thêm `publishedPages = pgTable("published_pages", ...)` thay vì thêm public read trực tiếp trên draft columns của `pages`.
  - [x] Published snapshot phải chứa stable metadata (`id`, `slug`, `label`, `publicPath`), SEO/hero fields, `sectionsPublished`/`sections_published` JSONB typed theo `PageSectionsDraftState`, `publishedByUserId`, `publishedAt`.
  - [x] Giữ bảng `pages` là draft/admin metadata source. Publish chỉ cập nhật `pages.status`, `publishedAt`, `publishedByUserId` và nên cập nhật `updatedAt`/`updatedByUserId` theo publish event để list hiện tại hiển thị timestamp/editor đúng.
  - [x] Generate Drizzle migration bằng `npm run db:generate`; nếu local cần env, dùng `DATABASE_URL` tạm như các story trước nhưng không hardcode env vào repo.
  - [x] Không sửa trực tiếp migration cũ, không xoá draft columns, không đổi tên fixed slugs/public paths.

- [x] Thêm publish action/service contract cho Page Content (AC: 1, 2, 3, 5)
  - [x] Thêm schema input dạng form trong `src/server/content/schemas.ts`, ví dụ `publishFixedPageContentSchema = z.object({ pageSlug: ... })`, dùng fixed page key validation hiện có.
  - [x] Thêm action trong `src/actions/content.ts`, khuyến nghị `actions.content.publishFixedPageContent`, với `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)` để Admin/Editor publish được và Sales/unauth bị chặn.
  - [x] Thêm service trong `src/server/content/service.ts`, khuyến nghị `publishFixedPageContent(input, { actorUserId, dbClient?, now?, recordRevisionFn? })`.
  - [x] Service phải đọc draft server-side từ DB/defaults, validate, rồi trong cùng transaction upsert published snapshot, update `pages` publish metadata và ghi revision. Không publish từ hidden form payload của browser.
  - [x] Trả result shape nhất quán với các service hiện có: success có `publishedValues`/`message`; failure có `draft`, `blockers?`, `fieldErrors?`, `formError`, `retryable?`.
  - [x] Transient DB failure phải trả retryable error và không làm mất draft hoặc overwrite published snapshot cũ.

- [x] Dùng validation hiện có nhưng làm blocker publish thật (AC: 2, 4)
  - [x] Compose validation từ `validatePageSectionsForPublish(pageSlug, draft, seoHero)` và existing Zod/URL/media constraints trong `src/server/content/schemas.ts`.
  - [x] Tối thiểu block thiếu `seoHero.heroTitle`, `seoHero.heroDescription`, `seoHero.primaryCtaLabel`, `seoHero.primaryCtaHref` đúng AC/PRD.
  - [x] Nếu UI vẫn gắn badge "Bắt buộc khi publish" cho SEO title/meta description, publish validation phải block chúng hoặc UI copy phải được chỉnh để không nói sai. Không để UI báo required nhưng service cho publish.
  - [x] CTA href phải tiếp tục dùng `isSafeCtaHref`; không publish `javascript:`, protocol-relative URL, backslash path hoặc URL rỗng khi label có giá trị.
  - [x] Disabled critical sections đã có warning từ Story 3.3; publish không cần block nếu draft đã có confirmation hợp lệ, nhưng checklist phải giữ warning để user biết public surface bị ảnh hưởng.
  - [x] Blockers phải có target anchor/link về field liên quan trong page editor, ví dụ hero fields trong `PageSeoHeroForm` và section paths trong `PageSectionsForm`.

- [x] Thêm public-safe read model tách khỏi draft/admin read paths (AC: 1, 4)
  - [x] Tạo module riêng như `src/server/content/public.ts` hoặc tên tương đương; public routes chỉ import helper từ module này.
  - [x] Helper khuyến nghị: `getPublishedFixedPageContent(slug, options?)` trả `null` cho slug không thuộc 6 fixed pages và trả model public-safe cho slug hợp lệ.
  - [x] Model nên gồm `page`, `seoHero`, `sections`, `definitionsByKey`, `sectionsByKey`, `source: "published" | "fallback"`, `publishedAt`, `publishedByUserId`.
  - [x] Khi có published row, helper chỉ đọc `published_pages`, không đọc `pages.seoTitle`, `pages.sectionsDraft` hoặc draft helper.
  - [x] Khi chưa có published row hoặc server env unavailable ở public build/runtime, helper fallback sang `getDefaultPageSeoHeroValues(pageSlug)` và `getDefaultPageSectionsDraft(pageSlug)`, rồi dùng `getPublishablePageSections` để bảo toàn current public site.
  - [x] Public helper phải filter/sort sections bằng published snapshot + `getPublishablePageSections`; disabled sections không render.

- [x] Cập nhật 6 public routes để đọc published-only content (AC: 1, 4)
  - [x] Update `src/pages/index.astro`, `giai-phap.astro`, `website-mau.astro`, `kien-thuc.astro`, `gioi-thieu.astro`, `lien-he.astro` để gọi public helper theo slug cố định.
  - [x] Pass published SEO title/meta vào `BaseLayout`. `BaseLayout` vẫn lấy published global settings như hiện tại.
  - [x] Pass published hero values vào `PageHero`; nếu cần, mở rộng `src/components/PageHero.astro` để nhận `imageSrc`/`imageAlt` hoặc fallback placeholder mà không phá layout hiện tại.
  - [x] Mỗi public route phải conditionally render section theo `sectionsByKey.has(sectionKey)`. Section bị disable trong published snapshot không xuất hiện trên public HTML.
  - [x] Với section có fields/items do `PageSectionsForm` quản lý, dùng published field/item values cho heading, description, CTA và repeatable item copy/order.
  - [x] Với các section còn phụ thuộc entity chưa có trong Epic 4/5 như service packages, comparison rows, samples, articles hoặc contact form, giữ existing data/component làm nguồn nội dung chi tiết tạm thời nhưng vẫn dùng published section visibility/title/description nơi phù hợp. Không tạo CRUD hoặc entity publish cho Epic 4/5 trong story này.
  - [x] Không tạo generic page builder renderer làm mất bố cục public hiện tại. Mục tiêu là fixed-page rendering có dữ liệu published, giữ visual structure hiện hữu nhiều nhất có thể.

- [x] Thêm publish panel/action vào page editor (AC: 1, 2, 3, 5)
  - [x] Thêm component như `src/components/admin/pages/PagePublishPanel.astro` hoặc block rõ trong `src/pages/admin/pages/[slug].astro`.
  - [x] Panel hiển thị status hiện tại, last published timestamp, publisher, link preview nháp và nút publish.
  - [x] Nút publish là primary action, label trực tiếp như `Publish trang này`; copy phải nói rõ object affected, ví dụ `Public page /giai-phap sẽ cập nhật sau khi publish thành công`.
  - [x] Khi blockers tồn tại, hiển thị checklist với field thiếu, affected page/surface và link về field. Không dùng toast làm nơi duy nhất chứa blocker.
  - [x] Sau publish success, hiển thị success message, status badge `Công khai`, timestamp và publisher; draft forms vẫn giữ giá trị đã publish.
  - [x] Giữ preview route `/admin/preview/pages/[slug]` chỉ preview draft; không biến preview route thành publish endpoint.

- [x] Cập nhật admin list/status read model (AC: 3)
  - [x] Mở rộng `AdminPublicPageListItem` nếu cần để có `publishedAt`, `publishedAtLabel`, `publishedByUserId`, `publishedByEmail`/`Name`.
  - [x] `getLifecycleStatus` hiện dùng `status`, `updatedAt`, `publishedAt`; preserve behavior `published` khi publish mới xong và `draft_changes` khi draft save sau publish.
  - [x] Page list/editor phải cho user thấy rõ khác biệt giữa "Công khai" và "Có thay đổi nháp".
  - [x] Không dùng published snapshot làm draft baseline cho form save; draft vẫn đọc từ `pages`/defaults.

- [x] Revision snapshot và transaction guardrails (AC: 3, 5)
  - [x] Revision `changeType: "published"`, `entityType: "page_content"`, `entityId` là fixed page slug, `entityLabel` là nhãn tiếng Việt.
  - [x] `previousSnapshot` phải là published snapshot trước đó hoặc `null` nếu lần đầu publish; không dùng draft snapshot làm previous published state.
  - [x] `newSnapshot` phải là snapshot persisted sau khi upsert published row, gồm SEO/hero, published sections, published metadata và slug/path.
  - [x] Revision capture nằm trong service/transaction, không nằm trong UI.
  - [x] Nếu một phần write fail, transaction rollback toàn bộ: không có trạng thái `pages.status = published` khi `published_pages` hoặc revision fail.

- [x] Thêm tests và chạy verification (AC: 1, 2, 3, 4, 5)
  - [x] Thêm focused spec như `tests/e2e/admin-page-publish.spec.ts`.
  - [x] Source-contract tests: schema/migration có published snapshot; content action/service có publish; public routes import public helper; public routes không import draft helpers/`sectionsDraft`; preview route không chứa publish action.
  - [x] Service tests bằng mock DB: publish defaults/missing row, block invalid hero/CTA, upsert published snapshot, update `pages` metadata, record revision, rollback/return retryable on failure.
  - [x] Public helper tests: fallback before first publish, published row wins after publish, later draft save không đổi public read, disabled sections omitted.
  - [x] Permission tests: Admin/Editor publish allowed; Sales/unauth direct action denied and không nhận draft/published private metadata ngoài public content.
  - [x] DB-backed browser flow khi env đủ: save draft hero/section, public route chưa đổi; publish; public route đổi; save draft lần nữa; public route giữ bản published cũ; publish lần hai; public route đổi; revision list có `page_content`/`published`.
  - [x] Chạy `npm run check`, `npm run build`, focused page publish spec, focused page content specs liên quan, và full Chromium regression trước review.

### Review Findings

- [x] [Review][Patch] Partial publish writes can commit after a retryable failure because errors are caught inside the transaction [src/server/content/service.ts:718]
- [x] [Review][Patch] Draft saves do not share the publish lock, so a concurrent draft save can be hidden by publish metadata [src/server/content/service.ts:296]
- [x] [Review][Patch] Publish validation rechecks required section fields but skips section URL/media/max-length constraints for persisted drafts [src/server/content/page-sections.ts:1210]
- [x] [Review][Patch] Several public routes ignore published repeatable section item copy/order and render static arrays instead [src/pages/giai-phap.astro:39]
- [x] [Review][Patch] Knowledge page requires a primary hero CTA for publish but never renders the published hero CTA [src/pages/kien-thuc.astro:18]
- [x] [Review][Patch] Admin publish panel cannot show publisher name/email because the admin page query only hydrates updatedBy user data [src/server/content/queries.ts:277]
- [x] [Review][Patch] Publish permission error text is mojibake while neighboring action messages are valid Vietnamese [src/actions/content.ts:71]

## Dev Notes

### Current Repository State

- Workspace hiện tại không phải Git repository; dùng `baseline_commit: NO_VCS` và dựa vào file/story inspection.
- Stories 3.1-3.4 đã done. Page Content hiện có fixed six-page registry, admin list/editor, SEO/hero draft form, fixed section draft form, publish validation helper, protected draft preview và revision capture cho save draft.
- `src/db/schema/pages.ts` hiện chỉ có một bảng `pages` với draft SEO/hero columns và `sectionsDraft`. Bảng này có `status`, `publishedByUserId`, `publishedAt`, nhưng chưa có published content snapshot tách biệt.
- Nếu public routes đọc các draft columns hiện tại sau khi `status = published`, lần save draft sau publish có thể rò ra public ngay. Story này phải sửa bằng published snapshot riêng hoặc cơ chế tương đương có thể chứng minh tách draft/published.
- Pattern đã chạy tốt ở Epic 2 là `site_settings` draft + `published_site_settings` public snapshot. Page Content nên học pattern này thay vì tạo đường tắt.
- `src/server/content/queries.ts` hiện là admin/draft read path: `getPageSeoHeroDraftBySlug`, `getPageSectionsDraftBySlug`, `getPageDraftPreviewBySlug`. Public routes không được import các helper này.
- `src/pages/admin/pages/[slug].astro` hiện render status panel, preview link, `PageSeoHeroForm`, `PageSectionsForm` và checklist non-mutating. Story này thêm publish panel/action vào chính surface này.
- `src/pages/admin/preview/pages/[slug].astro` đã protected bằng `requireRole(CONTENT_ADMIN_ROLES)` và chỉ preview draft. Không thêm publish mutation ở preview route.
- Public pages hiện hardcoded trong `src/pages/*.astro` và shared data trong `src/data/content.ts`; `BaseLayout` đã dùng `getPublishedGlobalSettings()`.

### Source Requirements

- Epic Story 3.5 yêu cầu publish fixed page content để public site phản ánh approved updates.
- PRD FR-8/FR-9/FR-10/FR-11/FR-32 yêu cầu 6 fixed pages, SEO/hero/section editing, preview trước publish và published-only public rendering.
- PRD role matrix cho phép Admin và Editor publish Page Content trực tiếp trong MVP-1; Sales không có quyền content publishing.
- UX Publishing Safety yêu cầu edit -> save draft -> preview -> validate -> publish -> revision record -> published timestamp.
- Architecture bắt buộc public pages read only published content, admin pages read draft/published by role, domain services own writes/transactions/revisions.

### Data Model And Publish Contract

Recommended table shape:

```ts
export const publishedPages = pgTable("published_pages", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  label: text("label").notNull(),
  publicPath: text("public_path").notNull(),
  seoTitle: text("seo_title").notNull(),
  metaDescription: text("meta_description").notNull(),
  heroEyebrow: text("hero_eyebrow").notNull(),
  heroTitle: text("hero_title").notNull(),
  heroDescription: text("hero_description").notNull(),
  primaryCtaLabel: text("primary_cta_label").notNull(),
  primaryCtaHref: text("primary_cta_href").notNull(),
  secondaryCtaLabel: text("secondary_cta_label").notNull(),
  secondaryCtaHref: text("secondary_cta_href").notNull(),
  heroMediaRef: text("hero_media_ref").notNull(),
  sectionsPublished: jsonb("sections_published").$type<PageSectionsDraftState>().notNull(),
  publishedByUserId: text("published_by_user_id").references(() => user.id, { onDelete: "set null" }),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
});
```

Implementation may choose same-table published columns instead, but only if tests prove public read never reads draft columns and later draft saves do not change public output. Do not ship a status-only publish.

Publish service algorithm:

1. Resolve fixed page definition from slug; reject unknown slug.
2. Read draft SEO/hero and sections from existing helpers or internal equivalent server-side.
3. Normalize draft sections with existing `resolvePageSectionsDraft`/`getPublishablePageSections`.
4. Validate publish blockers.
5. In one transaction: lock page row/snapshot scope if needed, read previous published snapshot, upsert published snapshot, upsert/update `pages` metadata, read new published snapshot, record revision.
6. Return success model; otherwise rollback and return retryable failure or blockers.

### Public Rendering Contract

- Public read helper should be the only DB-facing source imported by fixed public pages.
- Fallback behavior is required. Before first publish, the public site must keep current content using defaults and static arrays instead of crashing or showing blank pages.
- Published section visibility must affect public HTML. If `final-cta` or a noncritical section is disabled in published snapshot, that section should not render.
- Draft changes after publish must not affect public routes until the next successful publish.
- Public pages should remain SSR/on-demand compatible under current `output: "server"` Astro config. Do not add client-side fetching for page content.
- Public render should keep existing visual structure. Replace values in current components and conditionally omit fixed sections; do not rebuild the public site into a generic admin preview layout.

### UI And UX Requirements

- Publish panel belongs near the status/preview area of `src/pages/admin/pages/[slug].astro`, before long editor forms if practical.
- Microcopy in Vietnamese must be operational and direct: short first sentence, name the public page/path affected, no celebratory marketing tone.
- Use existing admin primitives: `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `admin-button-primary`, `admin-button-secondary`, `form-field`.
- Status labels must include text, not color only.
- Publish blockers must be visible near publish action and link to fields. Field-level errors in forms remain near fields.
- Preserve dirty-state behavior from Story 3.2/3.3. Publish should use saved draft on server; if user has unsaved form changes, copy near publish should remind "Publish dùng bản nháp đã lưu gần nhất."
- Do not hide the publish button solely by disabled state without showing why; if disabled or blocked, list blockers.

### Previous Story Intelligence

- Story 3.4 review fixed read-time CTA safety and media fallback in preview. Public rendering must also guard CTA hrefs and missing/invalid hero media instead of rendering unsafe links or broken blank images.
- Story 3.4 added source-contract tests that public pages do not import draft helpers. Update them deliberately for Story 3.5: public pages should import the new public helper, still not draft helpers.
- Story 3.3 hardened section schema validation against missing/unknown/duplicate sections/items/fields/order. Reuse those helpers; do not parse section JSON manually in publish service.
- Story 3.3/3.4 DB-backed E2E flows restore changed draft data in `finally`; use the same cleanup discipline for publish E2E because it affects live public output.
- Story 2.4 settings publish established draft/published separation, blockers, retryable failure and revision capture. Mirror that style before inventing new publish semantics.

### Anti-Patterns And Scope Boundaries

- Do not let public routes import `getPageSeoHeroDraftBySlug`, `getPageSectionsDraftBySlug`, `getPageDraftPreviewBySlug`, `pages.sectionsDraft`, `actions.content.*` or Drizzle directly.
- Do not make `pages.status = "published"` the only publish behavior.
- Do not overwrite or clear draft values after publish. Draft should remain editable and can diverge after later saves.
- Do not implement unpublish, archive, delete, approval workflow, revision restore/diff, public staging URLs or token share URLs.
- Do not implement Epic 4/5 entity CRUD/publish for service packages, comparison rows, sample websites, articles or categories.
- Do not introduce React/RHF/TanStack for this story unless an existing Astro form cannot meet the specific publish panel need. Current page-content UI uses Astro forms and inline scripts.
- Do not add REST endpoints for publish unless Astro Actions cannot satisfy a tested requirement.
- Do not weaken role checks or navigation permissions.

### Expected File Changes

Likely new files:

- `src/server/content/public.ts`
- `src/components/admin/pages/PagePublishPanel.astro`
- `tests/e2e/admin-page-publish.spec.ts`
- New Drizzle migration and snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/3-5-publish-fixed-page-content-to-public-site.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/content.ts`
- `src/components/PageHero.astro`
- `src/db/schema/pages.ts`
- `src/pages/admin/pages/[slug].astro`
- `src/pages/index.astro`
- `src/pages/giai-phap.astro`
- `src/pages/website-mau.astro`
- `src/pages/kien-thuc.astro`
- `src/pages/gioi-thieu.astro`
- `src/pages/lien-he.astro`
- `src/server/content/content.types.ts`
- `src/server/content/queries.ts`
- `src/server/content/schemas.ts`
- `src/server/content/service.ts`
- `tests/e2e/admin-pages.spec.ts`
- `tests/e2e/admin-page-sections.spec.ts`
- `tests/e2e/admin-page-preview.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`

### Latest Technical Information

Verified on 2026-06-22 from local `package.json` and official docs:

- Astro `^6.4.8`: project uses `output: "server"` with `@astrojs/vercel`; on-demand rendering supports personalized/fresh server content for routes, while routes that should never prerender can explicitly use `export const prerender = false`. Source: https://docs.astro.build/en/guides/on-demand-rendering/
- Astro Actions are the existing mutation path. Actions provide backend functions callable from forms and support input validation before handler execution. Source: https://docs.astro.build/en/guides/actions/
- Drizzle ORM `^0.45.2`: PostgreSQL `jsonb()` columns can use `.$type<...>()` for TypeScript typing, but runtime validation still belongs in service/Zod code. Source: https://orm.drizzle.team/docs/column-types/pg
- Drizzle transactions support wrapping multiple statements in a single atomic operation; use the same transaction pattern already present in settings/page draft services for publish. Source: https://orm.drizzle.team/docs/transactions
- Drizzle Kit migration workflow stays `npm run db:generate`/`npm run db:migrate`; schema changes must be accompanied by generated migrations. Source: https://orm.drizzle.team/docs/migrations
- Project versions relevant to this story: Astro `^6.4.8`, `@astrojs/vercel` `^10.0.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-page-publish.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts tests/e2e/admin-page-sections.spec.ts tests/e2e/admin-page-preview.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`

Recommended before code review:

- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor can publish; Sales/unauth cannot.
- Invalid draft blockers prevent writes.
- Publish writes published snapshot, updates page status metadata and creates `page_content` revision.
- Public routes use published helper and never draft helpers.
- Public output remains fallback/default before first publish.
- Public output changes only after publish, not after save draft.
- Disabled sections are omitted from public HTML after publish.
- Existing settings publish, page draft save, page preview and revision history regressions still pass.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 3.5: Publish Fixed Page Content to Public Site`
- Epic 3 context: `_bmad-output/planning-artifacts/epics.md#Epic 3: Fixed Public Page Content Management`
- PRD Page Content and FR-8/FR-9/FR-10/FR-11: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.4 Page Content Management`
- PRD FR-30/FR-32 and role assumptions: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- PRD addendum content model: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md#Content Model Notes`
- Architecture public/draft boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Architecture data flow: `_bmad-output/planning-artifacts/architecture.md#Integration Points`
- UX Publishing Safety: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Publishing Safety`
- UX Content Editing Model: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Content Editing Model`
- Design preview/editor/status patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous completed story: `_bmad-output/implementation-artifacts/3-4-auth-protected-page-draft-preview.md`
- Settings publish pattern: `src/server/settings/service.ts`, `src/server/settings/queries.ts`, `src/db/schema/settings.ts`, `src/components/admin/settings/PublishSettingsPanel.astro`

### Project Structure Notes

- Alignment: story extends existing `src/server/content`, `src/actions/content.ts`, `src/components/admin/pages`, `src/pages/admin/pages`, `src/db/schema/pages.ts`, public `src/pages/*.astro` and `tests/e2e` patterns.
- Detected variance: architecture examples mention `src/server/content/public.ts`; repo currently has no such file. Creating it is the cleanest way to enforce public-only published read boundaries.
- Detected variance: architecture says publish action naming example `content.publishPage`; current code uses explicit names like `updatePageSeoHeroDraft`. Prefer an explicit name like `publishFixedPageContent` to avoid generic scope confusion.
- Detected variance: public pages currently hardcode content and use existing data arrays. Story 3.5 should migrate visible fixed-page SEO/hero/section data gradually through published read helpers while preserving existing visual layout and deferring Epic 4/5 entity sources.
- `project-context.md` was not found; this story is based on PRD, addendum, architecture, UX docs, readiness report, previous stories, current repository inspection and official docs.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- npm run test:e2e -- tests/e2e/admin-page-publish.spec.ts --project=chromium --reporter=line
- npm run check
- npm run test:e2e -- tests/e2e/admin-pages.spec.ts tests/e2e/admin-page-sections.spec.ts tests/e2e/admin-page-preview.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line
- npm run build
- npm run test:e2e -- --project=chromium --reporter=line

### Completion Notes List

- Added separate published_pages snapshot persistence and Drizzle migration for fixed-page published content.
- Added publish service/action with server-side draft reads, blockers, retryable failure handling, page metadata update and page_content published revision capture.
- Added public-safe helper and updated all six fixed public routes to use published/fallback SEO, hero and section visibility.
- Added admin publish panel to the page editor and focused publish regression coverage.

### File List

- _bmad-output/implementation-artifacts/3-5-publish-fixed-page-content-to-public-site.md
- _bmad-output/implementation-artifacts/sprint-status.yaml
- drizzle/0012_great_preak.sql
- drizzle/meta/_journal.json
- drizzle/meta/0012_snapshot.json
- src/actions/content.ts
- src/components/PageHero.astro
- src/components/admin/pages/PagePublishPanel.astro
- src/db/schema/pages.ts
- src/pages/admin/pages/[slug].astro
- src/pages/giai-phap.astro
- src/pages/gioi-thieu.astro
- src/pages/index.astro
- src/pages/kien-thuc.astro
- src/pages/lien-he.astro
- src/pages/website-mau.astro
- src/server/content/content.types.ts
- src/server/content/page-sections.ts
- src/server/content/public.ts
- src/server/content/queries.ts
- src/server/content/schemas.ts
- src/server/content/service.ts
- tests/e2e/admin-page-publish.spec.ts

## Change Log

- 2026-06-22: Created Story 3.5 and marked it ready for development.
- 2026-06-22: Implemented fixed-page publish snapshots, public read model, admin publish UI and verification suite; story ready for review.
