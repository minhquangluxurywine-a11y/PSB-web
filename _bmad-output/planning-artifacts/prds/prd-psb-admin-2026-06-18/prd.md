---
title: Website quản trị PSB
status: draft
created: 2026-06-18
updated: 2026-06-18
---

# PRD: Website quản trị PSB

## 0. Document Purpose

PRD này dành cho chủ dự án PSB, UX designer, architect và đội phát triển dùng để xây dựng website quản trị giúp quản lý toàn bộ nội dung website PSB. Tài liệu tập trung vào năng lực sản phẩm, màn hình, luồng vận hành, yêu cầu chức năng và phạm vi MVP; các quyết định kỹ thuật như database, auth provider, storage và deployment được ghi ở `addendum.md`. Các giả định chưa được xác nhận được gắn theo dạng `ASSUMPTION: nội dung giả định` và gom lại ở cuối tài liệu.

## 1. Vision

Website quản trị PSB là một hệ thống CMS nội bộ kết hợp quản lý lead, giúp đội PSB chỉnh sửa nội dung website giới thiệu dịch vụ mà không cần sửa code. Người quản trị có thể cập nhật thông tin công ty, nội dung từng trang, gói dịch vụ, bảng giá, website mẫu, bài viết kiến thức, FAQ, đội ngũ, tài liệu miễn phí và lead tư vấn từ một giao diện thống nhất.

Sản phẩm quan trọng vì website PSB sẽ thay đổi liên tục: bảng giá cần cập nhật, mẫu website cần bổ sung, bài viết SEO cần xuất bản đều, lead cần được theo dõi sau khi khách gửi form. Nếu mọi thay đổi đều phải sửa code, PSB sẽ chậm thử nghiệm thông điệp và khó vận hành lâu dài.

Mục tiêu v1 được chia thành hai lát cắt để tránh phình scope. **MVP-1 committed** tập trung vào các năng lực vận hành tạo giá trị sớm nhất: đăng nhập, Dashboard, Cài đặt website, Quản lý trang, Gói dịch vụ & Bảng giá, Website mẫu, Kiến thức và Lead tư vấn. **MVP-2 deferred** mở rộng sang Tài liệu miễn phí, Media Library đầy đủ, FAQ/Đội ngũ/Timeline nâng cao, phân quyền chi tiết và Revision restore. `[ASSUMPTION: PSB chấp nhận xây MVP-1 trước, chưa yêu cầu toàn bộ 13 màn hình hoàn chỉnh trong bản triển khai đầu tiên.]`

## 2. Target User

### 2.1 Jobs To Be Done

- Là Founder/Admin, tôi muốn sửa nội dung website PSB nhanh mà không phụ thuộc lập trình viên.
- Là người phụ trách nội dung, tôi muốn tạo bài viết, chuyên mục, tài liệu miễn phí và chỉnh SEO để triển khai kế hoạch content.
- Là người phụ trách sales, tôi muốn xem lead mới, cập nhật trạng thái tư vấn và ghi chú để không bỏ sót khách hàng.
- Là người quản trị hệ thống, tôi muốn phân quyền và xem lịch sử chỉnh sửa để giảm rủi ro sửa nhầm nội dung quan trọng.

### 2.2 Non-Users (v1)

- Khách truy cập website PSB công khai.
- Cộng tác viên bên ngoài chưa được cấp tài khoản.
- Khách hàng của PSB tự đăng nhập để quản lý dự án riêng.

### 2.3 Key User Journeys

- **UJ-1. Quang cập nhật bảng giá trước khi chạy chiến dịch.**
  - **Persona + context:** Quang là Founder PSB, chuẩn bị gửi website cho nhóm khách mới.
  - **Entry state:** Đã đăng nhập admin trên desktop.
  - **Path:** Quang mở Dashboard, vào Gói dịch vụ & Bảng giá, sửa giá Professional, cập nhật danh sách tính năng, xem preview trang Giải pháp, rồi bấm xuất bản.
  - **Climax:** Website công khai hiển thị đúng bảng giá mới và admin ghi lại lịch sử thay đổi.
  - **Resolution:** Quang có thể gửi link website cho khách mà không cần deploy code.
  - **Edge case:** Nếu thay đổi chưa đủ thông tin bắt buộc, hệ thống không cho xuất bản và chỉ rõ field thiếu.

- **UJ-2. Mai xuất bản bài kiến thức mới.**
  - **Persona + context:** Mai là editor nội dung, đang triển khai kế hoạch SEO cho PSB.
  - **Entry state:** Đã đăng nhập với quyền Editor.
  - **Path:** Editor vào Bài viết kiến thức, tạo bài mới, chọn chuyên mục, nhập tiêu đề, excerpt, nội dung, ảnh đại diện, SEO title/meta description, xem preview, lưu nháp hoặc xuất bản.
  - **Climax:** Bài viết xuất hiện trong danh sách bài và có thể được đánh dấu nổi bật.
  - **Resolution:** Trang Kiến thức cập nhật mà không ảnh hưởng các trang khác.

- **UJ-3. Huy xử lý lead tư vấn mới.**
  - **Persona + context:** Huy là nhân sự sales, mở admin mỗi sáng để kiểm tra khách mới gửi form.
  - **Entry state:** Đã đăng nhập với quyền Sales.
  - **Path:** Sales vào Lead tư vấn, lọc trạng thái "Mới", mở chi tiết lead, gọi khách, thêm ghi chú, đổi trạng thái sang "Đã liên hệ" hoặc "Đang tư vấn".
  - **Climax:** Lead không còn nằm trong hàng chờ mới và có lịch sử chăm sóc.
  - **Resolution:** Đội PSB biết khách nào cần follow-up tiếp.

- **UJ-4. Quang truy vết nội dung sửa nhầm và khôi phục ở MVP-2.**
  - **Persona + context:** Quang phát hiện một section trên Trang chủ bị sửa sai.
  - **Entry state:** Đã đăng nhập với quyền Admin.
  - **Path:** Trong MVP-1, Admin mở Lịch sử chỉnh sửa, lọc theo Trang chủ, xem bản trước/sau và xác định nội dung cần sửa lại thủ công. Khi FR-31 được đưa vào MVP-2, Admin chọn phiên bản ổn định và khôi phục trực tiếp.
  - **Climax:** MVP-1 giúp truy vết chính xác thay đổi sai; MVP-2 phục hồi nội dung đúng và ghi log ai khôi phục, lúc nào.
  - **Resolution:** Rủi ro vận hành giảm khi nhiều người cùng quản trị nội dung.

## 3. Glossary

- **Admin Website** — Giao diện quản trị nội bộ để quản lý nội dung và lead của website PSB.
- **Public Website** — Website PSB công khai dành cho khách hàng.
- **Global Settings** — Nhóm dữ liệu dùng chung toàn site như tên công ty, hotline, email, địa chỉ, giờ làm việc, CTA mặc định.
- **Page Content** — Nội dung riêng của từng trang công khai, gồm hero, section, CTA, SEO metadata.
- **Section** — Khối nội dung trong một trang, có thể bật/tắt, sắp xếp, chỉnh nội dung và media.
- **Service Package** — Gói dịch vụ PSB như Starter, Professional, Authority, Elite.
- **Comparison Table** — Bảng so sánh gói dịch vụ hoặc bảng so sánh nhanh.
- **Sample Website** — Mẫu website theo ngành nghề được hiển thị trên trang Website mẫu.
- **Knowledge Article** — Bài viết thuộc trang Kiến thức.
- **Lead** — Thông tin khách hàng để lại qua form tư vấn hoặc form tải tài liệu.
- **Free Resource** — Tài liệu miễn phí dùng để thu lead.
- **Media Asset** — Ảnh, file hoặc tài liệu được upload và dùng trong nội dung.
- **Revision** — Một phiên bản thay đổi nội dung có thể xem lại hoặc khôi phục.

## 4. Information Architecture and Screens

### 4.1 Primary Navigation

Navigation dưới đây mô tả full product. Trong MVP-1, các nhóm `[MVP-2]` có thể ẩn hoặc hiển thị disabled tùy UX decision.

- Dashboard
- Cài đặt website
- Quản lý trang
- Gói dịch vụ & Bảng giá
- Website mẫu
- Kiến thức
- Tài liệu miễn phí
- Lead tư vấn
- FAQ
- Đội ngũ
- Media
- Người dùng & phân quyền
- Lịch sử chỉnh sửa

### 4.2 Required Screens

- **Dashboard [MVP-1]:** số lead mới, lead chờ liên hệ, bài viết mới nhất, website mẫu đang hiển thị, nội dung cần cập nhật, lối tắt thao tác nhanh.
- **Cài đặt website [MVP-1]:** chỉnh Global Settings, logo, favicon, SEO mặc định, link Zalo/Facebook.
- **Quản lý trang [MVP-1]:** danh sách 6 trang công khai; màn hình chỉnh hero, SEO, section, CTA, media, trạng thái hiển thị.
- **Gói dịch vụ & Bảng giá [MVP-1]:** quản lý Service Package và Comparison Table.
- **Website mẫu [MVP-1]:** CRUD Sample Website, ảnh desktop/mobile, ngành nghề, giá từ, link demo, trạng thái.
- **Kiến thức [MVP-1]:** CRUD Knowledge Article, chuyên mục, bài nổi bật, SEO, trạng thái nháp/xuất bản.
- **Tài liệu miễn phí [MVP-2]:** CRUD Free Resource, upload file, cấu hình form lead.
- **Lead tư vấn [MVP-1]:** danh sách, filter, chi tiết, trạng thái, ghi chú, nguồn lead.
- **FAQ [MVP-2]:** CRUD câu hỏi/câu trả lời, trang hiển thị, thứ tự, bật/tắt.
- **Đội ngũ [MVP-2]:** CRUD thành viên, chức danh, ảnh, chuyên môn, thứ tự.
- **Media [MVP-1 minimal / MVP-2 full]:** MVP-1 hỗ trợ URL/asset reference hoặc upload tối thiểu; MVP-2 có upload, tìm kiếm, xem, sửa alt text, xóa khi chưa được dùng.
- **Người dùng & phân quyền [MVP-1 basic / MVP-2 full]:** MVP-1 tạo/vô hiệu hóa tài khoản và gán role cơ bản; MVP-2 quản lý quyền chi tiết.
- **Lịch sử chỉnh sửa [MVP-1 log / MVP-2 restore]:** MVP-1 xem Revision và snapshot trước/sau; MVP-2 có restore UI và diff UI chi tiết.

### 4.3 Content Model Overview

Mô hình nội dung ở mức PRD để UX, architecture và story creation dùng chung:

- **Global Settings** là singleton, được Public Website dùng ở header, footer, trang Liên hệ và các CTA dùng chung.
- **Page Content** là 6 bản ghi cố định, mỗi Page Content có nhiều **Section**.
- **Section** trong MVP-1 là fixed section theo template trang, không phải block tự do kéo-thả. Section có `enabled`, `order`, `fields`, `mediaRefs` và `ctaRefs`.
- **Service Package** được dùng bởi Trang chủ, Giải pháp và Website mẫu.
- **Comparison Table** có nhiều dòng; mỗi dòng tham chiếu một hoặc nhiều Service Package.
- **Sample Website** có thể tham chiếu Media Asset cho thumbnail, desktop preview và mobile preview.
- **Knowledge Article** thuộc một Category, có thể được đánh dấu Featured.
- **Lead** có nhiều Lead Note và có `source` để biết đến từ form tư vấn, bảng giá, website mẫu hoặc Free Resource.
- **Media Asset** có thể được nhiều entity tham chiếu; xóa cứng chỉ được phép khi không còn tham chiếu.
- **Revision** thuộc về một entity cụ thể và lưu snapshot trước/sau cho nội dung quan trọng.

### 4.4 Role-Permission Matrix

| Capability | Admin | Editor | Sales |
|------------|-------|--------|-------|
| View Dashboard | Yes | Yes | Yes |
| Edit Global Settings | Yes | No | No |
| Edit Page Content | Yes | Yes | No |
| Publish Page Content | Yes | Yes `[ASSUMPTION: Editor can publish Page Content directly in MVP-1.]` | No |
| Manage Service Package and Comparison Table | Yes | Yes | No |
| Manage Sample Website | Yes | Yes | No |
| Manage Knowledge Article and Category | Yes | Yes | No |
| Manage Free Resource | Yes in MVP-2 | Yes in MVP-2 | No |
| View Lead | Yes | No | Yes |
| Update Lead status and notes | Yes | No | Yes |
| Export Lead | Yes `[ASSUMPTION: export lead is MVP-2 unless PSB confirms MVP-1 need.]` | No | No |
| Upload/select Media Asset | Basic in MVP-1, full in MVP-2 | Basic in MVP-1, full in MVP-2 | No |
| View Revision | Yes | Yes for own content | No |
| Restore Revision | Yes in MVP-2 | No | No |
| Manage Users and Roles | Basic roles in MVP-1, detailed permissions in MVP-2 | No | No |

## 5. Features

### 5.0 Release Strategy and Phase-Blocking Decisions

**Description:** PRD này dùng chiến lược release theo lát cắt giá trị để giảm rủi ro MVP bị phình scope. Những quyết định dưới đây là mặc định để downstream có thể tiếp tục; nếu PSB muốn khác, cần cập nhật PRD trước architecture.

**Release sequencing:**

- **MVP-1 committed:** Authentication cơ bản, Dashboard, Global Settings, Page Content Management cho 6 trang cố định, Service Package & Pricing, Sample Website, Knowledge Article cơ bản, Lead Management, Revision log/read-only history, Media handling tối thiểu và permission matrix cơ bản.
- **MVP-2 deferred:** Free Resource Management, Media Library đầy đủ, FAQ/Team/Timeline nâng cao, Revision restore UI/diff UI, User Management chi tiết, Lead export, notification integration.
- **V3 optional:** Approval workflow nhiều cấp, CRM/Zalo/email automation, analytics nâng cao, multi-language, page builder kéo-thả.

**Phase-blocking defaults:**

- Admin Website nằm trong cùng sản phẩm PSB dưới route `/admin` hoặc một app admin cùng repository. `[ASSUMPTION: architecture có thể đổi nếu có lý do deployment/security rõ.]`
- Content Store phải được quyết định trước architecture; mặc định PRD kỳ vọng một persistent store có thể phục vụ CRUD, draft/published state, Lead và Revision. `[ASSUMPTION: không tiếp tục lưu nội dung sản phẩm chính bằng hardcoded TypeScript khi bước sang admin thật.]`
- Publish flow mặc định là save draft + preview + publish trực tiếp bởi Admin/Editor trong MVP-1. Approval workflow là MVP-2.
- Media storage mặc định là abstraction qua Media Asset; nơi lưu file do architecture quyết định, nhưng PRD yêu cầu entity tham chiếu media bằng ID/URL ổn định.
- Lead notification không nằm trong MVP-1; Dashboard và danh sách Lead là nguồn xử lý chính. `[ASSUMPTION: nếu PSB cần email/Zalo notification ngay, PRD phải nâng yêu cầu này vào MVP-1.]`

**Entity lifecycle defaults:**

- Content entities có trạng thái mặc định: `draft`, `published`, `hidden`, `archived`.
- Lead có trạng thái riêng: `new`, `contacted`, `consulting`, `won`, `unqualified`.
- Xóa trong MVP là soft delete/archive, trừ Media Asset chưa được tham chiếu.
- Danh sách phải có empty state, filter cơ bản, sort theo cập nhật mới nhất và phân trang khi vượt ngưỡng NFR.
- Duplicate slug hoặc duplicate entity name quan trọng phải bị chặn bằng validation rõ ràng.

**Canonical Lead status mapping:**

| Canonical value | Vietnamese label | Meaning |
|-----------------|------------------|---------|
| `new` | Mới | Lead vừa được gửi, chưa có người xử lý. |
| `contacted` | Đã liên hệ | Sales đã gọi/nhắn lần đầu. |
| `consulting` | Đang tư vấn | Lead đang trong quá trình trao đổi nhu cầu/báo giá. |
| `won` | Đã chốt | Lead đã chuyển thành khách hàng hoặc dự án tiềm năng đã chốt. |
| `unqualified` | Không phù hợp | Lead không đúng nhu cầu, ngân sách hoặc tệp khách PSB. |

**FR phase labels:** Mỗi FR dùng nhãn `[MVP-1]`, `[MVP-2]`, hoặc `[MVP-1 minimal / MVP-2 full]` ngay trên heading. Khi tạo epic/story, chỉ kéo `[MVP-1]` và phần minimal của `[MVP-1 minimal / MVP-2 full]` vào sprint đầu.

### 5.1 Authentication and Role Access

**Description:** Admin Website chỉ dành cho người được cấp tài khoản. `[ASSUMPTION: v1 dùng email + mật khẩu, chưa bắt buộc SSO.]` Vai trò tối thiểu gồm Admin, Editor và Sales. Realizes UJ-1, UJ-2, UJ-3, UJ-4.

**Functional Requirements:**

#### FR-1 [MVP-1]: Đăng nhập quản trị

Người dùng có tài khoản có thể đăng nhập vào Admin Website bằng email và mật khẩu.

**Consequences:**
- Người chưa đăng nhập không thể truy cập bất kỳ màn hình admin nào.
- Lỗi đăng nhập hiển thị thông báo an toàn, không tiết lộ tài khoản có tồn tại hay không.

#### FR-2 [MVP-1]: Đăng xuất và bảo vệ phiên

Người dùng có thể đăng xuất, và phiên đăng nhập hết hạn sau một khoảng thời gian không hoạt động. `[ASSUMPTION: thời gian không hoạt động mặc định là 24 giờ.]`

**Consequences:**
- Sau khi đăng xuất, URL admin yêu cầu đăng nhập lại.
- Phiên hết hạn không làm mất nội dung đang soạn nếu có autosave nháp cho màn hình đó.

#### FR-3 [MVP-1]: Phân quyền theo vai trò

Admin có thể gán vai trò Admin, Editor hoặc Sales cho tài khoản.

**Consequences:**
- Editor được quản lý nội dung nhưng không quản lý người dùng.
- Sales được xem và cập nhật Lead nhưng không xuất bản nội dung.
- Admin có toàn quyền.

### 5.2 Dashboard

**Description:** Dashboard giúp người vận hành biết việc gì cần làm ngay: lead mới, nội dung mới, trạng thái website và thao tác nhanh.

**Functional Requirements:**

#### FR-4 [MVP-1]: Hiển thị số liệu vận hành chính

Dashboard hiển thị số Lead mới, Lead chờ liên hệ, bài viết mới nhất, Sample Website đang công khai và nội dung vừa sửa.

**Consequences:**
- Số liệu Lead khớp với bộ lọc trong màn hình Lead tư vấn.
- Bấm vào từng chỉ số dẫn tới danh sách đã lọc tương ứng.

#### FR-5 [MVP-1]: Lối tắt thao tác nhanh

Người dùng có quyền phù hợp có thể mở nhanh các hành động: thêm bài viết, thêm website mẫu, sửa bảng giá, xem lead.

**Consequences:**
- Lối tắt bị ẩn hoặc disabled nếu vai trò không có quyền.

### 5.3 Global Settings

**Description:** Global Settings thay thế nhu cầu sửa trực tiếp `siteConfig`, giúp cập nhật thông tin dùng chung trên toàn Public Website.

**Functional Requirements:**

#### FR-6 [MVP-1]: Quản lý thông tin công ty

Admin có thể chỉnh tên công ty, tên ngắn, slogan, mô tả, hotline, email, địa chỉ, giờ làm việc, giờ hỗ trợ online, cam kết phản hồi.

**Consequences:**
- Thay đổi được phản ánh ở header, footer, trang Liên hệ và mọi nơi dùng dữ liệu chung.
- Các field bắt buộc gồm tên công ty, hotline, email.

#### FR-7 [MVP-1]: Quản lý liên kết và nhận diện

Admin có thể chỉnh link Zalo, Facebook, logo, favicon và SEO mặc định.

**Consequences:**
- URL phải được validate định dạng.
- Logo/favicon chỉ chấp nhận định dạng ảnh được hỗ trợ.

### 5.4 Page Content Management

**Description:** Quản lý nội dung từng trang công khai: Trang chủ, Giải pháp, Website mẫu, Kiến thức, Giới thiệu, Liên hệ. Realizes UJ-1.

**MVP-1 section model:** Section editor trong MVP-1 là editor theo template cố định, không phải page builder kéo-thả tự do. Người dùng có thể sửa field, bật/tắt section được phép, đổi thứ tự các item lặp lại trong section, nhưng không tạo layout hoàn toàn mới.

**Fixed Page Content schema:**

- **Trang chủ:** hero, nhóm khách hàng, lợi ích, gói dịch vụ, quy trình, website mẫu nổi bật, giá trị PSB, cam kết, CTA cuối, FAQ.
- **Giải pháp:** hero, nhóm khách theo giai đoạn, bảng so sánh gói, kết quả khách hàng nhận được, website mẫu, quy trình, FAQ, CTA cuối.
- **Website mẫu:** hero, nhóm ngành, thư viện Sample Website, carousel màn hình hoạt động, so sánh nhanh, gói thường chọn, CTA cuối.
- **Kiến thức:** hero + search placeholder, bài nổi bật, chuyên mục, danh sách bài viết, form tài liệu miễn phí, CTA cuối.
- **Giới thiệu:** hero, câu chuyện PSB, triết lý, giá trị cốt lõi, tầm nhìn, đội ngũ, timeline, CTA cuối.
- **Liên hệ:** hero, lợi ích tư vấn, form tư vấn, liên hệ nhanh, giờ làm việc, FAQ, CTA cuối.

**Section field rules:**

- Mỗi Section có `title`, `eyebrow` optional, `description` optional, `enabled`, `order`, CTA optional và media optional tùy schema.
- Repeatable items như benefits, process steps, sample websites, FAQs, team members và timeline được quản lý qua entity riêng hoặc item list có thứ tự.
- System không cho publish Page Content nếu hero title, hero description hoặc CTA chính bị thiếu.
- System cảnh báo nếu tắt form Liên hệ, bảng giá, hoặc CTA cuối trên trang có mục tiêu chuyển đổi.

**MVP-1 Section Type Schema:**

| Section type | Required fields | Optional fields | Repeatable bounds | Source of truth | Disable rule |
|--------------|-----------------|-----------------|-------------------|-----------------|--------------|
| Hero | `title`, `description`, `primaryCtaLabel`, `primaryCtaHref` | `eyebrow`, `secondaryCtaLabel`, `secondaryCtaHref`, `mediaRef` | Exactly 1 per page | Page Content | Cannot disable |
| Audience group | `title`, `items[].title`, `items[].description` | `eyebrow`, `items[].icon`, `items[].ctaHref` | 2-6 items | Page Section fields | Can disable |
| Benefit/value list | `title`, `items[].title`, `items[].description` | `eyebrow`, `items[].icon`, `items[].metric` | 3-8 items | Page Section fields | Can disable |
| Service package block | `title`, `packageRefs[]` | `description`, `comparisonTableRef`, `highlightPackageRef` | 1-4 packages | Service Package / Comparison Table | Warn before disable |
| Process steps | `title`, `steps[].title`, `steps[].description` | `eyebrow`, `steps[].duration`, `steps[].icon` | 3-6 steps | Page Section fields | Can disable |
| Sample website block | `title`, `sampleWebsiteRefs[]` | `description`, `industryFilter`, `ctaLabel`, `ctaHref` | 3-12 samples | Sample Website | Can disable |
| Knowledge article block | `title`, `articleRefs[]` or `categoryRef` | `description`, `featuredOnly`, `searchPlaceholder` | 1-12 articles | Knowledge Article / Category | Can disable |
| FAQ block | `title`, `faqItems[].question`, `faqItems[].answer` | `description`, `pageScope` | 3-10 FAQs | MVP-1 page fields; MVP-2 FAQ entity | Can disable |
| Team/timeline block | `title`, `items[].title`, `items[].description` | `items[].imageRef`, `items[].year`, `items[].role` | 2-12 items | MVP-1 page fields; MVP-2 Team/Timeline entity | Can disable |
| Contact/lead form block | `title`, `formVariant`, `leadSource` | `description`, `supportingLinks`, `privacyNote` | Exactly 1 on Contact page | Lead schema / Global Settings | Warn before disable |
| Final CTA | `title`, `description`, `primaryCtaLabel`, `primaryCtaHref` | `secondaryCtaLabel`, `secondaryCtaHref`, `mediaRef` | 1 per conversion page | Page Content / Global Settings | Warn before disable |

**MVP-1 page-to-section mapping:** Trang chủ dùng Hero, Audience group, Benefit/value list, Service package block, Process steps, Sample website block, Final CTA, FAQ block. Giải pháp dùng Hero, Audience group, Service package block, Benefit/value list, Sample website block, Process steps, FAQ block, Final CTA. Website mẫu dùng Hero, Audience group, Sample website block, Benefit/value list, Service package block, Final CTA. Kiến thức dùng Hero, Knowledge article block, FAQ block optional, Final CTA. Giới thiệu dùng Hero, Benefit/value list, Team/timeline block, Final CTA. Liên hệ dùng Hero, Contact/lead form block, Global Settings-driven contact info, FAQ block, Final CTA.

**Functional Requirements:**

#### FR-8 [MVP-1]: Danh sách trang công khai

Admin và Editor có thể xem 6 Page Content cố định của Public Website.

**Consequences:**
- Không cho xóa 6 trang mặc định trong MVP.
- Mỗi trang có trạng thái cập nhật gần nhất và người sửa gần nhất.

#### FR-9 [MVP-1]: Chỉnh SEO và hero từng trang

Admin và Editor có thể chỉnh title SEO, meta description, hero eyebrow, hero title, hero description, CTA chính/phụ và media hero.

**Consequences:**
- SEO title/meta description có giới hạn ký tự khuyến nghị.
- CTA nội bộ phải chọn từ route hợp lệ hoặc nhập URL ngoài hợp lệ.

#### FR-10 [MVP-1]: Quản lý section trong trang

Admin và Editor có thể bật/tắt, đổi thứ tự và chỉnh nội dung Section trong từng trang.

**Consequences:**
- Section bị tắt không hiển thị trên Public Website nhưng vẫn giữ dữ liệu.
- Hệ thống cảnh báo khi tắt section quan trọng như form Liên hệ hoặc bảng giá.

#### FR-11 [MVP-1]: Preview trước khi xuất bản

Người dùng có quyền nội dung có thể xem preview Page Content trước khi xuất bản. `[ASSUMPTION: preview là chế độ xem trong admin, chưa yêu cầu staging URL riêng.]`

**Consequences:**
- Preview không ảnh hưởng Public Website.
- Preview thể hiện trạng thái mobile và desktop ở mức kiểm tra nội dung.

### 5.5 Service Package and Pricing Management

**Description:** Cho phép PSB quản lý Service Package, bảng giá và bảng so sánh mà không sửa code. Realizes UJ-1.

**Functional Requirements:**

#### FR-12 [MVP-1]: CRUD gói dịch vụ

Admin và Editor có thể tạo, sửa, ẩn, sắp xếp Service Package.

**Consequences:**
- Mỗi gói có tên, giá, đối tượng phù hợp, mô tả, danh sách tính năng, trạng thái nổi bật, CTA.
- Không cho xuất bản gói thiếu tên hoặc giá.

#### FR-13 [MVP-1]: Quản lý bảng so sánh

Admin và Editor có thể thêm/xóa/sửa dòng Comparison Table và chọn Service Package nào xuất hiện trong từng bảng.

**Consequences:**
- Bảng đầy đủ và bảng nhanh có thể dùng cấu hình khác nhau.
- Dữ liệu bảng hiển thị đúng trên mobile bằng layout responsive.

### 5.6 Sample Website Management

**Description:** Quản lý thư viện Sample Website để khách nhanh chóng thấy mẫu theo ngành nghề.

**Functional Requirements:**

#### FR-14 [MVP-1]: CRUD website mẫu

Admin và Editor có thể tạo, sửa, ẩn, xóa mềm Sample Website.

**Consequences:**
- Mỗi Sample Website có tên, ngành nghề, giá từ, mô tả ngắn, ảnh thumbnail, ảnh desktop/mobile, link demo, CTA báo giá, trạng thái.
- Trạng thái gồm nháp, công khai, ẩn.

#### FR-15 [MVP-1]: Sắp xếp và lọc website mẫu

Admin và Editor có thể sắp xếp thứ tự hiển thị và lọc theo ngành nghề.

**Consequences:**
- Thứ tự trong admin khớp với thứ tự trên Public Website.

### 5.7 Knowledge Content Management

**Description:** CMS blog cho kế hoạch SEO của PSB. Realizes UJ-2.

**Functional Requirements:**

#### FR-16 [MVP-1]: CRUD bài viết kiến thức

Admin và Editor có thể tạo, sửa, lưu nháp, xuất bản, ẩn Knowledge Article.

**Consequences:**
- Bài viết có title, slug, category, excerpt, ảnh đại diện, nội dung, SEO title, meta description, trạng thái, ngày đăng.
- Slug phải là duy nhất.

#### FR-17 [MVP-1]: Quản lý chuyên mục

Admin và Editor có thể tạo, sửa, ẩn chuyên mục bài viết.

**Consequences:**
- Không cho xóa chuyên mục đang có bài công khai nếu chưa chuyển bài sang chuyên mục khác.

#### FR-18 [MVP-1]: Đánh dấu bài nổi bật

Admin và Editor có thể chọn bài viết nổi bật trên trang Kiến thức.

**Consequences:**
- MVP hỗ trợ tối đa 3 bài nổi bật trên trang Kiến thức.

### 5.8 Free Resource Management

**Description:** Quản lý tài liệu miễn phí để thu Lead từ trang Kiến thức.

**Functional Requirements:**

#### FR-19 [MVP-2]: CRUD tài liệu miễn phí

Admin và Editor có thể tạo, sửa, ẩn Free Resource.

**Consequences:**
- Mỗi Free Resource có tên, mô tả, file tải xuống, trạng thái hiển thị.
- File tải xuống phải thuộc định dạng cho phép.

#### FR-20 [MVP-2]: Gắn form lead với tài liệu

Admin và Editor có thể cấu hình form thu Lead cho từng Free Resource. `[ASSUMPTION: v1 dùng cùng một schema form cơ bản cho mọi tài liệu.]`

**Consequences:**
- Lead tạo từ Free Resource ghi rõ nguồn tài liệu.

### 5.9 Lead Management

**Description:** Quản lý khách đăng ký tư vấn và khách tải tài liệu. Realizes UJ-3.

**Functional Requirements:**

#### FR-21 [MVP-1]: Danh sách và lọc Lead

Sales và Admin có thể xem danh sách Lead, lọc theo trạng thái, nguồn, lĩnh vực, ngân sách, thời gian tạo.

**Consequences:**
- Danh sách hiển thị họ tên, số điện thoại, email nếu có, nguồn, trạng thái, thời gian tạo.

#### FR-22 [MVP-1]: Chi tiết Lead

Sales và Admin có thể mở chi tiết Lead để xem toàn bộ dữ liệu form, nhu cầu quan tâm, mục tiêu khách hàng nhập và lịch sử ghi chú.

**Consequences:**
- Không mất dữ liệu gốc khách đã gửi.

#### FR-23 [MVP-1]: Cập nhật trạng thái Lead

Sales và Admin có thể đổi trạng thái Lead theo canonical status: `new` (Mới), `contacted` (Đã liên hệ), `consulting` (Đang tư vấn), `won` (Đã chốt), `unqualified` (Không phù hợp).

**Consequences:**
- Mỗi lần đổi trạng thái được ghi vào lịch sử Lead.

#### FR-24 [MVP-1]: Ghi chú tư vấn

Sales và Admin có thể thêm ghi chú theo từng Lead.

**Consequences:**
- Ghi chú có người tạo và thời gian tạo.
- Ghi chú không được chỉnh sửa bởi người không phải tác giả hoặc Admin. `[ASSUMPTION: Sales can edit their own Lead Note, Admin can edit any Lead Note.]`

### 5.10 FAQ, Team, Timeline Management

**Description:** Quản lý các nội dung lặp lại trên nhiều trang.

**Functional Requirements:**

#### FR-25 [MVP-2]: CRUD FAQ

Admin và Editor có thể tạo, sửa, ẩn, sắp xếp FAQ và chọn trang hiển thị.

**Consequences:**
- Một FAQ có thể hiển thị trên một hoặc nhiều trang.

#### FR-26 [MVP-2]: CRUD đội ngũ

Admin và Editor có thể tạo, sửa, ẩn, sắp xếp thành viên đội ngũ.

**Consequences:**
- Mỗi thành viên có tên, chức danh, ảnh, chuyên môn, mô tả ngắn.

#### FR-27 [MVP-2]: CRUD timeline phát triển

Admin và Editor có thể tạo, sửa, ẩn, sắp xếp cột mốc phát triển.

**Consequences:**
- Timeline hiển thị đúng thứ tự năm hoặc thứ tự thủ công.

### 5.11 Media Library

**Description:** Thư viện Media Asset giúp dùng lại ảnh/file trong nhiều nội dung.

**Functional Requirements:**

#### FR-28 [MVP-1 minimal / MVP-2 full]: Upload và quản lý Media Asset

Trong MVP-1, Admin và Editor có thể nhập media URL hoặc upload tối thiểu nếu architecture chọn hỗ trợ upload sớm. Trong MVP-2, Admin và Editor có thể upload, tìm kiếm, xem, đổi tên, sửa alt text và xóa Media Asset chưa được sử dụng.

**Consequences:**
- Mỗi Media Asset có tên, loại file, kích thước, alt text, ngày upload, người upload.
- Không cho xóa cứng Media Asset đang được nội dung công khai sử dụng.

#### FR-29 [MVP-1 minimal / MVP-2 full]: Chọn media từ editor nội dung

Trong MVP-1, editor nội dung có thể gắn media bằng URL/asset reference tối thiểu. Trong MVP-2, khi chỉnh Page Content, Knowledge Article, Sample Website hoặc Team, người dùng có thể chọn media từ Media Library đầy đủ.

**Consequences:**
- Không cần upload lại cùng một ảnh cho nhiều nơi.

### 5.12 Revision History and Publishing

**Description:** Cho phép truy vết, kiểm soát xuất bản và chuẩn bị nền tảng khôi phục sửa nhầm. MVP-1 gồm Revision log/read-only history; MVP-2 mới có restore UI và diff UI chi tiết. Realizes UJ-4.

**Functional Requirements:**

#### FR-30 [MVP-1]: Lưu lịch sử chỉnh sửa

Hệ thống lưu Revision cho các nội dung quan trọng. MVP-1 gồm Global Settings, Page Content, Service Package, Comparison Table, Sample Website và Knowledge Article; MVP-2 mở rộng thêm FAQ, Team/Timeline, Free Resource và Media metadata nếu cần.

**Consequences:**
- Mỗi Revision có người sửa, thời gian, loại nội dung, bản trước/sau.

#### FR-31 [MVP-2]: Khôi phục Revision

Admin có thể khôi phục một Revision trước đó khi Revision restore UI được đưa vào MVP-2.

**Consequences:**
- Hành động khôi phục tạo Revision mới, không xóa lịch sử cũ.

#### FR-32 [MVP-1]: Xuất bản nội dung

Admin và Editor có thể lưu nháp hoặc xuất bản nội dung theo quyền. `[ASSUMPTION: Editor được xuất bản nội dung trong MVP; nếu PSB muốn duyệt nội dung, sẽ thêm workflow approval ở v2.]`

**Consequences:**
- Public Website chỉ hiển thị nội dung đã xuất bản.

### 5.13 User and Permission Management

**Description:** Quản lý tài khoản nội bộ và quyền truy cập.

**Functional Requirements:**

#### FR-33 [MVP-1 basic / MVP-2 full]: CRUD người dùng nội bộ

Trong MVP-1, Admin có thể tạo tài khoản, vô hiệu hóa tài khoản và gán role cơ bản. Trong MVP-2, Admin có thể sửa thông tin người dùng chi tiết, quản lý trạng thái nâng cao và audit hành động người dùng.

**Consequences:**
- Tài khoản bị vô hiệu hóa không thể đăng nhập.

#### FR-34 [MVP-1]: Gán vai trò

Admin có thể gán vai trò Admin, Editor hoặc Sales.

**Consequences:**
- Thay đổi quyền có hiệu lực trong phiên đăng nhập tiếp theo hoặc ngay sau refresh. `[ASSUMPTION: permission refresh does not require forced logout in MVP-1.]`

## 6. Cross-Cutting Non-Functional Requirements

- **NFR-1 Security:** Admin Website phải yêu cầu đăng nhập cho mọi route admin.
- **NFR-2 Privacy:** Dữ liệu Lead chỉ hiển thị cho Admin và Sales.
- **NFR-3 Auditability:** Các nội dung quan trọng phải có Revision.
- **NFR-4 Accessibility:** Giao diện admin hỗ trợ keyboard navigation, label rõ cho mọi form field, focus state nhìn thấy được và contrast đạt tối thiểu WCAG AA cho text chính.
- **NFR-5 Responsiveness:** Admin ưu tiên desktop từ 1280px trở lên, nhưng các màn hình xem danh sách và cập nhật nhanh phải dùng được từ 768px trở lên; mobile dưới 768px chỉ cần hỗ trợ xem/đổi trạng thái Lead và thao tác khẩn cấp. `[ASSUMPTION: mobile admin is supportive, not the primary authoring surface.]`
- **NFR-6 Data Validation:** Field bắt buộc và định dạng URL/email/phone/slug phải được validate trước khi lưu; lỗi phải hiển thị cạnh field tương ứng.
- **NFR-7 Reliability:** Khi lưu thất bại, form phải giữ nguyên dirty state người dùng vừa nhập và hiển thị lỗi có thể retry; không được clear form sau lỗi.
- **NFR-8 Performance:** Danh sách Lead, Knowledge Article, Sample Website và Media Asset phải phân trang mặc định 25 item/page; tìm kiếm/filter phải phản hồi trong dưới 1 giây với dữ liệu MVP dưới 5.000 bản ghi. `[ASSUMPTION: MVP data volume stays below 5,000 records per major list.]`
- **NFR-9 Media limits:** Media upload MVP giới hạn ảnh tối đa 5MB/file, tài liệu tải xuống tối đa 20MB/file và chỉ chấp nhận định dạng được architecture whitelist. `[ASSUMPTION: these limits are sufficient for PSB marketing assets in MVP.]`

## 7. Non-Goals Explicit

- Không xây CRM đầy đủ thay thế phần mềm sales chuyên nghiệp trong v1.
- Không xây hệ thống email marketing automation trong v1.
- Không xây customer portal cho khách hàng PSB trong v1.
- Không xây workflow duyệt nhiều cấp trong MVP.
- Không yêu cầu AI tự viết bài hoặc tự sửa nội dung trong v1.
- Không yêu cầu chỉnh sửa layout tự do kiểu page builder kéo-thả trong v1.

## 8. MVP Scope

### 8.1 MVP-1 Committed

- Authentication cơ bản và phân quyền Admin/Editor/Sales.
- Dashboard vận hành.
- Global Settings.
- Quản lý 6 Page Content cố định.
- Quản lý Service Package và Comparison Table.
- Quản lý Sample Website.
- Quản lý Knowledge Article và chuyên mục ở mức CRUD cơ bản.
- Quản lý Lead, trạng thái và ghi chú.
- Revision History ghi log/read-only history cho nội dung quan trọng; restore UI và diff UI chi tiết thuộc MVP-2.
- Media handling tối thiểu bằng media URL hoặc upload cơ bản theo quyết định architecture; Media Library đầy đủ thuộc MVP-2.
- User Management cơ bản: tạo tài khoản, vô hiệu hóa tài khoản và gán role Admin/Editor/Sales.
- README hoặc tài liệu vận hành ngắn cho admin.

### 8.2 MVP-2 Deferred

- Free Resource Management và form tải tài liệu, trừ khi PSB xác nhận lead magnet là bắt buộc cho MVP-1.
- Media Library đầy đủ; MVP-1 có thể dùng media URL hoặc upload tối thiểu theo quyết định architecture.
- FAQ, Team, Timeline management nếu chưa cần chỉnh thường xuyên ở giai đoạn đầu.
- User Management chi tiết ngoài tạo tài khoản/role cơ bản.
- Revision restore UI và diff UI chi tiết.
- Lead export CSV/Excel.
- Notification qua email/Zalo khi có lead mới.

### 8.3 Out of Scope for MVP

- Approval workflow nhiều bước; deferred v2.
- Page builder kéo-thả tự do; deferred vì dễ làm phức tạp layout.
- Tích hợp CRM/Zalo/email automation thật; deferred đến khi PSB chốt quy trình sales.
- Thanh toán online; không liên quan trực tiếp tới quản trị nội dung.
- Multi-language public website; deferred nếu PSB cần tiếng Anh.
- Analytics nâng cao; MVP chỉ cần số liệu vận hành cơ bản.

## 9. Success Metrics

**Primary**

- **SM-1:** 90% thay đổi nội dung phổ biến thuộc MVP-1 trên Public Website được thực hiện qua Admin Website mà không cần sửa code. Validates FR-6, FR-8, FR-9, FR-10, FR-12, FR-14, FR-16.
- **SM-2:** Lead mới được nhìn thấy và cập nhật trạng thái trong vòng 24 giờ làm việc. Validates FR-21, FR-22, FR-23, FR-24.
- **SM-3:** Một bài viết kiến thức mới có thể được tạo, preview và xuất bản trong dưới 20 phút khi đã có nội dung. Validates FR-16, FR-17, FR-18.

**Secondary**

- **SM-4:** Admin có thể truy vết người sửa, thời điểm sửa và nội dung thay đổi cho entity quan trọng trong dưới 5 phút; khi Revision restore UI được đưa vào scope, có thể khôi phục nội dung sửa nhầm trong dưới 5 phút. Validates FR-30, FR-31.
- **SM-5:** Người dùng mới được cấp tài khoản và quyền phù hợp trong dưới 3 phút. Validates FR-33, FR-34.

**Counter-metrics**

- **SM-C1:** Không tối ưu số lượng field cấu hình đến mức làm màn hình chỉnh nội dung khó dùng. Counterbalances SM-1.
- **SM-C2:** Không tối ưu tốc độ xuất bản bằng cách bỏ qua validation hoặc Revision. Counterbalances SM-1 and SM-3.

## 10. Risks and Mitigations

- **R-1: Admin quá rộng, MVP bị phình scope.** Mitigation: PRD đã tách MVP-1 committed và MVP-2 deferred; architecture và epics phải giữ MVP-1 là lát cắt build đầu tiên.
- **R-2: Nội dung public đang hardcode trong Astro pages.** Mitigation: architecture cần quyết định mô hình content store trước khi triển khai admin.
- **R-3: Form/lead liên quan dữ liệu cá nhân.** Mitigation: phân quyền Lead, audit log, hạn chế export trong MVP.
- **R-4: Revision History có thể phức tạp.** Mitigation: MVP lưu revision cho nội dung quan trọng trước, chưa cần diff UI quá tinh vi.
- **R-5: Media storage chưa rõ.** Mitigation: chốt storage trong architecture; PRD chỉ yêu cầu hành vi sản phẩm.

## 11. Open Questions

### 11.1 Default Decisions To Confirm Before Architecture

Các mục dưới đây đã có default trong PRD. Architecture có thể đi tiếp với default nếu PSB không phản hồi khác trước phiên architecture.

1. **Admin topology:** cùng repository với PSB Public Website, admin surface riêng dưới `/admin`, trừ khi architecture có lý do deployment/security rõ để tách app.
2. **Content Store:** persistent store có CRUD, draft/published, Lead và Revision; không tiếp tục hardcode nội dung chính bằng TypeScript khi bước sang admin thật.
3. **Publish flow:** Admin và Editor được publish trực tiếp trong MVP-1; approval workflow để MVP-2.
4. **Media handling:** MVP-1 dùng media URL/basic upload hoặc asset reference tối thiểu; Media Library đầy đủ để MVP-2.

### 11.2 Open During Architecture

5. Media upload sẽ lưu local server, cloud storage hay dịch vụ bên thứ ba?
6. Cơ chế preview là in-admin preview, draft route protected, hay staging URL riêng?
7. Session/auth provider cụ thể là gì?

### 11.3 Can Defer to MVP-2 Unless PSB Promotes

8. Có cần gửi thông báo lead mới qua email/Zalo ngay trong MVP-1 không?
9. Có cần export Lead ra Excel/CSV trong MVP-1 không?
10. Có cần phân quyền chi tiết theo từng màn hình ngoài 3 vai trò cơ bản không?

## 12. Assumptions Index

- §1 — PSB chấp nhận xây MVP-1 trước, chưa yêu cầu toàn bộ 13 màn hình hoàn chỉnh trong bản triển khai đầu tiên.
- §4.4 — Editor được publish Page Content trực tiếp trong MVP-1.
- §4.4 — Export Lead là MVP-2 trừ khi PSB xác nhận cần trong MVP-1.
- §5.0 — Admin Website nằm trong cùng sản phẩm PSB dưới route `/admin` hoặc một app admin cùng repository.
- §5.0 — Khi bước sang admin thật, nội dung sản phẩm chính không tiếp tục hardcode bằng TypeScript.
- §5.0 — Lead notification không nằm trong MVP-1; Dashboard và danh sách Lead là nguồn xử lý chính.
- §5.1 — V1 dùng email + mật khẩu, chưa bắt buộc SSO.
- §5.1 FR-2 — Thời gian không hoạt động mặc định là 24 giờ.
- §5.4 FR-11 — Preview là chế độ xem trong admin, chưa yêu cầu staging URL riêng.
- §5.8 FR-20 — V1 dùng cùng một schema form cơ bản cho mọi tài liệu.
- §5.9 FR-24 — Sales được sửa Lead Note của chính họ; Admin được sửa mọi Lead Note.
- §5.12 FR-32 — Editor được xuất bản nội dung trong MVP; approval workflow để v2.
- §5.13 FR-34 — Thay đổi quyền không bắt buộc forced logout trong MVP-1.
- §6 NFR-5 — Mobile admin là bề mặt hỗ trợ, không phải bề mặt authoring chính.
- §6 NFR-8 — Dữ liệu MVP dưới 5.000 bản ghi cho mỗi danh sách lớn.
- §6 NFR-9 — Giới hạn 5MB/ảnh và 20MB/tài liệu đủ cho marketing assets của PSB trong MVP.
