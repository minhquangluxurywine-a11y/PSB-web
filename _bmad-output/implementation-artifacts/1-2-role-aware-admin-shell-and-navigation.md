---
baseline_commit: NO_VCS
---

# Story 1.2: Role-Aware Admin Shell and Navigation

Status: done

## Story

As an authenticated PSB admin user,  
I want the admin shell and navigation to reflect my role,  
so that I only see and access the surfaces relevant to my responsibilities.

## Acceptance Criteria

1. Given an authenticated Admin, when they open `/admin`, then they see the admin shell with sidebar, topbar, active navigation state, account/role display and logout control, and all MVP-1 admin surfaces are available in navigation.
2. Given an authenticated Editor, when they open the admin workspace, then they see content-oriented navigation for Page Content, Pricing, Sample Websites, Knowledge and basic Media, and Lead Management and User Management are hidden or clearly unavailable.
3. Given an authenticated Sales user, when they open the admin workspace, then they see Dashboard and Lead surfaces, and content publishing, media management and user management surfaces are hidden or clearly unavailable.
4. Given any authenticated user, when they access a route outside their role by direct URL, then the system shows a no-permission state or redirects safely, and no hidden Lead, draft content or user-management data is leaked.
5. Given the admin shell is rendered, when a keyboard user tabs through navigation and topbar controls, then focus order is logical and visible, and controls have accessible names.

## Tasks / Subtasks

- [x] Add the canonical role model to the existing auth foundation (AC: 1, 2, 3, 4)
  - [x] Define the only MVP-1 roles as `admin`, `editor`, and `sales` in server-side auth/permission code, with a shared `AdminRole` type, Vietnamese role labels, and validation helpers.
  - [x] Extend the Better Auth `user` table with a `role` column and generated Drizzle migration. Existing Story 1.1 bootstrap/test users must be backfilled to `admin` so the project does not lock itself out after migration.
  - [x] Add Better Auth `user.additionalFields.role` in `src/server/auth/config.ts` so `getSession` returns the role from the database. Use the installed Better Auth 1.6.20 API shape: `type: "string"`, `required`, `input: false`, `returned: true`; use a `defaultValue` only if the implementation needs one, and it must not grant Admin to future accounts.
  - [x] Update `scripts/create-admin.ts` to set `role: "admin"` explicitly; do not rely on a dangerous implicit default for bootstrap access.
  - [x] Update test support so DB-backed E2E can seed Admin, Editor, and Sales accounts without public signup and without hard-coded/default credentials.

- [x] Replace the Story 1.1 placeholder role guard with real server-side RBAC (AC: 1, 2, 3, 4)
  - [x] Update `src/server/auth/guards.ts` so `requireRole(roles, headers)` allows only authenticated users with a valid role in the allowed set.
  - [x] Preserve `requireUser()`, `getSafeReturnPath()`, `buildAdminLoginUrl()`, `isAdminPath()`, `isAdminLoginPath()`, and `isBetterAuthPath()` behavior from Story 1.1.
  - [x] Fail closed when role is missing, invalid, or not allowed. Do not treat an authenticated account without a valid role as Admin.
  - [x] Add a reusable route-permission helper for `/admin` route groups so middleware and pages use the same role map. Prefix matching must avoid false positives such as `/admin/pages-old` matching `/admin/pages`.
  - [x] Update `src/middleware.ts` to deny unauthorized direct admin URLs before page rendering and redirect to a safe no-permission route with `Cache-Control: no-store`.

- [x] Build the reusable admin shell and role-shaped navigation (AC: 1, 2, 3, 5)
  - [x] Add `src/components/admin/layout/AdminShell.astro`, `AdminSidebar.astro`, and `AdminTopbar.astro`. Add `AdminMobileNav.astro` only if needed for the responsive behavior chosen.
  - [x] Keep `src/layouts/AdminLayout.astro` as the document/root layout; render the authenticated app shell inside it instead of moving public `BaseLayout.astro` into admin.
  - [x] Create one nav metadata source for all shell navigation. Each item must declare label, href, phase/status, allowed roles, and active matching behavior.
  - [x] Admin nav includes all MVP-1 surfaces: Dashboard, Website Settings, Page Content, Pricing/Comparison, Sample Websites, Knowledge, Lead Management, basic Media, User/Role Management, and Revision History.
  - [x] Editor nav includes Dashboard plus Page Content, Pricing/Comparison, Sample Websites, Knowledge, basic Media, and Revision History if represented as content/read-only scope. It must not show Lead Management or User/Role Management.
  - [x] Sales nav includes Dashboard and Lead Management only. It must not show content publishing, Media, Website Settings, User/Role Management, or Revision History.
  - [x] MVP-2 items from PRD/UX must be hidden in MVP-1 or rendered disabled with short copy such as `Dự kiến MVP-2`; disabled future items must not link to dead-end routes.
  - [x] Active nav state must use an accessible signal such as `aria-current="page"` plus visible styling.
  - [x] Topbar must show account email/name, Vietnamese role label, a public-site shortcut, and a logout control that works from every authenticated admin surface.

- [x] Replace the current `/admin` smoke page with the shell dashboard landing placeholder (AC: 1, 2, 3, 5)
  - [x] Update `src/pages/admin/index.astro` to call `requireRole(["admin", "editor", "sales"], Astro.request.headers)` and render inside `AdminShell`.
  - [x] Keep dashboard metrics/quick actions as placeholders only. Full operational dashboard metrics belong to Story 1.3.
  - [x] Move or centralize logout handling so the topbar can reuse it from all admin pages. Avoid copying a POST logout handler into every page.

- [x] Add safe no-permission and temporary destination pages for nav surfaces (AC: 1, 2, 3, 4)
  - [x] Add `src/pages/admin/no-permission.astro` with a safe Vietnamese message and a link back to `/admin`; it must not echo hidden entity data or render denied page content.
  - [x] Add lightweight protected placeholder pages for nav destinations that need to be clickable before their feature stories replace them: `settings.astro`, `pages/index.astro`, `pricing/index.astro`, `samples/index.astro`, `knowledge/index.astro`, `media.astro`, `revisions.astro`, `leads/index.astro`, and `users.astro`.
  - [x] Each placeholder page must call the correct `requireRole()` set before rendering and must not query future domain data.
  - [x] Direct URLs outside role must land on no-permission/redirect safely rather than rendering placeholder content.

- [x] Preserve Story 1.1 auth/session behavior and public site behavior (AC: 1, 4, 5)
  - [x] Keep `/admin/login` behavior: generic credential error, safe `returnTo`, no password echo, and redirect away when already authenticated.
  - [x] Keep every protected admin response and no-permission response `no-store`.
  - [x] Do not protect public routes, public assets, or Better Auth endpoints.
  - [x] Do not migrate public content from `src/config/site.ts` or `src/data/content.ts` in this story.
  - [x] Do not implement user CRUD, disablement, or role assignment UI; those belong to Stories 1.4 and 1.5.

- [x] Add focused verification coverage (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-shell.spec.ts` or extend the auth spec with role-shell coverage.
  - [x] Cover Admin login sees shell, role/account display, logout, active Dashboard nav, and all MVP-1 nav surfaces.
  - [x] Cover Editor sees content/media nav and does not see Lead Management or User/Role Management.
  - [x] Cover Sales sees Dashboard and Lead Management and does not see content/media/user-management nav.
  - [x] Cover unauthorized direct URL access, at minimum Editor -> `/admin/leads` and Sales -> `/admin/pages`, producing no-permission/redirect without leaked hidden content.
  - [x] Cover accessible names and focus order enough to prove sidebar controls and topbar controls are keyboard reachable with visible focus.
  - [x] Run `npm run check`, `npm run build`, and the role shell E2E. If a live Postgres database is unavailable locally, document exactly which DB-backed checks were skipped and how to run them with the required env vars.

### Review Findings

- [x] [Review][Patch] Blanket role migration promotes every existing user to Admin [drizzle/0002_add_user_role.sql:2]
- [x] [Review][Patch] Unknown `/admin` routes default to allowed access [src/server/auth/permissions.ts:170]
- [x] [Review][Patch] Bootstrap script can silently promote any matching email to Admin [scripts/create-admin.ts:25]
- [x] [Review][Patch] Bootstrap user/account upserts are not atomic [scripts/create-admin.ts:25]
- [x] [Review][Patch] Disabled navigation items remain route-accessible if added later [src/server/auth/permissions.ts:135]
- [x] [Review][Patch] No-permission redirect preserves restricted query parameters in the visible URL [src/server/auth/guards.ts:66]
- [x] [Review][Patch] Logout POST with an expired session is redirected before signOut can clear cookies [src/middleware.ts:29]
- [x] [Review][Patch] Logout endpoint propagates all Better Auth response headers into its redirect [src/pages/admin/logout.ts:18]
- [x] [Review][Patch] Role labels shown in the topbar are not Vietnamese [src/server/auth/roles.ts:7]
- [x] [Review][Patch] Role-shell E2E does not verify keyboard focus order or visible focus behavior [tests/e2e/admin-shell.spec.ts:124]
- [x] [Review][Patch] Role-shell sign-in helper can pass while still on `/admin/login` [tests/e2e/admin-shell.spec.ts:34]
- [x] [Review][Patch] Role display and navigation assertions can pass with false positives or extra unauthorized links [tests/e2e/admin-shell.spec.ts:57]
- [x] [Review][Patch] Role E2E setup allows duplicate emails across role fixtures and reports the wrong env var on non-admin email errors [tests/support/admin-account.ts:41]

## Dev Notes

### Current Repository State

- Story 1.1 is complete and reviewed. The app already has Astro SSR/Vercel, Better Auth, Drizzle/Postgres schema, middleware protection, `/admin/login`, a protected `/admin` smoke route, a bootstrap admin script, and DB-backed Playwright auth tests.
- There is no git repository in this workspace, so no commit intelligence is available. Treat the previous story file and current code as the source of implementation history.
- `src/server/auth/guards.ts` currently has a deliberately fail-closed placeholder: `requireRole()` throws 403 for any non-empty role list. Story 1.2 must replace that placeholder with real role checks.
- `src/db/schema/auth.ts` currently defines Better Auth tables only: `user`, `session`, `account`, and `verification`. `user` has no `role` field yet.
- `src/pages/admin/index.astro` currently handles logout locally and renders a minimal smoke page. After this story, logout must be usable from the shared topbar on every admin surface.
- `src/components/admin` does not exist yet. Add admin-specific shell components there; do not reuse public marketing layout/components for authenticated admin navigation.

### Role and Permission Model

Use these MVP-1 route groups as the implementation contract unless a source artifact is updated:

| Surface | Route prefix | Roles |
|---|---|---|
| Dashboard | `/admin` | Admin, Editor, Sales |
| No permission | `/admin/no-permission` | Admin, Editor, Sales |
| Website Settings | `/admin/settings` | Admin |
| Page Content | `/admin/pages` | Admin, Editor |
| Pricing / Comparison | `/admin/pricing` | Admin, Editor |
| Sample Websites | `/admin/samples` | Admin, Editor |
| Knowledge | `/admin/knowledge` | Admin, Editor |
| Basic Media | `/admin/media` | Admin, Editor |
| Revision History | `/admin/revisions` | Admin, Editor |
| Lead Management | `/admin/leads` | Admin, Sales |
| User / Role Management | `/admin/users` | Admin |
| Preview routes | `/admin/preview` | Admin, Editor |

Important guardrails:

- UI hiding is not authorization. Middleware/pages/actions must use server-side role checks as the source of truth.
- Do not introduce a broad permission matrix or Better Auth admin plugin workflow unless implementation proves it is necessary. The story needs a small role foundation that later Stories 1.4 and 1.5 can extend.
- Do not let default role behavior grant Admin to future non-bootstrap accounts. Existing Story 1.1 bootstrap/test accounts need an explicit/admin backfill; future account creation should set role intentionally. Prefer no long-lived application default; if a database/application default is required, it must be a non-Admin fallback and all internal creation paths must override it with the selected role.
- Role changes must be read from server-side session/database on refresh or next session. Do not cache role in `localStorage`, `sessionStorage`, or client-only state.
- Keep existing Better Auth camelCase auth columns intact. Story 1.1 intentionally matched Better Auth's installed schema shape; do not rename auth columns to chase architecture snake_case guidance.

### UX and Interaction Requirements

- Admin shell uses fixed desktop sidebar, topbar with user/role/logout/public-site shortcut, and a main content area capped by the admin content max width.
- Use the existing PSB admin visual language: quiet work surface, ink text, honey active nav, clear borders, no public-site hero/marketing composition, no decorative gradients.
- Sidebar focus comes before topbar focus, then page actions, then content. Topbar/logout/public-site shortcut need accessible names and 44px touch-friendly targets where relevant.
- No-permission copy should be direct Vietnamese operational language. It may explain the surface is unavailable for this role and provide a route back to Dashboard, but it must not reveal hidden Lead/user/draft content.
- MVP-2 surfaces from PRD such as Free Resource, FAQ, Team, full Media Library, Revision restore/diff must not become clickable dead ends in this story.

### Architecture Requirements

- Better Auth remains the auth provider; Drizzle/Postgres remains the database foundation. Use the existing adapter path and configuration style in `src/server/auth/config.ts`.
- Auth/security helpers live under `src/server/auth`. Admin routes live under `src/pages/admin`. Admin UI components live under `src/components/admin`.
- Astro pages can call auth guards and render server-loaded props. UI components and pages must not query Drizzle directly for future domain data.
- Future writes go through Astro Actions/services; this story should not add domain mutations beyond auth/test/bootstrap support needed for roles.
- Every `/admin` page/action/endpoint must be protected. Direct unauthorized URL access returns no-permission/redirect without rendering hidden data.
- Public pages must remain unauthenticated and must not import server-only admin/auth/database modules.

### Latest Technical Information

Verified against the installed project/package state on 2026-06-20:

- `astro`: 6.4.8
- `better-auth`: 1.6.20
- `drizzle-orm`: 0.45.2
- `drizzle-kit`: 0.31.10
- `@playwright/test` / `playwright`: 1.61.0
- Better Auth 1.6.20 includes `options.user.additionalFields`; output parsing includes additional user fields when `returned !== false`, and input parsing supports `input: false`, `defaultValue`, `required`, and `fieldName`. This is the intended way to surface the role in the session without adding a separate role lookup on every page.

### Previous Story Intelligence

- Story 1.1 review fixed several security issues. Do not regress them:
  - Env validation must fail fast for required database/auth settings.
  - Auth operational failures should not be swallowed as invalid credentials.
  - Authenticated admin HTML must be `no-store`.
  - Role guard must fail closed, not open.
  - E2E test helpers must not seed known default credentials into arbitrary configured databases.
  - Bootstrap/test helpers must not mutate non-credential Better Auth accounts for the same user.
- Story 1.1 preserved public routes and public content fallbacks. Story 1.2 must continue that separation.
- Current auth E2E can skip DB-backed flows locally when database env is absent, but CI must enforce the required auth test environment. Keep that pattern for role shell tests.

### Expected File Changes

Likely updates:

- `src/db/schema/auth.ts`
- `src/server/auth/config.ts`
- `src/server/auth/guards.ts`
- `src/server/auth/session.ts` if a stronger session-with-role type/helper is needed
- `src/middleware.ts`
- `src/pages/admin/index.astro`
- `src/layouts/AdminLayout.astro` only if root body classes need shell-friendly adjustment
- `scripts/create-admin.ts`
- `tests/support/admin-account.ts`
- `tests/e2e/admin-auth.spec.ts` if shared auth helpers need role changes
- `README.md` and `.env.example` only if test/bootstrap env vars change
- `package-lock.json` only if a command legitimately updates it; no new dependency should be needed

Likely new files:

- `drizzle/0002_*role*.sql` plus Drizzle metadata updates
- `src/server/auth/roles.ts` or `src/server/auth/permissions.ts`
- `src/components/admin/layout/AdminShell.astro`
- `src/components/admin/layout/AdminSidebar.astro`
- `src/components/admin/layout/AdminTopbar.astro`
- `src/components/admin/layout/AdminMobileNav.astro` if implemented
- `src/pages/admin/no-permission.astro`
- `src/pages/admin/settings.astro`
- `src/pages/admin/media.astro`
- `src/pages/admin/revisions.astro`
- `src/pages/admin/users.astro`
- `src/pages/admin/pages/index.astro`
- `src/pages/admin/pricing/index.astro`
- `src/pages/admin/samples/index.astro`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/admin/leads/index.astro`
- `tests/e2e/admin-shell.spec.ts`

### Out of Scope

- Full dashboard metrics and quick actions from Story 1.3.
- User list/create/disable UI from Story 1.4.
- Role assignment UI, last-admin protection, and role update form behavior from Story 1.5.
- Admin UX foundation components beyond what the shell needs; broader shared component system belongs to Story 1.6.
- Lead/content/settings/media/revision data models or CRUD.
- OAuth, SSO, MFA, password reset, public signup, forced permission refresh, audit export, or detailed permission matrix.

### Testing Requirements

- `npm run check` must pass.
- `npm run build` must pass.
- Run role-aware Playwright coverage with a live database when env vars are available.
- If local DB is unavailable, the Dev Agent Record must state which role E2E tests were skipped and list required env vars for a complete run.
- Tests must assert unauthorized direct URL handling at the HTTP/page level, not only sidebar visibility.
- Tests must prove no protected/hidden text from denied surfaces is rendered before no-permission/redirect.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 1.2: Role-Aware Admin Shell and Navigation`
- PRD navigation and required screens: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.1 Primary Navigation`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD role requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-3 [MVP-1]: Phân quyền theo vai trò`
- PRD user/role sequencing: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-33` and `#FR-34`
- Architecture auth/security: `_bmad-output/planning-artifacts/architecture.md#Authentication & Security`
- Architecture source organization and boundaries: `_bmad-output/planning-artifacts/architecture.md#Source Organization` and `#Architectural Boundaries`
- UX IA and shell behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture`
- UX permission behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Role and Permission Behavior`
- Design tokens/components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous implementation context: `_bmad-output/implementation-artifacts/1-1-protected-admin-login-and-session-access.md`

### Project Context Reference

No `project-context.md` was found. This story relies on the PRD, architecture, UX design, epics, implementation readiness report, Story 1.1, current repository inspection, and installed package inspection listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- RED: `npm run check` failed after adding role-aware test support because `user.role` did not exist in Drizzle schema.
- GREEN: `npm run check` passed after adding role model, `user.role`, Better Auth `user.additionalFields.role`, bootstrap/test seeding updates, and migration `0002_add_user_role`.
- RED: `npm run check` failed after adding `admin-shell.spec.ts` because the shared permission module did not exist yet.
- GREEN: `npm run check` passed after adding shared route/nav permission metadata, real `requireRole`, and middleware role denial.
- GREEN: `npx tsx -e "<permission assertions>"` passed for Admin/Editor/Sales route and nav shaping.
- GREEN: `npm run check` passed after adding AdminShell/AdminSidebar/AdminTopbar, logout endpoint, no-permission page, and protected placeholder routes.
- GREEN: `npm run build` passed with the role-aware admin shell and placeholder route set.
- Validation: `BETTER_AUTH_URL=http://127.0.0.1:4322 npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` passed 2 permission-model tests and skipped 4 DB-backed role UI flows because no live local Postgres/test credentials are configured.
- Validation: `BETTER_AUTH_URL=http://127.0.0.1:4322 npm run test:e2e -- --workers=1 --reporter=line` passed 4 tests and skipped 8 DB-backed auth/role flows because no live local Postgres/test credentials are configured.
- Validation: final `npm run check` passed with 0 errors, 0 warnings, 0 hints.
- Validation: final `npm run build` passed with Astro server output and `@astrojs/vercel` adapter.
- Validation: `npm run db:generate -- --name verify_no_changes` with a placeholder `DATABASE_URL` reported no schema changes.
- Review patch validation: `npm run check` passed with 0 errors, 0 warnings, 0 hints.
- Review patch validation: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` passed 2 permission-model tests and skipped 4 DB-backed role UI flows because no live local Postgres/test credentials are configured.
- Review patch validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` passed 2 non-DB auth tests and skipped 4 DB-backed auth flows because no live local Postgres/test credentials are configured.
- Review patch validation: `npm run test:e2e -- --workers=1 --reporter=line` passed 4 tests and skipped 8 DB-backed auth/role flows because no live local Postgres/test credentials are configured.
- Review patch validation: `npm run build` passed with Astro server output and `@astrojs/vercel` adapter.
- Review patch validation: `DATABASE_URL=postgres://user:pass@localhost:5432/psb npm run db:generate -- --name verify_no_changes` reported no schema changes.

### Completion Notes List

- Added canonical `admin`/`editor`/`sales` role model and validation helpers.
- Extended Better Auth user schema/session output with role, generated role migration, and kept Admin bootstrap promotion explicit through `admin:create`.
- Updated bootstrap and E2E support paths to set explicit roles without public signup or default credentials.
- Replaced placeholder `requireRole` with real fail-closed RBAC and added middleware direct-URL no-permission redirects.
- Added reusable admin shell, role-shaped sidebar/topbar, centralized logout endpoint, dashboard placeholder, no-permission state, and safe protected placeholder pages for all MVP-1 nav destinations.
- Preserved Story 1.1 login/session/public route behavior while moving logout to a reusable endpoint.
- Added role-shell E2E coverage for permission metadata, Admin/Editor/Sales nav expectations, direct URL denial, and logout. Browser flows are present but skip locally without DB-backed test credentials.

### File List

- `drizzle/0002_add_user_role.sql`
- `drizzle/meta/0002_snapshot.json`
- `drizzle/meta/_journal.json`
- `.env.example`
- `README.md`
- `scripts/create-admin.ts`
- `src/db/schema/auth.ts`
- `src/server/auth/config.ts`
- `src/server/auth/permissions.ts`
- `src/server/auth/roles.ts`
- `src/server/auth/guards.ts`
- `src/middleware.ts`
- `src/components/admin/common/AdminPagePlaceholder.astro`
- `src/components/admin/layout/AdminShell.astro`
- `src/components/admin/layout/AdminSidebar.astro`
- `src/components/admin/layout/AdminTopbar.astro`
- `src/pages/admin/index.astro`
- `src/pages/admin/logout.ts`
- `src/pages/admin/no-permission.astro`
- `src/pages/admin/settings.astro`
- `src/pages/admin/media.astro`
- `src/pages/admin/revisions.astro`
- `src/pages/admin/users.astro`
- `src/pages/admin/pages/index.astro`
- `src/pages/admin/pricing/index.astro`
- `src/pages/admin/samples/index.astro`
- `src/pages/admin/knowledge/index.astro`
- `src/pages/admin/leads/index.astro`
- `tests/e2e/admin-shell.spec.ts`
- `tests/support/admin-account.ts`

### Change Log

- 2026-06-21: Implemented Story 1.2 role-aware admin shell, RBAC route guard, no-permission handling, protected placeholder routes, role migration/session support, and role-shell E2E coverage; moved story to review.
- 2026-06-21: Applied code-review patches for fail-closed admin route access, safer bootstrap promotion, atomic admin credential writes, logout/header handling, Vietnamese role labels, stricter role-shell assertions, and duplicate role fixture protection; moved story to done.
