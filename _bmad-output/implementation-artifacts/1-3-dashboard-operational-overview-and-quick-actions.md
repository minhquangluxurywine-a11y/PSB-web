---
baseline_commit: NO_VCS
---

# Story 1.3: Dashboard Operational Overview and Quick Actions

Status: done

## Story

As an authenticated PSB team member,  
I want a dashboard that summarizes the work I can act on,  
so that I can quickly decide what needs attention next.

## Acceptance Criteria

1. Given an authenticated Admin, when they open `/admin`, then the dashboard shows Lead metrics, latest Knowledge Articles, public Sample Website count, recently edited content and quick actions, and each metric or quick action routes to the correct filtered/admin surface when applicable.
2. Given an authenticated Editor, when they view the dashboard, then they see content-relevant metrics and quick actions such as add article, add sample website and edit pricing, and Lead-specific quick actions are hidden or unavailable.
3. Given an authenticated Sales user, when they view the dashboard, then they see Lead metrics and quick actions for viewing new leads or leads waiting for follow-up, and content publishing quick actions are hidden or unavailable.
4. Given a dashboard metric is clickable, when the user activates it, then they are routed to the corresponding list with the relevant filter applied, and the destination respects the user's role permissions.
5. Given a metric has a value of zero, when the dashboard renders, then it shows a clear empty/zero state, and it does not look like an error.

## Tasks / Subtasks

- [x] Replace the `/admin` placeholder with a real role-aware dashboard page (AC: 1, 2, 3, 5)
  - [x] Update `src/pages/admin/index.astro` to keep `requireRole(ALL_ADMIN_ROLES, Astro.request.headers)` and `AdminShell`, but replace `AdminPagePlaceholder` with dashboard components.
  - [x] Render role-specific dashboard sections for Admin, Editor, and Sales from one server-side read model instead of branching UI ad hoc in the page.
  - [x] Keep the dashboard mostly server-rendered Astro; do not add React, TanStack Query, or a new UI library for static metric cards and links.
  - [x] Keep every authenticated dashboard response `Cache-Control: no-store` through existing middleware behavior.

- [x] Add a dashboard read model and role shaping helper under `src/server/dashboard` (AC: 1, 2, 3, 4, 5)
  - [x] Add `src/server/dashboard/dashboard.types.ts` for typed metrics, recent items, quick actions, role scopes, and destination links.
  - [x] Add `src/server/dashboard/dashboard.queries.ts` with a `getDashboardOverview(role: AdminRole)` or equivalent helper used by `/admin`.
  - [x] Keep Drizzle/database reads inside server query helpers only; `.astro` pages and components must not import `db` or call Drizzle directly.
  - [x] Because Lead, Knowledge, Sample Website, Revision, and Content domain tables do not exist yet, return explicit zero/empty read-model values for unavailable domains rather than creating broad domain schemas early or using fake demo data that looks real.
  - [x] Structure the query helper so future domain stories can replace zero adapters with real aggregate queries without changing the dashboard component contract.

- [x] Implement dashboard metric cards, recent-work panels, and quick action components (AC: 1, 2, 3, 5)
  - [x] Add Astro components in `src/components/admin/dashboard/`, likely `DashboardSummary.astro`, `DashboardMetricCard.astro`, `DashboardQuickActions.astro`, and `RecentActivity.astro`.
  - [x] Use PSB Admin design tokens already present in Tailwind/global CSS: quiet white panels, ink text, honey focus/active accents, clear borders, no marketing hero layout, no decorative gradients, and no card-in-card composition.
  - [x] Metric cards must show labels in Vietnamese, a numeric value including `0`, a short operational hint/empty-state line, and a text status; do not rely on color alone.
  - [x] Clickable metrics must be actual links with clear accessible names; non-clickable metrics must not look or behave like buttons.
  - [x] Recent-work panels should show clear empty states such as `Chưa có bài viết gần đây`, `Chưa có nội dung vừa sửa`, or `Không có lead mới cần xử lý` when data is empty.

- [x] Define the metric and quick-action destination contract without opening unauthorized or nonexistent routes (AC: 1, 2, 3, 4)
  - [x] Admin may see all dashboard surfaces: Lead metrics, content metrics/recents, sample count, recent edited content, and quick actions.
  - [x] Editor may see content surfaces only: latest Knowledge Articles, public Sample Website count, recently edited content, and quick actions to add article, add sample website, and edit pricing. Lead metrics and lead links must be absent.
  - [x] Sales may see Lead surfaces only: new leads, follow-up queue, and quick actions to open filtered lead lists. Content publishing metrics/actions must be absent.
  - [x] Until destination create/detail routes exist, quick actions must link to existing protected surfaces with query params instead of unknown routes that fail closed. Examples: `/admin/knowledge?action=create`, `/admin/samples?action=create`, `/admin/pricing?action=edit`, `/admin/leads?status=new`, `/admin/leads?queue=follow-up`.
  - [x] Any link rendered for a role must also be allowed by `canAccessAdminRoute(role, pathname)`; do not rely on UI hiding alone.

- [x] Preserve Story 1.1 and Story 1.2 security/role behavior (AC: 1, 2, 3, 4)
  - [x] Do not weaken middleware route protection, `requireRole`, fail-closed unknown `/admin` route behavior, no-permission redirects, or logout handling.
  - [x] Do not expose Lead counts, Lead quick actions, Lead filter URLs, or Lead copy to Editor.
  - [x] Do not expose content publishing actions to Sales.
  - [x] Keep public routes, public assets, and Better Auth endpoints unauthenticated.

- [x] Add focused dashboard verification coverage (AC: 1, 2, 3, 4, 5)
  - [x] Add or extend Playwright coverage, likely `tests/e2e/admin-dashboard.spec.ts`, with non-DB tests for dashboard role-shaping helpers and filter URL contracts.
  - [x] Cover Admin dashboard visibility for all metric/action groups when DB-backed role login is available.
  - [x] Cover Editor dashboard has content actions and no Lead metric/action text.
  - [x] Cover Sales dashboard has Lead metrics/actions and no content publishing action text.
  - [x] Cover clickable metric destinations use existing protected routes with query params and remain role-allowed.
  - [x] Cover zero/empty-state copy so `0` metrics are not treated as broken or hidden.
  - [x] Run `npm run check`, `npm run build`, and the dashboard/role E2E. If a live Postgres database is unavailable locally, document exactly which DB-backed browser flows were skipped and how to run them with the required env vars.

### Review Findings

- [x] [Review][Patch] Recent activity item hrefs are not safely filtered/cloned before rendering [src/server/dashboard/dashboard.queries.ts:154]
- [x] [Review][Patch] Dashboard href validation accepts malformed or off-origin links before route checks [src/server/dashboard/dashboard.queries.ts:142]
- [x] [Review][Patch] Dashboard browser coverage misses required role groups, exact query destinations, and rendered zero-state copy [tests/e2e/admin-dashboard.spec.ts:144]
- [x] [Review][Patch] Metric link accessible name omits the zero-state text rendered to sighted users [src/components/admin/dashboard/DashboardMetricCard.astro:21]

## Dev Notes

### Current Repository State

- Story 1.2 is complete and marked `done`. The app has Astro SSR/Vercel, Better Auth, Drizzle/Postgres auth schema, middleware protection, `/admin/login`, fail-closed route permission checks, `admin`/`editor`/`sales` roles, reusable `AdminShell`, sidebar/topbar, no-permission page, centralized logout endpoint, protected placeholder pages for all MVP-1 nav destinations, and DB-backed Playwright auth/role tests.
- There is no git repository in this workspace, so no commit intelligence is available. Treat story files, sprint status, current code, and local package state as source of truth.
- `src/pages/admin/index.astro` is currently a dashboard placeholder from Story 1.2. It already calls `requireRole(ALL_ADMIN_ROLES, Astro.request.headers)` and renders inside `AdminShell`; Story 1.3 should replace only the placeholder content.
- `src/components/admin/common/AdminPagePlaceholder.astro` exists for placeholder admin pages. Do not use it as the final dashboard surface.
- `src/components/admin/layout/AdminShell.astro`, `AdminSidebar.astro`, and `AdminTopbar.astro` are the established admin shell. Preserve their role display, logout, public-site shortcut, and focus behavior.
- `src/server/auth/permissions.ts` is the canonical nav/route-role map. Unknown `/admin` routes fail closed after the Story 1.2 review patch, so dashboard links must point to existing route paths.
- Existing protected destinations available today: `/admin`, `/admin/settings`, `/admin/pages`, `/admin/pricing`, `/admin/samples`, `/admin/knowledge`, `/admin/leads`, `/admin/media`, `/admin/users`, `/admin/revisions`, `/admin/no-permission`, and `/admin/logout`.
- Only Better Auth tables exist in Drizzle today: `user`, `session`, `account`, and `verification`. There are no Lead, Knowledge, Sample Website, Revision, Page Content, Pricing, or Media domain tables yet.
- Installed packages do not include React, `@astrojs/react`, React Hook Form, or TanStack Query. Dashboard should not add them unless implementation discovers a real interactive need.

### Story-Specific Product Contract

Use this dashboard contract unless a source artifact is updated:

| Role | Visible metric/action scope |
|---|---|
| Admin | Lead metrics, latest Knowledge Articles, public Sample Website count, recently edited content, and all role-allowed quick actions. |
| Editor | Content metrics/recents and content quick actions only. Hide/unavailable Lead metrics/actions. |
| Sales | Lead metrics/actions only. Hide/unavailable content publishing metrics/actions. |

Required metric concepts:

- `newLeads`: Lead status `new`, destination `/admin/leads?status=new`.
- `followUpLeads`: follow-up queue for Sales/Admin. Until Epic 6 defines exact list filtering, use a stable query contract such as `/admin/leads?queue=follow-up` and document that Epic 6 will interpret it.
- `latestKnowledgeArticles`: content recent panel, destination `/admin/knowledge`.
- `publicSampleWebsiteCount`: sample count metric, destination `/admin/samples?visibility=public`.
- `recentlyEditedContent`: recent activity/content panel, destination `/admin/revisions?sort=recent` when rendered for Admin/Editor.

Quick actions:

- Admin: `Xem lead mới`, `Thêm bài kiến thức`, `Thêm website mẫu`, `Sửa bảng giá`, and any other existing-route shortcut that stays inside role permissions.
- Editor: `Thêm bài kiến thức`, `Thêm website mẫu`, `Sửa bảng giá`; no Lead shortcut.
- Sales: `Xem lead mới`, `Xem lead cần follow-up`; no content creation/publishing shortcut.

Do not invent create/detail routes in this story. Unknown paths such as `/admin/knowledge/new`, `/admin/samples/new`, or `/admin/leads/new` are intentionally denied by route permissions until future stories create them.

### Architecture Requirements

- Dashboard page remains under `src/pages/admin/index.astro`.
- Dashboard UI belongs under `src/components/admin/dashboard`.
- Dashboard read models belong under `src/server/dashboard`. Follow the architecture's server boundary: `queries.ts`/`dashboard.queries.ts` owns read models and filtering, UI owns presentation only.
- Do not create domain schemas for leads, knowledge, samples, revisions, pricing, or content just to make dashboard counts non-zero. Those schemas belong to later epics/stories.
- Do not query Drizzle from `.astro` pages or components. `src/pages/admin/index.astro` should call a server dashboard helper and pass plain data into components.
- Dashboard links should be derived from the same role-aware contract used by the read model; if a link is not route-allowed for a role, do not render it.
- Use server-rendered route data. Add islands only for real stateful controls; this story should not need client-side server-state cache.
- Do not introduce a REST layer, cache, queue, notification system, analytics package, or full SPA router.

### UX and Accessibility Requirements

- Follow PSB Admin's internal tool tone: dense but organized, quiet surfaces, no hero/marketing composition.
- Use data-card patterns for metrics. Cards should have 8px-ish radii, clear borders, concise labels, and no decorative blobs/gradients.
- Every metric has a text label and a value. Zero values are valid and should render as calm empty states, not errors.
- Clickable metrics/quick actions must be keyboard reachable, have visible focus, and have accessible names that include the destination purpose, e.g. `Xem lead mới`.
- Preserve focus order from Story 1.2: sidebar, topbar, page actions, dashboard content.
- At widths below 768px, dashboard may be read-focused but must still show urgent Lead metrics/actions for Sales/Admin in a usable stacked layout.
- Use direct Vietnamese operational copy. Examples: `Không có lead mới cần xử lý.`, `Chưa có bài viết gần đây.`, `Chưa có nội dung vừa sửa.`

### Previous Story Intelligence

- Story 1.2 established a strict route permission map. Dashboard links must not rely on paths that are not registered in `src/server/auth/permissions.ts`.
- Story 1.2 review fixed a serious fail-open bug where unknown `/admin` routes were allowed. Do not bypass this by hardcoding unregistered links.
- Story 1.2 review also made role labels Vietnamese and tests stricter. Dashboard tests should use exact role/action labels and assert absence of unauthorized actions, not broad text searches that can false-positive.
- Current DB-backed E2E flows skip locally when Postgres/test credentials are absent, but CI enforces required env. Keep that pattern for dashboard browser coverage.
- Authenticated admin HTML must remain `no-store`; do not add dashboard-level caching that leaks role-specific data.
- Bootstrap/test helpers require distinct role emails. Reuse `tests/support/admin-account.ts` rather than creating separate role fixture logic.

### Data and Empty-State Guidance

- Because domain tables are not present, the initial dashboard implementation may return `0` counts and empty arrays from typed adapters. This is acceptable only if the UI communicates zero/empty state clearly and does not show fake operational data.
- Prefer a read model shape that can later be backed by real queries, for example:

```ts
interface DashboardOverview {
  metrics: DashboardMetric[];
  quickActions: DashboardQuickAction[];
  latestKnowledgeArticles: DashboardRecentItem[];
  recentlyEditedContent: DashboardRecentItem[];
}
```

- Future real Drizzle counts should use Drizzle aggregation helpers such as `count()`/`$count()` rather than loading rows and counting in memory.
- Do not add migrations unless the implementation intentionally adds a narrow dashboard-owned table. Current guidance is no new dashboard table.

### Expected File Changes

Likely updates:

- `src/pages/admin/index.astro`
- `tests/e2e/admin-shell.spec.ts` only if shared shell assertions need dashboard text changes
- `README.md` only if implementation discovers new local dashboard test instructions

Likely new files:

- `src/server/dashboard/dashboard.types.ts`
- `src/server/dashboard/dashboard.queries.ts`
- `src/components/admin/dashboard/DashboardSummary.astro`
- `src/components/admin/dashboard/DashboardMetricCard.astro`
- `src/components/admin/dashboard/DashboardQuickActions.astro`
- `src/components/admin/dashboard/RecentActivity.astro`
- `tests/e2e/admin-dashboard.spec.ts`

Avoid unless truly needed:

- New DB schema/migration files for lead/content/sample/revision domains
- React/TanStack/RHF dependencies
- New HTTP endpoints
- New unknown admin routes

### Out of Scope

- Lead list/detail implementation, status updates, or notes. Those belong to Epic 6.
- Knowledge Article CRUD, category management, article editor, preview, publish, or featured selection. Those belong to Epic 5.
- Sample Website CRUD/order/filter implementation. Those belong to Epic 4.
- Pricing/comparison table editing. Those belong to Epic 4.
- Revision history persistence or read-only revision list. Those belong to Epic 2 and later publish stories.
- User CRUD, disablement, role assignment UI, or last-admin protection. Those belong to Stories 1.4 and 1.5.
- Notifications, exports, analytics, approval workflow, full media library, or MVP-2 deferred surfaces.

### Latest Technical Information

Verified against installed project/package state on 2026-06-21:

- `astro`: 6.4.8
- `@astrojs/vercel`: 10.0.8
- `better-auth`: 1.6.20
- `@better-auth/drizzle-adapter`: 1.6.20
- `drizzle-orm`: 0.45.2
- `drizzle-kit`: 0.31.10
- `@playwright/test` / `playwright`: 1.61.0
- `@lucide/astro`: 1.21.0
- `zod`: 4.4.3
- React, `@astrojs/react`, React Hook Form, and TanStack Query are not installed.

Official docs checked on 2026-06-21:

- Astro Actions are backend functions with type-safety and input validation, useful for mutations; Story 1.3 is read-only, so actions are likely unnecessary unless implementation adds a real mutation. Source: https://docs.astro.build/en/guides/actions/
- Astro on-demand rendering requires an adapter and is already aligned with this project's Vercel server output. Source: https://docs.astro.build/en/guides/on-demand-rendering/
- Drizzle count helpers support database-side row counts without loading every row; use this pattern when future domain tables exist. Source: https://orm.drizzle.team/docs/guides/count-rows and https://orm.drizzle.team/docs/query-utils

### Testing Requirements

- `npm run check` must pass.
- `npm run build` must pass.
- Run dashboard-specific Playwright tests.
- Run existing auth and role-shell E2E tests, or the full Playwright suite if local runtime permits.
- If local DB is unavailable, DB-backed role dashboard flows may skip locally; the Dev Agent Record must state the skipped flows and required env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Tests must assert both presence and absence by role:
  - Admin sees lead and content dashboard groups.
  - Editor sees content dashboard groups and no lead group.
  - Sales sees lead dashboard groups and no content publishing group.
- Tests must verify metric/action links point to existing admin route paths and use query params for filters.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 1.3: Dashboard Operational Overview and Quick Actions`
- PRD dashboard requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.2 Dashboard`
- PRD required dashboard screen: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.2 Required Screens`
- PRD role-permission matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD lead notification deferment: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.0 Release Strategy and Phase-Blocking Decisions`
- Architecture frontend and server-state guidance: `_bmad-output/planning-artifacts/architecture.md#Frontend Architecture`
- Architecture service/query boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- Architecture dashboard mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX dashboard IA and component behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture`
- UX data-card and empty-state behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns` and `#State Patterns`
- UX design tokens/components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous implementation context: `_bmad-output/implementation-artifacts/1-2-role-aware-admin-shell-and-navigation.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, current repository inspection, Story 1.2 completion/review findings, installed package inspection, and official Astro/Drizzle docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- RED: `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts --workers=1 --reporter=line` failed before implementation because `src/server/dashboard/dashboard.queries` did not exist.
- GREEN: `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts --workers=1 --reporter=line` passed with 3 non-DB dashboard contract tests and 4 DB-backed browser flows skipped locally.
- Validation: `npm run check` passed with 0 errors, warnings, and hints.
- Validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Validation: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Validation: `npm run build` passed.
- Regression: `npm run test:e2e -- --workers=1 --reporter=line` passed with 7 tests and 12 DB-backed flows skipped locally.
- Schema guard: `npm run db:generate -- --name verify_no_changes` with a placeholder `DATABASE_URL` reported no schema changes.
- Skipped DB-backed dashboard browser flows require `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.

### Completion Notes List

- Replaced the `/admin` placeholder with a server-rendered, role-aware dashboard inside the existing `AdminShell` and `requireRole(ALL_ADMIN_ROLES, Astro.request.headers)` guard.
- Added a typed dashboard read model under `src/server/dashboard` with explicit zero/empty values for lead, content, sample, and revision domains that do not yet have tables.
- Added dashboard Astro components for summary layout, metric cards, quick actions, and recent activity empty states using the existing admin visual language.
- Shaped metrics and quick actions by Admin, Editor, and Sales role, and filtered every rendered destination through `canAccessAdminRoute(role, pathname)`.
- Added dashboard E2E coverage for role shaping, role-allowed links, and zero/empty-state behavior; updated the auth regression to assert the new dashboard surface.
- No React, TanStack Query, new UI dependency, domain database schema, migration, or fake operational data was added.

### File List

- `src/pages/admin/index.astro`
- `src/server/dashboard/dashboard.types.ts`
- `src/server/dashboard/dashboard.queries.ts`
- `src/components/admin/dashboard/DashboardSummary.astro`
- `src/components/admin/dashboard/DashboardMetricCard.astro`
- `src/components/admin/dashboard/DashboardQuickActions.astro`
- `src/components/admin/dashboard/RecentActivity.astro`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-auth.spec.ts`

## Change Log

- 2026-06-21: Implemented Story 1.3 role-aware operational dashboard, zero-state read model, dashboard UI components, and dashboard role/link tests; moved story to review.
- 2026-06-21: Addressed code review findings for dashboard href hardening, recent item filtering/cloning, metric accessibility text, and expanded dashboard coverage; moved story to done.
