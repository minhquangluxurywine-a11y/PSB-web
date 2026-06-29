# Addendum: Technical Notes for PSB Admin

This addendum captures implementation-leaning notes that should inform architecture later but should not dominate the PRD.

## Current Public Website Data Sources

- Shared company/contact settings currently live in `src/config/site.ts`.
- Reusable website content currently lives in `src/data/content.ts`.
- Page-level content currently lives directly in Astro pages under `src/pages/`.
- Image content currently uses placeholder components rather than real uploaded media.

## Defaults Already Set In PRD

- MVP delivery is split into MVP-1 committed and MVP-2 deferred.
- MVP-1 committed focuses on Authentication, Dashboard, Global Settings, Page Content, Service Package & Pricing, Sample Website, Knowledge Article, Lead Management, Revision log/read-only history, basic Media handling, and basic User/Role management.
- Admin surface default is the same repository/product under `/admin` or a closely related app in the same codebase.
- Content store must support CRUD, draft/published state, Lead, Revision, and entity references. The admin-ready system should not rely on hardcoded TypeScript as the source of truth for mutable public website content.
- Publish flow default is save draft + preview + direct publish by Admin/Editor in MVP-1.
- Approval workflow, full Media Library, Free Resource Management, Lead export, notification integrations, Revision restore UI/diff UI, and detailed permissions are MVP-2 unless PSB promotes them.
- Page/Section editing is schema-based for fixed PSB public pages, not a free-form page builder.

## Still Open During Architecture

- Concrete storage choice for Content Store: database, JSON/Markdown in repo, headless CMS, or hybrid.
- Authentication provider and session implementation.
- Exact Media upload backend if MVP-1 includes basic upload instead of URL-only media.
- Preview implementation: in-admin preview, protected draft route, or staging URL.
- Deployment/security reason, if any, to split admin out of the current Astro project.

## Content Model Notes

- Page Content has many fixed-template Sections.
- Sections can reference Media Assets and CTA definitions.
- Lead has many Lead Notes and a source.
- Revision belongs to a specific content entity and stores before/after snapshots. MVP-1 needs read-only history; restore UI and diff UI are MVP-2.
- Media Asset can be referenced by multiple content entities and needs reference-aware deletion behavior.
- Lead status canonical values are `new`, `contacted`, `consulting`, `won`, and `unqualified`, with Vietnamese labels defined in `prd.md`.
