---
baseline_commit: NO_VCS
---

# Story 7.4: Team and Timeline Management

Status: done

## Story

La Admin hoac Editor,
toi muon quan ly thanh vien doi ngu va cac cot moc timeline,
de noi dung gioi thieu PSB tren public About page co the cap nhat ma khong can sua code.

## Acceptance Criteria

1. Admin/Editor co the tao va sua team member voi cac truong: ten, chuc danh/vai tro, image reference, chuyen mon, mo ta ngan, trang thai hien/hidden/archived, va thu tu hien thi; image reference sai dinh dang bi chan voi loi gan dung field.
2. Admin/Editor co the tao va sua timeline milestone voi cac truong: nam/ngay hien thi, tieu de, mo ta, trang thai hien/hidden/archived, va thu tu thu cong; public timeline render theo order da publish voi tie-breaker on dinh.
3. Khi order/media format khong hop le, save/publish bi chan va giu lai input vua nhap; khi publish thieu field bat buoc, publish bi chan bang checklist/field error ro rang va draft van nguyen ven.
4. Public `/gioi-thieu` doc team/timeline tu published snapshot khi da co snapshot; hidden/unpublished/archived entries khong hien thi; neu danh sach published rong thi section khong tao grid/card rong va page van sach.
5. Vi Epic 7 da duoc promote vao luong MVP-2, Team/Timeline route duoc enable trong admin nav cho Admin/Editor; Sales khong thay nav item va bi chan khi direct-open route/action.
6. Moi thay doi quan trong cua team member va timeline milestone (save, publish, hide/unhide/archive, order change, image/reference change) ghi revision audit voi entity type rieng, user, timestamp, previous/new snapshot du du lieu can review.

## Tasks / Subtasks

- [x] Add Team/Timeline persistence model and migration (AC: 1, 2, 4, 6)
  - [x] Tao `src/db/schema/team-timeline.ts` va export tu `src/db/schema/index.ts`.
  - [x] Tao draft/admin tables: `team_members` va `timeline_milestones`.
  - [x] Tao published snapshot tables: `published_team_members` va `published_timeline_milestones`; public page chi doc bang published.
  - [x] Team member columns toi thieu: id, name, role_title, image_ref nullable, expertise jsonb string array, short_description, visibility, display_order, created/updated/published metadata, updated_by_user_id, published_by_user_id.
  - [x] Timeline milestone columns toi thieu: id, period_label hoac year_label, title, description, visibility, display_order, created/updated/published metadata, updated_by_user_id, published_by_user_id.
  - [x] Enforce visibility enum `draft | visible | hidden | archived`, display_order integer trong range hop ly, indexes cho visibility/display_order/updated_at/published_at.
  - [x] Generate Drizzle migration. Neu `DATABASE_URL` thieu khi generate, dung URL local gia cho generate only nhu cac story truoc; khong chay migrate trong story.

- [x] Add Team/Timeline domain module (AC: 1, 2, 3, 4, 6)
  - [x] Tao `src/server/team-timeline/team-timeline.types.ts`, `schemas.ts`, `queries.ts`, `service.ts`, va `public.ts`.
  - [x] Zod schema validate order khong duoc coerce chuoi rong thanh `0`; dung preprocess de blank la invalid khi field can so, hoc tu review fix Story 7.3.
  - [x] Image reference dung `isBlankOrSupportedMediaReference(value, IMAGE_MEDIA_EXTENSIONS)` tu `src/server/media/schemas.ts`; khong chap nhan PDF cho team image.
  - [x] Draft save co the giu noi dung chua day du, nhung phai chan invalid media/order/visibility va preserve values khi fail.
  - [x] Publish validate required fields: team name, role/title, expertise non-empty, short description, display order; timeline period/year, title, description, display order.
  - [x] Service writes chay trong transaction voi advisory lock rieng, vi du `psb-team-timeline`; publish copy draft sang published snapshot; hide/archive update draft va published snapshot thanh hidden/archived thay vi delete published row.
  - [x] Public helpers `getPublishedTeamMembers()` va `getPublishedTimelineMilestones()` tra ve shape public-safe, filter `visibility === "visible"`, text non-empty, order by displayOrder asc + label/title/id tie-breaker.
  - [x] Public helpers phan biet fallback-before-first-snapshot voi published-empty state. Khong de hide item cuoi lam fallback static quay lai.
  - [x] Revision helper ghi snapshot truoc/sau cho `team_member` va `timeline_milestone` trong cung logical write path.

- [x] Add Astro Actions (AC: 1, 2, 3, 5, 6)
  - [x] Tao `src/actions/team-timeline.ts` va export `teamTimeline` trong `src/actions/index.ts`.
  - [x] Actions can co role guard `CONTENT_ADMIN_ROLES`, khong cho Sales.
  - [x] Actions toi thieu: save team member, publish team member, hide/archive team member, save milestone, publish milestone, hide/archive milestone.
  - [x] Actions tra ve structured field errors, formError, retryable va submitted values theo pattern FAQ/Free Resource.

- [x] Build admin Team/Timeline route and UI (AC: 1, 2, 3, 5)
  - [x] Tao `/admin/team-timeline` voi `src/pages/admin/team-timeline/index.astro`.
  - [x] Tao components trong `src/components/admin/team-timeline/` cho team form/list/publish panel va timeline form/list/publish panel.
  - [x] Dung `AdminPageHeader`, `AdminPanel`, `AdminStatusBadge`, `AdminInlineMessage`, `AdminEmptyState`; khong tao hero/marketing layout trong admin.
  - [x] Form team co persistent labels cho name, role/title, imageRef, expertise, shortDescription, visibility, displayOrder; expertise co the la textarea one-per-line hoac comma-separated, service normalize thanh unique string[].
  - [x] Form timeline co labels cho period/year, title, description, visibility, displayOrder.
  - [x] Order control la numeric input hoac up/down action; khong phu thuoc drag/drop.
  - [x] Validation errors hien gan field; failed submit giu lai text/image/order/expertise vua nhap.
  - [x] Empty states ngan gon, operational, cho biet draft chua lam doi public cho den khi publish.

- [x] Enable navigation and permissions (AC: 5)
  - [x] Them nav item Team/Timeline trong `src/server/auth/permissions.ts` cho Admin/Editor, phase `mvp-2`, status `enabled`.
  - [x] Route prefix `/admin/team-timeline` phai direct-open duoc cho Admin/Editor va denied cho Sales.
  - [x] Update admin shell route/nav tests de Admin/Editor thay item moi, Sales khong thay.

- [x] Integrate published Team/Timeline into public About page (AC: 2, 4)
  - [x] Update `src/pages/gioi-thieu.astro` de call public helpers tu `src/server/team-timeline/public.ts`.
  - [x] Current fallback sources la `team` va `timeline` trong `src/data/content.ts`; chi dung fallback truoc khi co published snapshot tu admin.
  - [x] Preserve existing Page Content section gating: neu section `team` hoac `timeline` bi tat trong fixed Page Content thi public khong render section do.
  - [x] Khi published source ton tai nhung items visible rong, khong render card/grid rong; section nen bi skip hoac hien clean empty-safe layout theo pattern public hien co.
  - [x] Public item khong expose admin-only ids/user metadata.

- [x] Wire revisions UI (AC: 6)
  - [x] Them `team_member` va `timeline_milestone` vao `REVISION_ENTITY_TYPES` va `CONTENT_REVISION_ENTITY_TYPES`.
  - [x] Update `src/pages/admin/revisions.astro` labels/filter text de co the xem/filter revision Team/Timeline.
  - [x] Tests cover revision entity allowlist/labels.

- [x] Tests and verification (AC: all)
  - [x] Them focused `tests/e2e/admin-team-timeline.spec.ts` theo style source-contract + service tests cua `admin-faqs.spec.ts`.
  - [x] Test schema/migration/actions/route/public helper/revision wiring.
  - [x] Test validation: invalid image ref, blank/non-number order, missing required publish fields, preserve submitted values.
  - [x] Test publish creates published team/timeline snapshots; hidden/unpublished/archived entries khong duoc public helper tra ve.
  - [x] Test ordering public theo display_order asc va tie-breaker on dinh.
  - [x] Test public `/gioi-thieu` uses published helpers, keeps fallback before first snapshot, and does not render empty card grids after published-empty state.
  - [x] Test Admin/Editor route/action access; Sales denied direct route/action.
  - [x] Update admin shell tests for nav shape.
  - [x] Run `npm run check`.
- [x] Run `npm run build`.
- [x] Run focused Team/Timeline/admin shell/revision tests.
- [x] Run full Chromium regression neu thoi gian cho phep.

### Review Findings

- [x] [Review][Patch] Publish validation does not re-run full draft constraints or block `draft` visibility before writing public snapshots [src/server/team-timeline/service.ts:607]
- [x] [Review][Patch] Archive/unhide lifecycle actions and audit events are missing from Team/Timeline management [src/actions/team-timeline.ts:42]
- [x] [Review][Patch] Hide revisions build the after-snapshot from current draft values instead of the actual published row [src/server/team-timeline/service.ts:1053]

## Dev Notes

### Source Requirements

- Epic source: `_bmad-output/planning-artifacts/epics.md`, Story 7.4 "Team and Timeline Management".
- PRD source: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md`, FR-26, FR-27, FR-30/32 va section "FAQ, Team, Timeline Management".
- Architecture source: `_bmad-output/planning-artifacts/architecture.md`, nhat la Service Boundaries, Data Boundaries, Public/Draft read separation, Astro Actions + Zod + Drizzle + revisions.
- UX source: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md` va `DESIGN.md`, nhat la admin visual density, validation states, explicit publish, disabled/deferred nav rule, keyboard/touch targets.

### Current Code Context

- Public About page hien tai: `src/pages/gioi-thieu.astro`.
  - Imports static `team` va `timeline` tu `src/data/content.ts`.
  - Cung doc fixed Page Content qua `getPublishedFixedPageContent("gioi-thieu")`.
  - Team section hien tai build `teamCards` tu fixed section items neu co, fallback sang static `team`.
  - Timeline section hien tai build `timelineCards` tu fixed section items neu co, fallback sang static `timeline`.
- Static fallback data hien tai nam trong `src/data/content.ts`:
  - `team`: name, role, expertise[], caption.
  - `timeline`: year, title.
- Fixed Page Content schema da co section keys `team` va `timeline` trong `src/server/content/page-sections.ts` cho page `gioi-thieu`; story nay khong nen bien fixed page editor thanh team/timeline CMS, ma nen thay repeated content bang published domain helpers.
- Closest patterns:
  - FAQ: `src/server/faqs/*`, `src/actions/faqs.ts`, `src/pages/admin/faqs/index.astro`, `src/components/admin/faqs/*`, `tests/e2e/admin-faqs.spec.ts`.
  - Free Resource: `src/server/free-resources/*`, `src/actions/free-resources.ts`, `src/pages/admin/free-resources/index.astro`, `src/components/admin/free-resources/*`.
  - Media reference validation: `src/server/media/schemas.ts`.
  - Admin nav/permissions: `src/server/auth/permissions.ts`.
  - Revision entity types/UI: `src/server/revisions/revisions.types.ts`, `src/pages/admin/revisions.astro`.
- Actual package stack uses Astro 6.4.8, Drizzle ORM 0.45.2, Drizzle Kit 0.31.10, Zod 4.4.3, Better Auth 1.6.20, Tailwind 4.3.1, Playwright 1.61.0. Do not add new UI/form/state libraries for this story.
- Repository currently has no `.git` directory available in this workspace, so baseline is recorded as `NO_VCS`.
- No `project-context.md`, `CLAUDE.md`, or memory file was found in this workspace during story creation.

### Implementation Guidance

- Prefer one domain folder `src/server/team-timeline/` and one admin route `/admin/team-timeline` unless implementation discovers a stronger existing route convention. This keeps Story 7.4 cohesive and avoids two half-finished surfaces.
- Keep team and timeline as two entity types with separate draft/published tables and separate revision entity types. They can share helpers/types where useful, but public read models should stay explicit.
- Public About page should not import Drizzle, admin queries, or draft tables. It should call public-safe helpers only.
- Preserve public fallback carefully:
  - Before any Team/Timeline published snapshot exists, current static/Page Content fallback can keep `/gioi-thieu` alive.
  - After admin has published Team/Timeline state, published snapshot is authoritative; hidden/archived or empty visible results must not resurrect static fallback.
- Do not hard delete primary content as normal admin flow. Use visibility states and keep published rows hidden/archived so public helpers can distinguish "published empty" from "never configured".
- Use `displayOrder`/`display_order` consistently. Validate blank order explicitly; do not use bare `z.coerce.number()` on form values because `""` becomes `0`.
- Image reference is not full Media Library picker. Reuse current media reference rules and whitelist image extensions only. Story 7.5 owns full media library/picker.
- Admin UI should be dense and work-focused: tables/forms/panels, 8px-ish radius, status badges with text, no landing-page hero.
- Every action must have server-side role guard. Hiding nav is not enough.
- Revisions belong in domain services inside the write/publish path, not UI components.

### Latest Technical Notes

- Astro Actions support `defineAction`, validated form submissions and `Astro.getActionResult()`; follow existing repo action usage. Source: https://docs.astro.build/en/guides/actions/
- Drizzle insert/upsert supports `.onConflictDoUpdate()` for snapshot tables; Drizzle transactions should wrap multi-table writes. Sources: https://orm.drizzle.team/docs/insert and https://orm.drizzle.team/docs/transactions
- Zod preprocess/coercion should be used deliberately at action boundaries; blank numeric form strings need preprocess handling before number validation. Source: https://zod.dev/api

### Previous Story Intelligence

- Story 7.3 created the closest pattern for MVP-2 reusable public content:
  - Draft/admin tables plus published snapshot tables.
  - Astro Actions protected by `CONTENT_ADMIN_ROLES`.
  - Server-rendered admin route/components with field-adjacent validation and submitted-value reconstruction.
  - Public helper returns public-safe data only.
  - Revision types/UI were updated and covered by focused tests.
- Story 7.3 code review fixed two regressions that this story must not repeat:
  - Blank numeric input cannot be accepted as `0`.
  - Removing/hiding the last public item must not bring static fallback content back after admin config is authoritative.
- Recent BMad stories rely heavily on source-contract/service tests instead of full browser DB fixtures for every branch. Keep that style, but add enough service-level coverage for publish/hide/order/fallback behavior.

### Project Structure Notes

- New files should follow existing domain naming:
  - `src/db/schema/team-timeline.ts`
  - `src/server/team-timeline/team-timeline.types.ts`
  - `src/server/team-timeline/schemas.ts`
  - `src/server/team-timeline/queries.ts`
  - `src/server/team-timeline/service.ts`
  - `src/server/team-timeline/public.ts`
  - `src/actions/team-timeline.ts`
  - `src/pages/admin/team-timeline/index.astro`
  - `src/components/admin/team-timeline/*`
- Update files should stay scoped:
  - `src/db/schema/index.ts`
  - `src/actions/index.ts`
  - `src/server/auth/permissions.ts`
  - `src/server/revisions/revisions.types.ts`
  - `src/pages/admin/revisions.astro`
  - `src/pages/gioi-thieu.astro`
  - admin shell/revision/public/source-contract tests
- If implementation chooses different names, it must keep route/action/domain names internally consistent and update tests/story file list.

## Testing

Minimum verification before marking done:

- `npm run check`
- `npm run build`
- Focused Team/Timeline tests for schema, services, public helper, actions/source contracts, revisions and nav.
- Focused public About page source/rendering tests for published helper integration and empty-state safety.
- Focused admin shell/nav tests after adding `/admin/team-timeline`.
- Full Chromium regression if feasible.

## Expected File Touches

- New:
  - `src/db/schema/team-timeline.ts`
  - new Drizzle migration file
  - `src/server/team-timeline/team-timeline.types.ts`
  - `src/server/team-timeline/schemas.ts`
  - `src/server/team-timeline/queries.ts`
  - `src/server/team-timeline/service.ts`
  - `src/server/team-timeline/public.ts`
  - `src/actions/team-timeline.ts`
  - `src/pages/admin/team-timeline/index.astro`
  - `src/components/admin/team-timeline/*`
  - `tests/e2e/admin-team-timeline.spec.ts`
- Updated:
  - `src/db/schema/index.ts`
  - `src/actions/index.ts`
  - `src/server/auth/permissions.ts`
  - `src/server/revisions/revisions.types.ts`
  - `src/pages/admin/revisions.astro`
  - `src/pages/gioi-thieu.astro`
  - `tests/e2e/admin-shell.spec.ts`
  - `tests/e2e/admin-revisions.spec.ts`
  - `drizzle/meta/_journal.json`

## Definition of Done

- Acceptance criteria are implemented and covered by focused tests.
- Admin/Editor can manage Team and Timeline entries end-to-end without dead-end routes.
- Sales cannot access Team/Timeline nav, route or actions.
- Public `/gioi-thieu` uses published Team/Timeline data when available, respects hidden/unpublished/archived state, and keeps layout coherent with zero visible items.
- Team/Timeline revisions are recorded and visible in revisions tooling.
- `npm run check` and `npm run build` pass.

## Dev Agent Record

### Agent Model Used

Codex (GPT-5)

### Implementation Plan

- Reuse the FAQ/Free Resource draft + published snapshot + revision pattern for a new Team/Timeline domain.
- Keep Admin/Editor writes behind Astro Actions and `CONTENT_ADMIN_ROLES`; expose public About data only through public-safe helpers.
- Preserve fallback-before-first-publish while making published hidden/archived/empty snapshots authoritative.

### Debug Log References

- RED: `npx playwright test tests/e2e/admin-team-timeline.spec.ts` failed before implementation because `src/server/team-timeline/public` did not exist.
- Generated migration with `DATABASE_URL=postgres://postgres:postgres@localhost:5432/psb_generate npm run db:generate`; migration created as `drizzle/0026_strange_bullseye.sql`.
- Fixed service selector issue where mock/Drizzle chains needed `.limit(1)` for single-row publish/hide reads.
- Code review patch: blocked `draft` publish and full draft constraint regressions, added archive/unhide lifecycle actions, and fixed hide audit snapshots to reflect the published row.

### Completion Notes List

- Added Team/Timeline schema, migration, domain validation, admin queries, write services, public helpers, and entity-specific revision recording.
- Added Astro Actions and `/admin/team-timeline` UI with team/timeline forms, list panels, publish/hide controls, field-adjacent validation, and submitted-value preservation.
- Enabled Team & Timeline nav/route for Admin/Editor, denied Sales, and wired revision filters/labels for `team_member` and `timeline_milestone`.
- Updated public `/gioi-thieu` to use published Team/Timeline snapshots when present, keep section gating, and skip empty public grids after published-empty state.
- Review fixes added archive/unhide controls and actions, `unhidden` revision typing/UI label, publish-time draft constraint validation, and lifecycle snapshot audit safety.

### Validation

- `npx playwright test tests/e2e/admin-team-timeline.spec.ts` - 11 passed.
- `npm run check` - 0 errors, 0 warnings, 0 hints.
- `npx playwright test tests/e2e/admin-shell.spec.ts --grep "admin route permission model"` - 2 passed.
- `npx playwright test tests/e2e/admin-revisions.spec.ts --grep "admin revisions model|admin revisions UI contract"` - 12 passed.
- `npm run build` - passed.
- `npx playwright test --project=chromium` - 252 passed, 38 skipped.
- Review fix validation: `npm run check` - 0 errors, 0 warnings, 0 hints.
- Review fix validation: `npx playwright test tests/e2e/admin-team-timeline.spec.ts` - 13 passed.
- Review fix validation: `npx playwright test tests/e2e/admin-revisions.spec.ts` - 12 passed, 3 skipped (DB-backed role E2E env unavailable locally).
- Review fix validation: `npm run build` - passed.

### File List

- `_bmad-output/implementation-artifacts/7-4-team-and-timeline-management.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `drizzle/0026_strange_bullseye.sql`
- `drizzle/meta/_journal.json`
- `src/actions/index.ts`
- `src/actions/team-timeline.ts`
- `src/components/admin/team-timeline/TeamMemberForm.astro`
- `src/components/admin/team-timeline/TeamTimelineList.astro`
- `src/components/admin/team-timeline/TeamTimelinePublishPanel.astro`
- `src/components/admin/team-timeline/TimelineMilestoneForm.astro`
- `src/db/schema/index.ts`
- `src/db/schema/team-timeline.ts`
- `src/pages/admin/revisions.astro`
- `src/pages/admin/team-timeline/index.astro`
- `src/pages/gioi-thieu.astro`
- `src/server/auth/permissions.ts`
- `src/server/revisions/revisions.types.ts`
- `src/server/team-timeline/public.ts`
- `src/server/team-timeline/queries.ts`
- `src/server/team-timeline/schemas.ts`
- `src/server/team-timeline/service.ts`
- `src/server/team-timeline/team-timeline.types.ts`
- `tests/e2e/admin-revisions.spec.ts`
- `tests/e2e/admin-shell.spec.ts`
- `tests/e2e/admin-team-timeline.spec.ts`

## Change Log

- 2026-06-27: Created comprehensive Story 7.4 context and moved story to ready-for-dev.
- 2026-06-27: Implemented Team/Timeline management, public About integration, revisions, nav/permissions, migration and verification; status moved to review.
- 2026-06-27: Applied code review fixes for publish validation, archive/unhide lifecycle actions, and accurate hide revision snapshots; status moved to done.
