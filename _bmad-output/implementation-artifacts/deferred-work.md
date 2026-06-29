## Deferred from: code review of 1-6-admin-ux-foundation-and-shared-component-patterns.md (2026-06-21)

- Admin login forces `rememberMe: true` with no user choice. Pre-existing auth/session behavior; review whether admin sessions should offer a visible remember-device option or default to shorter persistence.
- Some visible labels are replaced by different `aria-label` names. Pre-existing topbar/row-action accessibility issue; align accessible names with visible labels for label-in-name support.
- Dashboard quick-action descriptions are masked from assistive technology by terse `aria-label` values. Pre-existing dashboard accessibility issue; include description text in accessible names or remove unnecessary masking labels.
- Repeated recent-activity `Xem tất cả` links lack panel-specific accessible context. Pre-existing dashboard issue; add panel title context to each link name.
- Global anchor underline removal can weaken inline link discoverability. Pre-existing global style issue; review inline-link styling separately from button/nav links.
- Global smooth scrolling ignores reduced-motion preferences. Pre-existing global style issue; wrap smooth scrolling with `prefers-reduced-motion`.
- Login validation feedback remains top-level rather than field-level. Pre-existing auth UX behavior; decide how to show missing/invalid field feedback without weakening credential-error privacy.
- User-management DB-backed E2E creates disabled accounts without cleanup. Pre-existing test data hygiene issue from Story 1.5; add cleanup or isolated test database strategy.

## Deferred from: code review of 6-2-lead-detail-and-original-submission-data.md (2026-06-26)

- List query still selects `submittedPayload` for list rows. Pre-existing lead list hardening issue; split list/detail selects so list pages never read raw submission payloads unless needed.
- Unknown lead statuses are silently normalized to `new`. Pre-existing list/detail presentation behavior; surface unsupported status explicitly or fail loudly when data drifts.
- Filter option queries are unbounded distinct scans. Pre-existing Story 6.1 behavior; add practical limits or controlled vocabularies for high-cardinality lead filters.
- Extremely large list page numbers can create excessive offsets. Pre-existing list pagination behavior; cap normalized page values or redirect impossible pages earlier.
- Inverted `createdFrom`/`createdTo` filters return an impossible date range. Pre-existing filter behavior; normalize, swap, or show validation feedback for invalid date ranges.
