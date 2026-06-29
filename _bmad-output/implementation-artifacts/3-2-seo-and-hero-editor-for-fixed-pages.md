---
baseline_commit: NO_VCS
---

# Story 3.2: SEO and Hero Editor for Fixed Pages

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an Admin or Editor,  
I want to edit SEO and hero fields for a public page,  
so that each public page can be kept accurate and search-ready.

## Acceptance Criteria

1. Given a content-authorized user opens a page editor, when the editor loads, then it shows fields for SEO title, meta description, hero eyebrow, hero title, hero description, primary CTA, secondary CTA and hero media reference, and fields are grouped by user intent rather than database schema.
2. Given the user enters valid SEO and hero values, when they save draft, then the values are persisted for that page, and the form shows saved/dirty state accurately.
3. Given SEO title/meta description exceed recommended limits, when the user edits those fields, then the UI shows helpful guidance or warnings, and hard validation is applied only where required by product rules.
4. Given a CTA uses an invalid internal route or external URL, when the user saves or publishes, then the relevant CTA field shows a validation error, and invalid CTA values are not published.
5. Given a save fails, when the action returns an error, then all unsaved input remains visible, and the user sees a retryable error.

## Tasks / Subtasks

- [x] Extend the fixed page content data model for SEO/hero draft fields (AC: 1, 2, 3, 4)
  - [x] Update `src/db/schema/pages.ts` with nullable draft columns on the existing `pages` table: `seo_title`, `meta_description`, `hero_eyebrow`, `hero_title`, `hero_description`, `primary_cta_label`, `primary_cta_href`, `secondary_cta_label`, `secondary_cta_href`, and `hero_media_ref`.
  - [x] Keep the existing stable `pages.id` / `slug` model from Story 3.1; do not create a second `page_content` table for the same draft concept.
  - [x] Keep DB columns snake_case and TypeScript values camelCase.
  - [x] Generate the next Drizzle migration with `npm run db:generate`; do not hand-write generated migration SQL unless generation is blocked.
  - [x] Preserve existing `status`, `publishedAt`, `publishedByUserId`, `updatedByUserId`, `createdAt`, and `updatedAt` semantics. Saving a draft must not set `publishedAt` or make public routes read draft data.

- [x] Add page SEO/hero contracts, defaults and validation (AC: 1, 2, 3, 4, 5)
  - [x] Add `src/server/content/schemas.ts` with a Zod schema for `updatePageSeoHeroDraft`.
  - [x] Add `src/server/content/content.types.ts` types for `PageSeoHeroValues`, field errors and update results, extending the existing content types rather than replacing them.
  - [x] Add a fixed fallback/default map, preferably `src/server/content/page-defaults.ts`, using current public page copy from `src/pages/*.astro`, `src/config/site.ts`, and `src/data/content.ts`. This map is for editor fallback only; do not parse Astro files at runtime.
  - [x] Validate `pageSlug` against `FIXED_PUBLIC_PAGE_KEYS` / `getFixedPublicPageBySlug()`.
  - [x] Trim all string inputs. Use recommended guidance at roughly `seoTitle > 60` and `metaDescription > 160`; use hard caps compatible with current settings validation: SEO title max 70, meta description max 170.
  - [x] For CTA pairs, require label and href together when either side is present. Accept safe internal paths/anchors such as `/lien-he`, `/giai-phap#bang-gia`, `#bang-gia`, and safe `http:`/`https:` URLs. Reject empty-host URLs, protocol-relative URLs, backslashes, `javascript:`, `mailto:` and malformed values.
  - [x] For `heroMediaRef`, reuse the existing media reference validation pattern but restrict to image references suitable for hero media: SVG, PNG, WebP, JPG, JPEG, or AVIF. Do not allow PDF or ICO for hero media.

- [x] Add a server write service and action boundary (AC: 2, 4, 5)
  - [x] Add `src/server/content/service.ts` with `updatePageSeoHeroDraft(input, { actorUserId })`.
  - [x] Upsert into `pages` by the stable page slug/id. If the row is missing, insert registry metadata (`id`, `slug`, `label`, `publicPath`) plus draft SEO/hero fields and `status: "draft"`.
  - [x] When updating an existing row, update only SEO/hero draft fields plus `updatedByUserId` and `updatedAt`; preserve publish metadata and existing lifecycle status.
  - [x] Capture a revision after successful draft save using `recordRevision()` with `entityType: "page_content"`, `entityId` as the page slug, `entityLabel` as the Vietnamese page label, and `changeType: "draft_saved"`. `newSnapshot` must be a non-null object.
  - [x] Return an action-style result matching current settings patterns: `{ success: true, values, message }` or `{ success: false, values, fieldErrors?, formError?, retryable? }`.
  - [x] Add `src/actions/content.ts` using `defineAction({ accept: "form", input: updatePageSeoHeroDraftSchema })` and `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)`.
  - [x] Export the new action from `src/actions/index.ts` under `server.content`. Do not add REST endpoints for this story.

- [x] Replace the Story 3.1 editor shell placeholder with the SEO/hero editor form (AC: 1, 2, 3, 4, 5)
  - [x] Update `src/pages/admin/pages/[slug].astro`; keep `export const prerender = false` and the existing `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` guard before loading page draft data.
  - [x] Keep the 404 behavior for unknown slugs and ensure unknown slugs do not expose draft payloads.
  - [x] Add `src/components/admin/pages/PageSeoHeroForm.astro` or equivalent, reusing existing admin primitives (`AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`) and current form styling.
  - [x] Group fields by user intent: SEO, Hero copy, CTA, Hero media. Do not group by database column names.
  - [x] Show persistent labels, required/tùy chọn markers, helper text, field-level errors, and Vietnamese operational copy.
  - [x] Show dirty state when the current form differs from initial values, preserve unsaved input on input/action errors, and use `beforeunload` protection like `BrandSeoSettingsForm.astro`.
  - [x] Show SEO length guidance without making every recommendation a blocker. The UI should warn before hard validation fails.
  - [x] Keep page status metadata from Story 3.1 visible enough for the user to understand whether they are editing a setup/draft/published page.

- [x] Preserve scope boundaries and future-story handoff (AC: 1, 2, 4)
  - [x] Do not implement section editing, section visibility, section ordering or warning flows; Story 3.3 owns those.
  - [x] Do not implement draft preview route, viewport preview or protected public-like preview; Story 3.4 owns preview.
  - [x] Do not change public routes to read `pages` draft fields and do not publish page content; Story 3.5 owns public rendering/publish.
  - [x] Do not add delete, archive, duplicate, create-new-page, page-builder, drag/drop layout, media upload picker, new REST endpoints, new cache, or new frontend dependencies.
  - [x] Do not loosen `src/server/auth/permissions.ts`; `/admin/pages` and `/admin/pages/{slug}` remain Admin/Editor only.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Extend `tests/e2e/admin-pages.spec.ts` or add `tests/e2e/admin-page-editor.spec.ts`.
  - [x] Test schema/migration/source contracts: new draft columns exist, `src/actions/index.ts` exports `content`, service records `page_content` revisions, and no public route imports admin draft read helpers.
  - [x] Test validation helpers for fixed slug, SEO hard caps, recommended warning metadata if represented in code, CTA label/href pairing, safe internal paths, safe external URLs, unsafe protocols, and hero image media extensions.
  - [x] Test read model fallback returns editor values from current public defaults when no persisted row exists.
  - [x] Test UI source contract: editor route renders SEO, Hero copy, CTA and Hero media groups; uses `actions.content.updatePageSeoHeroDraft`; has dirty-state script; does not contain publish, preview route, section editor, delete/archive/create page controls.
  - [x] Test route permission model: Admin/Editor can access `/admin/pages/{slug}`; Sales and unauthenticated users cannot; invalid slug is safe 404/no payload.
  - [x] Add DB-backed browser coverage when env vars are configured: Admin or Editor opens `/admin/pages/home`, edits SEO/hero fields, saves draft, sees success/clean state, reloads and sees persisted values; invalid CTA shows a field error and preserves input.
  - [x] Run `npm run check`, `npm run build`, `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium`, and any new focused editor spec.

### Review Findings

- [x] [Review][Dismissed] Clarify CTA internal-route validity — resolved by product decision: Story 3.2 only requires syntactic safe URL validation; route-existence validation is not required here.
- [x] [Review][Patch] Failed save renders submitted draft values as a clean baseline, hiding dirty state and beforeunload protection [src/pages/admin/pages/[slug].astro:62]
- [x] [Review][Patch] `pageSlug` validation trims for lookup but returns the untrimmed value to the service [src/server/content/schemas.ts:22]
- [x] [Review][Patch] Required DB-backed browser flow for save/reload and invalid CTA preservation is not implemented [tests/e2e/admin-pages.spec.ts:574]

## Dev Notes

### Current Repository State

- Stories 1.1 through 1.6, 2.1 through 2.5, and 3.1 are done. This workspace is not a Git repository, so use `baseline_commit: NO_VCS` and rely on story/code inspection rather than commit history.
- Sprint selected this story because `3-2-seo-and-hero-editor-for-fixed-pages` is the first `backlog` story in `_bmad-output/implementation-artifacts/sprint-status.yaml`.
- Story 3.1 created the fixed page registry, page list, editor shell and `pages` schema foundation:
  - `src/server/content/page-registry.ts`
  - `src/server/content/queries.ts`
  - `src/server/content/content.types.ts`
  - `src/pages/admin/pages/index.astro`
  - `src/pages/admin/pages/[slug].astro`
  - `src/db/schema/pages.ts`
  - `drizzle/0009_bouncy_toad_men.sql`
- Current `/admin/pages/[slug].astro` is a protected shell that says Story 3.2 will add SEO/hero editing and Story 3.3 will add section editing. Replace that informational panel with the actual SEO/hero editor while keeping the status metadata and safe unknown-slug behavior.
- Current content actions do not exist yet. Add `src/actions/content.ts` and export it from `src/actions/index.ts`; keep the action naming consistent with existing `settings`, `media`, and `users` action groups.
- Current admin forms are Astro components using Astro Actions and small inline scripts for dirty state. The repo does not currently include React, `@astrojs/react`, React Hook Form, Zod resolver, or TanStack Query deps. For this story, follow the established Astro form pattern instead of adding a new frontend stack.

### Story Scope Boundaries

Do include:

- Draft editing for SEO title, meta description, hero eyebrow, hero title, hero description, primary CTA, secondary CTA and hero media reference.
- Persisting those draft values per fixed page.
- Field-level validation and retryable save failure behavior.
- Revision capture for successful page content draft saves.
- Fallback editor values from current hardcoded public content when a page row has not been initialized yet.

Do not include:

- Section fields, section visibility, section ordering, fixed section schemas or warnings.
- Draft preview route or desktop/mobile preview renderer.
- Public route rendering from the new draft fields.
- Publish button, publish blockers, `published_pages` table or public-page revision publish flow unless it is strictly necessary to avoid breaking existing lifecycle metadata. Story 3.5 owns publish.
- Media upload/picker or full Media Library behavior.
- New page creation, deletion, archiving, page duplication, drag/drop, or free-form page builder behavior.

### Recommended Data Contract

Use a narrow SEO/hero contract that can be reused by Story 3.4 preview and Story 3.5 publish.

```ts
export interface PageSeoHeroValues {
  pageSlug: FixedPublicPageKey;
  seoTitle: string;
  metaDescription: string;
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  heroMediaRef: string;
}
```

Recommended hard caps:

- `seoTitle`: required for publish later, max 70; warn above 60 in the UI.
- `metaDescription`: required for publish later, max 170; warn above 160 in the UI.
- `heroEyebrow`: max 120.
- `heroTitle`: required for publish later, max 180.
- `heroDescription`: max 500.
- CTA labels: max 80.
- CTA hrefs and hero media ref: max 2048.

Draft save may allow empty optional fields where product rules permit, but invalid CTA hrefs and invalid media refs must be blocked before persistence. Publish-required fields should be clearly marked so Story 3.5 can turn missing values into publish blockers without rewriting this form.

### Current File Intelligence

- `src/pages/admin/pages/[slug].astro` currently:
  - Uses `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` before loading page data.
  - Calls `getAdminPublicPageBySlug(slug)`.
  - Sets `Astro.response.status = 404` for unsupported slugs.
  - Shows status, public route, slug, updated time and last editor.
  - Has no form or action yet.
- `src/server/content/queries.ts` currently:
  - Uses `FIXED_PUBLIC_PAGES` as the source of truth and merges optional persisted rows from `pages`.
  - Returns setup rows when DB rows are missing.
  - Derives lifecycle statuses `setup_required`, `draft`, `draft_changes`, `published`.
  - Treats legacy `status: "published"` rows as published even if `publishedAt` is missing.
- `src/db/schema/pages.ts` currently:
  - Defines `pages` with stable id/slug/label/public path, lifecycle status, editor/publisher metadata and timestamps.
  - Allows only status `draft` or `published` and requires `published_at` for new published rows through the check constraint.
  - Has no SEO/hero columns yet.
- `src/server/settings/*` and `src/components/admin/settings/*` provide the closest working pattern:
  - Zod schemas in `src/server/settings/schemas.ts`.
  - Astro Actions in `src/actions/settings.ts`.
  - Services own writes and revision capture in `src/server/settings/service.ts`.
  - Pages use `Astro.getActionResult(...)`, `isInputError(...)`, cloned form data and form components to preserve input after errors.
  - Forms show `successMessage`, `formError`, field-level errors and dirty-state indicators.
- `src/server/media/schemas.ts` already contains media reference helpers. Reuse this style, but restrict hero media to hero-suitable image extensions.

### Architecture Compliance

- Keep DB reads/writes inside `src/server/content`; Astro pages should call query/service helpers and actions, not Drizzle directly.
- Use Astro Actions for admin mutations. Do not create a custom REST layer for the editor save.
- Use Zod at the mutation boundary.
- Enforce `CONTENT_ADMIN_ROLES` server-side for the action and route. Navigation hiding is not sufficient.
- Revisions belong in domain services after successful writes, not UI components.
- Public reads remain separate from admin/draft reads. This story must not make `src/pages/*.astro` consume draft `pages` fields.
- Preserve fixed-page constraints: exactly six supported page slugs, no free-form page creation.
- Use current admin visual primitives and Tailwind classes. Do not introduce a component library or React/RHF dependency for this story.

### UX Requirements

- The editor should feel like a dense CMS surface, not a marketing page.
- Use Vietnamese labels and operational copy:
  - `Tiêu đề SEO`
  - `Mô tả meta`
  - `Eyebrow hero`
  - `Tiêu đề hero`
  - `Mô tả hero`
  - `Nút chính`
  - `Nút phụ`
  - `Hero media`
- Group fields by intent:
  - SEO: SEO title, meta description, length guidance.
  - Hero copy: eyebrow/title/description.
  - CTA: primary and secondary label/href pairs.
  - Hero media: URL/asset reference with image-format guidance.
- Every field needs a persistent label, helper text and error text near the field.
- Status feedback must use text labels, not color alone.
- Save failures must preserve all submitted values and show retryable Vietnamese copy such as `Chưa lưu được nội dung trang. Thử lại.`
- Dirty state should be visible and should warn before leaving the page with unsaved changes.
- Tablet layout must remain usable; avoid hover-only controls.

### Previous Story Intelligence

- Story 3.1 established fixed page registry and stable editor hrefs. Reuse `FIXED_PUBLIC_PAGES`; do not create a second registry or derive page list from DB rows alone.
- Story 3.1 intentionally did not seed DB rows from GET page render. Keep that rule; if a row is missing, save draft can upsert on POST/action, while GET should show fallback editor values.
- Story 3.1 tests assert no delete/archive/create-new-page actions. Preserve those expectations.
- Story 2.5 added read-only revision history and `recordRevision()`. It requires `newSnapshot` to be a non-null object. Use `entityType: "page_content"` for page content revisions.
- Story 2.4 and Settings patterns established draft/published separation. Page draft save must not imply public rendering changed.
- Story 1.6 established admin primitives and UX constraints. Use existing components/CSS instead of adding a UI library.
- DB-backed E2E flows skip locally without env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL`, `PSB_TEST_ADMIN_PASSWORD`, `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL`, and `PSB_TEST_SALES_PASSWORD`.

### Latest Technical Information

Verified locally with `npm view` and official docs on 2026-06-22:

- `astro`: local `^6.4.8`, latest `6.4.8`. Astro Actions are the intended typed backend function layer with input validation and less boilerplate than ad hoc API endpoints. Source: https://docs.astro.build/en/guides/actions/
- `drizzle-orm`: local `^0.45.2`, latest `0.45.2`; `drizzle-kit`: local `^0.31.10`, latest `0.31.10`. Use generated migrations and Drizzle upsert/update patterns for draft persistence. Sources: https://orm.drizzle.team/docs/insert and https://orm.drizzle.team/docs/guides/upsert
- `zod`: local `^4.4.3`, latest `4.4.3`. Use Zod string validation and refinements for CTA/media rules; refinement functions should return falsy for invalid input rather than throw. Source: https://zod.dev/api
- `@playwright/test` / `playwright`: local `^1.61.0`, latest `1.61.0`. Prefer role/text/locator assertions and auto-retrying expectations for browser coverage. Sources: https://playwright.dev/docs/locators and https://playwright.dev/docs/actionability
- `@lucide/astro`: local `^1.21.0`, latest `1.21.0`. Existing admin/public UI already uses Lucide icons; reuse only where an icon improves a real control.

### Expected File Changes

Likely new files:

- `src/actions/content.ts`
- `src/components/admin/pages/PageSeoHeroForm.astro`
- `src/server/content/page-defaults.ts`
- `src/server/content/schemas.ts`
- `src/server/content/service.ts`
- New Drizzle migration and snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/3-2-seo-and-hero-editor-for-fixed-pages.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/index.ts`
- `src/db/schema/pages.ts`
- `src/pages/admin/pages/[slug].astro`
- `src/server/content/content.types.ts`
- `src/server/content/queries.ts`
- `tests/e2e/admin-pages.spec.ts` or new focused editor spec
- `drizzle/meta/_journal.json`

Avoid:

- Changes to public routes that make them read draft page fields.
- `src/pages/api/*` page-content endpoints.
- New React/RHF/TanStack dependencies.
- Delete/archive/create-new-page/publish/preview/section-editor controls that imply later stories are complete.

### Testing Requirements

Required:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium`
- Any new focused editor spec if created, e.g. `npm run test:e2e -- tests/e2e/admin-page-editor.spec.ts --project=chromium`

Recommended:

- Full `npm run test:e2e -- --project=chromium` before moving to review.

Tests must prove:

- SEO/hero fields persist per fixed page and reload correctly.
- Invalid CTA/media values are blocked with field-level errors and input preservation.
- Save failure shape is retryable and keeps submitted values.
- Admin/Editor can save drafts; Sales and unauthenticated users cannot access route/action.
- Page draft save records a `page_content` revision.
- Public pages are not changed to consume draft content in this story.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 3.2: SEO and Hero Editor for Fixed Pages`
- Epic 3 context: `_bmad-output/planning-artifacts/epics.md#Epic 3: Fixed Public Page Content Management`
- PRD Page Content Management / FR-9: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.4 Page Content Management`
- Architecture service/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- Architecture communication patterns: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`
- UX content editing model: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Content Editing Model`
- UX state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- Visual tokens/components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous completed story: `_bmad-output/implementation-artifacts/3-1-public-page-content-list-and-status.md`
- Current public content sources: `src/pages/*.astro`, `src/config/site.ts`, `src/data/content.ts`

### Project Context Reference

No `project-context.md` was found. This story relies on PRD, addendum, architecture, UX design, epics, current repository inspection, completed Story 3.1, installed package inspection, npm registry version checks and official docs listed above.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - RED phase failed as expected because `src/server/content/page-defaults` did not exist.
- `npm run db:generate` - first attempt failed because `DATABASE_URL` is required by Drizzle config even for generation.
- `$env:DATABASE_URL='postgres://user:password@localhost:5432/psb_dev'; npm run db:generate` - generated `drizzle/0010_living_micromax.sql`.
- `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` - passed, 15 passed / 3 skipped.
- `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- `npm run build` - passed, server build complete.
- `npm run test:e2e -- --project=chromium --reporter=line` - passed, 79 passed / 31 skipped.
- Code review patch verification: `npm run check` - passed, 0 errors / 0 warnings / 0 hints.
- Code review patch verification: `npm run test:e2e -- tests/e2e/admin-pages.spec.ts --project=chromium` - passed, 15 passed / 4 skipped.
- Code review patch verification: `npm run build` - passed.

### Implementation Plan

- Extend the existing Story 3.1 `pages` table instead of creating a parallel page-content table.
- Add fixed fallback SEO/hero defaults from current public page content so the editor works before persisted rows exist.
- Add Zod validation helpers for fixed slugs, safe CTA URLs and hero image media references.
- Add a content action and service that saves only draft SEO/hero fields, preserves publish metadata, and records `page_content` revisions.
- Replace the editor placeholder with an Astro form following existing Settings form patterns.

### Completion Notes List

- Added SEO/hero draft columns to `pages` and generated Drizzle migration `0010_living_micromax.sql`.
- Added page SEO/hero defaults, read model, validation schema, content action and write service.
- Implemented `PageSeoHeroForm.astro` with intent-based groups, field errors, length guidance, dirty-state indicator and unsaved-change guard.
- Updated `/admin/pages/[slug]` to load fallback/persisted editor values, preserve submitted input on errors, and keep safe 404 behavior.
- Added focused Playwright coverage for schema/migration contracts, validation helpers, defaults, read model fallback, revision recording, UI source contract and public draft isolation.
- Verified with focused admin pages spec, `npm run check`, `npm run build`, and full Chromium E2E suite.
- Code review patches keep failed submissions dirty against the last saved baseline, trim `pageSlug` before service writes, and add the DB-backed save/reload plus invalid CTA preservation browser flow.

### File List

- `_bmad-output/implementation-artifacts/3-2-seo-and-hero-editor-for-fixed-pages.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0010_living_micromax.sql`
- `drizzle/meta/0010_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/content.ts`
- `src/actions/index.ts`
- `src/components/admin/pages/PageSeoHeroForm.astro`
- `src/db/schema/pages.ts`
- `src/pages/admin/pages/[slug].astro`
- `src/server/content/content.types.ts`
- `src/server/content/page-defaults.ts`
- `src/server/content/queries.ts`
- `src/server/content/schemas.ts`
- `src/server/content/service.ts`
- `tests/e2e/admin-pages.spec.ts`

## Change Log

- 2026-06-22: Created Story 3.2 and marked it ready for development.
- 2026-06-22: Implemented SEO/hero draft editor, content action/service, validation, migration, revisions and focused verification; marked ready for review.
