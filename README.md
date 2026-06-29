# Website PSB

Website giới thiệu dịch vụ xây dựng Website & Personal Branding System cho công ty PSB.

## Công nghệ

- Astro
- Tailwind CSS
- Lucide Astro

## Chạy local

```bash
npm install
npm run dev
```

Build production:

```bash
npm run build
```

## Admin local

Sao chép `.env.example` thành `.env` và điền các biến server:

```bash
DATABASE_URL=postgresql://user:password@localhost:5432/psb_web
BETTER_AUTH_SECRET=replace-with-at-least-32-random-characters
BETTER_AUTH_URL=http://127.0.0.1:4321
```

Khởi tạo database và tài khoản nội bộ đầu tiên:

```bash
npm run db:migrate
npm run admin:create
```

`admin:create` dùng thêm `PSB_ADMIN_EMAIL`, `PSB_ADMIN_PASSWORD` và `PSB_ADMIN_NAME`.
Nếu email đã tồn tại và cần được promote thành bootstrap Admin, đặt `PSB_ADMIN_ALLOW_PROMOTE_EXISTING=true` cho đúng lần chạy có chủ ý đó.
Đặt các biến này trong môi trường chạy lệnh hoặc trong `.env` local, nhưng không commit giá trị thật.

Playwright auth E2E cần `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PSB_TEST_ADMIN_EMAIL` và `PSB_TEST_ADMIN_PASSWORD`.
Playwright role-shell E2E cần thêm `PSB_TEST_EDITOR_EMAIL`, `PSB_TEST_EDITOR_PASSWORD`, `PSB_TEST_SALES_EMAIL` và `PSB_TEST_SALES_PASSWORD`.
Nếu thiếu database ở local, các luồng DB-backed sẽ được skip; trong CI, thiếu môi trường auth/role E2E sẽ làm test fail.

## Nơi chỉnh thông tin

- Thông tin công ty, hotline, email, địa chỉ: `src/config/site.ts`
- Gói dịch vụ, bảng giá, FAQ, website mẫu, bài viết mẫu: `src/data/content.ts`
- Trang nội dung chính: `src/pages/`

Hiện tại các vùng ảnh đang là placeholder theo yêu cầu. Khi có ảnh thật, thay thế tại các component/page đang dùng `ImagePlaceholder`.
