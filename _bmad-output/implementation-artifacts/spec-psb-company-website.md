---
title: 'Website dịch vụ công ty PSB'
type: 'feature'
created: '2026-06-18'
status: 'in-review'
baseline_commit: 'NO_VCS'
context: []
---

<frozen-after-approval reason="human-owned intent - do not modify unless human renegotiates">

## Intent

**Problem:** PSB cần một website để khách hàng hiểu nhanh công ty là ai, cung cấp dịch vụ gì, phù hợp với nhóm khách nào, giá khoảng bao nhiêu và liên hệ tư vấn ra sao. Repo hiện chưa có ứng dụng UI, còn file Word là nguồn nội dung chính cho cấu trúc website.

**Approach:** Dựng website bằng Astro + Tailwind CSS, phong cách hiện đại, sáng, màu chủ đạo vàng nhẹ. Website gồm 6 trang: Trang chủ, Giải pháp, Website mẫu, Kiến thức, Giới thiệu, Liên hệ; các thông tin lặp lại như tên công ty, hotline, email, địa chỉ, kênh liên hệ và gói dịch vụ phải lấy từ config/data dùng chung.

## Boundaries & Constraints

**Always:** Ưu tiên mobile vì phần lớn khách có thể xem bằng điện thoại. Navigation phải có đủ 6 trang. Các vùng ảnh trong Word được thể hiện bằng div placeholder có caption rõ. CTA, bảng giá, website mẫu, FAQ, form liên hệ và nội dung cho nhóm môi giới BĐS, kế toán, luật sư, chủ doanh nghiệp phải xuất hiện đúng trang. Bảng màu dùng vàng rất nhẹ, trắng, xám ấm và màu nhấn tiết chế để tránh đơn sắc.

**Ask First:** Hỏi trước nếu cần backend gửi form, CRM, Zalo/Facebook thật, analytics, thanh toán, ảnh thật, số điện thoại/email/địa chỉ chính thức, hoặc thay đổi cấu trúc menu so với file Word.

**Never:** Không làm landing page chung chung thay cho website thật. Không lấy ảnh stock từ internet khi chưa được yêu cầu. Không hardcode thông tin công ty ở nhiều nơi. Không dùng giao diện tối màu, gradient tím/xanh đậm, beige đơn sắc, hoặc card lồng card.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Desktop visit | Mở website trên màn hình lớn | Header, hero, section, bảng giá và grid card cân bằng | Text không tràn hoặc chồng nhau |
| Mobile visit | Mở website bằng điện thoại | Menu mobile dùng được; card, form, bảng xếp dọc dễ đọc | Không có tràn ngang |
| Page navigation | Bấm menu 6 trang | Route đúng: `/`, `/giai-phap`, `/website-mau`, `/kien-thuc`, `/gioi-thieu`, `/lien-he` | Link hover/focus rõ |
| UI-only forms | Điền form liên hệ/tải tài liệu | Field và nút gửi hiển thị đầy đủ, chưa cần backend | Không crash khi bấm gửi |

</frozen-after-approval>

## Code Map

- `package.json` -- scripts và dependencies Astro/Tailwind.
- `astro.config.mjs`, `tailwind.config.mjs`, `postcss.config.mjs`, `tsconfig.json` -- cấu hình nền tảng.
- `src/config/site.ts` -- thông tin công ty và liên hệ dùng chung.
- `src/data/content.ts` -- gói dịch vụ, nhóm khách hàng, website mẫu, FAQ, bài viết mẫu.
- `src/layouts/BaseLayout.astro` -- HTML shell, SEO cơ bản, header/footer.
- `src/components/*` -- header, footer, CTA, card, bảng giá, FAQ, form, placeholder ảnh.
- `src/pages/*.astro` -- 6 trang theo file Word.
- `src/styles/global.css` -- Tailwind layers và CSS bổ trợ.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `astro.config.mjs`, `tailwind.config.mjs`, `tsconfig.json` -- tạo project Astro/Tailwind trong repo hiện tại.
- [x] `src/config/site.ts`, `src/data/content.ts` -- đưa dữ liệu lặp lại và nội dung Word vào config/data.
- [x] `src/layouts/BaseLayout.astro`, `src/components/*` -- xây hệ component nhỏ, đồng nhất, mobile-first.
- [x] `src/pages/index.astro` -- dựng trang chủ: hero, nhóm khách, lợi ích, bảng giá, quy trình, website mẫu, giá trị, CTA cuối.
- [x] `src/pages/giai-phap.astro` -- dựng service catalog, phân nhóm khách, so sánh gói, kết quả, quy trình, FAQ, CTA.
- [x] `src/pages/website-mau.astro` -- dựng thư viện mẫu ưu tiên mobile, card demo, carousel placeholder, so sánh nhanh, CTA.
- [x] `src/pages/kien-thuc.astro` -- dựng hero tìm kiếm, bài nổi bật, chuyên mục, danh sách bài, form tài liệu miễn phí, CTA.
- [x] `src/pages/gioi-thieu.astro` -- dựng hero, câu chuyện, triết lý, giá trị, tầm nhìn, đội ngũ, timeline, CTA.
- [x] `src/pages/lien-he.astro` -- dựng hero, lợi ích, form tư vấn, liên hệ nhanh, giờ làm việc, FAQ, CTA.
- [x] `README.md` -- ghi cách chạy local và nơi sửa config.

**Acceptance Criteria:**
- Given repo chưa có app, when chạy `npm install` và `npm run build`, then Astro build thành công.
- Given người dùng bấm menu, when truy cập 6 route chính, then không có link nội bộ lỗi.
- Given thay đổi hotline/email trong `src/config/site.ts`, when build lại, then header/footer/liên hệ dùng giá trị mới.
- Given viewport mobile, when xem Website mẫu và Liên hệ, then card/form xếp dọc, không tràn ngang, CTA dễ thao tác.
- Given đối chiếu file Word, when kiểm tra 6 trang, then mỗi section bắt buộc được thể hiện bằng prose, card, table, FAQ, form hoặc placeholder ảnh phù hợp.

## Spec Change Log

## Design Notes

Giao diện nên giống website dịch vụ chuyên nghiệp: sáng, rõ dịch vụ, giàu niềm tin, không quá trang trí. Card radius tối đa 8px. Placeholder ảnh dùng tỷ lệ cố định và caption như "Placeholder: Founder tư vấn khách hàng".

## Verification

**Commands:**
- `npm install` -- expected: cài được dependencies.
- `npm run check` -- expected: Astro diagnostics không có lỗi/cảnh báo/hint.
- `npm run build` -- expected: build Astro thành công.
- `npm run dev -- --host 127.0.0.1` -- expected: server local chạy được để kiểm tra UI.

**Manual checks (if no CLI):**
- Mở desktop và mobile viewport, kiểm tra 6 route, header/footer, CTA, table, FAQ, form, và text không overlap.
