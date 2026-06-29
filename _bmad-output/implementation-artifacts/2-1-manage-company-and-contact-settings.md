---
baseline_commit: NO_VCS
---

# Story 2.1: Manage Company and Contact Settings

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin,  
I want to edit PSB company and contact settings from the admin,  
so that shared public-site information no longer requires editing `src/config/site.ts`.

## Acceptance Criteria

1. Given an authenticated Admin, when they open Website Settings, then they can view and edit company name, short name, slogan, description, hotline, email, address, working hours, online support hours and response commitment, and required fields are clearly marked.
2. Given an Admin submits valid settings, when they save the form, then the settings are persisted through the settings service, and the saved values are shown when the page reloads.
3. Given required fields are missing or email/phone values are invalid, when Admin saves the form, then field-level validation errors appear beside the relevant fields, and no invalid settings are persisted.
4. Given saving fails because of a transient server/database error, when the save action returns failure, then the form preserves the user's dirty input, and shows a retryable error message.
5. Given an Editor or Sales user, when they attempt to edit Website Settings by route or direct action call, then the request is denied server-side, and no settings are changed.

## Tasks / Subtasks

- [x] Add the settings persistence model and migration (AC: 1, 2, 3, 4)
  - [x] Create `src/db/schema/settings.ts` with a singleton `site_settings` table and export it from `src/db/schema/index.ts`.
  - [x] Use database snake_case column names and TypeScript camelCase values. Auth tables are Better Auth-owned exceptions; new domain tables should follow architecture naming.
  - [x] Persist these fields: `companyName`, `shortName`, `slogan`, `description`, `hotline`, `email`, `address`, `workingHours`, `onlineSupportHours`, `responseCommitment`.
  - [x] Add `created_at`, `updated_at`, and preferably `updated_by_user_id` for traceability without implementing full revision history yet.
  - [x] Generate and commit the Drizzle migration under `drizzle/`; do not hand-edit Drizzle metadata unless generation is impossible and the reason is recorded.
  - [x] Seed/read defaults from `src/config/site.ts` in server-side query/service code only. Do not store new admin edits by modifying `src/config/site.ts`.

- [x] Add server-side settings domain contracts (AC: 1, 2, 3, 4, 5)
  - [x] Create `src/server/settings/schemas.ts` with a Zod input schema for the ten fields above.
  - [x] Normalize string input with `trim()`. Normalize email to a valid email form using `z.email(...)`; lowercasing is acceptable if consistent with existing user email normalization.
  - [x] Validate hotline/phone with a user-friendly Vietnamese phone rule: allow `+`, digits, spaces, parentheses, dots and hyphens; require enough digits for a real phone number; reject obvious non-phone text.
  - [x] Treat all ten fields as required for this story unless a product decision is added later. Add max lengths to prevent unbounded text.
  - [x] Create `src/server/settings/settings.types.ts` for values, field errors and action result shapes.
  - [x] Create `src/server/settings/queries.ts` to load the singleton settings row or return transitional defaults mapped from `siteConfig`.
  - [x] Create `src/server/settings/service.ts` to upsert valid settings in a transaction or single atomic write, return saved data, and catch transient failures into `{ success: false, values, formError, retryable: true }`.
  - [x] Keep Drizzle calls inside `src/server/settings/*`; Astro pages/components must not import `@db/*` or schema directly.

- [x] Add the Astro Action boundary (AC: 2, 3, 4, 5)
  - [x] Create `src/actions/settings.ts` with `settings.updateCompanyContactSettings`.
  - [x] Export the settings action from `src/actions/index.ts` beside the existing `users` namespace.
  - [x] Use `defineAction({ accept: "form", input: updateCompanyContactSettingsSchema, handler })`.
  - [x] Enforce `requireRole(ADMIN_ONLY_ROLES, context.request.headers)` inside the action before writing.
  - [x] Map unauthenticated/unauthorized action calls to `ActionError` with `UNAUTHORIZED` or `FORBIDDEN` like `src/actions/users.ts`, using direct Vietnamese operational copy such as `Không có quyền cập nhật cài đặt website.`
  - [x] The action must never trust hidden form fields or nav visibility for authorization.

- [x] Replace the settings placeholder with a real Admin-only settings editor (AC: 1, 2, 3, 4)
  - [x] Update `src/pages/admin/settings.astro`; keep `export const prerender = false` and the current `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)` guard.
  - [x] Load current values through `src/server/settings/queries.ts`, not by reading the database in the page.
  - [x] Read action results with `Astro.getActionResult(actions.settings.updateCompanyContactSettings)` and `isInputError(...)` as in `src/pages/admin/users.astro`.
  - [x] Add a settings form component under `src/components/admin/settings/CompanyContactSettingsForm.astro` or an equivalent small component. Prefer an Astro form and existing shared CSS/classes; do not introduce React/RHF just for this form unless implementation proves it is necessary.
  - [x] Reuse Story 1.6 primitives: `AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `.form-field`, `.admin-field-help`, `.admin-field-message-error`, `.admin-button-primary`.
  - [x] Group fields by user intent, not database schema: company identity, contact channels, service hours/response commitment.
  - [x] Show persistent Vietnamese labels, required markers, helper text where useful, field-level errors beside each invalid field, `aria-invalid`, and correct `aria-describedby`.
  - [x] Preserve attempted values after validation failure or retryable save failure. Success can reload/render the saved values.
  - [x] Add a visible dirty/unsaved indicator and confirm before leaving the page when values changed after load. A small progressive enhancement script is enough; it must not block normal server-rendered form behavior.
  - [x] Use one primary save action. Do not add publish, preview, logo, favicon, SEO, social links, media picker, revision history, or restore UI in this story.

- [x] Preserve existing public-site behavior while creating the DB-backed source of truth (AC: 2)
  - [x] `src/config/site.ts` remains a transitional/static fallback and initial default source.
  - [x] Do not break `Header.astro`, `Footer.astro`, `BaseLayout.astro`, `src/pages/index.astro`, or `src/pages/lien-he.astro`, which currently import `siteConfig`.
  - [x] If adding a public-safe settings reader now, it must fall back to `siteConfig`, avoid exposing drafts, and not introduce publish semantics ahead of Story 2.4.
  - [x] The minimum completion for this story is: Admin can persist settings through the settings service and see those persisted values on `/admin/settings` reload.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-settings.spec.ts` or equivalent coverage.
  - [x] Add model/schema tests that validate trimming, required fields, valid email, invalid email, valid hotline and invalid hotline without requiring a DB.
  - [x] Add a route/permission assertion that `/admin/settings` remains Admin-only via `canAccessAdminRoute`.
  - [x] Add static or browser assertions that the settings editor uses shared admin form/message primitives and field-level error classes.
  - [x] Add DB-backed E2E when env vars are configured: Admin signs in, opens `/admin/settings`, saves valid values, reloads, and sees the saved values.
  - [x] Add DB-backed E2E or request-level checks that Editor/Sales direct-open `/admin/settings` is denied and direct-posting the settings action returns 401/403-style failure without changing settings.
  - [x] Verify invalid required/email/phone inputs show field-level errors and do not overwrite the last persisted settings.
  - [x] Verify retryable service failure handling through a focused service-level test or a static contract assertion if no mocking harness exists.
  - [x] Run `npm run check`, `npm run build`, and targeted Playwright suites. Record skipped DB-backed flows with the existing env-var note style.

### Review Findings

- [x] [Review][Patch] Missing submitted settings fields fall back to defaults after validation failure [src/pages/admin/settings.astro:21]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6 are done. There is no Git repository in this workspace, so implementation should use `baseline_commit: NO_VCS` and rely on file inspection rather than git history.
- `/admin/settings` exists at `src/pages/admin/settings.astro`, is already Admin-only via `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)`, and currently renders `AdminPagePlaceholder`.
- `src/config/site.ts` is the current static source for company/contact values:
  - `companyName` maps to company name.
  - `name` maps to short name.
  - `tagline` maps to slogan.
  - `description` maps to description.
  - `phone` maps to hotline.
  - `email`, `address`, `workingHours`, `onlineSupport`, and `responseTime` map to the matching settings fields.
- `siteConfig.fullName`, `zaloUrl`, `facebookUrl`, `consultationUrl`, `pricingUrl`, logo, favicon and SEO defaults are outside Story 2.1 unless needed only as read-only fallback. Brand/social/SEO editing belongs to Story 2.2.
- Public components still import `siteConfig`: `Header.astro`, `Footer.astro`, `BaseLayout.astro`, `src/pages/index.astro`, and `src/pages/lien-he.astro`. Do not regress those public routes.
- `src/actions/index.ts` currently exports only `users`; settings must be added as a second namespace.
- DB schema currently exports only Better Auth tables from `src/db/schema/index.ts`. New settings schema and migration are required.
- Existing Drizzle migrations are under `drizzle/0000_*.sql` through `drizzle/0003_*.sql`.
- Current admin E2E tests use model/static assertions plus DB-backed flows that skip locally when required env vars are absent.

### Architecture Guardrails

- Continue the existing Astro + Tailwind project; do not reinitialize, split admin into another app, add a REST layer, or convert `/admin` into a SPA.
- Admin mutations use Astro Actions in `src/actions/*`.
- Domain server logic belongs in `src/server/settings/{queries,schemas,service}.ts`.
- DB schema belongs in `src/db/schema/settings.ts`; migrations belong under `drizzle/`.
- Astro pages load read models through query helpers and submit mutations through actions. Pages/components must not call Drizzle directly.
- All mutation boundaries use Zod schemas.
- All admin writes enforce server-side role checks. Navigation hiding is not sufficient.
- Action/service result shape should follow the existing user-management pattern: `success`, `values`, `fieldErrors`, `formError`, `retryable`, and success `message`.
- Public/draft/published read paths must remain separable. This story can create the persisted admin editable source, but it must not preempt the explicit draft/preview/publish behavior from Story 2.4.
- Full revision capture belongs to later Epic 2 work. Story 2.1 may store `updatedBy`/`updatedAt`, but must not create an incomplete revision UI or fake audit history.

### UX Requirements

- Settings editor must feel like an internal work tool: dense, calm, scannable, no landing-page hero treatment, no decorative gradients, no oversized marketing cards.
- Form fields require persistent labels, required markers, helper/error text near the field, visible focus and field-level validation.
- Group fields by user intent:
  - Company identity: company name, short name, slogan, description.
  - Contact channels: hotline, email, address.
  - Service availability: working hours, online support hours, response commitment.
- Dirty state must be visible. Leaving the page with unsaved changes should trigger confirmation.
- Save failures must preserve input and show a retryable message such as `Chưa lưu được cài đặt. Thử lại.`
- Validation errors must appear beside fields, not only in a toast or top-level summary.
- Permission denial copy must be direct and must not leak hidden settings payloads.
- Buttons must keep 44px minimum target size and visible focus via existing shared admin classes.
- Every status/message should include text, not color alone.

### Story Scope Boundaries

Do include:

- Company/contact settings schema, query/service/action, Admin settings form, validation, persistence, route/action denial, focused tests.
- Transitional defaults from `src/config/site.ts`.
- Existing public pages remaining safe while the admin settings source is introduced.

Do not include:

- Zalo/Facebook URL editing, logo, favicon or default SEO editing; that is Story 2.2.
- Media URL/asset reference handling beyond non-editable fallback; that is Story 2.3.
- Save draft, preview, publish, published-only public rendering or publication timestamps; that is Story 2.4.
- Revision history list/snapshots/restore/diff; that is Story 2.5 and later.
- Full media library, upload provider, notifications, export, approval workflow or detailed permissions.

### Suggested Data Contract

Use this as the canonical implementation target unless code inspection reveals a smaller compatible shape:

```ts
export interface CompanyContactSettingsValues {
  companyName: string;
  shortName: string;
  slogan: string;
  description: string;
  hotline: string;
  email: string;
  address: string;
  workingHours: string;
  onlineSupportHours: string;
  responseCommitment: string;
}
```

Suggested field constraints:

- `companyName`: required, trimmed, max 160.
- `shortName`: required, trimmed, max 40.
- `slogan`: required, trimmed, max 220.
- `description`: required, trimmed, max 600.
- `hotline`: required, trimmed, max 40, phone-like validation with at least 8 digits after stripping separators.
- `email`: required, trimmed, valid email, max 254.
- `address`: required, trimmed, max 300.
- `workingHours`: required, trimmed, max 160.
- `onlineSupportHours`: required, trimmed, max 160.
- `responseCommitment`: required, trimmed, max 160.

Suggested singleton table:

```ts
export const siteSettings = pgTable("site_settings", {
  id: text("id").primaryKey(),
  companyName: text("company_name").notNull(),
  shortName: text("short_name").notNull(),
  slogan: text("slogan").notNull(),
  description: text("description").notNull(),
  hotline: text("hotline").notNull(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  workingHours: text("working_hours").notNull(),
  onlineSupportHours: text("online_support_hours").notNull(),
  responseCommitment: text("response_commitment").notNull(),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
```

Use a fixed id such as `global` for the singleton. The query helper should return config-derived defaults if no row exists yet. The service should upsert `global` and return the saved values.

### Previous Story Intelligence

- Story 1.6 created the shared admin UX foundation. Reuse it; do not create new one-off settings form styles.
- Story 1.6 code review fixed inline message live-region semantics, invalid field styling, primary save button usage and 44px target-size checks. Preserve those patterns.
- Story 1.5 established role enforcement and direct non-Admin denial expectations. Settings actions must be denied server-side just like user management actions.
- Existing tests rely on Vietnamese labels and accessible role queries. New settings tests should use visible labels and roles rather than brittle selectors when possible.
- DB-backed E2E flows currently skip locally without `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Deferred accessibility/test hygiene exists in `_bmad-output/implementation-artifacts/deferred-work.md`; do not silently expand this story to fix unrelated deferred work.

### Latest Technical Information

Verified from local `package.json` on 2026-06-21:

- `astro`: 6.4.8
- `@astrojs/vercel`: 10.0.8
- `better-auth`: 1.6.20
- `@better-auth/drizzle-adapter`: 1.6.20
- `drizzle-orm`: 0.45.2
- `drizzle-kit`: 0.31.10
- `pg`: 8.22.0
- `zod`: 4.4.3
- `@playwright/test` / `playwright`: 1.61.0
- `@lucide/astro`: 1.21.0
- React, React Hook Form, TanStack Query and `@astrojs/react` are not installed in the current project. Do not add them for this moderate settings form without a clear implementation need.

### Expected File Changes

Likely new files:

- `src/db/schema/settings.ts`
- `src/server/settings/settings.types.ts`
- `src/server/settings/schemas.ts`
- `src/server/settings/queries.ts`
- `src/server/settings/service.ts`
- `src/actions/settings.ts`
- `src/components/admin/settings/CompanyContactSettingsForm.astro`
- `tests/e2e/admin-settings.spec.ts`
- New Drizzle migration under `drizzle/`

Likely updates:

- `src/db/schema/index.ts`
- `src/actions/index.ts`
- `src/pages/admin/settings.astro`
- Possibly `.env.example` only if migration/test instructions need a documented setting-specific env var, which is not expected for this story.

Avoid:

- Editing `src/config/site.ts` to store admin-entered values.
- Editing public page/component behavior unless a safe fallback reader is intentionally added and tested.
- New routes outside `/admin/settings`.
- New REST endpoints.
- Full generic design-system or React dependency work.
- Revision/publish/media/SEO code that belongs to later stories.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` if route permissions/nav expectations change.

Recommended:

- `npm run test:e2e -- tests/e2e/admin-users.spec.ts --workers=1 --reporter=line` if shared action/result helpers or admin form primitives are touched.
- Full `npm run test:e2e -- --workers=1 --reporter=line` when local runtime permits.

Tests must prove:

- Admin can see the settings editor with all ten fields and required markers.
- Valid save persists through settings service and reload shows saved values.
- Missing required values, invalid email and invalid hotline show field-level errors and do not overwrite saved settings.
- Save failure preserves attempted values and marks the error retryable.
- Editor and Sales cannot direct-open settings and cannot direct-post the action.
- Settings UI uses shared admin primitives and keeps accessible labels/focus/error wiring.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 2.1: Manage Company and Contact Settings`
- Epic 2 context: `_bmad-output/planning-artifacts/epics.md#Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation`
- PRD Global Settings model: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.3 Content Model Overview`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD FR-6: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.2 Site Settings and Brand Management`
- PRD NFR-6/NFR-7: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`
- Architecture data/API/security patterns: `_bmad-output/planning-artifacts/architecture.md#Core Architectural Decisions`
- Architecture project structure and Global Settings mapping: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- UX component behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- UX state behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX visual components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Implementation readiness note: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md#UX-Alignment-Assessment`
- Previous story context: `_bmad-output/implementation-artifacts/1-6-admin-ux-foundation-and-shared-component-patterns.md`
- Deferred work context: `_bmad-output/implementation-artifacts/deferred-work.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.6, current repository inspection and installed package inspection.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` — RED run failed as expected before implementation because `src/server/settings/queries` did not exist.
- `$env:DATABASE_URL='postgresql://user:password@localhost:5432/psb_test'; npm run db:generate` — generated Drizzle migration `drizzle/0004_ambiguous_nocturne.sql` and metadata snapshot for `site_settings`.
- `npm run check` — passed after fixing Astro action-result narrowing and dirty-leave script warning.
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` — passed: 7 passed, 4 skipped DB-backed flows.
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` — passed: 4 passed, 4 skipped DB-backed flows.
- `npm run build` — passed.
- `npm run test:e2e -- --workers=1 --reporter=line` — passed: 29 passed, 19 skipped. Skipped DB-backed flows require the existing local env set: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Code review patch verification: `npm run check` passed; `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 7 passed and 4 skipped DB-backed flows; `npm run build` passed.

### Completion Notes List

- Added a singleton DB-backed `site_settings` model with Drizzle migration, snake_case DB columns, camelCase TypeScript values, `created_at`, `updated_at`, and `updated_by_user_id`.
- Added settings contracts, query fallback from `src/config/site.ts`, atomic upsert service handling, and Admin-only Astro Action mutation boundary.
- Replaced `/admin/settings` placeholder with a server-rendered Admin settings editor using shared Story 1.6 admin primitives, field-level validation, retryable failure handling, dirty-state indicator, and unsaved-leave confirmation.
- Preserved current public-site behavior by keeping `src/config/site.ts` as the transitional public/static fallback and limiting persisted settings reads to the admin settings flow for this story.
- Added focused Playwright coverage for schema validation, route permission model, shared UI primitive usage, failure preservation contract, and optional DB-backed Admin/Editor/Sales flows.

### File List

- `_bmad-output/implementation-artifacts/2-1-manage-company-and-contact-settings.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0004_ambiguous_nocturne.sql`
- `drizzle/meta/0004_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/index.ts`
- `src/actions/settings.ts`
- `src/components/admin/settings/CompanyContactSettingsForm.astro`
- `src/db/schema/index.ts`
- `src/db/schema/settings.ts`
- `src/pages/admin/settings.astro`
- `src/server/settings/queries.ts`
- `src/server/settings/schemas.ts`
- `src/server/settings/service.ts`
- `src/server/settings/settings.types.ts`
- `tests/e2e/admin-settings.spec.ts`

## Change Log

- 2026-06-21: Created Story 2.1 and marked it ready for development.
- 2026-06-21: Implemented Story 2.1 settings persistence, admin editor, action boundary, migration, and verification; marked ready for review.
- 2026-06-21: Applied code review patch for missing submitted settings fields and marked story done.
