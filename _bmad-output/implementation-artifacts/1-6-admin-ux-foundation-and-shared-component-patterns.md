---
baseline_commit: NO_VCS
---

# Story 1.6: Admin UX Foundation and Shared Component Patterns

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a PSB admin user,  
I want the admin workspace to use consistent visual tokens and interaction patterns,  
so that every future admin surface feels predictable, accessible and efficient.

## Acceptance Criteria

1. Given the admin app renders authenticated surfaces, when shared admin styles/components are loaded, then they use the PSB Admin visual tokens for surfaces, ink colors, honey accent, semantic status colors, typography, spacing, radii and focus ring, and the admin does not use public landing-page hero patterns, decorative gradients or oversized marketing cards.
2. Given a page uses common admin controls, when buttons, status badges, form fields, table primitives, panels, modals or toasts render, then they follow the shared component appearance and behavior patterns from `DESIGN.md` and `EXPERIENCE.md`, and every status badge includes a text label, not color alone.
3. Given a user navigates with keyboard, when they tab through sidebar, topbar, actions, form fields, tables and modal controls, then focus order is logical, focus state is visible and interactive elements have accessible names, and touch targets meet the 44px minimum where relevant.
4. Given validation, permission, save or publish feedback is shown, when the UI displays messages, then microcopy uses direct Vietnamese operational language, and field-level errors appear near their fields rather than only in a toast.
5. Given future admin stories add new screens, when they need common UI patterns, then they can reuse the shared admin foundation instead of creating inconsistent one-off patterns, and no UI component imports server-only database logic.

## Tasks / Subtasks

- [x] Inventory and tighten the existing admin UI foundation (AC: 1, 2, 3, 5)
  - [x] Review `src/styles/global.css`, `src/layouts/AdminLayout.astro`, `src/components/admin/layout/AdminShell.astro`, `AdminSidebar.astro`, `AdminTopbar.astro`, and current admin pages before editing.
  - [x] Keep the existing Astro + Tailwind approach. Do not add React, a UI kit, a CSS framework, or a full design-system package for this story.
  - [x] Preserve the current authenticated `/admin` shell structure: role-aware sidebar, contextual topbar, skip target `#admin-content`, and max content width near 1440px.
  - [x] Align admin surfaces with PSB Admin tokens from `DESIGN.md`: quiet page background, white working panels, ink text, honey active/focus accents, skyline informational text, semantic success/warning/danger states, 8px default radius and visible focus ring.
  - [x] Ensure admin layouts neutralize the public-site `body` gradient from `src/styles/global.css` so login, no-permission and shell surfaces render as quiet admin workspaces, not public landing-page backgrounds.
  - [x] Remove or avoid one-off admin classes that drift from the token set when a shared helper/component can cover the same behavior.

- [x] Add a small reusable admin foundation under `src/components/admin/common` and/or `global.css` (AC: 1, 2, 4, 5)
  - [x] Add only primitives needed by current and near-term admin screens: page header/intro, panel, button style variants, inline message, empty state, status badge, table wrapper/header/row conventions, and form label/help/error conventions.
  - [x] Prefer shared CSS utility classes in `global.css` for native controls that must remain `button`, `a`, `input`, `select` or `textarea`.
  - [x] Prefer tiny Astro components for repeated semantic wrappers such as `AdminPageHeader.astro`, `AdminPanel.astro`, `AdminEmptyState.astro`, `AdminInlineMessage.astro`, and a generic `AdminStatusBadge.astro` if that reduces duplication.
  - [x] Do not build unused modal or toast behavior. If adding modal/toast styling primitives for future stories, keep them static and documented through class/component names only, with no untested focus trap or notification runtime.
  - [x] Ensure shared UI components accept plain props and slots only. They must not import Drizzle, database schema, domain services, or write actions.

- [x] Refactor existing admin screens to use the shared patterns without changing domain behavior (AC: 1, 2, 4, 5)
  - [x] Update Dashboard components in `src/components/admin/dashboard` to use shared panel, card, action link, empty-state and status-label patterns while preserving all hrefs, labels, role filtering and zero-state data.
  - [x] Update User Management components in `src/components/admin/users` to use shared form, button, inline message, table, badge and panel patterns while preserving create, role assignment, disablement, row-targeted feedback and all Story 1.5 protections.
  - [x] Update `src/components/admin/common/AdminPagePlaceholder.astro` or replace it with the new common empty/placeholder primitive.
  - [x] Update placeholder admin pages such as settings, pages, pricing, samples, knowledge, leads, media and revisions only as needed to consume the shared page/placeholder patterns.
  - [x] Keep every user-facing admin message in direct Vietnamese operational language. Do not introduce celebratory, marketing, or vague error copy.

- [x] Confirm accessibility and responsive behavior across current admin surfaces (AC: 2, 3, 4)
  - [x] Keep persistent labels on all form fields and `aria-describedby` wiring for helper/error text.
  - [x] Keep field-level errors beside their fields. Toasts, page summaries, or inline panels may supplement errors but must not be the only validation location.
  - [x] Ensure every interactive control has an accessible name. Row actions should include the target object, as existing role/disable actions do.
  - [x] Ensure common nav links, topbar links/buttons, primary/secondary/danger buttons and row actions have visible focus states and meet a 44px minimum touch target where relevant.
  - [x] Preserve table horizontal overflow via `.table-scroll` or an equivalent shared wrapper. Do not let table actions overlap text at tablet widths.
  - [x] Ensure status badges always render visible text. Color alone must never carry active, disabled, success, warning, danger, draft or published state.

- [x] Preserve architecture and role boundaries (AC: 5)
  - [x] Keep admin UI under `src/components/admin` and routes under `src/pages/admin`.
  - [x] UI components may import type-only props, constants or pure route/permission helpers when already established, but must not import Drizzle, `src/db`, domain service write functions, or server query functions directly.
  - [x] Pages continue to call `requireRole()`/query helpers before rendering protected data; actions continue to call domain services for writes.
  - [x] Do not add new admin routes, new database schema, new actions, new REST endpoints, or new domain features for this foundation story.
  - [x] Preserve the existing role-aware navigation contract from `src/server/auth/permissions.ts`.

- [x] Add focused verification coverage (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-shell.spec.ts` for shell keyboard order, visible focus, accessible names and minimum target height on representative sidebar/topbar/actions.
  - [x] Extend `tests/e2e/admin-dashboard.spec.ts` to verify dashboard cards/actions/empty states still render role-filtered content and use accessible link names after the refactor.
  - [x] Extend `tests/e2e/admin-users.spec.ts` to verify role/status badges still include visible text, form errors remain field-level, and create/role/disable flows still work.
  - [x] Add a lightweight static or browser assertion that current admin surfaces do not introduce public landing-page hero patterns, decorative gradients, oversized marketing cards, or status-only color indicators.
  - [x] Run the required checks and record skipped DB-backed flows with the existing env-var note style.

### Review Findings

- [x] [Review][Patch] Inline feedback messages are not exposed as status or alert regions [src/components/admin/common/AdminInlineMessage.astro:17]
- [x] [Review][Patch] Field-level errors do not apply invalid field semantics or danger input styling [src/components/admin/users/CreateUserForm.astro:82]
- [x] [Review][Patch] Role save action uses the secondary button variant despite being a committing save action [src/components/admin/users/RoleAssignmentForm.astro:88]
- [x] [Review][Patch] 44px target-size verification is missing from the shell UX foundation tests [tests/e2e/admin-shell.spec.ts:118]
- [x] [Review][Patch] AdminPanel padding utilities are shadowed by shared CSS source order [src/styles/global.css:111]
- [x] [Review][Patch] Password helper text is dropped from `aria-describedby` when password validation fails [src/components/admin/users/CreateUserForm.astro:159]
- [x] [Review][Patch] Source-scanning UX test can fail on harmless copy or comments instead of rendered/admin class regressions [tests/e2e/admin-shell.spec.ts:196]
- [x] [Review][Defer] Admin login forces `rememberMe: true` with no user choice [src/pages/admin/login.astro:51] — deferred, pre-existing
- [x] [Review][Defer] Some visible labels are replaced by different `aria-label` names [src/components/admin/layout/AdminTopbar.astro:31] — deferred, pre-existing
- [x] [Review][Defer] Dashboard quick-action descriptions are masked from assistive technology by terse `aria-label` values [src/components/admin/dashboard/DashboardQuickActions.astro:24] — deferred, pre-existing
- [x] [Review][Defer] Repeated recent-activity `Xem tất cả` links lack panel-specific accessible context [src/components/admin/dashboard/RecentActivity.astro:16] — deferred, pre-existing
- [x] [Review][Defer] Global anchor underline removal can weaken inline link discoverability [src/styles/global.css:44] — deferred, pre-existing
- [x] [Review][Defer] Global smooth scrolling ignores reduced-motion preferences [src/styles/global.css:27] — deferred, pre-existing
- [x] [Review][Defer] Login validation feedback remains top-level rather than field-level [src/pages/admin/login.astro:103] — deferred, pre-existing
- [x] [Review][Defer] User-management DB-backed E2E creates disabled accounts without cleanup [tests/e2e/admin-users.spec.ts:385] — deferred, pre-existing

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.5 are complete and marked `done`. There is no Git repository in this workspace, so the next dev-story should use `baseline_commit: NO_VCS`.
- Story 1.5 finished role assignment and permission refresh. Current User Management already has create-user, role-assignment, disable-user, last-active-Admin protection, direct non-Admin denial coverage, and Better Auth public `set-role`/`ban` guardrails.
- Current admin shell files:
  - `src/layouts/AdminLayout.astro`
  - `src/components/admin/layout/AdminShell.astro`
  - `src/components/admin/layout/AdminSidebar.astro`
  - `src/components/admin/layout/AdminTopbar.astro`
- Current shared admin common component is only `src/components/admin/common/AdminPagePlaceholder.astro`.
- Current Dashboard components duplicate panel/card/action classes in `src/components/admin/dashboard/DashboardMetricCard.astro`, `DashboardQuickActions.astro`, `DashboardSummary.astro`, and `RecentActivity.astro`.
- Current User Management components duplicate panel, field, button, table, badge and inline message classes in `src/components/admin/users`.
- Current admin route pages include `/admin`, `/admin/users`, `/admin/no-permission`, `/admin/settings`, `/admin/media`, `/admin/revisions`, `/admin/pages`, `/admin/pricing`, `/admin/samples`, `/admin/knowledge`, and `/admin/leads`.
- `src/styles/global.css` already defines Tailwind theme tokens for honey, ink, mint and skyline, plus `.focus-ring`, `.form-field`, and `.table-scroll`. This story should extend that foundation rather than replacing it.
- `src/server/auth/permissions.ts` is the canonical role-to-nav and route-access map. `AdminSidebar.astro` imports pure permission helpers from there; keep this pattern unless a cleaner type-safe prop flow is smaller.

### Story-Specific Product Contract

| Area | Story 1.6 behavior |
|---|---|
| Scope | Thin admin UX foundation for existing shell, dashboard, users and placeholder admin pages. |
| Visual system | Align current admin surfaces with `DESIGN.md` tokens and documented component appearances. |
| Component reuse | Add small reusable primitives/classes future stories can apply without inventing one-off UI patterns. |
| Accessibility | Keyboard order, visible focus, accessible names, persistent labels, field-level errors and status text are required. |
| Copy | User-facing admin microcopy remains direct Vietnamese operational language. |
| Boundaries | UI primitives do not import database logic or domain write services. |

### Keep This Story Thin

- The implementation readiness report explicitly warns that Story 1.6 is useful but foundation-shaped. Keep it tied to real shell/component behavior required by early screens.
- Do not attempt a complete design system, full component library, token generator, Storybook setup, visual regression system, or app-wide rewrite.
- Do not implement modal focus-trap or toast live-region runtime unless an existing/current screen actually renders a modal/toast and tests cover it.
- Do not add MVP-2 surfaces or make deferred features look active.

### Architecture Requirements

- Existing Astro + Tailwind project is the selected foundation. Extend it; do not reinitialize or split the admin into a separate app.
- Astro components own layout, shell, page structure and server-rendered data presentation.
- React islands are reserved for richer future tools only. React is not installed in this repo at story creation time, and this story should not install it just for static primitives.
- Admin UI components live under `src/components/admin`.
- Admin routes live under `src/pages/admin`.
- Server-only code lives under `src/server`; database schema and migrations live under `src/db` and `drizzle`.
- UI components never call Drizzle directly. Actions call domain services. Query helpers own read models for pages.
- Keep `/admin` mostly server-rendered. Avoid creating a single bundled SPA or global client state store.
- Shared admin components should be PascalCase `.astro` files. Shared CSS helpers should stay in `src/styles/global.css` unless a local pattern already exists.

### UX and Visual Requirements

- `DESIGN.md` defines the visual spine: quiet working surfaces, white panels, ink text, honey active/focus accent, skyline neutral info, semantic status colors, small admin typography, 4px spacing scale and 8px default radius.
- Admin must not use public landing-page hero patterns, decorative gradients, oversized marketing cards, display typography or decorative color blocks.
- Panels are functional surfaces: list, editor, preview, metric, detail, modal. Do not wrap page sections in cards for decoration, and do not put cards inside cards.
- Tables must support horizontal overflow. Empty states explain what the list represents and show a role-appropriate action only if the role can perform it.
- Buttons should have clear variants: primary for Save/Create/Publish, secondary for Preview/Cancel/Filter/View, danger for disable/archive/delete/restore-confirmed destructive actions.
- Form fields use persistent labels, helper text where useful, field-level error text, honey focus ring and danger border/message on error when implemented.
- Status badges always include text. Generic badge variants should support neutral, success, warning, danger and info without forcing callers to rely on color alone.
- Touch targets for common actions should be at least 44px high where relevant. Current classes use `min-h-11` in many places; preserve or standardize that.
- Microcopy should be operational and direct, for example "Đã lưu nháp.", "Chưa lưu được. Thử lại.", or "Kiểm tra các trường bắt buộc." Avoid vague "Có lỗi xảy ra." as the only message.

### Existing Code Patterns to Reuse

- `.focus-ring` already gives visible focus through skyline color.
- `.form-field` already provides shared input/select/textarea shape, border and focus ring.
- `.table-scroll` already supports horizontal overflow.
- `src/styles/global.css` currently applies a public-site gradient to `body`; admin shell content mostly covers it, but admin login/no-permission or any centered admin layout can reveal it unless `AdminLayout` or admin wrappers explicitly provide a neutral full-height admin background.
- Dashboard card/action links already use accessible labels with metric value and state text.
- User role/status badges already render visible labels; a generic badge can replace duplication only if it preserves text, title/scope behavior and semantic colors.
- Role assignment and disablement forms already wire field-level or row-level messages. Refactor carefully to avoid breaking Story 1.5 behavior.
- DB-backed Playwright tests skip locally when env vars are absent and enforce readiness in CI. Keep that style.

### Expected File Changes

Likely updates:

- `src/styles/global.css`
- `src/components/admin/common/AdminPagePlaceholder.astro`
- `src/components/admin/dashboard/DashboardMetricCard.astro`
- `src/components/admin/dashboard/DashboardQuickActions.astro`
- `src/components/admin/dashboard/DashboardSummary.astro`
- `src/components/admin/dashboard/RecentActivity.astro`
- `src/components/admin/layout/AdminShell.astro`
- `src/components/admin/layout/AdminSidebar.astro`
- `src/components/admin/layout/AdminTopbar.astro`
- `src/pages/admin/login.astro`
- `src/components/admin/users/CreateUserForm.astro`
- `src/components/admin/users/DisableUserForm.astro`
- `src/components/admin/users/RoleAssignmentForm.astro`
- `src/components/admin/users/UserAccountList.astro`
- `src/components/admin/users/UserRoleBadge.astro`
- `src/components/admin/users/UserStatusBadge.astro`
- `src/pages/admin/users.astro`
- Placeholder route pages under `src/pages/admin`
- `tests/e2e/admin-shell.spec.ts`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-users.spec.ts`

Likely new files:

- `src/components/admin/common/AdminPageHeader.astro`
- `src/components/admin/common/AdminPanel.astro`
- `src/components/admin/common/AdminEmptyState.astro`
- `src/components/admin/common/AdminInlineMessage.astro`
- `src/components/admin/common/AdminStatusBadge.astro`

Only if clearly useful:

- `src/components/admin/common/AdminActionLink.astro`
- `src/components/admin/common/AdminFieldMessage.astro`
- Additional CSS classes for static modal/toast appearance contracts

Avoid:

- New DB schema or migrations
- New domain services or actions
- New admin routes
- React, `@astrojs/react`, React Hook Form, TanStack Query, Storybook, or a UI library
- Full modal/toast JavaScript runtime without a current tested caller
- Changes to public marketing pages beyond shared CSS side effects that are proven safe

### Previous Story Intelligence

- Story 1.2 established role-aware shell/navigation and fail-closed unknown admin routes. Do not loosen route matching.
- Story 1.3 established role-filtered dashboard metrics, quick actions, recent panels and safe href rendering. Refactor dashboard UI without changing those contracts.
- Story 1.4 established user creation and disablement UI with field-level errors, duplicate email handling, self-disable prevention and disabled-session invalidation.
- Story 1.5 added role assignment, last-active-Admin downgrade/disable protection, permission refresh verification and direct non-Admin denial. Preserve every one of those checks.
- Story 1.5 code review removed Better Auth public `ban` permission and kept public `set-role` disabled. Do not re-enable either for this UI foundation story.
- Tests currently rely on Vietnamese labels and accessible role queries. CSS/component refactors must not remove those names.

### Latest Technical Information

Verified from local project state on 2026-06-21:

- `astro`: 6.4.8
- `@astrojs/vercel`: 10.0.8
- `better-auth`: 1.6.20
- `@better-auth/drizzle-adapter`: 1.6.20
- `drizzle-orm`: 0.45.2
- `drizzle-kit`: 0.31.10
- `@playwright/test` / `playwright`: 1.61.0
- `@lucide/astro`: 1.21.0
- `zod`: 4.4.3
- Tailwind CSS v4 is used through `@import "tailwindcss"` and `@config "../../tailwind.config.mjs"` in `src/styles/global.css`.
- React, `@astrojs/react`, React Hook Form and TanStack Query are not installed.

### Testing Requirements

- `npm run check` must pass.
- `npm run build` must pass.
- Run `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line`.
- Run `npm run test:e2e -- tests/e2e/admin-dashboard.spec.ts --workers=1 --reporter=line`.
- Run `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line`.
- Run `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` if shell/layout/auth copy or logout/topbar behavior changes.
- Run the full Playwright suite if local runtime permits.
- If DB-backed browser flows skip locally, record the skipped flows and required env vars in the Dev Agent Record: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Tests must prove:
  - Admin shell keyboard order and accessible names survive the refactor.
  - Common buttons/links keep visible focus and usable target size.
  - Dashboard cards/actions/empty states keep role-filtered labels and hrefs.
  - User Management role/status badges include visible text labels.
  - Field-level validation errors stay near fields.
  - Existing create-user, role-assignment, disablement, no-permission and role-refresh protections still pass.
  - Current admin surfaces do not introduce hero/landing-page patterns or decorative gradients.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 1.6: Admin UX Foundation and Shared Component Patterns`
- Epic 1 context: `_bmad-output/planning-artifacts/epics.md#Epic 1: Secure Admin Workspace & Role-Based Operations`
- PRD role-permission matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD auth and role access: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.1 Authentication and Role Access`
- PRD non-functional requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`
- Architecture frontend architecture: `_bmad-output/planning-artifacts/architecture.md#Frontend Architecture`
- Architecture project boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- UX component behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- UX state behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX accessibility: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Accessibility Floor`
- UX responsive behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Responsive & Platform`
- Visual design tokens and components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Visual design do/don't rules: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Do's and Don'ts`
- Readiness warning: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md#Epic Quality Review`
- Previous implementation context: `_bmad-output/implementation-artifacts/1-5-role-assignment-and-permission-refresh-behavior.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.5, current repository inspection and installed package inspection.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- RED: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` failed as expected on three new UX foundation contract tests: missing `admin-workspace`/shared primitives, dashboard not using shared primitives, and user badges/messages not using shared primitives.
- Type check after initial implementation: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- GREEN targeted foundation suites: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 20 tests and 11 DB-backed flows skipped locally.
- Auth/login regression: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Build validation: `npm run build` passed.
- Final regression: `npm run test:e2e -- --workers=1 --reporter=line` passed with 22 tests and 15 DB-backed flows skipped locally.
- Code review patch validation: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Code review patch validation: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` passed with 20 tests and 11 DB-backed flows skipped locally.
- Code review patch validation: `npm run test:e2e -- tests/e2e/admin-auth.spec.ts --workers=1 --reporter=line` passed with 2 tests and 4 DB-backed flows skipped locally.
- Code review patch validation: `npm run build` passed.
- Code review patch validation: `npm run test:e2e -- --workers=1 --reporter=line` passed with 22 tests and 15 DB-backed flows skipped locally.
- Local DB-backed flows skipped because this workspace does not provide all required E2E env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.

### Completion Notes List

- Added a thin shared admin UX foundation in `src/styles/global.css`: neutral admin workspace background, panel, button variants, action card, inline message, empty state, status badge, status label and field-message/helper classes.
- Added reusable admin common components: `AdminPanel`, `AdminEmptyState`, `AdminInlineMessage`, `AdminPageHeader`, and `AdminStatusBadge`.
- Refactored admin layout/login/no-permission/topbar/placeholder/dashboard/user-management surfaces to reuse the shared primitives while preserving existing route, action, role and data behavior.
- Preserved field-level validation, visible status text, role/status labels, keyboard-accessible button/link classes, table horizontal overflow and role-aware navigation behavior.
- Added static UX foundation contract tests that guard against public landing-page patterns in admin source, missing shared primitives, dashboard primitive drift and status/message drift in User Management.
- Resolved code review patch findings by adding live-region semantics to inline messages, invalid field semantics and danger styling, preserving password helper `aria-describedby`, changing role-save to primary, removing shadowed panel padding utility usage, adding 44px target-size checks, and making source-scanning tests inspect class tokens rather than arbitrary text.

### File List

- `_bmad-output/implementation-artifacts/1-6-admin-ux-foundation-and-shared-component-patterns.md`
- `_bmad-output/implementation-artifacts/deferred-work.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/styles/global.css`
- `src/layouts/AdminLayout.astro`
- `src/components/admin/common/AdminEmptyState.astro`
- `src/components/admin/common/AdminInlineMessage.astro`
- `src/components/admin/common/AdminPageHeader.astro`
- `src/components/admin/common/AdminPagePlaceholder.astro`
- `src/components/admin/common/AdminPanel.astro`
- `src/components/admin/common/AdminStatusBadge.astro`
- `src/components/admin/dashboard/DashboardMetricCard.astro`
- `src/components/admin/dashboard/DashboardQuickActions.astro`
- `src/components/admin/dashboard/RecentActivity.astro`
- `src/components/admin/layout/AdminShell.astro`
- `src/components/admin/layout/AdminTopbar.astro`
- `src/components/admin/users/CreateUserForm.astro`
- `src/components/admin/users/DisableUserForm.astro`
- `src/components/admin/users/RoleAssignmentForm.astro`
- `src/components/admin/users/UserAccountList.astro`
- `src/components/admin/users/UserRoleBadge.astro`
- `src/components/admin/users/UserStatusBadge.astro`
- `src/pages/admin/login.astro`
- `src/pages/admin/no-permission.astro`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-shell.spec.ts`
- `tests/e2e/admin-users.spec.ts`

## Change Log

- 2026-06-21: Created Story 1.6 and marked it ready for development.
- 2026-06-21: Implemented Story 1.6 admin UX foundation, shared primitives, focused tests and regression validation.
- 2026-06-21: Addressed code review patch findings and moved Story 1.6 to done.
