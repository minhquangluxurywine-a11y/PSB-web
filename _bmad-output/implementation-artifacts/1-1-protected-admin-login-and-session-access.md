---
baseline_commit: NO_VCS
---

# Story 1.1: Protected Admin Login and Session Access

Status: done

## Story

As an internal PSB user,  
I want to sign in and out of the Admin Website securely,  
so that only authorized team members can access internal admin surfaces.

## Acceptance Criteria

1. Given an unauthenticated visitor, when they open any `/admin` route except the login route, then they are redirected to the admin login screen and no admin data is rendered before authentication.
2. Given a valid internal account, when the user signs in with email and password, then the system creates a secure session and routes the user into the admin workspace, and the session uses HTTP-only cookie behavior from the selected auth implementation.
3. Given an invalid login attempt, when the user submits incorrect credentials, then the login screen shows a safe generic Vietnamese error and the error does not reveal whether the email exists.
4. Given an authenticated user, when they choose logout, then their session is ended, revisiting `/admin` requires login again, and the intended route can be restored after successful login when practical.
5. Given an expired session, when the user attempts to access an admin page or action, then the system requires login again and the intended route can be restored after successful login when practical.

## Tasks / Subtasks

- [x] Establish the brownfield SSR/runtime foundation (AC: 1, 2, 4, 5)
  - [x] Do not re-initialize the Astro project. Update the existing `astro.config.mjs` to add the official Vercel adapter and SSR/on-demand capable output while preserving `site: "https://psb.vn"`.
  - [x] Keep public pages renderable after the adapter change; public routes must not require auth or query admin/draft data.
  - [x] Add required scripts and dependencies without removing existing `dev`, `build`, `preview`, or `check` scripts.
  - [x] Add `.env.example` with required variable names only: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, plus any implementation-specific auth URL/origin variable needed by Better Auth.
  - [x] Add `src/config/env.ts` or equivalent server-only env validation. Validation must fail fast for missing production-critical auth/database secrets and avoid exposing secrets to client code.

- [x] Add PostgreSQL and Drizzle foundation (AC: 2, 5)
  - [x] Add `drizzle.config.ts`, `src/db/client.ts`, `src/db/schema/index.ts`, and `src/db/schema/auth.ts`.
  - [x] Define/commit Better Auth-compatible auth tables for PostgreSQL through Drizzle. Use the official Better Auth Drizzle schema shape for the installed version; do not invent incompatible table/column names.
  - [x] Generate and commit the initial Drizzle migration under `drizzle/`. Production migrations must run through explicit release/dev commands, not from random server requests.
  - [x] Add `db:generate` and `db:migrate` scripts or equivalent documented commands.
  - [x] Ensure database code is server-only and never imported by public UI components, React islands, or client-side scripts.

- [x] Add Better Auth configuration and auth endpoint (AC: 2, 3, 4, 5)
  - [x] Add `src/server/auth/config.ts` for the Better Auth instance using PostgreSQL/Drizzle and email/password auth.
  - [x] Disable public self-signup. Internal accounts are Admin-created; because Story 1.4 creates the UI later, provide a controlled bootstrap path for the first internal account, such as `scripts/create-admin.ts` plus an `admin:create` script.
  - [x] Mount Better Auth under `src/pages/api/auth/[...all].ts`.
  - [x] Configure session expiry/inactivity target to 24 hours when supported directly by Better Auth. If the exact Better Auth option name differs, document the chosen config in code comments or README and cover it in tests/checks.
  - [x] Use secure HTTP-only cookie behavior from Better Auth. Do not store session tokens in `localStorage`, `sessionStorage`, or readable client state.
  - [x] Keep invalid credential responses generic. Suggested UI copy: `Email hoặc mật khẩu không đúng.`

- [x] Add route/session helpers and middleware guard (AC: 1, 4, 5)
  - [x] Add `src/server/auth/session.ts` for reading the current session from request headers/cookies using Better Auth.
  - [x] Add `src/server/auth/guards.ts` with at least `requireUser()` now and a placeholder-compatible shape for later `requireRole([...])`.
  - [x] Add `src/middleware.ts` to protect every `/admin` page except `/admin/login`. Future admin actions/endpoints must be able to reuse the same guard pattern.
  - [x] Middleware must redirect unauthenticated admin requests to `/admin/login` with a safe return URL for same-origin admin paths only.
  - [x] Middleware must not protect public routes, public assets, or the Better Auth endpoint itself.
  - [x] Expired/invalid sessions must be treated as unauthenticated and must not render admin data before redirect.

- [x] Build the first admin login and protected smoke route (AC: 1, 2, 3, 4, 5)
  - [x] Add `src/pages/admin/login.astro` with email/password fields, persistent labels, visible focus state, and field/form-level error display.
  - [x] The login page must preserve the entered email after an invalid login but must never preserve or echo the password.
  - [x] Successful login redirects to the safe return URL when present, otherwise `/admin`.
  - [x] Add `src/pages/admin/index.astro` as the first protected admin smoke route. It may be a minimal authenticated workspace landing, not the full dashboard from Story 1.3.
  - [x] Add a logout control available from the protected route. Logout must invalidate the session and redirect to login or a logged-out state.
  - [x] If an admin layout is needed, create a separate admin layout such as `src/layouts/AdminLayout.astro`; do not reuse or mutate the public `BaseLayout.astro` for admin navigation.
  - [x] Use direct Vietnamese admin copy. Suggested session-expired copy: `Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.`

- [x] Preserve existing public website behavior (AC: 1)
  - [x] Leave `src/config/site.ts` and `src/data/content.ts` as the current public fallback content for this story. Do not migrate content data in Story 1.1.
  - [x] Preserve `src/layouts/BaseLayout.astro`, public `Header`/`Footer`, current public page routes, and global Tailwind tokens except for minimal additions needed by the login/admin smoke route.
  - [x] Verify `/` and at least one existing public page still render without auth and without database access.

- [x] Add focused auth E2E and verification coverage (AC: 1, 2, 3, 4, 5)
  - [x] Add `playwright.config.ts` if absent and `tests/e2e/admin-auth.spec.ts`.
  - [x] Add test support under `tests/support` for creating or selecting a test internal account without public signup.
  - [x] Cover: unauthenticated `/admin` redirects to login; invalid login shows generic Vietnamese error; valid login reaches `/admin`; logout invalidates access; a public route remains accessible without auth.
  - [x] Cover session expiry by a practical implementation-level check: either a shortened test config, direct session invalidation, or a unit/helper assertion against the configured 24h policy. Do not wait 24 hours in E2E.
  - [x] Run `npm run check`, `npm run build`, and the Playwright auth spec. If a real database is unavailable in the local environment, document exactly which checks were blocked and how to run them with `DATABASE_URL`.

### Review Findings

- [x] [Review][Patch] Server env validation does not fail fast for all auth/database production settings [src/config/env.ts:19]
- [x] [Review][Patch] Playwright origin can differ from Better Auth trusted origin, so valid-login E2E may fail when DB is enabled [playwright.config.ts:9]
- [x] [Review][Patch] DB-backed auth E2E flows can be skipped without failing the review gate [tests/e2e/admin-auth.spec.ts:46]
- [x] [Review][Patch] No-data-before-auth coverage only inspects the final redirected login page, not the protected response [tests/e2e/admin-auth.spec.ts:30]
- [x] [Review][Patch] E2E helper can seed known default credentials into any configured database [tests/support/admin-account.ts:8]
- [x] [Review][Patch] Credential bootstrap can overwrite a non-credential Better Auth account for the same user [scripts/create-admin.ts:42]
- [x] [Review][Patch] Drizzle migration config falls back to a placeholder database URL instead of failing fast [drizzle.config.ts:8]
- [x] [Review][Patch] Authenticated admin HTML lacks explicit no-store cache headers while rendering user email [src/pages/admin/index.astro:43]
- [x] [Review][Patch] Auth operational failures are swallowed as unauthenticated or invalid-credential states [src/pages/admin/login.astro:54]
- [x] [Review][Patch] Future role guard fails open by ignoring requested roles [src/server/auth/guards.ts:61]

## Dev Notes

### Why This Story Includes Foundation Work

Implementation readiness identified Story 1.1 as the place where the brownfield foundation must become explicit: SSR/on-demand setup, env validation, Drizzle/Better Auth baseline, migrations, middleware guards, and the first protected `/admin` route are non-optional for later admin stories. A visible login page without this foundation is not complete for Story 1.1. [Source: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md#major-concerns`]

### Current Repository State

- Current app is an Astro public website, not yet an SSR/admin app.
- `package.json` currently has `astro@^6.4.8`, Tailwind/PostCSS, `@lucide/astro`, `@astrojs/check`, `playwright`, and `typescript`; it has only `dev`, `build`, `preview`, and `check` scripts.
- `astro.config.mjs` currently only sets `site: "https://psb.vn"`.
- `tsconfig.json` currently has aliases for `@components`, `@config`, `@data`, and `@layouts`; add server/db/action aliases only if the implementation actually uses them.
- `src/layouts/BaseLayout.astro` imports public `Header`, `Footer`, `siteConfig`, and `global.css`; treat it as public-site layout.
- `src/styles/global.css` already defines Tailwind v4 import/config, brand tokens, `.focus-ring`, `.form-field`, and `.table-scroll`; reuse these before adding new styling.
- These files/folders are currently absent and expected to be new in this story: `.env.example`, `drizzle.config.ts`, `src/middleware.ts`, `src/server`, `src/db`, `src/pages/admin`, `src/pages/api`, `tests`, and `playwright.config.ts`.
- No git repository was detected in the workspace, so no previous commit intelligence is available.

### Architecture Requirements

- Use PostgreSQL as the primary database with Drizzle ORM. Better Auth must use the same PostgreSQL/Drizzle foundation. [Source: `_bmad-output/planning-artifacts/architecture.md#core-architectural-decisions`]
- Use Better Auth for email/password login, secure sessions, and HTTP-only cookie behavior. Public self-signup is disabled; accounts are internal/Admin-created. [Source: `_bmad-output/planning-artifacts/architecture.md#authentication-and-authorization`]
- Protect every `/admin` page, action, and endpoint. Direct URL access must not leak Lead, draft content, user, or admin data before auth/permission checks. [Source: `_bmad-output/planning-artifacts/architecture.md#authentication-and-authorization`]
- Default session expiry/inactivity target is 24 hours. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#fr-2-mvp-1-dang-xuat-va-bao-ve-phien`]
- Use Astro SSR/on-demand rendering for route/layout composition. Avoid turning `/admin` into a full SPA. [Source: `_bmad-output/planning-artifacts/architecture.md#admin-frontend-foundation`]
- Use the Vercel + Neon deployment shape first; Railway + Astro Node adapter is only a fallback if deployment constraints require it. [Source: `_bmad-output/planning-artifacts/architecture.md#deployment-and-hosting`]
- Drizzle schema lives under `src/db/schema`, Drizzle config belongs in `drizzle.config.ts`, migrations live under `drizzle/`, server-only auth code lives under `src/server/auth`, and admin routes live under `src/pages/admin`. [Source: `_bmad-output/planning-artifacts/architecture.md#source-organization`]
- UI components and `.astro` pages must not call Drizzle directly. Pages call server helpers; writes later go through Actions/services. [Source: `_bmad-output/planning-artifacts/architecture.md#code-organization-and-boundaries`]

### UX Requirements

- Login is the entry surface for unauthenticated `/admin` access. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#information-architecture`]
- Admin visual tone is clear, calm, precise, and work-focused. Do not use a marketing hero/landing layout inside `/admin`. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#visual-direction`]
- Form fields require persistent labels, visible focus, field-adjacent errors, and no error state conveyed by color alone. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#component-patterns`]
- Target WCAG 2.2 AA for admin surfaces; keyboard focus order must be logical and visible. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#accessibility`]
- Session-expired behavior should require login again and return to the prior surface when practical. Future form/editor dirty-state preservation belongs to later editor stories; for this story, preserve the safe return URL and login email only. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#state-patterns`]

### Latest Technical Information

Verified on 2026-06-20:

- Current project Astro version: `astro@6.4.8`.
- Add `@astrojs/vercel@10.0.8`; it has peer dependency `astro: ^6.0.0`.
- Use stable `better-auth@1.6.20`; do not use `1.7.0-beta.*`.
- Use stable `drizzle-orm@0.45.2` and `drizzle-kit@0.31.10`; do not use Drizzle `1.0.0-beta` or `1.0.0-rc` tags for this project.
- Use `pg@8.22.0`, `zod@4.4.3`, `dotenv@17.4.2`, `tsx@4.22.4`, and `@types/pg@8.20.0` if those packages are needed by the chosen implementation.
- For Better Auth Drizzle integration, the accepted outcome is a typechecked `drizzleAdapter` configured for PostgreSQL. Prefer the official Better Auth import path for the installed package version, and keep any separate adapter package at the exact same `1.6.20` version if the implementation uses it.

Official docs consulted for implementation guardrails:

- Astro authentication guide: `https://docs.astro.build/en/guides/authentication/`
- Astro middleware guide: `https://docs.astro.build/en/guides/middleware/`
- Astro Vercel adapter guide: `https://docs.astro.build/en/guides/integrations-guide/vercel/`
- Better Auth installation: `https://better-auth.com/docs/installation`
- Better Auth Drizzle adapter: `https://better-auth.com/docs/adapters/drizzle`
- Drizzle PostgreSQL get started: `https://orm.drizzle.team/docs/get-started/postgresql-new`
- Drizzle migrations: `https://orm.drizzle.team/docs/migrations`

### Expected File Changes

Likely updates:

- `package.json`
- `package-lock.json`
- `astro.config.mjs`
- `tsconfig.json`
- `README.md` only if documenting env/bootstrap commands is needed
- `src/styles/global.css` only for minimal reusable admin/login styles

Likely new files:

- `.env.example`
- `drizzle.config.ts`
- `drizzle/` initial migration files
- `src/config/env.ts`
- `src/db/client.ts`
- `src/db/schema/auth.ts`
- `src/db/schema/index.ts`
- `src/server/auth/config.ts`
- `src/server/auth/session.ts`
- `src/server/auth/guards.ts`
- `src/pages/api/auth/[...all].ts`
- `src/middleware.ts`
- `src/pages/admin/login.astro`
- `src/pages/admin/index.astro`
- `src/layouts/AdminLayout.astro` if a separate protected layout is useful
- `scripts/create-admin.ts` or an equivalent internal bootstrap account script
- `playwright.config.ts`
- `tests/e2e/admin-auth.spec.ts`
- `tests/support/*`

### Out of Scope

- Do not implement the role-aware sidebar/topbar from Story 1.2 beyond the minimal logout/account affordance needed for Story 1.1.
- Do not implement dashboard metrics or quick actions from Story 1.3.
- Do not implement user management UI from Stories 1.4 and 1.5. The bootstrap script is only to make initial/test login possible.
- Do not migrate public content from `src/config/site.ts` or `src/data/content.ts` into the database in this story.
- Do not add public self-registration, OAuth/SSO, password reset, MFA, full audit logs, revision restore, media library, or content publishing.

### Testing Requirements

- `npm run check` must pass.
- `npm run build` must pass and validate the SSR-capable Astro build.
- Playwright E2E should run at least the Story 1.1 auth spec.
- Tests must prove protected data is not rendered before auth. A redirect assertion alone is not enough if response content still includes admin-only text.
- If Better Auth/Drizzle requires a live Postgres database for local tests, provide a documented local setup path and make the blocked checks explicit in the Dev Agent Record.

### Project Context Reference

No `project-context.md` was found. This story relies on the PRD, architecture, UX, epics, readiness report, current repository inspection, and current package/doc verification listed above.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- RED: `npx playwright test tests/e2e/admin-auth.spec.ts` failed before implementation because `src/db/client` did not exist yet, confirming the auth E2E spec started red.
- Dependency/setup: installed `@astrojs/vercel`, Better Auth, Drizzle, `pg`, `zod`, `dotenv`, `tsx`, and Playwright test runner packages.
- Migration: `npx drizzle-kit generate --name initial_auth` generated `drizzle/0000_initial_auth.sql` and Drizzle metadata.
- Validation: `npm run check` passed with 0 errors, 0 warnings, 0 hints.
- Validation: `npm run build` passed with Astro server output and `@astrojs/vercel` adapter.
- Validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts` passed 3 tests and skipped 2 database-dependent auth flows because no live `DATABASE_URL`/Postgres environment is configured locally.
- Review fix validation: `npm run check` passed with 0 errors, 0 warnings, 0 hints.
- Review fix validation: `npm run build` passed with Astro server output and `@astrojs/vercel` adapter.
- Review fix validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts` passed 2 tests and skipped 4 local DB-backed/CI-only checks because no live auth E2E database/test credentials are configured locally.
- Review fix validation: `npm run db:generate -- --name verify_no_changes` with a placeholder `DATABASE_URL` reported no schema changes.

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created.
- Implemented Astro SSR/on-demand foundation with Vercel adapter while preserving public route behavior.
- Added server-only env validation, Drizzle PostgreSQL client/schema, generated initial Better Auth-compatible migration, and explicit database scripts.
- Added Better Auth email/password configuration with public signup disabled, 24h session policy, HTTP-only cookie-backed auth endpoint, and controlled internal account bootstrap script.
- Added admin route guards, safe return URL handling, protected `/admin` smoke page, Vietnamese login page, generic credential errors, and logout handling.
- Added Playwright E2E coverage for public route access, unauthenticated admin redirect/no data render, configured 24h session policy, invalid login, valid login, return URL restore, and logout. The invalid-login and valid-login/logout tests are present but skipped in this local run until a real `DATABASE_URL` is available.
- Documented local admin setup in `README.md`: configure `.env`, run `npm run db:migrate`, run `npm run admin:create`, then rerun the Playwright auth spec for full DB-backed coverage.
- NPM install reported dependency vulnerabilities; no force audit fix was applied because that would be broad dependency churn outside Story 1.1.
- Resolved code review findings: env validation now requires explicit PostgreSQL/auth origin settings, auth operational failures fail as operational errors, admin HTML is marked `no-store`, role placeholder fails closed, E2E origin/gating is tightened, and bootstrap/test account creation no longer uses default credentials or mutates non-credential accounts.

### File List

- `.env.example`
- `.gitignore`
- `README.md`
- `astro.config.mjs`
- `drizzle.config.ts`
- `drizzle/0000_initial_auth.sql`
- `drizzle/0001_auth_account_unique.sql`
- `drizzle/meta/0000_snapshot.json`
- `drizzle/meta/0001_snapshot.json`
- `drizzle/meta/_journal.json`
- `package-lock.json`
- `package.json`
- `playwright.config.ts`
- `scripts/create-admin.ts`
- `src/config/env.ts`
- `src/db/client.ts`
- `src/db/schema/auth.ts`
- `src/db/schema/index.ts`
- `src/layouts/AdminLayout.astro`
- `src/middleware.ts`
- `src/pages/admin/index.astro`
- `src/pages/admin/login.astro`
- `src/pages/api/auth/[...all].ts`
- `src/server/auth/config.ts`
- `src/server/auth/guards.ts`
- `src/server/auth/password.ts`
- `src/server/auth/session-policy.ts`
- `src/server/auth/session.ts`
- `tests/e2e/admin-auth.spec.ts`
- `tests/support/admin-account.ts`
- `tsconfig.json`

### Change Log

- 2026-06-20: Implemented Story 1.1 protected admin login/session foundation, added DB/auth/middleware/admin smoke routes, added E2E coverage, and moved story to review.
- 2026-06-20: Addressed all code review patch findings and moved story to done.
