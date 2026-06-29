---
baseline_commit: NO_VCS
---

# Story 2.4: Draft, Preview and Publish Global Settings

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin,  
I want to save drafts, preview and publish global settings,  
so that public shared information changes only when I explicitly publish it.

## Acceptance Criteria

1. Given Admin edits global settings, when they save draft, then draft values are persisted for admin review, and the Public Website continues to use the previously published values.
2. Given draft settings exist, when Admin previews them, then the preview uses draft data in an authenticated admin context, and the preview does not expose draft values to unauthenticated public visitors.
3. Given required publish fields are missing or invalid, when Admin attempts to publish, then publish is blocked with a checklist of missing/invalid fields, and the checklist links or points back to the relevant fields.
4. Given draft settings pass validation, when Admin publishes, then the published settings become the source for public rendering, and a published timestamp and editor identity are recorded.
5. Given publish fails due to a transient error, when the action returns failure, then the draft remains intact, and the user can retry without retyping fields.

## Tasks / Subtasks

- [x] Add a published global settings data model separate from the draft singleton (AC: 1, 4, 5)
  - [x] Keep the existing `site_settings` row as the admin draft/current working copy used by `/admin/settings`.
  - [x] Add a separate published snapshot table in `src/db/schema/settings.ts`, recommended name `published_site_settings`, keyed by `id = "global"`.
  - [x] Include all publishable fields from Stories 2.1 and 2.2: company/contact fields, `zaloUrl`, `facebookUrl`, `logoRef`, `faviconRef`, `defaultSeoTitle`, `defaultMetaDescription`.
  - [x] Record `published_by_user_id` with `onDelete: "set null"` and `published_at` with timezone. Join or map enough user identity for admin display when possible.
  - [x] Use snake_case DB columns and camelCase TypeScript fields. Generate a Drizzle migration under `drizzle/`; do not hand-write it unless `drizzle-kit generate` cannot run.
  - [x] Preserve empty optional brand/social/media fields as empty strings or null consistently through query helpers; public rendering must never receive raw `null`.

- [x] Add draft, published and publish-state read models (AC: 1, 2, 4)
  - [x] Add a combined `GlobalSettingsValues` type in `src/server/settings/settings.types.ts` that merges `CompanyContactSettingsValues` and `BrandSeoSettingsValues`.
  - [x] Add published metadata/read-model types such as `PublishedGlobalSettings`, `GlobalSettingsPublishState` and `PublishGlobalSettingsResult`.
  - [x] Add query helpers in `src/server/settings/queries.ts` or a focused `src/server/settings/public.ts`:
    - [x] `getDraftGlobalSettings()` combines current company/contact and brand/SEO draft values from `site_settings`, falling back to `siteConfig` defaults when no row exists.
    - [x] `getPublishedGlobalSettings()` reads only `published_site_settings`; when no published row exists, it falls back to `siteConfig` defaults and marks the source as fallback/unpublished.
    - [x] `getGlobalSettingsPublishState()` returns draft values, published values/metadata and whether the draft has changes newer than the published snapshot.
  - [x] Public routes/components must call the published read path only. Admin pages and preview may call draft read paths.

- [x] Convert existing settings saves into explicit draft saves (AC: 1, 5)
  - [x] Keep both existing settings forms on `/admin/settings`, but update UI copy and success messages so they say draft/save draft instead of implying immediate public publish.
  - [x] Existing `updateCompanyContactSettings` and `updateBrandSeoSettings` services/actions may keep their names for a smaller diff, but their documented behavior in this story is "save draft".
  - [x] Do not trust hidden form fields or client state for draft/publish. Server reads and writes the singleton draft row.
  - [x] Continue preserving attempted values after validation failures or retryable save failures.
  - [x] Preserve Story 2.1/2.2 field-level validation unless implementation intentionally introduces a looser draft schema. If draft save remains strict, publish validation must still be a second server-side gate.

- [x] Add publish validation and publish action (AC: 3, 4, 5)
  - [x] Add `publishGlobalSettings()` in `src/server/settings/service.ts`.
  - [x] Publish action must read the current draft server-side, validate the full combined global settings payload and upsert `published_site_settings` only after validation passes.
  - [x] Add `settings.publishGlobalSettings` in `src/actions/settings.ts`. It should require `ADMIN_ONLY_ROLES`, accept no user-submitted content payload, and pass the authenticated actor id to the service.
  - [x] Return structured results consistent with current style: `success`, `values` or `publishedValues`, `message`, optional `blockers`, `formError`, `retryable`.
  - [x] Publish blockers must identify field label, section/form, message and a target field id or href such as `#settings-companyName` or `#brand-seo-defaultSeoTitle`.
  - [x] On transient publish failure, catch the persistence error, return `retryable: true`, leave `site_settings` draft untouched and do not partially overwrite `published_site_settings`.
  - [x] Do not create a revision table, diff UI or restore behavior in this story. Story 2.5 owns revision foundation.

- [x] Add an authenticated draft preview for global settings (AC: 2)
  - [x] Add a protected preview route such as `src/pages/admin/preview/settings.astro`.
  - [x] Guard this route with `requireRole(ADMIN_ONLY_ROLES, Astro.request.headers)` because Website Settings are Admin-only even though generic content preview routes may later allow Editor.
  - [x] If `src/server/auth/permissions.ts` needs a route-map entry for `/admin/preview/settings`, put the Admin-only specific route before the generic `/admin/preview` prefix.
  - [x] Preview must render draft settings in an admin context and communicate that it is a draft preview, not a public page.
  - [x] Preview should focus on affected global surfaces: metadata/default SEO, header identity/contact, footer company/contact and contact-page links/response copy.
  - [x] Unauthenticated, Editor and Sales access to the settings preview must redirect or show no-permission without rendering draft values.

- [x] Wire published settings into public shared rendering safely (AC: 1, 4)
  - [x] Update public-safe rendering paths to use `getPublishedGlobalSettings()` and never the draft helpers.
  - [x] Likely public files to update: `src/layouts/BaseLayout.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, and `src/pages/lien-he.astro`.
  - [x] Keep static route/navigation values from `src/config/site.ts` where they are not editable in global settings, such as navigation labels, `consultationUrl` and `pricingUrl`.
  - [x] Base metadata should use published `defaultSeoTitle` and `defaultMetaDescription` as defaults while preserving page-specific title/description props.
  - [x] Header/footer/contact should use published company/contact/social/asset values. If optional `zaloUrl`, `facebookUrl`, `logoRef` or `faviconRef` are blank, render a safe fallback or omit the broken link; do not emit empty public `href=""`.
  - [x] Public pages must continue to render correctly when the database has no published settings row, using current `siteConfig` fallback values.

- [x] Add publish controls and status UI on `/admin/settings` (AC: 1, 3, 4, 5)
  - [x] Add a compact publish/status panel using existing primitives (`AdminPanel`, `AdminInlineMessage`, `.admin-button-primary`, `.admin-button-secondary`, `.admin-status-badge`).
  - [x] Show draft status, current published timestamp/editor when available and whether draft changes are waiting to publish.
  - [x] Provide a secondary "Preview draft" link/button and one primary "Publish global settings" action.
  - [x] Show publish blockers as a checklist with links or clear references back to the exact field/form.
  - [x] Use direct Vietnamese operational copy: e.g. `Đã lưu nháp.`, `Chưa thể xuất bản. Kiểm tra 3 trường bắt buộc.`, `Cài đặt công khai đã được cập nhật.`
  - [x] Do not add approval workflow, multi-step publish, revision restore, diff UI, public staging URL or notification integration.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-settings.spec.ts` or add a focused public/settings suite for draft/publish behavior.
  - [x] Test schema/migration includes `published_site_settings` and all published fields plus `published_by_user_id` and `published_at`.
  - [x] Test `getPublishedGlobalSettings()` falls back to `siteConfig` when no published row exists.
  - [x] Test saving a draft does not change the published read model.
  - [x] Test `publishGlobalSettings()` copies validated draft values to the published table and records actor/timestamp.
  - [x] Test publish blockers for missing/invalid required publish fields and that blockers include target field ids or anchors.
  - [x] Test transient publish failure is retryable and does not mutate draft values.
  - [x] Test `/admin/preview/settings` uses draft values for Admin and denies unauthenticated/Editor/Sales access without leaking draft values.
  - [x] Test public rendering uses the previous published values after a new draft save, then uses the new values only after publish.
  - [x] Test direct-post publish by Editor/Sales is denied with otherwise-valid context and does not mutate published settings.
  - [x] Keep Story 2.1, 2.2 and 2.3 regression expectations passing.
  - [x] Run `npm run check`, `npm run build`, `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line`, and full Playwright when local runtime permits. Run `tests/e2e/admin-shell.spec.ts` if route permissions/nav are changed.

### Review Findings

- [x] [Review][Patch] Publish validation defaults nullable required SEO fields instead of blocking them [src/server/settings/queries.ts:144]
- [x] [Review][Patch] Settings preview trailing slash matches generic preview permissions [src/server/auth/permissions.ts:129]
- [x] [Review][Patch] DB-backed settings E2E happy paths still target old save-draft labels/messages [tests/e2e/admin-settings.spec.ts:803]
- [x] [Review][Patch] Missing positive browser coverage for draft-save then publish-to-public isolation [tests/e2e/admin-settings.spec.ts:508]
- [x] [Review][Patch] Contact page and layout read published settings separately in one request [src/pages/lien-he.astro:12]
- [x] [Review][Patch] Publish authorization error message is mojibake [src/actions/settings.ts:70]
- [x] [Review][Patch] Publish can race with a concurrent draft save and hide unpublished changes [src/server/settings/service.ts:362]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6 and Stories 2.1 through 2.3 are done. The workspace is not a Git repository, so use `baseline_commit: NO_VCS` and rely on story/code inspection rather than git history.
- Sprint selected this story because `2-4-draft-preview-and-publish-global-settings` is the first `backlog` story in `_bmad-output/implementation-artifacts/sprint-status.yaml`.
- `site_settings` currently stores the admin-saved singleton values directly. It has company/contact fields from Story 2.1 plus brand/SEO/media reference fields from Story 2.2.
- `/admin/settings` currently renders two separate forms:
  - `CompanyContactSettingsForm.astro` posts to `actions.settings.updateCompanyContactSettings`.
  - `BrandSeoSettingsForm.astro` posts to `actions.settings.updateBrandSeoSettings`.
- Existing settings service upserts `id = "global"` into `site_settings`. That row should become the draft working copy for this story.
- Existing public surfaces still use `src/config/site.ts` directly:
  - `BaseLayout.astro` uses default title/description from `siteConfig`.
  - `Header.astro` uses `navigation`, `siteConfig.name`, `fullName`, `phone` and `consultationUrl`.
  - `Footer.astro` uses company/contact fields from `siteConfig`.
  - `src/pages/lien-he.astro` uses contact/social/response fields from `siteConfig`.
  - `src/pages/index.astro` uses `pricingUrl` and `consultationUrl`; those route constants are not part of global settings and can stay static.
- `src/server/auth/permissions.ts` already has a generic `/admin/preview` prefix for `CONTENT_ADMIN_ROLES`. Settings preview must be Admin-only at the route guard, and preferably in the route map too.
- Story 2.3 added `src/server/media/schemas.ts` and fixed media reference validation. Reuse it; do not duplicate logo/favicon validators.
- Current Vietnamese string literals show mojibake in some PowerShell output. Preserve existing file encoding behavior and verify tests against actual rendered labels.

### Story Scope Boundaries

Do include:

- A safe separation between draft global settings and published global settings.
- Admin-only draft save, preview and publish for global settings.
- Public read path that reads only the published snapshot and falls back to `siteConfig` before first publish.
- Publish blockers, publish timestamp/editor metadata and retryable publish failure behavior.
- Focused tests for draft/public isolation and preview access denial.

Do not include:

- Revision table, read-only revision list, snapshot history UI, restore or diff behavior. Story 2.5 owns revision foundation.
- Page Content, Pricing, Sample Website, Knowledge or Lead publish flows.
- Approval workflow, scheduled publishing, multi-user review, notification integration or public staging URLs.
- Full Media Library, upload provider, picker, media deletion/reference usage tracking or asset rename.
- Editing `src/config/site.ts` to store admin-entered values.
- A new REST API layer. Use Astro Actions and protected Astro routes.

### Recommended Data Contract

Use explicit draft/published naming so future stories do not accidentally read drafts publicly.

```ts
export interface GlobalSettingsValues
  extends CompanyContactSettingsValues,
    BrandSeoSettingsValues {}

export interface PublishedGlobalSettings extends GlobalSettingsValues {
  source: "published" | "fallback";
  publishedAt: Date | null;
  publishedAtLabel: string;
  publishedByUserId: string | null;
  publishedByEmail: string | null;
}

export interface PublishBlocker {
  field: keyof GlobalSettingsValues;
  label: string;
  message: string;
  targetId: string;
  section: "companyContact" | "brandSeo";
}
```

Recommended published table shape:

```ts
export const publishedSiteSettings = pgTable("published_site_settings", {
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
  zaloUrl: text("zalo_url").notNull(),
  facebookUrl: text("facebook_url").notNull(),
  logoRef: text("logo_ref").notNull(),
  faviconRef: text("favicon_ref").notNull(),
  defaultSeoTitle: text("default_seo_title").notNull(),
  defaultMetaDescription: text("default_meta_description").notNull(),
  publishedByUserId: text("published_by_user_id").references(() => user.id, { onDelete: "set null" }),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
});
```

Alternative duplicate-column-in-`site_settings` designs are acceptable only if they keep public/draft reads impossible to confuse and tests prove draft saves do not change public output.

### Publish Validation Rules

- Publish must validate the combined draft with both existing schemas:
  - `updateCompanyContactSettingsSchema`
  - `updateBrandSeoSettingsSchema`
- Publish must not trust the browser-submitted form payload. Read draft values from server-side query helpers.
- Optional links/assets may be blank. Required publish fields are all company/contact fields plus `defaultSeoTitle` and `defaultMetaDescription`.
- Publish blockers should be deterministic and useful for the UI. Convert Zod issues into checklist items with field labels and target ids.
- If draft save remains strict, keep publish validation anyway. It protects legacy rows, manual DB edits, future looser draft behavior and direct action calls.

### Architecture Guardrails

- Astro pages load read models through server query helpers; UI components do not call Drizzle directly.
- Admin writes go through Astro Actions, Zod validation or server-side publish validation, `requireRole`, domain service and Drizzle.
- Public routes must read only published content through a public-safe helper. Never import draft/admin helpers into public components by accident.
- Settings preview is a protected admin route. Do not create public preview tokens or unauthenticated draft URLs.
- DB schema belongs under `src/db/schema`; migrations are generated to `drizzle/` from `drizzle.config.ts`.
- Database/table/column names use snake_case; TypeScript/action payloads use camelCase.
- Do not introduce React, React Hook Form, TanStack Query or a UI library for this story unless implementation proves the existing Astro forms cannot meet the UX requirements.

### UX Requirements

- Keep `/admin/settings` a dense internal tool: no hero layout, decorative gradients, marketing copy or nested cards.
- Use existing admin primitives and classes created in Story 1.6 and extended in Stories 2.1 through 2.3.
- Draft state must be visible. The admin should understand whether values are saved as draft, published, or waiting to publish.
- Preview must be clearly labeled as draft/admin-only. It can be a focused preview of global surfaces rather than a full public staging site.
- Publish blockers must list missing/invalid fields and point back to the related form field. Do not rely on a toast alone.
- Save/publish failures must preserve input/draft state and offer retry.
- Every status/message must include text, not color alone.
- Buttons/links must retain 44px touch target and visible focus.

### Previous Story Intelligence

- Story 2.1 established the company/contact settings singleton, `SITE_SETTINGS_ID = "global"`, upsert style and submitted-value preservation using `formData.has(field) ? String(formData.get(field)) : ""`.
- Story 2.2 added brand/SEO fields to the same singleton and created a second form on `/admin/settings`; tests must scope assertions to the intended form.
- Story 2.2 review fixed direct-post tests so non-Admin authorization failures cannot be masked by invalid form payloads. Continue using otherwise-valid payloads for permission tests.
- Story 2.3 intentionally avoided draft/publish/public rendering. This story owns public-safe reads for settings.
- Story 2.3 review fixed backslash/protocol-relative media reference validation and `altText` optional behavior. Keep those tests passing.
- Existing DB-backed E2E flows skip locally without env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.
- The workspace has no git repository, so no commit history is available.

### Latest Technical Information

Verified from local `package.json`, `npm view` and official docs on 2026-06-21:

- `astro`: local `^6.4.8`, latest `6.4.8`
- `@astrojs/vercel`: local `^10.0.8`, latest `10.0.8`
- `drizzle-orm`: local `^0.45.2`, latest `0.45.2`
- `drizzle-kit`: local `^0.31.10`, latest `0.31.10`
- `zod`: local `^4.4.3`, latest `4.4.3`
- `better-auth` / `@better-auth/drizzle-adapter`: local `^1.6.20`, latest `1.6.20`
- `@playwright/test` / `playwright`: local `^1.61.0`, latest `1.61.0`

Official docs checked:

- Astro Actions support type-safe backend functions, form actions, input validation and server-side handlers. Source: https://docs.astro.build/en/guides/actions/
- Astro routing supports on-demand rendered routes with `export const prerender = false` when needed. Source: https://docs.astro.build/en/guides/routing/
- Drizzle transactions can group statements and roll back as one logical unit; use this if publish later grows to multiple writes. Source: https://orm.drizzle.team/docs/transactions
- Drizzle PostgreSQL column docs include `jsonb` and typed `.$type<...>()`; useful for later revision snapshots, but this story should prefer explicit columns for the current published settings row. Source: https://orm.drizzle.team/docs/column-types/pg
- Zod supports `safeParse` and path-aware refinements; use issue paths to build publish blockers. Source: https://zod.dev/api

### Expected File Changes

Likely new files:

- `src/pages/admin/preview/settings.astro`
- Optional: `src/server/settings/public.ts`
- New Drizzle migration and snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/2-4-draft-preview-and-publish-global-settings.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/db/schema/settings.ts`
- `src/server/settings/settings.types.ts`
- `src/server/settings/schemas.ts`
- `src/server/settings/queries.ts`
- `src/server/settings/service.ts`
- `src/actions/settings.ts`
- `src/pages/admin/settings.astro`
- `src/components/admin/settings/CompanyContactSettingsForm.astro`
- `src/components/admin/settings/BrandSeoSettingsForm.astro`
- `src/server/auth/permissions.ts` if route-map specificity is updated for settings preview
- `src/layouts/BaseLayout.astro`
- `src/components/Header.astro`
- `src/components/Footer.astro`
- `src/pages/lien-he.astro`
- `tests/e2e/admin-settings.spec.ts`
- `tests/e2e/admin-shell.spec.ts` if permission model changes
- `drizzle/meta/_journal.json`

Avoid:

- `src/config/site.ts` for admin-entered values.
- New public preview routes.
- `src/pages/api/*` endpoints for settings publish/preview.
- Revision restore/diff/history UI.
- React islands or new dependencies unless genuinely necessary.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --workers=1 --reporter=line`

Recommended:

- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --workers=1 --reporter=line` if `src/server/auth/permissions.ts` changes.
- Full `npm run test:e2e -- --workers=1 --reporter=line` before moving to review.

Tests must prove:

- Draft saves persist in admin but do not alter public published output.
- Published settings are the only DB settings read by public pages.
- Public rendering falls back to `siteConfig` before first publish.
- Admin preview uses draft data; unauthenticated/Editor/Sales cannot see draft preview data.
- Publish blockers include missing/invalid field labels and target ids/anchors.
- Publish success records `publishedAt` and `publishedByUserId`.
- Publish failure is retryable and leaves draft intact.
- Existing Story 2.1/2.2 form validation and Story 2.3 media validation remain green.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 2.4: Draft, Preview and Publish Global Settings`
- Epic 2 context: `_bmad-output/planning-artifacts/epics.md#Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation`
- Previous story context: `_bmad-output/implementation-artifacts/2-3-minimal-media-url-and-asset-reference-handling.md`
- Earlier settings context: `_bmad-output/implementation-artifacts/2-1-manage-company-and-contact-settings.md` and `_bmad-output/implementation-artifacts/2-2-manage-brand-links-logo-favicon-and-default-seo.md`
- PRD Global Settings and publishing: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- PRD role matrix: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#4.4 Role-Permission Matrix`
- Architecture API/public/draft pattern: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- Architecture service/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- UX publishing safety: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Publishing Safety`
- UX state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX visual components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Implementation readiness: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, architecture, UX design, epics, implementation readiness report, completed Stories 1.1 through 1.6 and 2.1 through 2.3, current repository inspection, installed package inspection, npm registry version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run db:generate` with temporary local `DATABASE_URL` generated `drizzle/0007_smiling_the_initiative.sql`.
- `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- `npm run build` - passed, server build complete.
- `npm run test:e2e -- tests/e2e/admin-settings.spec.ts --project=chromium` - passed, 23 passed / 7 skipped.
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium` - passed, 4 passed / 4 skipped.
- `npm run test:e2e -- --project=chromium` - passed, 52 passed / 25 skipped.

### Completion Notes List

- Added a separate `published_site_settings` snapshot table and kept `site_settings` as the Admin draft singleton.
- Added draft, published and publish-state read models, plus publish validation/action with structured blockers and retryable failure results.
- Updated `/admin/settings` copy and controls for explicit save-draft, preview and publish flow.
- Added Admin-only `/admin/preview/settings` and route-map specificity before generic preview routes.
- Wired public layout/header/footer/contact page to published settings only, with safe `siteConfig` fallback before first publish and when local DB env is unavailable.
- Applied code review patches for legacy null SEO publish blockers, draft/publish serialization, preview trailing-slash permissions, one-read contact page settings, current save-draft E2E copy, publish-to-public browser coverage and the publish authorization UTF-8 message.
- DB-backed browser flows remain skipped in local runs without the configured DB/auth test environment; model/static/contract tests and full non-DB suite passed.

### File List

- `_bmad-output/implementation-artifacts/2-4-draft-preview-and-publish-global-settings.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0007_smiling_the_initiative.sql`
- `drizzle/meta/0007_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/db/schema/settings.ts`
- `src/server/settings/settings.types.ts`
- `src/server/settings/queries.ts`
- `src/server/settings/service.ts`
- `src/actions/settings.ts`
- `src/pages/admin/settings.astro`
- `src/pages/admin/preview/settings.astro`
- `src/components/admin/settings/CompanyContactSettingsForm.astro`
- `src/components/admin/settings/BrandSeoSettingsForm.astro`
- `src/components/admin/settings/PublishSettingsPanel.astro`
- `src/server/auth/permissions.ts`
- `src/layouts/BaseLayout.astro`
- `src/components/Header.astro`
- `src/components/Footer.astro`
- `src/pages/lien-he.astro`
- `tests/e2e/admin-settings.spec.ts`

## Change Log

- 2026-06-21: Created Story 2.4 and marked it ready for development.
- 2026-06-21: Implemented draft/published settings split, Admin preview/publish flow, public published rendering path and verification; moved story to review.
- 2026-06-21: Applied all code review patch findings, reverified, and moved story to done.
