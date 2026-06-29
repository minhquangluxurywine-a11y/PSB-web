# Edge Case Hunter Review Prompt

Use the `bmad-review-edge-case-hunter` skill.

You have read access to the project. Do not rely on conversation context. Inspect the implementation and walk the edge cases: mobile navigation, route coverage, responsive tables/cards/forms, UI-only form behavior, placeholder data, encoding, dependency choices, and Tailwind/Astro build behavior. Return only real unhandled edge cases, ordered by severity.

## Diff Output

Baseline: `NO_VCS` because the workspace is not a Git repository.

Implemented a new Astro + Tailwind CSS website for PSB from an empty repo:

- App scaffold: `package.json`, `package-lock.json`, `astro.config.mjs`, `postcss.config.mjs`, `tailwind.config.mjs`, `tsconfig.json`, `.gitignore`, `README.md`.
- Global styles: `src/styles/global.css`.
- Shared config/data: `src/config/site.ts`, `src/data/content.ts`.
- Layout: `src/layouts/BaseLayout.astro`.
- Components: `src/components/Header.astro`, `Footer.astro`, `ActionLink.astro`, `PageHero.astro`, `SectionHeader.astro`, `ImagePlaceholder.astro`, `PricingTable.astro`, `FaqAccordion.astro`, `ContactForm.astro`.
- Pages: `src/pages/index.astro`, `giai-phap.astro`, `website-mau.astro`, `kien-thuc.astro`, `gioi-thieu.astro`, `lien-he.astro`.

Verification performed:

- `npm run check`: 0 errors, 0 warnings, 0 hints.
- `npm run build`: success, 6 pages generated.
- Playwright checked desktop `1440x1100` and mobile `390x900` across all 6 routes:
  - no horizontal overflow
  - no internal route link errors
  - titles rendered
- Visual spot-checks: desktop home, mobile Website mẫu, mobile Liên hệ.

Focus paths:

- `src/components/Header.astro` for desktop/mobile navigation.
- `src/components/PricingTable.astro` for horizontal table behavior on mobile.
- `src/components/ContactForm.astro` and `src/pages/kien-thuc.astro` forms for UI-only behavior.
- `src/config/site.ts` and `src/data/content.ts` for placeholder and reusable data.
- `src/pages/website-mau.astro` and `src/pages/lien-he.astro` for mobile-first acceptance risk.
