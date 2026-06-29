# Investigation: Admin Public Content Coverage

## Hand-off Brief

1. **What happened.** The user asked whether `http://localhost:4321/admin` has enough CRUD/admin functionality to manage content displayed on the public UI.
2. **Where the case stands.** The admin area substantially covers fixed pages, commercial content, knowledge, FAQ, team/timeline, free resources, media, leads, users and revisions; however some public UI remains file-configured or only partially wired.
3. **What's needed next.** If full business readiness is required, implement the missing public contact-form submission and decide whether navigation/header CTA and remaining hardcoded copy should become admin-managed.

## Case Info

| Field | Value |
| --- | --- |
| Ticket | N/A |
| Date opened | 2026-06-29 |
| Status | Active |
| System | Local Astro app at `http://localhost:4321`, Docker PostgreSQL dev DB |
| Evidence sources | Source routes, admin permissions, DB schema/actions, public page source, Playwright/runtime smoke |

## Problem Statement

Compare the content and CRUD scope of the admin area against the public UI and determine whether the admin area is functionally sufficient for managing displayed website content.

## Evidence Inventory

| Source | Status | Notes |
| --- | --- | --- |
| Admin route inventory | Available | `src/pages/admin/**` route list captured. |
| Public route inventory | Available | `src/pages/*.astro` and article dynamic route captured. |
| Project context | Missing | No `project-context.md` exists. |
| Runtime localhost | Available | Dev server and seeded Admin login are available. |

## Investigation Backlog

| # | Path to Explore | Priority | Status | Notes |
| - | --- | --- | --- | --- |
| 1 | Map admin navigation/permissions | High | Done | Admin sidebar exposes all expected modules. |
| 2 | Map public pages to DB/file-backed data sources | High | Done | Public routes use published DB content with fallbacks. |
| 3 | Map CRUD actions per admin module | High | Done | Actions cover save/publish/hide/archive/order/restore/update flows. |
| 4 | Runtime smoke of admin and public pages | Medium | Done | Admin and public pages render locally after login. |

## Confirmed Findings

### Finding 1: Admin exposes the main content-management modules

**Evidence:** `src/server/auth/permissions.ts:24`, `src/server/auth/permissions.ts:35`, `src/server/auth/permissions.ts:44`, `src/server/auth/permissions.ts:53`, `src/server/auth/permissions.ts:62`, `src/server/auth/permissions.ts:71`, `src/server/auth/permissions.ts:80`, `src/server/auth/permissions.ts:89`, `src/server/auth/permissions.ts:98`, `src/server/auth/permissions.ts:107`, `src/server/auth/permissions.ts:116`, `src/server/auth/permissions.ts:125`, `src/server/auth/permissions.ts:134`; Playwright sidebar extraction returned the same links at runtime.

**Detail:** The Admin role can access settings, fixed page management, pricing, sample websites, knowledge, FAQ, team/timeline, free resources, leads, media, users and revisions.

### Finding 2: Six fixed public pages have dedicated admin editors

**Evidence:** `src/server/content/page-registry.ts:1`, `src/server/content/page-registry.ts:20`, `src/server/content/page-registry.ts:25`, `src/server/content/page-registry.ts:32`, `src/server/content/page-registry.ts:39`, `src/server/content/page-registry.ts:46`, `src/server/content/page-registry.ts:53`, `src/server/content/page-registry.ts:60`.

**Detail:** `/`, `/giai-phap`, `/website-mau`, `/kien-thuc`, `/gioi-thieu`, and `/lien-he` map to `/admin/pages/{slug}` editors.

### Finding 3: Fixed page sections are configurable and publishable

**Evidence:** `src/actions/content.ts:37`, `src/actions/content.ts:51`, `src/actions/content.ts:65`; `src/server/content/page-sections.ts:117`, `src/server/content/page-sections.ts:240`, `src/server/content/page-sections.ts:321`, `src/server/content/page-sections.ts:382`, `src/server/content/page-sections.ts:439`, `src/server/content/page-sections.ts:516`.

**Detail:** Admin actions cover SEO/hero drafts, section drafts and publish. Runtime inspection of `/admin/pages/{slug}` found editor forms with section fields for all six fixed pages.

### Finding 4: Public pages read published content, but retain fallbacks

**Evidence:** `src/pages/index.astro:17`, `src/pages/giai-phap.astro:15`, `src/pages/website-mau.astro:10`, `src/pages/kien-thuc.astro:10`, `src/pages/gioi-thieu.astro:9`, `src/pages/lien-he.astro:10`; fallback imports at `src/pages/index.astro:16`, `src/pages/giai-phap.astro:14`, `src/pages/website-mau.astro:9`, `src/pages/kien-thuc.astro:9`, `src/pages/gioi-thieu.astro:8`, `src/pages/lien-he.astro:9`.

**Detail:** Public pages use DB-backed published content paths, but if nothing has been published they fall back to `src/data/content.ts` and page defaults.

### Finding 5: Global settings control header/footer identity and contact details, but not nav structure

**Evidence:** `src/layouts/BaseLayout.astro:4`, `src/layouts/BaseLayout.astro:15`, `src/components/Header.astro:4`, `src/components/Header.astro:45`, `src/components/Header.astro:68`, `src/components/Footer.astro:3`, `src/components/Footer.astro:43`, `src/server/settings/queries.ts:88`, `src/config/site.ts:20`.

**Detail:** Published settings drive global company/contact/SEO values. Header/footer navigation and the header consultation URL remain file-configured via `src/config/site.ts`.

### Finding 6: Main contact form is not wired to lead submission

**Evidence:** `src/pages/lien-he.astro:165`, `src/components/ContactForm.astro:9`, `src/components/ContactForm.astro:56`.

**Detail:** The contact page renders `ContactForm`, but the form has no action/method and its submit button is `type="button"`. Lead admin exists, but this public form does not create a lead.

### Finding 7: Free-resource lead capture is wired

**Evidence:** `src/actions/free-resource-leads.ts:7`, `src/server/leads/service.ts:270`, `src/pages/kien-thuc.astro:84`.

**Detail:** Free resource forms submit through an Astro Action and create lead rows tied to published free resources.

### Finding 8: Local DB currently has no published business content

**Evidence:** Runtime DB count query on 2026-06-29 returned `published_pages: 0`, `published_service_packages: 0`, `published_sample_websites: 0`, `published_knowledge_articles: 0`, `published_faqs: 0`, `published_team_members: 0`, `published_timeline_milestones: 0`, `published_free_resources: 0`, and `published_site_settings: 0`.

**Detail:** The admin capabilities are present, but the current local instance still needs content creation/publishing before the public UI is actually driven by admin-managed data.

## Deduced Conclusions

### Deduction 1: Admin is mostly sufficient for content management, but not complete for full UI ownership

**Based on:** Findings 1-7

**Reasoning:** The main public content domains have admin modules and publish flows, but navigation/header CTA and the main contact form remain outside the admin-managed path.

**Conclusion:** The admin area is sufficient for most content CRUD/publish workflows, but not yet sufficient to claim every public UI behavior/content surface is admin-managed.

## Source Code Trace

| Element | Detail |
| --- | --- |
| Admin module registry | `src/server/auth/permissions.ts:24` |
| Fixed public page registry | `src/server/content/page-registry.ts:20` |
| Fixed page section definitions | `src/server/content/page-sections.ts:117` |
| Fixed page admin actions | `src/actions/content.ts:37` |
| Global settings public read | `src/layouts/BaseLayout.astro:15` |
| Header/footer nav hardcoded source | `src/config/site.ts:20` |
| Public contact form gap | `src/components/ContactForm.astro:56` |
| Free resource lead action | `src/actions/free-resource-leads.ts:7` |

## Conclusion

**Confidence:** High

Admin has broad, working content-management coverage for the current PSB public site: fixed page SEO/hero/sections, pricing/comparison tables, sample websites, knowledge categories/articles/featured selection, FAQ placements, team/timeline, free resources, media, lead handling, users and revisions. It is not complete for total public UI ownership because the main contact form does not submit into leads and global navigation/header CTA remain hardcoded in config. The current local DB also has no published content yet, so public pages render fallback/default content until an admin user creates and publishes records.
