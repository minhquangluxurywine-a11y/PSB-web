---
name: PSB Admin
status: draft
sources:
  - "{planning_artifacts}/prds/prd-psb-admin-2026-06-18/prd.md"
  - "{planning_artifacts}/prds/prd-psb-admin-2026-06-18/addendum.md"
updated: 2026-06-18
---

# PSB Admin - Experience Spine

## Foundation

PSB Admin là responsive web admin cho cùng sản phẩm PSB. Bối cảnh triển khai hiện tại là Astro + Tailwind; chưa có component library được chọn. `DESIGN.md` là nguồn visual identity và token; tài liệu này sở hữu IA, behavior, states, interaction, accessibility và key flows.

Sản phẩm là CMS nội bộ kết hợp quản lý lead. Desktop từ 1280px là bề mặt authoring chính. Tablet từ 768px phải dùng được cho danh sách và chỉnh nhanh. Mobile dưới 768px chỉ là bề mặt hỗ trợ: xem lead, đổi trạng thái lead, kiểm tra dashboard và xử lý việc khẩn cấp.

[ASSUMPTION] MVP-1 dùng explicit Save draft, Preview và Publish thay vì full autosave. Khi save lỗi, form phải giữ dirty state.

## Information Architecture

| Surface | Vào từ | MVP | Mục đích |
|---|---|---|---|
| Login | `/admin` khi chưa đăng nhập | MVP-1 | Đăng nhập email/password vào admin. |
| Dashboard | Mở app sau login | MVP-1 | Tổng quan vận hành: lead mới, lead chờ liên hệ, nội dung gần đây, website mẫu, quick actions. |
| Cài đặt website | Sidebar | MVP-1 | Global Settings: thông tin công ty, logo, favicon, SEO mặc định, link Zalo/Facebook. |
| Quản lý trang | Sidebar | MVP-1 | Danh sách 6 trang công khai cố định, trạng thái, người sửa gần nhất và entry để edit. |
| Page Editor | Row trong Quản lý trang | MVP-1 | Chỉnh SEO, hero, fixed sections, CTA, media reference, visibility, preview, publish. |
| Gói dịch vụ & Bảng giá | Sidebar | MVP-1 | Quản lý Service Package và dòng Comparison Table. |
| Website mẫu | Sidebar | MVP-1 | CRUD Sample Website, ngành nghề, giá từ, hình ảnh, demo link, thứ tự, visibility. |
| Kiến thức | Sidebar | MVP-1 | CRUD Knowledge Article, category, bài nổi bật, SEO, trạng thái nháp/công khai. |
| Lead tư vấn | Sidebar / metric Dashboard | MVP-1 | Danh sách lead, filter, detail, đổi trạng thái, ghi chú, nguồn lead. |
| Lead Detail | Row lead | MVP-1 | Xem dữ liệu form, notes, status history và context follow-up. |
| Media | Sidebar / media field trong editor | MVP-1 minimal | URL/basic upload/reference selector. Full searchable library là MVP-2. |
| Người dùng & phân quyền | Sidebar | MVP-1 basic | Tạo/vô hiệu hóa account và gán role Admin/Editor/Sales. |
| Lịch sử chỉnh sửa | Sidebar / link history trong entity | MVP-1 log | Revision list read-only và snapshot trước/sau cho entity quan trọng. |
| Tài liệu miễn phí | Sidebar | MVP-2 | CRUD Free Resource và cấu hình lead form. |
| FAQ | Sidebar | MVP-2 | CRUD FAQ, thứ tự và page placement. |
| Đội ngũ | Sidebar | MVP-2 | CRUD thành viên đội ngũ và thứ tự. |

Navigation: sidebar cố định trên desktop; topbar có role/user, action chung và logout. Item MVP-2 nên ẩn trong MVP-1. Nếu hiển thị, phải disabled với note ngắn "Dự kiến MVP-2", không dẫn vào dead end.

Coverage lượt này là spine-only: chưa có mockup hoặc wireframe. Spine thắng nếu có xung đột với mockup tương lai.

## Voice and Tone

Microcopy dùng tiếng Việt trực tiếp cho người vận hành nội bộ. Brand voice nằm trong `DESIGN.md`; admin microcopy phải giảm mơ hồ.

| Nên | Tránh |
|---|---|
| "Đã lưu nháp." | "Tuyệt vời! Bạn vừa tạo nên điều kỳ diệu." |
| "Chưa thể xuất bản. Kiểm tra 3 field bắt buộc." | "Có lỗi xảy ra." |
| "Lead đã chuyển sang Đang tư vấn." | "Update successful." |
| "Bạn không có quyền xem Lead tư vấn." | "Forbidden." |
| "Nội dung công khai sẽ thay đổi sau khi xuất bản." | "Bạn có chắc chắn?" mà không nêu đối tượng |
| Dùng label tiếng Việt khớp field. | Dùng code name làm label nếu field không kỹ thuật. |

Tone rules:

- Câu ngắn trước, chi tiết sau.
- Với destructive/publishing action, nêu rõ object bị ảnh hưởng.
- Với permission denial, nói rõ phần không khả dụng nhưng không lộ dữ liệu bị ẩn.
- Tránh copy ăn mừng hoặc salesy trong admin.

## Component Patterns

Behavioral rules nằm ở đây. Visual specs nằm trong `DESIGN.md.Components`.

| Component | Dùng cho | Quy tắc hành vi |
|---|---|---|
| `app-shell` | Mọi surface đã đăng nhập | Sidebar cố định trên desktop. Topbar luôn thấy được. Surface hiện tại được thể hiện bằng page title và active nav. |
| `sidebar-nav` | Primary navigation | Ẩn hoặc disabled item không thuộc quyền của role. Item MVP-2 disabled không mở page; tooltip/note có thể ghi "Dự kiến MVP-2." |
| `topbar` | Context chung | Hiển thị role/account, logout và optional "Xem website công khai". Không che unsaved changes. |
| `data-card` | Metric Dashboard | Metric click được phải route tới list đã filter. Metric không click được không được trông như button. |
| `data-table` | Danh sách | Có search/filter khi PRD yêu cầu, pagination 25 rows, sort theo date/status khi hữu ích, click row để mở detail/edit. |
| `filter-bar` | Lead, article, sample, media | Đổi filter cập nhật kết quả mà không làm mất search đang gõ. Reset xóa mọi filter và thông báo số kết quả. |
| `form-field` | Mọi editor | Label luôn hiện. Field bắt buộc có marker. Error hiện cạnh/dưới field và block publish khi field load-bearing. |
| `editor-panel` | Content/settings editor | Group field theo ý định người dùng, không theo database schema. Dirty state luôn thấy được. Rời page khi dirty phải confirm. |
| `preview-panel` | Page Content, Pricing, Article | Preview dùng draft data và không thay đổi public site. Page Content cần kiểm tra desktop/mobile ở mức nội dung. |
| `status-badge` | Entity và lead states | Luôn có text label. Đổi status phải ghi history/audit khi PRD yêu cầu. |
| `status-badge-success` | Trạng thái tốt | Dùng cho Công khai, Đã lưu, Đã chốt hoặc hoàn tất; không dùng cho warning. |
| `status-badge-warning` | Trạng thái cần chú ý | Dùng cho Nháp, Chờ liên hệ, Cần kiểm tra hoặc blocker nhẹ. |
| `status-badge-danger` | Trạng thái lỗi/rủi ro | Dùng cho lỗi, Không phù hợp, Vô hiệu hóa hoặc destructive warning. |
| `button-primary` | Save/publish/create | Chỉ disabled khi action không thể chạy. Nếu disabled, lý do phải gần đó hoặc dễ discover. |
| `button-secondary` | Preview/cancel/filter/history | Không commit thay đổi công khai. Cancel khi dirty phải confirm. |
| `button-danger` | Archive/delete/disable | Confirm bắt buộc, nêu tên object và hậu quả. MVP mặc định soft delete/archive. |
| `modal` | Confirm hoặc edit nhỏ | Chỉ một lớp modal. `Esc` đóng nếu không ở bước destructive confirmation. |
| `toast` | System feedback | Dùng cho save/publish/status change thành công và lỗi retry được. Không dùng toast làm vị trí validation duy nhất. |

## State Patterns

| State | Surface | Cách xử lý |
|---|---|---|
| Cold load | Mọi surface đã đăng nhập | Skeleton hoặc loading row có hình dạng gần final content. Không show empty state trước khi load xong. |
| Empty dashboard metric | Dashboard | Hiển thị 0 kèm link/context nếu role có thể hành động. Ví dụ: "0 lead mới." |
| No permission | Surface bị giới hạn | Ẩn khỏi nav khi có thể. Direct URL hiển thị trang no-permission và route về Dashboard. |
| Session expired | Form/editor | Giữ dữ liệu đang nhập nếu có thể. Yêu cầu login lại, sau đó quay về surface cũ. |
| Dirty draft | Editor panels | Hiển thị unsaved indicator và confirm trước khi rời page. |
| Validation error | Editor/form | Error cạnh field; summary đầu form chỉ là điều hướng phụ. Publish bị block tới khi sửa. |
| Save failed | Editor/form | Giữ toàn bộ input. Toast: "Chưa lưu được. Thử lại." Có retry. |
| Publish blocked | Page/Pricing/Article editor | Hiển thị publish checklist với field thiếu và public page bị ảnh hưởng. |
| Published | Content entity | Badge "Công khai", timestamp, last editor và link revision. |
| Hidden/archived | Content entity | Vẫn thấy qua filter trong list. Public site không hiển thị item hidden/archived. |
| Empty list | Article, sample, lead, revision, user | Giải thích list đại diện cho gì và show một action phù hợp role nếu được phép. |
| No lead matches filters | Lead list | "Không có lead phù hợp bộ lọc." Giữ filter visible và có reset. |
| Lead new queue empty | Dashboard/Lead list | Trạng thái vận hành tích cực: "Không có lead mới cần xử lý." |
| Offline/network unstable | Global | View hiện tại vẫn giữ. Mutating action fail gracefully và giữ input. |
| Revision read-only | Revision History | Nói rõ MVP-1 chỉ hỗ trợ xem/truy vết/sửa thủ công. Restore chỉ xuất hiện khi MVP-2 vào scope. |
| Media unsupported | Media field | Hiển thị định dạng/kích thước cho phép khi architecture đã có whitelist; giữ URL/file attempt vừa nhập. |

## Interaction Primitives

- Bấm hàng để mở detail/edit khi hàng là object chính.
- Row action inline được dùng trên desktop cho Edit, Preview, History, Archive. Trên touch viewport dùng overflow menu.
- Keyboard navigation phải tới mọi nav item, filter, row action, field, tab và modal control.
- `Esc` đóng modal/popover trên cùng nếu không ở destructive confirmation và clear menu đang mở.
- Publish luôn là action explicit. Preview tách khỏi Publish.
- Kéo-thả không phải primitive chính trong MVP-1. Sắp xếp dùng numeric control hoặc up/down action.
- Destructive action phải nêu entity và hậu quả trước khi commit.
- Cấm hover-only affordance trên tablet/mobile.
- Cấm infinite scroll; list lớn dùng pagination.

## Accessibility Floor

Behavioral accessibility; visual contrast thuộc `DESIGN.md`.

- Target WCAG 2.2 AA cho admin surface.
- Mọi form field có label persistent, error association và helper text khi cần.
- Focus order theo reading order: sidebar, topbar, page actions, content.
- Table header liên kết đúng với cell. Row action có accessible name bao gồm object title.
- Status badge có text, không dựa vào màu.
- Toast dùng polite live region; destructive error và validation summary chỉ assertive khi action bị block.
- Modal trap focus và trả focus về control mở modal khi đóng.
- Preview viewport toggle phải keyboard-operable và có label cho screen reader.
- Target size tối thiểu 44px cho button/action trên touch surface.

## Responsive & Platform

| Breakpoint | Hành vi |
|---|---|
| `>= 1280px` | Bề mặt authoring chính. Sidebar rộng `{spacing.sidebar-width}`; content có thể dùng layout list + detail hoặc editor + preview. |
| `1024px-1279px` | Sidebar có thể compact icon/label. Editor + preview stack nếu field cần chiều rộng. |
| `768px-1023px` | Hỗ trợ tablet cho list, update lead, edit đơn giản và kiểm tra preview. Sidebar thành drawer hoặc rail gọn. |
| `< 768px` | Chỉ hỗ trợ mobile phụ. Ưu tiên Lead list/detail/status, Dashboard read-only metrics và urgent status checks. Authoring phức tạp có thể read-only hoặc báo "hãy dùng desktop". |

Admin là responsive web app, không phải native mobile app. Không tối ưu MVP-1 quanh phone-based content authoring.

## Role and Permission Behavior

| Role | UX mặc định |
|---|---|
| Admin | Toàn bộ nav, toàn bộ MVP-1 surface, user/role management, lead access, revision access. |
| Editor | Nav nội dung: Page Content, Pricing, Sample Websites, Knowledge, basic Media. Không có Lead hoặc User Management. Revision access theo content/own scope của PRD. |
| Sales | Dashboard và Lead surfaces. Không có content publishing hoặc media management. |

Permission phải định hình navigation trước khi tạo lỗi. Người dùng nên thấy việc họ làm được trước. Direct URL vào nội dung bị hạn chế hiển thị no-permission surface mà không lộ dữ liệu ẩn.

## Publishing Safety

Publishing là interaction rủi ro cao nhất của CMS. Mọi entity có thể publish đi theo pattern:

1. Edit field trong editor panel đã group.
2. Save draft.
3. Preview draft content.
4. Chạy kiểm tra required field và format.
5. Publish.
6. Tạo revision record và hiển thị published timestamp.

Publish blocker phải nêu field thiếu và public surface bị ảnh hưởng. Không được tăng tốc publish bằng cách bỏ qua validation hoặc revision.

## Content Editing Model

Page Content dùng fixed template, không phải free-form page builder.

| Vùng chỉnh sửa | Hành vi MVP-1 |
|---|---|
| SEO | Title, meta description, slug/route khi áp dụng, preview snippet. |
| Hero | Eyebrow, title, description, CTA primary/secondary, hero media. |
| Sections | Bật/tắt section cho phép, sắp xếp item lặp lại, chỉnh field theo schema. |
| CTA | Chọn internal route hoặc external URL hợp lệ. |
| Media | URL/basic reference trong MVP-1; full library selector trong MVP-2. |

Section editor phải hiển thị tên section người dùng nhận ra trên public page, không dùng internal database name.

## Inspiration & Anti-patterns

Các pattern bị loại theo PRD:

- Free-form drag-and-drop page builder trong MVP-1, vì dễ tăng độ phức tạp và làm hỏng layout public site.
- CRM đầy đủ trong MVP-1. Lead Management chỉ là queue + lịch sử chăm sóc nhẹ.
- Approval workflow nhiều bước trong MVP-1. Direct publish là default nếu PSB không promote approval.
- Workflow notification/automation nặng trong MVP-1. Dashboard và Lead list là nguồn vận hành chính.
- Bỏ revision/audit để publish nhanh hơn. Auditability là NFR cốt lõi.

## Key Flows

### Flow 1 - UJ-1. Quang cập nhật bảng giá trước khi chạy chiến dịch

1. Quang đăng nhập trên desktop và vào Dashboard.
2. Dashboard hiển thị quick action "Sửa bảng giá" và trạng thái nội dung gần đây.
3. Quang mở Gói dịch vụ & Bảng giá.
4. Quang sửa giá gói Professional và danh sách tính năng trong editor panel.
5. Dirty state xuất hiện; Quang bấm Save draft.
6. Quang mở Preview cho Trang Giải pháp và kiểm tra cách bảng giá hiển thị trên desktop/mobile.
7. Quang bấm Publish.
8. Publish checklist kiểm tra giá, tên gói và feature bắt buộc.
9. **Climax:** Public Website hiển thị bảng giá mới và admin tạo revision record cho thay đổi.
10. Kết quả: Quang có thể gửi link public cho khách mà không cần deploy code.

Nhánh lỗi: nếu thiếu giá hoặc feature bắt buộc, Publish bị block. Checklist link về field thiếu và draft vẫn giữ nguyên.

### Flow 2 - UJ-2. Mai xuất bản bài kiến thức mới

1. Mai đăng nhập với role Editor.
2. Sidebar hiển thị Kiến thức nhưng ẩn Lead và User Management.
3. Mai mở Kiến thức và bấm "Tạo bài viết".
4. Mai nhập title, category, excerpt, content, featured image/media reference, SEO title và meta description.
5. Editor cảnh báo nếu slug trùng hoặc SEO metadata vượt khuyến nghị.
6. Mai bấm Save draft.
7. Mai preview bài viết và vị trí trong danh sách Kiến thức.
8. Mai publish hoặc để nháp.
9. **Climax:** Bài viết xuất hiện trong admin list với status "Công khai" và có thể được đánh dấu là một trong tối đa 3 bài nổi bật.
10. Kết quả: Trang Kiến thức cập nhật mà không ảnh hưởng các trang khác.

Nhánh lỗi: nếu thiếu category hoặc slug trùng, save/publish hiển thị field-level error và giữ nguyên nội dung.

### Flow 3 - UJ-3. Huy xử lý lead tư vấn mới

1. Huy đăng nhập với role Sales.
2. Dashboard nhấn mạnh lead mới và số lead chờ liên hệ.
3. Huy mở Lead tư vấn từ metric, danh sách đã filter trạng thái "Mới".
4. Huy mở detail của một lead.
5. Huy xem dữ liệu form gốc, phone/email, source, ngân sách và nhu cầu.
6. Huy gọi khách ngoài hệ thống.
7. Huy thêm ghi chú và đổi status sang "Đã liên hệ" hoặc "Đang tư vấn".
8. **Climax:** Lead rời khỏi queue "Mới" và detail hiển thị note/status history.
9. Kết quả: PSB biết lead nào còn cần follow-up.

Nhánh lỗi: nếu đổi status lỗi, status mới chưa commit; note text vẫn giữ để Huy retry.

### Flow 4 - UJ-4. Quang truy vết nội dung sửa nhầm và khôi phục ở MVP-2

1. Quang phát hiện một section sai trên Trang chủ.
2. Quang mở Lịch sử chỉnh sửa.
3. Quang filter theo entity type Page Content và page Trang chủ.
4. Quang mở revision liên quan.
5. MVP-1 hiển thị người sửa, thời điểm sửa và snapshot trước/sau.
6. Quang quay lại Page Editor và sửa thủ công nội dung đúng.
7. **Climax:** Thay đổi sai được truy vết và bản sửa tạo revision record mới.
8. Ở MVP-2, Quang có thể chọn revision ổn định và restore trực tiếp.
9. Kết quả: rủi ro vận hành giảm khi nhiều người cùng quản trị content.

Nhánh lỗi: nếu không tìm thấy revision liên quan, Quang reset filter và sort theo thay đổi gần nhất; MVP-1 không hiện restore button.

### Flow 5 - Admin tạo tài khoản cho người dùng mới

1. Admin mở Người dùng & phân quyền.
2. Admin bấm "Tạo tài khoản".
3. Admin nhập name/email và chọn role Admin, Editor hoặc Sales.
4. Form giải thích quyền truy cập của role vừa chọn.
5. Admin lưu.
6. **Climax:** User xuất hiện trong account list với role badge và active state đúng.
7. Kết quả: người dùng mới có thể đăng nhập với access scope dự định.

Nhánh lỗi: email trùng block save bằng field-level error; không tạo partial account.

## Open Questions

1. Preview implementation: in-admin preview, protected draft route hay staging URL?
2. MVP-1 media handling: URL-only, basic upload hay cả hai?
3. Editor direct publish có giữ là default MVP-1 không?
4. Lead notification/export có cần promote vào MVP-1 không?
