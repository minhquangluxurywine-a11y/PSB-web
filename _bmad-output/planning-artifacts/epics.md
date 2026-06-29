---
stepsCompleted:
  - 1
  - 2
  - 3
  - 4
lastStep: 4
status: "complete"
extractionStatus: "complete"
validationStatus: "passed"
completedAt: "2026-06-20"
workflowType: "epics-and-stories"
project_name: "PSB web"
user_name: "Admin"
date: "2026-06-20"
inputDocuments:
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/prd.md"
  - "_bmad-output/planning-artifacts/prds/prd-psb-admin-2026-06-18/addendum.md"
  - "_bmad-output/planning-artifacts/architecture.md"
  - "_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/DESIGN.md"
  - "_bmad-output/planning-artifacts/ux-designs/ux-psb-web-2026-06-18/EXPERIENCE.md"
  - "_bmad-output/implementation-artifacts/spec-psb-company-website.md"
---

# PSB web - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for PSB web, decomposing the requirements from the PRD, UX Design if it exists, and Architecture requirements into implementable stories.

## Requirements Inventory

### Functional Requirements

FR-1 [MVP-1]: Người dùng có tài khoản có thể đăng nhập vào Admin Website bằng email và mật khẩu; người chưa đăng nhập không thể truy cập bất kỳ màn hình admin nào và lỗi đăng nhập không được tiết lộ tài khoản có tồn tại hay không.

FR-2 [MVP-1]: Người dùng có thể đăng xuất, phiên đăng nhập hết hạn sau thời gian không hoạt động mặc định 24 giờ, và URL admin yêu cầu đăng nhập lại sau logout/session expiry.

FR-3 [MVP-1]: Admin có thể gán vai trò Admin, Editor hoặc Sales; Editor quản lý nội dung, Sales quản lý lead, Admin có toàn quyền.

FR-4 [MVP-1]: Dashboard hiển thị số Lead mới, Lead chờ liên hệ, bài viết mới nhất, Sample Website đang công khai và nội dung vừa sửa; từng chỉ số dẫn đến danh sách đã lọc tương ứng.

FR-5 [MVP-1]: Người dùng có quyền phù hợp có thể mở nhanh các hành động thêm bài viết, thêm website mẫu, sửa bảng giá và xem lead; shortcut bị ẩn hoặc disabled nếu role không có quyền.

FR-6 [MVP-1]: Admin có thể quản lý thông tin công ty gồm tên, tên ngắn, slogan, mô tả, hotline, email, địa chỉ, giờ làm việc, giờ hỗ trợ online và cam kết phản hồi; thay đổi phản ánh trên header, footer, trang Liên hệ và các vùng dùng dữ liệu chung.

FR-7 [MVP-1]: Admin có thể quản lý link Zalo, Facebook, logo, favicon và SEO mặc định; URL và định dạng ảnh phải được validate.

FR-8 [MVP-1]: Admin và Editor có thể xem 6 Page Content cố định của Public Website; không cho xóa 6 trang mặc định và mỗi trang hiển thị trạng thái cập nhật/người sửa gần nhất.

FR-9 [MVP-1]: Admin và Editor có thể chỉnh SEO title, meta description, hero eyebrow, hero title, hero description, CTA chính/phụ và hero media từng trang; SEO/CTA phải được validate.

FR-10 [MVP-1]: Admin và Editor có thể bật/tắt, đổi thứ tự và chỉnh nội dung Section trong từng trang; section tắt không hiển thị public nhưng vẫn giữ dữ liệu và hệ thống cảnh báo khi tắt section quan trọng.

FR-11 [MVP-1]: Người dùng có quyền nội dung có thể xem preview Page Content trước khi xuất bản; preview không ảnh hưởng Public Website và hỗ trợ kiểm tra desktop/mobile ở mức nội dung.

FR-12 [MVP-1]: Admin và Editor có thể tạo, sửa, ẩn, sắp xếp Service Package; mỗi gói có tên, giá, đối tượng, mô tả, tính năng, trạng thái nổi bật và CTA; không cho publish gói thiếu tên hoặc giá.

FR-13 [MVP-1]: Admin và Editor có thể thêm/xóa/sửa dòng Comparison Table và chọn Service Package xuất hiện trong từng bảng; bảng đầy đủ/nhanh có thể dùng cấu hình khác nhau và hiển thị responsive trên mobile.

FR-14 [MVP-1]: Admin và Editor có thể tạo, sửa, ẩn, xóa mềm Sample Website; mỗi mẫu có tên, ngành nghề, giá từ, mô tả, thumbnail, ảnh desktop/mobile, demo link, CTA báo giá và trạng thái.

FR-15 [MVP-1]: Admin và Editor có thể sắp xếp thứ tự hiển thị và lọc Sample Website theo ngành nghề; thứ tự trong admin khớp với Public Website.

FR-16 [MVP-1]: Admin và Editor có thể tạo, sửa, lưu nháp, xuất bản, ẩn Knowledge Article; bài viết có title, slug duy nhất, category, excerpt, ảnh đại diện, nội dung, SEO title, meta description, trạng thái và ngày đăng.

FR-17 [MVP-1]: Admin và Editor có thể tạo, sửa, ẩn chuyên mục bài viết; không cho xóa chuyên mục đang có bài công khai nếu chưa chuyển bài sang chuyên mục khác.

FR-18 [MVP-1]: Admin và Editor có thể chọn tối đa 3 bài viết nổi bật trên trang Kiến thức.

FR-19 [MVP-2]: Admin và Editor có thể tạo, sửa, ẩn Free Resource; mỗi resource có tên, mô tả, file tải xuống và trạng thái hiển thị.

FR-20 [MVP-2]: Admin và Editor có thể cấu hình form thu Lead cho từng Free Resource; Lead từ Free Resource ghi rõ nguồn tài liệu.

FR-21 [MVP-1]: Sales và Admin có thể xem danh sách Lead, lọc theo trạng thái, nguồn, lĩnh vực, ngân sách và thời gian tạo; danh sách hiển thị họ tên, điện thoại, email nếu có, nguồn, trạng thái và thời gian tạo.

FR-22 [MVP-1]: Sales và Admin có thể mở chi tiết Lead để xem toàn bộ dữ liệu form, nhu cầu, mục tiêu khách hàng và lịch sử ghi chú; không làm mất dữ liệu gốc khách đã gửi.

FR-23 [MVP-1]: Sales và Admin có thể đổi trạng thái Lead theo canonical status `new`, `contacted`, `consulting`, `won`, `unqualified`; mỗi lần đổi trạng thái được ghi vào lịch sử Lead.

FR-24 [MVP-1]: Sales và Admin có thể thêm ghi chú theo từng Lead; ghi chú có người tạo/thời gian tạo và chỉ tác giả hoặc Admin được sửa theo giả định PRD.

FR-25 [MVP-2]: Admin và Editor có thể tạo, sửa, ẩn, sắp xếp FAQ và chọn trang hiển thị; một FAQ có thể hiển thị trên một hoặc nhiều trang.

FR-26 [MVP-2]: Admin và Editor có thể tạo, sửa, ẩn, sắp xếp thành viên đội ngũ; mỗi thành viên có tên, chức danh, ảnh, chuyên môn và mô tả ngắn.

FR-27 [MVP-2]: Admin và Editor có thể tạo, sửa, ẩn, sắp xếp cột mốc timeline phát triển; timeline hiển thị đúng thứ tự năm hoặc thứ tự thủ công.

FR-28 [MVP-1 minimal / MVP-2 full]: Trong MVP-1, Admin và Editor có thể nhập media URL hoặc upload tối thiểu nếu architecture hỗ trợ upload sớm; trong MVP-2 có thể upload, tìm kiếm, xem, đổi tên, sửa alt text và xóa Media Asset chưa được sử dụng.

FR-29 [MVP-1 minimal / MVP-2 full]: Trong MVP-1, editor có thể gắn media bằng URL/asset reference tối thiểu; trong MVP-2 có thể chọn media từ Media Library đầy đủ cho Page Content, Knowledge Article, Sample Website hoặc Team.

FR-30 [MVP-1]: Hệ thống lưu Revision cho Global Settings, Page Content, Service Package, Comparison Table, Sample Website và Knowledge Article; mỗi Revision có người sửa, thời gian, loại nội dung và snapshot trước/sau.

FR-31 [MVP-2]: Admin có thể khôi phục Revision khi restore UI vào scope; hành động khôi phục tạo Revision mới và không xóa lịch sử cũ.

FR-32 [MVP-1]: Admin và Editor có thể lưu nháp hoặc xuất bản nội dung theo quyền; Public Website chỉ hiển thị nội dung đã xuất bản.

FR-33 [MVP-1 basic / MVP-2 full]: Trong MVP-1, Admin có thể tạo tài khoản, vô hiệu hóa tài khoản và gán role cơ bản; trong MVP-2 có thể sửa thông tin chi tiết, quản lý trạng thái nâng cao và audit hành động người dùng.

FR-34 [MVP-1]: Admin có thể gán vai trò Admin, Editor hoặc Sales; thay đổi quyền có hiệu lực trong phiên đăng nhập tiếp theo hoặc sau refresh.

### NonFunctional Requirements

NFR-1 Security: Admin Website phải yêu cầu đăng nhập cho mọi route admin.

NFR-2 Privacy: Dữ liệu Lead chỉ hiển thị cho Admin và Sales.

NFR-3 Auditability: Các nội dung quan trọng phải có Revision.

NFR-4 Accessibility: Giao diện admin hỗ trợ keyboard navigation, label rõ cho mọi form field, focus state nhìn thấy được và contrast tối thiểu WCAG AA cho text chính.

NFR-5 Responsiveness: Admin ưu tiên desktop từ 1280px trở lên; các màn hình xem danh sách/cập nhật nhanh dùng được từ 768px trở lên; mobile dưới 768px chỉ cần hỗ trợ xem/đổi trạng thái Lead và thao tác khẩn cấp.

NFR-6 Data Validation: Field bắt buộc và định dạng URL/email/phone/slug phải được validate trước khi lưu; lỗi hiển thị cạnh field tương ứng.

NFR-7 Reliability: Khi lưu thất bại, form giữ nguyên dirty state, hiển thị lỗi có thể retry và không clear form.

NFR-8 Performance: Danh sách Lead, Knowledge Article, Sample Website và Media Asset phân trang mặc định 25 item/page; tìm kiếm/filter phản hồi dưới 1 giây với dữ liệu MVP dưới 5.000 bản ghi mỗi list.

NFR-9 Media limits: Media upload MVP giới hạn ảnh tối đa 5MB/file, tài liệu tải xuống tối đa 20MB/file và chỉ chấp nhận định dạng được architecture whitelist.

### Additional Requirements

- Không re-initialize dự án; tiếp tục từ codebase Astro + Tailwind hiện có.
- Public website hiện có 6 route chính phải được bảo toàn: `/`, `/giai-phap`, `/website-mau`, `/kien-thuc`, `/gioi-thieu`, `/lien-he`.
- `src/config/site.ts`, `src/data/content.ts` và nội dung trong `src/pages` là nguồn hiện tại cần được chuyển dần sang content store, không tiếp tục hardcode nội dung mutable khi admin thật hoạt động.
- Dùng PostgreSQL làm primary database và Drizzle ORM làm data access/migration foundation.
- Dùng Drizzle Kit migrations committed trong repo; production migration phải chạy có kiểm soát trong release/deploy.
- Dùng Zod schema ở mọi mutation/action boundary.
- Không thêm cache riêng trong MVP-1; ưu tiên index, pagination và query đúng trước.
- Dùng Better Auth với Drizzle/Postgres, email/password login, disable public self-signup và chỉ cho Admin tạo account.
- Tạo server-side auth helpers `requireUser()` và `requireRole(...)`; UI có thể ẩn nav nhưng server-side role checks là nguồn sự thật.
- Protect toàn bộ `/admin` pages, actions và endpoints; direct URL denial không được leak dữ liệu Lead hoặc draft content.
- Dùng Astro Actions cho admin mutations; dùng server-side query/service helpers cho reads; chỉ tạo HTTP endpoints khi cần route semantics như auth/media upload/preview/webhook.
- Mọi action trả về structured `ActionResult<T>` với `data`, `fieldErrors`, `formError`, `retryable` khi phù hợp.
- Public routes chỉ đọc published content; admin routes đọc draft/published theo quyền.
- Preview draft content phải đi qua route/action được auth bảo vệ; không expose draft content ra public.
- Admin frontend dùng Astro SSR/on-demand rendering và selective React islands, không chuyển `/admin` thành full SPA.
- Dùng React Hook Form + Zod resolver cho editor form phức tạp cần dirty state, field errors và retryable failures.
- Chỉ dùng TanStack Query cho islands cần optimistic update, refetch hoặc shared client-side server-state cache.
- Không thêm global client state store trong MVP-1 nếu chưa có nhu cầu thật.
- Target deploy chính là Vercel + Neon Postgres; Railway + Astro Node adapter là fallback.
- Env bắt buộc gồm `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, media/storage config nếu chọn upload, và Sentry DSN nếu bật monitoring.
- CI tối thiểu gồm install, `npm run check`, `npm run build`, và migration/release command có kiểm soát.
- Thêm Sentry/platform structured logs cho failed auth, failed publish, failed lead mutation và migration errors khi admin production-facing.
- DB table/column dùng snake_case; TypeScript/action payload dùng camelCase.
- Admin routes ở `src/pages/admin`; admin UI ở `src/components/admin`; server-only logic ở `src/server`; DB schema/migrations ở `src/db` và `drizzle`.
- UI components và Astro pages không được gọi Drizzle trực tiếp; actions gọi services, services sở hữu writes/transactions/revisions, queries sở hữu read models.
- Revision capture nằm trong domain write services, không nằm trong UI.
- Dữ liệu public/draft/admin phải có query path tách biệt.
- Playwright E2E nên cover login, protected route denial, content save/publish, lead status update và public published rendering.
- MVP-2 deferred features không nên xuất hiện như active routes cho tới khi được promote.

### UX Design Requirements

UX-DR1: Implement PSB Admin visual tokens from `DESIGN.md`: surface colors, ink colors, honey brand accent, success/info/warning/danger states, focus ring, overlay, typography ramp, spacing scale and radii.

UX-DR2: Admin UI must feel like a dense internal work tool, not a public landing page; avoid hero/marketing layout, decorative gradients and oversized promotional cards inside `/admin`.

UX-DR3: Build app shell with desktop fixed sidebar, topbar, visible active nav, role/account display, logout and optional public-site shortcut.

UX-DR4: Sidebar navigation must hide or disable role-inaccessible surfaces and hide/disable MVP-2 items with clear "Dự kiến MVP-2" treatment if shown.

UX-DR5: Implement component appearances for primary/secondary/danger buttons, data cards, data tables, filter bars, form fields, editor panels, preview panels, status badges, modals and toasts using the design spine.

UX-DR6: Every status must have a text label and must not rely only on color.

UX-DR7: Tables must support search/filter where required, pagination at 25 rows, useful sort by date/status, row click to detail/edit and horizontal overflow when needed.

UX-DR8: Filter bars must preserve typed search when filters change, provide reset and communicate result count/no-match states.

UX-DR9: Form fields must always show persistent labels, required markers, helper/error text near the field, visible focus and field-level validation.

UX-DR10: Editor panels must group fields by user intent rather than database schema, show dirty state clearly and confirm before leaving when unsaved changes exist.

UX-DR11: Preview panels for Page Content, Pricing and Article must use draft data, not affect public content, and support desktop/mobile content checks where relevant.

UX-DR12: Publishing must be explicit and follow edit -> save draft -> preview -> validate -> publish -> revision record -> published timestamp.

UX-DR13: Publish blockers must list missing fields and affected public surface, with links or guidance back to the field.

UX-DR14: Save failures, network failures and session-expiry recovery must preserve current user input/dirty state and offer retry where possible.

UX-DR15: No-permission states must hide restricted nav when possible and handle direct URL access with a no-permission surface that does not leak hidden data.

UX-DR16: Destructive actions such as archive, disable account or delete media must require confirmation naming the entity and consequence.

UX-DR17: Row actions on desktop may be inline; touch viewports should use overflow menus and must not depend on hover-only affordances.

UX-DR18: Keyboard navigation must reach nav items, filters, row actions, fields, tabs, modal controls and preview toggles; `Esc` closes top modal/popover except destructive confirmation.

UX-DR19: Modal behavior must trap focus, return focus to opener on close and avoid multiple stacked modal layers.

UX-DR20: Accessibility floor is WCAG 2.2 AA: visible focus, labels, error association, table headers, accessible row-action names, polite toast live region and assertive validation only when action is blocked.

UX-DR21: Touch targets must be at least 44px on touch surfaces.

UX-DR22: Responsive behavior must follow breakpoints: `>=1280px` primary authoring with sidebar/content layouts, `1024-1279px` compact/stacked layouts, `768-1023px` tablet list/update support, `<768px` mobile support mainly for lead/dashboard urgent workflows.

UX-DR23: Role UX must match Admin/Editor/Sales scope: Admin sees all MVP-1 surfaces; Editor sees content/media surfaces without Lead/User Management; Sales sees Dashboard and Lead surfaces only.

UX-DR24: Content editing must use fixed page templates, not free-form drag-and-drop page builder; sorting should use numeric/up-down controls rather than drag as primary primitive.

UX-DR25: Admin microcopy must be direct Vietnamese operational copy: short first sentence, specific object/consequence for publish/destructive actions, no salesy celebration, no vague generic error when field-level guidance exists.

UX-DR26: Empty states must explain what the list represents and show role-appropriate action; no-match filter states must keep filters visible and offer reset.

UX-DR27: Revision History in MVP-1 must clearly communicate read-only tracing/manual-fix behavior; restore button appears only when MVP-2 restore is in scope.

UX-DR28: Media unsupported/invalid states must state allowed format/size once architecture has whitelist and preserve the attempted URL/file input.

UX-DR29: Key flows must be supported end-to-end: pricing update/publish, knowledge article publish, lead processing, revision trace/manual correction and admin user creation.

### FR Coverage Map

FR-1: Epic 1 - Email/password login and protected admin access.

FR-2: Epic 1 - Logout, session expiry and safe re-authentication behavior.

FR-3: Epic 1 - Admin/Editor/Sales role assignment and access scope.

FR-4: Epic 1 - Dashboard operational metrics and filtered navigation.

FR-5: Epic 1 - Role-aware quick actions from dashboard/admin surfaces.

FR-6: Epic 2 - Global company/contact settings that replace hardcoded shared site data.

FR-7: Epic 2 - Global links, logo, favicon and default SEO settings.

FR-8: Epic 3 - Fixed list of 6 public pages with edit entry points and status metadata.

FR-9: Epic 3 - SEO, hero, CTA and hero media editing per public page.

FR-10: Epic 3 - Fixed-template page section editing, ordering, visibility and warnings.

FR-11: Epic 3 - Auth-protected draft preview before publish.

FR-12: Epic 4 - Service Package create/edit/hide/order and publish validation.

FR-13: Epic 4 - Comparison Table row management and responsive package display.

FR-14: Epic 4 - Sample Website CRUD, media references, demo link, CTA and status.

FR-15: Epic 4 - Sample Website ordering and industry filtering.

FR-16: Epic 5 - Knowledge Article create/edit/draft/publish/hide workflow.

FR-17: Epic 5 - Knowledge category management and deletion safeguards.

FR-18: Epic 5 - Featured article selection with a maximum of 3 featured items.

FR-19: Epic 7 - MVP-2 Free Resource CRUD.

FR-20: Epic 7 - MVP-2 Free Resource lead form configuration and source tracking.

FR-21: Epic 6 - Lead list with filters and core lead metadata.

FR-22: Epic 6 - Lead detail with original form data, needs and note history.

FR-23: Epic 6 - Canonical lead status update with status history.

FR-24: Epic 6 - Lead notes with author/time metadata and edit ownership rules.

FR-25: Epic 7 - MVP-2 FAQ management and page placement.

FR-26: Epic 7 - MVP-2 team member management.

FR-27: Epic 7 - MVP-2 timeline milestone management.

FR-28: Epic 2 - MVP-1 minimal media URL/basic upload/reference handling; Epic 7 - MVP-2 full media library.

FR-29: Epic 2 - MVP-1 minimal media attachment from editors; Epic 7 - MVP-2 full media picker/library.

FR-30: Epic 2 - Revision log foundation for important content entities.

FR-31: Epic 7 - MVP-2 revision restore behavior.

FR-32: Epic 2 - Draft/publish flow and published-only public rendering.

FR-33: Epic 1 - MVP-1 basic account creation/disable/role assignment; Epic 7 - MVP-2 detailed user management.

FR-34: Epic 1 - Role assignment effectiveness and refresh behavior.

## Epic List

### Epic 1: Secure Admin Workspace & Role-Based Operations

Internal users can sign in, land in a role-aware admin workspace, understand what needs attention from the dashboard, and Admin can manage basic accounts/roles.

**FRs covered:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-33 basic, FR-34

**Implementation notes:** Establishes auth, admin shell, dashboard, role-aware navigation, route protection and basic user/role management. This epic must leave a usable admin workspace even before content domains are implemented.

### Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation

Admin can update global site settings, attach minimal media references, save/publish important content safely, and trace changes through revision history.

**FRs covered:** FR-6, FR-7, FR-28 minimal, FR-29 minimal, FR-30, FR-32

**Implementation notes:** Builds the first database-backed content path that replaces `src/config/site.ts` as the long-term source of mutable shared settings. Also establishes publish/revision patterns reused by later content epics.

### Epic 3: Fixed Public Page Content Management

Admin and Editor can manage the 6 fixed public pages, edit SEO/hero/sections, preview draft content and publish updates without changing code.

**FRs covered:** FR-8, FR-9, FR-10, FR-11

**Implementation notes:** Uses fixed page/section schemas rather than a free-form page builder. Depends on Epic 1 for protected admin access and Epic 2 for publish/revision/media patterns.

### Epic 4: Commercial Offer & Sample Website Management

PSB can keep sales-facing offers current by managing service packages, comparison tables and sample websites that appear on public pages.

**FRs covered:** FR-12, FR-13, FR-14, FR-15

**Implementation notes:** Consolidates pricing, comparison and sample management because they feed the same commercial public surfaces and share ordering, visibility, media and publish concerns.

### Epic 5: Knowledge Content Management

Editor and Admin can manage SEO content through articles, categories, featured posts, preview and publish workflows for the Knowledge page.

**FRs covered:** FR-16, FR-17, FR-18

**Implementation notes:** Keeps article/category workflows together because they share slug uniqueness, publish status, featured constraints, SEO metadata and category deletion safeguards.

### Epic 6: Lead Management & Sales Follow-Up

Sales and Admin can process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles.

**FRs covered:** FR-21, FR-22, FR-23, FR-24

**Implementation notes:** Can begin after Epic 1 because it primarily depends on auth/RBAC. It should still follow shared table/filter/accessibility patterns from UX and shared action/service conventions from architecture.

### Epic 7: Deferred Growth CMS & Recovery Extensions

When PSB promotes MVP-2 scope, the admin expands into lead magnets, FAQ/team/timeline management, full media library, revision restore/diff and detailed user management.

**FRs covered:** FR-19, FR-20, FR-25, FR-26, FR-27, FR-31, FR-28 full, FR-29 full, FR-33 full

**Implementation notes:** Explicitly deferred. This epic records future product value without making MVP-1 stories depend on it.

## Epic 1: Secure Admin Workspace & Role-Based Operations

Internal users can sign in, land in a role-aware admin workspace, understand what needs attention from the dashboard, and Admin can manage basic accounts/roles.

### Story 1.1: Protected Admin Login and Session Access

As an internal PSB user,
I want to sign in and out of the Admin Website securely,
So that only authorized team members can access internal admin surfaces.

**Requirements covered:** FR-1, FR-2

**Acceptance Criteria:**

**Given** an unauthenticated visitor
**When** they open any `/admin` route except the login route
**Then** they are redirected to the admin login screen
**And** no admin data is rendered before authentication.

**Given** a valid internal account
**When** the user signs in with email and password
**Then** the system creates a secure session and routes the user into the admin workspace
**And** the session uses HTTP-only cookie behavior from the selected auth implementation.

**Given** an invalid login attempt
**When** the user submits incorrect credentials
**Then** the login screen shows a safe generic error
**And** the error does not reveal whether the email exists.

**Given** an authenticated user
**When** they choose logout
**Then** their session is ended
**And** revisiting `/admin` requires login again.

**Given** an expired session
**When** the user attempts to access an admin page or action
**Then** the system requires login again
**And** the intended route can be restored after successful login when practical.

### Story 1.2: Role-Aware Admin Shell and Navigation

As an authenticated PSB admin user,
I want the admin shell and navigation to reflect my role,
So that I only see and access the surfaces relevant to my responsibilities.

**Requirements covered:** FR-3, UX-DR4, UX-DR15, UX-DR18, UX-DR20, UX-DR23

**Acceptance Criteria:**

**Given** an authenticated Admin
**When** they open `/admin`
**Then** they see the admin shell with sidebar, topbar, active navigation state, account/role display and logout control
**And** all MVP-1 admin surfaces are available in navigation.

**Given** an authenticated Editor
**When** they open the admin workspace
**Then** they see content-oriented navigation for Page Content, Pricing, Sample Websites, Knowledge and basic Media
**And** Lead Management and User Management are hidden or clearly unavailable.

**Given** an authenticated Sales user
**When** they open the admin workspace
**Then** they see Dashboard and Lead surfaces
**And** content publishing, media management and user management surfaces are hidden or clearly unavailable.

**Given** any authenticated user
**When** they access a route outside their role by direct URL
**Then** the system shows a no-permission state or redirects safely
**And** no hidden Lead, draft content or user-management data is leaked.

**Given** the admin shell is rendered
**When** a keyboard user tabs through navigation and topbar controls
**Then** focus order is logical and visible
**And** controls have accessible names.

### Story 1.3: Dashboard Operational Overview and Quick Actions

As an authenticated PSB team member,
I want a dashboard that summarizes the work I can act on,
So that I can quickly decide what needs attention next.

**Requirements covered:** FR-4, FR-5, UX-DR26, UX-DR29

**Acceptance Criteria:**

**Given** an authenticated Admin
**When** they open `/admin`
**Then** the dashboard shows Lead metrics, latest Knowledge Articles, public Sample Website count, recently edited content and quick actions
**And** each metric or quick action routes to the correct filtered/admin surface when applicable.

**Given** an authenticated Editor
**When** they view the dashboard
**Then** they see content-relevant metrics and quick actions such as add article, add sample website and edit pricing
**And** Lead-specific quick actions are hidden or unavailable.

**Given** an authenticated Sales user
**When** they view the dashboard
**Then** they see Lead metrics and quick actions for viewing new leads or leads waiting for follow-up
**And** content publishing quick actions are hidden or unavailable.

**Given** a dashboard metric is clickable
**When** the user activates it
**Then** they are routed to the corresponding list with the relevant filter applied
**And** the destination respects the user's role permissions.

**Given** a metric has a value of zero
**When** the dashboard renders
**Then** it shows a clear empty/zero state
**And** it does not look like an error.

### Story 1.4: Basic User Account Creation and Disablement

As an Admin,
I want to create and disable internal user accounts,
So that PSB can control who has access to the Admin Website.

**Requirements covered:** FR-33 basic, UX-DR16, UX-DR29

**Acceptance Criteria:**

**Given** an authenticated Admin
**When** they open User Management
**Then** they can see a list of internal accounts with name/email, role, active/disabled state and last updated metadata
**And** the page is unavailable to Editor and Sales roles.

**Given** an authenticated Admin
**When** they create a user with valid name, email and role
**Then** the account is created as an internal admin user
**And** the user appears in the account list with the selected role and active state.

**Given** the submitted email is already used
**When** Admin saves the new account form
**Then** the form shows a field-level email error
**And** no partial duplicate account is created.

**Given** an authenticated Admin
**When** they disable an existing account
**Then** the account can no longer sign in
**And** the action requires confirmation naming the account being disabled.

**Given** an Editor or Sales user
**When** they attempt to open User Management by direct URL
**Then** access is denied safely
**And** no user list or account details are leaked.

### Story 1.5: Role Assignment and Permission Refresh Behavior

As an Admin,
I want to assign or update roles for internal users,
So that each person gets the right admin access for their responsibilities.

**Requirements covered:** FR-3, FR-34, FR-33 basic

**Acceptance Criteria:**

**Given** an authenticated Admin
**When** they open an internal user account
**Then** they can assign one of the supported roles: Admin, Editor or Sales
**And** the UI explains the access scope of the selected role.

**Given** an authenticated Admin
**When** they change a user's role and save
**Then** the updated role is persisted
**And** the account list and user detail show the new role.

**Given** a user's role has changed
**When** that user refreshes or starts their next session
**Then** navigation and route access reflect the new role
**And** forced logout is not required in MVP-1.

**Given** the last active Admin account would be downgraded or disabled
**When** Admin attempts the change
**Then** the system blocks the action
**And** shows a clear error explaining that at least one active Admin must remain.

**Given** a non-Admin user attempts to change roles through UI or direct action call
**When** the request is submitted
**Then** the request is denied server-side
**And** no role changes are persisted.

### Story 1.6: Admin UX Foundation and Shared Component Patterns

As a PSB admin user,
I want the admin workspace to use consistent visual tokens and interaction patterns,
So that every future admin surface feels predictable, accessible and efficient.

**Requirements covered:** UX-DR1, UX-DR2, UX-DR3, UX-DR4, UX-DR5, UX-DR6, UX-DR9, UX-DR18, UX-DR19, UX-DR20, UX-DR21, UX-DR25

**Acceptance Criteria:**

**Given** the admin app renders authenticated surfaces
**When** shared admin styles/components are loaded
**Then** they use the PSB Admin visual tokens for surfaces, ink colors, honey accent, semantic status colors, typography, spacing, radii and focus ring
**And** the admin does not use public landing-page hero patterns, decorative gradients or oversized marketing cards.

**Given** a page uses common admin controls
**When** buttons, status badges, form fields, table primitives, panels, modals or toasts render
**Then** they follow the shared component appearance and behavior patterns from `DESIGN.md` and `EXPERIENCE.md`
**And** every status badge includes a text label, not color alone.

**Given** a user navigates with keyboard
**When** they tab through sidebar, topbar, actions, form fields, tables and modal controls
**Then** focus order is logical, focus state is visible and interactive elements have accessible names
**And** touch targets meet the 44px minimum where relevant.

**Given** validation, permission, save or publish feedback is shown
**When** the UI displays messages
**Then** microcopy uses direct Vietnamese operational language
**And** field-level errors appear near their fields rather than only in a toast.

**Given** future admin stories add new screens
**When** they need common UI patterns
**Then** they can reuse the shared admin foundation instead of creating inconsistent one-off patterns
**And** no UI component imports server-only database logic.

## Epic 2: Publishable Site Settings, Media Minimum & Audit Foundation

Admin can update global site settings, attach minimal media references, save/publish important content safely, and trace changes through revision history.

### Story 2.1: Manage Company and Contact Settings

As an Admin,
I want to edit PSB company and contact settings from the admin,
So that shared public-site information no longer requires editing `src/config/site.ts`.

**Requirements covered:** FR-6, UX-DR9, UX-DR10, UX-DR14, UX-DR25

**Acceptance Criteria:**

**Given** an authenticated Admin
**When** they open Website Settings
**Then** they can view and edit company name, short name, slogan, description, hotline, email, address, working hours, online support hours and response commitment
**And** required fields are clearly marked.

**Given** an Admin submits valid settings
**When** they save the form
**Then** the settings are persisted through the settings service
**And** the saved values are shown when the page reloads.

**Given** required fields are missing or email/phone values are invalid
**When** Admin saves the form
**Then** field-level validation errors appear beside the relevant fields
**And** no invalid settings are persisted.

**Given** saving fails because of a transient server/database error
**When** the save action returns failure
**Then** the form preserves the user's dirty input
**And** shows a retryable error message.

**Given** an Editor or Sales user
**When** they attempt to edit Website Settings by route or direct action call
**Then** the request is denied server-side
**And** no settings are changed.

### Story 2.2: Manage Brand Links, Logo, Favicon and Default SEO

As an Admin,
I want to manage brand links, identity assets and default SEO settings,
So that PSB's public website identity can be updated safely from the admin.

**Requirements covered:** FR-7

**Acceptance Criteria:**

**Given** an authenticated Admin
**When** they open the brand and SEO section of Website Settings
**Then** they can edit Zalo URL, Facebook URL, logo reference, favicon reference, default SEO title and default meta description
**And** each field uses a persistent Vietnamese label and helper text where needed.

**Given** Admin enters invalid Zalo/Facebook URLs
**When** they save
**Then** URL field-level errors are shown
**And** invalid links are not persisted.

**Given** Admin selects or enters an unsupported logo/favicon reference
**When** they save
**Then** the form shows the allowed media format/size guidance
**And** preserves the attempted input for correction.

**Given** Admin saves valid brand and SEO settings
**When** the settings page reloads
**Then** the saved values are displayed
**And** public-safe readers can use the latest published version when rendering public pages.

**Given** an Editor or Sales user
**When** they attempt to mutate brand/SEO settings
**Then** the action is denied server-side
**And** the response does not expose hidden settings payloads.

### Story 2.3: Minimal Media URL and Asset Reference Handling

As an Admin or Editor,
I want to attach media by URL or minimal asset reference,
So that content can use images/files before the full Media Library exists.

**Requirements covered:** FR-28 minimal, FR-29 minimal, UX-DR28

**Acceptance Criteria:**

**Given** a settings/content form with a media field
**When** the user enters a valid media URL or supported asset reference
**Then** the media value can be saved with the parent entity
**And** the UI displays the value in a recognizable preview or reference summary.

**Given** the user enters an unsupported file type or over-limit media reference
**When** they save
**Then** the field shows allowed format and size guidance
**And** the attempted URL/reference remains in the form.

**Given** a saved media reference is used by a published setting/content entity
**When** the user views the editor later
**Then** the reference is visible and editable
**And** the system does not require uploading the same media again.

**Given** MVP-1 media handling is minimal
**When** the user opens media management
**Then** the UI communicates that full searchable library features are deferred
**And** active routes do not imply unavailable MVP-2 behavior.

**Given** a non-authorized role attempts to attach media to content
**When** the mutation is submitted
**Then** the server denies the mutation
**And** no media reference is persisted.

### Story 2.4: Draft, Preview and Publish Global Settings

As an Admin,
I want to save drafts, preview and publish global settings,
So that public shared information changes only when I explicitly publish it.

**Requirements covered:** FR-32, FR-6, FR-7, UX-DR11, UX-DR12, UX-DR13, UX-DR14

**Acceptance Criteria:**

**Given** Admin edits global settings
**When** they save draft
**Then** draft values are persisted for admin review
**And** the Public Website continues to use the previously published values.

**Given** draft settings exist
**When** Admin previews them
**Then** the preview uses draft data in an authenticated admin context
**And** the preview does not expose draft values to unauthenticated public visitors.

**Given** required publish fields are missing or invalid
**When** Admin attempts to publish
**Then** publish is blocked with a checklist of missing/invalid fields
**And** the checklist links or points back to the relevant fields.

**Given** draft settings pass validation
**When** Admin publishes
**Then** the published settings become the source for public rendering
**And** a published timestamp and editor identity are recorded.

**Given** publish fails due to a transient error
**When** the action returns failure
**Then** the draft remains intact
**And** the user can retry without retyping fields.

### Story 2.5: Read-Only Revision History Foundation

As an Admin or content-authorized Editor,
I want to view revision history for important content entities,
So that PSB can trace who changed what and when.

**Requirements covered:** FR-30, UX-DR27

**Acceptance Criteria:**

**Given** a supported entity is saved or published
**When** the write service commits the change
**Then** a revision record is created with entity type, entity id, author, timestamp, previous snapshot and new snapshot
**And** the UI does not create revision records manually.

**Given** an authenticated Admin
**When** they open Revision History
**Then** they can view revisions for Global Settings, Page Content, Service Package, Comparison Table, Sample Website and Knowledge Article
**And** revisions can be filtered by entity type and recent activity.

**Given** an authenticated Editor
**When** they open Revision History
**Then** they can view revisions allowed by their content scope
**And** Lead/user-management data is not exposed.

**Given** MVP-1 revision history is read-only
**When** a user views a revision
**Then** the screen communicates that restore/diff UI is deferred
**And** no restore action is shown.

**Given** an unauthenticated or unauthorized visitor
**When** they request revision data directly
**Then** access is denied
**And** no snapshot data is leaked.

## Epic 3: Fixed Public Page Content Management

Admin and Editor can manage the 6 fixed public pages, edit SEO/hero/sections, preview draft content and publish updates without changing code.

### Story 3.1: Public Page Content List and Status

As an Admin or Editor,
I want to see the 6 fixed public pages and their content status,
So that I can choose which page to update without touching code.

**Requirements covered:** FR-8

**Acceptance Criteria:**

**Given** an authenticated Admin or Editor
**When** they open Page Content Management
**Then** they see exactly the 6 fixed pages: Trang chủ, Giải pháp, Website mẫu, Kiến thức, Giới thiệu and Liên hệ
**And** each row shows status, last updated time and last editor when available.

**Given** the 6 fixed pages exist
**When** a user opens the list
**Then** no delete action is available for these default pages
**And** disabled or archived states are represented only where the PRD allows content visibility changes.

**Given** an authenticated Sales user
**When** they attempt to open Page Content Management
**Then** access is denied safely
**And** draft page content is not leaked.

**Given** a user selects a page row
**When** they activate it
**Then** they are routed to that page's editor
**And** the route uses a stable page slug or id.

**Given** no page content has been migrated yet
**When** the page list loads
**Then** seed/default records are available or a clear setup state appears
**And** the UI does not crash.

### Story 3.2: SEO and Hero Editor for Fixed Pages

As an Admin or Editor,
I want to edit SEO and hero fields for a public page,
So that each public page can be kept accurate and search-ready.

**Requirements covered:** FR-9, UX-DR10

**Acceptance Criteria:**

**Given** a content-authorized user opens a page editor
**When** the editor loads
**Then** it shows fields for SEO title, meta description, hero eyebrow, hero title, hero description, primary CTA, secondary CTA and hero media reference
**And** fields are grouped by user intent rather than database schema.

**Given** the user enters valid SEO and hero values
**When** they save draft
**Then** the values are persisted for that page
**And** the form shows saved/dirty state accurately.

**Given** SEO title/meta description exceed recommended limits
**When** the user edits those fields
**Then** the UI shows helpful guidance or warnings
**And** hard validation is applied only where required by product rules.

**Given** a CTA uses an invalid internal route or external URL
**When** the user saves or publishes
**Then** the relevant CTA field shows a validation error
**And** invalid CTA values are not published.

**Given** a save fails
**When** the action returns an error
**Then** all unsaved input remains visible
**And** the user sees a retryable error.

### Story 3.3: Fixed Section Editor and Section Visibility

As an Admin or Editor,
I want to edit fixed-template page sections,
So that PSB can update page content without a risky free-form page builder.

**Requirements covered:** FR-10, UX-DR24

**Acceptance Criteria:**

**Given** a page has a fixed section schema
**When** the user opens the section editor
**Then** only sections and fields allowed by that page schema are editable
**And** internal database names are not used as user-facing section labels.

**Given** a section supports visibility toggling
**When** the user disables the section
**Then** the section no longer appears in published public rendering after publish
**And** the saved section data remains available in admin.

**Given** the user attempts to disable a conversion-critical section such as contact form, pricing or final CTA
**When** they toggle it off
**Then** the UI shows a clear warning explaining the impact
**And** the user must intentionally confirm where appropriate.

**Given** a section has repeatable items
**When** the user reorders items
**Then** ordering uses numeric/up-down controls or another non-drag primary control
**And** the order persists after save.

**Given** required section fields are missing
**When** the user attempts to publish the page
**Then** publish is blocked with field-level errors and a publish checklist.

### Story 3.4: Auth-Protected Page Draft Preview

As an Admin or Editor,
I want to preview draft page content before publishing,
So that I can verify the public experience without affecting live pages.

**Requirements covered:** FR-11, UX-DR11

**Acceptance Criteria:**

**Given** a page has unsent or saved draft changes
**When** the user opens preview
**Then** the preview renders draft content in an authenticated admin-only context
**And** the live public route remains unchanged.

**Given** the preview supports viewport checks
**When** the user toggles desktop/mobile preview
**Then** the preview layout updates enough to check content fit
**And** the toggle is keyboard-operable and labeled.

**Given** an unauthenticated visitor requests a draft preview URL
**When** the request is made
**Then** the visitor is redirected or denied
**And** draft content is not rendered.

**Given** the draft references unpublished or invalid media
**When** preview renders
**Then** the preview displays a clear missing/invalid media state
**And** the editor can return to the relevant field.

**Given** the user returns from preview to editing
**When** the editor opens
**Then** draft state and unsaved indicators remain understandable
**And** no data is lost because of preview.

### Story 3.5: Publish Fixed Page Content to Public Site

As an Admin or Editor,
I want to publish validated fixed page content,
So that the Public Website reflects approved page updates.

**Requirements covered:** FR-8, FR-9, FR-10, FR-11, FR-32, UX-DR12, UX-DR13

**Acceptance Criteria:**

**Given** a page draft passes validation
**When** the user publishes
**Then** the public page reads the newly published content
**And** draft-only fields are not exposed separately.

**Given** a page draft has missing hero title, hero description or primary CTA
**When** the user attempts to publish
**Then** publish is blocked
**And** the blocker identifies the missing fields and affected page.

**Given** a page is published
**When** the write completes
**Then** a revision record is created with before/after snapshots
**And** the page row shows updated status, timestamp and editor.

**Given** a public visitor opens a page
**When** the page renders
**Then** it uses only published content
**And** hidden/disabled sections are not rendered.

**Given** publishing fails
**When** the action returns a retryable error
**Then** the draft remains intact
**And** the user can retry publish without re-entering data.

## Epic 4: Commercial Offer & Sample Website Management

PSB can keep sales-facing offers current by managing service packages, comparison tables and sample websites that appear on public pages.

### Story 4.1: Service Package Management

As an Admin or Editor,
I want to create and manage service packages,
So that PSB can update offers and pricing without code changes.

**Requirements covered:** FR-12

**Acceptance Criteria:**

**Given** a content-authorized user opens Service Package Management
**When** the list loads
**Then** they can view packages with name, price, target audience, featured status, visibility and display order
**And** Sales users cannot access the surface.

**Given** the user creates or edits a package with valid fields
**When** they save draft
**Then** the package is persisted with name, price, target audience, description, features, featured status and CTA
**And** the list reflects the changes.

**Given** the package is missing name or price
**When** the user attempts to publish
**Then** publish is blocked
**And** field-level errors identify the missing fields.

**Given** the user hides or archives a package
**When** the action is confirmed
**Then** the package no longer appears on public package blocks after publish
**And** it remains available in admin filters where appropriate.

**Given** the user changes package order
**When** they save
**Then** admin order and public order match after publish.

### Story 4.2: Comparison Table Management

As an Admin or Editor,
I want to manage comparison table rows and package columns,
So that visitors can compare PSB offers accurately.

**Requirements covered:** FR-13

**Acceptance Criteria:**

**Given** a content-authorized user opens Comparison Table Management
**When** the page loads
**Then** they can view comparison rows and selected Service Packages for each table
**And** each row has clear labels and editable values.

**Given** the user adds, edits or removes a comparison row
**When** they save draft
**Then** the table draft is persisted
**And** the public table remains unchanged until publish.

**Given** the user selects which Service Packages appear in a table
**When** they save
**Then** the selected package columns are stored
**And** hidden/archived packages cannot be accidentally published without warning.

**Given** a comparison table is rendered in preview
**When** the user checks mobile layout
**Then** the table uses a responsive layout that remains readable
**And** no horizontal overflow breaks the viewport unexpectedly.

**Given** the table draft is published
**When** the write completes
**Then** revision history records the before/after table state
**And** public pages using the table show the published data.

### Story 4.3: Sample Website CRUD and Media References

As an Admin or Editor,
I want to create and edit sample website entries,
So that PSB can show relevant examples by industry.

**Requirements covered:** FR-14, UX-DR16

**Acceptance Criteria:**

**Given** a content-authorized user opens Sample Website Management
**When** they create a sample
**Then** they can enter name, industry, starting price, short description, thumbnail reference, desktop/mobile image references, demo link, quote CTA and status
**And** required fields are clearly marked.

**Given** the user submits a valid sample draft
**When** they save
**Then** the sample is persisted
**And** appears in the admin list with draft/hidden/published status.

**Given** the demo link or media reference is invalid
**When** the user saves or publishes
**Then** the relevant field shows a validation error
**And** invalid data is not published.

**Given** the user soft-deletes or archives a sample
**When** the action is confirmed
**Then** the sample is removed from public display after publish
**And** the record remains traceable in admin.

**Given** a Sales user attempts to mutate samples
**When** the action is submitted
**Then** the server denies the mutation
**And** no sample data changes.

### Story 4.4: Sample Website Ordering and Industry Filters

As an Admin or Editor,
I want to order and filter sample websites by industry,
So that visitors see the most relevant examples first.

**Requirements covered:** FR-15, UX-DR7, UX-DR8, UX-DR17, UX-DR26

**Acceptance Criteria:**

**Given** sample websites exist
**When** the user opens the admin list
**Then** they can filter by industry and status
**And** the filter state does not erase current search text unexpectedly.

**Given** the user changes display order
**When** they save
**Then** the order persists
**And** the public Website mẫu page uses the same published order.

**Given** no samples match a filter
**When** the filter is applied
**Then** the list shows a clear no-match empty state
**And** offers reset where appropriate.

**Given** an industry has no published samples
**When** public filtering is used
**Then** the public UI avoids broken empty groups
**And** no hidden draft samples are exposed.

**Given** the sample list exceeds one page
**When** the admin list renders
**Then** it paginates consistently with the 25 item/page pattern
**And** filtering remains responsive for MVP data volumes.

### Story 4.5: Publish Commercial Content to Public Surfaces

As an Admin or Editor,
I want to publish package, comparison and sample changes together or individually as supported,
So that public sales content changes are deliberate and traceable.

**Requirements covered:** FR-12, FR-13, FR-14, FR-15, FR-30, FR-32, UX-DR12, UX-DR13, UX-DR29

**Acceptance Criteria:**

**Given** a commercial content draft passes validation
**When** the user publishes it
**Then** affected public pages render the published package/comparison/sample data
**And** draft data remains hidden from public visitors.

**Given** required package, table or sample fields are missing
**When** the user attempts to publish
**Then** publish is blocked with a checklist of missing fields
**And** the checklist identifies the affected public surface.

**Given** commercial content is published
**When** the write completes
**Then** a revision record is created for the changed entity
**And** the list/detail screen shows published timestamp and editor.

**Given** a public visitor opens pricing or sample sections
**When** the page renders
**Then** hidden/archived items do not appear
**And** responsive layout remains usable on mobile.

**Given** publish fails
**When** the action returns failure
**Then** draft data remains intact
**And** the user can retry.

## Epic 5: Knowledge Content Management

Editor and Admin can manage SEO content through articles, categories, featured posts, preview and publish workflows for the Knowledge page.

### Story 5.1: Knowledge Category Management

As an Admin or Editor,
I want to manage knowledge article categories,
So that articles can be organized for readers and editors.

**Requirements covered:** FR-17

**Acceptance Criteria:**

**Given** a content-authorized user opens category management
**When** they create or edit a category
**Then** they can save category name, slug/status where applicable and visibility
**And** the category appears in article editor category selection.

**Given** the category slug or name duplicates an existing category where uniqueness is required
**When** the user saves
**Then** field-level validation blocks the duplicate
**And** no duplicate category is created.

**Given** a category has published articles
**When** the user attempts to delete it
**Then** deletion is blocked unless articles are moved first
**And** the UI explains the required action.

**Given** a category is hidden
**When** public knowledge pages render
**Then** hidden categories are not presented as active filters
**And** draft article data is not exposed.

**Given** a Sales user attempts to manage categories
**When** the request is submitted
**Then** access is denied server-side
**And** no category changes are persisted.

### Story 5.2: Knowledge Article Draft Editor

As an Admin or Editor,
I want to create and edit knowledge article drafts,
So that PSB can prepare SEO content before publishing.

**Requirements covered:** FR-16, UX-DR10, UX-DR14

**Acceptance Criteria:**

**Given** a content-authorized user creates an article
**When** they fill title, slug, category, excerpt, content, featured image reference, SEO title and meta description
**Then** they can save the article as draft
**And** the article appears in the admin list with draft status.

**Given** the slug already exists
**When** the user saves
**Then** a field-level slug error appears
**And** no duplicate slug is persisted.

**Given** required article fields are missing
**When** the user saves or attempts to publish
**Then** field-level errors identify missing fields
**And** the user's dirty input is preserved.

**Given** the user edits long article content
**When** they navigate away while dirty
**Then** the system confirms before leaving
**And** avoids silent loss of unsaved work.

**Given** saving fails
**When** the action returns a transient error
**Then** the editor keeps all current inputs
**And** shows a retryable message.

### Story 5.3: Article Preview and Publishing

As an Admin or Editor,
I want to preview and publish knowledge articles,
So that new content appears publicly only after validation.

**Requirements covered:** FR-16, FR-30, FR-32, UX-DR11, UX-DR12, UX-DR13, UX-DR29

**Acceptance Criteria:**

**Given** an article draft exists
**When** the user opens preview
**Then** the preview renders draft article data in an authenticated context
**And** the public article route remains unchanged.

**Given** the article draft passes validation
**When** the user publishes
**Then** the article becomes publicly visible according to its status and publish date
**And** public Knowledge pages can include it.

**Given** category, slug or required SEO/content fields are invalid
**When** the user attempts to publish
**Then** publish is blocked
**And** the blocker identifies the fields to fix.

**Given** an article is published
**When** the write completes
**Then** revision history records the before/after article state
**And** the admin list shows status "Công khai" with timestamp/editor.

**Given** a public visitor opens a draft or hidden article URL
**When** the page resolves
**Then** draft/hidden content is not shown
**And** the response is safe for public users.

### Story 5.4: Featured Article Selection

As an Admin or Editor,
I want to mark up to 3 knowledge articles as featured,
So that the Knowledge page highlights PSB's most important content.

**Requirements covered:** FR-18

**Acceptance Criteria:**

**Given** published articles exist
**When** the user marks an article as featured
**Then** it appears in the featured article set
**And** the public Knowledge page can render it after publish.

**Given** 3 articles are already featured
**When** the user attempts to feature a fourth article
**Then** the system blocks the action or requires unfeaturing another article first
**And** explains the maximum of 3 featured articles.

**Given** a featured article is hidden or archived
**When** the change is saved/published
**Then** the article is removed from public featured display
**And** the admin state remains understandable.

**Given** featured ordering is supported
**When** the user changes the featured order
**Then** the order persists
**And** the public featured list follows the published order.

**Given** a Sales user attempts to change featured articles
**When** the request is submitted
**Then** the server denies the action
**And** featured state remains unchanged.

### Story 5.5: Knowledge List, Filters and Public Rendering

As an Admin or Editor,
I want to manage article lists and verify public rendering,
So that knowledge content stays searchable and operationally clear.

**Requirements covered:** FR-16, FR-17, FR-18, UX-DR7, UX-DR8, UX-DR26

**Acceptance Criteria:**

**Given** many articles exist
**When** the admin list renders
**Then** it supports search/filter by status/category where useful
**And** it paginates at 25 items per page.

**Given** no articles match the current filters
**When** the list renders
**Then** it shows a clear no-match state
**And** keeps filters visible with reset available.

**Given** a public visitor opens the Knowledge page
**When** the page renders
**Then** only published articles and active categories are shown
**And** featured articles respect the maximum and ordering rules.

**Given** article/category data changes
**When** public rendering uses the published read path
**Then** draft data is excluded
**And** archived/hidden articles are not listed.

**Given** the admin list or public list has zero items
**When** the surface renders
**Then** it shows a useful empty state
**And** it does not appear broken.

## Epic 6: Lead Management & Sales Follow-Up

Sales and Admin can process inbound leads through list filtering, detail review, status changes and notes while keeping lead data private from other roles.

### Story 6.1: Lead List with Filters

As a Sales user or Admin,
I want to view and filter inbound leads,
So that I can find the leads that need attention.

**Requirements covered:** FR-21, UX-DR7, UX-DR8, UX-DR26

**Acceptance Criteria:**

**Given** an authenticated Sales user or Admin
**When** they open Lead Management
**Then** they see a paginated lead list with name, phone, email when available, source, status and created time
**And** the list defaults to a useful recent or new-lead ordering.

**Given** leads exist
**When** the user filters by status, source, field, budget or created time
**Then** the list updates to matching leads
**And** search/filter state remains visible.

**Given** no leads match the filters
**When** the list renders
**Then** it shows "Không có lead phù hợp bộ lọc" or equivalent direct Vietnamese copy
**And** provides a reset action.

**Given** an Editor attempts to open Lead Management
**When** the route or query is requested
**Then** access is denied
**And** no lead data is rendered or returned.

**Given** the lead list exceeds 25 items
**When** the list renders
**Then** pagination is shown
**And** filter response remains within the MVP performance target for expected data volume.

### Story 6.2: Lead Detail and Original Submission Data

As a Sales user or Admin,
I want to open a lead detail view,
So that I can understand the customer's submitted needs before follow-up.

**Requirements covered:** FR-22

**Acceptance Criteria:**

**Given** a Sales user or Admin opens a lead row
**When** the detail loads
**Then** it shows original form data, contact info, source, interested needs, budget and submitted goals where available
**And** no original submission data is lost or overwritten by later notes/status changes.

**Given** the lead has notes or status history
**When** the detail renders
**Then** notes and history are visible in chronological or clearly ordered sections
**And** each entry shows author/time metadata.

**Given** the lead id does not exist
**When** the detail route is opened
**Then** the user sees a safe not-found state
**And** no unrelated lead data is displayed.

**Given** an unauthorized role or unauthenticated visitor requests lead detail
**When** the request is made
**Then** access is denied
**And** the response does not confirm sensitive lead details.

**Given** the detail is viewed on tablet/mobile support surfaces
**When** the layout renders
**Then** critical contact/status information remains usable
**And** complex nonessential authoring UI can be simplified.

### Story 6.3: Lead Status Updates and History

As a Sales user or Admin,
I want to update lead status,
So that PSB can track follow-up progress.

**Requirements covered:** FR-23

**Acceptance Criteria:**

**Given** a Sales user or Admin opens a lead detail
**When** they change status to `new`, `contacted`, `consulting`, `won` or `unqualified`
**Then** the lead status is updated
**And** the displayed Vietnamese label matches the canonical value.

**Given** a status change succeeds
**When** the write completes
**Then** a status history entry is recorded with previous status, new status, author and timestamp
**And** the lead list reflects the new status.

**Given** a status change fails
**When** the action returns an error
**Then** the UI does not show the new status as committed
**And** the user can retry.

**Given** an invalid status is submitted by direct action call
**When** the server validates the request
**Then** the mutation is rejected
**And** no status history entry is created.

**Given** a lead moves out of the "new" queue
**When** dashboard or lead filters refresh
**Then** new/waiting metrics update consistently
**And** the lead no longer appears in the old filtered queue.

### Story 6.4: Lead Notes

As a Sales user or Admin,
I want to add and manage notes on a lead,
So that follow-up context is preserved for the team.

**Requirements covered:** FR-24

**Acceptance Criteria:**

**Given** a Sales user or Admin opens lead detail
**When** they add a non-empty note
**Then** the note is saved with author and created timestamp
**And** it appears in the lead note history.

**Given** the note body is empty or invalid
**When** the user saves
**Then** field-level validation blocks the save
**And** the typed content remains in the form.

**Given** a Sales user created a note
**When** they edit their own note if MVP-1 edit is implemented
**Then** the edit is allowed
**And** updated metadata is recorded where supported.

**Given** a Sales user attempts to edit another user's note
**When** the action is submitted
**Then** the server denies the edit
**And** the original note remains unchanged.

**Given** an Admin edits any lead note
**When** the action succeeds
**Then** the note is updated
**And** authorship/history remains clear enough for audit.

### Story 6.5: Lead Privacy and Sales-Focused Mobile Support

As PSB,
I want lead data access and urgent lead workflows to be tightly scoped,
So that sensitive customer information stays private while Sales can act quickly.

**Requirements covered:** FR-21, FR-22, FR-23, FR-24, UX-DR17, UX-DR22, UX-DR23, UX-DR25, UX-DR29

**Acceptance Criteria:**

**Given** any Lead query, detail or mutation path
**When** the request is made
**Then** the server verifies Admin or Sales role
**And** Editor/unauthenticated users receive no lead payload.

**Given** a Sales user opens admin on a mobile viewport
**When** they view lead list/detail
**Then** they can see essential contact/status information and update lead status
**And** the UI avoids hover-only controls.

**Given** a lead action succeeds
**When** feedback is shown
**Then** microcopy is direct Vietnamese operational copy such as "Lead đã chuyển sang Đang tư vấn"
**And** status is communicated with text, not color alone.

**Given** a network/server failure occurs during lead update
**When** the action fails
**Then** the view preserves the attempted note/status context
**And** the user can retry.

**Given** a lead metric on dashboard is activated
**When** Sales opens the filtered lead list
**Then** the filter reflects the metric selected
**And** no unrelated content admin actions are exposed.

## Epic 7: Deferred Growth CMS & Recovery Extensions

When PSB promotes MVP-2 scope, the admin expands into lead magnets, FAQ/team/timeline management, full media library, revision restore/diff and detailed user management.

### Story 7.1: Free Resource Management

As an Admin or Editor,
I want to manage downloadable free resources,
So that PSB can publish lead magnets when MVP-2 is promoted.

**Requirements covered:** FR-19

**Acceptance Criteria:**

**Given** MVP-2 Free Resource scope is enabled
**When** Admin or Editor opens Free Resource Management
**Then** they can create, edit and hide resources with name, description, file reference and display status
**And** the surface is not active in MVP-1 unless explicitly promoted.

**Given** the user attaches an unsupported file
**When** they save
**Then** validation blocks the file
**And** allowed file type/size guidance is shown.

**Given** a resource is hidden
**When** public/resource surfaces render
**Then** the resource is not shown publicly
**And** it remains manageable in admin.

**Given** an unauthorized role attempts to manage resources
**When** the action is submitted
**Then** the server denies the request
**And** no resource changes are persisted.

**Given** a resource is saved or published
**When** revision support is enabled for resources
**Then** changes are traceable according to the revision pattern.

### Story 7.2: Free Resource Lead Form Configuration

As an Admin or Editor,
I want to attach a lead form to a free resource,
So that downloads can generate trackable leads.

**Requirements covered:** FR-20

**Acceptance Criteria:**

**Given** a Free Resource exists
**When** the user configures its lead form
**Then** they can select or configure the supported lead form schema
**And** required lead fields are visible.

**Given** a visitor submits a Free Resource lead form
**When** the form succeeds
**Then** a Lead is created with source pointing to the resource
**And** the lead appears in Lead Management with the correct source.

**Given** form configuration is incomplete
**When** the user attempts to publish the resource form
**Then** publish is blocked
**And** missing configuration is shown clearly.

**Given** lead notification/export remains deferred
**When** resource leads are created
**Then** Dashboard and Lead list remain the primary processing surfaces
**And** no unscoped notification integration is introduced.

**Given** a Sales user views leads from resources
**When** they filter by source
**Then** resource-origin leads can be found without exposing resource management controls.

### Story 7.3: FAQ Management

As an Admin or Editor,
I want to manage reusable FAQ entries,
So that common questions can be placed across public pages.

**Requirements covered:** FR-25

**Acceptance Criteria:**

**Given** MVP-2 FAQ scope is enabled
**When** the user creates or edits an FAQ
**Then** they can manage question, answer, display order, visibility and page placement
**And** one FAQ can be assigned to one or multiple pages.

**Given** required question or answer text is missing
**When** the user saves or publishes
**Then** field-level validation blocks the change
**And** the user's text remains in the form.

**Given** an FAQ is hidden
**When** public pages render
**Then** the FAQ is not shown
**And** published page layouts remain valid.

**Given** FAQ order is changed
**When** the user saves/publishes
**Then** public display follows the configured order
**And** ordering uses a non-drag primary control where appropriate.

**Given** MVP-1 is still the active release
**When** navigation renders
**Then** FAQ management is hidden or clearly disabled as MVP-2
**And** no dead-end active route is shown.

### Story 7.4: Team and Timeline Management

As an Admin or Editor,
I want to manage team members and timeline milestones,
So that PSB can update company storytelling content without code changes.

**Requirements covered:** FR-26, FR-27

**Acceptance Criteria:**

**Given** MVP-2 Team scope is enabled
**When** the user creates or edits a team member
**Then** they can manage name, role/title, image reference, expertise, short description, visibility and order
**And** invalid media references are rejected with field-level guidance.

**Given** MVP-2 Timeline scope is enabled
**When** the user creates or edits a milestone
**Then** they can manage year/date, title, description, visibility and manual order
**And** public timeline rendering follows the published order.

**Given** team/timeline content is hidden
**When** public About page renders
**Then** hidden entries are not shown
**And** the page remains visually coherent.

**Given** required fields are missing
**When** the user attempts to publish
**Then** publish is blocked with a clear checklist
**And** draft data remains intact.

**Given** MVP-1 is active
**When** admin navigation renders
**Then** Team/Timeline management is hidden or disabled as deferred
**And** no MVP-1 story depends on it.

### Story 7.5: Full Media Library and Picker

As an Admin or Editor,
I want a full searchable Media Library and picker,
So that media assets can be reused safely across content.

**Requirements covered:** FR-28 full, FR-29 full, UX-DR28

**Acceptance Criteria:**

**Given** full Media Library scope is enabled
**When** the user uploads a supported asset
**Then** the asset is stored with name, file type, size, alt text, upload date and uploader
**And** unsupported files are blocked according to whitelist/limits.

**Given** media assets exist
**When** the user searches or filters the library
**Then** matching assets are shown with pagination
**And** no-match state offers reset.

**Given** an editor opens a media field in Page Content, Knowledge Article, Sample Website or Team
**When** they use the picker
**Then** they can select an existing media asset
**And** the selected asset reference is saved to the parent entity.

**Given** an asset is referenced by published content
**When** the user attempts to delete it
**Then** hard deletion is blocked
**And** the UI explains where it is used when available.

**Given** an asset is unreferenced
**When** Admin or Editor deletes it within allowed rules
**Then** it is removed safely
**And** no parent content references are broken.

### Story 7.6: Revision Restore and Diff

As an Admin,
I want to compare and restore previous revisions,
So that PSB can recover from incorrect edits faster.

**Requirements covered:** FR-31, FR-30, UX-DR27, UX-DR29

**Acceptance Criteria:**

**Given** revision restore scope is enabled
**When** Admin opens a revision
**Then** they can view before/after differences in a readable format
**And** the UI identifies entity type, entity name, author and timestamp.

**Given** Admin chooses to restore a revision
**When** they confirm the restore action
**Then** the selected revision's content is applied as a new current draft or published state according to product rules
**And** a new revision record is created for the restore action.

**Given** an Editor opens revision history
**When** restore is available only to Admin
**Then** Editor can view allowed history but cannot restore
**And** server-side authorization enforces the restriction.

**Given** restore would conflict with deleted/missing related entities
**When** Admin attempts restore
**Then** the system blocks or warns clearly
**And** no partial restore corrupts content.

**Given** MVP-1 remains active
**When** users view revisions
**Then** restore/diff actions remain absent or disabled as MVP-2
**And** read-only tracing still works.

### Story 7.7: Detailed User Management and User Audit

As an Admin,
I want detailed user management and user activity audit,
So that PSB can govern internal access as the team grows.

**Requirements covered:** FR-33 full, FR-34

**Acceptance Criteria:**

**Given** detailed user management scope is enabled
**When** Admin opens a user detail
**Then** they can edit supported profile fields, role, status and advanced account metadata
**And** changes are validated before save.

**Given** Admin changes a user's status or role
**When** the write succeeds
**Then** a user audit entry records actor, target user, change type and timestamp
**And** the audit is visible to authorized Admin users.

**Given** Admin attempts to remove or downgrade the last active Admin
**When** the action is submitted
**Then** the system blocks the action
**And** explains that one active Admin must remain.

**Given** an Editor or Sales user attempts to access detailed user management
**When** they request the page or action directly
**Then** access is denied server-side
**And** no account/audit data is leaked.

**Given** MVP-1 basic user management is the current release
**When** the detailed user management route would appear
**Then** it remains hidden or clearly deferred
**And** MVP-1 account creation/disable/role assignment continues to work independently.
