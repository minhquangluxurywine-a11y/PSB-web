---
baseline_commit: NO_VCS
---

# Story 3.4: Auth-Protected Page Draft Preview

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

Là Admin hoặc Editor,  
tôi muốn preview nội dung nháp của fixed public page trước khi publish,  
để xác minh trải nghiệm public-like mà không ảnh hưởng các trang đang live.

## Acceptance Criteria

1. Với một trang có draft chưa publish hoặc draft đã lưu, khi người dùng mở preview, preview render SEO/hero và fixed sections từ draft trong ngữ cảnh admin-only đã đăng nhập, đồng thời route public live vẫn không đổi.
2. Với preview có hỗ trợ kiểm tra viewport, khi người dùng chuyển desktop/mobile preview, khung preview đổi kích thước đủ để kiểm tra độ vừa nội dung, toggle có nhãn rõ và dùng được bằng keyboard.
3. Với visitor chưa đăng nhập hoặc Sales request draft preview URL, request bị redirect hoặc denied an toàn và draft content không render trong HTML response.
4. Với draft tham chiếu media chưa có hoặc không hợp lệ, preview hiển thị trạng thái thiếu/không hợp lệ rõ ràng và có đường quay về field/page editor liên quan.
5. Với người dùng quay lại editor từ preview, trạng thái draft/dirty vẫn dễ hiểu và preview không làm mất dữ liệu đang nhập; nếu form đang dirty, preview phải nói rõ nó dùng bản nháp đã lưu gần nhất hoặc mở preview theo cách không phá dữ liệu trên tab editor.

## Tasks / Subtasks

- [x] Tạo read model cho page draft preview, reuse helpers đã có (AC: 1, 3, 4)
  - [x] Thêm helper đọc như `getPageDraftPreviewBySlug(slug, options?)` trong `src/server/content/queries.ts` hoặc module gần kề trong `src/server/content/`.
  - [x] Compose từ `getAdminPublicPageBySlug`, `getPageSeoHeroDraftBySlug`, `getPageSectionsDraftBySlug`, `getPublishablePageSections`, `getPageSectionDefinitionMap`/definitions và `validatePageSectionsForPublish`; không tạo source draft thứ hai.
  - [x] Helper trả `null` cho unknown slug, fallback default draft khi row chưa tồn tại giống editor hiện tại, và không ghi DB trong GET/read path.
  - [x] Read model chỉ trả enabled sections đã sort bằng `getPublishablePageSections(draft)`; disabled sections vẫn còn trong admin editor nhưng không render trong preview.
  - [x] Thêm media warning projection cho `heroMediaRef` và các section fields type `mediaRef`/`reference`: empty/invalid/unavailable value phải có trạng thái preview rõ, không crash và có `editHref` về `/admin/pages/{slug}`.

- [x] Thêm protected preview route cho fixed pages (AC: 1, 3)
  - [x] Tạo `src/pages/admin/preview/pages/[slug].astro` cho route `/admin/preview/pages/:slug`.
  - [x] Route phải `export const prerender = false`, gọi `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` trước khi load draft data, và dùng `AdminShell` với `currentPath="/admin/pages"` hoặc current pathname hợp lý.
  - [x] Unknown fixed-page slug trả safe 404 trong admin shell, không render draft/default page content cho slug lạ.
  - [x] Không thêm public/staging preview URL, token share URL, REST endpoint, API route hoặc action mutation cho preview.
  - [x] Giữ permission prefix hiện có trong `src/server/auth/permissions.ts`: `/admin/preview/settings` Admin-only phải tiếp tục đứng trước `/admin/preview` generic Admin/Editor.

- [x] Render preview surface public-like trong admin (AC: 1, 2, 4)
  - [x] Thêm component như `src/components/admin/pages/PageDraftPreview.astro` hoặc render cục bộ trong route nếu gọn; không đặt `AdminPanel` lồng trong `AdminPanel`.
  - [x] Preview phải hiển thị draft SEO/meta summary, hero eyebrow/title/description/CTA/media state và các enabled fixed sections bằng label user-facing tiếng Việt.
  - [x] Sections/items phải dùng order từ draft projection; không hiển thị raw keys như `final-cta`, column names hoặc JSON.
  - [x] Media invalid/missing hiển thị fallback có text, ví dụ "Media chưa cấu hình hoặc không hợp lệ", kèm link quay lại editor. Không fail image load thành blank/silent.
  - [x] Preview dùng bề mặt trắng `preview-panel` theo UX, có badge "Draft preview" hoặc tương đương để người dùng không nhầm với public live.

- [x] Thêm viewport controls accessible (AC: 2)
  - [x] Cung cấp control Desktop/Mobile có nhãn text, focus ring, target tối thiểu 44px và keyboard-operable. Có thể dùng radio/segmented buttons bằng Astro + inline script nhỏ; không cần React cho story này.
  - [x] Desktop frame dùng width gần public content (`container-page`/khoảng 1180px), mobile frame dùng width khoảng 390px, có `max-width: 100%`, overflow an toàn và text wrap.
  - [x] Toggle chỉ đổi khung preview để kiểm tra content fit; không fake user agent, không gọi public route, không mutate draft.

- [x] Gắn lối vào preview từ page editor hiện có (AC: 5)
  - [x] Cập nhật `src/pages/admin/pages/[slug].astro` trong status/action area để có secondary link "Preview nháp" tới `/admin/preview/pages/${publicPage.slug}`.
  - [x] Link nên mở tab mới hoặc giữ `beforeunload`/dirty protection hiện có để không làm mất input chưa lưu; copy gần link phải nói preview dùng bản nháp đã lưu gần nhất.
  - [x] Cập nhật info copy cuối editor: preview active ở Story 3.4, publish vẫn thuộc Story 3.5.
  - [x] Không thêm Publish button, publish action hoặc public rendering switch trong story này.

- [x] Giữ ranh giới an toàn với public site và các story sau (AC: 1, 3)
  - [x] Không import `getPageSeoHeroDraftBySlug`, `getPageSectionsDraftBySlug`, `getPageDraftPreviewBySlug` hoặc `sectionsDraft` vào `src/pages/index.astro`, `giai-phap.astro`, `website-mau.astro`, `kien-thuc.astro`, `gioi-thieu.astro`, `lien-he.astro`.
  - [x] Không chỉnh public routes để đọc DB draft/published page content; Story 3.5 mới sở hữu publish và public DB rendering.
  - [x] Không thêm CRUD pricing/sample/knowledge/media picker, revision restore/diff, approval workflow, unpublish hoặc generic preview cho entity khác.

- [x] Thêm tests và chạy verification (AC: 1, 2, 3, 4, 5)
  - [x] Thêm focused spec như `tests/e2e/admin-page-preview.spec.ts` hoặc mở rộng `admin-page-sections.spec.ts`.
  - [x] Source-contract tests: preview route tồn tại, dùng `requireRole(CONTENT_ADMIN_ROLES`, gọi read model draft, có `prerender = false`, có viewport labels, không chứa `actions.content.publishPage`.
  - [x] Permission tests: `canAccessAdminRoute("admin", "/admin/preview/pages/home")` và Editor là true; Sales false; `/admin/preview/settings` vẫn Editor false.
  - [x] Helper tests bằng mock DB: read model fallback default cho missing row, trả null cho unknown slug, dùng enabled/sorted projection, không cần `insert`/write client.
  - [x] Public leak regression: public pages source không chứa draft query helpers/`sectionsDraft`.
  - [x] Optional DB-backed browser flow khi env có đủ: Admin/Editor save draft hero/section, mở preview thấy draft; disabled section không xuất hiện; public route `/` hoặc route tương ứng không đổi; Sales/unauth không thấy draft text.
  - [x] Chạy `npm run check`, `npm run build`, focused preview spec và focused page-content specs liên quan. Khuyến nghị chạy full `npm run test:e2e -- --project=chromium` trước code review.

### Review Findings

- [x] [Review][Patch] Mobile preview frame does not apply mobile layout [src/components/admin/pages/PageDraftPreview.astro:116]
- [x] [Review][Patch] Unavailable hero image references can render broken or blank images [src/components/admin/pages/PageDraftPreview.astro:163]
- [x] [Review][Patch] Preview CTA hrefs are rendered without a read-time safety guard [src/components/admin/pages/PageDraftPreview.astro:133]
- [x] [Review][Patch] DB-backed preview E2E leaves saved draft data behind [tests/e2e/admin-page-preview.spec.ts:285]

## Dev Notes

### Current Repository State

- Workspace hiện tại không phải Git repository; dùng `baseline_commit: NO_VCS` và dựa vào file inspection thay vì commit history.
- Stories 3.1, 3.2 và 3.3 đã done. Page Content hiện có list 6 fixed pages, SEO/hero draft editor, fixed section draft editor, validation/projection helpers và revision capture khi save draft.
- `src/pages/admin/pages/[slug].astro` hiện đã guard bằng `requireRole(CONTENT_ADMIN_ROLES)`, `prerender = false`, load `getAdminPublicPageBySlug`, `getPageSeoHeroDraftBySlug`, `getPageSectionsDraftBySlug`, render `PageSeoHeroForm` và `PageSectionsForm`, rồi còn info copy nói preview/publish thuộc Story 3.4/3.5.
- `src/pages/admin/preview/settings.astro` đã là pattern preview protected có thật: route SSR, guard role, đọc draft settings, render trong `AdminShell`, không đọc published settings.
- `src/server/auth/permissions.ts` đã có generic prefix `/admin/preview` cho `CONTENT_ADMIN_ROLES` và một override exact `/admin/preview/settings` cho `ADMIN_ONLY_ROLES`; không đảo thứ tự này.
- Public pages hiện vẫn render static/hardcoded content từ `src/pages/*.astro`, `src/data/content.ts`, `src/config/site.ts` và public settings. Draft page content chưa được public route đọc cho đến Story 3.5.

### Preview Read Model Contract

Khuyến nghị tạo một read model typed để route/component không tự ghép logic:

```ts
export interface PageDraftPreviewModel {
  page: AdminPublicPageListItem;
  seoHero: PageSeoHeroValues;
  sections: PageSectionDraft[];
  definitionsByKey: Map<string, PageSectionDefinition>;
  publishValidation: PageSectionsPublishValidationResult;
  mediaWarnings: Array<{
    id: string;
    label: string;
    value: string;
    message: string;
    editHref: string;
  }>;
}
```

Rules:

- `sections` phải là output của `getPublishablePageSections(draft)`, không phải raw `draft.sections`.
- `publishValidation` dùng `validatePageSectionsForPublish(page.key, draft, seoHero)` để preview có thể show blockers/warnings nhưng không publish.
- `mediaWarnings` có thể bắt đầu tối thiểu bằng hero media: nếu `heroMediaRef` trống hoặc URL/ref không parse được theo rule hiện có, show fallback. Vì Media Library đầy đủ còn MVP-2/Story sau, đừng tạo media persistence mới.
- GET/read model không được upsert missing `pages` row. Editor action/service mới có quyền ghi.

### Route And Auth Guardrails

- Canonical route cho story này: `/admin/preview/pages/{slug}` implemented by `src/pages/admin/preview/pages/[slug].astro`.
- Guard `requireRole(CONTENT_ADMIN_ROLES, Astro.request.headers)` phải chạy trước data load để unauth/Sales không nhận draft HTML.
- Unknown slug phải safe 404. Đừng redirect unknown slug về page default vì điều đó có thể che lỗi và khiến tests khó chứng minh leak safety.
- Route preview không nên dùng `BaseLayout` public trực tiếp nếu nó kéo published global settings hoặc public nav theo cách gây nhầm với live site. Render preview trong `AdminShell` và đặt public-like content bên trong preview frame.

### UI And UX Requirements

- Follow `EXPERIENCE.md`: preview-panel dùng draft data, không đổi public site, Page Content cần desktop/mobile checks ở mức nội dung.
- Follow `DESIGN.md`: preview panel là khung trắng, radius 8px, border nhẹ; Preview là secondary action; admin surface không dùng landing-page hero/marketing shell.
- Toggle viewport có text labels và keyboard operation. Radio inputs hoặc buttons có `aria-pressed` đều được nếu focus/selection rõ.
- Preview content nên dùng public-like typography/classes đủ để tác giả kiểm tra copy fit. Không cần pixel-perfect public rendering cho tất cả section layouts trước Story 3.5, nhưng phải render hero + section headings/content/items/CTA đủ rõ.
- Không dùng nested cards/panels không cần thiết. Nếu dùng `AdminPanel` làm frame ngoài, phần preview bên trong nên là một surface/tool area, không thêm nhiều `AdminPanel` con.

### Previous Story Intelligence

- Story 3.3 review đã vá lỗi failed section save làm mất submitted state. Với Story 3.4, preview không được gây mất dirty state; ưu tiên mở preview tab mới hoặc giữ `beforeunload` protection.
- Story 3.3 đã bổ sung validation chống unknown/missing/duplicate section/item/field/order. Preview phải dùng normalized/publishable projection đã có, không tự parse JSON hoặc tự viết filter mới.
- Story 3.3 đã cố tình không thêm preview/public rendering. Bây giờ Story 3.4 được thêm preview, nhưng vẫn không được thêm publish/public DB rendering.
- Tests 3.3 có source-contract cũ nói editor chưa có preview. Khi thêm preview, cập nhật expectation đó có chủ ý thay vì xóa toàn bộ safety assertions.
- DB-backed E2E flows hiện skip khi thiếu env vars qua pattern `pageContentEnvConfigured`; tiếp tục pattern này cho preview browser tests.

### Expected File Changes

Likely new files:

- `src/pages/admin/preview/pages/[slug].astro`
- `src/components/admin/pages/PageDraftPreview.astro` hoặc component preview tương đương
- `tests/e2e/admin-page-preview.spec.ts`

Likely updates:

- `_bmad-output/implementation-artifacts/3-4-auth-protected-page-draft-preview.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/pages/admin/pages/[slug].astro`
- `src/server/content/content.types.ts`
- `src/server/content/queries.ts`
- `tests/e2e/admin-page-sections.spec.ts` hoặc `tests/e2e/admin-pages.spec.ts` source-contract assertions
- `tests/e2e/admin-settings.spec.ts` nếu permission assertions được centralize ở đó

Avoid:

- `src/pages/api/*` for page draft preview.
- Public route imports of draft helpers.
- New DB tables/migrations for preview.
- New frontend libraries. Existing Astro + inline script is enough; React island is acceptable only if the resulting control truly needs state beyond a tiny viewport toggle.
- Publish/unpublish/revision restore/diff controls.

### Latest Technical Information

Verified on 2026-06-22 from local `package.json` and official docs:

- Astro `^6.4.8`: route files under `src/pages/` define URLs by file layout; dynamic params like `[slug].astro` are available through `Astro.params`. Source: https://docs.astro.build/en/guides/routing/
- Astro on-demand rendering: server-rendered pages can customize output per viewer and show freshly updated/authenticated data; in this project admin SSR routes use `export const prerender = false`. Source: https://docs.astro.build/en/guides/on-demand-rendering/
- Astro dynamic routes under SSR should not use `getStaticPaths()`; on-demand routes are served for any matching param and the route must validate/404 unknown values itself. Source: https://docs.astro.build/en/guides/routing/#on-demand-dynamic-routes
- Project versions relevant to this story: Astro `^6.4.8`, `@astrojs/vercel` `^10.0.8`, Drizzle ORM `^0.45.2`, Zod `^4.4.3`, Playwright `^1.61.0`.

### Testing Requirements

Required commands:

- `npm run check`
- `npm run build`
- `npm run test:e2e -- tests/e2e/admin-page-preview.spec.ts --project=chromium` hoặc focused preview spec tương đương
- `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts tests/e2e/admin-pages.spec.ts --project=chromium` nếu các source-contract tests ở hai file này đổi

Recommended before review:

- `npm run test:e2e -- --project=chromium`

Tests must prove:

- Admin/Editor thấy draft preview; Sales/unauth không thấy draft content.
- Preview route đọc draft data và public routes không đọc draft data.
- Disabled sections bị ẩn trong preview nhưng dữ liệu không bị xóa khỏi draft editor.
- Desktop/mobile controls có nhãn và có state/width thay đổi kiểm chứng được.
- Missing/invalid media state render thành fallback rõ, không blank/crash.
- Unknown slug không render default draft content.

### References

- Story source: `_bmad-output/planning-artifacts/epics.md#Story 3.4: Auth-Protected Page Draft Preview`
- Epic 3 context: `_bmad-output/planning-artifacts/epics.md#Epic 3: Fixed Public Page Content Management`
- PRD FR-11: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md#FR-11-MVP-1-Preview-truoc-khi-xuat-ban`
- PRD addendum: `_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md#Content-Model-Notes`
- Implementation readiness: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-06-20.md`
- Architecture preview/data boundaries: `_bmad-output/planning-artifacts/architecture.md#Architectural-Boundaries`
- UX preview-panel and responsive behavior: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md`
- Visual design preview-panel/button conventions: `_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md`
- Previous completed story: `_bmad-output/implementation-artifacts/3-3-fixed-section-editor-and-section-visibility.md`
- Current preview pattern: `src/pages/admin/preview/settings.astro`
- Current editor route: `src/pages/admin/pages/[slug].astro`

### Project Structure Notes

- Alignment: story này extend patterns hiện có trong `src/pages/admin/preview`, `src/pages/admin/pages`, `src/components/admin/pages`, `src/server/content`, `src/server/auth/permissions.ts` và `tests/e2e`.
- Detected variance: architecture generic tree có `preview/[type]/[id].astro`, nhưng codebase đã có `preview/settings.astro`. Tạo `preview/pages/[slug].astro` rõ nghĩa hơn, không đụng exact settings route và vẫn nằm đúng `/admin/preview`.
- Không tìm thấy `project-context.md`; story này dựa trên PRD, addendum, architecture, UX, implementation readiness, previous stories, current repository inspection và official Astro docs.

### Completion Note

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Agent Model Used

GPT-5 Codex

### Debug Log References

- RED: `npm run test:e2e -- tests/e2e/admin-page-preview.spec.ts --project=chromium --reporter=line` failed because `getPageDraftPreviewBySlug` was not exported yet.
- RED: focused preview spec failed again after adding the read model because `src/pages/admin/preview/pages/[slug].astro` did not exist yet.
- GREEN: `npm run test:e2e -- tests/e2e/admin-page-preview.spec.ts --project=chromium --reporter=line` passed (`3 passed, 2 skipped`).
- Regression focus: `npm run test:e2e -- tests/e2e/admin-page-sections.spec.ts tests/e2e/admin-pages.spec.ts --project=chromium --reporter=line` passed (`23 passed, 6 skipped`).
- Quality gate: `npm run check` passed (`0 errors, 0 warnings, 0 hints`).
- Build gate: `npm run build` passed.
- Full regression: `npm run test:e2e -- --project=chromium --reporter=line` initially failed one admin-shell UX source-contract assertion because the preview component reused public landing section classes.
- Fix verification: `npm run test:e2e -- tests/e2e/admin-shell.spec.ts --project=chromium --reporter=line` passed after replacing those classes with admin-local preview styling (`4 passed, 4 skipped`).
- Full regression final: `npm run test:e2e -- --project=chromium --reporter=line` passed (`90 passed, 36 skipped`).
- Final quality gate after preview styling fix: `npm run check` passed (`0 errors, 0 warnings, 0 hints`).
- Final build gate after preview styling fix: `npm run build` passed.
- Code review patch verification: `npm run test:e2e -- tests/e2e/admin-page-preview.spec.ts --project=chromium --reporter=line` passed (`3 passed, 2 skipped`).
- Code review patch verification: `npm run check` passed (`0 errors, 0 warnings, 0 hints`).
- Code review patch verification: `npm run build` passed.
- Code review patch verification: `npm run test:e2e -- --project=chromium --reporter=line` passed (`90 passed, 36 skipped`).

### Completion Notes List

- Added protected `/admin/preview/pages/[slug]` draft preview route for fixed public pages, guarded before draft data load and safe for unknown slugs.
- Added `getPageDraftPreviewBySlug` read model that composes existing admin page, SEO/hero draft, section draft, publishable-section projection, validation, and media warning helpers without writing to the database.
- Added admin preview UI with draft SEO summary, hero, enabled fixed sections, missing/invalid media fallback text, editor links, and accessible Desktop/Mobile frame controls.
- Added a "Preview nháp" entry point from the page editor that opens in a new tab and clarifies the preview uses the latest saved draft.
- Kept public routes isolated from draft query helpers and did not add publish, API, token share, or public DB rendering behavior.
- Added focused preview tests covering source contracts, permissions, read-model behavior, public leak boundaries, and optional DB-backed browser flow.
- Fixed the admin-shell UX contract regression by removing public landing section class tokens from the admin preview component.
- Resolved code review findings: mobile preview now overrides inner layout, hero image load errors show fallback, CTA hrefs are read-guarded, and DB-backed preview E2E restores the original hero title.

### File List

- `_bmad-output/implementation-artifacts/3-4-auth-protected-page-draft-preview.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `src/components/admin/pages/PageDraftPreview.astro`
- `src/pages/admin/pages/[slug].astro`
- `src/pages/admin/preview/pages/[slug].astro`
- `src/server/content/content.types.ts`
- `src/server/content/queries.ts`
- `tests/e2e/admin-page-preview.spec.ts`

## Change Log

- 2026-06-22: Created Story 3.4 and marked it ready for development.
- 2026-06-22: Implemented Story 3.4 draft preview, added protected route/read model/UI/tests, completed verification, and marked ready for review.
- 2026-06-22: Resolved code review patch findings and marked Story 3.4 done.
