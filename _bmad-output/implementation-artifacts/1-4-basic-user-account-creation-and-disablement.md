---
baseline_commit: NO_VCS
---

# Story 1.4: Basic User Account Creation and Disablement

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin,  
I want to create and disable internal user accounts,  
so that PSB can control who has access to the Admin Website.

## Acceptance Criteria

1. Given an authenticated Admin, when they open User Management, then they can see a list of internal accounts with name/email, role, active/disabled state and last updated metadata, and the page is unavailable to Editor and Sales roles.
2. Given an authenticated Admin, when they create a user with valid name, email and role, then the account is created as an internal admin user, and the user appears in the account list with the selected role and active state.
3. Given the submitted email is already used, when Admin saves the new account form, then the form shows a field-level email error, and no partial duplicate account is created.
4. Given an authenticated Admin, when they disable an existing account, then the account can no longer sign in, and the action requires confirmation naming the account being disabled.
5. Given an Editor or Sales user, when they attempt to open User Management by direct URL, then access is denied safely, and no user list or account details are leaked.

## Tasks / Subtasks

- [x] Add Better Auth-compatible account disablement support (AC: 1, 4)
  - [x] Update `src/server/auth/config.ts` to enable the Better Auth Admin plugin in a way that preserves the existing `admin`, `editor`, and `sales` role model.
  - [x] Configure the plugin so only `admin` has admin-plugin user permissions; `editor` and `sales` must not be able to create, list, ban, update, delete, impersonate, or revoke user sessions through Better Auth admin endpoints.
  - [x] Preserve `emailAndPassword.disableSignUp = true`; public self-signup must remain unavailable.
  - [x] Add plugin-backed disablement fields to `src/db/schema/auth.ts`: `user.banned`, `user.banReason`, `user.banExpires`; add `session.impersonatedBy` only if required by the plugin schema/migration.
  - [x] Generate and commit a Drizzle migration under `drizzle/migrations`; do not hand-maintain a separate non-Better-Auth user table.
  - [x] Treat PSB "disabled" as Better Auth `banned = true`, no expiry, with a PSB-specific reason such as `disabled_by_admin`.

- [x] Build the user management server module (AC: 1, 2, 3, 4, 5)
  - [x] Add `src/server/users/queries.ts` to return a list read model with `id`, `name`, `email`, `role`, active/disabled state, `updatedAt`, and safe display labels.
  - [x] Add `src/server/users/schemas.ts` with Zod contracts for account creation and disable confirmation.
  - [x] Add `src/server/users/service.ts` for writes. Services own duplicate-email handling, plugin/API calls or Drizzle transactions, session invalidation expectations, and business guards.
  - [x] Reuse Better Auth Admin plugin APIs where they fit (`auth.api.createUser`, `auth.api.banUser`) instead of reimplementing password/account/session behavior from scratch.
  - [x] If a direct Drizzle fallback is needed, mirror the existing `scripts/create-admin.ts` and `tests/support/admin-account.ts` credential pattern exactly: insert `user`, insert/update `account` with `providerId = "credential"`, hash with `hashInternalPassword`, and keep the write transactional.
  - [x] Normalize emails to lowercase before uniqueness checks and persistence.
  - [x] Map duplicate email failures to a field-level `email` error and ensure no partial `user` or `account` row survives.
  - [x] Block disabling the currently signed-in Admin account. Full last-active-admin role/downgrade behavior belongs to Story 1.5, but self-disable must not be possible in Story 1.4.

- [x] Add Astro Actions for user mutations (AC: 2, 3, 4, 5)
  - [x] Create `src/actions/users.ts` and `src/actions/index.ts` if they do not exist; export the actions through the required `server` object.
  - [x] Implement `users.createUser` with `accept: "form"`, Zod validation, and a server-side `requireRole(ADMIN_ONLY_ROLES, context.request.headers)` check before any write.
  - [x] Implement `users.disableUser` with `accept: "form"`, Zod validation, server-side Admin-only check, and a confirmation value that must match the account being disabled.
  - [x] Do not rely on hidden inputs or UI hiding for authorization; actions must fail safely for Editor/Sales/direct calls.
  - [x] Use structured action errors/results that the Astro page can render beside the relevant field. If adding `src/server/shared/action-result.ts`, keep it tiny and aligned with the architecture standard (`fieldErrors`, `formError`, `retryable`, affected id).

- [x] Replace the `/admin/users` placeholder with the real User Management surface (AC: 1, 2, 3, 4, 5)
  - [x] Update `src/pages/admin/users.astro`; keep `export const prerender = false`, `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)`, and `AdminShell`.
  - [x] Load the user list through `src/server/users/queries.ts`; `.astro` pages and components must not import `db` directly.
  - [x] Add components under `src/components/admin/users/` for the account list/table, create-account form, role badge/scope helper, status badge, and disable confirmation UI.
  - [x] Show name/email, role, active/disabled state, and last updated metadata for every listed account.
  - [x] Render an empty state with an Admin-visible create action if no users are returned.
  - [x] Add a "Tạo tài khoản" form with name, email, role, and temporary password. The password field is required because the current product uses email/password login and there is no invite/reset-password flow in MVP-1.
  - [x] Explain the access scope of the selected role in the form, using the existing Admin/Editor/Sales permission model.
  - [x] On successful create, show the new account in the list with the selected role and active state. Do not display the temporary password after save.
  - [x] On duplicate email, keep entered values except password and render a field-level email error.
  - [x] Disable action must require explicit confirmation naming the account, use danger-button styling, and state the consequence that the user can no longer sign in.

- [x] Preserve existing auth, route, and UI behavior (AC: 1, 4, 5)
  - [x] Keep `/admin/users` registered as Admin-only in `src/server/auth/permissions.ts`; do not open it to Editor/Sales.
  - [x] Do not weaken `src/middleware.ts`, `requireUser`, `requireRole`, no-permission redirects, logout handling, no-store headers, or fail-closed unknown `/admin` route behavior.
  - [x] Ensure disabled users cannot create a new session and cannot keep using old admin sessions. Better Auth Admin plugin ban behavior should reject future session creation and delete existing sessions; tests must prove the outcome.
  - [x] Do not add React, TanStack Query, React Hook Form, or a new UI library unless implementation discovers a real stateful need. Server-rendered Astro forms are sufficient for this story.
  - [x] Keep public routes, public assets, and Better Auth base auth endpoints functioning.

- [x] Add focused verification coverage (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-users.spec.ts` with non-DB coverage for validation/schema/error mapping where possible.
  - [x] Add DB-backed browser coverage for Admin viewing the list, creating an account, duplicate email field-level error, disabling an account with confirmation, and disabled account sign-in denial.
  - [x] Cover Editor and Sales direct URL attempts to `/admin/users`; assert they do not see user list content, account emails, create form, or disable controls.
  - [x] Update `tests/support/admin-account.ts` to include new auth schema fields with safe defaults when test users are inserted/upserted.
  - [x] Run `npm run check`, `npm run build`, the new users E2E spec, existing auth/admin-shell/dashboard specs, and the full Playwright suite when local env permits.
  - [x] If a live test Postgres database is unavailable locally, document exactly which DB-backed flows skipped and the env vars required to run them.

### Review Findings

- [x] [Review][Patch] Better Auth set-role permission exposes out-of-scope role changes before Story 1.5 [src/server/auth/config.ts:20]
- [x] [Review][Patch] Disable confirmation validation errors are dropped before the form can render feedback [src/pages/admin/users.astro:17]
- [x] [Review][Patch] Already-disabled accounts can skip session revocation on repeat disable attempts [src/server/users/service.ts:142]
- [x] [Review][Patch] Required create-login, self-disable, and existing-session invalidation coverage is missing [tests/e2e/admin-users.spec.ts:167]
- [x] [Review][Patch] Disable form does not state that disabled users can no longer sign in [src/components/admin/users/DisableUserForm.astro:33]
- [x] [Review][Patch] Role-scope helper does not update when the selected role changes [src/components/admin/users/CreateUserForm.astro:121]
- [x] [Review][Patch] Role validation errors are not associated with the role select [src/components/admin/users/CreateUserForm.astro:132]
- [x] [Review][Patch] Create-user email schema can accept addresses rejected later by Better Auth [src/server/users/schemas.ts:5]

## Dev Notes

### Current Repository State

- Story 1.3 is complete and marked `done`. The admin app now has protected login/session access, fail-closed route permissions, Admin/Editor/Sales nav shaping, a real role-aware dashboard, and DB-backed Playwright auth/role patterns.
- There is no Git repository in this workspace. Use story files, sprint status, current code, and local package state as the baseline.
- `src/pages/admin/users.astro` is currently only an Admin-only placeholder. It already calls `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)` and renders inside `AdminShell`; Story 1.4 should replace the placeholder content without changing the route.
- `src/server/auth/permissions.ts` already lists `/admin/users` as `ADMIN_ONLY_ROLES`. Editor/Sales direct URL denial is mostly established by middleware, but the page and actions must keep their own server-side Admin checks.
- `src/server/auth/config.ts` currently uses Better Auth with Drizzle/Postgres, `emailAndPassword.enabled = true`, `disableSignUp = true`, and a custom `role` additional field defaulting to `editor`.
- `src/db/schema/auth.ts` currently has Better Auth `user`, `session`, `account`, and `verification` tables. `user.role` exists with a check constraint for `admin`, `editor`, `sales`. There is no disabled/banned field yet.
- `scripts/create-admin.ts` and `tests/support/admin-account.ts` are the current known-good pattern for creating credential users directly with Drizzle and `hashInternalPassword`.
- No `src/actions` directory exists yet. This story likely introduces the first Astro Actions module.
- Installed packages do not include React, `@astrojs/react`, React Hook Form, or TanStack Query. Keep forms Astro-first unless there is a concrete interaction need.

### Story-Specific Product Contract

Use this contract unless source artifacts change:

| Capability | Story 1.4 behavior |
|---|---|
| User list | Admin can see internal accounts with name/email, role, active/disabled state, and last updated metadata. |
| Create account | Admin can create an internal email/password account with name, email, role, and temporary password. |
| Duplicate email | Save is blocked, the email field shows an error, and no partial duplicate row remains. |
| Disable account | Admin can disable another account only after confirmation naming the account. Disabled users cannot sign in or keep using old sessions. |
| Editor/Sales access | `/admin/users` and user actions are unavailable and must not leak names, emails, or account details. |

Implementation assumption: the UX flow names only name/email/role, but Better Auth email/password account creation requires a password and no invite/reset-password flow exists yet. Use an Admin-entered temporary password for MVP-1. Do not email it or display it after save.

### Better Auth Admin Plugin Guidance

- Preferred path: enable the Better Auth Admin plugin and reuse its user-management behavior instead of reimplementing ban/session semantics.
- The plugin supports admin user creation, listing, role management, ban/unban, session revocation, and related admin operations. In this story, use only the minimum required create/list/ban behavior.
- The plugin's schema adds `role`, `banned`, `banReason`, `banExpires` on `user`, and `impersonatedBy` on `session`. The repo already has `user.role`, so do not create a second role concept. Preserve the existing `admin`/`editor`/`sales` column and check constraint.
- Configure plugin role permissions explicitly. Better Auth's default non-admin role is `user`, but PSB uses `editor` and `sales`; both must have no Better Auth admin user permissions.
- Use a minimum-access plugin role map. Local package exports support `admin` from `better-auth/plugins`, `createAccessControl` from `better-auth/plugins/access`, and `defaultStatements` from `better-auth/plugins/admin/access`. Suggested shape:

```ts
const ac = createAccessControl(defaultStatements);
const userManager = ac.newRole({
  user: ["create", "list", "set-role", "ban"],
  session: [],
});
const noUserManagement = ac.newRole({ user: [], session: [] });

admin({
  defaultRole: DEFAULT_INTERNAL_ROLE,
  adminRoles: ["admin"],
  roles: {
    admin: userManager,
    editor: noUserManagement,
    sales: noUserManagement,
  },
  bannedUserMessage: "Tài khoản này đã bị vô hiệu hóa.",
});
```

- Do not grant plugin permissions for `delete`, `impersonate`, `update`, `set-email`, or session revoke in Story 1.4 unless the implementation proves they are required for the accepted scope.
- Keep `banned = true` as the persisted disabled state. The UI may say "Vô hiệu hóa", but persistence should use Better Auth's ban fields.
- Better Auth `banUser` rejects self-ban and deletes user sessions. Keep a server-side self-disable guard in PSB service/action code too, so the UI receives a clear local error.

### Architecture Requirements

- User Management page remains `src/pages/admin/users.astro`.
- User UI components belong under `src/components/admin/users`.
- User read/write logic belongs under `src/server/users` with `queries.ts`, `schemas.ts`, and `service.ts`.
- User mutations belong in `src/actions/users.ts` and must be exported from `src/actions/index.ts`.
- Drizzle schema changes stay under `src/db/schema/auth.ts`; migrations stay under `drizzle/migrations`.
- Existing Better Auth tables already use Better Auth camelCase columns such as `emailVerified`, `createdAt`, and `updatedAt`; keep the new Better Auth plugin columns compatible with that auth-table style instead of forcing snake_case only for auth internals.
- Pages/components must not call Drizzle directly. Astro page loads read models; actions call services; services call Drizzle/Better Auth.
- Do not add REST endpoints for user creation/disablement. Better Auth remains under `src/pages/api/auth/[...all].ts`; Astro Actions handle admin form mutations.
- Do not introduce a separate User/Profile domain table for MVP-1. Better Auth `user` is the internal account source of truth.
- Maintain authenticated admin responses as `Cache-Control: no-store` through existing middleware.

### UX and Accessibility Requirements

- Follow the existing admin design language: quiet internal-tool surface, dense but organized list, clear table rows, visible focus, honey focus accents, no marketing/hero layout.
- Use the design tokens/patterns from `DESIGN.md`: `data-table`, `form-field`, `status-badge`, `button-primary`, `button-secondary`, and `button-danger`.
- Every form field must have a label. Field-level errors must be associated with inputs using accessible text/`aria-describedby`.
- Role select must include only `admin`, `editor`, and `sales`, with Vietnamese labels matching existing role labels.
- Status must not rely on color alone. Display text such as `Đang hoạt động` and `Đã vô hiệu hóa`.
- Disable controls must be keyboard reachable, use visible focus, and state the account name/email and consequence before submission.
- On screens below 768px, the list may stack, but name/email, role, status, updated time, and available actions must remain readable without overlap.

### Previous Story Intelligence

- Story 1.2 established `src/server/auth/permissions.ts` as the canonical route-role map and fixed fail-closed unknown admin routes. Do not bypass this with new unregistered admin routes.
- Story 1.3 hardened dashboard links by validating same-origin/admin-route destinations. User Management should avoid rendering action URLs that are not role-approved or registered.
- Current DB-backed E2E flows skip locally when Postgres/test credentials are absent, but CI enforces required env. Keep the same skip/guard style.
- Bootstrap/test helpers require distinct role emails. Reuse and extend `tests/support/admin-account.ts` rather than creating separate fixture logic.
- Existing admin HTML must remain `no-store`; do not cache account lists.

### Expected File Changes

Likely updates:

- `src/server/auth/config.ts`
- `src/server/auth/session.ts` only if additional disabled-session guarding is needed beyond the Better Auth plugin hook
- `src/db/schema/auth.ts`
- `src/pages/admin/users.astro`
- `tests/support/admin-account.ts`
- `drizzle/migrations/*`

Likely new files:

- `src/actions/index.ts`
- `src/actions/users.ts`
- `src/server/users/queries.ts`
- `src/server/users/schemas.ts`
- `src/server/users/service.ts`
- `src/server/users/users.types.ts`
- `src/components/admin/users/UserAccountList.astro`
- `src/components/admin/users/CreateUserForm.astro`
- `src/components/admin/users/UserRoleBadge.astro`
- `src/components/admin/users/UserStatusBadge.astro`
- `src/components/admin/users/DisableUserForm.astro`
- `tests/e2e/admin-users.spec.ts`

Avoid unless truly needed:

- New user/profile tables outside Better Auth
- New REST endpoints for admin user actions
- React/TanStack/RHF dependencies
- Delete user, unban/reactivate user, detailed profile edit, role-update screen, audit log, impersonation UI, or invitation email flow

### Out of Scope

- Updating an existing user's role after creation; Story 1.5 owns role assignment and permission refresh behavior.
- Last-active-admin downgrade/role-change rules beyond self-disable prevention; Story 1.5 owns the full role refresh/last-admin surface.
- Detailed user profile management and user audit; Epic 7 Story 7.7 owns full user management.
- Password reset, email invitation, MFA/SSO, impersonation, account deletion, unban/reactivation UI, and detailed permissions.
- Any public website change.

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

- Better Auth Admin plugin provides create/list/ban/unban and other administrative user operations; it must be added to auth config and requires DB schema/migration fields. Source: https://better-auth.com/docs/plugins/admin
- Better Auth Admin plugin `createUser` accepts email, password, name, role, and optional data; use the server API from admin-only actions instead of public signup. Source: https://better-auth.com/docs/plugins/admin#create-user
- Better Auth Admin plugin schema uses `banned`, `banReason`, and `banExpires` for disabled/banned users, plus `impersonatedBy` on sessions. Source: https://better-auth.com/docs/plugins/admin#schema
- Astro Actions must be exported from the `server` object in `src/actions/index.ts`, support Zod input validation, and can be called from HTML form actions. Source: https://docs.astro.build/en/guides/actions/
- Drizzle transactions commit all writes together or roll back as one logical unit; use this when direct user/account writes are required. Source: https://orm.drizzle.team/docs/transactions
- Drizzle insert/update APIs support PostgreSQL `returning()`; use this for affected ids/readbacks instead of re-querying when convenient. Sources: https://orm.drizzle.team/docs/insert and https://orm.drizzle.team/docs/update

### Testing Requirements

- `npm run check` must pass.
- `npm run build` must pass.
- Run `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line`.
- Run existing auth, admin-shell, and dashboard specs after user-management changes.
- Run the full Playwright suite if local runtime permits.
- If DB-backed browser flows skip locally, record the skipped flows and required env vars in the Dev Agent Record: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Tests must prove:
  - Admin can view user list metadata.
  - Admin can create a user with role and temporary password.
  - Duplicate email creates a field-level email error and no duplicate/partial account.
  - Admin cannot disable self.
  - Admin can disable another account after confirmation.
  - Disabled account cannot sign in and existing sessions are not usable.
  - Editor/Sales cannot access `/admin/users` or action results and do not see account data.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 1.4: Basic User Account Creation and Disablement`
- Cross-story role behavior: `_bmad-output/planning-artifacts/epics.md#Story 1.5: Role Assignment and Permission Refresh Behavior`
- PRD role-permission matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD user management: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.13 User and Permission Management`
- PRD success metric: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#7. Success Metrics`
- Architecture auth/security: `_bmad-output/planning-artifacts/architecture.md#Authentication & Security`
- Architecture actions/services: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture boundaries and mapping: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries` and `#Requirements to Structure Mapping`
- UX IA and role behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture` and `#Role and Permission Behavior`
- UX user creation flow: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 5 - Admin tạo tài khoản cho người dùng mới`
- UX design tokens/components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous implementation context: `_bmad-output/implementation-artifacts/1-3-dashboard-operational-overview-and-quick-actions.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, current repository inspection, Story 1.3 completion/review findings, installed package inspection, local Better Auth package inspection, and official Better Auth/Astro/Drizzle docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- RED: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` failed before implementation because `src/server/users/schemas` did not exist.
- Migration: `$env:DATABASE_URL='postgres://user:pass@localhost:5432/psb'; npm run db:generate -- --name add_user_disablement` generated `drizzle/0003_add_user_disablement.sql` and `drizzle/meta/0003_snapshot.json`.
- GREEN: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 4 non-DB model tests and 3 DB-backed browser flows skipped locally.
- Validation: `npm run check` passed with 0 errors, warnings, and hints.
- Validation: `npm run build` passed.
- Validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Validation: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Validation: `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts --workers=1 --reporter=line` passed with 6 tests and 4 DB-backed flows skipped locally.
- Regression: `npm run test:e2e -- --workers=1 --reporter=line` passed with 14 tests and 15 DB-backed flows skipped locally.
- Schema guard: `$env:DATABASE_URL='postgres://user:pass@localhost:5432/psb'; npm run db:generate -- --name verify_no_changes` reported no schema changes.
- Review patch validation: `npm run check` passed with 0 errors, warnings, and hints.
- Review patch validation: `npm run build` passed.
- Review patch validation: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 4 non-DB model tests and 3 DB-backed browser flows skipped locally.
- Review patch validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Review patch validation: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Review patch validation: `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts --workers=1 --reporter=line` passed with 6 tests and 4 DB-backed flows skipped locally.
- Review patch regression: `npm run test:e2e -- --workers=1 --reporter=line` passed with 14 tests and 15 DB-backed flows skipped locally.

### Completion Notes List

- Enabled Better Auth Admin plugin with a minimum-access role map so only `admin` can create/list/ban users through Better Auth admin endpoints; Editor/Sales have no Better Auth admin user permissions.
- Review patch removed public `set-role` permission for Story 1.4 while keeping role assignment inside the already Admin-guarded server-side create action.
- Added Better Auth-compatible disablement columns (`banned`, `banReason`, `banExpires`) and `session.impersonatedBy`, plus a generated Drizzle migration.
- Replaced `/admin/users` placeholder with a server-rendered User Management page inside the existing `AdminShell` and Admin-only route guard.
- Added `src/server/users` read model, Zod schemas, and write services for create/duplicate-email/disable flows.
- Added Astro Actions for `users.createUser` and `users.disableUser`, both guarded server-side by `requireRole(ADMIN_ONLY_ROLES, ...)`.
- Added account list, create form, role/status badges, and inline disable confirmation components without new frontend dependencies.
- Added user-management Playwright coverage for route permissions, schema normalization, disable confirmation, list item mapping, and DB-backed create/duplicate/disable/direct-deny flows.
- Review patch added create-login, self-disable, and existing-session invalidation coverage to the DB-backed user-management flow.
- Local DB-backed browser flows skipped because the required Postgres/auth test env vars were not configured: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.

### File List

- `drizzle/0003_add_user_disablement.sql`
- `drizzle/meta/_journal.json`
- `drizzle/meta/0003_snapshot.json`
- `src/actions/index.ts`
- `src/actions/users.ts`
- `src/components/admin/users/CreateUserForm.astro`
- `src/components/admin/users/DisableUserForm.astro`
- `src/components/admin/users/UserAccountList.astro`
- `src/components/admin/users/UserRoleBadge.astro`
- `src/components/admin/users/UserStatusBadge.astro`
- `src/db/schema/auth.ts`
- `src/pages/admin/login.astro`
- `src/pages/admin/users.astro`
- `src/server/auth/config.ts`
- `src/server/users/queries.ts`
- `src/server/users/schemas.ts`
- `src/server/users/service.ts`
- `src/server/users/users.types.ts`
- `tests/e2e/admin-users.spec.ts`
- `tests/support/admin-account.ts`

## Change Log

- 2026-06-21: Implemented Story 1.4 basic user account creation and disablement, Better Auth Admin plugin integration, disablement migration, Astro Actions, User Management UI, and user-management tests; moved story to review.
- 2026-06-21: Applied code review patches, reran validation/regression tests, and moved story to done.
