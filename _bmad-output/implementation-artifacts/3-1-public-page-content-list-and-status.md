---
baseline_commit: NO_VCS
---

# Story 3.1: Public Page Content List and Status

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or Editor,  
I want to see the 6 fixed public pages and their content status,  
so that I can choose which page to update without touching code.

## Acceptance Criteria

1. Given an authenticated Admin or Editor, when they open Page Content Management, then they see exactly the 6 fixed pages: Trang chủ, Giải pháp, Website mẫu, Kiến thức, Giới thiệu and Liên hệ, and each row shows status, last updated time and last editor when available.
2. Given the 6 fixed pages exist, when a user opens the list, then no delete action is available for these default pages, and disabled or archived states are represented only where the PRD allows content visibility changes.
3. Given an authenticated Sales user, when they attempt to open Page Content Management, then access is denied safely, and draft page content is not leaked.
4. Given a user selects a page row, when they activate it, then they are routed to that page's editor, and the route uses a stable page slug or id.
5. Given no page content has been migrated yet, when the page list loads, then seed/default records are available or a clear setup state appears, and the UI does not crash.

## Tasks / Subtasks

- [x] Add fixed public page registry and page content schema foundation (AC: 1, 2, 4, 5)
  - [x] Add `src/db/schema/pages.ts` and export it from `src/db/schema/index.ts`.
  - [x] Model one default record per fixed public page using stable identifiers, not random route-facing ids. Recommended keys/slugs:
    - `home` -> label `Trang chủ`, route `/`, editor `/admin/pages/home`
    - `giai-phap` -> label `Giải pháp`, route `/giai-phap`, editor `/admin/pages/giai-phap`
    - `website-mau` -> label `Website mẫu`, route `/website-mau`, editor `/admin/pages/website-mau`
    - `kien-thuc` -> label `Kiến thức`, route `/kien-thuc`, editor `/admin/pages/kien-thuc`
    - `gioi-thieu` -> label `Giới thiệu`, route `/gioi-thieu`, editor `/admin/pages/gioi-thieu`
    - `lien-he` -> label `Liên hệ`, route `/lien-he`, editor `/admin/pages/lien-he`
  - [x] Keep database names snake_case and TypeScript values camelCase.
  - [x] Include status metadata needed by this story and future publish flow: stable page key/slug, label, public route, draft/update timestamp, last editor FK/email through join, published timestamp if available.
  - [x] Add uniqueness for fixed page key and slug, plus indexes for status/recent-list reads where useful.
  - [x] Generate the next Drizzle migration with `npm run db:generate`; do not hand-write generated schema SQL unless generation is blocked.
  - [x] Do not add delete/archive behavior for the six default pages in this story.

- [x] Add server read model for Page Content Management (AC: 1, 2, 4, 5)
  - [x] Add `src/server/content` module files using current domain pattern: `queries.ts`, `content.types.ts` or `pages.types.ts`, and optional `page-registry.ts`.
  - [x] Define a single source of truth for the six fixed pages so the UI cannot accidentally render seven rows or miss one row when the database is empty.
  - [x] Implement `getAdminPublicPageList()` that returns exactly six rows in product order, merging fixed registry metadata with persisted status rows when present.
  - [x] Implement `getAdminPublicPageBySlug()` or equivalent for the editor route shell.
  - [x] Derive Vietnamese status labels with text, not color alone. Recommended list states: `Chưa khởi tạo`, `Nháp`, `Có thay đổi nháp`, `Công khai`.
  - [x] If no persisted page row exists, return a clear setup state instead of throwing. Do not perform database writes from a GET page render just to seed records; use migration/seed script if persisted default rows are required.
  - [x] Keep public-safe reads separate from admin/draft reads. This story must not change public routes to consume draft page content.

- [x] Replace `/admin/pages` placeholder with fixed page list (AC: 1, 2, 3, 4, 5)
  - [x] Update `src/pages/admin/pages/index.astro`; keep `export const prerender = false`.
  - [x] Keep `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` so Admin and Editor can view, Sales cannot.
  - [x] Use existing admin primitives and CSS: `AdminShell`, `AdminPageHeader`, `AdminPanel`, `AdminStatusBadge`, `AdminInlineMessage` or `AdminEmptyState`.
  - [x] Render a dense list/table suited to internal CMS work, not a marketing page.
  - [x] Each row must show page label, public route, status, last updated time, last editor when available, and a keyboard-reachable edit link.
  - [x] Row activation/edit link must use stable editor hrefs under `/admin/pages/{slug}`.
  - [x] Do not render delete, archive, duplicate, create-new-page, drag/drop, or free-form page-builder actions.
  - [x] Empty/setup copy must be operational Vietnamese and must not imply draft content is visible publicly.

- [x] Add minimal editor route shell for stable row navigation (AC: 3, 4, 5)
  - [x] Add `src/pages/admin/pages/[slug].astro`.
  - [x] Guard the route with `CONTENT_ADMIN_ROLES` and keep `prerender = false`.
  - [x] Resolve only the six allowed slugs; unknown slugs should fail safely with a not-found/setup message and no draft data leak.
  - [x] Show page label, public route, current status metadata and clear copy that SEO/hero editing starts in Story 3.2 and section editing starts in Story 3.3.
  - [x] The shell must not add save/publish controls yet unless they are non-mutating placeholders with no form/action.

- [x] Preserve role, navigation and draft-safety behavior (AC: 3)
  - [x] Do not loosen `src/server/auth/permissions.ts`; `/admin/pages` is already enabled only for `CONTENT_ADMIN_ROLES`.
  - [x] Confirm `/admin/pages` and `/admin/pages/{slug}` direct URLs deny Sales and unauthenticated users without loading page content.
  - [x] Do not expose `page_content` data through public endpoints, client-side JSON, or unauthenticated route props.
  - [x] Do not add a REST API layer for this list.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-pages.spec.ts` or a focused Page Content section in an existing admin spec.
  - [x] Test route permission model: Admin/Editor can access `/admin/pages`; Sales cannot; loose prefix paths such as `/admin/pages-old` remain denied.
  - [x] Test source/schema contracts: page schema exists, fixed-page registry has exactly the six approved slugs, no delete/archive/create-new-page action appears.
  - [x] Test admin list UI source/read model renders the six fixed labels, status text, last updated/editor columns or fallback labels, and stable edit hrefs.
  - [x] Test editor route shell for at least one valid slug and one invalid slug.
  - [x] Add DB-backed browser coverage when env is configured: Admin/Editor open `/admin/pages`, see exactly six rows, follow one edit link, and Sales is redirected/denied.
  - [x] Run `npm run check`, `npm run build`, `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium`, and `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium`.

### Review Findings

- [x] [Review][Patch] Published page status can display as draft when `published_at` is missing [src/server/content/queries.ts:50]
- [x] [Review][Patch] Unauthenticated direct URL denial is not covered for `/admin/pages` and `/admin/pages/{slug}` [tests/e2e/admin-pages.spec.ts:265]
- [x] [Review][Patch] Blank editor names can render an empty last-editor value instead of the fallback label [src/pages/admin/pages/index.astro:18]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6 and 2.1 through 2.5 are done. The workspace is not a Git repository, so use `baseline_commit: NO_VCS` and rely on story/code inspection rather than commit history.
- Sprint selected this story because `3-1-public-page-content-list-and-status` was the first `backlog` story in `_bmad-output/implementation-artifacts/sprint-status.yaml` at story creation time.
- Epic 3 is the first Page Content epic. No `src/db/schema/pages.ts` and no `src/server/content` module exist yet.
- `/admin/pages` currently renders `AdminPagePlaceholder`; it already uses `CONTENT_ADMIN_ROLES`, so Admin/Editor can open it and Sales is excluded by route permissions.
- `src/server/auth/permissions.ts` already enables `/admin/pages` as an MVP-1 nav item for Admin and Editor. Existing `admin-shell.spec.ts` expects Admin/Editor to see this nav item and Sales not to see it.
- Public routes are fixed Astro pages today: `src/pages/index.astro`, `src/pages/giai-phap.astro`, `src/pages/website-mau.astro`, `src/pages/kien-thuc.astro`, `src/pages/gioi-thieu.astro`, `src/pages/lien-he.astro`.
- Much reusable public content still lives in `src/data/content.ts`; Story 3.1 should not migrate all section content or make public pages read draft content. Story 3.5 owns published public rendering.
- Existing admin primitives are in `src/components/admin/common` and `src/components/admin/layout`. Reuse them instead of introducing a table library or design system.

### Story Scope Boundaries

Do include:

- The fixed six-page registry/list and status metadata needed for Page Content Management.
- Database/schema foundation for page content status if persisted rows are introduced.
- A read-only admin list at `/admin/pages`.
- A protected minimal editor route shell at `/admin/pages/[slug]` so row navigation is stable.
- Safe setup states when no persisted page content has been migrated.

Do not include:

- SEO/hero form fields. Story 3.2 owns those.
- Fixed section editor, section ordering, visibility toggles and publish blockers. Story 3.3 owns those.
- Draft preview route behavior. Story 3.4 owns preview.
- Publishing page content to public pages or revision creation for page publish. Story 3.5 owns publish/revision integration.
- Delete/archive/create-new-page actions for the six fixed pages.
- A free-form page builder, drag/drop layout builder, new public API, or new frontend state library.

### Recommended Data Contract

Use a narrow fixed-page contract so later stories extend the same foundation instead of creating a second page registry.

```ts
export const FIXED_PUBLIC_PAGE_KEYS = [
  "home",
  "giai-phap",
  "website-mau",
  "kien-thuc",
  "gioi-thieu",
  "lien-he",
] as const;

export type FixedPublicPageKey = (typeof FIXED_PUBLIC_PAGE_KEYS)[number];

export type PublicPageLifecycleStatus =
  | "setup_required"
  | "draft"
  | "draft_changes"
  | "published";

export interface AdminPublicPageListItem {
  key: FixedPublicPageKey;
  slug: string;
  label: string;
  publicPath: string;
  editorPath: string;
  status: PublicPageLifecycleStatus;
  statusLabel: string;
  statusVariant: "info" | "neutral" | "success" | "warning";
  updatedAt: Date | null;
  updatedAtLabel: string;
  updatedByUserId: string | null;
  updatedByEmail: string | null;
  updatedByName: string | null;
}
```

Recommended table shape may use `pages` or `page_content` as long as the schema file is `src/db/schema/pages.ts` and table naming is snake_case/plural per architecture. If choosing `pages`, keep the revision entity type as `page_content` for future revision records.

```ts
export const pages = pgTable(
  "pages",
  {
    id: text("id").primaryKey(), // stable key, e.g. "giai-phap"
    slug: text("slug").notNull().unique(),
    label: text("label").notNull(),
    publicPath: text("public_path").notNull(),
    status: text("status").notNull().default("draft"),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => [
    index("pages_status_updated_at_idx").on(table.status, table.updatedAt),
  ],
);
```

If the implementation uses a different table name, update tests and docs consistently; do not create both `pages` and `page_content` tables for the same concept.

### UI Requirements

- The page should feel like an operational CMS list: compact header, explanatory one-line status, table/list, clear row action.
- Use Vietnamese labels that match the public site and PRD: `Trang chủ`, `Giải pháp`, `Website mẫu`, `Kiến thức`, `Giới thiệu`, `Liên hệ`.
- Every status badge must contain text. Do not rely on color only.
- Last updated/editor fallback copy should be explicit, e.g. `Chưa có cập nhật` and `Chưa có người sửa`.
- Edit links must have accessible names such as `Mở editor Trang chủ`.
- The list should remain usable on tablet; avoid hover-only row controls.
- Do not show "create page", "delete", "archive", "restore", "publish", "preview" or "duplicate" actions in Story 3.1 unless they are explicitly non-interactive explanatory copy.

### Architecture Compliance

- Keep DB access inside `src/server/content` queries/services. `.astro` pages should call query helpers, not Drizzle directly.
- Use Drizzle schema under `src/db/schema` and generated migrations under `drizzle/`.
- Admin reads stay behind `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)`.
- Public pages must keep reading hardcoded/current published-safe sources until Story 3.5 changes public rendering.
- If any mutation is added for seeding/setup, it must use an Astro Action or server service with Zod validation and server-side role checks. Prefer no mutation in this story.
- Do not call `recordRevision()` for read-only list rendering. Future page-content publish/save services should reuse `recordRevision()` with `entityType: "page_content"`.

### Previous Story Intelligence

- Story 2.5 added `src/db/schema/revisions.ts`, `src/server/revisions`, and read-only `/admin/revisions`.
- Revision entity type `page_content` already exists in `REVISION_ENTITY_TYPES`; reuse it in future page-content write stories instead of inventing another audit type.
- `recordRevision()` requires a non-null object `newSnapshot` and should be called by domain services after successful writes, not by UI.
- Story 2.5 full Chromium verification after review patches passed: 64 passed / 28 skipped.
- Story 2.4 established draft/published settings patterns and public-safe reads. Keep draft/admin reads separate from public rendering.
- Story 1.6 established admin primitives and UX constraints. Use current components/CSS rather than adding a UI library.
- DB-backed E2E flows skip locally without env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.

### Latest Technical Information

Verified from local `package.json`, `npm view`, and official docs on 2026-06-21:

- `astro`: local `^6.4.8`, latest `6.4.8`
- `@astrojs/vercel`: local `^10.0.8`, latest `10.0.8`
- `drizzle-orm`: local `^0.45.2`, latest `0.45.2`
- `drizzle-kit`: local `^0.31.10`, latest `0.31.10`
- `zod`: local `^4.4.3`, latest `4.4.3`
- `better-auth`: local `^1.6.20`, latest `1.6.20`
- `@playwright/test` / `playwright`: local `^1.61.0`, latest `1.61.0`

Official docs checked:

- Astro Actions are type-safe backend functions with validation and should be used for future mutations instead of adding ad hoc REST endpoints. Source: https://docs.astro.build/en/guides/actions/
- Drizzle PostgreSQL schema supports typed columns, indexes and constraints; use generated migrations for schema changes. Sources: https://orm.drizzle.team/docs/column-types/pg and https://orm.drizzle.team/docs/indexes-constraints
- Drizzle transactions group related writes into one commit/rollback unit; future page-content publish/revision writes should use this pattern. Source: https://orm.drizzle.team/docs/transactions
- Playwright locators are auto-waiting and retryable; prefer role/text/test-id locators over brittle CSS for browser coverage. Source: https://playwright.dev/docs/locators

### Expected File Changes

Likely new files:

- `src/db/schema/pages.ts`
- `src/server/content/page-registry.ts`
- `src/server/content/queries.ts`
- `src/server/content/content.types.ts` or `src/server/content/pages.types.ts`
- `src/pages/admin/pages/[slug].astro`
- `tests/e2e/admin-pages.spec.ts`
- New Drizzle migration and snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/3-1-public-page-content-list-and-status.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/db/schema/index.ts`
- `src/pages/admin/pages/index.astro`
- `tests/e2e/admin-shell.spec.ts` only if adding coverage while preserving existing expectations
- `drizzle/meta/_journal.json`

Avoid:

- Public draft-data reads in `src/pages/*.astro`
- `src/pages/api/*` page-content endpoints
- Delete/archive/create-new-page actions
- Publish/preview/SEO/section editor controls that imply later-story functionality is already implemented
- New frontend dependencies

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium`

Recommended:

- Full `npm run test:e2e -- --project=chromium` before moving to review.

Tests must prove:

- Fixed-page registry returns exactly six rows in the expected order.
- Missing persisted rows produce setup status, not crashes.
- Admin/Editor can access list and editor shell; Sales and unauthenticated users cannot.
- The list has no delete/archive/create-new-page action.
- Row links use stable `/admin/pages/{slug}` hrefs and valid slugs resolve.
- Public routes are not changed to read draft page content in this story.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 3.1: Public Page Content List and Status`
- Epic 3 context: `_bmad-output/planning-artifacts/epics.md#Epic 3: Fixed Public Page Content Management`
- PRD Page Content Management / FR-8: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.4 Page Content Management`
- Architecture structure mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- Architecture service/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- UX IA and component behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture`
- UX state/component patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- Visual tokens/components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Implementation readiness: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md`
- Previous completed story: `_bmad-output/implementation-artifacts/2-5-read-only-revision-history-foundation.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.6 and 2.1 through 2.5, current repository inspection, installed package inspection, npm registry version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - RED phase failed as expected because `src/server/content/page-registry` did not exist.
- `npm run db:generate` with temporary local `DATABASE_URL` generated the page content migration.
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - passed, 7 passed / 2 skipped.
- `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- `npm run build` - passed, server build complete.
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` - passed, 4 passed / 4 skipped.
- `npm run test:e2e -- --project=chromium --reporter=line` - passed, 71 passed / 30 skipped.
- Review patch: `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - initial unauthenticated redirect case failed locally because admin runtime env was absent; test now skips locally without runtime env and is covered when env is configured.
- Review patch: `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - passed, 9 passed / 3 skipped.
- Review patch: `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- Review patch: `npm run build` - passed, server build complete.
- Review patch: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` - passed, 4 passed / 4 skipped.
- Review patch: `npm run test:e2e -- --project=chromium --reporter=line` - first retry exposed a stale local dev server on port 4321; after stopping it, passed with 73 passed / 31 skipped.

### Implementation Plan

- Add a narrow `pages` schema and fixed-page registry that keeps the six public page slugs as the source of truth.
- Build server read models that always return exactly six rows, using setup status when persisted rows are absent.
- Replace the admin placeholder with a read-only status list and add a protected slug route shell for future editors.
- Cover source contracts, model behavior, route permissions and DB-backed browser flows with a focused Playwright spec.

### Completion Notes List

- Added `pages` Drizzle schema with stable id/slug, public path, status, editor/publisher metadata, timestamps, FK `set null`, status check and status/updated index.
- Added `src/server/content` fixed registry and admin read queries for the six fixed public pages.
- Replaced `/admin/pages` placeholder with a dense Admin/Editor-only list showing page route, text status, last updated, last editor and stable editor links.
- Added `/admin/pages/[slug]` shell that resolves only supported slugs and states that SEO/hero and section editing arrive in Stories 3.2 and 3.3.
- Added focused Playwright coverage for model contracts, source/UI contracts, permissions, editor slug behavior and DB-backed browser flow when env vars are configured.
- Applied review patches for published status invariants, blank last-editor fallback handling and unauthenticated direct URL coverage.

### File List

- `_bmad-output/implementation-artifacts/3-1-public-page-content-list-and-status.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0009_bouncy_toad_men.sql`
- `drizzle/meta/0009_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/db/schema/index.ts`
- `src/db/schema/pages.ts`
- `src/pages/admin/pages/[slug].astro`
- `src/pages/admin/pages/index.astro`
- `src/server/content/content.types.ts`
- `src/server/content/page-registry.ts`
- `src/server/content/queries.ts`
- `tests/e2e/admin-pages.spec.ts`

## Change Log

- 2026-06-21: Created Story 3.1 and marked it ready for development.
- 2026-06-21: Implemented fixed page content registry, status list, editor route shell, page schema/migration and focused verification.
- 2026-06-22: Applied code review patches, reran verification and marked Story 3.1 done.
