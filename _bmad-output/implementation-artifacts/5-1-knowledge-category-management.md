---
baseline_commit: NO_VCS
---

# Story 5.1: Knowledge Category Management

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or Editor,  
I want to manage knowledge article categories,  
So that articles can be organized for readers and editors.

## Acceptance Criteria

1. Given a content-authorized user opens category management, when they create or edit a category, then they can save category name, slug/status where applicable and visibility, and the category appears in article editor category selection.
2. Given the category slug or name duplicates an existing category where uniqueness is required, when the user saves, then field-level validation blocks the duplicate, and no duplicate category is created.
3. Given a category has published articles, when the user attempts to delete it, then deletion is blocked unless articles are moved first, and the UI explains the required action.
4. Given a category is hidden, when public knowledge pages render, then hidden categories are not presented as active filters, and draft article data is not exposed.
5. Given a Sales user attempts to manage categories, when the request is submitted, then access is denied server-side, and no category changes are persisted.

## Tasks / Subtasks

- [x] Add Knowledge category database schema and migration (AC: 1, 2, 3, 4)
  - [x] Create `src/db/schema/knowledge.ts` with a `knowledge_categories` table.
  - [x] Suggested fields: `id`, `name`, `nameKey`, `slug`, `visibility`, `displayOrder`, `updatedByUserId`, `createdAt`, `updatedAt`.
  - [x] Use `text` ids generated server-side with `randomUUID()` to match current pricing/sample patterns.
  - [x] Store `visibility` as a constrained text enum, recommended values `visible`, `hidden`, `archived`. Categories do not need a draft/published snapshot in this story.
  - [x] Add unique protection for `slug` and normalized `nameKey`; service validation must return field-level errors for both duplicate slug and duplicate name.
  - [x] Add indexes for visibility/order and slug/name lookup.
  - [x] Export the schema from `src/db/schema/index.ts`.
  - [x] Generate and commit the next Drizzle migration and meta snapshot. Current latest migration is `0015_foamy_warpath.sql`; the generated file should be the next sequence.
  - [x] Do not create article draft/published tables in this story. Article storage belongs to Story 5.2/5.3.

- [x] Add the `knowledge` server domain for category reads, validation and writes (AC: 1, 2, 3, 4)
  - [x] Create `src/server/knowledge/knowledge.types.ts` with category visibility, values, list item, option, field error and mutation result types.
  - [x] Create `src/server/knowledge/schemas.ts` with Zod input schemas for saving and archiving/deleting a category.
  - [x] Implement slug normalization in this domain unless a shared slug helper already exists. Slugs should be lowercase, kebab-case, non-empty, max bounded, and unique.
  - [x] Create `src/server/knowledge/queries.ts` with `getKnowledgeCategoryAdminList()`, `getKnowledgeCategoryById()` and `getKnowledgeCategoryOptions()`.
  - [x] `getKnowledgeCategoryOptions()` is the handoff for Story 5.2 article editor selection. It should include visible and hidden categories by default, exclude archived categories unless explicitly requested, and return stable `{ id, name, slug, visibility }` options.
  - [x] Create `src/server/knowledge/public.ts` with `getPublishedKnowledgeCategories()` or `getPublicKnowledgeCategories()` that returns only visible categories ordered by `displayOrder`, then name/slug.
  - [x] Public helper fallback may use `categories` from `src/data/content.ts` only before any persisted category rows exist or when a production DB read fails without injected test `dbClient`.
  - [x] If persisted rows exist but all are hidden/archived, return an empty published source instead of resurrecting static fallback.
  - [x] Create `src/server/knowledge/service.ts` with `saveKnowledgeCategory()` and an archive/delete action such as `archiveKnowledgeCategory()`.
  - [x] Wrap writes in a Drizzle transaction and advisory lock, recommended lock key `psb-knowledge-categories`, so duplicate checks and writes are not race-prone.
  - [x] Preserve submitted values on validation/save failure and return structured `fieldErrors`, `formError`, and `retryable` where appropriate.
  - [x] Implement the published-article usage check behind a small service function/option, for example `getPublishedArticleCountByCategoryFn`. Production can return zero until article tables exist, but tests must inject a nonzero count to prove the blocker. Story 5.3 must wire this to published article storage.
  - [x] Block archive/delete when the usage count is greater than zero and explain that articles must be moved to another category first.
  - [x] Do not add `knowledge_category` revisions unless product scope is explicitly changed. FR-30 names Knowledge Article for revision capture; category rows only need updated metadata in this story.

- [x] Add role-guarded Astro Actions for knowledge categories (AC: 1, 2, 3, 5)
  - [x] Create `src/actions/knowledge.ts` and export it from `src/actions/index.ts` as `knowledge`.
  - [x] Define form actions such as `actions.knowledge.saveKnowledgeCategory` and `actions.knowledge.archiveKnowledgeCategory`.
  - [x] Use `accept: "form"` and the Zod schemas from `src/server/knowledge/schemas.ts`.
  - [x] Enforce `CONTENT_ADMIN_ROLES` with direct-post deny messages for category save and archive/delete. Sales must not reach service writes.
  - [x] Keep result shapes consistent with existing actions: `success`, `message`, `values`, `fieldErrors`, `formError`, `retryable`.

- [x] Replace the `/admin/knowledge` placeholder with category management UI (AC: 1, 2, 3, 5)
  - [x] Update `src/pages/admin/knowledge/index.astro` to load category admin list/options through `src/server/knowledge/queries.ts`; do not call Drizzle from the page.
  - [x] Keep the existing `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` route guard.
  - [x] Add `src/components/admin/knowledge/KnowledgeCategoryForm.astro` and `KnowledgeCategoryList.astro` or equivalent Astro components.
  - [x] The create/edit form should include name, slug, visibility and display order. Slug may auto-suggest from name, but server validation remains authoritative.
  - [x] Show duplicate name/slug errors next to the relevant field, not only in a summary.
  - [x] Preserve attempted values after input errors, duplicate errors, stale ids, permission errors and retryable save failures.
  - [x] Show visible/hidden/archived status using text badges, not color alone.
  - [x] Let hidden and archived categories remain discoverable in admin through a filter or clear list state; public visibility is handled by the public helper.
  - [x] Add an archive/delete control with confirmation and category name. If published article usage blocks it, show the "move articles first" explanation near the action.
  - [x] Keep UI dense and operational. Use existing admin primitives such as `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, `form-field`, and admin buttons.
  - [x] Do not build article editing, article preview, article publish, featured article selection, media picker or public article detail pages in this story.

- [x] Wire public Knowledge category filters through a public-safe helper (AC: 4)
  - [x] Update `src/pages/kien-thuc.astro` so category cards/active filters read from `@server/knowledge/public` instead of importing static `categories` directly.
  - [x] Keep current static `articles` fallback content until article publishing stories replace it.
  - [x] Public pages must not import `@server/knowledge/queries`, `@server/knowledge/service`, `@db/schema/knowledge`, `actions.knowledge`, or any admin-only category code.
  - [x] Hidden and archived categories must not render as public category cards or active filters.
  - [x] Do not expose future draft article rows through this helper. It should return category metadata only.

- [x] Focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-knowledge-categories.spec.ts` for source contracts, schemas, services, public helper behavior and role contracts.
  - [x] Test schema rejects invalid slug, blank name, invalid visibility, invalid display order and overlong fields.
  - [x] Test save service creates a category with generated id, normalized slug/name key, updated actor metadata and stable list item result.
  - [x] Test duplicate slug and duplicate normalized name return field-level errors and perform no insert/update.
  - [x] Test client-supplied missing ids cannot create arbitrary rows by update path.
  - [x] Test archive/delete succeeds for unused categories and blocks when injected published article usage count is greater than zero.
  - [x] Test action source uses `CONTENT_ADMIN_ROLES` and direct-post deny messages for Sales.
  - [x] Test `getKnowledgeCategoryOptions()` excludes archived categories by default and includes visible/hidden categories for article editor selection.
  - [x] Test public helper returns static fallback before first persisted category, filters hidden/archived persisted rows, and does not fallback when persisted rows exist but none are visible.
  - [x] Test `/kien-thuc.astro` imports only the public helper for persisted categories and never imports admin knowledge query/action/db modules.
  - [x] Run `npm run check`.
  - [x] Run `npm run build`.
  - [x] Run `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line`.
  - [x] Run relevant regressions: `admin-shell`, `admin-dashboard`, `admin-revisions`, `admin-page-publish`, and public Knowledge page coverage if added.

### Review Findings

- [x] [Review][Patch] Archive guard can be bypassed through the normal save form by selecting `Archived` visibility [src/components/admin/knowledge/KnowledgeCategoryForm.astro:37]
- [x] [Review][Patch] Failed create validation returns a generated id, so corrected resubmits become stale update attempts [src/server/knowledge/service.ts:159]
- [x] [Review][Patch] Input-error redisplay coerces invalid `displayOrder` submissions to `0` instead of preserving the attempted value [src/pages/admin/knowledge/index.astro:43]
- [x] [Review][Patch] Create form default display order can exceed the schema maximum when the current max is already `9999` [src/pages/admin/knowledge/index.astro:87]
- [x] [Review][Patch] `editor options` badge counts archived categories even though default editor options exclude archived rows [src/pages/admin/knowledge/index.astro:78]
- [x] [Review][Patch] Schema tests do not independently cover invalid slug and overlong field rejection [tests/e2e/admin-knowledge-categories.spec.ts:160]

## Dev Notes

### Current Repository State

- Workspace is not a Git repository; use `baseline_commit: NO_VCS` and rely on file inspection rather than git history.
- `project-context.md` was not found. Context comes from PRD, addendum, architecture, UX docs, completed Stories 4.1-4.5, current code inspection, package versions, and official docs checked on 2026-06-25.
- Epic 4 is complete and provides the closest implementation patterns: Drizzle schema, Astro Actions, server-side role guards, query/service separation, public helper fallback behavior, and source-contract tests.
- `/admin/knowledge/index.astro` is currently a guarded `AdminPagePlaceholder`. It already uses `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`.
- `src/server/auth/permissions.ts` already exposes Knowledge in the admin nav at `/admin/knowledge`, guarded by `CONTENT_ADMIN_ROLES = ["admin", "editor"]`; Sales cannot access the route through normal navigation.
- `src/actions/index.ts` currently exports `commercial`, `content`, `media`, `pricing`, `samples`, `settings`, and `users`. It does not yet export `knowledge`.
- `src/db/schema/index.ts` currently exports auth, media, pages, pricing, samples, revisions and settings. It does not yet export `knowledge`.
- `/kien-thuc.astro` currently imports static `articles`, `categories`, and `freeResources` from `@data/content`, plus fixed page content from `@server/content/public`.
- The public Knowledge page currently renders static category cards from the fixed page "categories" section or static `categories` fallback. Story 5.1 should move category cards to a persisted/public-safe category helper while leaving article cards static until Story 5.2/5.3.

### Existing Code To Inspect Before Implementation

- Admin route and permissions:
  - `src/pages/admin/knowledge/index.astro`
  - `src/server/auth/permissions.ts`
  - `src/actions/index.ts`
  - `src/db/schema/index.ts`
- Public Knowledge surface:
  - `src/pages/kien-thuc.astro`
  - `src/data/content.ts`
  - `src/server/content/public.ts`
  - `src/server/content/page-sections.ts`
- Patterns to reuse:
  - `src/db/schema/samples.ts`
  - `src/server/samples/schemas.ts`
  - `src/server/samples/queries.ts`
  - `src/server/samples/service.ts`
  - `src/server/samples/public.ts`
  - `src/actions/samples.ts`
  - `src/pages/admin/samples/index.astro`
  - `src/components/admin/samples/*`
  - `tests/e2e/admin-sample-websites.spec.ts`
  - `src/db/schema/pricing.ts`
  - `src/server/pricing/schemas.ts`
  - `src/server/pricing/service.ts`
  - `src/components/admin/pricing/ServicePackageOrderControls.astro`

### Current Behavior To Preserve

- Admin pages and actions must use server-side role checks; UI affordances are not the security boundary.
- Sales users should not see Knowledge in their allowed content management nav and must be denied on direct route/action access.
- Public routes should read only public-safe helpers. Existing public pages have been moved away from direct draft/admin data for pricing and samples; keep the same boundary for knowledge.
- Static public Knowledge articles can remain as fallback/demo content until article draft/publish stories replace them.
- Public helper fallback behavior should match samples: static fallback before first persisted rows or production DB read failure, but no fallback resurrection after persisted rows exist.
- Save failures must preserve attempted input and show field-level errors.
- Hidden/archived entities remain visible in admin via filters but do not render publicly.

### Source Requirements

- Epic 5 covers Knowledge Content Management: Editor and Admin can manage SEO content through articles, categories, featured posts, preview and publish workflows for the Knowledge page. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 5: Knowledge Content Management`]
- Story 5.1 covers FR-17: Admin/Editor category management, duplicate validation, deletion safeguard, public hidden-category filtering and Sales denial. [Source: `_bmad-output/planning-artifacts/epics.md#Story 5.1: Knowledge Category Management`]
- PRD FR-17 requires Admin and Editor to create, edit and hide article categories, and blocks deleting a category with public articles until articles move elsewhere. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.7 Knowledge Content Management`]
- PRD role matrix allows Admin and Editor to manage Knowledge Article and Category; Sales has no access. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`]
- PRD FR-16 says Knowledge Article belongs to a category and has unique slug, draft/publish/hide lifecycle. Story 5.1 should expose category options for the later article editor but not implement the article editor. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-16`]
- PRD FR-32 requires public website to show only published content. For Story 5.1, this means public category reads must use visible categories only and must not expose future article drafts. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-32`]
- UX component patterns require data-table/filter behavior where needed, visible labels, field-level errors, text status badges, and non-hover-only controls. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`]
- UX state patterns require hidden/archived content to stay visible in admin through filters and be hidden from public surfaces. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`]
- Architecture maps Knowledge Articles and Categories to `src/pages/admin/knowledge`, `src/actions/knowledge.ts`, `src/server/knowledge`, `src/components/admin/knowledge`, and `src/db/schema/knowledge.ts`. [Source: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`]

### Architecture Compliance

- Admin page/components must not call Drizzle directly. Reads go through `src/server/knowledge/queries.ts`; writes go through `actions.knowledge` and `src/server/knowledge/service.ts`.
- Public Knowledge page must import only `src/server/knowledge/public.ts` for persisted category data.
- All action inputs use Zod schemas. Service code must still protect against stale ids and duplicate races.
- Domain write service owns transactions, duplicate checks, archive/delete usage checks and structured results.
- Use Drizzle Kit for migrations; do not hand-edit generated Drizzle meta unless the project already requires a manual fix.
- Keep database identifiers snake_case and TypeScript/action values camelCase.
- No separate cache, REST API, queue, new UI library, full SPA admin route, approval workflow, media picker, or external CMS integration for Story 5.1.
- Architecture sketches `CategoryManager.tsx`, but current admin surfaces are Astro-form driven. Prefer Astro components and actions first; add a React island only if the implementation proves it needs richer client state.

### Data and Service Contract

Suggested types; exact names can vary if tests document the contract:

```ts
export const KNOWLEDGE_CATEGORY_VISIBILITIES = [
  "visible",
  "hidden",
  "archived",
] as const;

export interface KnowledgeCategoryValues {
  id?: string;
  name: string;
  slug: string;
  visibility: KnowledgeCategoryVisibility;
  displayOrder: number;
}

export interface KnowledgeCategoryOption {
  id: string;
  name: string;
  slug: string;
  visibility: KnowledgeCategoryVisibility;
}

export type KnowledgeCategoryFieldErrors = Partial<
  Record<keyof KnowledgeCategoryValues, string>
>;
```

Service behavior:

- `saveKnowledgeCategory(input, { actorUserId })` creates or updates a category inside the category advisory lock.
- New categories use server-generated ids; an update with a stale/missing id returns `formError` and does not insert.
- `nameKey` should be derived from trimmed/lowercased/collapsed name so case/whitespace duplicates are blocked. If the implementation chooses accent folding, document it in tests.
- `slug` should be normalized from submitted slug or name. User-supplied slug must be safe and stable.
- Duplicate slug and duplicate name must return field-specific errors.
- `archiveKnowledgeCategory(input, { actorUserId, getPublishedArticleCountByCategoryFn? })` soft-archives by setting `visibility = "archived"` and updating metadata when safe.
- If usage count is greater than zero, archive/delete returns a blocker message and does not change the row.
- `getKnowledgeCategoryOptions()` is the stable API for article editor category selection in Story 5.2.
- `getPublicKnowledgeCategories()` never returns hidden/archived rows.

### Admin UI and UX Requirements

- Use `/admin/knowledge` as the first category management surface because the nav already points there and dashboard quick action links to `/admin/knowledge?action=create`.
- It is acceptable to add `/admin/knowledge/categories` only if the implementation also keeps `/admin/knowledge` useful and active-nav behavior correct.
- The first viewport should be the working category manager, not a marketing or explanatory landing page.
- The UI should include a create form, editable existing category rows/cards, visibility/status badges, and an archive/delete action.
- Keep copy operational and concise. Avoid a large explanatory placeholder once the category manager is implemented.
- Do not put cards inside cards. Use individual repeated item cards only if the current admin pattern needs them.
- Category list does not need article-list pagination yet, but search/filter by visibility is useful and should preserve current input if implemented.
- Destructive action must confirm and name the category. If blocked by published article usage, the message must say articles must be moved first.

### Public Knowledge Behavior

- Before persisted categories exist, `/kien-thuc` can keep rendering the static/fixed-section category set.
- Once any persisted category rows exist, public category cards/filters should come from the public helper and only include visible categories.
- Hidden categories must not appear as active filter cards.
- Draft article data is out of scope and must not be read by this story.
- Public category links can continue to point at `#bai-viet` until Story 5.5 adds full article filtering and public rendering.

### Previous Story Intelligence

- Story 4.1 and 4.4 order workflows learned that order schemas must reject empty, duplicate and stale ids. Reuse strict numeric parsing if category display order gets a multi-row order control.
- Story 4.3 sample public helper is the best fallback model: static fallback only before first publish/persisted rows, visible-only output, and no fallback when persisted rows exist but all rows are hidden/archived.
- Story 4.5 grouped publish kept public import boundaries explicit and used source-contract tests to prevent public pages importing admin query/action/db modules. Apply the same test style to `/kien-thuc`.
- Existing sample/pricing services return structured action results with `fieldErrors`, `formError`, `retryable`, success `message` and preserved `values`; keep Knowledge category actions compatible.
- Existing revision types include `knowledge_article`, but not `knowledge_category`. Do not widen revision scope casually.

### Latest Technical Information

- Existing stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`.
- No new runtime dependency is expected for Story 5.1.
- Official Astro Actions docs describe Actions as type-safe backend functions with input validation and support for form actions. Keep using `defineAction` with `accept: "form"` instead of adding ad hoc endpoints. Source: https://docs.astro.build/en/guides/actions/
- Official Drizzle indexes/constraints docs cover SQL constraints and indexes for enforcing valid data. Use check constraints, unique protection and indexes for category status/slug/name lookup. Source: https://orm.drizzle.team/docs/indexes-constraints
- Official Drizzle transaction docs confirm transactions commit or rollback as one logical unit. Use transactions for duplicate checks plus writes and archive/delete blockers. Source: https://orm.drizzle.team/docs/transactions
- Official Zod docs describe schemas for validating inputs and inferring TypeScript types. Keep Zod at form/action boundaries. Source: https://zod.dev/api

### Anti-Patterns and Scope Boundaries

- Do not implement Story 5.2 article draft editor.
- Do not implement Story 5.3 article preview/publish or public article route.
- Do not implement Story 5.4 featured article selection.
- Do not implement Story 5.5 article list filters/public rendering beyond visible category cards/filters.
- Do not hard-delete categories. Soft archive/hide is the MVP-safe behavior unless product explicitly requires hard delete later.
- Do not expose category draft/admin tables on public pages.
- Do not add category revisions unless FR-30 scope is updated.
- Do not change pricing, samples, media, leads or fixed page publishing behavior except for tests that scan public import boundaries.
- Do not replace current static article cards in `/kien-thuc` yet.

### Expected File Changes

Likely new files:

- `src/db/schema/knowledge.ts`
- `src/actions/knowledge.ts`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/schemas.ts`
- `src/server/knowledge/queries.ts`
- `src/server/knowledge/service.ts`
- `src/server/knowledge/public.ts`
- `src/components/admin/knowledge/KnowledgeCategoryForm.astro`
- `src/components/admin/knowledge/KnowledgeCategoryList.astro`
- `tests/e2e/admin-knowledge-categories.spec.ts`
- next Drizzle SQL migration and meta snapshot

Likely updates:

- `src/db/schema/index.ts`
- `src/actions/index.ts`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/kien-thuc.astro`
- `_bmad-output/implementation-artifacts/5-1-knowledge-category-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

Avoid:

- Article editor routes/components except a small reusable category select component if useful for Story 5.2.
- Public article routes.
- Revision type widening without explicit tests and product rationale.
- Direct public imports of admin knowledge modules.

### Testing Requirements

Required before moving to review:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line`

Recommended before review:

- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-page-publish.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor can manage categories through guarded route/actions.
- Sales cannot save/archive/delete categories by direct action request.
- Duplicate name and duplicate slug are field-level blockers.
- Archive/delete is blocked when published article usage exists and succeeds otherwise.
- Category options are available for article editor selection.
- Hidden/archived categories do not render publicly.
- `/kien-thuc` uses only public-safe category reads.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 5.1: Knowledge Category Management`
- Epic 5 context: `_bmad-output/planning-artifacts/epics.md#Epic 5: Knowledge Content Management`
- PRD Knowledge requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.7 Knowledge Content Management`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD publishing requirement: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-32`
- Architecture knowledge mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- Architecture data flow: `_bmad-output/planning-artifacts/architecture.md#Data Flow`
- UX component patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- UX state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- Existing sample category-like patterns: `src/server/samples/*`, `src/actions/samples.ts`, `src/pages/admin/samples/index.astro`, `tests/e2e/admin-sample-websites.spec.ts`
- Astro Actions docs: `https://docs.astro.build/en/guides/actions/`
- Drizzle indexes and constraints docs: `https://orm.drizzle.team/docs/indexes-constraints`
- Drizzle transactions docs: `https://orm.drizzle.team/docs/transactions`
- Zod API docs: `https://zod.dev/api`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, addendum, architecture, UX design, completed Epic 4 stories, current repository inspection, local package versions and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Implementation Plan

- Added the category data model first, then generated Drizzle migration `0016_glamorous_ender_wiggin.sql`.
- Built the `src/server/knowledge` domain with schema validation, query/read models, public-safe helper, and write service.
- Kept article storage out of scope; archive blocking uses `getPublishedArticleCountByCategoryFn` so Story 5.3 can wire published article usage later.
- Replaced the admin placeholder with Astro-form category management and kept public `/kien-thuc` on a public helper boundary.

### Debug Log References

- 2026-06-25T15:27+07:00 RED: `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` failed because `src/server/knowledge/public` did not exist yet.
- 2026-06-25T15:31+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` completed with 10 passed.
- 2026-06-25T15:32+07:00 PASS: `npm run check` completed with 0 errors, 0 warnings.
- 2026-06-25T15:33+07:00 PASS: `npm run build` completed successfully.
- 2026-06-25T15:34+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts tests/e2e/admin-page-publish.spec.ts --project=chromium --reporter=line` completed with 33 passed, 13 skipped.
- 2026-06-25T15:34+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` completed with 10 passed after final UI/public guard adjustments.
- 2026-06-25T15:34+07:00 PASS: `npm run check` completed with 0 errors, 0 warnings after final adjustments.
- 2026-06-25T15:35+07:00 PASS: `npm run build` completed successfully after final adjustments.
- 2026-06-25T15:35+07:00 PASS: `npm run test:e2e -- --project=chromium --reporter=line` completed with 160 passed, 38 skipped.
- 2026-06-25T15:50+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` completed with 11 passed after review patches.
- 2026-06-25T15:51+07:00 PASS: `npm run check` completed with 0 errors, 0 warnings after review patches.
- 2026-06-25T15:51+07:00 PASS: `npm run build` completed successfully after review patches.
- 2026-06-25T15:52+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-knowledge-categories.spec.ts --project=chromium --reporter=line` completed with 11 passed after final type-narrowing adjustment.

### Completion Notes List

- Added Knowledge category schema, indexes, unique slug/name-key constraints and generated Drizzle migration/meta snapshot.
- Added `src/server/knowledge` category types, Zod schemas, admin queries, article-editor option helper, public helper and write service.
- Added role-guarded `actions.knowledge` save/archive form actions using `CONTENT_ADMIN_ROLES`.
- Replaced `/admin/knowledge` placeholder with category management UI using existing admin primitives and server action results.
- Updated `/kien-thuc` to read category cards through the public-safe Knowledge helper while leaving static article content for later Epic 5 stories.
- Added focused source-contract and service/helper tests for duplicate validation, archive blocking, role boundaries and public hidden-category filtering.

### File List

- `_bmad-output/implementation-artifacts/5-1-knowledge-category-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0016_glamorous_ender_wiggin.sql`
- `drizzle/meta/0016_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/index.ts`
- `src/actions/knowledge.ts`
- `src/components/admin/knowledge/KnowledgeCategoryForm.astro`
- `src/components/admin/knowledge/KnowledgeCategoryList.astro`
- `src/db/schema/index.ts`
- `src/db/schema/knowledge.ts`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/kien-thuc.astro`
- `src/server/knowledge/knowledge.types.ts`
- `src/server/knowledge/public.ts`
- `src/server/knowledge/queries.ts`
- `src/server/knowledge/schemas.ts`
- `src/server/knowledge/service.ts`
- `tests/e2e/admin-knowledge-categories.spec.ts`

## Change Log

- 2026-06-25: Created Story 5.1 and marked it ready for development.
- 2026-06-25: Implemented Story 5.1 Knowledge category management, verified tests, and moved story to review.
