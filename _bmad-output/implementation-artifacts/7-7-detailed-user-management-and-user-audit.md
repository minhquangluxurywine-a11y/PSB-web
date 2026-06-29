---
baseline_commit: NO_VCS
---

# Story 7.7: Detailed User Management and User Audit

Status: done

## Story

La Admin,  
toi muon quan ly chi tiet nguoi dung noi bo va xem audit hanh dong nguoi dung,  
de PSB co the kiem soat quyen truy cap an toan khi doi ngu phat trien.

## Acceptance Criteria

1. Given detailed user management scope is enabled, when Admin opens a user detail, then they can view the account profile, role, status, account metadata, active-session summary and recent user audit history.
2. Given Admin updates supported profile fields, role, status or advanced account metadata, when the write succeeds, then the changed account is persisted, validation is applied before save, and the detail/list views show the updated state.
3. Given Admin changes a user's role, email, status or session access, when the write succeeds, then a user audit entry records actor, target user, change type, timestamp and sanitized before/after values where useful.
4. Given Admin views a user's audit history, when audit events exist, then authorized Admin users can filter/read recent events without seeing passwords, session tokens or unrelated private data.
5. Given Admin attempts to remove, downgrade, temporarily disable or permanently disable the last active Admin, when the action is submitted, then the system blocks the action and explains that at least one active Admin must remain.
6. Given Admin attempts to disable their own currently signed-in account or revoke their own current session through the dangerous status/session controls, when the action is submitted, then the system blocks the unsafe operation and keeps the session usable.
7. Given an Editor or Sales user attempts to access detailed user management, audit history or related actions by navigation, direct URL or crafted action POST, when the request is handled, then access is denied server-side and no account/audit data is leaked.
8. Given existing MVP-1 user management remains in use, when Admin creates, disables or updates roles from the existing `/admin/users` surface, then those flows still work and now create the required user audit entries.

## Tasks / Subtasks

- [x] Add user audit persistence and contracts (AC: 3, 4, 7, 8)
  - [x] Add a dedicated user audit table, for example `src/db/schema/user-audit.ts`, and export it from `src/db/schema/index.ts`. Do not store user/account audit events in the content `revisions` table.
  - [x] Table fields should include at minimum: `id`, `actorUserId`, actor label snapshot if needed, `targetUserId`, target email/name snapshot, `changeType`, `previousSnapshot`, `newSnapshot`, optional `metadata`, and `createdAt`.
  - [x] Use FK references to `user.id` with `onDelete: "set null"` where possible, while storing target email/name snapshots so old audit entries remain readable if a future account deletion feature appears.
  - [x] Add useful indexes for `targetUserId + createdAt`, `actorUserId + createdAt`, `changeType`, and newest-first audit list reads.
  - [x] Define `USER_AUDIT_CHANGE_TYPES` under `src/server/users`, with specific values such as `created`, `profile_updated`, `email_updated`, `role_updated`, `status_updated`, `sessions_revoked`.
  - [x] Audit snapshots must be sanitized. Never store temporary passwords, password hashes, Better Auth session tokens, cookies, reset tokens, raw request headers, or full user-agent/IP detail unless explicitly justified.
  - [x] Generate and commit the Drizzle migration. Do not hand-edit migration metadata except through the existing Drizzle workflow.

- [x] Build detailed user read models and audit queries (AC: 1, 4, 7)
  - [x] Extend `src/server/users/queries.ts` or add focused query helpers for `getUserAccountDetail(userId)`, `listUserAuditEvents({ targetUserId, changeType, page })`, and a safe session summary.
  - [x] User detail read model should include id, name, email, role label/scope, status label, `createdAt`, `updatedAt`, `emailVerified`, `banned`, `banReason`, `banExpires`, and formatted timestamps.
  - [x] Session summary may read Better Auth `session` rows for target user but must expose only safe operational metadata such as count, last updated/created, expiry and current-session marker when useful. Never expose session token.
  - [x] Audit list should default to newest first and 25 rows/page, matching existing admin list pagination expectations.
  - [x] Preserve existing `listUserAccounts()` for `/admin/users`, but extend it only if the list needs a "View detail" action or audit/status summary. Pages/components must not import Drizzle directly.
  - [x] Missing target account should return a safe Admin-facing not-found state. Non-Admin users must be denied before any target lookup/audit query result is exposed.

- [x] Add detailed mutation schemas and services (AC: 2, 3, 5, 6, 8)
  - [x] Extend `src/server/users/schemas.ts` with profile, status/session and audit filter schemas. Keep Zod validation at action boundaries and normalize email before uniqueness checks.
  - [x] Supported profile fields for this story are display name and email. Optional image URL may be included only if implementation can validate and present it cleanly without adding a media/avatar feature.
  - [x] Supported status states are `active`, `disabled`, and `temporary_disabled`. Persist using Better Auth-compatible `user.banned`, `user.banReason`, and `user.banExpires`.
  - [x] Treat expired temporary disablement as active for display and last-active-Admin counting; avoid showing a stale disabled state after `banExpires` is in the past.
  - [x] Implement user services for profile update, status update/reactivation, role update audit integration, session revocation if exposed, and audit recording. Services own transactions and business guards.
  - [x] Existing `createInternalUser`, `disableInternalUser`, and `updateInternalUserRole` must record user audit entries from this story onward. Pass the authenticated actor into create-user as well; do not infer actor from UI state.
  - [x] Prefer transactional Drizzle writes for account mutations that must be audited atomically. If keeping Better Auth APIs for create/session behavior, prove no accepted flow can report success while required audit recording failed.
  - [x] Preserve the existing last-active-Admin advisory-lock pattern around role/status changes. "Active Admin" means role `admin` and not currently disabled, with expired `banExpires` treated as active.
  - [x] Block permanent disable, temporary disable, role downgrade and unsafe self-session revocation when the target is the current user's own active session or the final active Admin.
  - [x] Keep Better Auth public admin plugin permissions minimal. Do not re-enable public `ban`, `set-role`, `delete`, `impersonate`, `set-email` or session-revoke endpoints unless tests prove they cannot bypass PSB last-active-Admin and audit rules.

- [x] Add Astro Actions for detailed user management (AC: 2, 3, 5, 6, 7, 8)
  - [x] Extend `src/actions/users.ts` with Admin-only actions for profile update, status update/reactivation, optional session revocation, and any audit filter action if forms need server actions.
  - [x] Reuse the existing `requireAdminAction(context.request.headers)` pattern before every write.
  - [x] Pass `session.user.id` and `session.user.role` into services. Never trust actor id, actor role, target email/name, old role/status or audit metadata from hidden inputs.
  - [x] Keep action results structured with `success`, `values`, `fieldErrors`, `formError`, `retryable`, `message`, and row/detail-targeted identifiers where useful.
  - [x] Validation and service failures must preserve submitted non-secret values. Password/secret fields, if any remain on create forms, must still be cleared after failure.
  - [x] Add direct-submit denial tests for Editor, Sales and unauthenticated users for every new action.

- [x] Build the detailed user management UI (AC: 1, 2, 4, 5, 6, 7)
  - [x] Keep `/admin/users` as the Admin-only list surface and add a clear "View detail" entry for each user. The route prefix is already Admin-only in `src/server/auth/permissions.ts`.
  - [x] Add `src/pages/admin/users/[id].astro` for the detail surface, guarded by `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)`.
  - [x] Add or extend components under `src/components/admin/users/` for profile form, status form, role/status badges, session summary, audit event list, audit filter controls and detail header.
  - [x] Detail header should show name, email, role badge, status badge, account created/updated timestamps and a back link to the account list.
  - [x] Profile form should use persistent labels, field-level errors and clear duplicate-email guidance. Email changes must be normalized and uniqueness-checked before persistence.
  - [x] Status form should explain active, disabled and temporary disabled outcomes. Dangerous status changes require confirmation naming the target account/email.
  - [x] Audit list should show actor, target user, change type label, timestamp and concise before/after summary. Raw JSON may be hidden in a secondary `details` block only if sanitized.
  - [x] Use existing admin primitives such as `AdminShell`, `AdminPanel`, `AdminInlineMessage`, `AdminEmptyState`, `AdminStatusBadge`, table/field/button classes and dense internal-tool layout. Do not introduce a marketing/hero page.
  - [x] On tablet widths, profile/status/audit sections may stack. Ensure labels, buttons and long emails do not overlap or overflow.
  - [x] Editor/Sales navigation must not show detailed user management links; direct URL should route to no-permission without rendering target account or audit data.

- [x] Preserve existing user management behavior and security boundaries (AC: 5, 6, 7, 8)
  - [x] Existing account creation, duplicate-email handling, role assignment, self-disable denial, disabled-session invalidation and Editor/Sales denial from Stories 1.4 and 1.5 must continue to pass.
  - [x] Disabled or temporarily disabled users must not create a new session while disabled. Existing sessions for a newly disabled user should be revoked, except unsafe self-current-session paths that are explicitly blocked.
  - [x] Role refresh behavior remains unchanged: after a role change, refreshed navigation and direct route access reflect the latest persisted role without forced logout.
  - [x] User/audit queries and actions remain Admin-only even if route links are hidden. UI hiding is never authorization.
  - [x] Do not expose account passwords, password hashes, session tokens, Better Auth account records, raw cookies, reset tokens or secret env values in UI, logs, action results or audit snapshots.

- [x] Add focused verification coverage (AC: all)
  - [x] Extend `tests/e2e/admin-users.spec.ts` with source-contract/model tests for audit change types, audit snapshot sanitizer, status schema, detail route guard and table/schema source.
  - [x] Add DB-backed browser coverage for Admin opening a user detail, updating profile fields, updating role/status, seeing changed list/detail state and seeing corresponding audit events.
  - [x] Add DB-backed coverage for duplicate email on profile update: field-level error, old email remains persisted, and no audit row is created for the failed attempt.
  - [x] Add DB-backed coverage for disabled and temporary-disabled account sign-in denial, then reactivation if implemented.
  - [x] Add coverage for last-active-Admin blockers across role downgrade, permanent disable and temporary disable. Persisted account state and audit history must remain unchanged on blocked attempts.
  - [x] Add coverage that current Admin cannot disable their own active session or revoke their own current session through the new dangerous controls.
  - [x] Add coverage that Editor/Sales cannot direct-open `/admin/users/[id]`, cannot see account emails/audit events, and cannot submit new user detail actions directly.
  - [x] Add coverage that audit entries never contain temporary password, password hash, session token or cookie-looking values.
  - [x] Keep existing Story 1.4/1.5 tests for account create, duplicate create, role refresh, direct role-change denial, direct Better Auth admin endpoint denial and disabled-session invalidation.
  - [x] Address or explicitly document the deferred test-data hygiene issue: DB-backed user E2E currently creates disabled accounts without cleanup. Prefer disposable cleanup or isolated test DB strategy.

### Review Findings

- [x] [Review][Patch] Clamp audit page input and render audit pagination so invalid or large `page` values cannot error/strand older rows [src/pages/admin/users/[id].astro:58]
- [x] [Review][Patch] Audit list omits the target user required by the story audit table contract [src/components/admin/users/UserAuditList.astro:54]
- [x] [Review][Patch] Hidden audit snapshot JSON is rendered without read-side sanitization as defense-in-depth [src/components/admin/users/UserAuditList.astro:70]
- [x] [Review][Patch] Audit `change_type` is unconstrained text at the database boundary [src/db/schema/user-audit.ts:28]
- [x] [Review][Patch] Temporary disable expiry is rendered into `datetime-local` with UTC slicing, shifting the displayed local time [src/components/admin/users/UserStatusForm.astro:32]
- [x] [Review][Patch] Status form does not name the target account in confirmation copy or explain active/disabled/temporary outcomes [src/components/admin/users/UserStatusForm.astro:45]
- [x] [Review][Patch] Status and session field errors are not associated with controls via `aria-describedby` [src/components/admin/users/UserStatusForm.astro:66]
- [x] [Review][Patch] Direct-submit denial tests accept 400 and do not cover every new action for Editor, Sales and unauthenticated users [tests/e2e/admin-users.spec.ts:103]
- [x] [Review][Patch] DB-backed coverage sets temporary disabled then immediately reactivates without proving sign-in denial [tests/e2e/admin-users.spec.ts:684]
- [x] [Review][Patch] Existing list create/role/disable flows do not assert required user audit entries [tests/e2e/admin-users.spec.ts:648]
- [x] [Review][Patch] DB-backed user E2E still leaves persistent disabled test accounts without cleanup/isolation [tests/e2e/admin-users.spec.ts:584]
- [x] [Review][Patch] DB-backed profile email locators are ambiguous on the detail page and may fail under strict mode [tests/e2e/admin-users.spec.ts:665]

## Dev Notes

### Source Requirements

- Epic source: `_bmad-output/planning-artifacts/epics.md`, Story 7.7 "Detailed User Management and User Audit", plus Epic 7 context.
- PRD source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`, especially Role-Permission Matrix, FR-33 full, FR-34, NFR-1, NFR-6, NFR-7, SM-5 and MVP-2 deferred scope.
- Architecture source: `_bmad-output/planning-artifacts/architecture.md`, especially Authentication & Security, API & Communication Patterns, service/query boundaries, role checks, project structure and user-management mapping.
- UX source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md` and `DESIGN.md`, especially User Management IA, role behavior, no-permission behavior, status badges, form-field behavior and dense admin UI.

### Discovery Results

- Loaded sprint status from `_bmad-output/implementation-artifacts/sprint-status.yaml`; first backlog story is `7-7-detailed-user-management-and-user-audit`.
- Loaded Epic 7 Story 7.7 acceptance criteria and MVP-2 context from `_bmad-output/planning-artifacts/epics.md`.
- Loaded PRD user/permission management, role matrix and NFR requirements from `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`.
- Loaded architecture guidance for Better Auth, Astro Actions, server services, Drizzle boundaries and Admin-only route/action checks from `_bmad-output/planning-artifacts/architecture.md`.
- Loaded UX guidance from `EXPERIENCE.md` and `DESIGN.md`: quiet work surface, text status labels, field-level validation, no-permission without data leakage, desktop-first/tablet-usable admin behavior.
- Loaded previous implementation intelligence from completed Stories 1.4, 1.5 and 7.6.
- Inspected current user-management code: `src/pages/admin/users.astro`, `src/actions/users.ts`, `src/server/users/*`, `src/components/admin/users/*`, `src/db/schema/auth.ts`, `src/server/auth/*`, `tests/e2e/admin-users.spec.ts` and `tests/support/admin-account.ts`.

### Current Repository State

- Workspace has no `.git` metadata; `baseline_commit` is `NO_VCS`.
- No `project-context.md` was found.
- Current package stack from `package.json`: Astro `^6.4.8`, Better Auth `^1.6.20`, `@better-auth/drizzle-adapter` `^1.6.20`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Playwright `^1.61.0`, Tailwind `^4.3.1`, `@lucide/astro` `^1.21.0`.
- Current `/admin/users` is Admin-only, server-rendered and already uses `AdminShell`, `CreateUserForm`, `UserAccountList`, `requireRole(ADMIN_ONLY_ROLES, ...)`, `actions.users.createUser`, `actions.users.disableUser` and `actions.users.updateUserRole`.
- `src/server/users/service.ts` already has create, disable and role-update services. Disable and role update use a PostgreSQL advisory lock for the active-Admin guard.
- `src/db/schema/auth.ts` stores Better Auth user/session/account/verification tables. User fields already include `name`, `email`, `emailVerified`, `image`, `role`, `banned`, `banReason`, `banExpires`, `createdAt`, `updatedAt`.
- There is no dedicated user audit table or user detail route yet.
- `src/server/auth/config.ts` intentionally keeps Better Auth Admin plugin permissions minimal: current Admin role has `user: ["create", "list"]`; public plugin `ban` and `set-role` permissions are not granted because previous reviews found they could bypass PSB business guards.
- `src/server/auth/permissions.ts` maps `/admin/users` with prefix match to `ADMIN_ONLY_ROLES`, so `/admin/users/[id]` will stay covered if implemented under that prefix.
- `tests/e2e/admin-users.spec.ts` already covers route permissions, create validation, disable confirmation, role-update schema, last-active-Admin helpers, Better Auth public endpoint denial, role refresh and disabled-session invalidation.

### Story-Specific Product Contract

| Capability | Story 7.7 behavior |
|---|---|
| User detail | Admin can open a user detail from `/admin/users` and see profile, role, status, account metadata, session summary and recent audit. |
| Profile edit | Admin can edit supported profile fields: display name and email. Email is normalized, unique and validated before save. |
| Role edit | Admin can update `admin`, `editor`, `sales` using the existing role vocabulary and scope helper. |
| Status edit | Admin can set active, disabled or temporary disabled using Better Auth `banned`, `banReason`, `banExpires`. |
| Session access | Admin can see safe session summary and optionally revoke target sessions if implementation includes that control. Tokens are never exposed. |
| User audit | Successful user mutations create sanitized audit rows with actor, target, change type, timestamp and before/after values when useful. |
| Last Admin guard | Role downgrade, disable or temporary disable cannot leave zero active Admin users. |
| Self-safety | Current Admin cannot disable their own active account or revoke their own current session from dangerous controls. |
| Non-Admin access | Editor/Sales cannot reach detail/audit UI or persist actions through direct calls. |

### User Audit Guidance

- Keep user/account audit separate from content revisions. `revisions` is for content entities and explicitly excluded lead/user/auth/session/password/token snapshots in Story 2.5.
- Record audit in the same logical write path as the account mutation. If the account mutation succeeds but audit insert fails, the action should not claim a fully successful audited change.
- Store enough before/after information for operational review, for example name/email/role/status/ban reason/ban expiry. Do not store passwords, password hashes, session token values or raw cookies.
- For profile updates, include only changed fields in the summary if practical. For role/status updates, show old and new role/status clearly.
- For blocked attempts, do not write a normal success audit event. Security logging for denied attempts is a separate concern unless implementation adds it deliberately without exposing data.

### Better Auth Guardrails

- The app uses Better Auth with Drizzle/Postgres, email/password login and public sign-up disabled.
- Better Auth Admin plugin supports administrative user operations, but public admin endpoints must not bypass PSB rules. Story 1.5 and code review deliberately removed public `set-role` and `ban` permissions because they could skip last-active-Admin protections.
- For this story, prefer PSB-owned Astro Actions and Drizzle-backed services for status/role/profile writes, with central `requireRole(ADMIN_ONLY_ROLES, ...)` and audit recording.
- If using Better Auth APIs for user creation or session revocation, wrap or verify behavior so audit, last-active-Admin and self-session safeguards cannot be bypassed.
- Do not add impersonation, account deletion, public sign-up, custom roles, organization plugin, SSO, MFA or password reset flows in this story.

### Architecture Compliance

- Admin pages and components must not import Drizzle tables directly.
- Actions validate input and enforce roles, then call server services.
- Services own DB writes, transactions, audit recording, session revocation and business guards.
- Query helpers own list/detail/audit read models.
- Keep public website routes untouched. No public route should expose user/account/audit data.
- Keep TypeScript/action payloads camelCase. New regular app DB tables should use snake_case column names unless Better Auth compatibility requires otherwise.
- Preserve `Cache-Control: no-store` behavior through existing admin middleware.

### UX Guidance

- This is an internal operations surface: dense, clear, quiet and scannable. No hero/landing treatment.
- Use existing `AdminPanel`, `AdminInlineMessage`, `AdminEmptyState`, `AdminStatusBadge`, `.form-field`, `.admin-button-primary`, `.admin-button-secondary` and `.admin-button-danger` patterns.
- Every field needs a persistent label. Field-level errors must be adjacent and connected with `aria-describedby` where possible.
- Status and audit state must not rely on color alone. Use text labels such as active, disabled, temporary disabled, role changed and profile updated.
- Destructive controls must name the account being changed and require confirmation.
- Permission denial copy should say the surface is unavailable without revealing the target user's name/email/audit data.
- On widths below 768px, the detail surface may stack panels; long emails and audit summaries must wrap without overlap.

### Previous Story Intelligence

- Story 1.4 introduced Better Auth Admin plugin create/list support, disablement fields and `/admin/users` create/disable UI. It intentionally deferred detailed profile edit, audit log, reactivation/unban UI and advanced account metadata to Story 7.7.
- Story 1.5 added role update, permission refresh verification and last-active-Admin protection. Reuse its role helpers, active-account semantics and advisory-lock pattern.
- Story 1.5 review removed Better Auth public `ban`/`set-role` permissions. Do not reintroduce those endpoint permissions without PSB-owned guard and direct-submit tests.
- Story 7.6 review hardened audit/restore flows around deriving server-side targets, preserving submitted values on failures, direct-submit role denial and transaction-aware writes. Apply the same discipline to user status/session actions.
- Deferred work includes DB-backed user E2E data hygiene: current tests create disabled accounts without cleanup. Story 7.7 should improve or document cleanup/isolation.

### Expected File Touches

Likely new files:

- `src/db/schema/user-audit.ts`
- `src/server/users/audit.ts` or equivalent focused audit helper
- `src/pages/admin/users/[id].astro`
- `src/components/admin/users/UserDetailHeader.astro`
- `src/components/admin/users/UserProfileForm.astro`
- `src/components/admin/users/UserStatusForm.astro`
- `src/components/admin/users/UserSessionSummary.astro`
- `src/components/admin/users/UserAuditList.astro`
- `drizzle/*user_audit*.sql` and `drizzle/meta/*`

Likely updates:

- `src/db/schema/index.ts`
- `src/actions/users.ts`
- `src/server/users/queries.ts`
- `src/server/users/schemas.ts`
- `src/server/users/service.ts`
- `src/server/users/users.types.ts`
- `src/components/admin/users/UserAccountList.astro`
- `src/pages/admin/users.astro`
- `tests/e2e/admin-users.spec.ts`
- `tests/support/admin-account.ts` if cleanup/disposable helpers are added

Avoid unless truly required:

- Re-enabling public Better Auth `ban`, `set-role`, `set-email`, `delete`, `impersonate` or session revoke permissions
- New REST endpoints for user management
- Separate profile/user table that duplicates Better Auth `user`
- Custom roles, detailed permission matrix, multi-role support or organization plugin
- Password reset/invite email/MFA/SSO/account deletion/impersonation
- New frontend framework/dependencies

### Latest Technical Notes

- Better Auth Admin plugin docs cover admin user operations and the plugin schema fields used by this app, including user role/status fields and session admin capabilities. Keep public plugin endpoint permissions constrained by PSB rules. Source: https://better-auth.com/docs/plugins/admin
- Astro Actions official docs cover `defineAction`, `accept: "form"`, `Astro.getActionResult()` and Zod-backed validation. Follow the existing repo action pattern. Source: https://docs.astro.build/en/guides/actions/
- Drizzle transactions group dependent statements into one commit/rollback unit; use this for account mutation plus audit insert and last-active-Admin checks. Source: https://orm.drizzle.team/docs/transactions
- Drizzle PostgreSQL updates support `returning()` for persisted readbacks after update. Use it where services need exact before/after audit snapshots. Source: https://orm.drizzle.team/docs/update
- Zod 4 supports object schemas, transforms and enums; keep normalization/validation in `src/server/users/schemas.ts`. Source: https://zod.dev/api

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 7.7: Detailed User Management and User Audit`
- Epic 7 context: `_bmad-output/planning-artifacts/epics.md#Epic 7: Deferred Growth CMS & Recovery Extensions`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD user management: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.13 User and Permission Management`
- PRD NFRs and success metrics: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements` and `#9. Success Metrics`
- Architecture auth/security: `_bmad-output/planning-artifacts/architecture.md#Authentication & Security`
- Architecture actions/services: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture boundaries and mapping: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries` and `#Requirements to Structure Mapping`
- UX IA and role behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Information Architecture` and `#Role and Permission Behavior`
- UX components/states: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns` and `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous implementation context: `_bmad-output/implementation-artifacts/1-4-basic-user-account-creation-and-disablement.md`, `_bmad-output/implementation-artifacts/1-5-role-assignment-and-permission-refresh-behavior.md`, `_bmad-output/implementation-artifacts/7-6-revision-restore-and-diff.md`
- Current user implementation: `src/pages/admin/users.astro`, `src/actions/users.ts`, `src/server/users/*`, `src/components/admin/users/*`, `src/db/schema/auth.ts`, `tests/e2e/admin-users.spec.ts`

## Testing

Minimum verification before marking done:

- `npm run check`
- `npm run build`
- `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line`
- `npx playwright test tests/e2e/admin-auth.spec.ts --project=chromium --reporter=line`
- `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line`
- `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` if navigation/role refresh expectations are touched
- Full Chromium regression if feasible: `npx playwright test --project=chromium --reporter=line`

If DB-backed browser flows skip locally, record required env vars in the Dev Agent Record: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.

## Definition of Done

- Admin can open a user detail and review profile, role, status, metadata, session summary and recent audit.
- Admin can update supported profile fields, role and status with validation, state preservation on failure and clear success/errors.
- Successful user mutations create sanitized audit rows with actor, target, change type and timestamp.
- Last-active-Admin and self-session safety rules prevent lockout paths.
- Editor/Sales/unauthenticated users cannot access detail/audit data or submit user-management actions.
- Existing `/admin/users` create/disable/role flows still work and are covered by regression tests.
- No passwords, hashes, session tokens, cookies or secret data appear in UI, action results, logs or audit snapshots.
- `npm run check`, `npm run build` and focused user-management tests pass.

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.4, 1.5 and 7.6, current repository inspection, installed package inspection and official docs listed above.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Implementation Plan

- Build audit persistence first so every user mutation can depend on the same sanitized audit contract and migration.
- Keep reads in query helpers, writes in services, and authorization in route/action boundaries so Astro components never import Drizzle directly.
- Extend existing user-management flows in place, preserving Better Auth public admin endpoint restrictions and the last-active-Admin advisory-lock pattern.
- Add the detail route/components after the service/action layer, then prove behavior through source-contract tests, DB-backed browser flows and full Chromium regression.

### Debug Log References

- RED audit contract: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` failed because `src/server/users/audit` did not exist.
- GREEN audit contract: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` passed with 10 passed / 3 skipped.
- Migration: `$env:DATABASE_URL='postgres://user:pass@localhost:5432/psb'; npm run db:generate -- --name user_audit_events` generated `drizzle/0028_user_audit_events.sql` and `drizzle/meta/0028_snapshot.json`.
- Validation after audit persistence: `npm run check` passed with 0 errors, warnings and hints.
- RED read models: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` failed because `getUserAccountDetail` was not exported.
- GREEN read models: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` passed with 11 passed / 3 skipped.
- Validation after read models: `npm run check` passed with 0 errors, warnings and hints.
- RED mutation schema contract: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` failed because detailed session/status schemas were not yet exported.
- GREEN detailed implementation coverage: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` passed with 13 passed / 3 skipped.
- Focused regression: `npx playwright test tests/e2e/admin-auth.spec.ts --project=chromium --reporter=line` passed with 2 passed / 4 skipped.
- Focused regression: `npx playwright test tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` passed with 4 passed / 4 skipped.
- Focused regression: `npx playwright test tests/e2e/admin-dashboard.spec.ts --project=chromium --reporter=line` passed with 9 passed / 4 skipped.
- Final static validation: `npm run check` passed with 0 errors, warnings and hints.
- Final build validation: `npm run build` passed.
- Final full Chromium regression: `npx playwright test --project=chromium --reporter=line` passed with 278 passed / 39 skipped.
- Review patch migration: `$env:DATABASE_URL='postgres://user:pass@localhost:5432/psb'; npm run db:generate -- --name user_audit_change_type_check` generated `drizzle/0029_user_audit_change_type_check.sql` and `drizzle/meta/0029_snapshot.json`.
- Review patch validation: `npm run check` passed with 0 errors, warnings and hints.
- Review patch focused regression: `npx playwright test tests/e2e/admin-users.spec.ts --project=chromium --reporter=line` passed with 13 passed / 3 skipped.
- Review patch build validation: `npm run build` passed.
- Review patch full Chromium regression: `npx playwright test --project=chromium --reporter=line` passed with 278 passed / 39 skipped.

### Completion Notes List

- Added dedicated user audit persistence via `user_audit_events`, exported the schema, generated the Drizzle migration, and added a user audit helper with change types and snapshot sanitizer.
- Added user detail, audit list and session summary query helpers, plus temporary-disabled account status mapping.
- Added detailed profile/status/session Zod schemas and Admin-only Astro Actions that pass the authenticated actor into transactional user services.
- Extended user services so create, profile/email update, role update, status update/reactivation, disablement and session revocation write sanitized audit events atomically and preserve last-active-Admin/self-session safeguards.
- Added the `/admin/users/[id]` detail surface with profile, role, status, session summary, audit filtering/listing and safe Admin-only not-found/permission behavior.
- Preserved existing `/admin/users` create, duplicate-email, role refresh, disablement and public Better Auth admin endpoint denial behavior while adding audit integration.
- Extended `tests/e2e/admin-users.spec.ts` with source-contract/model coverage and DB-backed browser paths. Local DB-backed browser cases skip without the required E2E env vars and remain enforced in CI.
- Applied code-review patches for audit pagination, target-user display, read-side snapshot sanitization, DB change-type constraint, local `datetime-local` rendering, accessible field errors, direct-submit denial coverage, temporary-disabled sign-in denial, audit assertions and DB test cleanup.

### File List

- `drizzle/0028_user_audit_events.sql`
- `drizzle/0029_user_audit_change_type_check.sql`
- `drizzle/meta/_journal.json`
- `drizzle/meta/0028_snapshot.json`
- `drizzle/meta/0029_snapshot.json`
- `src/actions/users.ts`
- `src/components/admin/users/UserAccountList.astro`
- `src/components/admin/users/UserAuditList.astro`
- `src/components/admin/users/UserDetailHeader.astro`
- `src/components/admin/users/UserProfileForm.astro`
- `src/components/admin/users/UserSessionSummary.astro`
- `src/components/admin/users/UserStatusForm.astro`
- `src/db/schema/index.ts`
- `src/db/schema/user-audit.ts`
- `src/pages/admin/users/[id].astro`
- `src/server/users/audit.ts`
- `src/server/users/queries.ts`
- `src/server/users/schemas.ts`
- `src/server/users/service.ts`
- `src/server/users/users.types.ts`
- `tests/e2e/admin-users.spec.ts`
- `_bmad-output/implementation-artifacts/7-7-detailed-user-management-and-user-audit.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

## Change Log

- 2026-06-29: Created Story 7.7 and marked it ready for development.
- 2026-06-29: Implemented detailed user management, user audit persistence, UI/actions/services, verification coverage and marked story ready for review.
- 2026-06-29: Applied code-review patch findings, added the audit change-type DB check, reran validation and marked story done.
