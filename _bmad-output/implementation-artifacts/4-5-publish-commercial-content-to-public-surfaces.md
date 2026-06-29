---
baseline_commit: NO_VCS
---

# Story 4.5: Publish Commercial Content to Public Surfaces

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn publish thay đổi gói dịch vụ, bảng so sánh và website mẫu theo từng mục hoặc theo nhóm có kiểm soát,  
để nội dung bán hàng trên Public Website chỉ thay đổi khi có chủ đích và luôn có revision trace.

## Acceptance Criteria

1. Given commercial draft content passes validation, when Admin hoặc Editor publishes selected package, comparison table, sample website, hoặc một nhóm selected targets, then affected public pages render the published package/comparison/sample snapshots, and draft-only data remains hidden from public visitors.
2. Given package, comparison table hoặc sample website required fields are missing or relationships are invalid, when publish is attempted, then publish is blocked with a checklist of missing/invalid fields and the affected public surface is identified.
3. Given commercial content is published, when the write completes, then each changed entity records its own revision with `changeType: "published"`, and admin UI shows published timestamp/editor for each successful target.
4. Given public visitors open `/`, `/giai-phap` hoặc `/website-mau`, when the page renders after publish, then hidden/archived commercial items do not appear and responsive public sections remain usable on mobile.
5. Given publish fails for one target, when the action returns failure, then draft data remains intact, successful targets are not misreported as failed, failed targets are retryable, and any partial result is explicit in admin feedback.

## Tasks / Subtasks

- [x] Add a commercial publish overview read model (AC: 1, 2, 3, 4, 5)
  - [x] Create a small cross-domain read/orchestration module, recommended `src/server/commercial/queries.ts`, that imports existing pricing and sample query helpers instead of querying Drizzle directly from UI.
  - [x] Build `getCommercialPublishOverview()` with targets for service packages, comparison tables `full` and `quick`, and sample websites that are unpublished or have draft changes (`!publishedAt` or `updatedAt > publishedAt`).
  - [x] For each target, include `targetType`, stable id/key, label, lifecycle label/variant, updated/published timestamps, editor/publisher metadata where available, and affected public surfaces.
  - [x] Surface mapping must be explicit: `/` uses service packages and featured samples; `/giai-phap` uses service packages, full comparison table and sample cards; `/website-mau` uses service packages, quick comparison table and sample library/filtering.
  - [x] Keep the overview operational and bounded: do not render all 5,000 sample rows by default if only a subset is dirty/unpublished; show counts and changed targets first.
  - [x] Reuse existing lifecycle semantics from `getServicePackageList()`, `getComparisonTableAdminModels()` and `getSampleWebsiteAdminList()`; do not create a second status vocabulary.

- [x] Add schema and service for grouped commercial publish (AC: 1, 2, 3, 5)
  - [x] Add `src/server/commercial/schemas.ts` with a Zod schema such as `publishCommercialContentSchema`.
  - [x] Input should accept selected `packageIds`, `comparisonTableKeys`, and `sampleIds`; trim/dedupe values; reject empty selection; reject invalid comparison keys outside `full` and `quick`.
  - [x] Add `src/server/commercial/service.ts` with `publishCommercialContent(input, { actorUserId, now? })`.
  - [x] Reuse existing domain services: `publishServicePackage`, `publishComparisonTable`, and `publishSampleWebsite`. Do not copy their validation, snapshot write or revision logic.
  - [x] Publish selected packages before comparison tables because comparison publish requires selected packages to have visible published snapshots.
  - [x] Publish samples independently from pricing targets.
  - [x] Return a structured per-target result list. The overall result may be `partial` or `success: false` when at least one target fails, but it must not hide successful publishes.
  - [x] Do not claim all-or-nothing cross-domain atomicity unless the implementation actually wraps all selected writes in one transaction and proves rollback. The safe MVP behavior is per-target transactional publish with explicit partial feedback.
  - [x] If an underlying service returns blockers, preserve blocker labels/messages/target ids and add affected public surface context in the grouped result.
  - [x] If revision recording or snapshot persistence fails inside an underlying service, rely on that service's transaction/rollback contract and return retryable feedback for that target.

- [x] Add role-guarded Astro action namespace (AC: 1, 2, 3, 5)
  - [x] Create `src/actions/commercial.ts` and export it from `src/actions/index.ts` as `commercial`.
  - [x] Define `actions.commercial.publishCommercialContent` with `accept: "form"` and `input: publishCommercialContentSchema`.
  - [x] Enforce `CONTENT_ADMIN_ROLES` with a direct-post deny message such as "Không có quyền publish nội dung thương mại." Sales and unauthenticated users must not reach service writes.
  - [x] Keep action results structured for Astro forms: success/partial message, per-target results, blockers, formError and retryable where applicable.

- [x] Add admin commercial publish UI without turning admin into a marketing page (AC: 1, 2, 3, 5)
  - [x] Add a reusable component, recommended `src/components/admin/commercial/CommercialPublishPanel.astro`.
  - [x] Render the panel in existing commercial admin surfaces. Recommended first placement: top of `/admin/pricing` and `/admin/samples`, using the same overview data and action feedback.
  - [x] The panel must show changed/unpublished targets grouped by Packages, Comparison Tables and Sample Websites, with checkboxes/toggles for selection, target status labels and affected public surfaces.
  - [x] Include a clear publish button for selected targets and retain existing individual publish buttons in `ServicePackagePublishPanel.astro`, `ComparisonTableEditor.astro` and `SampleWebsitePublishPanel.astro`.
  - [x] Show blockers as a checklist near the publish panel with links/guidance back to the owning editor section or sibling admin page.
  - [x] Show per-target outcome after submit: success, blocked, retryable failure, or skipped due to dependency failure.
  - [x] Use existing admin primitives (`AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, admin buttons). No hero layout, decorative cards, toast-only validation or hover-only controls.
  - [x] Keep copy direct Vietnamese operational copy. Avoid ambiguous "published everything" wording when the result is partial.

- [x] Preserve public published-only read boundaries (AC: 1, 4)
  - [x] Verify `/`, `/giai-phap` and `/website-mau` continue to import only `@server/pricing/public`, `@server/samples/public` and `@server/content/public` for public commercial data.
  - [x] Public pages must never import `@server/pricing/queries`, `@server/samples/queries`, `@db/schema/pricing`, `@db/schema/samples`, `actions.pricing`, `actions.samples` or `actions.commercial`.
  - [x] Preserve fallback behavior before first publish: public helpers may fall back to `src/data/content.ts` only when no published snapshot rows exist or runtime DB read fails without injected test `dbClient`.
  - [x] Preserve "published snapshot exists but no visible rows" behavior: do not resurrect static fallback when all published packages/samples are hidden/archived.
  - [x] Keep comparison table rendering hidden when headers or rows are empty; keep sample/package sections hidden when no visible published items exist.

- [x] Testing and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add focused tests, recommended `tests/e2e/admin-commercial-publish.spec.ts`, for source contracts, action namespace, route/import boundaries and grouped publish service behavior.
  - [x] Test schema rejects empty target selection, duplicate ids/keys and invalid comparison keys.
  - [x] Test grouped service publishes packages before comparison tables and preserves each underlying entity revision behavior.
  - [x] Test a blocked package/sample/table returns blockers without writing that target's published snapshot.
  - [x] Test partial failure reporting: one successful target and one failed target are both represented accurately.
  - [x] Test direct-post authorization contract for `actions.commercial.publishCommercialContent` and `CONTENT_ADMIN_ROLES`.
  - [x] Extend pricing/sample source-contract tests only where needed to assert the new panel is rendered and public routes remain draft-free.
  - [x] Run `npm run check`, `npm run build`, focused commercial/pricing/sample tests, and the full Chromium suite before marking ready for review.

### Review Findings

- [x] [Review][Patch] Successful submit results omit published timestamp and publisher metadata [src/components/admin/commercial/CommercialPublishPanel.astro:211]
- [x] [Review][Patch] Blocker and editor links can resolve to the wrong admin section or page [src/components/admin/commercial/CommercialPublishPanel.astro:194]
- [x] [Review][Patch] Any selected package failure skips all selected comparison tables, including unrelated ones [src/server/commercial/service.ts:255]
- [x] [Review][Patch] Dirty-target detection requeues already published hidden or archived targets [src/server/commercial/queries.ts:65]
- [x] [Review][Patch] Direct-post target arrays and ids are unbounded [src/server/commercial/schemas.ts:17]
- [x] [Review][Patch] Target checkbox label wraps the editor link, causing invalid nested interactive controls [src/components/admin/commercial/CommercialPublishPanel.astro:281]
- [x] [Review][Patch] Empty-selection validation rerenders every publish target checked [src/components/admin/commercial/CommercialPublishPanel.astro:288]

## Dev Notes

### Current Repository State

- Workspace hiện không phải Git repository; use `baseline_commit: NO_VCS` and rely on story/code inspection rather than git history.
- `project-context.md` was not found. Context comes from PRD, epics, architecture, UX docs, completed Stories 3.5 and 4.1-4.4, current code inspection, package versions, and official Astro/Drizzle docs checked on 2026-06-25.
- Story 4.1 created pricing package draft/published tables, `src/server/pricing/*`, `src/actions/pricing.ts`, `/admin/pricing`, package publish service, public helper and tests.
- Story 4.2 added comparison table draft/published models under the pricing domain, `ComparisonTableEditor.astro`, `publishComparisonTable`, and public `getPublishedComparisonTable`.
- Story 4.3 added sample website draft/published tables, `src/server/samples/*`, `src/actions/samples.ts`, `/admin/samples`, sample publish service, public helper and tests.
- Story 4.4 added sample search/filter/pagination/order behavior and code-review patches. Important patch: admin order panel renders current page only; service validates against full draft order set; public sample helper now has deterministic ordering tie-breaker and normalized industry options.
- Existing public routes already use published helpers:
  - `src/pages/index.astro`: `getPublishedServicePackages()` and `getPublishedSampleWebsites()`
  - `src/pages/giai-phap.astro`: `getPublishedServicePackages()`, `getPublishedComparisonTable("full")`, `getPublishedSampleWebsites()`
  - `src/pages/website-mau.astro`: `getPublishedServicePackages()`, `getPublishedComparisonTable("quick")`, `getPublishedSampleWebsites({ industry })`
- Existing individual publish services already own validation, snapshot writes and revision records. Story 4.5 should orchestrate and surface them, not replace them.

### Existing Code To Inspect Before Implementation

- Pricing services/actions/read models:
  - `src/server/pricing/service.ts`
  - `src/server/pricing/queries.ts`
  - `src/server/pricing/public.ts`
  - `src/server/pricing/schemas.ts`
  - `src/server/pricing/pricing.types.ts`
  - `src/actions/pricing.ts`
  - `src/pages/admin/pricing/index.astro`
  - `src/components/admin/pricing/ServicePackagePublishPanel.astro`
  - `src/components/admin/pricing/ComparisonTableEditor.astro`
- Sample services/actions/read models:
  - `src/server/samples/service.ts`
  - `src/server/samples/queries.ts`
  - `src/server/samples/public.ts`
  - `src/server/samples/schemas.ts`
  - `src/server/samples/samples.types.ts`
  - `src/actions/samples.ts`
  - `src/pages/admin/samples/index.astro`
  - `src/components/admin/samples/SampleWebsitePublishPanel.astro`
- Shared admin/security/revision/public surfaces:
  - `src/actions/index.ts`
  - `src/server/auth/permissions.ts`
  - `src/server/revisions/revisions.types.ts`
  - `src/server/revisions/service.ts`
  - `src/components/admin/common/*`
  - `src/pages/index.astro`
  - `src/pages/giai-phap.astro`
  - `src/pages/website-mau.astro`
  - `tests/e2e/admin-service-packages.spec.ts`
  - `tests/e2e/admin-comparison-tables.spec.ts`
  - `tests/e2e/admin-sample-websites.spec.ts`
  - `tests/e2e/admin-page-publish.spec.ts`

### Current Behavior To Preserve

- `publishServicePackage()` validates required package fields, writes `published_service_packages`, marks draft `publishedAt`, syncs published package order from all draft packages, and records `entityType: "service_package"`, `changeType: "published"`.
- `publishComparisonTable()` validates selected packages, requires visible published package snapshots first, writes `published_comparison_tables`, marks table/rows published, and records `entityType: "comparison_table"`, `changeType: "published"`.
- `publishSampleWebsite()` validates all required sample fields/media/demo/CTA references, writes `published_sample_websites`, marks draft `publishedAt`, and records `entityType: "sample_website"`, `changeType: "published"`.
- Archive/hide for service packages and samples is draft-side first. Public removal happens only after the archived/hidden draft state is published.
- Public helpers filter hidden/archived published rows out of public output. They fall back to static content only before first publish/runtime DB failure without injected `dbClient`.
- Admin route authorization is centralized in `src/server/auth/permissions.ts`; content admin role set is `CONTENT_ADMIN_ROLES = ["admin", "editor"]`.

### Source Requirements

- Epic 4 consolidates pricing, comparison and sample management because they feed the same commercial public surfaces and share ordering, visibility, media and publish concerns. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`]
- Story 4.5 requires publishing package, comparison and sample changes together or individually as supported, with deliberate, traceable public sales content changes. [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.5: Publish Commercial Content to Public Surfaces`]
- FR-12 requires service package CRUD/order/publish validation; FR-13 requires responsive comparison tables; FR-14/FR-15 require sample CRUD/order/filter; FR-30 requires revisions; FR-32 requires public website only show published content. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.5 Service Package and Pricing Management`, `#5.6 Sample Website Management`, `#5.12 Revision History and Publishing`]
- UX publishing safety requires edit -> save draft -> preview -> validate -> publish -> revision record -> published timestamp. Publish blockers must name missing fields and affected public surface. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Publishing Safety`]
- Admin UI must be a dense internal work tool, with text status labels, persistent form labels, no hover-only controls, and retryable failures that preserve input. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Component Patterns`]

### Architecture Compliance

- Admin pages/components must not call Drizzle directly. Reads go through server query/read-model helpers; writes go through Astro Actions and domain services.
- Public pages must read only published helpers. Do not import draft/admin query helpers or actions into public routes.
- Zod schemas remain at action/form boundaries. Do not trust client-side selection JSON without server validation.
- Revision capture belongs in domain write services. The commercial grouped publish service should reuse the existing services so each entity keeps its own revision and transaction behavior.
- Use Drizzle transactions/advisory locks already present in pricing/sample services. Do not introduce a separate queue/cache/global state store for MVP-1.
- If adding `src/server/commercial`, keep it orchestration/read-model only. It may import pricing/sample services and queries, but pricing/sample modules should not become dependent on commercial to avoid circular domain coupling.
- If adding UI in `src/components/admin/commercial`, keep it composed from shared admin primitives and avoid nested-card-heavy marketing layouts.

### Library and Framework Notes

- Existing stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Zod `^4.4.3`, Playwright `^1.61.0`.
- No new dependency is expected for Story 4.5.
- Official Astro Actions docs describe actions as type-safe backend functions with input validation, which matches the current `defineAction` + Zod pattern. Keep using Astro Actions rather than adding ad hoc endpoints for this story. [Source: https://docs.astro.build/en/guides/actions/]
- Official Drizzle transaction docs confirm transaction groups commit or rollback as one logical unit. Existing domain services already use transactions; grouped publish must not overstate cross-domain atomicity unless implemented and tested. [Source: https://orm.drizzle.team/docs/transactions]

### Implementation Guardrails

- Do not create new commercial published tables unless a real persisted aggregate is needed. Existing published snapshots are already the source of truth.
- Do not duplicate validation logic from package/comparison/sample publish services. If preflight blockers are needed before submit, either extract existing validation helpers carefully or let the grouped action return the existing publish blockers.
- Do not publish comparison tables before package targets. A comparison publish must see selected visible packages in `published_service_packages`.
- Do not let a failed target erase or hide successful target feedback. Partial result handling is a first-class requirement.
- Do not let Sales access the grouped publish action by direct post.
- Do not introduce approval workflows, scheduled publish, rollback/restore UI, lead notifications, external API docs or MVP-2 restore/diff.
- Do not use public static arrays as active source once published snapshots exist. Static arrays remain fallback only.
- Do not render a huge unfiltered sample checklist if the overview can show only changed/unpublished targets and counts.

### Suggested Data Contract

Example shape for the grouped action result; exact names may vary if tests document the contract:

```ts
type CommercialPublishTargetType =
  | "service_package"
  | "comparison_table"
  | "sample_website";

interface CommercialPublishTargetResult {
  targetType: CommercialPublishTargetType;
  id: string;
  label: string;
  publicSurfaces: string[];
  success: boolean;
  message?: string;
  formError?: string;
  blockers?: Array<{
    label: string;
    message: string;
    targetId?: string;
  }>;
  retryable?: boolean;
}

interface PublishCommercialContentResult {
  success: boolean;
  partial?: boolean;
  message?: string;
  formError?: string;
  targets: CommercialPublishTargetResult[];
}
```

If the implementation returns a different shape, tests must still prove per-target success/failure, blockers, retryability and no false "all published" message.

### Previous Story Intelligence

- Story 3.5 is the publish UI/service pattern to reuse: authenticated publish action, blocker checklist, public-safe helper, published snapshot table, revision record, and tests proving draft changes stay private until publish.
- Story 4.1 review learned that order and archive behavior must not leak draft changes to public snapshots except through explicit publish. Keep package archive draft-only until publish.
- Story 4.2 learned that comparison publish depends on selected packages having visible published snapshots. Group publish must respect that ordering.
- Story 4.3 learned that sample publish must write public-safe snapshot fields and public pages must use only `@server/samples/public`.
- Story 4.4 review patches learned that stale/partial order forms can collide with hidden draft rows; use server-side full-state validation for any grouped operation and avoid rendering unnecessarily large row sets.

### Testing Notes

- Existing tests use source-contract checks heavily. It is acceptable to extend that pattern, but Story 4.5 must also add behavioral service tests for grouped publish order, blockers and partial results.
- Use current mock patterns from `admin-service-packages.spec.ts`, `admin-comparison-tables.spec.ts`, `admin-sample-websites.spec.ts`, and `admin-page-publish.spec.ts`.
- Browser/DB-backed E2E can be skipped unless env is configured, but source/service tests must run locally without a live DB.
- Required verification before review:
  - `npm run check`
  - `npm run build`
  - `npm run test:e2e -- tests/e2e/admin-commercial-publish.spec.ts --project=chromium`
  - relevant pricing/sample regression specs
  - `npm run test:e2e -- --project=chromium`

### Project Structure Notes

- Alignment: a small `src/server/commercial` and `src/actions/commercial.ts` orchestration layer is acceptable because Story 4.5 spans pricing and samples. Keep it thin and dependent on existing domains.
- Alternative acceptable placement: if implementation avoids a new namespace, it may add a publish overview query under `src/server/pricing` only if sample targets are still handled through existing sample services and no circular imports are introduced. Document this in tests.
- Detected variance: UX IA has separate "Gói dịch vụ & Bảng giá" and "Website mẫu" nav surfaces, not a dedicated Commercial Publish nav item. Prefer embedding the overview panel in existing surfaces instead of adding primary nav unless tests update route permissions and UX copy deliberately.
- Detected variance: architecture mentions React islands for complex admin tools, but current Epic 4 surfaces are Astro-form-heavy with small inline scripts. Prefer Astro components/forms for this story unless selection state truly needs a small island.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 4.5: Publish Commercial Content to Public Surfaces`
- Epic 4 context: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`
- PRD commercial requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.5 Service Package and Pricing Management`
- PRD sample requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.6 Sample Website Management`
- PRD revision/publish requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Core Architectural Decisions`
- UX publishing safety: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Publishing Safety`
- Design tokens/components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous publish pattern: `_bmad-output/implementation-artifacts/3-5-publish-fixed-page-content-to-public-site.md`
- Pricing package foundation: `_bmad-output/implementation-artifacts/4-1-service-package-management.md`
- Comparison table foundation: `_bmad-output/implementation-artifacts/4-2-comparison-table-management.md`
- Sample website foundation: `_bmad-output/implementation-artifacts/4-3-sample-website-crud-and-media-references.md`
- Sample ordering/filter foundation: `_bmad-output/implementation-artifacts/4-4-sample-website-ordering-and-industry-filters.md`
- Astro Actions docs: `https://docs.astro.build/en/guides/actions/`
- Drizzle transactions docs: `https://orm.drizzle.team/docs/transactions`

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- 2026-06-25T14:49+07:00 RED: `npm run test:e2e -- tests/e2e/admin-commercial-publish.spec.ts --project=chromium` failed because `src/server/commercial/schemas` did not exist yet.
- 2026-06-25T14:53+07:00 PASS: `npm run check` completed with 0 errors, 0 warnings.
- 2026-06-25T14:54+07:00 PASS: `npm run build` completed successfully.
- 2026-06-25T14:55+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-commercial-publish.spec.ts --project=chromium --reporter=line` completed with 8 passed.
- 2026-06-25T14:55+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts tests/e2e/admin-comparison-tables.spec.ts tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line` completed with 42 passed.
- 2026-06-25T14:56+07:00 PASS: `npm run test:e2e -- --project=chromium --reporter=line` completed with 150 passed, 38 skipped.
- 2026-06-25T15:14+07:00 PASS: `npm run check` completed with 0 errors, 0 warnings after review patches.
- 2026-06-25T15:15+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-commercial-publish.spec.ts --project=chromium --reporter=line` completed with 8 passed after review patches.
- 2026-06-25T15:15+07:00 PASS: `npm run build` completed successfully after review patches.
- 2026-06-25T15:15+07:00 PASS: `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts tests/e2e/admin-comparison-tables.spec.ts tests/e2e/admin-sample-websites.spec.ts --project=chromium --reporter=line` completed with 42 passed after review patches.
- 2026-06-25T15:16+07:00 PASS: `npm run test:e2e -- --project=chromium --reporter=line` completed with 150 passed, 38 skipped after review patches.

### Completion Notes List

- Added a thin commercial publish overview/read model that reuses pricing and sample query helpers, groups dirty/unpublished package, comparison and sample targets, and maps each target to affected public surfaces.
- Added grouped commercial publish schema/service/action. The service publishes packages before comparison tables, keeps samples independent, preserves per-target blockers/retryable failures, reports partial results explicitly, and does not claim cross-domain atomicity.
- Added reusable `CommercialPublishPanel` to `/admin/pricing` and `/admin/samples`; existing individual publish controls remain in place.
- Applied code-review patches: result cards now show publish metadata, blocker links resolve to owning admin surfaces, selection state survives validation errors, target schemas are bounded, dirty detection follows the story contract, and comparison publishes are no longer globally skipped after unrelated package failures.
- Public routes remain on published-only helpers. Source-contract tests cover public import boundaries and the new action namespace.

### File List

- `src/actions/commercial.ts`
- `src/actions/index.ts`
- `src/components/admin/commercial/CommercialPublishPanel.astro`
- `src/pages/admin/pricing/index.astro`
- `src/pages/admin/samples/index.astro`
- `src/server/commercial/commercial.types.ts`
- `src/server/commercial/queries.ts`
- `src/server/commercial/schemas.ts`
- `src/server/commercial/service.ts`
- `src/server/pricing/pricing.types.ts`
- `src/server/pricing/queries.ts`
- `tests/e2e/admin-commercial-publish.spec.ts`
- `_bmad-output/implementation-artifacts/4-5-publish-commercial-content-to-public-surfaces.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

## Change Log

- 2026-06-25: Created Story 4.5 and marked it ready for development.
- 2026-06-25: Implemented grouped commercial publish workflow, verified tests, and moved story to review.
- 2026-06-25: Applied code-review patches, re-verified Story 4.5, and marked it done.
