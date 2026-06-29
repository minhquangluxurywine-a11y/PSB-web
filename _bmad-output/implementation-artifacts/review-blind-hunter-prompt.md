# Blind Hunter Review Prompt

Use the `bmad-review-adversarial-general` skill.

You have no conversation context and no project access. Review only the diff summary below. Look for bugs, regressions, missing verification, hidden assumptions, maintainability risks, and places where the implemented change may fail in production. Return findings only, ordered by severity. If no issue, say so clearly.

## Diff Output

Baseline: `NO_VCS` because the workspace is not a Git repository.

Implemented a new Astro + Tailwind CSS website for PSB from an empty repo:

- Added app scaffold: `package.json`, `package-lock.json`, `astro.config.mjs`, `postcss.config.mjs`, `tailwind.config.mjs`, `tsconfig.json`, `.gitignore`, `README.md`.
- Added global style system: `src/styles/global.css`.
- Added shared config/data:
  - `src/config/site.ts`
  - `src/data/content.ts`
- Added layout:
  - `src/layouts/BaseLayout.astro`
- Added reusable components:
  - `src/components/Header.astro`
  - `src/components/Footer.astro`
  - `src/components/ActionLink.astro`
  - `src/components/PageHero.astro`
  - `src/components/SectionHeader.astro`
  - `src/components/ImagePlaceholder.astro`
  - `src/components/PricingTable.astro`
  - `src/components/FaqAccordion.astro`
  - `src/components/ContactForm.astro`
- Added 6 pages:
  - `src/pages/index.astro`
  - `src/pages/giai-phap.astro`
  - `src/pages/website-mau.astro`
  - `src/pages/kien-thuc.astro`
  - `src/pages/gioi-thieu.astro`
  - `src/pages/lien-he.astro`

Technology choices:

- Astro `^6.4.8`
- Tailwind CSS `^4.3.1`
- Tailwind via `@tailwindcss/postcss` because `@tailwindcss/vite` failed against the current Vite/Rolldown stack.
- `@lucide/astro` for icons.
- `playwright` dev dependency for responsive QA.

Verification performed:

- `npm install` succeeded.
- `npm run check` succeeded with 0 errors, 0 warnings, 0 hints.
- `npm run build` succeeded and generated 6 pages: `/`, `/giai-phap`, `/website-mau`, `/kien-thuc`, `/gioi-thieu`, `/lien-he`.
- Dev server ran at `http://127.0.0.1:4321/`.
- Playwright checked desktop `1440x1100` and mobile `390x900` for all 6 routes:
  - no horizontal overflow
  - no internal route link errors
  - titles rendered
- Representative screenshots were visually inspected: desktop home, mobile Website mẫu, mobile Liên hệ.

Known limitations:

- Forms are UI-only and do not submit to a backend.
- Real company phone/email/address/social links are placeholders in `src/config/site.ts`.
- Image areas are intentional placeholders with captions, not real photos.
