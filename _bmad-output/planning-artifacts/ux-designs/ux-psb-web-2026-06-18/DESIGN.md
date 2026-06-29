---
name: PSB Admin
description: Visual identity cho bề mặt quản trị nội bộ của PSB, kế thừa brand public site và chuyển thành ngôn ngữ CMS/lead-management yên, rõ, có mật độ thông tin cao.
status: draft
sources:
  - "{planning_artifacts}/prds/prd-psb-admin-2026-06-18/prd.md"
  - "{planning_artifacts}/prds/prd-psb-admin-2026-06-18/addendum.md"
  - "src/styles/global.css"
  - "src/config/site.ts"
updated: 2026-06-18
colors:
  surface-base: '#F7F8F5'
  surface-page: '#FFFFFF'
  surface-subtle: '#FFFDF5'
  surface-panel: '#FFFFFF'
  surface-raised: '#FFFFFF'
  ink-primary: '#1D2320'
  ink-secondary: '#3F4742'
  ink-muted: '#6F7770'
  ink-disabled: '#A3AAA4'
  border-default: '#DDE4DC'
  border-strong: '#BFC9BF'
  brand-honey: '#F5B83F'
  brand-honey-muted: '#FFF4CB'
  brand-honey-strong: '#B7791F'
  success: '#1F8A70'
  success-muted: '#E8F6F1'
  info: '#24566F'
  info-muted: '#E8F1F5'
  warning: '#B7791F'
  warning-muted: '#FFF7E0'
  danger: '#B42318'
  danger-muted: '#FEF3F2'
  focus-ring: '#24566F'
  overlay: '#1D232066'
typography:
  page-title:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 28px
    fontWeight: '800'
    lineHeight: '1.2'
    letterSpacing: '0'
  section-title:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 20px
    fontWeight: '800'
    lineHeight: '1.3'
    letterSpacing: '0'
  card-title:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 16px
    fontWeight: '700'
    lineHeight: '1.4'
    letterSpacing: '0'
  body:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.6'
    letterSpacing: '0'
  body-strong:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 14px
    fontWeight: '700'
    lineHeight: '1.5'
    letterSpacing: '0'
  table:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.45'
    letterSpacing: '0'
  label:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 13px
    fontWeight: '700'
    lineHeight: '1.4'
    letterSpacing: '0'
  caption:
    fontFamily: 'Inter, Segoe UI, ui-sans-serif, system-ui, sans-serif'
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1.4'
    letterSpacing: '0'
rounded:
  sm: 6px
  md: 8px
  lg: 10px
  xl: 12px
  full: 9999px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 20px
  '6': 24px
  '8': 32px
  '10': 40px
  '12': 48px
  sidebar-width: 264px
  topbar-height: 64px
  content-max: 1440px
components:
  app-shell:
    background: '{colors.surface-base}'
    foreground: '{colors.ink-primary}'
    sidebarWidth: '{spacing.sidebar-width}'
    topbarHeight: '{spacing.topbar-height}'
  sidebar-nav:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    activeBackground: '{colors.brand-honey-muted}'
    activeForeground: '{colors.ink-primary}'
    radius: '{rounded.md}'
  topbar:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    height: '{spacing.topbar-height}'
  button-primary:
    background: '{colors.ink-primary}'
    foreground: '#FFFFFF'
    hoverBackground: '{colors.ink-secondary}'
    radius: '{rounded.md}'
  button-secondary:
    background: '{colors.surface-panel}'
    foreground: '{colors.ink-primary}'
    border: '{colors.border-default}'
    hoverBackground: '{colors.surface-subtle}'
    radius: '{rounded.md}'
  button-danger:
    background: '{colors.danger}'
    foreground: '#FFFFFF'
    radius: '{rounded.md}'
  data-card:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    radius: '{rounded.md}'
    shadow: '0 1px 2px rgba(29, 35, 32, 0.06)'
  data-table:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    headerBackground: '{colors.surface-subtle}'
    rowHover: '#FAFBF8'
    radius: '{rounded.md}'
  filter-bar:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    radius: '{rounded.md}'
  form-field:
    background: '#FFFFFF'
    foreground: '{colors.ink-primary}'
    border: '{colors.border-default}'
    focusBorder: '{colors.brand-honey}'
    focusRing: 'rgba(245, 184, 63, 0.22)'
    radius: '{rounded.md}'
  editor-panel:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    radius: '{rounded.lg}'
  preview-panel:
    background: '#FFFFFF'
    border: '{colors.border-default}'
    radius: '{rounded.lg}'
  status-badge:
    background: '{colors.surface-subtle}'
    foreground: '{colors.ink-secondary}'
    radius: '{rounded.full}'
  status-badge-success:
    background: '{colors.success-muted}'
    foreground: '{colors.success}'
    radius: '{rounded.full}'
  status-badge-warning:
    background: '{colors.warning-muted}'
    foreground: '{colors.warning}'
    radius: '{rounded.full}'
  status-badge-danger:
    background: '{colors.danger-muted}'
    foreground: '{colors.danger}'
    radius: '{rounded.full}'
  modal:
    background: '{colors.surface-panel}'
    border: '{colors.border-default}'
    radius: '{rounded.lg}'
    overlay: '{colors.overlay}'
  toast:
    background: '{colors.ink-primary}'
    foreground: '#FFFFFF'
    radius: '{rounded.md}'
---

# PSB Admin - Design Spine

## Brand & Style

PSB Admin chuyển ngôn ngữ thương hiệu hiện có của public site vào một công cụ vận hành nội bộ. Public site dùng honey, ink, mint và nền trắng ấm để tạo cảm giác tin cậy cho khách hàng; admin giữ các tín hiệu đó nhưng giảm độ nổi để phù hợp với việc sửa bảng giá, xuất bản nội dung, xử lý lead và truy vết thay đổi.

Tư thế thị giác: rõ ràng, điềm tĩnh, chính xác. Bề mặt admin ưu tiên danh sách dễ quét, form phân nhóm tốt, preview rõ, trạng thái dễ hiểu và validation không mơ hồ. Không dùng bố cục hero/landing-page trong `/admin`; đây là nơi làm việc lặp lại nhiều lần, không phải nơi thuyết phục khách hàng.

[ASSUMPTION] MVP-1 chưa chọn UI system bên ngoài. Astro + Tailwind là bối cảnh triển khai; `DESIGN.md` định nghĩa brand layer và component appearance.

## Colors

Bảng màu kế thừa theme PSB hiện tại và bổ sung token cho trạng thái vận hành.

- **Ink (`{colors.ink-primary}` / `{colors.ink-secondary}` / `{colors.ink-muted}`)** là màu làm việc chính cho tiêu đề, table, nav, form label và primary action.
- **Honey (`{colors.brand-honey}` / `{colors.brand-honey-muted}`)** là accent brand. Trong admin, honey dùng cho active nav, focus hint, selected item và highlight nhẹ; không dùng làm màu trang trí lớn.
- **Mint success (`{colors.success}`)** xác nhận thao tác đã xong: đã lưu, đã publish, đã liên hệ, đã chốt.
- **Skyline info (`{colors.info}`)** dùng cho trạng thái thông tin trung tính như preview, read-only history hoặc system note.
- **Warning và danger** chỉ dùng cho publish blocker, validation, destructive action, session expiry và lỗi liên quan dữ liệu nhạy cảm.
- **Surfaces**: `{colors.surface-base}` cho nền page, `{colors.surface-panel}` cho panel làm việc, `{colors.surface-subtle}` cho table header, selected row và group nền nhẹ.

Contrast floor: text chính trên panel/page phải đạt WCAG AA. White text trên `{colors.ink-primary}` và focus ring `{colors.focus-ring}` là tổ hợp load-bearing, không được làm nhạt.

Tránh gradient, khối màu trang trí và trạng thái chỉ dựa vào màu. Mọi trạng thái phải có text label.

## Typography

Inter là font sản phẩm, khớp public site. Admin dùng ramp nhỏ và dày hơn public site.

- `page-title` đặt tên surface hiện tại và chỉ xuất hiện một lần trên page.
- `section-title` đặt tên nhóm editor lớn như SEO, Hero, Sections, Pricing hoặc Lead Notes.
- `card-title` dùng cho dashboard module, stat card và panel nhỏ.
- `body` và `table` là phần lớn nội dung sản phẩm.
- `label` dùng cho form label và table header.
- `caption` dùng cho metadata: "Cập nhật 18/06/2026 bởi Quang", helper text, file size, source và read-only note.

Không dùng display typography trong admin. Không đưa hero-scale type của public site vào `/admin`.

## Layout & Spacing

App shell gồm sidebar cố định trên desktop, topbar cho context/action chung và main content giới hạn bởi `{spacing.content-max}`. Spacing dùng thang 4px, các bước thường dùng là 8, 12, 16, 20, 24, 32 và 40.

Desktop authoring surface có thể chia hai vùng chức năng:

- Vùng làm việc chính: table, form, editor hoặc lead detail.
- Vùng phụ: preview, publish checklist, status summary hoặc recent revisions.

Không đặt card trong card. Chỉ dùng panel khi đó là một vùng công cụ thật: list, editor, preview, metrics, detail drawer, modal. Section page không tự biến thành card nếu chỉ để trang trí.

Table phải hỗ trợ horizontal overflow. Form dùng group panel với label rõ và helper/error text gần field. Trường nội dung dài có thể rộng hơn, nhưng action bar phải dễ thấy ở đầu/cuối hoặc sticky khi cần.

## Elevation & Depth

Depth phục vụ chức năng, không dùng trang trí.

- `{components.data-card}` và table panel có shadow rất nhẹ để tách khỏi nền page.
- Border là cơ chế phân cấp chính.
- Overlay chỉ dùng cho modal/sheet.
- Tránh nhiều lớp shadow, card nổi kiểu marketing và surface bóng.

## Shapes

Public site đang dùng corner 8px; admin giữ `{rounded.md}` làm mặc định.

- `{rounded.sm}` cho control nhỏ và input nhỏ.
- `{rounded.md}` cho button, row, badge và card.
- `{rounded.lg}` cho modal, editor panel và preview panel.
- `{rounded.full}` chỉ dùng cho status badge và counter nhỏ.

## Components

Visual specs nằm ở đây; behavior nằm trong `EXPERIENCE.md`.

| Component | Quy ước thị giác |
|---|---|
| `app-shell` | `{components.app-shell}`. Nền page yên, panel nội dung màu trắng. Sidebar và topbar cố định trên desktop. |
| `sidebar-nav` | `{components.sidebar-nav}`. Item active dùng honey-muted và ink text. Item MVP-2 disabled dùng muted text, không có active fill. |
| `topbar` | `{components.topbar}`. Chứa user/role, shortcut xem public site và context action khi cần. |
| `button-primary` | `{components.button-primary}`. Dùng cho Save, Publish, Create và hành động chính. Mỗi panel footer chỉ có một primary action. |
| `button-secondary` | `{components.button-secondary}`. Dùng cho Preview, Cancel, Filter, Reset, View history và hành động chưa commit. |
| `button-danger` | `{components.button-danger}`. Chỉ dùng cho archive, disable account, xóa media destructive hoặc restore-confirmed destructive path. |
| `data-card` | `{components.data-card}`. Metric dashboard và summary nhỏ. Không dùng card marketing quá lớn. |
| `data-table` | `{components.data-table}`. Row dày vừa phải, header rõ, hover row, pagination footer và empty state bên trong table boundary. |
| `filter-bar` | `{components.filter-bar}`. Search, status filter, date range, role filter và reset action. |
| `form-field` | `{components.form-field}`. Label trên field, helper/error dưới field. Focus dùng honey ring; error dùng danger border và message. |
| `editor-panel` | `{components.editor-panel}`. Dùng cho Page Content, Pricing, Sample Website, Knowledge Article và Settings editor. |
| `preview-panel` | `{components.preview-panel}`. Khung preview trắng, có desktop/tablet/mobile toggle khi surface yêu cầu. |
| `status-badge` | `{components.status-badge}`. Badge trung tính, luôn có text. |
| `status-badge-success` | `{components.status-badge-success}`. Dùng cho trạng thái đã lưu, công khai, đã chốt hoặc hoàn tất. |
| `status-badge-warning` | `{components.status-badge-warning}`. Dùng cho nháp, cần kiểm tra, chờ liên hệ hoặc blocker chưa nghiêm trọng. |
| `status-badge-danger` | `{components.status-badge-danger}`. Dùng cho lỗi, không phù hợp, bị vô hiệu hóa hoặc destructive warning. |
| `modal` | `{components.modal}`. Dùng cho confirmation, create/edit entity nhỏ, đổi quyền và destructive action. |
| `toast` | `{components.toast}`. Feedback ngắn sau save, publish, đổi trạng thái hoặc lỗi retry được. |

## Do's and Don'ts

| Nên | Tránh |
|---|---|
| Kế thừa PSB ink/honey/mint/skyline từ public site | Đổi admin thành một brand khác |
| Dùng table, filter và form group cho công việc lặp lại | Dùng hero landing-page trong admin |
| Dùng honey cho active/focus/brand accent | Dùng honey cho mọi trạng thái hoặc mảng trang trí lớn |
| Hiển thị validation cạnh field liên quan | Chỉ báo lỗi bằng toast chung chung |
| Gắn text label cho mọi trạng thái | Dựa vào màu để truyền trạng thái |
| Ẩn hoặc disabled rõ ràng item MVP-2 | Làm feature deferred trông như đã dùng được |
| Dùng 8px corner làm mặc định | Chuyển sang UI nhiều pill/card bo lớn |
| Giữ dirty state sau save lỗi | Clear form sau lỗi |
