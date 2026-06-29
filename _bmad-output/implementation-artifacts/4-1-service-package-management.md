---
baseline_commit: NO_VCS
---

# Story 4.1: Service Package Management

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

LÃ  Admin hoáº·c Editor,  
tÃ´i muá»‘n táº¡o vÃ  quáº£n lÃ½ cÃ¡c gÃ³i dá»‹ch vá»¥,  
Ä‘á»ƒ PSB cÃ³ thá»ƒ cáº­p nháº­t offer vÃ  báº£ng giÃ¡ mÃ  khÃ´ng cáº§n sá»­a code hoáº·c deploy láº¡i.

## Acceptance Criteria

1. Given má»™t user cÃ³ quyá»n ná»™i dung má»Ÿ Service Package Management, when danh sÃ¡ch load, then há» tháº¥y cÃ¡c gÃ³i vá»›i tÃªn, giÃ¡, Ä‘á»‘i tÆ°á»£ng, tráº¡ng thÃ¡i ná»•i báº­t, visibility vÃ  thá»© tá»± hiá»ƒn thá»‹, and Sales khÃ´ng truy cáº­p Ä‘Æ°á»£c surface nÃ y.
2. Given user táº¡o hoáº·c sá»­a má»™t package vá»›i dá»¯ liá»‡u há»£p lá»‡, when há» save draft, then package Ä‘Æ°á»£c persist vá»›i name, price, target audience, description, features, featured status vÃ  CTA, and danh sÃ¡ch pháº£n Ã¡nh thay Ä‘á»•i.
3. Given package thiáº¿u name hoáº·c price, when user cá»‘ publish package Ä‘Ã³, then publish bá»‹ cháº·n, and field-level errors chá»‰ rÃµ field thiáº¿u.
4. Given user hide hoáº·c archive má»™t package, when action Ä‘Æ°á»£c confirm vÃ  publish thÃ nh cÃ´ng, then package Ä‘Ã³ khÃ´ng cÃ²n xuáº¥t hiá»‡n á»Ÿ public package blocks, and váº«n cÃ³ thá»ƒ xem trong admin filters khi phÃ¹ há»£p.
5. Given user Ä‘á»•i thá»© tá»± package, when há» save vÃ  publish, then thá»© tá»± admin vÃ  thá»© tá»± public khá»›p nhau.

## Tasks / Subtasks

- [x] Táº¡o pricing domain schema, migration vÃ  seed/fallback boundary (AC: 1, 2, 4, 5)
  - [x] ThÃªm `src/db/schema/pricing.ts` vá»›i báº£ng draft/admin `service_packages` vÃ  báº£ng public snapshot `published_service_packages`; export tá»« `src/db/schema/index.ts`.
  - [x] Draft table pháº£i cho phÃ©p lÆ°u nhÃ¡p chÆ°a hoÃ n chá»‰nh Ä‘á»§ Ä‘á»ƒ publish blockers cÃ³ Ã½ nghÄ©a: `name` vÃ  `price` cÃ³ thá»ƒ trá»‘ng/null á»Ÿ draft, nhÆ°ng publish snapshot báº¯t buá»™c cÃ³ giÃ¡ trá»‹ Ä‘Ã£ trim.
  - [x] Include fields: `id`, `name`, `price`, `audience`, `description`, `features` JSONB typed `string[]`, `isFeatured`, `ctaLabel`, `ctaHref`, `visibility`, `displayOrder`, `updatedByUserId`, `publishedByUserId`, `createdAt`, `updatedAt`, `publishedAt`.
  - [x] DÃ¹ng check constraints/indexes cho `visibility` (`draft`, `visible`, `hidden`, `archived`) vÃ  list/order query (`visibility`, `displayOrder`, `updatedAt`); khÃ´ng hard-delete package trong MVP-1.
  - [x] Generate Drizzle migration báº±ng `npm run db:generate`; khÃ´ng sá»­a migration cÅ©.

- [x] Táº¡o server pricing contracts theo boundary hiá»‡n cÃ³ (AC: 1, 2, 3, 4, 5)
  - [x] ThÃªm `src/server/pricing/pricing.types.ts`, `schemas.ts`, `queries.ts`, `service.ts`, `public.ts`.
  - [x] `queries.ts` sá»Ÿ há»¯u admin read models: list packages, load package draft by id, filters theo visibility/status, sort theo `displayOrder` rá»“i `updatedAt`.
  - [x] `schemas.ts` dÃ¹ng Zod cho form/action inputs. Draft save cho phÃ©p incomplete `name`/`price`; publish validation báº¯t buá»™c `name` vÃ  `price`, validate CTA pair báº±ng `isSafeCtaHref` tá»« `@server/content/schemas`, vÃ  trim/max-length cÃ¡c field text.
  - [x] `service.ts` sá»Ÿ há»¯u writes/transactions/revisions: save draft, publish package, hide/archive package, update ordering. UI vÃ  Astro pages khÃ´ng gá»i Drizzle trá»±c tiáº¿p.
  - [x] Publish pháº£i Ä‘á»c draft server-side, validate, upsert published snapshot, update draft metadata/status, record revision `entityType: "service_package"` trong cÃ¹ng transaction. KhÃ´ng publish tá»« hidden form payload.
  - [x] Náº¿u publish/write/revision fail, transaction rollback toÃ n bá»™ vÃ  tráº£ retryable result giá»¯ nguyÃªn draft; khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ package public bá»‹ cáº­p nháº­t má»™t pháº§n.

- [x] ThÃªm Astro Actions cho pricing (AC: 1, 2, 3, 4, 5)
  - [x] Táº¡o `src/actions/pricing.ts` vÃ  export trong `src/actions/index.ts`.
  - [x] Actions Ä‘á» xuáº¥t: `saveServicePackageDraft`, `publishServicePackage`, `archiveServicePackage`, `updateServicePackageOrder`.
  - [x] Má»i action dÃ¹ng `requireRole(CONTENT_ADMIN_ROLES, context.request.headers)`; Sales/unauth bá»‹ cháº·n server-side vá»›i message tiáº¿ng Viá»‡t khÃ´ng lá»™ draft/public metadata.
  - [x] Return shape theo pattern hiá»‡n cÃ³: success cÃ³ `data`/`values`/`message`; failure cÃ³ `values` hoáº·c `draft`, `fieldErrors?`, `formError`, `retryable?`, `blockers?` khi publish bá»‹ cháº·n.

- [x] Thay placeholder `/admin/pricing` báº±ng Service Package Management UI (AC: 1, 2, 3, 4, 5)
  - [x] Update `src/pages/admin/pricing/index.astro` Ä‘á»ƒ load admin package list qua `src/server/pricing/queries.ts`; giá»¯ `export const prerender = false` vÃ  `requireRole(CONTENT_ADMIN_ROLES, ...)`.
  - [x] Táº¡o Astro components dÆ°á»›i `src/components/admin/pricing/`, vÃ­ dá»¥ `ServicePackageList.astro`, `ServicePackageForm.astro`, `ServicePackagePublishPanel.astro`, `ServicePackageOrderControls.astro`.
  - [x] UI hiá»ƒn thá»‹ name, price, audience, featured badge, visibility/status badge, display order, updated/published metadata vÃ  empty/no-match states.
  - [x] Form group field theo Ã½ Ä‘á»‹nh ngÆ°á»i dÃ¹ng: offer basics, feature list, CTA, visibility/order. Features cÃ³ thá»ƒ nháº­p textarea newline rá»“i server transform thÃ nh `string[]`.
  - [x] Publish blockers hiá»‡n gáº§n publish action vÃ  link/anchor vá» field thiáº¿u; toast khÃ´ng pháº£i nÆ¡i duy nháº¥t chá»©a blocker.
  - [x] Hide/archive dÃ¹ng confirmation nÃªu tÃªn package vÃ  háº­u quáº£ public. Archive lÃ  soft state, record váº«n traceable trong admin.
  - [x] DÃ¹ng existing admin primitives (`AdminPageHeader`, `AdminPanel`, `AdminInlineMessage`, `AdminStatusBadge`, `AdminEmptyState`, `admin-button-*`, `form-field`); khÃ´ng táº¡o hero/landing-page layout trong admin.

- [x] ThÃªm public-safe package read path vÃ  wire public package blocks cÃ³ fallback (AC: 4, 5)
  - [x] `src/server/pricing/public.ts` lÃ  helper duy nháº¥t public routes import cho package data; public routes khÃ´ng import `service_packages`, `queries.ts`, actions hoáº·c Drizzle trá»±c tiáº¿p.
  - [x] Helper Ä‘á» xuáº¥t `getPublishedServicePackages(options?)` tráº£ model `{ source: "published" | "fallback", packages }`.
  - [x] Náº¿u chÆ°a cÃ³ published package hoáº·c DB khÃ´ng kháº£ dá»¥ng trong public runtime, fallback sang `packages` tá»« `src/data/content.ts` Ä‘á»ƒ public site khÃ´ng blank.
  - [x] Cáº­p nháº­t cÃ¡c public package blocks hiá»‡n dÃ¹ng `packages`: `src/pages/index.astro`, `src/pages/giai-phap.astro`, `src/pages/website-mau.astro`. Giá»¯ visual structure hiá»‡n táº¡i.
  - [x] Public helper chá»‰ render packages cÃ³ published visibility public/visible; hidden/archived khÃ´ng xuáº¥t hiá»‡n sau publish. Thá»© tá»± public theo `displayOrder`.
  - [x] KhÃ´ng triá»ƒn khai Comparison Table CRUD trong story nÃ y. Náº¿u table headers cáº§n package names, chá»‰ dÃ¹ng published package names nÆ¡i khÃ´ng phÃ¡ `comparisonRows`; row/value management thuá»™c Story 4.2.

- [x] Revision vÃ  lifecycle guardrails (AC: 2, 3, 4, 5)
  - [x] Revision `draft_saved` cho save draft náº¿u service thay Ä‘á»•i persisted state; `published` cho publish; `archived` hoáº·c `draft_saved` cho hide/archive tÃ¹y service contract, nhÆ°ng entity type pháº£i lÃ  `service_package`.
  - [x] `previousSnapshot` cá»§a publish lÃ  published snapshot trÆ°á»›c Ä‘Ã³ hoáº·c `null`; khÃ´ng dÃ¹ng draft snapshot lÃ m previous public state.
  - [x] `newSnapshot` lÃ  snapshot persisted sau write, gá»“m field public, visibility, display order, `publishedAt`, `publishedByUserId`.
  - [x] Draft save sau publish khÃ´ng Ä‘Æ°á»£c tá»± Ä‘á»•i public output cho tá»›i publish káº¿ tiáº¿p.
  - [x] KhÃ´ng thÃªm approval workflow, bulk commercial publish, comparison rows, sample website CRUD, unarchive hard-flow, restore/diff UI hoáº·c full media picker trong story nÃ y.

- [x] ThÃªm focused tests vÃ  cháº¡y verification (AC: 1, 2, 3, 4, 5)
  - [x] ThÃªm `tests/e2e/admin-service-packages.spec.ts` hoáº·c tÃªn tÆ°Æ¡ng Ä‘Æ°Æ¡ng.
  - [x] Source-contract tests: pricing schema/migration tá»“n táº¡i; schema index export pricing; actions index export pricing; `/admin/pricing` khÃ´ng cÃ²n placeholder; public routes import `@server/pricing/public` vÃ  khÃ´ng import admin pricing queries/actions/Drizzle.
  - [x] Service tests báº±ng mock DB: save draft persists fields/features/CTA/order; publish blocks missing name/price; invalid CTA blocked; publish upserts snapshot and revision; write/revision failure returns retryable without partial publish; hidden/archived package excluded from public helper after publish.
  - [x] Permission tests: Admin/Editor allowed; Sales/unauth direct route/action denied and receives no package draft payload.
  - [x] UI/source tests: list shows status text labels, empty state, confirmation copy for archive, blocker copy near publish action, no landing-page classes under admin pricing components.
  - [x] Run `npm run check`, `npm run build`, focused service package spec, `tests/e2e/admin-shell.spec.ts`, `tests/e2e/admin-dashboard.spec.ts`, `tests/e2e/admin-revisions.spec.ts`, and recommended full Chromium regression before code review.

### Review Findings

- [x] [Review][Patch] Client-supplied IDs can create new packages [src/server/pricing/service.ts:462]
- [x] [Review][Patch] Archive action mutates the published snapshot immediately instead of waiting for publish [src/server/pricing/service.ts:653]
- [x] [Review][Patch] Reordered published package snapshots can stay stale after publishing [src/server/pricing/service.ts:579]
- [x] [Review][Patch] Reorder action accepts empty, duplicate, or stale package IDs and still reports success [src/server/pricing/schemas.ts:142]
- [x] [Review][Patch] Archive confirmation can bind multiple handlers and show multiple dialogs [src/components/admin/pricing/ServicePackagePublishPanel.astro:137]
- [x] [Review][Patch] Hide visibility changes lack the required public-impact confirmation [src/components/admin/pricing/ServicePackageForm.astro:37]
- [x] [Review][Patch] Filtered admin views show the wrong empty state and can misroute save results [src/pages/admin/pricing/index.astro:127]
- [x] [Review][Patch] Generic publish/archive action errors can be swallowed without a visible message [src/components/admin/pricing/ServicePackageList.astro:122]
- [x] [Review][Patch] New package display order is computed from the filtered list instead of all packages [src/pages/admin/pricing/index.astro:110]
- [x] [Review][Patch] Order form can submit stale or empty values as successful order updates [src/components/admin/pricing/ServicePackageOrderControls.astro:60]
- [x] [Review][Patch] Home package cards can render fixed-page section items instead of published package snapshots [src/pages/index.astro:68]
- [x] [Review][Patch] Public pricing CTA fallback misses blank labels or blank hrefs [src/pages/index.astro:172]
- [x] [Review][Patch] Giai-phap comparison headers can desync from static comparison rows [src/pages/giai-phap.astro:104]
- [x] [Review][Patch] Public package sections can render empty when all rows are hidden or archived [src/pages/index.astro:136]

## Dev Notes

### Current Repository State

- Workspace hiá»‡n khÃ´ng pháº£i Git repository; story dÃ¹ng `baseline_commit: NO_VCS` vÃ  dá»±a trÃªn file/story inspection.
- `/admin/pricing` hiá»‡n lÃ  placeholder á»Ÿ `src/pages/admin/pricing/index.astro`; route Ä‘Ã£ protected báº±ng `requireRole(CONTENT_ADMIN_ROLES, ...)`.
- Navigation vÃ  dashboard Ä‘Ã£ cÃ³ link `/admin/pricing` cho Admin/Editor; Sales khÃ´ng tháº¥y route nÃ y theo `src/server/auth/permissions.ts`.
- Commercial package content hiá»‡n hardcoded trong `src/data/content.ts` (`packages`, `comparisonRows`, `quickComparisonRows`) vÃ  Ä‘Æ°á»£c public pages Ä‘á»c trá»±c tiáº¿p.
- Public package blocks hiá»‡n cÃ³ á»Ÿ `src/pages/index.astro`, `src/pages/giai-phap.astro`, `src/pages/website-mau.astro`.
- Revision foundation Ä‘Ã£ cÃ³ `src/db/schema/revisions.ts`, `src/server/revisions/service.ts`, `src/server/revisions/queries.ts`; entity type `service_package` Ä‘Ã£ náº±m trong revision allowlist/tests.
- KhÃ´ng cÃ³ `src/server/pricing/*`, `src/actions/pricing.ts`, hoáº·c `src/db/schema/pricing.ts` hiá»‡n táº¡i. Táº¡o module má»›i theo architecture, khÃ´ng nhá»“i pricing logic vÃ o content/page modules.

### Source Requirements

- Epic Story 4.1 yÃªu cáº§u Admin/Editor táº¡o, sá»­a, áº©n, sáº¯p xáº¿p Service Package; má»—i package cÃ³ name, price, audience, description, features, featured status vÃ  CTA; publish bá»‹ cháº·n náº¿u thiáº¿u name hoáº·c price. [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.1: Service Package Management`]
- PRD FR-12 lÃ  source chÃ­nh cho Service Package Management; FR-30/FR-32 yÃªu cáº§u revision vÃ  public chá»‰ Ä‘á»c published content. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.5 Service Package and Pricing Management`, `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`]
- Addendum nháº¥n máº¡nh content store khÃ´ng tiáº¿p tá»¥c hardcode mutable product content báº±ng TypeScript khi admin tháº­t hoáº¡t Ä‘á»™ng. [Source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md#Current Public Website Data Sources`]
- Architecture Ä‘áº·t pricing domain á»Ÿ `src/server/pricing`, `src/actions/pricing.ts`, `src/db/schema/pricing.ts`, `src/components/admin/pricing`, vÃ  `/admin/pricing`. [Source: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`]
- UX key flow UJ-1 yÃªu cáº§u pricing update theo edit -> save draft -> preview/check -> publish -> revision record -> public update. [Source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 1 - UJ-1. Quang cáº­p nháº­t báº£ng giÃ¡ trÆ°á»›c khi cháº¡y chiáº¿n dá»‹ch`]

### Data Model Contract

Recommended draft table:

```ts
export const servicePackages = pgTable("service_packages", {
  id: text("id").primaryKey(),
  name: text("name"),
  price: text("price"),
  audience: text("audience"),
  description: text("description"),
  features: jsonb("features").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  isFeatured: boolean("is_featured").notNull().default(false),
  ctaLabel: text("cta_label"),
  ctaHref: text("cta_href"),
  visibility: text("visibility").notNull().default("draft"),
  displayOrder: integer("display_order").notNull().default(0),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
  publishedByUserId: text("published_by_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});
```

Recommended published table:

```ts
export const publishedServicePackages = pgTable("published_service_packages", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  price: text("price").notNull(),
  audience: text("audience").notNull(),
  description: text("description").notNull(),
  features: jsonb("features").$type<string[]>().notNull(),
  isFeatured: boolean("is_featured").notNull(),
  ctaLabel: text("cta_label").notNull(),
  ctaHref: text("cta_href").notNull(),
  visibility: text("visibility").notNull(),
  displayOrder: integer("display_order").notNull(),
  publishedByUserId: text("published_by_user_id").references(() => user.id, { onDelete: "set null" }),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
});
```

Implementation may adjust nullable columns, but tests must prove: incomplete drafts can be preserved; publish cannot create a public package without name and price; hidden/archived published snapshots are excluded from public helper; draft changes do not leak to public.

### Service And Action Contract

- Prefer explicit names over generic names: `saveServicePackageDraft`, `publishServicePackage`, `archiveServicePackage`, `updateServicePackageOrder`.
- Generate package ids with `randomUUID()` in service code for new packages; do not trust client-supplied arbitrary ids for create.
- Draft save should normalize `features` from newline/array input into trimmed non-empty strings.
- CTA validation should reuse exported `isSafeCtaHref` from `src/server/content/schemas.ts` so URL behavior stays consistent with Page Content.
- Use Drizzle transaction plus advisory lock for publish/order if concurrent writes could reorder or partially publish packages. Follow the pattern recently fixed in `src/server/content/service.ts`: errors that should rollback must escape the transaction callback.
- Do not catch revision errors inside the transaction and then return failure after writes have committed.

### Admin UI And UX Requirements

- Surface title stays "GÃ³i dá»‹ch vá»¥ & báº£ng giÃ¡", but visible scope for this story should label the active section "GÃ³i dá»‹ch vá»¥". Comparison Table can remain a disabled/informational section with "Sáº½ triá»ƒn khai á»Ÿ Story 4.2" copy only if needed.
- Use dense internal-tool layout: list/filter + editor/publish panel; no marketing hero, oversized cards, gradients, or public landing-page presentation.
- Every status has text label: "NhÃ¡p", "Hiá»ƒn thá»‹", "áº¨n", "LÆ°u trá»¯", "Ná»•i báº­t", "CÃ´ng khai", "CÃ³ thay Ä‘á»•i nhÃ¡p".
- Archive/hide confirmation must name the package and say it will disappear from public blocks after publish.
- Save failure must preserve form inputs and offer retry; publish blockers must show missing fields near publish action.
- Tablet must remain usable for list/edit quick work; no hover-only row actions.

### Public Rendering Contract

- Public helper is additive and safe: before first publish or when DB is unavailable, public site keeps current hardcoded packages from `src/data/content.ts`.
- Public helper should return package shape compatible with current components/pages: `{ name, price, audience, description, features, highlighted/isFeatured, ctaLabel?, ctaHref? }`.
- Public package cards should use published/fallback packages for Home, Giáº£i phÃ¡p and Website máº«u package blocks.
- Comparison rows remain out of scope. Do not rewrite `PricingTable` or comparison values beyond what is needed to avoid broken headers.
- Public routes must not call admin queries or actions, and must not read draft tables directly.

### Previous Work Intelligence

- Story 3.5 established the draft/published split for fixed page content. Mirror the same mental model for service packages: admin draft table is not the public source; published snapshot is public source.
- Story 3.5 code review found partial publish writes committed when errors were caught inside the transaction. Pricing publish must let DB/revision errors rollback the transaction before returning retryable failure.
- Story 3.5 also added a shared advisory lock between draft save and publish for page content. Pricing should use a similar lock if package order/publish can race with save/order mutations.
- Story 3.5 public routes now use published page content while preserving static arrays for Epic 4/5 entities. This story is the first step replacing the package arrays, but must keep fallback behavior so public pages do not blank before first publish.
- Story 2.4 settings publish and Story 3.5 page publish are the local examples for blockers, retryable failure, revision capture and published timestamp/editor metadata.

### Anti-Patterns And Scope Boundaries

- Do not keep `/admin/pricing` as a placeholder once this story is implemented.
- Do not make `visibility = "visible"` in draft table enough for public rendering; public routes must read published snapshots or fallback static content.
- Do not delete rows for hide/archive; use soft state.
- Do not implement Comparison Table row management, Sample Website CRUD, bulk commercial publish, public preview route for pricing, approval workflow, revision restore/diff, full media picker, REST API layer, TanStack Query or global client state in this story.
- Do not call Drizzle from `.astro` pages or components.
- Do not introduce a new UI library; use existing Astro/admin primitives and Tailwind/global CSS classes.

### Expected File Changes

Likely new files:

- `src/actions/pricing.ts`
- `src/components/admin/pricing/ServicePackageForm.astro`
- `src/components/admin/pricing/ServicePackageList.astro`
- `src/components/admin/pricing/ServicePackageOrderControls.astro`
- `src/components/admin/pricing/ServicePackagePublishPanel.astro`
- `src/db/schema/pricing.ts`
- `src/server/pricing/pricing.types.ts`
- `src/server/pricing/schemas.ts`
- `src/server/pricing/queries.ts`
- `src/server/pricing/service.ts`
- `src/server/pricing/public.ts`
- `tests/e2e/admin-service-packages.spec.ts`
- New Drizzle migration and meta snapshot under `drizzle/` and `drizzle/meta/`

Likely updates:

- `_bmad-output/implementation-artifacts/4-1-service-package-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/actions/index.ts`
- `src/db/schema/index.ts`
- `src/pages/admin/pricing/index.astro`
- `src/pages/index.astro`
- `src/pages/giai-phap.astro`
- `src/pages/website-mau.astro`
- `tests/e2e/admin-shell.spec.ts`
- `tests/e2e/admin-dashboard.spec.ts`
- `tests/e2e/admin-revisions.spec.ts`

### Latest Technical Information

Verified on 2026-06-22 from local `package.json`, `npm view`, and official docs:

- Astro latest on npm is `7.0.0`, while this repo pins `astro` `^6.4.8`. Do not upgrade Astro in this story; use the installed Astro 6 action/page patterns already in the repo.
- Astro Actions support server-side backend functions with input validation; `accept: "form"` is the correct path for HTML form submissions that should parse `FormData` through Zod. Source: https://docs.astro.build/en/guides/actions/ and https://docs.astro.build/en/reference/modules/astro-actions/
- Drizzle ORM latest on npm is `0.45.2`, matching the repo. Drizzle transactions rollback as one logical unit when errors escape the transaction callback. Source: https://orm.drizzle.team/docs/transactions
- Drizzle PostgreSQL JSON/JSONB columns can use `.$type<...>()` for TypeScript inference, but this is compile-time only; runtime validation belongs in Zod/service code. Source: https://orm.drizzle.team/docs/column-types/pg
- Drizzle index/check constraints are supported in schema declarations; use them for visibility/status and list ordering. Source: https://orm.drizzle.team/docs/indexes-constraints
- Drizzle Kit latest on npm is `0.31.10`, matching the repo; continue using `npm run db:generate` and committed migrations. Source: https://orm.drizzle.team/docs/migrations
- Zod latest on npm is `4.4.3`, matching the repo. Follow local schema style and avoid broad Zod refactors while adding pricing schemas. Source: https://zod.dev/basics and https://zod.dev/v4
- Playwright latest on npm is `1.61.0`, matching the repo; keep focused E2E/source-contract tests under `tests/e2e`.

### Testing Requirements

Required before review:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line`
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line`

Recommended before review:

- `npm run test:e2e -- --project=chromium --reporter=line`

Tests must prove:

- Admin/Editor can open and mutate Service Package Management; Sales cannot.
- Draft save persists name, price, audience, description, features, featured status, CTA, visibility and order.
- Publish blocks missing name/price and invalid CTA with field-level errors.
- Successful publish writes published snapshot, updates draft metadata/status, creates `service_package` revision and exposes timestamp/editor metadata.
- Hidden/archived package is excluded from public helper after publish while remaining visible through admin filters.
- Public routes use published package helper with fallback before first publish and do not read draft/admin paths.
- Existing dashboard, shell, revisions and page publish regressions still pass.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 4.1: Service Package Management`
- Epic 4 context: `_bmad-output/planning-artifacts/epics.md#Epic 4: Commercial Offer & Sample Website Management`
- Readiness note for Story 4.5 scope risk: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md#Risks and Recommendations`
- PRD FR-12/FR-13 commercial scope: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.5 Service Package and Pricing Management`
- PRD FR-30/FR-32 revision/publish: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#5.12 Revision History and Publishing`
- PRD addendum content model: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md#Content Model Notes`
- Architecture pricing module locations: `_bmad-output/planning-artifacts/architecture.md#Project Structure & Boundaries`
- Architecture service/action/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries`
- UX Publishing Safety: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Publishing Safety`
- UX Flow UJ-1: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md#Flow 1 - UJ-1. Quang cáº­p nháº­t báº£ng giÃ¡ trÆ°á»›c khi cháº¡y chiáº¿n dá»‹ch`
- Design admin components: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md#Components`
- Previous completed publish pattern: `_bmad-output/implementation-artifacts/3-5-publish-fixed-page-content-to-public-site.md`
- Local helpers to reuse: `src/server/content/schemas.ts`, `src/server/revisions/service.ts`, `src/server/settings/service.ts`, `src/server/content/service.ts`

### Project Structure Notes

- Alignment: this story introduces the pricing domain exactly where architecture expects it: `src/server/pricing`, `src/actions/pricing.ts`, `src/db/schema/pricing.ts`, `src/components/admin/pricing`, `/admin/pricing`.
- Detected variance: architecture listed `src/components/admin/pricing/PricingEditorIsland.tsx`, but current admin implementation is Astro-form heavy. Prefer Astro components for this story unless a tested interaction truly requires React.
- Detected variance: public package arrays are still hardcoded in `src/data/content.ts`. Keep them as fallback only after adding `src/server/pricing/public.ts`.
- `project-context.md` was not found; this story is based on PRD, addendum, architecture, UX docs, readiness report, previous completed stories, current repository inspection, npm version checks and official docs.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED: `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line` failed before implementation because `src/server/pricing/public` did not exist.
- `npm run db:generate` generated `drizzle/0013_slimy_liz_osborn.sql`.
- `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line` passed: 9 passed.
- `npm run check` passed: 0 errors, 0 warnings.
- `npm run build` passed.
- `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` passed: 23 passed, 11 skipped.
- `npm run test:e2e -- --project=chromium --reporter=line` passed: 109 passed, 38 skipped.
- Review patch verification: `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line` passed: 12 passed.
- Review patch verification: `npm run check` passed: 0 errors, 0 warnings.
- Review patch verification: `npm run build` passed.
- Review patch verification: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` passed: 23 passed, 11 skipped.
- Review chunk 2 verification: `npm run check` passed: 0 errors, 0 warnings.
- Review chunk 2 verification: `npm run test:e2e -- tests/e2e/admin-service-packages.spec.ts --project=chromium --reporter=line` passed: 12 passed.
- Review chunk 2 verification: `npm run build` passed.
- Review chunk 2 verification: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts tests/e2e/admin-dashboard.spec.ts tests/e2e/admin-revisions.spec.ts --project=chromium --reporter=line` passed: 23 passed, 11 skipped.
- Review chunk 2 verification: `npm run test:e2e -- --project=chromium --reporter=line` passed: 112 passed, 38 skipped.

### Completion Notes List

- Implemented pricing draft and published snapshot schema with Drizzle migration, visibility constraints, ordering indexes, and public snapshot separation.
- Added pricing server domain for schemas, admin queries, transactional save/publish/archive/order services, revision records, public published-package helper, and static fallback behavior.
- Added Astro Actions under `actions.pricing` with Admin/Editor role enforcement.
- Replaced `/admin/pricing` placeholder with Service Package Management UI using existing admin primitives, package filters, draft forms, order controls, publish blockers, and archive confirmation controls.
- Wired Home, Giai Phap, and Website Mau package blocks to `@server/pricing/public` while preserving existing static package fallback.
- Added focused Playwright/source-contract/service tests for schema/action/public-route boundaries, permission scope, draft save, publish blockers, revisions, archive, and public filtering.
- Repository has no Git metadata in this workspace, so baseline remains `NO_VCS`.
- Applied code-review chunk 1 patches for server/data/action findings: guarded client-supplied create IDs, kept archive draft-only until publish, synced published order during publish, and hardened reorder validation/stale-id handling.
- Applied code-review chunk 2 patches for admin/public UI: guarded duplicate confirmation handlers, added hide confirmation, fixed filtered result routing and empty states, surfaced global action feedback, computed create order from all packages, hardened order form fallback, used published package snapshots on Home, added blank CTA fallbacks, guarded comparison headers, and hid empty public package sections when no visible published packages remain.

### File List

- `_bmad-output/implementation-artifacts/4-1-service-package-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0013_slimy_liz_osborn.sql`
- `drizzle/meta/0013_snapshot.json`
- `drizzle/meta/_journal.json`
- `src/actions/index.ts`
- `src/actions/pricing.ts`
- `src/components/admin/pricing/ServicePackageForm.astro`
- `src/components/admin/pricing/ServicePackageList.astro`
- `src/components/admin/pricing/ServicePackageOrderControls.astro`
- `src/components/admin/pricing/ServicePackagePublishPanel.astro`
- `src/db/schema/index.ts`
- `src/db/schema/pricing.ts`
- `src/pages/admin/pricing/index.astro`
- `src/pages/giai-phap.astro`
- `src/pages/index.astro`
- `src/pages/website-mau.astro`
- `src/server/pricing/pricing.types.ts`
- `src/server/pricing/public.ts`
- `src/server/pricing/queries.ts`
- `src/server/pricing/schemas.ts`
- `src/server/pricing/service.ts`
- `tests/e2e/admin-service-packages.spec.ts`

## Change Log

- 2026-06-22: Implemented Story 4.1 Service Package Management and moved story to review.
- 2026-06-24: Applied Story 4.1 code-review chunk 1 patches and kept story in review for remaining UI/public/tests review chunk.
- 2026-06-24: Applied Story 4.1 code-review chunk 2 patches, passed focused/full verification, and moved story to done.

