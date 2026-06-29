import type { PageSeoHeroValues } from "./content.types";
import type { FixedPublicPageKey } from "./page-registry";

const pageSeoHeroDefaults = {
  home: {
    pageSlug: "home",
    seoTitle: "Trang chủ",
    metaDescription:
      "PSB giúp chuyên gia xây dựng Website và Personal Branding System để tăng uy tín, thu hút khách hàng và phát triển thương hiệu dài hạn.",
    heroEyebrow: "Website & Personal Branding System",
    heroTitle: "Biến thương hiệu cá nhân thành tài sản kinh doanh trên Internet",
    heroDescription:
      "PSB giúp môi giới bất động sản, kế toán dịch vụ và luật sư sở hữu một hệ thống hoạt động 24/7 để giới thiệu năng lực và tạo cơ hội kinh doanh mới.",
    primaryCtaLabel: "Xem bảng giá",
    primaryCtaHref: "/giai-phap#bang-gia",
    secondaryCtaLabel: "Đăng ký tư vấn",
    secondaryCtaHref: "/lien-he",
    heroMediaRef: "",
  },
  "giai-phap": {
    pageSlug: "giai-phap",
    seoTitle: "Giải pháp",
    metaDescription:
      "Chọn giải pháp website và thương hiệu cá nhân phù hợp với giai đoạn phát triển của bạn.",
    heroEyebrow: "Service catalog",
    heroTitle: "Giải pháp xây dựng Website & Thương hiệu cá nhân",
    heroDescription:
      "Chọn đúng giải pháp phù hợp với giai đoạn phát triển của bạn, từ website giới thiệu đến hệ thống Personal Branding dài hạn.",
    primaryCtaLabel: "Xem gói dịch vụ",
    primaryCtaHref: "#bang-gia",
    secondaryCtaLabel: "Nhận tư vấn",
    secondaryCtaHref: "/lien-he",
    heroMediaRef: "",
  },
  "website-mau": {
    pageSlug: "website-mau",
    seoTitle: "Website mẫu",
    metaDescription:
      "Thư viện website mẫu cho môi giới bất động sản, kế toán, luật sư và chủ doanh nghiệp.",
    heroEyebrow: "Thư viện website mẫu",
    heroTitle: "Chọn Website Phù Hợp Với Ngành Nghề Của Bạn",
    heroDescription:
      "Website được thiết kế riêng cho môi giới bất động sản, kế toán, luật sư và chủ doanh nghiệp, giúp khách hàng hình dung nhanh điều họ muốn xây dựng.",
    primaryCtaLabel: "Xem website mẫu",
    primaryCtaHref: "#thu-vien",
    secondaryCtaLabel: "Nhận tư vấn",
    secondaryCtaHref: "/lien-he",
    heroMediaRef: "",
  },
  "kien-thuc": {
    pageSlug: "kien-thuc",
    seoTitle: "Kiến thức",
    metaDescription:
      "Thư viện kiến thức xây dựng thương hiệu cá nhân, website, marketing và phát triển khách hàng cho chuyên gia.",
    heroEyebrow: "Thư viện kiến thức",
    heroTitle: "Thư Viện Kiến Thức Xây Dựng Thương Hiệu Cá Nhân",
    heroDescription:
      "Chia sẻ kinh nghiệm thực chiến về Website, Personal Branding, Marketing và phát triển khách hàng dành cho môi giới BĐS, kế toán, luật sư và chủ doanh nghiệp.",
    primaryCtaLabel: "Xem bài viết",
    primaryCtaHref: "#bai-viet",
    secondaryCtaLabel: "Đăng ký tư vấn",
    secondaryCtaHref: "/lien-he",
    heroMediaRef: "",
  },
  "gioi-thieu": {
    pageSlug: "gioi-thieu",
    seoTitle: "Giới thiệu",
    metaDescription:
      "Câu chuyện PSB và triết lý xây dựng tài sản thương hiệu cá nhân cho chuyên gia.",
    heroEyebrow: "Về PSB",
    heroTitle: "Chúng tôi giúp chuyên gia xây dựng thương hiệu cá nhân trên Internet",
    heroDescription:
      "Website không phải là đích đến. Đó là nền tảng để tạo dựng niềm tin và phát triển sự nghiệp.",
    primaryCtaLabel: "Xem dịch vụ",
    primaryCtaHref: "/giai-phap",
    secondaryCtaLabel: "Đăng ký tư vấn",
    secondaryCtaHref: "/lien-he",
    heroMediaRef: "",
  },
  "lien-he": {
    pageSlug: "lien-he",
    seoTitle: "Liên hệ",
    metaDescription:
      "Đăng ký tư vấn miễn phí với PSB để bắt đầu xây dựng website và thương hiệu cá nhân.",
    heroEyebrow: "Liên hệ PSB",
    heroTitle: "Hãy Bắt Đầu Xây Dựng Thương Hiệu Cá Nhân Ngay Hôm Nay",
    heroDescription:
      "Dù bạn là môi giới bất động sản, kế toán dịch vụ, luật sư hay chủ doanh nghiệp, PSB sẵn sàng đồng hành để xây dựng Website & Personal Branding System phù hợp với mục tiêu của bạn.",
    primaryCtaLabel: "Đăng ký tư vấn miễn phí",
    primaryCtaHref: "#form-tu-van",
    secondaryCtaLabel: "Nhận bảng giá chi tiết",
    secondaryCtaHref: "/giai-phap#bang-gia",
    heroMediaRef: "",
  },
} as const satisfies Record<FixedPublicPageKey, PageSeoHeroValues>;

export function getDefaultPageSeoHeroValues(
  pageSlug: FixedPublicPageKey,
): PageSeoHeroValues {
  return { ...pageSeoHeroDefaults[pageSlug] };
}
