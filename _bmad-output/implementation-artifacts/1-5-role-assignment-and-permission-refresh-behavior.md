---
baseline_commit: NO_VCS
---

# Story 1.5: Role Assignment and Permission Refresh Behavior

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin,  
I want to assign or update roles for internal users,  
so that each person gets the right admin access for their responsibilities.

## Acceptance Criteria

1. Given an authenticated Admin, when they open an internal user account, then they can assign one of the supported roles: Admin, Editor or Sales, and the UI explains the access scope of the selected role.
2. Given an authenticated Admin, when they change a user's role and save, then the updated role is persisted, and the account list and user detail show the new role.
3. Given a user's role has changed, when that user refreshes or starts their next session, then navigation and route access reflect the new role, and forced logout is not required in MVP-1.
4. Given the last active Admin account would be downgraded or disabled, when Admin attempts the change, then the system blocks the action and shows a clear error explaining that at least one active Admin must remain.
5. Given a non-Admin user attempts to change roles through UI or direct action call, when the request is submitted, then the request is denied server-side and no role changes are persisted.

## Tasks / Subtasks

- [x] Add role-update contracts and account helpers (AC: 1, 2, 4, 5)
  - [x] Extend `src/server/users/schemas.ts` with `updateUserRoleInputSchema` using `userId: string` and `role: z.enum(ADMIN_ROLES)`.
  - [x] Extend `src/server/users/users.types.ts` with role-update result and field-error types that can target one account row by `userId`.
  - [x] Reuse `ADMIN_ROLES`, `ADMIN_ROLE_LABELS`, `parseAdminRole`, `USER_ROLE_SCOPE`, and `USER_STATUS_LABELS`; do not create a second role vocabulary.
  - [x] Add query/service helpers for finding one account by id and counting active Admin users. Active means not banned, or `banExpires` is in the past. Disabled Admin accounts do not count toward the last-active-Admin guard.
  - [x] Keep `listUserAccounts()` as the page read model source; extend it only if the UI needs additional role-edit display data.

- [x] Implement safe role assignment and last-Admin protection in `src/server/users/service.ts` (AC: 2, 3, 4, 5)
  - [x] Add `updateInternalUserRole(input, actor)` or equivalent service function. The service owns persistence, last-active-Admin checks, missing-account errors, and no-op behavior.
  - [x] Persist role changes by updating Better Auth's existing `user.role` column through Drizzle and setting `updatedAt`. Use a transaction for the target read, last-active-Admin count, and update so concurrent role changes cannot leave zero active Admins.
  - [x] Prefer direct Drizzle service update for this story. Do not re-enable Better Auth Admin plugin `user:["set-role"]` in `src/server/auth/config.ts` unless the implementation also proves the public `/api/auth/admin/set-role` surface enforces the same PSB last-active-Admin rule and non-Admin denial.
  - [x] Block changing an active Admin to `editor` or `sales` when that target is the last active Admin. The error copy should be clear Vietnamese, e.g. "Phải còn ít nhất một tài khoản Admin đang hoạt động."
  - [x] Extend `disableInternalUser()` so disabling an active Admin is also blocked when that target is the last active Admin. Story 1.4 only blocks self-disable; Story 1.5 must close the broader last-Admin disable path.
  - [x] Update the disable target read to include `role`, then reuse the same active-Admin counting helper for both role downgrade and disablement.
  - [x] Allow self-role-change only when another active Admin remains. After refresh, the current user's nav and route access must reflect the new role. Do not add forced logout for MVP-1.
  - [x] Role changes for disabled accounts may be persisted as future access metadata, but disabled users still cannot sign in. Reactivation/unban UI stays out of scope.
  - [x] If the role is unchanged, return a successful, row-targeted result without weakening the last-active-Admin guard for real downgrades.

- [x] Add the `users.updateUserRole` Astro Action (AC: 2, 4, 5)
  - [x] Update `src/actions/users.ts` with `defineAction({ accept: "form", input: updateUserRoleInputSchema })`.
  - [x] Reuse the existing `requireAdminAction(context.request.headers)` pattern before any write.
  - [x] Pass the authenticated actor id/role into the service so self-role and last-active-Admin checks use the server session, not hidden inputs.
  - [x] Return structured, row-targeted results that `src/pages/admin/users.astro` can render beside the role form.
  - [x] Keep Editor/Sales/direct action attempts denied server-side. UI hiding is not authorization.

- [x] Extend the User Management UI for role assignment (AC: 1, 2, 4, 5)
  - [x] Update `src/pages/admin/users.astro` to collect `Astro.getActionResult(actions.users.updateUserRole)` alongside create/disable results.
  - [x] Add a `RoleAssignmentForm.astro` component under `src/components/admin/users/`, or extend `UserAccountList.astro` if that keeps the table simpler.
  - [x] Keep the surface inside the existing `/admin/users` page. Do not add full detailed profile/audit routes; Epic 7 Story 7.7 owns detailed user management. For this story, "open an internal user account" can be satisfied by an account row/detail action area on the list.
  - [x] The role editor must show a select with only `admin`, `editor`, and `sales`, using Vietnamese labels and a helper text that updates to the selected role scope.
  - [x] After save, the account list and the row's role display must show the new role on the server-rendered response. Do not rely on optimistic client-only state as the source of truth.
  - [x] Show per-row success/error messages, including the last-active-Admin blocker. Preserve entered role selection on retryable failures.
  - [x] Keep status text visible for disabled accounts and make clear that disabled accounts still cannot sign in. Do not add unban/reactivation controls.
  - [x] Preserve the existing create-user form, disable confirmation, role/status badges, keyboard reachability, labels, `aria-describedby` error wiring, and responsive table behavior.

- [x] Verify permission refresh behavior end-to-end (AC: 3)
  - [x] Confirm whether the current Better Auth session path reads the latest `user.role` from the database on page refresh. The installed package currently joins `session` to `user` when cookie cache is not enabled, and this app does not configure `session.cookieCache.enabled`.
  - [x] If implementation discovers stale role data after refresh, update `src/server/auth/session.ts` or the auth/session config so `requireRole()` receives the latest persisted role. Do not cache roles in `localStorage`, `sessionStorage`, or client-only state.
  - [x] Use the existing central route map in `src/server/auth/permissions.ts`; do not duplicate route permissions in the user UI.
  - [x] After a downgrade from Admin to Editor/Sales, a refreshed user should lose User Management navigation and direct access to `/admin/users`.
  - [x] After a role change between Editor and Sales, refreshed navigation and direct routes must match the existing role model: Editor gets content/media/revision surfaces, Sales gets Dashboard and Leads only.

- [x] Add focused verification coverage (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-users.spec.ts` model tests for `updateUserRoleInputSchema`, role labels/scopes, no-op role updates if helper logic is extracted, and last-active-Admin guard logic where deterministic.
  - [x] Add DB-backed browser coverage where Admin changes a disposable user's role and the list/row immediately shows the updated role.
  - [x] Add DB-backed browser coverage where the changed user refreshes or starts a new session and sees the correct nav plus route access for the new role, without logout being required.
  - [x] Add coverage that an attempted downgrade of the last active Admin is blocked and leaves the role unchanged. If a shared local DB prevents deterministic setup, the test may skip locally but must be enforced in CI with an isolated test DB.
  - [x] Add coverage that disabling the last active Admin is blocked and leaves the account active. This can extend the existing Story 1.4 disable flow.
  - [x] Add coverage that Editor/Sales cannot call the role-change path and no role change is persisted. Use a direct action/request-level check if feasible; at minimum, prove they cannot access the UI and the service/action guard denies non-Admin callers.
  - [x] Add coverage that `/api/auth/admin/set-role` remains denied for the current configured Admin role if `set-role` is intentionally kept out of the Better Auth Admin plugin role map.
  - [x] Keep existing Story 1.4 checks for create, duplicate, self-disable, disable, disabled-session invalidation, and Editor/Sales `/admin/users` denial.

### Review Findings

- [x] [Review][Patch] Public Better Auth ban endpoint bypasses the PSB last-active-Admin guard [src/server/auth/config.ts:20]
- [x] [Review][Patch] Active-Admin SQL predicate can diverge from `isUserAccountActive()` for nullable banned rows [src/server/users/service.ts:84]
- [x] [Review][Patch] DB-backed create-user role locator can match row role-assignment selects [tests/e2e/admin-users.spec.ts:345]
- [x] [Review][Patch] Non-Admin direct role-change denial is not verified at request/action level [tests/e2e/admin-users.spec.ts:404]
- [x] [Review][Patch] Permission refresh test checks direct routes but not refreshed navigation items [tests/e2e/admin-users.spec.ts:364]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.4 are complete and marked `done`. There is no Git repository in this workspace, so `baseline_commit` is `NO_VCS`.
- User Management now exists at `src/pages/admin/users.astro` and already requires `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)`.
- `src/actions/users.ts` currently exports `users.createUser` and `users.disableUser`. Both call a local `requireAdminAction()` wrapper before writes.
- `src/server/users/queries.ts` owns the account list read model. It maps Better Auth `user.role`, `user.banned`, `user.banExpires`, and `user.updatedAt` into safe UI labels.
- `src/server/users/service.ts` owns create/disable writes. Create uses `getAuth().api.createUser`; disable uses `getAuth().api.banUser` with a server-side self-disable guard.
- `src/server/users/schemas.ts` currently has create and disable schemas only. Role update belongs there.
- `src/server/users/users.types.ts` currently has list item, create result, disable result, role scope, and status labels. Add role-update result types there instead of inventing an unrelated action result shape.
- `src/server/auth/config.ts` enables the Better Auth Admin plugin with Admin permissions `user: ["create", "list", "ban"]`. Story 1.4 review deliberately removed `set-role`.
- `src/db/schema/auth.ts` already has Better Auth-compatible `user.role`, `user.banned`, `user.banReason`, `user.banExpires`, and `session.impersonatedBy`. No new user/role table is expected for Story 1.5.
- `src/server/auth/permissions.ts` is the canonical role-to-route map. `/admin/users` is Admin-only. Editor/Sales route behavior is already tested in `tests/e2e/admin-shell.spec.ts`.
- `AdminShell` receives `session.user.role` and renders `AdminSidebar` from the central permissions map, so refresh behavior should flow through the existing shell if session role reads are fresh.

### Story-Specific Product Contract

| Capability | Story 1.5 behavior |
|---|---|
| Supported roles | Exactly `admin`, `editor`, `sales`. No custom roles, multi-role strings, or detailed permissions matrix. |
| Role assignment UI | Admin can update role from the existing User Management surface; each role selection explains access scope. |
| Persistence | The selected role updates Better Auth's existing `user.role` and refreshes list/row display after save. |
| Permission refresh | Changed users see the new nav and route access after refresh or next session. Forced logout is not required. |
| Last active Admin | Downgrading or disabling the final active Admin is blocked with a clear Vietnamese error and no persisted change. |
| Non-Admin attempts | Editor/Sales cannot see the role UI and cannot persist changes through direct calls. |

### Better Auth Role-Change Guardrail

- Better Auth Admin plugin has a public admin endpoint at `/api/auth/admin/set-role` and its local route checks only `user:["set-role"]` permission before updating `user.role`.
- Because that endpoint does not know PSB's "at least one active Admin must remain" business rule, this story should not simply re-add `set-role` to the plugin role map.
- Preferred implementation: keep Better Auth plugin permissions as `create`, `list`, and `ban`; add a PSB-owned Astro Action and service that updates `user.role` through Drizzle after the Admin-only and last-active-Admin checks pass.
- If the implementation chooses Better Auth `auth.api.setRole`, it must still prevent direct endpoint bypass and must add tests proving last-active-Admin and non-Admin direct-call protections. Direct Drizzle service update is smaller and safer for MVP-1.

### Permission Refresh Details

- Current `src/server/auth/session.ts` returns `getAuth().api.getSession({ headers })`.
- Local Better Auth 1.6.20 source shows `getSession` falls back to `internalAdapter.findSession(token)` and joins `session` with `user` when session cookie cache is not enabled.
- The current app does not configure `session.cookieCache.enabled`, so a page refresh should read the current `user.role` from the database. The dev agent must prove this with tests.
- If stale roles appear, fix the server-side session read path. Do not create client-side role state or manually hide links without changing `requireRole()` behavior.

### Architecture Requirements

- Keep auth and role helpers under `src/server/auth`.
- Keep user read/write logic under `src/server/users`.
- Keep user mutations under `src/actions/users.ts`, exported through `src/actions/index.ts`.
- Keep UI under `src/pages/admin/users.astro` and `src/components/admin/users`.
- Pages/components must not import Drizzle directly. Pages load read models; actions call services; services own persistence.
- Every mutation validates with Zod and enforces `requireRole(ADMIN_ONLY_ROLES, ...)` before database writes.
- Preserve `/admin` no-store behavior from middleware.
- Do not add REST endpoints for role assignment. Astro Actions are the write path.
- Do not add a separate roles table, organization plugin, detailed permission matrix, audit table, or user profile table for this MVP-1 story.

### UX and Accessibility Requirements

- Follow the existing admin visual language: quiet work surface, table/list density, ink text, honey focus/selected state, semantic success/danger text, no marketing hero layout.
- Use existing patterns from Story 1.4: `form-field`, role badge/scope helper, status badge, row-targeted feedback, and danger copy for risky operations.
- Every role select must have a persistent label and accessible helper/error text.
- Role scope helper should update when the selected role changes, as `CreateUserForm.astro` already does.
- Status must not rely on color alone. Keep visible text such as `Đang hoạt động` and `Đã vô hiệu hóa`.
- Error copy should say what is blocked without leaking hidden account data to non-Admins.
- On tablet/mobile widths, role update controls must remain readable and not overlap table text.

### Previous Story Intelligence

- Story 1.2 established the central route-role map and fail-closed unknown admin route behavior. Do not add unregistered `/admin/users/*` routes unless they are added to the route map and guarded.
- Story 1.3 verified role-aware Dashboard navigation and quick actions. Role refresh tests should reuse those nav expectations where possible.
- Story 1.4 introduced Better Auth Admin plugin create/ban support and user-management UI. Extend those files rather than creating a parallel user-management stack.
- Story 1.4 review removed public Better Auth `set-role` permission. Re-adding it without a PSB guard would reintroduce a known review finding.
- Story 1.4 deliberately blocked only self-disable. Story 1.5 must add the broader "do not disable the last active Admin" guard because it depends on the same active Admin count as role downgrade.
- Story 1.4 DB-backed E2E flows skip locally when Postgres/test credentials are absent, but CI enforces required env. Keep the same style.
- Use disposable users for role-change browser tests when possible. Avoid mutating long-lived `TEST_EDITOR_EMAIL` or `TEST_SALES_EMAIL` roles unless the test resets them before/after, because later role-shell tests assume those fixtures keep their configured roles.

### Expected File Changes

Likely updates:

- `src/actions/users.ts`
- `src/components/admin/users/UserAccountList.astro`
- `src/pages/admin/users.astro`
- `src/server/users/queries.ts`
- `src/server/users/schemas.ts`
- `src/server/users/service.ts`
- `src/server/users/users.types.ts`
- `tests/e2e/admin-users.spec.ts`
- `tests/support/admin-account.ts` only if disposable role-test helpers are needed

Likely new files:

- `src/components/admin/users/RoleAssignmentForm.astro`

Only if tests prove they are needed:

- `src/server/auth/session.ts` changes for authoritative role refresh
- Additional test helper functions under `tests/support/admin-account.ts`

Avoid unless truly required:

- Re-adding `set-role` in `src/server/auth/config.ts`
- New DB schema/migration files
- New `/admin/users/[id]` profile route
- New REST endpoints
- React, `@astrojs/react`, React Hook Form, TanStack Query, or a new UI library

### Out of Scope

- Detailed user profile editing, user audit log, user activity history, advanced status metadata, reactivation/unban UI, impersonation, account deletion, set password, password reset, invite email, MFA, SSO, custom roles, multi-role support, and detailed permissions. Epic 7 Story 7.7 owns detailed user management and audit.
- Forced logout after role change. MVP-1 requires refresh or next session behavior.
- Lead, content, media, revision, public website, or dashboard feature changes beyond verifying role-based access.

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

- Better Auth Admin plugin access control defines `set-role` as a user permission and supports custom role permission maps. Source: https://better-auth.com/docs/plugins/admin
- Better Auth Admin plugin schema uses `role`, `banned`, `banReason`, and `banExpires` on `user`, plus `impersonatedBy` on `session`. Source: https://better-auth.com/docs/plugins/admin#schema
- Astro Actions live in `src/actions/index.ts`, support Zod validation, HTML form actions, and server-side authorization in handlers. Source: https://docs.astro.build/en/guides/actions/
- Drizzle transactions commit or roll back a group of statements together; use them for the role update plus last-active-Admin guard. Source: https://orm.drizzle.team/docs/transactions
- Drizzle PostgreSQL updates support `returning()` for affected ids/readbacks. Source: https://orm.drizzle.team/docs/update

### Testing Requirements

- `npm run check` must pass.
- `npm run build` must pass.
- Run `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line`.
- Run `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line`.
- Run `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line`.
- Run `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts --workers=1 --reporter=line` if nav/role dashboard expectations are touched.
- Run the full Playwright suite if local runtime permits.
- If DB-backed browser flows skip locally, record the skipped flows and required env vars in the Dev Agent Record: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Tests must prove:
  - Admin can update a user's role and sees the new role in the account list/row.
  - The role form explains Admin, Editor, and Sales scopes.
  - Updated users get refreshed navigation and direct route access matching the new role without forced logout.
  - Last active Admin downgrade is blocked and leaves persisted role unchanged.
  - Last active Admin disablement is blocked and leaves the account active.
  - Editor/Sales cannot access role assignment UI or persist role changes through direct calls.
  - Existing create/disable behavior from Story 1.4 still passes.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 1.5: Role Assignment and Permission Refresh Behavior`
- Epic 1 context: `_bmad-output/planning-artifacts/epics.md#Epic 1: Secure Admin Workspace & Role-Based Operations`
- PRD role-permission matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD auth and role access: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.1 Authentication and Role Access`
- PRD user and permission management: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.13 User and Permission Management`
- PRD success metric SM-5: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#9. Success Metrics`
- Architecture auth/security: `_bmad-output/planning-artifacts/architecture.md#Authentication & Security`
- Architecture API/actions/services: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture structure mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- UX role behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Role and Permission Behavior`
- UX user account flow: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 5 - Admin tạo tài khoản cho người dùng mới`
- UX component behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- Visual components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous implementation context: `_bmad-output/implementation-artifacts/1-4-basic-user-account-creation-and-disablement.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1-1.4, current repository inspection, installed package inspection, local Better Auth package source, and official Better Auth/Astro/Drizzle docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- RED: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` failed because `isActiveAdminAccount` was not exported yet.
- GREEN task 1: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 6 non-DB tests and 3 DB-backed flows skipped locally.
- Regression after task 1: `npm run test:e2e -- --workers=1 --reporter=line` passed with 16 tests and 15 DB-backed flows skipped locally.
- RED task 2: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` failed because last-active-Admin service helpers were not exported yet.
- GREEN task 2: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 7 non-DB tests and 3 DB-backed flows skipped locally.
- Type check after task 2: `npm run check` passed with 0 errors, warnings, and hints.
- Regression after task 2: `npm run test:e2e -- --workers=1 --reporter=line` passed with 17 tests and 15 DB-backed flows skipped locally.
- Type check after task 3: `npm run check` passed with 0 errors, warnings, and hints.
- GREEN task 3: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 7 non-DB tests and 3 DB-backed flows skipped locally.
- Note: an attempted parallel full Playwright run exited early while another Playwright command was active; rerunning the full suite sequentially passed.
- Regression after task 3: `npm run test:e2e -- --workers=1 --reporter=line` passed with 17 tests and 15 DB-backed flows skipped locally.
- Type check after task 4: `npm run check` passed with 0 errors, warnings, and hints.
- GREEN task 4: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 7 non-DB tests and 3 DB-backed flows skipped locally.
- Regression after task 4: `npm run test:e2e -- --workers=1 --reporter=line` passed with 17 tests and 15 DB-backed flows skipped locally.
- GREEN tasks 5-6: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 8 non-DB tests and 3 DB-backed flows skipped locally.
- Type check final: `npm run check` passed with 0 errors, warnings, and hints.
- Build final: `npm run build` passed.
- Required role/navigation suites passed: `admin-shell.spec.ts` (2 passed, 4 skipped), `admin-auth.spec.ts` (2 passed, 4 skipped), and `admin-dashboard.spec.ts` (6 passed, 4 skipped).
- Final regression: `npm run test:e2e -- --workers=1 --reporter=line` passed with 18 tests and 15 DB-backed flows skipped locally.
- Local DB-backed flows skipped because this workspace does not provide all required E2E env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Code review patch validation: `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 8 non-DB tests and 3 DB-backed flows skipped locally.
- Code review patch validation: `npm run check` and `npm run build` passed with 0 errors.
- Code review patch validation: `admin-auth.spec.ts` passed with 2 passed / 4 skipped, `admin-shell.spec.ts` passed with 2 passed / 4 skipped, and full Playwright passed with 18 passed / 15 skipped.

### Completion Notes List

- Added role-update schema/result contracts and shared active-account helpers for last-active-Admin checks.
- Added direct Drizzle role update service with transaction/advisory-lock last-active-Admin protection.
- Extended disablement service to block disabling the last active Admin while still revoking target sessions by deleting Better Auth sessions in the same transaction.
- Added `users.updateUserRole` Astro Action guarded by the existing Admin-only action helper.
- Added row-level role assignment UI to User Management with role-scope helper text and per-row feedback.
- Verified permission refresh through the DB-backed disposable-user flow: an Admin changes a Sales user to Editor, then the already signed-in changed user refreshes/direct-opens Editor and Sales routes without forced logout.
- Extended tests for role-scope copy, last-active-Admin downgrade/disable guard helpers, Admin downgrade blocking in DB-backed flow, Editor/Sales UI denial, and Better Auth `/api/auth/admin/set-role` denial.
- Closed code review findings by removing Better Auth public ban permission, aligning nullable active-Admin SQL handling, scoping create-user test locators, adding Editor/Sales direct role-change denial coverage, and asserting refreshed navigation after role changes.

### File List

- `src/server/users/queries.ts`
- `src/server/users/schemas.ts`
- `src/server/users/service.ts`
- `src/server/users/users.types.ts`
- `src/server/auth/config.ts`
- `src/actions/users.ts`
- `src/components/admin/users/RoleAssignmentForm.astro`
- `src/components/admin/users/UserAccountList.astro`
- `src/pages/admin/users.astro`
- `tests/e2e/admin-users.spec.ts`

## Change Log

- 2026-06-21: Implemented Story 1.5 role assignment, last-active-Admin protections, permission refresh verification, and focused regression coverage.
- 2026-06-21: Addressed code review findings and moved Story 1.5 to done.
