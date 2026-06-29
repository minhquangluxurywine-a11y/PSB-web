---
baseline_commit: NO_VCS
---

# Story 2.2: Manage Brand Links, Logo, Favicon and Default SEO

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin,  
I want to manage brand links, identity assets and default SEO settings,  
so that PSB's public website identity can be updated safely from the admin.

## Acceptance Criteria

1. Given an authenticated Admin, when they open the brand and SEO section of Website Settings, then they can edit Zalo URL, Facebook URL, logo reference, favicon reference, default SEO title and default meta description, and each field uses a persistent Vietnamese label and helper text where needed.
2. Given Admin enters invalid Zalo/Facebook URLs, when they save, then URL field-level errors are shown, and invalid links are not persisted.
3. Given Admin selects or enters an unsupported logo/favicon reference, when they save, then the form shows the allowed media format/size guidance, and preserves the attempted input for correction.
4. Given Admin saves valid brand and SEO settings, when the settings page reloads, then the saved values are displayed, and public-safe readers can use the latest published version when rendering public pages once Story 2.4 adds publish state.
5. Given an Editor or Sales user, when they attempt to mutate brand/SEO settings, then the action is denied server-side, and the response does not expose hidden settings payloads.

## Tasks / Subtasks

- [x] Extend the settings persistence model for brand and SEO fields (AC: 1, 4)
  - [x] Update `src/db/schema/settings.ts` to add nullable columns on the existing singleton `site_settings` table: `zalo_url`, `facebook_url`, `logo_ref`, `favicon_ref`, `default_seo_title`, `default_meta_description`.
  - [x] Generate and keep a new Drizzle migration under `drizzle/`; the migration must be additive-safe for existing rows created by Story 2.1.
  - [x] Keep DB column names snake_case and TypeScript values camelCase.
  - [x] Do not create a second settings table, media table, SEO table, or publish/revision table in this story.
  - [x] Preserve Story 2.1 fields and behavior exactly: company/contact settings must still save, validate, reload and fall back to `src/config/site.ts`.

- [x] Add brand/SEO settings contracts and fallback mapping (AC: 1, 2, 3, 4)
  - [x] Add `BrandSeoSettingsValues`, field-error types and update-result types in `src/server/settings/settings.types.ts`.
  - [x] Add a Zod schema in `src/server/settings/schemas.ts` for:
    - `zaloUrl`
    - `facebookUrl`
    - `logoRef`
    - `faviconRef`
    - `defaultSeoTitle`
    - `defaultMetaDescription`
  - [x] Normalize all string inputs with `trim()`.
  - [x] Allow blank Zalo/Facebook URLs only when PSB has not configured a final link yet; reject placeholders such as `#`, `javascript:`, non-http protocols, whitespace-only strings and malformed URLs.
  - [x] Validate Zalo/Facebook as `http` or `https` URLs. Prefer `https` in helper copy, but do not block `http` if local/test data needs it.
  - [x] Allow blank `logoRef`/`faviconRef` as a valid fallback to the current text mark/static favicon behavior.
  - [x] If `logoRef` or `faviconRef` is provided, require either an `http(s)` URL or site-root path beginning with `/`.
  - [x] Validate image/reference extensions from the URL/path pathname:
    - Logo: `.svg`, `.png`, `.webp`, `.jpg`, `.jpeg`, `.avif`
    - Favicon: `.ico`, `.svg`, `.png`
  - [x] Reject `data:`, `blob:`, `javascript:`, hash-only values, unsupported extensions and overlong references.
  - [x] Show allowed format and image-size guidance in validation/helper copy. Actual upload byte-size validation belongs to Story 2.3 if upload/reference handling is expanded.
  - [x] Require `defaultSeoTitle` and `defaultMetaDescription`; trim and bound them to practical SEO lengths, for example title max 70 characters and meta description max 170 characters.
  - [x] Add default mapping from `src/config/site.ts`:
    - `zaloUrl`: `siteConfig.zaloUrl`, but convert existing `"#"` placeholder to `""`.
    - `facebookUrl`: `siteConfig.facebookUrl`, but convert existing `"#"` placeholder to `""`.
    - `logoRef`: `""` because the current public header uses a text PSB mark and no `public/` directory exists.
    - `faviconRef`: `""` unless a real committed favicon path exists.
    - `defaultSeoTitle`: `siteConfig.companyName`.
    - `defaultMetaDescription`: `siteConfig.description`.

- [x] Add query/service helpers without breaking the existing singleton insert path (AC: 1, 4)
  - [x] Extend `src/server/settings/queries.ts` with `getDefaultBrandSeoSettingsValues()`, `toBrandSeoSettingsValues(...)` and `getBrandSeoSettings()`.
  - [x] Existing rows from Story 2.1 may have `null` brand/SEO columns; query helpers must return normalized fallback values, not raw `null`.
  - [x] Add `updateBrandSeoSettings(input, { actorUserId })` in `src/server/settings/service.ts`.
  - [x] Because `site_settings` still has non-null company/contact columns, the brand/SEO service must handle an empty table by inserting the Story 2.1 company/contact defaults plus the brand/SEO values.
  - [x] On conflict for `id = "global"`, update only the brand/SEO columns plus `updated_by_user_id` and `updated_at`; do not overwrite company/contact values.
  - [x] Return a structured result consistent with Story 2.1: `success`, `values`, optional `fieldErrors`, `formError`, `retryable`, and success `message`.
  - [x] Catch transient persistence failures and return retryable failure while preserving attempted brand/SEO values.
  - [x] Keep all Drizzle access inside `src/server/settings/*`; `.astro` pages and UI components must not import schema or `db` directly.

- [x] Add the Admin-only Astro Action for brand/SEO mutation (AC: 2, 3, 4, 5)
  - [x] Extend `src/actions/settings.ts` with `settings.updateBrandSeoSettings`.
  - [x] Use `defineAction({ accept: "form", input: updateBrandSeoSettingsSchema, handler })`.
  - [x] Reuse the existing `requireAdminAction(context.request.headers)` pattern before writing.
  - [x] Pass the authenticated actor id to `updateBrandSeoSettings`.
  - [x] Map unauthorized/forbidden action calls to `ActionError` using direct Vietnamese copy, for example `Không có quyền cập nhật nhận diện và SEO website.`
  - [x] The action must never trust hidden form fields, client-side nav visibility, or route UI state for authorization.

- [x] Add the brand and SEO section to `/admin/settings` (AC: 1, 2, 3, 4)
  - [x] Keep the surface under `src/pages/admin/settings.astro`; do not create a new route.
  - [x] Continue to guard the route with `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)`.
  - [x] Load brand/SEO values through `getBrandSeoSettings()`, not by reading Drizzle in the page.
  - [x] Add `src/components/admin/settings/BrandSeoSettingsForm.astro` or an equivalent small component. Prefer a separate form/action from the company/contact form so Story 2.1 behavior remains isolated.
  - [x] Reuse existing Story 1.6 primitives and classes: `AdminPanel`, `AdminInlineMessage`, `.form-field`, `.admin-field-help`, `.admin-field-message-error`, `.admin-button-primary`, `.admin-status-badge`.
  - [x] Group fields by user intent:
    - Social/contact links: Zalo URL, Facebook URL.
    - Identity assets: logo reference, favicon reference.
    - Default SEO: title, meta description.
  - [x] Show persistent Vietnamese labels, helper text, required markers for SEO fields, optional/fallback copy for link and asset fields, field-level errors, `aria-invalid`, and correct `aria-describedby`.
  - [x] Preserve attempted values after validation failure or retryable save failure.
  - [x] Add a visible dirty/unsaved indicator and before-unload confirmation for the brand/SEO form, mirroring `CompanyContactSettingsForm.astro`.
  - [x] Update the page header copy so it no longer says logo/SEO will be handled later once this story is implemented.
  - [x] Use one primary save action for this brand/SEO form. Do not add preview, publish, media picker, upload UI, revision history, restore, or diff behavior in this story.

- [x] Preserve current public-site behavior while preparing for future publish (AC: 4)
  - [x] Do not edit `src/config/site.ts` to store admin-entered values.
  - [x] Do not switch public routes to unversioned draft/admin settings ahead of Story 2.4.
  - [x] `Header.astro`, `Footer.astro`, `BaseLayout.astro`, `src/pages/index.astro`, and `src/pages/lien-he.astro` currently import `siteConfig`; do not regress those public routes.
  - [x] If adding a public-safe settings reader now, it must be fallback-aware, must not expose future draft values, and must be covered by tests. The minimum for this story is persisted admin values that can be consumed safely by the publish flow later.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-settings.spec.ts` for brand/SEO schema validation.
  - [x] Test valid blank optional links/assets, valid Zalo/Facebook URLs, invalid `#`, invalid non-http protocols, invalid URL syntax and rejected script-like values.
  - [x] Test logo/favicon reference validation for supported and unsupported extensions.
  - [x] Test default SEO title/meta description required/max-length behavior.
  - [x] Test fallback mapping from `siteConfig`, including converting existing `"#"` social placeholders to blank form values.
  - [x] Test service failure returns retryable failure and preserves attempted brand/SEO values.
  - [x] Add a service/static contract test that brand/SEO insert-on-empty-table includes company/contact defaults and brand/SEO update-on-existing-row does not overwrite company/contact values.
  - [x] Add static/browser assertions that the new form uses shared admin primitives, field-level errors, dirty-state indicator and `settings.updateBrandSeoSettings`.
  - [x] Add DB-backed E2E when env vars are configured: Admin signs in, opens `/admin/settings`, saves valid brand/SEO values, reloads, and sees the saved values.
  - [x] Add DB-backed E2E or request-level checks that Editor/Sales direct-open `/admin/settings` is denied and direct-posting the brand/SEO action returns 401/403-style failure without changing settings.
  - [x] Keep all Story 2.1 company/contact tests passing.
  - [x] Run `npm run check`, `npm run build`, and targeted Playwright suites. Record skipped DB-backed flows with the existing env-var note style.

### Review Findings

- [x] [Review][Patch] Reject protocol-relative logo/favicon references instead of treating them as site-root paths [src/server/settings/schemas.ts:66]
- [x] [Review][Patch] Scope DB-backed settings assertions to the intended form now that two forms render on `/admin/settings` [tests/e2e/admin-settings.spec.ts:504]
- [x] [Review][Patch] Extend brand URL validation tests to include malformed URL syntax and ordinary non-http protocols [tests/e2e/admin-settings.spec.ts:253]
- [x] [Review][Patch] Prove invalid brand/SEO submissions do not overwrite previously persisted values [tests/e2e/admin-settings.spec.ts:591]
- [x] [Review][Patch] Tighten non-Admin direct-post tests so authorization failures cannot be masked by validation failures and no mutation is proved [tests/e2e/admin-settings.spec.ts:70]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6 and Story 2.1 are done. The workspace is not a Git repository, so implementation should use `baseline_commit: NO_VCS` and rely on file inspection/story history rather than git history.
- Sprint selected this story because `2-2-manage-brand-links-logo-favicon-and-default-seo` is the first `backlog` story in `_bmad-output/implementation-artifacts/sprint-status.yaml`.
- Story 2.1 created the current singleton settings path:
  - `src/db/schema/settings.ts`
  - `src/server/settings/settings.types.ts`
  - `src/server/settings/schemas.ts`
  - `src/server/settings/queries.ts`
  - `src/server/settings/service.ts`
  - `src/actions/settings.ts`
  - `src/components/admin/settings/CompanyContactSettingsForm.astro`
  - `src/pages/admin/settings.astro`
  - `tests/e2e/admin-settings.spec.ts`
  - `drizzle/0004_ambiguous_nocturne.sql`
- Current `site_settings` contains only company/contact fields plus `updated_by_user_id`, `created_at`, and `updated_at`.
- Current `src/actions/index.ts` already exports the `settings` namespace.
- `/admin/settings` is Admin-only through both route guard and central route map. `src/server/auth/permissions.ts` maps `/admin/settings` to `ADMIN_ONLY_ROLES`.
- Existing public components still read `siteConfig` directly:
  - `Header.astro` uses `siteConfig.name`, `fullName`, `phone`, `consultationUrl`, and navigation.
  - `Footer.astro` uses `companyName`, `tagline`, `description`, `phone`, `email`, `address`, `workingHours`, and navigation.
  - `BaseLayout.astro` uses `companyName`, `description`, and `name` for default metadata.
  - `src/pages/index.astro` and `src/pages/lien-he.astro` use `pricingUrl`, `consultationUrl`, `responseTime`, `zaloUrl`, `facebookUrl`, `email`, `phone`, `workingHours`, and `onlineSupport`.
- There is currently no `public/` directory in this workspace. Do not invent committed logo/favicon paths unless implementation also creates/validates the asset path intentionally.
- `siteConfig.zaloUrl` and `siteConfig.facebookUrl` are currently `"#"` placeholders. Treat those as display fallbacks only, not valid persisted URL defaults.
- Current code and tests contain mojibake in some Vietnamese string literals. Prefer preserving the local file's existing encoding style when editing, and verify labels/tests against actual rendered text.

### Architecture Guardrails

- Continue the existing Astro + Tailwind project; do not reinitialize, split admin into another app, add REST endpoints, or convert `/admin` into a SPA.
- Admin mutations use Astro Actions in `src/actions/*`.
- Domain server logic belongs in `src/server/settings/{queries,schemas,service}.ts`.
- DB schema belongs in `src/db/schema/settings.ts`; migrations belong under `drizzle/`.
- Astro pages load read models through query helpers and submit mutations through actions. Pages/components must not call Drizzle directly.
- Every mutation boundary uses Zod and enforces server-side role checks.
- Do not add React, React Hook Form, TanStack Query, a media picker, upload provider, or a UI library for this moderate settings extension.
- Public/draft/published read paths must remain separable. Story 2.4 owns draft/preview/publish semantics for global settings.
- Full revision capture belongs to Story 2.5 and later domain publish stories. This story may update `updatedBy`/`updatedAt`, but must not create fake revision history.

### UX Requirements

- The settings page must feel like a dense internal work tool: no hero/marketing layout, decorative gradients, oversized cards, or public-site sales copy.
- Form fields require persistent labels, helper/error text near the field, visible focus and field-level validation.
- Required SEO fields need clear markers. Optional social/asset fields need clear fallback copy so blank values are understandable.
- Dirty state must be visible. Leaving the page with unsaved brand/SEO changes should trigger confirmation.
- Save failures must preserve input and show a retryable message such as `Chưa lưu được nhận diện và SEO. Thử lại.`
- Validation errors must appear beside fields, not only in a toast or top-level summary.
- Permission denial copy must be direct and must not leak hidden settings payloads.
- Buttons must keep 44px minimum target size and visible focus via existing shared admin classes.
- Every status/message should include text, not color alone.

### Story Scope Boundaries

Do include:

- Brand/social/default SEO fields on the existing settings singleton.
- URL/reference/SEO validation, fallback mapping, Admin-only action, admin form section and focused tests.
- Existing public site remaining safe while admin values become persisted.

Do not include:

- Full Media Library, asset table, media upload, storage provider, drag/drop upload, image optimization, media picker, alt text management, asset deletion, or reference usage tracking. Story 2.3 owns minimal media reference handling and later Epic 7 owns the full media library.
- Save draft, preview, publish, published-only public rendering or publication timestamps. Story 2.4 owns those.
- Revision history list, before/after snapshots, restore or diff. Story 2.5 owns read-only revision foundation.
- Page Content SEO/hero editor. Epic 3 Story 3.2 owns per-page SEO and hero editing.
- Public route rewiring that makes unpublished admin settings immediately visible.
- Editing `src/config/site.ts` to store admin-entered values.

### Suggested Data Contract

Use this as the canonical implementation target unless code inspection reveals a smaller compatible shape:

```ts
export interface BrandSeoSettingsValues {
  zaloUrl: string;
  facebookUrl: string;
  logoRef: string;
  faviconRef: string;
  defaultSeoTitle: string;
  defaultMetaDescription: string;
}
```

Suggested DB additions:

```ts
zaloUrl: text("zalo_url"),
facebookUrl: text("facebook_url"),
logoRef: text("logo_ref"),
faviconRef: text("favicon_ref"),
defaultSeoTitle: text("default_seo_title"),
defaultMetaDescription: text("default_meta_description"),
```

Keep these nullable in the database so existing rows remain valid and query helpers can apply defaults. Form/schema rules can still require SEO title/meta description before save.

Suggested validation constraints:

- `zaloUrl`: optional blank, otherwise trimmed `http(s)` URL, max 2048, reject `#` and script-like values.
- `facebookUrl`: optional blank, otherwise trimmed `http(s)` URL, max 2048, reject `#` and script-like values.
- `logoRef`: optional blank, otherwise `http(s)` URL or `/site/path` with supported logo extension, max 2048.
- `faviconRef`: optional blank, otherwise `http(s)` URL or `/site/path` with supported favicon extension, max 2048.
- `defaultSeoTitle`: required, trimmed, max 70.
- `defaultMetaDescription`: required, trimmed, max 170.

### Previous Story Intelligence

- Story 2.1 intentionally left Zalo/Facebook, logo, favicon, default SEO, publish, media and revision out of scope. This story should fill only the brand/SEO slice.
- Story 2.1 query helpers return transitional defaults from `src/config/site.ts` when no singleton row exists. Reuse that pattern for brand/SEO defaults.
- Story 2.1 service upserts `id = "global"` and returns structured action results. Reuse the same style and `SITE_SETTINGS_ID`.
- Story 2.1 code review fixed a bug where missing submitted fields fell back to defaults after validation failure. Any new settings page POST handling must preserve submitted empty fields with `formData.has(field) ? String(formData.get(field)) : ""`.
- Story 1.6 created shared admin primitives and fixed live-region semantics, invalid field styling, primary save button usage and 44px target checks. Use those primitives; do not add one-off settings styles.
- Story 1.5 established server-side Admin-only mutation enforcement and direct non-Admin denial expectations. Brand/SEO action must be denied server-side like user/settings actions.
- Existing tests rely on visible Vietnamese labels and accessible role queries. New tests should prefer labels/roles over brittle selectors where browser-rendered behavior is involved.
- DB-backed E2E flows skip locally without the existing env set: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- Deferred accessibility/test hygiene exists in `_bmad-output/implementation-artifacts/deferred-work.md`; do not silently expand this story to fix unrelated deferred work.

### Latest Technical Information

Verified from local `package.json` and `npm view` on 2026-06-21:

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
- React, React Hook Form, TanStack Query and `@astrojs/react` are not installed. Do not add them for this story.

Official docs checked on 2026-06-21:

- Astro Actions support type-safe backend functions, HTML form actions, input validation and server-side authorization in handlers. Source: https://docs.astro.build/en/guides/actions/
- Astro Actions API is exposed through `astro:actions`. Source: https://docs.astro.build/en/reference/modules/astro-actions/
- Drizzle Kit owns migration generation/execution through `drizzle-kit generate` and `drizzle-kit migrate`. Source: https://orm.drizzle.team/docs/migrations
- Drizzle PostgreSQL schema uses `pgTable` and column helpers such as `text`. Source: https://orm.drizzle.team/docs/column-types/pg
- Zod provides TypeScript-first validation with built-in email/URL-oriented primitives and safe parsing. Source: https://zod.dev/api
- Better Auth Drizzle adapter remains the auth/database integration used by the project. Source: https://www.better-auth.com/docs/adapters/drizzle

### Expected File Changes

Likely new files:

- `src/components/admin/settings/BrandSeoSettingsForm.astro`
- New Drizzle migration under `drizzle/`

Likely updates:

- `_bmad-output/implementation-artifacts/2-2-manage-brand-links-logo-favicon-and-default-seo.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/db/schema/settings.ts`
- `src/server/settings/settings.types.ts`
- `src/server/settings/schemas.ts`
- `src/server/settings/queries.ts`
- `src/server/settings/service.ts`
- `src/actions/settings.ts`
- `src/pages/admin/settings.astro`
- `tests/e2e/admin-settings.spec.ts`
- `drizzle/meta/_journal.json`
- New `drizzle/meta/*_snapshot.json`

Only if a public-safe reader is intentionally introduced and tested:

- `src/layouts/BaseLayout.astro`
- `src/components/Header.astro`
- `src/components/Footer.astro`
- `src/pages/index.astro`
- `src/pages/lien-he.astro`

Avoid:

- Editing `src/config/site.ts` to store admin-entered values.
- New routes outside `/admin/settings`.
- New REST endpoints.
- New media/upload/storage files.
- Revision/publish code that belongs to later stories.
- React or a new UI dependency.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line`

Recommended:

- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` if route permissions/nav expectations change.
- Full `npm run test:e2e -- --workers=1 --reporter=line` when local runtime permits.

Tests must prove:

- Admin can see the brand/SEO section with all six fields, labels, helper text and required markers where applicable.
- Valid save persists through settings service and reload shows saved values.
- Invalid Zalo/Facebook URL values show field-level errors and do not overwrite saved settings.
- Unsupported logo/favicon references show allowed format/size guidance and preserve attempted input.
- Missing/too-long SEO title/meta description show field-level errors.
- Save failure preserves attempted values and marks the error retryable.
- Editor and Sales cannot direct-open settings and cannot direct-post the brand/SEO action.
- Company/contact settings tests from Story 2.1 still pass.
- Public routes that still use `siteConfig` remain safe if they are touched.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 2.2: Manage Brand Links, Logo, Favicon and Default SEO`
- Epic 2 context: `_bmad-output/planning-artifacts/epics.md#Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation`
- Previous story context: `_bmad-output/implementation-artifacts/2-1-manage-company-and-contact-settings.md`
- PRD Global Settings: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.3 Global Settings`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- PRD NFR-6/NFR-7/NFR-9: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#6. Cross-Cutting Non-Functional Requirements`
- Architecture data/API/security patterns: `_bmad-output/planning-artifacts/architecture.md#Core Architectural Decisions`
- Architecture settings mapping: `_bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping`
- Architecture project boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- UX component behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`
- UX state behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX visual components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Implementation readiness note: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md#UX-Alignment-Assessment`
- Deferred work context: `_bmad-output/implementation-artifacts/deferred-work.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.6 and 2.1, current repository inspection, installed package inspection, npm registry version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED task 1: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` failed as expected on `settings schema and migrations include brand and SEO columns` because `zaloUrl: text("zalo_url")` was not yet present.
- Generated migration: `$env:DATABASE_URL='postgresql://user:password@localhost:5432/psb_test'; npm run db:generate` created `drizzle/0005_military_leader.sql`.
- GREEN task 1: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 8 passed and 4 skipped DB-backed flows.
- RED task 2: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` failed as expected because `getDefaultBrandSeoSettingsValues` was not exported yet.
- GREEN task 2: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 12 passed and 4 skipped DB-backed flows.
- RED task 3: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` failed as expected because `toBrandSeoSettingsValues` was not exported yet.
- GREEN task 3: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 15 passed and 4 skipped DB-backed flows.
- RED task 4: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` failed as expected because `src/actions/settings.ts` did not contain `updateBrandSeoSettings`.
- GREEN task 4: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 15 passed and 4 skipped DB-backed flows.
- RED task 5: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` failed as expected because `src/components/admin/settings/BrandSeoSettingsForm.astro` did not exist.
- GREEN task 5: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 15 passed and 6 skipped DB-backed flows.
- Type check: `npm run check` passed with 0 errors, 0 warnings and 0 hints after fixing test mock typing.
- Public behavior check: `rg -n "siteConfig|getBrandSeoSettings|getCompanyContactSettings|siteSettings|@db" src/components/Header.astro src/components/Footer.astro src/layouts/BaseLayout.astro src/pages/index.astro src/pages/lien-he.astro` confirmed public files still read `siteConfig` and no public route imports settings queries or Drizzle.
- Final type check: `npm run check` passed with 0 errors, 0 warnings and 0 hints after cleaning brand/SEO validation copy.
- Production build: `npm run build` completed successfully.
- Final targeted suite: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 15 passed and 6 skipped DB-backed flows.
- Full Playwright suite: `npm run test:e2e -- --workers=1 --reporter=line` passed with 37 passed and 21 skipped DB-backed flows.
- Code review patch targeted suite: `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line` passed with 16 passed and 6 skipped DB-backed flows.
- Code review patch type check: `npm run check` passed with 0 errors, 0 warnings and 0 hints.
- Code review patch production build: `npm run build` completed successfully.
- Code review patch full Playwright suite: `npm run test:e2e -- --workers=1 --reporter=line` passed with 38 passed and 21 skipped DB-backed flows.

### Completion Notes List

- Added nullable brand/SEO columns to the existing `site_settings` singleton and generated an additive Drizzle migration without introducing new settings/media/SEO tables.
- Added brand/SEO value/result types, Zod validation for social URLs, asset references and SEO metadata, plus fallback defaults from `siteConfig` with `#` social placeholders normalized to blank values.
- Added brand/SEO query mapping with null-safe fallbacks and an upsert service that inserts contact defaults on an empty table while conflict-updating only brand/SEO columns.
- Added the Admin-only Astro Action for brand/SEO updates, reusing server-side role enforcement and passing the authenticated actor id to the service layer.
- Added the brand/SEO settings form to `/admin/settings` with grouped fields, helper/error text, dirty-state handling, separate action wiring and submitted-value preservation.
- Preserved current public-site behavior by keeping public routes/components on `siteConfig` and limiting brand/SEO settings reads to the Admin settings page.
- Added focused model, static and DB-backed E2E coverage for brand/SEO validation, save/reload, retryable failures and non-Admin mutation denial.
- Resolved all code review patch findings by rejecting protocol-relative asset refs, tightening brand validation coverage, scoping two-form assertions, proving invalid saves do not persist and proving non-Admin direct posts do not mutate brand/SEO settings.

### File List

- `_bmad-output/implementation-artifacts/2-2-manage-brand-links-logo-favicon-and-default-seo.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0005_military_leader.sql`
- `drizzle/meta/0005_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/db/schema/settings.ts`
- `src/actions/settings.ts`
- `src/components/admin/settings/BrandSeoSettingsForm.astro`
- `src/pages/admin/settings.astro`
- `src/server/settings/queries.ts`
- `src/server/settings/schemas.ts`
- `src/server/settings/service.ts`
- `src/server/settings/settings.types.ts`
- `tests/e2e/admin-settings.spec.ts`

## Change Log

- 2026-06-21: Created Story 2.2 and marked it ready for development.
- 2026-06-21: Implemented Story 2.2 and moved it to review.
- 2026-06-21: Resolved code review findings and marked Story 2.2 done.
