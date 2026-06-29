---
baseline_commit: NO_VCS
---

# Story 6.1: Lead List with Filters

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Sales user hoặc Admin,  
tôi muốn xem và lọc inbound leads,  
để tìm đúng lead cần được xử lý tiếp theo.

## Acceptance Criteria

1. Given authenticated Sales user or Admin opens Lead Management, then they see a paginated lead list with name, phone, email when available, source, status and created time; the list defaults to useful recent or new-lead ordering.
2. Given leads exist, when user filters by status, source, field, budget or created time, then the list updates to matching leads and search/filter state remains visible.
3. Given no leads match filters, when the list renders, then it shows "Không có lead phù hợp bộ lọc" or equivalent direct Vietnamese copy and provides a reset action.
4. Given an Editor attempts to open Lead Management, when route or query is requested, then access is denied and no lead data is rendered or returned.
5. Given lead list exceeds 25 items, when the list renders, then pagination is shown and filter response remains within MVP performance target for expected data volume.

## Tasks / Subtasks

- [x] Add lead persistence foundation and read contract (AC: 1, 2, 5)
  - [x] Create `src/db/schema/leads.ts` and export it from `src/db/schema/index.ts`.
  - [x] Add `leads` table with at least: `id`, `fullName`, `phone`, `email`, `source`, `status`, `field`, `budget`, `submittedPayload`, `createdAt`, `updatedAt`.
  - [x] Keep `source`, `field` and `budget` as text/filterable values; do not hard-code a tiny enum that would block future public lead sources.
  - [x] Add status check for canonical values: `new`, `contacted`, `consulting`, `won`, `unqualified`.
  - [x] Add practical indexes for the AC filters and ordering, recommended: status+created, source+created, field, budget and created-at indexes.
  - [x] Generate a new Drizzle migration under `drizzle/`; do not edit prior migrations.
  - [x] Store original submission context in `submittedPayload` JSONB so Story 6.2 can expose full submitted data without inventing a second source of truth.

- [x] Add lead server read model (AC: 1, 2, 5)
  - [x] Create `src/server/leads/leads.types.ts` with `LEAD_STATUSES`, `LeadStatus`, `LeadStatusFilter`, `LeadListItem`, `LeadListPage`, status badge variants and filter option types.
  - [x] Create `src/server/leads/queries.ts` with `getLeadAdminListPage()` and filter normalizers such as `getLeadStatusFilter()`.
  - [x] Default `limit` to `25`, normalize `page` to minimum `1`, and recover out-of-range filtered pages by returning page `1`, matching current Knowledge/Sample list behavior.
  - [x] Use a stable default order that prioritizes actionable leads without unstable pagination. Recommended: status priority for `new`/follow-up first, then `createdAt desc`, then `id asc`; if simpler, `createdAt desc, id asc` is acceptable as long as new/recent leads are useful.
  - [x] Implement filters for `status`, `source`, `field`, `budget`, created date range (`createdFrom`, `createdTo`) and optional `search` across name/phone/email.
  - [x] Support existing dashboard link contract `queue=follow-up`; map it to an explicit server-side filter such as `new`, `contacted` and `consulting`, or document and test another useful follow-up definition.
  - [x] Return `totalCount` using the same conditions as the page query so result count/no-match copy cannot drift from actual rows.
  - [x] Use Drizzle filter operators (`eq`, `inArray`, `ilike`, `gte`, `lte`, `and`, `or`) rather than string-built SQL.

- [x] Replace `/admin/leads` placeholder with role-safe list UI (AC: 1, 2, 3, 4, 5)
  - [x] Update `src/pages/admin/leads/index.astro` to keep `export const prerender = false` and `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)` before any lead query.
  - [x] Parse `Astro.url.searchParams` for `search`, `status`, `source`, `field`, `budget`, `createdFrom`, `createdTo`, `queue` and `page`.
  - [x] Add `src/components/admin/leads/LeadFilters.astro` using `method="GET"` and persistent labels for each filter.
  - [x] Add `src/components/admin/leads/LeadList.astro` using existing admin primitives (`AdminPanel`, `AdminEmptyState`, `AdminStatusBadge` and admin button classes).
  - [x] Render columns for full name, phone, optional email, source, status and created time. Do not render full original submission payload in this list.
  - [x] Preserve active filter state in form controls and pagination links. Filter submit should omit empty params and reset to page 1.
  - [x] Show result count and active filter label near the list.
  - [x] Show no-match copy exactly or equivalently as "Không có lead phù hợp bộ lọc" with a visible reset link to `/admin/leads`.
  - [x] Use horizontal overflow or stacked row details where needed so mobile/tablet lead list remains usable without overlapping text.
  - [x] Keep row click/detail affordance limited to a safe link such as `/admin/leads/{id}` only if the detail route is protected or implemented as a placeholder; do not leak lead detail data in Story 6.1.

- [x] Preserve lead privacy and role boundaries (AC: 4)
  - [x] Keep `/admin/leads` scoped to `LEAD_ADMIN_ROLES = ["admin", "sales"]`.
  - [x] Do not add lead data to dashboard, revisions, public pages or content-role-only screens unless each path filters by `LEAD_ADMIN_ROLES`.
  - [x] Do not create public helpers for leads.
  - [x] Do not import `@db/schema/leads` directly from `.astro` pages or client-side scripts.
  - [x] Keep Editor direct URL behavior aligned with existing `admin-shell` tests: redirect/deny via `/admin/no-permission` and render no lead data.

- [x] Add focused tests and verification (AC: 1, 2, 3, 4, 5)
  - [x] Add `tests/e2e/admin-leads.spec.ts` for source contracts, query behavior and list UI contract.
  - [x] Test schema/migration includes `leads`, canonical status check and indexes for status/source/field/budget/created filters.
  - [x] Test `getLeadAdminListPage()` filters by status/source/field/budget/created range/search, defaults to 25 items, preserves stable ordering and recovers out-of-range pages.
  - [x] Test `queue=follow-up` maps to the intended follow-up statuses and preserves dashboard href contract.
  - [x] Test page/source contract: `/admin/leads` uses `requireRole(LEAD_ADMIN_ROLES)`, uses `Astro.url.searchParams`, no longer uses `AdminPagePlaceholder`, renders filter fields and no-match/reset copy.
  - [x] Extend existing permission tests only if needed to assert Admin/Sales allowed and Editor denied.
  - [x] Run `npm run check`, `npm run build`, focused Playwright spec `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line`, and the full Chromium suite before moving to review.

### Review Findings

- [x] [Review][Patch] Follow-up queue remains active when a concrete status filter overrides it [src/pages/admin/leads/index.astro:122]
- [x] [Review][Patch] Date-only filters use UTC/server timezone instead of Vietnam day boundaries [src/server/leads/queries.ts:62]
- [x] [Review][Patch] Invalid date query params can display as active filters while query ignores them [src/pages/admin/leads/index.astro:106]
- [x] [Review][Patch] Active filter label is absent for populated result lists [src/components/admin/leads/LeadList.astro:44]
- [x] [Review][Patch] GET filter form submits empty params instead of omitting them [src/components/admin/leads/LeadFilters.astro:59]
- [x] [Review][Patch] Filter option loading scans all lead rows and dedupes in application code [src/server/leads/queries.ts:322]
- [x] [Review][Patch] Search treats `%` and `_` as SQL wildcards instead of literal text [src/server/leads/queries.ts:211]

## Dev Notes

### Current Repository State

- Workspace has no `.git` metadata (`baseline_commit: NO_VCS`); rely on file inspection and story history instead of git diff.
- Stack from `package.json`: Astro `^6.4.8`, Drizzle ORM `^0.45.2`, Drizzle Kit `^0.31.10`, Zod `^4.4.3`, Better Auth `^1.6.20`, Playwright `^1.61.0`, Tailwind `^4.3.1`.
- Lead nav and permissions already exist:
  - `src/server/auth/permissions.ts` defines `LEAD_ADMIN_ROLES = ["admin", "sales"]`.
  - `ADMIN_NAV_ITEMS` already includes `/admin/leads` with `roles: LEAD_ADMIN_ROLES`.
  - `tests/e2e/admin-shell.spec.ts` already asserts Sales can access `/admin/leads` and Editor cannot.
- Current `/admin/leads` is only a placeholder in `src/pages/admin/leads/index.astro`. It already calls `requireRole(LEAD_ADMIN_ROLES, Astro.request.headers)` and intentionally does not load lead data.
- No lead domain exists yet: no `src/db/schema/leads.ts`, no `src/server/leads`, no `src/components/admin/leads`, no `src/actions/leads.ts`.
- `src/actions/index.ts` currently exports commercial, content, knowledge, media, pricing, samples, settings and users. Story 6.1 is read-only, so no `actions.leads` namespace is required unless implementation creates a future-safe placeholder with tests.
- Latest migration is `drizzle/0019_faithful_bloodscream.sql`; generate the next migration rather than hand-editing old files.

### Existing Patterns To Reuse

- `src/server/knowledge/queries.ts` has the closest admin-list pattern:
  - `getKnowledgeArticleAdminListPage()` uses `limit = 25`, `page`, same-condition count query, stable ordering, `limit(pageSize + 1)` and out-of-range recovery to page 1.
  - It composes Drizzle `SQL[]` conditions with `and(...conditions)`.
- `src/server/samples/queries.ts` shows simple industry/filter options and paginated admin list behavior.
- `src/pages/admin/knowledge/index.astro` and `src/components/admin/knowledge/KnowledgeArticleList.astro` show filter form, pagination href building, result count/no-match/reset and admin primitives.
- `src/components/admin/samples/SampleWebsiteFilters.astro` is a compact filter panel example using GET and preserving current values.
- `tests/e2e/admin-sample-websites.spec.ts` and `tests/e2e/admin-knowledge-articles.spec.ts` use lightweight queued select mocks for read-model tests; prefer extending that approach over adding a DB-dependent test harness.

### Source Requirements

- Epic 6 goal: Sales and Admin can process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles. [Source: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`]
- Story 6.1 requires a paginated lead list with name, phone, optional email, source, status, created time, filters by status/source/field/budget/created time, no-match reset state, Editor denial and 25+ pagination. [Source: `_bmad-output/planning-artifacts/epics.md#Story 6.1: Lead List with Filters`]
- FR-21 requires Sales/Admin lead list and filters by status, source, field, budget and created time; list shows full name, phone, email if any, source, status and created time. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-21`]
- FR-23 defines canonical lead statuses used by this list: `new`, `contacted`, `consulting`, `won`, `unqualified`. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-23`]
- UX-DR7 requires tables/search filters where required, pagination at 25 rows, useful sorting by date/status, row click to detail/edit and horizontal overflow when needed.
- UX-DR8 requires filter bars preserve typed search when filters change, provide reset and communicate result count/no-match states.
- UX-DR26 requires empty states explain the list and no-match filter states keep filters visible and offer reset.
- Lead-specific UX no-match copy is "Không có lead phù hợp bộ lọc." and lead new queue empty state should communicate an operationally positive state when relevant.

### Architecture Compliance

- Admin pages/components must not call Drizzle directly. `src/pages/admin/leads/index.astro` should load through `src/server/leads/queries.ts`.
- Lead data must be visible only to Admin and Sales. Route guard must run before query execution.
- Tables use plural snake_case; recommended table name is `leads`.
- Indexes use local convention like `idx_leads_status_created_at` or current Drizzle-generated naming style. Be consistent with existing schema style.
- Astro Actions are for mutations. Story 6.1 is read-only; status updates, notes and history belong to later stories.
- Do not add a full SPA router or new table library for this list.
- React islands are optional for complex interactivity, but Story 6.1 filters can and should work with server-rendered GET forms unless implementation discovers a real interaction need.

### Suggested Data Contract

Exact names may vary, but tests should document an equivalent contract.

```ts
export const LEAD_STATUSES = [
  "new",
  "contacted",
  "consulting",
  "won",
  "unqualified",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadStatusFilter = LeadStatus | "all";

export interface LeadListFilters {
  status?: LeadStatusFilter;
  queue?: "follow-up" | null;
  source?: string | null;
  field?: string | null;
  budget?: string | null;
  createdFrom?: string | null;
  createdTo?: string | null;
  search?: string | null;
  page?: number;
  limit?: number;
}

export interface LeadListItem {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string;
  status: LeadStatus;
  statusLabel: string;
  statusVariant: "danger" | "info" | "neutral" | "success" | "warning";
  field: string;
  budget: string;
  createdAt: Date;
  createdAtLabel: string;
  detailHref: string;
}

export interface LeadListPage {
  items: LeadListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}
```

### Suggested Schema Shape

Use existing Drizzle schema conventions and adjust names only if implementation has a better project-aligned reason.

```ts
export const leads = pgTable(
  "leads",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    source: text("source").notNull().default("contact"),
    status: text("status").notNull().default("new"),
    field: text("field"),
    budget: text("budget"),
    submittedPayload: jsonb("submitted_payload")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "leads_status_check",
      sql`${table.status} in ('new', 'contacted', 'consulting', 'won', 'unqualified')`,
    ),
    index("idx_leads_status_created_at").on(table.status, table.createdAt),
    index("idx_leads_source_created_at").on(table.source, table.createdAt),
    index("idx_leads_field").on(table.field),
    index("idx_leads_budget").on(table.budget),
    index("idx_leads_created_at").on(table.createdAt),
  ],
);
```

### Scope Boundaries

- Do not implement lead detail data rendering beyond a protected/safe link target if needed for row affordance. Story 6.2 owns detail.
- Do not implement status mutation or status history. Story 6.3 owns updates/history.
- Do not implement lead notes. Story 6.4 owns notes.
- Do not implement mobile status-update optimization beyond making this list usable responsively. Story 6.5 owns urgent mobile workflows.
- Do not implement lead export, notification/email/Zalo automation, CRM assignment, SLA reminders or free resource lead form configuration.
- Do not expose lead payloads through public pages, revision list, dashboard recent panels or content-role screens.

### Latest Technical Notes

- Astro on-demand pages should opt out of prerendering with `export const prerender = false`; keep this for protected lead pages: https://docs.astro.build/en/guides/on-demand-rendering/
- Astro render context exposes the current URL through `Astro.url`, suitable for GET filter parsing in `.astro` pages: https://docs.astro.build/en/reference/api-reference/
- Drizzle `select().where(...)` filters should use operators and parameterized values rather than string-built SQL: https://orm.drizzle.team/docs/select
- Drizzle limit/offset pagination should use stable ordering and append a unique tie-breaker when ordering by non-unique columns: https://orm.drizzle.team/docs/guides/limit-offset-pagination

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 6.1: Lead List with Filters`
- Epic context: `_bmad-output/planning-artifacts/epics.md#Epic 6: Lead Management & Sales Follow-Up`
- PRD lead requirements: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.9 Lead Management`
- Architecture boundaries: `_bmad-output/planning-artifacts/architecture.md#Pattern Examples`
- UX state patterns: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#State Patterns`
- UX responsive behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Responsive & Platform`
- Admin role/nav baseline: `src/server/auth/permissions.ts`
- Current placeholder: `src/pages/admin/leads/index.astro`
- Existing read-model examples: `src/server/knowledge/queries.ts`, `src/server/samples/queries.ts`
- Existing UI examples: `src/pages/admin/knowledge/index.astro`, `src/components/admin/knowledge/KnowledgeArticleList.astro`, `src/components/admin/samples/SampleWebsiteFilters.astro`
- Existing permission tests: `tests/e2e/admin-shell.spec.ts`

## Change Log

- 2026-06-26: Created Story 6.1 context for Lead list, filters, privacy and pagination.
- 2026-06-26: Implemented Lead list schema, read model, filters, Admin/Sales UI and focused regression tests.
- 2026-06-26: Resolved code review findings for queue/status consistency, Vietnam date bounds, literal search matching, filter URL cleanup, visible active filter summaries and distinct filter options.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` failed because `src/server/leads/queries` did not exist yet.
- NOTE: `npm run db:generate` initially failed because `DATABASE_URL` was not present in the shell; reran with a temporary local placeholder `DATABASE_URL` for Drizzle schema generation only.
- GREEN focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 5/5.
- Quality: `npm run check` passed with 0 errors/warnings/hints.
- Build: `npm run build` passed.
- Regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 197, skipped 38.
- REVIEW PATCH: `npm run check` passed with 0 errors/warnings/hints.
- REVIEW PATCH focused: `npx playwright test tests/e2e/admin-leads.spec.ts --project=chromium --reporter=line` passed 5/5.
- REVIEW PATCH build: `npm run build` passed.
- REVIEW PATCH regression: `npm run test:e2e -- --project=chromium --reporter=line` passed 197, skipped 38.

### Completion Notes List

- Added `leads` Drizzle schema and generated migration with canonical status check, source/status/date/filter indexes and `submittedPayload` JSONB for later detail story use.
- Added `src/server/leads` read model with status/queue normalization, follow-up queue mapping, same-condition count, stable actionable ordering and page recovery.
- Replaced `/admin/leads` placeholder with a protected Admin/Sales list using GET filters, visible result count, active filter state, reset/no-match copy and paginated table rendering.
- Added focused Playwright tests for source contracts, role boundaries, query pagination/count behavior, follow-up queue mapping and no payload leakage from list items.
- Resolved all review findings and marked Story 6.1 done after full verification.

### File List

- `drizzle/0020_large_dormammu.sql`
- `drizzle/meta/_journal.json`
- `drizzle/meta/0020_snapshot.json`
- `src/db/schema/index.ts`
- `src/db/schema/leads.ts`
- `src/server/leads/leads.types.ts`
- `src/server/leads/queries.ts`
- `src/components/admin/leads/LeadFilters.astro`
- `src/components/admin/leads/LeadList.astro`
- `src/pages/admin/leads/index.astro`
- `tests/e2e/admin-leads.spec.ts`
- `_bmad-output/implementation-artifacts/6-1-lead-list-with-filters.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
