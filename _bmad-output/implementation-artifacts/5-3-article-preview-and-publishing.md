---
baseline_commit: NO_VCS
---

# Story 5.3: Article Preview and Publishing

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or Editor,  
I want to preview and publish knowledge articles,  
So that new content appears publicly only after validation.

## Acceptance Criteria

1. Given an article draft exists, when the user opens preview, then the preview renders draft article data in an authenticated context, and the public article route remains unchanged.
2. Given the article draft passes validation, when the user publishes, then the article becomes publicly visible according to its status and publish date, and public Knowledge pages can include it.
3. Given category, slug or required SEO/content fields are invalid, when the user attempts to publish, then publish is blocked, and the blocker identifies the fields to fix.
4. Given an article is published, when the write completes, then revision history records the before/after article state, and the admin list shows status `Công khai` with timestamp/editor.
5. Given a public visitor opens a draft or hidden article URL, when the page resolves, then draft/hidden content is not shown, and the response is safe for public users.

## Tasks / Subtasks

- [x] Add article publish data model and migration (AC: 2, 4, 5)
  - [x] Extend `KNOWLEDGE_ARTICLE_STATUSES`, `knowledgeArticleStatusSchema`, DB check constraints, status presentation and list filters to include `published`; keep `saveKnowledgeArticleDraftSchema` and `saveKnowledgeArticleDraft()` coercing saved editor forms back to `draft`.
  - [x] Add `publishedKnowledgeArticles` in `src/db/schema/knowledge.ts` mapped to `published_knowledge_articles`.
  - [x] Published snapshot fields must include article public data: `id`, `title`, `slug`, `categoryId`, `excerpt`, `content`, `featuredImageRef`, `seoTitle`, `metaDescription`, `status`, `publishedByUserId`, `publishedAt`, and an `updatedAt`/snapshot timestamp if useful for ordering.
  - [x] Constrain published snapshot `status` to public lifecycle values needed by this epic, at minimum `published`, `hidden`, `archived`; public queries must only return `published`.
  - [x] Add unique/index support for public lookup and ordering: unique `slug`, index on `status + published_at`, index on `category_id`, and export schema through `src/db/schema/index.ts`.
  - [x] Generate the next Drizzle SQL migration and metadata snapshot. Do not hand-edit old migrations.
  - [x] Wire category archive protection to count published article snapshot rows by category instead of always returning zero.

- [x] Add publish contracts, validation and service workflow (AC: 2, 3, 4, 5)
  - [x] Add `publishKnowledgeArticleSchema` for form actions with server-owned ids only; no client-supplied content should be trusted for publish.
  - [x] Add publish result/blocker types in `src/server/knowledge/knowledge.types.ts`, including `id`, `field`, `label`, `message`, `targetId`, and `publicPath` or equivalent guidance.
  - [x] Reuse `validateKnowledgeArticlePublishFields()` from Story 5.2 for required title, slug, category, excerpt, content, featured image, SEO title and meta description; do not duplicate validation rules.
  - [x] Extend publish validation so category must exist and be public-safe for publishing. A missing, hidden or archived category blocks publish with a field-level blocker on `categoryId`.
  - [x] Recheck slug uniqueness inside the publish transaction. Duplicate slugs across other article drafts or published snapshots must block publish with `slug` guidance.
  - [x] Implement `publishKnowledgeArticle(input, options)` in `src/server/knowledge/service.ts` using the existing article advisory lock key and a Drizzle transaction.
  - [x] In one transaction, load the saved draft, load any previous published snapshot, validate blockers, upsert the published snapshot, update the draft row to `status = "published"` with `publishedAt`, `publishedByUserId`, `updatedAt`, `updatedByUserId`, and record a revision.
  - [x] Revision must use entity type `knowledge_article`, change type `published`, `previousSnapshot` as the prior published snapshot or prior draft state, and `newSnapshot` as the published article snapshot. `newSnapshot` must be a non-null object.
  - [x] Return retryable failures with a clear `formError` and without exposing stack traces. Do not mutate public snapshot or draft status on blocked validation.

- [x] Add protected preview route and publish UI (AC: 1, 3, 4)
  - [x] Add `src/pages/admin/preview/knowledge/[id].astro` with `export const prerender = false`, `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`, and `getKnowledgeArticleDraftById()`.
  - [x] Preview route must render saved draft data only in AdminShell. It must not call public article helpers, create public routes, update `published_at`, or write revisions.
  - [x] Add a preview component such as `src/components/admin/knowledge/KnowledgeArticlePreview.astro` that uses the same field mapping the public detail page will use.
  - [x] Add a publish panel or publish section beside `KnowledgeArticleForm.astro`, following the `SampleWebsitePublishPanel.astro` action/result pattern.
  - [x] Add `actions.knowledge.publishKnowledgeArticle` in `src/actions/knowledge.ts` with `CONTENT_ADMIN_ROLES`; Sales and anonymous direct posts must be denied before service writes.
  - [x] Disable or explain publish for `/admin/knowledge/new` until the draft has been saved and has a server id.
  - [x] If editor fields are dirty, make the UI clear that publish uses the last saved draft and the user should save before publishing; do not silently publish unsaved browser-only changes.
  - [x] On blockers, show a field-focused list near publish controls and preserve the editor values already on screen.
  - [x] After successful publish, admin list status must show `Công khai` plus published timestamp/editor metadata.

- [x] Add public article helpers and safe public rendering (AC: 2, 5)
  - [x] Extend `src/server/knowledge/public.ts` with helpers such as `getPublicKnowledgeArticles()` and `getPublicKnowledgeArticleBySlug(slug)`.
  - [x] Public helpers must read from `published_knowledge_articles` only, filter `status = "published"`, `publishedAt is not null`, and `publishedAt <= now`, and never read draft-only `knowledge_articles` for public article content.
  - [x] Public helpers must join/validate category state so articles in hidden or archived categories are not exposed on public pages.
  - [x] Add `src/pages/kien-thuc/[slug].astro` for published article detail. Unknown, draft, hidden, archived, unpublished or category-hidden articles must render a safe 404 response using the repo's existing `Astro.response.status = 404` pattern.
  - [x] Update `src/pages/kien-thuc.astro` minimally so newly published articles can appear on the public Knowledge page while preserving current static fallback behavior before any DB articles are published.
  - [x] Keep Story 5.4 out of scope: no featured article selection UI or max-three featured rules here.
  - [x] Keep Story 5.5 out of scope: no full public filter UX beyond whatever minimal published article inclusion is required for this story.

- [x] Update admin list, queries and labels (AC: 2, 4)
  - [x] Extend `src/server/knowledge/queries.ts` list filtering and status presentation for `published`.
  - [x] Show `Công khai` as the Vietnamese status label for published articles and include published timestamp/editor in list row metadata.
  - [x] Preserve existing draft, hidden and archived filters. Existing Story 5.1/5.2 category and article list behavior must not regress.
  - [x] Keep query/service boundaries: Astro pages and components call query/action helpers, not Drizzle directly.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add source-contract tests for schema exports, `published_knowledge_articles`, `published` status, action registration, role guard, preview route protection and public helper boundaries.
  - [x] Add service tests for successful publish, missing/stale id, invalid slug, missing required fields, missing/hidden/archived category, duplicate slug, transaction/revision failure, and previous published snapshot revision behavior.
  - [x] Add public helper/route tests proving draft, hidden, archived and category-hidden articles are not shown publicly.
  - [x] Add UI/E2E coverage for preview route, publish blockers, successful publish, admin list `Công khai` state, and public article visibility after publish.
  - [x] Run `npm run check`, `npm run build`, and the focused Playwright specs for Knowledge article publish/list/public behavior.

### Review Findings

- [x] [Review][Patch] Publish can commit the public snapshot before a stale draft update failure returns [src/server/knowledge/service.ts:965]
- [x] [Review][Patch] First publish revision records no draft-before snapshot [src/server/knowledge/service.ts:941]
- [x] [Review][Patch] Public fallback can be suppressed by rows that are not public-safe [src/server/knowledge/public.ts:226]
- [x] [Review][Patch] Article-list cards discard published article detail URLs [src/pages/kien-thuc.astro:128]
- [x] [Review][Patch] Published articles are auto-selected into the featured max-three section [src/pages/kien-thuc.astro:35]
- [x] [Review][Patch] Public article detail lookup can surface a DB read failure instead of a safe not-found response [src/server/knowledge/public.ts:250]

## Dev Notes

### Current Repository State

- The repo uses Astro server output with Vercel adapter (`astro.config.mjs`). Dynamic public/admin routes can be server-rendered; follow existing `export const prerender = false` route patterns.
- Current stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`, Better Auth `^1.6.20`, Tailwind `^4.3.1`.
- The repo does not currently use React, React Hook Form, TanStack Query or client-side state libraries. Use Astro components, Astro Actions, services, queries and small inline scripts consistent with Stories 5.1/5.2.
- Existing public Knowledge page is `src/pages/kien-thuc.astro`; it currently renders static article content from `src/data/content.ts` and public categories from `@server/knowledge/public`.

### Existing Code To Build On

- Draft article schema/table/types: `src/db/schema/knowledge.ts`, `src/server/knowledge/knowledge.types.ts`, `src/server/knowledge/schemas.ts`.
- Draft article queries and saves: `src/server/knowledge/queries.ts`, `src/server/knowledge/service.ts`, `src/actions/knowledge.ts`.
- Admin article UI: `src/pages/admin/knowledge/index.astro`, `src/pages/admin/knowledge/[id].astro`, `src/components/admin/knowledge/KnowledgeArticleForm.astro`, `src/components/admin/knowledge/KnowledgeArticleList.astro`.
- Public category helper: `src/server/knowledge/public.ts`.
- Revision contract: `src/server/revisions/revisions.types.ts`, `src/server/revisions/service.ts`.
- Established publish patterns to mirror: `src/server/content/service.ts`, `src/actions/content.ts`, `src/pages/admin/preview/pages/[slug].astro`, `src/server/samples/service.ts`, `src/server/samples/public.ts`, `src/actions/samples.ts`, `src/components/admin/samples/SampleWebsitePublishPanel.astro`.

### Architecture And Scope Rules

- Public/draft separation is mandatory. Story 5.2 intentionally deferred article preview/publish/public snapshot; this story owns that boundary.
- Use a published snapshot table rather than exposing `knowledge_articles` directly to public routes. This matches fixed page and sample website publish architecture and keeps draft edits from changing public content until explicit publish.
- Admin publish must follow `edit -> save draft -> preview -> validate -> publish -> revision record -> published timestamp`.
- Astro Actions are the mutation boundary. Zod validates action input. Services own transactions, duplicate checks, revision writes and public snapshot writes.
- Pages/components must not import Drizzle schema or run direct SQL.
- Publish is explicit and role-gated to Admin/Editor through `CONTENT_ADMIN_ROLES`.
- Do not implement article hide UI unless needed to satisfy safe public filtering. The public helper must still guarantee hidden/draft/unpublished data cannot render.
- Do not add unrelated admin navigation, featured selection, filter UX, media picker or revision restore work.

### Validation And Blocker Guidance

- Required publish fields come from Story 5.2 validation: title, slug, category, excerpt, content, featured image reference, SEO title and meta description.
- Preserve Story 5.2 raw-input behavior: invalid raw slug or media reference should point to the attempted field value; publish blockers should not overwrite dirty editor inputs.
- Category publish rule should be stricter than draft save: draft can reference hidden category for admin work, but publish must block hidden/archived/missing categories because public helpers filter them out.
- Blocker messages must identify both the field and the affected public surface, for example `/kien-thuc/{slug}` or the Knowledge listing.

### Public Rendering Details

- `getPublicKnowledgeArticleBySlug(slug)` should return `null` for draft, hidden, archived, unpublished, missing published snapshot or hidden/archived category cases.
- `src/pages/kien-thuc/[slug].astro` must not reveal whether a non-public article exists. Use a generic safe 404 state.
- Keep static fallback for `src/pages/kien-thuc.astro` until at least one published DB article exists, mirroring the current category/sample fallback behavior. Once DB published articles exist, only published DB rows should be used for article cards.
- Published article detail must use article `seoTitle` and `metaDescription` for page metadata.
- Published article detail can use existing public layout/components and a simple escaped article body render with paragraph/line-break formatting. Do not use raw HTML rendering such as `set:html` for article body unless an existing sanitizer/renderer is reused and tested.

### Previous Story Intelligence

- Story 5.2 added draft-only article CRUD and explicitly noted that public/published article snapshot belongs to Story 5.3.
- Story 5.2 save failures preserve submitted values, including long content and raw invalid slug/media values. Publish blocker handling must not regress that behavior.
- Story 5.2 now forces draft save status to `draft` in schema and service. Publish must be the only flow in this story that sets an article row to `published`.
- Category options currently include visible + hidden categories for drafts and only include an archived category when editing an article already assigned to it. Publish should block hidden/archived category instead of trying to mutate category visibility.
- Story 5.1 category archive service has a published-article-count hook that currently defaults to zero. This story must wire it to real published article usage.

### Latest Technical Notes

- Astro Actions are the official type-safe server function and form mutation mechanism; keep publish as `defineAction({ accept: "form", input })`. Source: https://docs.astro.build/en/guides/actions/
- Astro routing is file-based; this app runs with `output: "server"`, so dynamic `[slug].astro` public routes can resolve at request time. Source: https://docs.astro.build/en/guides/routing/
- Drizzle supports transactions and PostgreSQL upsert via `insert(...).onConflictDoUpdate(...)`; use those for atomic snapshot publish. Sources: https://orm.drizzle.team/docs/transactions and https://orm.drizzle.team/docs/insert
- Zod `z.enum`/`z.literal` remain the right fit for status/action schemas. Source: https://zod.dev/api

### Project Structure Notes

- Keep Knowledge article code under `src/server/knowledge`, `src/components/admin/knowledge`, `src/pages/admin/knowledge`, `src/pages/admin/preview/knowledge`, and `src/pages/kien-thuc`.
- Keep migrations in the existing Drizzle migrations folder generated by `npm run db:generate`.
- Prefer existing admin primitives: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, admin button classes and form field classes.
- Use existing auth/session helpers: `requireRole`, `CONTENT_ADMIN_ROLES`.
- Use existing media validation helpers from `src/server/media/schemas.ts` through the Story 5.2 validation path; do not create a second media-reference validator.

### References

- Epic story and AC: `_bmad-output/planning-artifacts/epics.md`, Story 5.3.
- PRD requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`, FR-16, FR-30, FR-32 and user journey UJ-2.
- UX requirements: `_bmad-output/planning-artifacts/epics.md`, UX-DR11, UX-DR12, UX-DR13, UX-DR29.
- Architecture guidance: `_bmad-output/planning-artifacts/architecture.md`, admin actions/services/revisions/public publish boundaries.
- Prior implementation context: `_bmad-output/implementation-artifacts/5-1-knowledge-category-management.md` and `_bmad-output/implementation-artifacts/5-2-knowledge-article-draft-editor.md`.

## Change Log

- 2026-06-25: Implemented Story 5.3 article preview, publish workflow, public snapshot rendering and tests.
- 2026-06-25: Resolved code review findings for publish atomicity, revision snapshots, public fallback and article links.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` failed before implementation because public article helpers were missing.
- `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` passed: 20 passed.
- `npm run check` passed: 0 errors, 0 warnings, 0 hints.
- `npm run build` passed.
- `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` passed: 30 passed.
- `npm run test:e2e -- --project=chromium --reporter=line` passed: 181 passed, 38 skipped.
- `npx playwright test tests/e2e/admin-knowledge-articles.spec.ts --project=chromium --reporter=line` passed after review fixes: 20 passed.
- `npm run check` passed after review fixes: 0 errors, 0 warnings, 0 hints.
- `npm run build` passed after review fixes.

### Completion Notes List

- Added `published_knowledge_articles` snapshot schema, migration and status support for `published`.
- Added `publishKnowledgeArticle` action/service flow with blocker validation, snapshot upsert, draft status update and `published` revision recording.
- Added protected admin article preview route and publish panel that publish only the last saved draft.
- Added public article helpers and `/kien-thuc/[slug]` route that only expose published/current/category-visible snapshots with safe 404 behavior.
- Updated `/kien-thuc` to use published DB article cards after first publish while retaining static fallback content before DB publish.
- Expanded Knowledge article tests for publish contracts, service blockers, public helper safety and admin/public route boundaries.
- Review fixes now preserve static fallback until at least one public-safe article exists, keep featured article selection out of Story 5.3 scope, and record first-publish revisions with draft before-state.

### File List

- `_bmad-output/implementation-artifacts/5-3-article-preview-and-publishing.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0018_yummy_human_robot.sql`
- `drizzle/meta/_journal.json`
- `drizzle/meta/0018_snapshot.json`
- `src/actions/knowledge.ts`
- `src/components/admin/knowledge/KnowledgeArticleForm.astro`
- `src/components/admin/knowledge/KnowledgeArticleList.astro`
- `src/components/admin/knowledge/KnowledgeArticlePreview.astro`
- `src/components/admin/knowledge/KnowledgeArticlePublishPanel.astro`
- `src/db/schema/knowledge.ts`
- `src/pages/admin/knowledge/[id].astro`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/admin/preview/knowledge/[id].astro`
- `src/pages/kien-thuc.astro`
- `src/pages/kien-thuc/[slug].astro`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/public.ts`
- `src/server/knowledge/queries.ts`
- `src/server/knowledge/schemas.ts`
- `src/server/knowledge/service.ts`
- `tests/e2e/admin-knowledge-articles.spec.ts`
