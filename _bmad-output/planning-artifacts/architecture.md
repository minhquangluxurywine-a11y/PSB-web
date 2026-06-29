---
stepsCompleted:
  - 1
  - 2
  - 3
  - 4
  - 5
  - 6
  - 7
  - 8
lastStep: 8
status: "complete"
completedAt: "2026-06-20"
inputDocuments:
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md"
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md"
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/validation-report.md"
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/review-rubric.md"
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/.decision-log.md"
  - "_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md"
  - "_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md"
  - "_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/.decision-log.md"
  - "_bmad-output/implementation-artifacts/spec-psb-company-website.md"
workflowType: "architecture"
project_name: "PSB web"
user_name: "Admin"
date: "2026-06-18"
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
PSB Admin có 34 functional requirements. MVP-1 tập trung vào các năng lực vận hành cốt lõi: đăng nhập và phân quyền Admin/Editor/Sales; dashboard vận hành; Global Settings thay thế `src/config/site.ts`; Page Content Management cho 6 trang công khai cố định; quản lý Service Package và Comparison Table; Sample Website; Knowledge Article và category; Lead Management; Revision History dạng read-only; Media handling tối thiểu; User/Role management cơ bản.

Về mặt kiến trúc, đây không phải một page builder tự do. Page Content dùng schema cố định theo từng trang và từng section type. Các entity lặp lại như service package, comparison row, sample website, article, category, lead, note, media asset và revision cần có source of truth nhất quán để public website render đúng mà không tiếp tục phụ thuộc vào hardcoded TypeScript.

**Non-Functional Requirements:**
Các NFR định hình kiến trúc gồm: mọi route admin phải yêu cầu đăng nhập; dữ liệu Lead chỉ hiển thị cho Admin và Sales; nội dung quan trọng phải có Revision; admin phải đạt WCAG AA cơ bản; desktop từ 1280px là authoring surface chính, tablet hỗ trợ list/edit nhanh, mobile dưới 768px chỉ hỗ trợ tác vụ khẩn như xem/cập nhật lead; validation field-level bắt buộc cho URL/email/phone/slug; save failure phải giữ dirty state; các list lớn dùng pagination mặc định 25 item/page và filter/search phản hồi dưới 1 giây với dữ liệu MVP dưới 5.000 record/list; media MVP giới hạn 5MB/image và 20MB/document nếu upload được đưa vào scope.

**Scale & Complexity:**
Dự án có độ phức tạp medium, nghiêng high vì vừa là CMS, vừa có lead privacy, RBAC, draft/publish, preview và audit trail. Không có yêu cầu real-time, multi-tenancy, approval workflow nhiều bước, CRM đầy đủ, notification automation hoặc compliance chính thức trong MVP-1.

- Primary domain: full-stack web admin/CMS
- Complexity level: medium-high
- Estimated architectural components: 12

### Technical Constraints & Dependencies

Public website hiện có dùng Astro + Tailwind CSS. Shared company/contact settings hiện nằm ở `src/config/site.ts`; reusable content nằm ở `src/data/content.ts`; page-level content nằm trực tiếp trong `src/pages`; image content đang là placeholder component. Architecture cần quyết định cách chuyển mutable content sang persistent content store có CRUD, draft/published state, lead records, revision snapshots và entity references.

Default từ PRD: admin nằm cùng sản phẩm dưới `/admin` hoặc app cùng repository, trừ khi có lý do deployment/security rõ để tách. Publish flow mặc định là Save draft + Preview + direct Publish bởi Admin/Editor trong MVP-1. Approval workflow, full Media Library, Free Resource Management, Lead export, notification integrations, Revision restore UI/diff UI và detailed permissions thuộc MVP-2 trừ khi PSB promote.

### Cross-Cutting Concerns Identified

- Authentication, session expiry và route protection cho toàn bộ `/admin`.
- Role-based authorization cho Admin, Editor và Sales, bao gồm navigation shaping và direct URL denial.
- Content schema cho 6 public pages cố định, không phải free-form page builder.
- Draft/published/hidden/archived lifecycle cho content entities.
- Publish safety: field validation, preview, explicit publish, revision capture.
- Revision/audit model cho Global Settings, Page Content, Service Package, Comparison Table, Sample Website và Knowledge Article.
- Lead privacy, lead status history và lead notes.
- Media Asset abstraction, kể cả khi MVP-1 chỉ dùng URL/basic upload/reference.
- Search/filter/sort/pagination cho Lead, Article, Sample Website và Media.
- Dirty state preservation, retryable save failures và field-level validation UX.
- Accessibility: labels, focus order, keyboard navigation, modal focus trap, status text labels.
- Responsive admin behavior: desktop authoring, tablet support, mobile limited urgent workflow.

## Starter Template Evaluation

### Primary Technology Domain

Full-stack web admin/CMS on top of the existing Astro public website.

### Starter Options Considered

- Existing Astro + Tailwind project: best fit because the public website already exists, current content sources are in `src/config/site.ts`, `src/data/content.ts`, and `src/pages`, and PRD defaults to an admin surface under `/admin`.
- Official Astro starter via `npm create astro@latest`: useful for a fresh project, but not appropriate as a re-initialization path for this repository.
- Next.js `create-next-app`: strong full-stack React foundation, but would imply a larger rewrite or separate admin app.
- Create T3 App: strong typesafe Next.js starter, but introduces more stack decisions than MVP-1 currently requires.

### Selected Starter: Existing Astro + Tailwind Codebase

**Rationale for Selection:**
The architecture should extend the current Astro/Tailwind project rather than replace it. This preserves the existing public website, brand tokens, route structure, and content model while allowing the admin to be added under `/admin`. Astro supports server-side/on-demand rendering, API routes/endpoints, Actions, sessions through adapters, and React integration if specific admin screens need richer interactivity.

**Initialization Command:**

```bash
# No re-initialization. Continue from the existing repo.
npm install
npm run check
npm run build
```

For a fresh equivalent project only:

```bash
npm create astro@latest
```

**Architectural Decisions Provided by Starter:**

**Language & Runtime:**
TypeScript-oriented Astro project using ESM.

**Styling Solution:**
Tailwind CSS v4 with project-level brand tokens and global CSS.

**Build Tooling:**
Astro/Vite build pipeline with static public pages today and a path to on-demand rendering for admin/server behavior.

**Testing Framework:**
No full test framework selected by the starter yet; current repo includes Playwright as a dev dependency, so E2E/browser checks are the natural first test layer.

**Code Organization:**
Existing structure uses `src/config`, `src/data`, `src/layouts`, `src/components`, `src/pages`, and `src/styles`. Admin architecture should preserve this pattern while adding admin-specific routes/components/modules.

**Development Experience:**
Existing scripts: `npm run dev`, `npm run check`, `npm run build`, `npm run preview`.

**Note:** The first implementation story should not recreate the project. It should adapt the existing Astro app for the selected architecture foundation.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**
- Data store: PostgreSQL as the primary database, accessed through Drizzle ORM.
- Auth/security: Better Auth with Drizzle/Postgres, email/password login, Admin-created accounts only.
- API/write path: Astro Actions for admin mutations, with Zod validation and server-side role checks.
- Admin frontend foundation: Astro SSR/on-demand rendering with selective React islands for stateful admin tools.
- Deployment target: Vercel with Neon Postgres as the primary path, Railway + Node adapter as fallback.

**Important Decisions (Shape Architecture):**
- Public pages read only published content; admin pages can read draft/published content by role.
- Revision capture belongs in domain write services, not UI components.
- No separate cache in MVP-1; use indexes and pagination first.
- No full SPA admin in MVP-1; hydrate only interactive islands.
- No formal external API schema in MVP-1.

**Deferred Decisions (Post-MVP):**
- Approval workflow, detailed permission matrix, SSO/MFA, full Media Library, Lead export, notification integrations, revision restore/diff UI, external API documentation, dedicated rate limiting, queue/cache layer.

### Data Architecture

**Decision:** Use PostgreSQL as the primary content and operational database, accessed through Drizzle ORM.

**Verified versions:**
- `drizzle-orm`: 0.45.2
- `drizzle-kit`: 0.31.10
- `zod`: 4.4.3
- PostgreSQL provider: undecided, but Neon/Railway/Supabase/local Postgres remain compatible options.

**Rationale:**
PSB Admin needs relational content, role-limited Lead data, draft/published lifecycles, revision snapshots, filters, pagination and future-safe media references. PostgreSQL gives a durable production-grade data model without forcing a separate CMS product. Drizzle keeps schema and queries close to TypeScript while remaining lighter than a larger full-stack starter.

**Data modeling approach:**
Use relational tables for users, roles, global settings, pages, page sections, service packages, comparison tables, sample websites, knowledge articles, categories, leads, lead notes, media assets and revisions.

**Validation strategy:**
Use Zod schemas at server action/API boundaries and shared field constraints for required fields, URL/email/phone/slug validation and publish blockers.

**Migration strategy:**
Use Drizzle Kit migrations committed to the repo. Migration execution becomes part of deployment or release checklist.

**Caching strategy:**
Do not introduce a separate cache in MVP-1. Public content can be loaded from published records and optimized later if build/runtime profiling shows a need.

### Authentication & Security

**Decision:** Use Better Auth with the Drizzle adapter on the same PostgreSQL database.

**Verified versions:**
- `better-auth`: 1.6.20
- Astro current project: 6.4.8
- Drizzle ORM: 0.45.2

**Rationale:**
PSB Admin needs internal email/password login, session expiry, role-aware navigation, protected `/admin` routes and role-limited Lead access. Better Auth fits Astro, supports email/password and session management, and can use Drizzle/Postgres so auth data stays with the application database.

**Authentication method:**
Use email + password for MVP-1. Disable public self-signup; only Admin-created accounts can access admin.

**Authorization pattern:**
Use central server-side helpers:
- `requireUser()`
- `requireRole(["admin"])`
- `requireRole(["admin", "editor"])`
- `requireRole(["admin", "sales"])`

UI navigation may hide unavailable surfaces, but server-side role checks remain the source of truth.

**Route protection:**
Protect every `/admin` page, action and endpoint. Direct URL access to unauthorized surfaces returns redirect/no-permission without leaking Lead or content data.

**Session policy:**
Use secure HTTP-only cookies. Default inactivity/expiry target follows PRD assumption: 24 hours.

**API/action security:**
All mutations validate input with Zod and enforce role checks server-side. Lead reads/writes are limited to Admin and Sales. Publish actions require Admin or Editor and must create revision records.

**Deferred security features:**
SSO, MFA, detailed permission matrix, audit export and forced permission refresh are deferred beyond MVP-1 unless PSB promotes them.

### API & Communication Patterns

**Decision:** Use Astro Actions for admin mutations, server-side query/service helpers for page reads, and Astro endpoints only where HTTP route semantics are genuinely needed.

**Verified versions:**
- Astro: 6.4.8
- Zod: 4.4.3

**Rationale:**
PSB Admin is form-heavy and workflow-heavy: save draft, publish, update lead status, add note, archive content and update settings. Astro Actions provide type-safe server functions with input validation and lower boilerplate than a broad REST API. Public/admin page reads can call server-side services directly during rendering. Endpoints stay reserved for auth integration, file/media handling, preview URLs, webhooks or future external integrations.

**Communication pattern:**
- Admin pages call service/query functions for read models.
- Admin forms and interactive controls call Astro Actions for mutations.
- All actions enforce `requireUser`/`requireRole` before database writes.
- All action inputs use Zod schemas.
- All writes go through domain services, not directly from UI components to Drizzle.

**Error handling standard:**
Use structured action results:
- `fieldErrors` for validation problems.
- `formError` for cross-field or permission/publish blockers.
- `retryable` flag for transient save failures.
- `revisionId` or affected entity id on successful publish/update when useful.

**Public content read path:**
Public routes read only published content. Admin routes can read draft and published states based on role.

**Preview communication:**
Preview should read draft content through an authenticated admin-only route/action path. Public website must not expose draft content without session authorization.

**API documentation approach:**
No OpenAPI/GraphQL schema in MVP-1. Document action/service contracts in code and architecture patterns. Revisit formal API docs only if external clients or integrations appear.

**Rate limiting strategy:**
MVP-1 uses basic login/action protections through auth/session controls. Dedicated rate limiting can be deferred unless public form submissions become server-backed in MVP-1.

### Frontend Architecture

**Decision:** Use Astro SSR for route/layout composition and selective React islands for stateful admin tools.

**Verified versions:**
- Astro: 6.4.8
- `@astrojs/react`: 5.0.7
- `react`: 19.2.7
- `react-dom`: 19.2.7
- `react-hook-form`: 7.80.0
- `@hookform/resolvers`: 5.4.0
- `@tanstack/react-query`: 5.101.0

**Rationale:**
The public site is already Astro/Tailwind and should stay lightweight. Admin surfaces need richer local state: dirty drafts, field-level validation, filter state, table interactions, preview toggles and lead note/status updates. Selective React islands give enough interactivity without converting the whole product into a SPA.

**Routing strategy:**
Use Astro file-based routes:
- Public website remains under existing public routes.
- Admin routes live under `/admin`.
- Auth pages live under `/admin/login` or equivalent.
- Protected admin pages render only after server-side auth checks.

**Component architecture:**
- Shared visual primitives live in admin component folders and follow `DESIGN.md` tokens.
- Astro components own layout, shell, page structure and server-rendered data loading.
- React islands own interactive widgets: rich forms, editable tables, preview controls, lead detail panels and modal flows.
- Do not put public landing-page hero patterns into admin surfaces.

**Form architecture:**
Use React Hook Form + Zod resolver for complex admin forms. Simple server-rendered forms can use Astro Actions directly, but publish/edit screens should use RHF to support dirty state, field-level errors and retryable failures.

**Server state:**
Start with Astro server-rendered data and action responses. Add TanStack Query only for admin islands that need optimistic update, refetching or shared client-side server-state cache. Do not make TanStack Query mandatory for every page in MVP-1.

**State management:**
Avoid global client state store in MVP-1. Use route data, form state and local component state. Promote state only when multiple admin islands truly need shared live state.

**Performance and bundle strategy:**
Hydrate only islands that need interactivity. Keep dashboard/list pages mostly server-rendered. Avoid making `/admin` a single bundled SPA.

**Accessibility and responsive rules:**
Follow UX spine: WCAG AA target, persistent labels, keyboard-accessible controls, modal focus trap, text status labels and 44px touch targets. Desktop is primary authoring; mobile supports urgent lead/status workflows only.

### Infrastructure & Deployment

**Decision:** Target Vercel for Astro deployment with Neon Postgres as the primary database provider. Keep Railway + Node adapter as the fallback if deployment constraints require a single platform app/database setup.

**Verified versions:**
- `@astrojs/vercel`: 10.0.8
- `@astrojs/node`: 10.1.4
- `@sentry/astro`: 10.59.0
- `@spotlightjs/astro`: 3.2.6

**Rationale:**
The existing project is an Astro public website that now needs server behavior for admin auth, actions, sessions, preview and database reads/writes. Vercel has first-class Astro support, including server-rendered routes and Astro server features through the official adapter. Neon Postgres keeps the database portable and compatible with Drizzle.

**Astro rendering mode:**
Move to an SSR/on-demand capable Astro deployment. Public pages can still be optimized as static/prerendered where safe, but admin routes, actions, auth and preview require server behavior.

**Environment configuration:**
Use environment variables for:
- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- media/storage provider config when selected
- Sentry DSN when monitoring is enabled

Keep `.env.example` updated. Never commit real secrets.

**CI/CD approach:**
Minimum pipeline:
- install dependencies
- run `npm run check`
- run `npm run build`
- run migrations before or during deployment through a controlled release command

**Migration deployment:**
Use Drizzle Kit migrations committed to the repo. Production migrations must run intentionally as part of release, not implicitly from random server requests.

**Monitoring and logging:**
Use platform logs for MVP-1. Add Sentry for server/client errors when admin mutations become production-facing. Use structured server logs for failed auth, failed publish, failed lead mutation and migration errors.

**Scaling strategy:**
No special scaling layer in MVP-1. The assumed volume is below 5,000 records per major list. Optimize database indexes for filters before adding cache or queues.

**Fallback deployment path:**
If Vercel/Neon constraints block deployment, use Astro Node adapter on Railway with Railway Postgres. This preserves the app architecture while changing deployment target.

### Decision Impact Analysis

**Implementation Sequence:**
1. Add SSR/on-demand deployment support and environment structure.
2. Add database foundation, Drizzle schema and migrations.
3. Add Better Auth and route protection.
4. Add domain service/query/action pattern with Zod validation.
5. Migrate current hardcoded public content into seed/published records.
6. Build admin shell and role-aware navigation.
7. Implement MVP-1 admin surfaces by domain: settings, page content, pricing, samples, knowledge, leads, revisions, users.

**Cross-Component Dependencies:**
- Better Auth depends on the database layer and affects all admin routes/actions.
- Public rendering depends on published-content query services.
- Preview depends on draft-content query services plus authenticated route/action protection.
- Publish and lead mutation flows depend on shared revision/audit helpers.
- React islands depend on stable server action contracts and Zod schemas.

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined

**Critical Conflict Points Identified:** 10 areas: database naming, action naming, service boundaries, file placement, component ownership, response formats, validation formats, auth checks, revision capture, loading/error states.

### Naming Patterns

**Database Naming Conventions:**
- Tables use plural snake_case: `users`, `page_sections`, `service_packages`, `lead_notes`.
- Columns use snake_case in database: `user_id`, `created_at`, `published_at`.
- TypeScript maps to camelCase at service/action boundaries: `userId`, `createdAt`.
- Foreign keys use `{entity}_id`: `page_id`, `lead_id`, `media_asset_id`.
- Indexes use `idx_{table}_{columns}`: `idx_leads_status_created_at`.

**API/Action Naming Conventions:**
- Astro Actions use domain-first names: `settings.updateGlobalSettings`, `leads.updateLeadStatus`, `content.publishPage`.
- Action inputs use camelCase.
- Public/internal endpoints use kebab-case route names only when an HTTP route is needed.

**Code Naming Conventions:**
- Astro components: `PascalCase.astro`.
- React islands: `PascalCase.tsx`.
- Services: `src/server/{domain}/{domain}.service.ts`.
- Queries: `src/server/{domain}/{domain}.queries.ts`.
- Schemas: `src/server/{domain}/{domain}.schema.ts`.
- Shared types: `src/server/{domain}/{domain}.types.ts` or `src/types`.

### Structure Patterns

**Project Organization:**
- Public site remains in existing `src/pages`, `src/components`, `src/data`, `src/config`.
- Admin routes live under `src/pages/admin`.
- Admin UI components live under `src/components/admin`.
- React islands live under `src/components/admin/islands`.
- Server-only code lives under `src/server`.
- Database schema and migrations live under `src/db` and `drizzle`.

**Boundary Rules:**
- UI components never call Drizzle directly.
- Actions call domain services.
- Domain services own writes, role enforcement helpers, publish flow and revision creation.
- Query helpers own read models for public/admin pages.
- Public pages only use published-content query helpers.

### Format Patterns

**Action Result Format:**

```ts
type ActionResult<T> = {
  data?: T;
  fieldErrors?: Record<string, string[]>;
  formError?: string;
  retryable?: boolean;
};
```

**Data Exchange Formats:**
- TypeScript/server/action payloads use camelCase.
- Database columns use snake_case.
- Dates cross boundaries as ISO strings unless a component explicitly needs `Date`.
- Booleans are true/false, never 0/1.
- Empty optional fields use `null` in database and `undefined` only inside component-local state.

### Communication Patterns

**Domain Events:**
No separate event bus in MVP-1. Use explicit service calls. If an event-like helper is needed, use past-tense names: `pagePublished`, `leadStatusChanged`.

**State Management:**
- Prefer server-rendered route data.
- Use React Hook Form state for editor forms.
- Use local React state for filters, modals, preview toggles.
- Use TanStack Query only for islands that need refetch/optimistic update/shared server-state cache.

### Process Patterns

**Error Handling Patterns:**
- Validation errors are field-level.
- Permission errors are form/page-level and must not leak hidden Lead data.
- Publish blockers use `formError` plus field links/checklist.
- Retryable failures preserve dirty state.
- Server logs include domain, action name, entity id if safe, and user id.

**Loading State Patterns:**
- Server-rendered pages avoid fake empty states before data loads.
- Islands use local `isPending`/`isSaving` naming.
- Buttons show pending state but keep labels understandable.
- Lists use pagination; no infinite scroll in MVP-1.

### Enforcement Guidelines

**All AI Agents MUST:**
- Keep DB access inside `src/server` services/queries.
- Use Zod schemas for every mutation boundary.
- Enforce role checks server-side for every admin action.
- Create revisions inside publish/update services, not UI.
- Keep public reads separate from draft/admin reads.
- Follow `DESIGN.md` and `EXPERIENCE.md` for admin UI behavior.
- Avoid introducing global state, REST layers, caches, queues or new UI libraries without architecture update.

**Pattern Enforcement:**
- Run `npm run check` and `npm run build`.
- Review changed files for service/action/UI boundary violations.
- Add pattern deviations to architecture or story notes before implementation continues.

### Pattern Examples

**Good Examples:**
- `content.publishPage` action validates input, checks Editor/Admin role, calls `pageContent.service.ts`, creates revision, returns `{ data: { pageId, revisionId } }`.
- `leads.updateLeadStatus` checks Admin/Sales role and writes status history in the same service transaction.
- `src/pages/admin/leads/index.astro` loads rows through `lead.queries.ts`, not direct SQL.

**Anti-Patterns:**
- Calling Drizzle from `.astro` pages or React islands.
- Letting public routes query draft content.
- Returning unrelated error shapes per action.
- Creating revision records manually in UI components.
- Adding a full SPA router for `/admin` in MVP-1.

## Project Structure & Boundaries

### Complete Project Directory Structure

```text
psb-web/
  README.md
  package.json
  package-lock.json
  astro.config.mjs
  tsconfig.json
  postcss.config.mjs
  .env.example
  .gitignore
  drizzle.config.ts
  playwright.config.ts
  public/
    favicon.svg
    assets/
      media/
      uploads/
  drizzle/
    meta/
    migrations/
  docs/
    architecture-notes/
    implementation-notes/
  tests/
    e2e/
      admin-auth.spec.ts
      admin-content.spec.ts
      admin-leads.spec.ts
      public-content.spec.ts
    fixtures/
      admin-users.ts
      content-seed.ts
    support/
      auth.ts
      db.ts
  src/
    actions/
      index.ts
      auth.ts
      settings.ts
      content.ts
      pricing.ts
      samples.ts
      knowledge.ts
      leads.ts
      media.ts
      users.ts
    components/
      ActionLink.astro
      ContactForm.astro
      FaqAccordion.astro
      Footer.astro
      Header.astro
      ImagePlaceholder.astro
      PageHero.astro
      PricingTable.astro
      SectionHeader.astro
      admin/
        layout/
          AdminShell.astro
          AdminSidebar.astro
          AdminTopbar.astro
          AdminMobileNav.astro
        common/
          ConfirmDialog.tsx
          DataTable.tsx
          EmptyState.astro
          FieldError.astro
          FormError.astro
          Pagination.astro
          PublishStatusBadge.astro
          RoleGate.astro
          StatusBadge.astro
        dashboard/
          DashboardSummary.astro
          RecentActivity.astro
        settings/
          SettingsForm.tsx
        pages/
          PageEditorIsland.tsx
          PageSectionEditor.tsx
          PreviewToolbar.tsx
          PublishControls.tsx
        pricing/
          ComparisonTableEditor.tsx
          PricingEditorIsland.tsx
        samples/
          SampleEditorIsland.tsx
          SampleFilters.tsx
        knowledge/
          ArticleEditorIsland.tsx
          CategoryManager.tsx
          KnowledgeFilters.tsx
        leads/
          LeadDetailPanel.tsx
          LeadFilters.tsx
          LeadNoteForm.tsx
          LeadTableIsland.tsx
        media/
          MediaLibraryIsland.tsx
          MediaPickerDialog.tsx
        users/
          UserForm.tsx
          UserTableIsland.tsx
    config/
      env.ts
      site.ts
    data/
      content.ts
      seed/
        initial-public-content.ts
    db/
      client.ts
      migrate.ts
      schema/
        auth.ts
        settings.ts
        pages.ts
        pricing.ts
        samples.ts
        knowledge.ts
        leads.ts
        media.ts
        revisions.ts
        index.ts
    layouts/
      AdminLayout.astro
      BaseLayout.astro
    pages/
      index.astro
      giai-phap.astro
      website-mau.astro
      kien-thuc.astro
      gioi-thieu.astro
      lien-he.astro
      admin/
        index.astro
        login.astro
        settings.astro
        media.astro
        revisions.astro
        users.astro
        pages/
          index.astro
          [slug].astro
        pricing/
          index.astro
        samples/
          index.astro
          [id].astro
        knowledge/
          index.astro
          [id].astro
          categories.astro
        leads/
          index.astro
          [id].astro
        preview/
          [type]/
            [id].astro
      api/
        auth/
          [...all].ts
        media/
          upload.ts
    server/
      auth/
        config.ts
        guards.ts
        password.ts
        session.ts
      settings/
        queries.ts
        schemas.ts
        service.ts
      content/
        public.ts
        queries.ts
        schemas.ts
        service.ts
      pricing/
        queries.ts
        schemas.ts
        service.ts
      samples/
        queries.ts
        schemas.ts
        service.ts
      knowledge/
        queries.ts
        schemas.ts
        service.ts
      leads/
        queries.ts
        schemas.ts
        service.ts
      media/
        queries.ts
        schemas.ts
        service.ts
      revisions/
        queries.ts
        schemas.ts
        service.ts
      users/
        queries.ts
        schemas.ts
        service.ts
      shared/
        action-result.ts
        pagination.ts
        publish.ts
        slug.ts
        validation.ts
    styles/
      global.css
    middleware.ts
```

### Architectural Boundaries

**API Boundaries:**
- Admin mutations use Astro Actions in `src/actions/*`.
- HTTP endpoints exist only where route semantics are required: Better Auth under `src/pages/api/auth/[...all].ts`, media upload under `src/pages/api/media/upload.ts`, and future webhook/integration routes.
- Public pages do not call admin actions. Public routes read published content through `src/server/content/public.ts` and other public-safe query helpers.
- Admin preview routes live under `src/pages/admin/preview` and require an authenticated Admin/Editor session.

**Component Boundaries:**
- Existing public components remain in `src/components`.
- Admin layout and workflow UI live in `src/components/admin`.
- Astro components own page layout, server-loaded data presentation, and low-interactivity UI.
- React islands own editor state, dirty state, table filters, modals, lead note/status controls, and media picker interactions.
- React islands never import Drizzle or server services directly; they call Astro Actions or receive server-rendered props.

**Service Boundaries:**
- Each domain under `src/server/{domain}` follows `queries.ts`, `schemas.ts`, and `service.ts`.
- `queries.ts` owns read models and list/detail filtering.
- `schemas.ts` owns Zod input contracts and publish validation.
- `service.ts` owns writes, transactions, revision capture, role-sensitive behavior, and publish transitions.
- Shared helpers in `src/server/shared` are cross-domain only when the behavior is truly common.

**Data Boundaries:**
- Drizzle schema is defined under `src/db/schema`.
- Migrations are generated into `drizzle/migrations`.
- Database table and column names use snake_case. TypeScript/service/action values use camelCase.
- Public reads must filter to published records. Draft/admin reads stay behind auth guards.
- Lead data is only returned from Admin/Sales-approved query paths.

### Requirements to Structure Mapping

**Feature/Epic Mapping:**
- Auth, roles, and protected admin access: `src/server/auth`, `src/middleware.ts`, `src/pages/admin/login.astro`, `src/pages/admin/users.astro`, `src/components/admin/users`.
- Dashboard: `src/pages/admin/index.astro`, `src/components/admin/dashboard`, domain read helpers for aggregate counts and recent activity.
- Global Settings: `src/pages/admin/settings.astro`, `src/actions/settings.ts`, `src/server/settings`, `src/db/schema/settings.ts`.
- Page Content Management: `src/pages/admin/pages`, `src/actions/content.ts`, `src/server/content`, `src/components/admin/pages`, `src/db/schema/pages.ts`.
- Service Package and Comparison Table: `src/pages/admin/pricing`, `src/actions/pricing.ts`, `src/server/pricing`, `src/components/admin/pricing`, `src/db/schema/pricing.ts`.
- Sample Website Management: `src/pages/admin/samples`, `src/actions/samples.ts`, `src/server/samples`, `src/components/admin/samples`, `src/db/schema/samples.ts`.
- Knowledge Articles and Categories: `src/pages/admin/knowledge`, `src/actions/knowledge.ts`, `src/server/knowledge`, `src/components/admin/knowledge`, `src/db/schema/knowledge.ts`.
- Lead Management: `src/pages/admin/leads`, `src/actions/leads.ts`, `src/server/leads`, `src/components/admin/leads`, `src/db/schema/leads.ts`.
- Media Handling: `src/pages/admin/media.astro`, `src/pages/api/media/upload.ts`, `src/actions/media.ts`, `src/server/media`, `src/components/admin/media`, `src/db/schema/media.ts`.
- Revision History: `src/pages/admin/revisions.astro`, `src/server/revisions`, `src/db/schema/revisions.ts`, and shared publish helpers used by domain services.
- User Management: `src/pages/admin/users.astro`, `src/actions/users.ts`, `src/server/users`, Better Auth tables in `src/db/schema/auth.ts`.
- MVP-2 deferred features remain documented as architecture extensions and should not appear as active routes until promoted.

**Cross-Cutting Concerns:**
- Auth guard enforcement: `src/middleware.ts` and `src/server/auth/guards.ts`.
- Action result format: `src/server/shared/action-result.ts`.
- Pagination and filters: `src/server/shared/pagination.ts`.
- Slug generation and uniqueness: `src/server/shared/slug.ts`.
- Publish and revision capture: `src/server/shared/publish.ts`, `src/server/revisions`, plus domain services.
- Environment validation: `src/config/env.ts`.
- E2E coverage: `tests/e2e`.

### Integration Points

**Internal Communication:**
- Astro pages load read models through server query helpers.
- Admin forms and islands submit mutations through Astro Actions.
- Actions validate input, enforce role checks, call services, and return `ActionResult<T>`.
- Services call Drizzle and revision helpers. UI never owns persistence decisions.

**External Integrations:**
- Neon Postgres is reached through `DATABASE_URL`.
- Better Auth uses the same database through Drizzle.
- Vercel hosts the Astro app with SSR/on-demand rendering enabled.
- Sentry can be added through `@sentry/astro` when production admin monitoring is enabled.
- Media storage is abstracted behind `src/server/media/service.ts` so local/public upload handling can later move to a provider without changing editor UI.

**Data Flow:**
- Public content: database published records -> public query helper -> Astro public page -> public components.
- Admin read: protected admin page -> `requireUser`/`requireRole` -> query helper -> admin components/islands.
- Admin write: island/form -> Astro Action -> Zod schema -> role guard -> domain service -> Drizzle transaction -> revision record -> `ActionResult<T>`.
- Preview: protected preview route -> draft query helper -> public-like renderer with admin-only draft data.

### File Organization Patterns

**Configuration Files:**
- Runtime environment validation belongs in `src/config/env.ts`.
- Existing `src/config/site.ts` remains only as transitional/static fallback until Global Settings is database-backed.
- Drizzle config belongs in `drizzle.config.ts`.
- `.env.example` documents required variables and safe defaults.

**Source Organization:**
- Public website code remains in existing top-level pages/components/layouts.
- Admin routes are grouped under `src/pages/admin`.
- Domain server logic is grouped under `src/server/{domain}`.
- Database schema is grouped by domain under `src/db/schema`.
- Admin UI is grouped by admin workflow under `src/components/admin`.

**Test Organization:**
- E2E tests live in `tests/e2e`.
- Fixtures live in `tests/fixtures`.
- Test helpers for login, database setup, and route assertions live in `tests/support`.
- Add unit tests later only where domain services contain enough branching logic to justify them.

**Asset Organization:**
- Static public assets remain in `public/assets`.
- MVP upload targets can use `public/assets/uploads` only if acceptable for the deployment target.
- Media metadata and references live in `media_assets`; UI uses the media service abstraction instead of direct filesystem assumptions.

### Development Workflow Integration

**Development Server Structure:**
- Developers continue to use `npm run dev`.
- Admin routes require database and auth env vars once auth is introduced.
- Seed scripts can populate initial public content from `src/data/seed/initial-public-content.ts`.

**Build Process Structure:**
- `npm run check` validates Astro/TypeScript.
- `npm run build` validates the SSR-capable Astro build.
- Drizzle schema changes must be accompanied by generated migrations.
- Playwright E2E should cover login, protected route denial, content save/publish, lead status update, and public published rendering.

**Deployment Structure:**
- Vercel + Neon is the primary deployment shape.
- Railway + Astro Node adapter is the fallback shape.
- Production migrations run through a controlled release command, not from random runtime requests.
- Secrets stay in deployment environment variables and are mirrored as names only in `.env.example`.

## Architecture Validation Results

### Coherence Validation

**Decision Compatibility:**
The core decisions are compatible: Astro keeps the public site lightweight, SSR/on-demand rendering supports admin auth/actions/preview, Better Auth uses the same PostgreSQL/Drizzle foundation, and admin mutations flow through Astro Actions into domain services.

**Pattern Consistency:**
Naming rules, action result format, Zod validation, role guards, service/query separation and revision capture all support the selected architecture. The patterns reduce the major implementation conflict points around DB access, public/draft content reads, permission checks and publish behavior.

**Structure Alignment:**
The project structure supports the decisions cleanly. Public pages, admin routes, admin components, actions, server-only domain logic, DB schema and tests all have explicit locations and boundaries.

### Requirements Coverage Validation

**Epic/Feature Coverage:**
All MVP-1 feature areas have architectural support: auth, dashboard, global settings, page content, service/pricing content, sample websites, knowledge articles/categories, leads, media, revisions and user management.

**Functional Requirements Coverage:**
The 34 functional requirements are covered through domain modules, admin routes, Astro Actions, Zod schemas, services, query helpers and Drizzle schema locations. Deferred MVP-2 items are intentionally kept out of active route structure until promoted.

**Non-Functional Requirements Coverage:**
Security, RBAC, lead privacy, draft/publish flow, revision history, pagination, validation, dirty-state preservation, responsive admin behavior and accessibility all have architectural patterns or structural homes.

### Implementation Readiness Validation

**Decision Completeness:**
Blocking decisions are complete enough for implementation: data store, ORM, auth, mutation boundary, frontend rendering model, deployment target and migration strategy are documented.

**Structure Completeness:**
The directory tree is concrete and specific enough for AI agents to create files in the right place without mixing UI, server services and data access concerns.

**Pattern Completeness:**
The main conflict points are covered: action naming, service ownership, Drizzle boundary, public/draft reads, revision creation, role checks, error shape, validation and loading behavior.

### Gap Analysis Results

**Critical Gaps:**
No critical gaps are open.

**Important Gaps:**
No important implementation-blocking gaps are open.

**Nice-to-Have Gaps:**
- Select a concrete media storage provider if full upload storage is promoted.
- Add a detailed CI workflow file during the deployment foundation story.
- Add seed and migration scripts when hardcoded public content moves into the database.

### Validation Issues Addressed

No validation issue requires architecture changes before implementation. Open choices are either deferred enhancements or first-story implementation details.

### Architecture Completeness Checklist

**Requirements Analysis**

- [x] Project context thoroughly analyzed
- [x] Scale and complexity assessed
- [x] Technical constraints identified
- [x] Cross-cutting concerns mapped

**Architectural Decisions**

- [x] Critical decisions documented with versions
- [x] Technology stack fully specified
- [x] Integration patterns defined
- [x] Performance considerations addressed

**Implementation Patterns**

- [x] Naming conventions established
- [x] Structure patterns defined
- [x] Communication patterns specified
- [x] Process patterns documented

**Project Structure**

- [x] Complete directory structure defined
- [x] Component boundaries established
- [x] Integration points mapped
- [x] Requirements to structure mapping complete

### Architecture Readiness Assessment

**Overall Status:** READY FOR IMPLEMENTATION

**Confidence Level:** high

**Key Strengths:**
- Clear boundary between public site, admin UI, actions, services and DB.
- MVP-1 avoids unnecessary SPA, cache and queue complexity.
- Security and publish/revision concerns are handled server-side.
- Structure is concrete enough for story-level implementation.

**Areas for Future Enhancement:**
- Full media provider abstraction.
- Revision restore and diff UI.
- Lead export and notification integrations.
- Detailed permission matrix, SSO or MFA if PSB later needs them.

### Implementation Handoff

**AI Agent Guidelines:**

- Follow all architectural decisions exactly as documented.
- Use implementation patterns consistently across all components.
- Respect project structure and boundaries.
- Refer to this document for all architectural questions.

**First Implementation Priority:**
Do not re-initialize the project. First, add SSR/env/database/auth foundation: adapter config, `.env.example`, Drizzle schema/migrations, Better Auth setup, middleware guards and the first protected `/admin` route.
