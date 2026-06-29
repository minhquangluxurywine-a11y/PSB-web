# Acceptance Auditor Review Prompt

Review the implementation against `_bmad-output/implementation-artifacts/spec-psb-company-website.md`.

You have no conversation context. Read the spec file from disk, then inspect the project. Check whether the implementation satisfies the frozen intent, boundaries, I/O matrix, tasks, and acceptance criteria. Return findings only, ordered by severity. If all acceptance criteria are met, say so clearly and mention any residual risk.

## Diff Output

Baseline: `NO_VCS` because the workspace is not a Git repository.

Implemented a new Astro + Tailwind CSS website for PSB:

- 6 routes:
  - `/`
  - `/giai-phap`
  - `/website-mau`
  - `/kien-thuc`
  - `/gioi-thieu`
  - `/lien-he`
- Shared company config: `src/config/site.ts`.
- Shared content data: `src/data/content.ts`.
- Layout/components:
  - `src/layouts/BaseLayout.astro`
  - `src/components/Header.astro`
  - `src/components/Footer.astro`
  - `src/components/ActionLink.astro`
  - `src/components/PageHero.astro`
  - `src/components/SectionHeader.astro`
  - `src/components/ImagePlaceholder.astro`
  - `src/components/PricingTable.astro`
  - `src/components/FaqAccordion.astro`
  - `src/components/ContactForm.astro`
- Styling/config:
  - `src/styles/global.css`
  - `astro.config.mjs`
  - `postcss.config.mjs`
  - `tailwind.config.mjs`
  - `tsconfig.json`

Verification performed:

- `npm install`: success.
- `npm run check`: 0 errors, 0 warnings, 0 hints.
- `npm run build`: success, 6 pages generated.
- `npm run dev -- --host 127.0.0.1 --port 4321`: success.
- Playwright desktop/mobile route QA:
  - all 6 routes loaded
  - no horizontal overflow at `1440x1100` or `390x900`
  - no detected internal route link errors
- Visual spot-checks:
  - desktop home
  - mobile Website mẫu
  - mobile Liên hệ

Known non-goals from spec:

- No backend form submission.
- No real images yet; placeholders are intentional.
- No real phone/email/address/social URLs yet; placeholders live in config.
