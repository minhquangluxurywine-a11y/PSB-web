import type {
  PageSectionDefinition,
  PageSectionDraft,
  PageSectionFieldDefinition,
  PageSectionItemDefinition,
  PageSectionItemDraft,
  PageSectionsDraftState,
  PageSectionsPublishValidationResult,
  PageSeoHeroValues,
} from "./content.types";
import {
  getFixedPublicPageBySlug,
  isFixedPublicPageKey,
  type FixedPublicPageKey,
} from "./page-registry";

interface ValidationIssue {
  path: string;
  message: string;
}

interface ValidationResult {
  success: boolean;
  value?: PageSectionsDraftState;
  issues: ValidationIssue[];
}

type SectionDefaults = Record<FixedPublicPageKey, PageSectionDefinition[]>;

const titleField = (
  defaultValue: string,
  label = "Tiêu đề section",
): PageSectionFieldDefinition => ({
  key: "title",
  label,
  type: "text",
  requiredForPublish: true,
  maxLength: 180,
  defaultValue,
});

const descriptionField = (
  defaultValue: string,
  label = "Mô tả",
): PageSectionFieldDefinition => ({
  key: "description",
  label,
  type: "textarea",
  maxLength: 600,
  defaultValue,
});

const ctaLabelField = (
  defaultValue: string,
  key = "primaryCtaLabel",
  label = "Nhãn CTA chính",
): PageSectionFieldDefinition => ({
  key,
  label,
  type: "text",
  requiredForPublish: true,
  maxLength: 80,
  defaultValue,
});

const ctaHrefField = (
  defaultValue: string,
  key = "primaryCtaHref",
  label = "URL CTA chính",
): PageSectionFieldDefinition => ({
  key,
  label,
  type: "url",
  requiredForPublish: true,
  maxLength: 2048,
  defaultValue,
});

const itemTitleField = (defaultValue = ""): PageSectionFieldDefinition => ({
  key: "title",
  label: "Tiêu đề item",
  type: "text",
  requiredForPublish: true,
  maxLength: 140,
  defaultValue,
});

const itemDescriptionField = (defaultValue = ""): PageSectionFieldDefinition => ({
  key: "description",
  label: "Mô tả item",
  type: "textarea",
  requiredForPublish: true,
  maxLength: 500,
  defaultValue,
});

function textItem(
  id: string,
  label: string,
  order: number,
  title: string,
  description: string,
): PageSectionItemDefinition {
  return {
    id,
    label,
    order,
    fields: [itemTitleField(title), itemDescriptionField(description)],
  };
}

function section(input: PageSectionDefinition): PageSectionDefinition {
  return input;
}

const sectionDefinitions = {
  home: [
    section({
      key: "audience-group",
      label: "Nhóm khách hàng",
      description: "Các nhóm khách hàng PSB phục vụ trên Trang chủ.",
      order: 10,
      canDisable: true,
      fields: [
        titleField("Khách hàng của PSB"),
        descriptionField("Những nhóm chuyên gia phù hợp với website personal branding."),
      ],
      items: [
        textItem("real-estate", "Môi giới BĐS", 10, "Môi giới BĐS", "Tăng niềm tin với khách mua, chủ nhà và nhà đầu tư."),
        textItem("accounting", "Kế toán dịch vụ", 20, "Kế toán dịch vụ", "Giới thiệu dịch vụ rõ ràng và tạo uy tín với doanh nghiệp nhỏ."),
        textItem("lawyer", "Luật sư", 30, "Luật sư", "Thể hiện chuyên môn và tăng độ tin cậy trước cuộc hẹn đầu tiên."),
        textItem("business-owner", "Chủ doanh nghiệp", 40, "Chủ doanh nghiệp", "Biến kinh nghiệm cá nhân thành tài sản thương hiệu dài hạn."),
      ],
    }),
    section({
      key: "benefits",
      label: "Lợi ích",
      order: 20,
      canDisable: true,
      fields: [titleField("Vì sao cần website personal branding")],
      items: [
        textItem("trust", "Tăng uy tín", 10, "Tăng uy tín", "Khách hàng tin tưởng hơn khi tìm hiểu về bạn."),
        textItem("profile", "Hồ sơ 24/7", 20, "Hồ sơ năng lực 24/7", "Website hoạt động như hồ sơ chuyên nghiệp luôn sẵn sàng."),
        textItem("leads", "Thu hút khách hàng", 30, "Thu hút khách hàng tiềm năng", "Tạo thêm cơ hội từ online."),
      ],
    }),
    section({
      key: "service-packages",
      label: "Gói dịch vụ",
      order: 30,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Gói dịch vụ phù hợp từng giai đoạn"),
        descriptionField("Các gói website và personal branding chính của PSB."),
      ],
      items: [
        textItem("starter", "Starter", 10, "Starter", "Website giới thiệu chuyên nghiệp."),
        textItem("professional", "Professional", 20, "Professional", "Nền tảng bán hàng và nội dung đều đặn."),
        textItem("authority", "Authority", 30, "Authority", "Hệ thống thương hiệu cá nhân có SEO và CRM."),
      ],
    }),
    section({
      key: "process",
      label: "Quy trình",
      order: 40,
      canDisable: true,
      fields: [titleField("Quy trình triển khai rõ ràng")],
      items: [
        textItem("consult", "Tư vấn", 10, "Tư vấn", "Hiểu mục tiêu và nhu cầu của bạn."),
        textItem("solution", "Giải pháp", 20, "Giải pháp", "Đề xuất gói dịch vụ phù hợp."),
        textItem("handover", "Bàn giao", 30, "Bàn giao", "Kiểm tra, nghiệm thu và hướng dẫn."),
      ],
    }),
    section({
      key: "featured-samples",
      label: "Website mẫu nổi bật",
      order: 50,
      canDisable: true,
      fields: [
        titleField("Website mẫu nổi bật"),
        descriptionField("Một số mẫu để khách hàng hình dung nhanh phong cách triển khai."),
      ],
      items: [
        textItem("bds-premium", "BĐS Premium", 10, "BĐS Premium", "Mẫu cho môi giới bất động sản."),
        textItem("tax-pro", "Tax Pro", 20, "Tax Pro", "Mẫu cho kế toán dịch vụ."),
        textItem("law-expert", "Law Expert", 30, "Law Expert", "Mẫu cho luật sư."),
      ],
    }),
    section({
      key: "psb-values",
      label: "Giá trị PSB",
      order: 60,
      canDisable: true,
      fields: [titleField("PSB tạo ra giá trị gì")],
      items: [
        textItem("trust", "Xây dựng uy tín", 10, "Xây dựng uy tín", "Tạo niềm tin ngay từ lần đầu khách hàng tìm hiểu."),
        textItem("opportunity", "Thu hút cơ hội", 20, "Thu hút nhiều cơ hội hơn", "Website giúp khách hàng dễ dàng tìm thấy và kết nối."),
        textItem("growth", "Phát triển dài hạn", 30, "Phát triển thương hiệu dài hạn", "Thương hiệu cá nhân là tài sản tích lũy theo thời gian."),
      ],
    }),
    section({
      key: "commitments",
      label: "Cam kết",
      order: 70,
      canDisable: true,
      fields: [titleField("Cam kết của PSB")],
      items: [
        textItem("consulting", "Tư vấn đúng nhu cầu", 10, "Tư vấn đúng nhu cầu", "Không bán gói khi không phù hợp."),
        textItem("transparent", "Báo giá minh bạch", 20, "Báo giá minh bạch", "Chi phí và phạm vi rõ ràng."),
        textItem("support", "Hỗ trợ sau bàn giao", 30, "Hỗ trợ sau bàn giao", "Đồng hành để website vận hành ổn định."),
      ],
    }),
    section({
      key: "final-cta",
      label: "CTA cuối trang",
      order: 80,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Bắt đầu từ một cuộc trò chuyện"),
        descriptionField("PSB sẵn sàng tư vấn giải pháp phù hợp cho bạn."),
        ctaLabelField("Đăng ký tư vấn"),
        ctaHrefField("/lien-he"),
      ],
    }),
    section({
      key: "faq",
      label: "FAQ",
      order: 90,
      canDisable: true,
      fields: [titleField("Câu hỏi thường gặp")],
      items: [
        textItem("timeline", "Bao lâu hoàn thành website?", 10, "Bao lâu hoàn thành website?", "Thông thường từ 7 - 30 ngày tùy phạm vi."),
        textItem("content", "Chưa có nội dung thì sao?", 20, "Tôi chưa có nội dung thì sao?", "PSB hỗ trợ định hướng và xây dựng nội dung ban đầu."),
        textItem("support", "Không biết công nghệ thì sao?", 30, "Tôi không biết công nghệ thì sao?", "PSB hướng dẫn đầy đủ sau bàn giao."),
      ],
    }),
  ],
  "giai-phap": [
    section({
      key: "stage-audience",
      label: "Nhóm khách theo giai đoạn",
      order: 10,
      canDisable: true,
      fields: [titleField("Chọn giải pháp theo giai đoạn phát triển")],
      items: [
        textItem("starter", "Người mới bắt đầu", 10, "Người mới bắt đầu", "Cần website giới thiệu rõ ràng."),
        textItem("growth", "Đã có khách hàng", 20, "Đã có khách hàng", "Cần nền tảng tăng trưởng đều hơn."),
      ],
    }),
    section({
      key: "package-comparison",
      label: "Bảng so sánh gói",
      order: 20,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [titleField("So sánh gói dịch vụ")],
    }),
    section({
      key: "customer-results",
      label: "Kết quả khách hàng nhận được",
      order: 30,
      canDisable: true,
      fields: [titleField("Kết quả khách hàng nhận được")],
      items: [
        textItem("website", "Website Personal Branding", 10, "Website Personal Branding", "Chuyên nghiệp hơn và tăng độ tin cậy."),
        textItem("system", "Personal Branding System", 20, "Personal Branding System", "Có hệ thống tạo khách hàng."),
      ],
    }),
    section({
      key: "sample-websites",
      label: "Website mẫu",
      order: 40,
      canDisable: true,
      fields: [titleField("Website mẫu phù hợp")],
      items: [
        textItem("bds-premium", "BĐS Premium", 10, "BĐS Premium", "Mẫu cho bất động sản."),
        textItem("tax-pro", "Tax Pro", 20, "Tax Pro", "Mẫu cho kế toán."),
        textItem("law-expert", "Law Expert", 30, "Law Expert", "Mẫu cho luật sư."),
      ],
    }),
    section({
      key: "process",
      label: "Quy trình",
      order: 50,
      canDisable: true,
      fields: [titleField("Quy trình triển khai")],
      items: [
        textItem("consult", "Tư vấn", 10, "Tư vấn", "Hiểu mục tiêu và nhu cầu."),
        textItem("deploy", "Triển khai", 20, "Triển khai", "Thiết kế và xây dựng website."),
        textItem("support", "Đồng hành", 30, "Đồng hành", "Hỗ trợ phát triển lâu dài."),
      ],
    }),
    section({
      key: "faq",
      label: "FAQ",
      order: 60,
      canDisable: true,
      fields: [titleField("FAQ dịch vụ")],
      items: [
        textItem("timeline", "Thời gian triển khai", 10, "Bao lâu hoàn thành?", "Tùy phạm vi gói dịch vụ."),
        textItem("payment", "Thanh toán", 20, "Có trả góp được không?", "Có thể trao đổi theo từng giai đoạn."),
        textItem("content", "Nội dung", 30, "Chưa có nội dung thì sao?", "PSB hỗ trợ nội dung ban đầu."),
      ],
    }),
    section({
      key: "final-cta",
      label: "CTA cuối trang",
      order: 70,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Nhận tư vấn giải pháp phù hợp"),
        descriptionField("Trao đổi để chọn đúng gói dịch vụ cho giai đoạn hiện tại."),
        ctaLabelField("Nhận tư vấn"),
        ctaHrefField("/lien-he"),
      ],
    }),
  ],
  "website-mau": [
    section({
      key: "industry-audience",
      label: "Nhóm ngành",
      order: 10,
      canDisable: true,
      fields: [titleField("Chọn mẫu theo ngành nghề")],
      items: [
        textItem("real-estate", "Bất động sản", 10, "Bất động sản", "Mẫu cho môi giới và sàn nhỏ."),
        textItem("accounting", "Kế toán", 20, "Kế toán", "Mẫu cho dịch vụ kế toán."),
        textItem("law", "Luật sư", 30, "Luật sư", "Mẫu cho chuyên gia pháp lý."),
      ],
    }),
    section({
      key: "sample-library",
      label: "Thư viện website mẫu",
      order: 20,
      canDisable: true,
      fields: [titleField("Thư viện website mẫu")],
    }),
    section({
      key: "screen-carousel",
      label: "Carousel màn hình",
      order: 30,
      canDisable: true,
      fields: [titleField("Màn hình hoạt động")],
      items: [
        textItem("desktop", "Desktop", 10, "Desktop", "Giao diện desktop."),
        textItem("mobile", "Mobile", 20, "Mobile", "Giao diện mobile."),
      ],
    }),
    section({
      key: "quick-comparison",
      label: "So sánh nhanh",
      order: 40,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [titleField("So sánh nhanh các gói")],
    }),
    section({
      key: "popular-packages",
      label: "Gói thường chọn",
      order: 50,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [titleField("Gói thường chọn")],
    }),
    section({
      key: "final-cta",
      label: "CTA cuối trang",
      order: 60,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Tìm mẫu website phù hợp"),
        descriptionField("PSB tư vấn mẫu phù hợp với ngành và mục tiêu của bạn."),
        ctaLabelField("Nhận tư vấn"),
        ctaHrefField("/lien-he"),
      ],
    }),
  ],
  "kien-thuc": [
    section({
      key: "featured-articles",
      label: "Bài nổi bật",
      order: 10,
      canDisable: true,
      fields: [titleField("Bài viết nổi bật")],
      items: [
        textItem("bds-branding", "7 cách môi giới BĐS xây dựng thương hiệu", 10, "7 cách môi giới BĐS xây dựng thương hiệu", "Nền tảng cần có để khách hàng nhớ và tin bạn."),
        textItem("accounting-leads", "Kế toán dịch vụ có khách hàng", 20, "Kế toán dịch vụ có khách hàng", "Cách xây dựng hệ thống nội dung và website."),
      ],
    }),
    section({
      key: "categories",
      label: "Chuyên mục",
      order: 20,
      canDisable: true,
      fields: [titleField("Chuyên mục kiến thức")],
      items: [
        textItem("bds", "Thương hiệu cá nhân BĐS", 10, "Thương hiệu cá nhân BĐS", "Bài viết cho môi giới bất động sản."),
        textItem("marketing", "Website & Marketing Online", 20, "Website & Marketing Online", "Bài viết về website và marketing."),
      ],
    }),
    section({
      key: "article-list",
      label: "Danh sách bài viết",
      order: 30,
      canDisable: true,
      fields: [titleField("Danh sách bài viết")],
    }),
    section({
      key: "free-resource-form",
      label: "Form tài liệu miễn phí",
      order: 40,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Nhận tài liệu miễn phí"),
        descriptionField("Lead magnet cho khách hàng quan tâm personal branding."),
        ctaLabelField("Nhận tài liệu"),
        ctaHrefField("#tai-lieu-mien-phi"),
      ],
    }),
    section({
      key: "final-cta",
      label: "CTA cuối trang",
      order: 50,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Cần lộ trình nội dung rõ hơn?"),
        descriptionField("PSB có thể tư vấn hệ thống website và nội dung phù hợp."),
        ctaLabelField("Đăng ký tư vấn"),
        ctaHrefField("/lien-he"),
      ],
    }),
  ],
  "gioi-thieu": [
    section({
      key: "story",
      label: "Câu chuyện PSB",
      order: 10,
      canDisable: true,
      fields: [
        titleField("PSB bắt đầu từ một câu hỏi"),
        descriptionField("Tại sao nhiều người rất giỏi nhưng khách hàng lại không biết đến họ?"),
      ],
    }),
    section({
      key: "philosophy",
      label: "Triết lý",
      order: 20,
      canDisable: true,
      fields: [titleField("Chúng tôi xây dựng tài sản thương hiệu cá nhân")],
    }),
    section({
      key: "core-values",
      label: "Giá trị cốt lõi",
      order: 30,
      canDisable: true,
      fields: [titleField("Đơn giản, thực tế và đồng hành lâu dài")],
      items: [
        textItem("customer", "Hiểu khách hàng", 10, "Hiểu khách hàng", "Mỗi giải pháp bắt đầu từ nhu cầu thực tế."),
        textItem("simple", "Đơn giản", 20, "Đơn giản", "Tập trung vào giá trị tạo ra."),
        textItem("support", "Đồng hành", 30, "Đồng hành", "Không chỉ bàn giao website."),
      ],
    }),
    section({
      key: "vision",
      label: "Tầm nhìn",
      order: 40,
      canDisable: true,
      fields: [
        titleField("Trở thành đơn vị hàng đầu về Website & Personal Branding System"),
        descriptionField("Đồng hành cùng chuyên gia tại Việt Nam."),
      ],
    }),
    section({
      key: "team",
      label: "Đội ngũ",
      order: 50,
      canDisable: true,
      fields: [titleField("Những người trực tiếp đồng hành cùng khách hàng")],
      items: [
        textItem("founder", "Founder", 10, "Trần Minh Quang", "Founder & Business Development."),
        textItem("technology", "Technology Director", 20, "Tên bạn coder", "Co-Founder & Technology Director."),
      ],
    }),
    section({
      key: "timeline",
      label: "Timeline",
      order: 60,
      canDisable: true,
      fields: [titleField("Hành trình phát triển")],
      items: [
        textItem("2026", "2026", 10, "2026", "PSB thành lập."),
        textItem("2027", "2027", 20, "2027", "50 khách hàng đầu tiên."),
        textItem("2030", "2030", 30, "2030", "Agency Personal Branding hàng đầu."),
      ],
    }),
    section({
      key: "final-cta",
      label: "CTA cuối trang",
      order: 70,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Mỗi chuyên gia đều xứng đáng có thương hiệu cá nhân chuyên nghiệp"),
        descriptionField("PSB sẵn sàng đồng hành cùng bạn."),
        ctaLabelField("Đăng ký tư vấn"),
        ctaHrefField("/lien-he"),
      ],
    }),
  ],
  "lien-he": [
    section({
      key: "consultation-benefits",
      label: "Lợi ích tư vấn",
      order: 10,
      canDisable: true,
      fields: [titleField("Bạn sẽ nhận được gì?")],
      items: [
        textItem("free-consulting", "Tư vấn miễn phí", 10, "Tư vấn miễn phí", "Xác định gói dịch vụ phù hợp."),
        textItem("assessment", "Đánh giá hiện trạng", 20, "Đánh giá hiện trạng", "Website và thương hiệu cá nhân hiện tại."),
        textItem("solution", "Đề xuất giải pháp", 30, "Đề xuất giải pháp", "Lộ trình triển khai phù hợp ngân sách."),
      ],
    }),
    section({
      key: "contact-form",
      label: "Form tư vấn",
      order: 20,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Đăng ký tư vấn miễn phí"),
        descriptionField("Điền thông tin, đội ngũ PSB sẽ liên hệ trong vòng 24 giờ làm việc."),
      ],
    }),
    section({
      key: "quick-contact",
      label: "Liên hệ nhanh",
      order: 30,
      canDisable: true,
      fields: [titleField("Chọn kênh phù hợp nhất với bạn")],
      items: [
        textItem("hotline", "Hotline", 10, "Hotline", "Gọi trực tiếp cho PSB."),
        textItem("email", "Email", 20, "Email", "Gửi email cho PSB."),
      ],
    }),
    section({
      key: "working-hours",
      label: "Giờ làm việc",
      order: 40,
      canDisable: true,
      fields: [titleField("Thông tin hỗ trợ")],
      items: [
        textItem("office", "Giờ làm việc", 10, "Giờ làm việc", "Thứ 2 - Thứ 6, 08:00 - 17:30."),
        textItem("online", "Hỗ trợ trực tuyến", 20, "Hỗ trợ trực tuyến", "18:00 - 22:00."),
      ],
    }),
    section({
      key: "faq",
      label: "FAQ",
      order: 50,
      canDisable: true,
      fields: [titleField("Câu hỏi trước khi để lại thông tin")],
      items: [
        textItem("timeline", "Bao lâu hoàn thành website?", 10, "Bao lâu hoàn thành website?", "Thông thường từ 7 - 30 ngày."),
        textItem("content", "Chưa có nội dung thì sao?", 20, "Tôi chưa có nội dung thì sao?", "PSB hỗ trợ định hướng nội dung ban đầu."),
        textItem("support", "Không biết công nghệ thì sao?", 30, "Tôi không biết công nghệ thì sao?", "PSB hướng dẫn cách vận hành."),
      ],
    }),
    section({
      key: "final-cta",
      label: "CTA cuối trang",
      order: 60,
      canDisable: true,
      disableRequiresConfirmation: true,
      fields: [
        titleField("Hành trình xây dựng thương hiệu cá nhân bắt đầu từ một cuộc trò chuyện"),
        descriptionField("Đừng để khách hàng tiềm năng bỏ lỡ bạn."),
        ctaLabelField("Đăng ký tư vấn"),
        ctaHrefField("#form-tu-van"),
      ],
    }),
  ],
} as const satisfies SectionDefaults;

function cloneDraft(draft: PageSectionsDraftState): PageSectionsDraftState {
  return JSON.parse(JSON.stringify(draft)) as PageSectionsDraftState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringifyFieldValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isSafeSectionUrl(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed === "#" || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return false;
  }

  if (trimmed.startsWith("#")) {
    return /^#[A-Za-z0-9][A-Za-z0-9_-]*$/.test(trimmed);
  }

  if (trimmed.startsWith("/")) {
    try {
      const url = new URL(trimmed, "https://psb.local");

      return url.hostname === "psb.local" && url.pathname.startsWith("/");
    } catch {
      return false;
    }
  }

  try {
    const url = new URL(trimmed);

    return Boolean(url.hostname) && (url.protocol === "http:" || url.protocol === "https:");
  } catch {
    return false;
  }
}

function isSafeMediaReference(value: string) {
  if (!value) {
    return true;
  }

  return /^https?:\/\/.+\.(?:svg|png|webp|jpe?g|avif)$/i.test(value) ||
    /^\/.+\.(?:svg|png|webp|jpe?g|avif)$/i.test(value);
}

function isAllowedFieldValue(field: PageSectionFieldDefinition, value: string) {
  if (field.maxLength && value.length > field.maxLength) {
    return `${field.label} không được vượt quá ${field.maxLength} ký tự.`;
  }

  if (value && field.type === "url" && !isSafeSectionUrl(value)) {
    return `${field.label} không phải URL hợp lệ.`;
  }

  if (value && field.type === "mediaRef" && !isSafeMediaReference(value)) {
    return `${field.label} chỉ hỗ trợ SVG, PNG, WebP, JPG, JPEG hoặc AVIF.`;
  }

  return null;
}

function fieldDefinitionsByKey(fields: PageSectionFieldDefinition[]) {
  return new Map(fields.map((field) => [field.key, field]));
}

function itemDefinitionsById(items: PageSectionItemDefinition[] = []) {
  return new Map(items.map((item) => [item.id, item]));
}

function defaultFields(fields: PageSectionFieldDefinition[]) {
  return Object.fromEntries(
    fields.map((field) => [field.key, field.defaultValue ?? ""]),
  );
}

function defaultItemDraft(item: PageSectionItemDefinition): PageSectionItemDraft {
  return {
    id: item.id,
    order: item.order,
    fields: defaultFields(item.fields),
  };
}

function defaultSectionDraft(definition: PageSectionDefinition): PageSectionDraft {
  return {
    key: definition.key,
    enabled: true,
    order: definition.order,
    fields: defaultFields(definition.fields),
    ...(definition.items ? { items: definition.items.map(defaultItemDraft) } : {}),
  };
}

function numberOrDefault(value: unknown, fallback: number) {
  const numeric = typeof value === "number"
    ? value
    : typeof value === "string" && value.trim()
      ? Number(value)
      : NaN;

  return Number.isInteger(numeric) && numeric > 0 && numeric <= 10000
    ? numeric
    : fallback;
}

function validateOrderValue(
  value: unknown,
  path: string,
  label: string,
  issues: ValidationIssue[],
) {
  const numeric = typeof value === "number"
    ? value
    : typeof value === "string" && value.trim()
      ? Number(value)
      : NaN;

  if (!Number.isInteger(numeric) || numeric <= 0 || numeric > 10000) {
    issues.push({
      path,
      message: `${label} phải là số nguyên dương không vượt quá 10000.`,
    });

    return null;
  }

  return numeric;
}

function validateUniqueOrder(
  seenOrders: Map<number, string>,
  order: number | null,
  path: string,
  label: string,
  issues: ValidationIssue[],
) {
  if (order === null) {
    return;
  }

  const existingLabel = seenOrders.get(order);
  if (existingLabel) {
    issues.push({
      path,
      message: `${label} bị trùng thứ tự với ${existingLabel}.`,
    });
    return;
  }

  seenOrders.set(order, label);
}

function mergeFields(
  definitions: PageSectionFieldDefinition[],
  incomingFields: unknown,
) {
  const incoming = isRecord(incomingFields) ? incomingFields : {};

  return Object.fromEntries(
    definitions.map((field) => [
      field.key,
      stringifyFieldValue(incoming[field.key] ?? field.defaultValue ?? ""),
    ]),
  );
}

function mergeItems(
  definitions: PageSectionItemDefinition[] | undefined,
  incomingItems: unknown,
) {
  if (!definitions) {
    return undefined;
  }

  const incoming = Array.isArray(incomingItems) ? incomingItems : [];
  const incomingById = new Map(
    incoming
      .filter(isRecord)
      .map((item) => [String(item.id ?? ""), item]),
  );

  return definitions.map((itemDefinition) => {
    const incomingItem = incomingById.get(itemDefinition.id);

    return {
      id: itemDefinition.id,
      order: numberOrDefault(incomingItem?.order, itemDefinition.order),
      fields: mergeFields(itemDefinition.fields, incomingItem?.fields),
    };
  });
}

function validateIncomingDraft(
  pageSlug: FixedPublicPageKey,
  draft: unknown,
) {
  const issues: ValidationIssue[] = [];
  const definitions = getPageSectionDefinitions(pageSlug);
  const definitionsByKey = new Map(definitions.map((definition) => [
    definition.key,
    definition,
  ]));

  if (!isRecord(draft)) {
    return {
      issues: [{ path: "sectionsJson", message: "Dữ liệu section không hợp lệ." }],
      sections: [],
    };
  }

  if (draft.version !== 1) {
    issues.push({
      path: "version",
      message: "Phiên bản dữ liệu section không hợp lệ.",
    });
  }

  const sections = Array.isArray(draft.sections) ? draft.sections : [];
  if (!Array.isArray(draft.sections)) {
    issues.push({
      path: "sections",
      message: "Danh sách section không hợp lệ.",
    });
  }

  const seenSectionKeys = new Set<string>();
  const seenSectionOrders = new Map<number, string>();
  for (const [sectionIndex, sectionValue] of sections.entries()) {
    if (!isRecord(sectionValue)) {
      issues.push({
        path: `sections.${sectionIndex}`,
        message: "Section không hợp lệ.",
      });
      continue;
    }

    const sectionKey = String(sectionValue.key ?? "");
    const definition = definitionsByKey.get(sectionKey);
    if (!definition) {
      issues.push({
        path: `sections.${sectionIndex}.key`,
        message: "Section không thuộc schema cố định của trang.",
      });
      continue;
    }

    if (seenSectionKeys.has(sectionKey)) {
      issues.push({
        path: `sections.${sectionKey}`,
        message: "Section bị lặp trong payload.",
      });
    }
    seenSectionKeys.add(sectionKey);

    const sectionOrder = validateOrderValue(
      sectionValue.order,
      `sections.${sectionKey}.order`,
      `Thứ tự section ${definition.label}`,
      issues,
    );
    validateUniqueOrder(
      seenSectionOrders,
      sectionOrder,
      `sections.${sectionKey}.order`,
      `Section ${definition.label}`,
      issues,
    );

    if (sectionValue.enabled === false && !definition.canDisable) {
      issues.push({
        path: `sections.${sectionKey}.enabled`,
        message: `${definition.label} không thể tắt.`,
      });
    }

    if (
      sectionValue.enabled === false &&
      definition.disableRequiresConfirmation &&
      sectionValue.disableConfirmed !== true
    ) {
      issues.push({
        path: `sections.${sectionKey}.disableConfirmed`,
        message: `Cần xác nhận trước khi tắt ${definition.label}.`,
      });
    }

    const allowedFields = fieldDefinitionsByKey(definition.fields);
    const incomingFields = isRecord(sectionValue.fields) ? sectionValue.fields : {};
    if (!isRecord(sectionValue.fields)) {
      issues.push({
        path: `sections.${sectionKey}.fields`,
        message: "Danh sách field của section không hợp lệ.",
      });
    }
    for (const fieldKey of Object.keys(incomingFields)) {
      const fieldDefinition = allowedFields.get(fieldKey);
      if (!fieldDefinition) {
        issues.push({
          path: `sections.${sectionKey}.fields.${fieldKey}`,
          message: "Field không thuộc schema cố định của section.",
        });
        continue;
      }

      const message = isAllowedFieldValue(
        fieldDefinition,
        stringifyFieldValue(incomingFields[fieldKey]),
      );
      if (message) {
        issues.push({
          path: `sections.${sectionKey}.fields.${fieldKey}`,
          message,
        });
      }
    }
    for (const field of definition.fields) {
      if (!Object.prototype.hasOwnProperty.call(incomingFields, field.key)) {
        issues.push({
          path: `sections.${sectionKey}.fields.${field.key}`,
          message: `${field.label} bị thiếu khỏi payload.`,
        });
      }
    }

    const allowedItems = itemDefinitionsById(definition.items);
    const incomingItems = Array.isArray(sectionValue.items)
      ? sectionValue.items
      : [];
    if (definition.items && !Array.isArray(sectionValue.items)) {
      issues.push({
        path: `sections.${sectionKey}.items`,
        message: "Danh sách item của section không hợp lệ.",
      });
    }
    const seenItemIds = new Set<string>();
    const seenItemOrders = new Map<number, string>();
    for (const [itemIndex, itemValue] of incomingItems.entries()) {
      if (!isRecord(itemValue)) {
        issues.push({
          path: `sections.${sectionKey}.items.${itemIndex}`,
          message: "Item không hợp lệ.",
        });
        continue;
      }

      const itemId = String(itemValue.id ?? "");
      const itemDefinition = allowedItems.get(itemId);
      if (!itemDefinition) {
        issues.push({
          path: `sections.${sectionKey}.items.${itemIndex}.id`,
          message: "Item không thuộc schema cố định của section.",
        });
        continue;
      }

      if (seenItemIds.has(itemId)) {
        issues.push({
          path: `sections.${sectionKey}.items.${itemId}`,
          message: "Item bị lặp trong payload.",
        });
      }
      seenItemIds.add(itemId);

      const itemOrder = validateOrderValue(
        itemValue.order,
        `sections.${sectionKey}.items.${itemId}.order`,
        `Thứ tự item ${itemDefinition.label}`,
        issues,
      );
      validateUniqueOrder(
        seenItemOrders,
        itemOrder,
        `sections.${sectionKey}.items.${itemId}.order`,
        `Item ${itemDefinition.label}`,
        issues,
      );

      const allowedItemFields = fieldDefinitionsByKey(itemDefinition.fields);
      const incomingItemFields = isRecord(itemValue.fields) ? itemValue.fields : {};
      if (!isRecord(itemValue.fields)) {
        issues.push({
          path: `sections.${sectionKey}.items.${itemId}.fields`,
          message: "Danh sách field của item không hợp lệ.",
        });
      }
      for (const fieldKey of Object.keys(incomingItemFields)) {
        const fieldDefinition = allowedItemFields.get(fieldKey);
        if (!fieldDefinition) {
          issues.push({
            path: `sections.${sectionKey}.items.${itemId}.fields.${fieldKey}`,
            message: "Field không thuộc schema cố định của item.",
          });
          continue;
        }

        const message = isAllowedFieldValue(
          fieldDefinition,
          stringifyFieldValue(incomingItemFields[fieldKey]),
        );
        if (message) {
          issues.push({
            path: `sections.${sectionKey}.items.${itemId}.fields.${fieldKey}`,
            message,
          });
        }
      }
      for (const field of itemDefinition.fields) {
        if (!Object.prototype.hasOwnProperty.call(incomingItemFields, field.key)) {
          issues.push({
            path: `sections.${sectionKey}.items.${itemId}.fields.${field.key}`,
            message: `${field.label} bị thiếu khỏi payload.`,
          });
        }
      }
    }

    for (const itemDefinition of definition.items ?? []) {
      if (!seenItemIds.has(itemDefinition.id)) {
        issues.push({
          path: `sections.${sectionKey}.items.${itemDefinition.id}`,
          message: `${itemDefinition.label} bị thiếu khỏi payload.`,
        });
      }
    }
  }

  for (const definition of definitions) {
    if (!seenSectionKeys.has(definition.key)) {
      issues.push({
        path: `sections.${definition.key}`,
        message: `${definition.label} bị thiếu khỏi payload.`,
      });
    }
  }

  return { issues, sections };
}

export function getPageSectionDefinitions(pageSlug: FixedPublicPageKey) {
  return [...sectionDefinitions[pageSlug]];
}

export function getDefaultPageSectionsDraft(
  pageSlug: FixedPublicPageKey,
): PageSectionsDraftState {
  return {
    version: 1,
    sections: getPageSectionDefinitions(pageSlug).map(defaultSectionDraft),
  };
}

export function normalizePageSectionsDraft(
  pageSlug: FixedPublicPageKey,
  draft: unknown,
): PageSectionsDraftState {
  const definitions = getPageSectionDefinitions(pageSlug);
  const incomingSections = isRecord(draft) && Array.isArray(draft.sections)
    ? draft.sections.filter(isRecord)
    : [];
  const incomingByKey = new Map(
    incomingSections.map((sectionValue) => [
      String(sectionValue.key ?? ""),
      sectionValue,
    ]),
  );

  return {
    version: 1,
    sections: definitions.map((definition) => {
      const incoming = incomingByKey.get(definition.key);
      const enabled = definition.canDisable
        ? incoming?.enabled !== false
        : true;
      const disableConfirmed =
        !enabled &&
        definition.disableRequiresConfirmation &&
        incoming?.disableConfirmed === true
          ? true
          : undefined;
      const items = mergeItems(definition.items, incoming?.items);

      return {
        key: definition.key,
        enabled,
        order: numberOrDefault(incoming?.order, definition.order),
        fields: mergeFields(definition.fields, incoming?.fields),
        ...(disableConfirmed ? { disableConfirmed } : {}),
        ...(items ? { items } : {}),
      };
    }),
  };
}

export function validateAndNormalizePageSectionsDraft(
  pageSlug: FixedPublicPageKey,
  draft: unknown,
): ValidationResult {
  const issues = validateIncomingDraft(pageSlug, draft).issues;

  if (issues.length > 0) {
    return {
      success: false,
      issues,
    };
  }

  return {
    success: true,
    value: normalizePageSectionsDraft(pageSlug, draft),
    issues: [],
  };
}

export function parsePageSectionsDraftJson(
  pageSlug: FixedPublicPageKey,
  value: string,
): ValidationResult {
  try {
    return validateAndNormalizePageSectionsDraft(pageSlug, JSON.parse(value));
  } catch {
    return {
      success: false,
      issues: [
        {
          path: "sectionsJson",
          message: "Dữ liệu section không phải JSON hợp lệ.",
        },
      ],
    };
  }
}

export function resolvePageSectionsDraft(
  pageSlug: FixedPublicPageKey,
  draft: unknown,
): PageSectionsDraftState {
  return cloneDraft(normalizePageSectionsDraft(pageSlug, draft));
}

export function getPublishablePageSections(draft: PageSectionsDraftState) {
  return cloneDraft(draft).sections
    .filter((sectionDraft) => sectionDraft.enabled)
    .sort((left, right) => left.order - right.order)
    .map((sectionDraft) => ({
      ...sectionDraft,
      items: sectionDraft.items
        ? [...sectionDraft.items].sort((left, right) => left.order - right.order)
        : undefined,
    }));
}

function addPublishFieldBlocker(
  result: PageSectionsPublishValidationResult,
  path: string,
  sectionKey: string,
  message: string,
) {
  result.valid = false;
  result.fieldErrors[path] = message;
  result.checklist.push({
    id: path,
    level: "blocker",
    sectionKey,
    fieldPath: path,
    message,
  });
}

function validatePublishFieldValue(
  result: PageSectionsPublishValidationResult,
  field: PageSectionFieldDefinition,
  value: string,
  path: string,
  sectionKey: string,
  labelPrefix: string,
) {
  const message = isAllowedFieldValue(field, value);
  if (!message) {
    return;
  }

  addPublishFieldBlocker(
    result,
    path,
    sectionKey,
    `${labelPrefix}: ${message}`,
  );
}

function validateRequiredFields(
  result: PageSectionsPublishValidationResult,
  definition: PageSectionDefinition,
  draft: PageSectionDraft,
) {
  for (const field of definition.fields) {
    const path = `sections.${definition.key}.fields.${field.key}`;
    const value = draft.fields[field.key]?.trim() ?? "";

    validatePublishFieldValue(
      result,
      field,
      value,
      path,
      definition.key,
      definition.label,
    );

    if (!field.requiredForPublish) {
      continue;
    }

    if (!value) {
      addPublishFieldBlocker(
        result,
        path,
        definition.key,
        `${definition.label}: ${field.label} là bắt buộc khi publish.`,
      );
    }
  }

  const itemDefinitions = itemDefinitionsById(definition.items);
  for (const itemDraft of draft.items ?? []) {
    const itemDefinition = itemDefinitions.get(itemDraft.id);
    if (!itemDefinition) {
      continue;
    }

    for (const field of itemDefinition.fields) {
      const path = `sections.${definition.key}.items.${itemDraft.id}.fields.${field.key}`;
      const value = itemDraft.fields[field.key]?.trim() ?? "";
      const labelPrefix = `${definition.label} / ${itemDefinition.label}`;

      validatePublishFieldValue(
        result,
        field,
        value,
        path,
        definition.key,
        labelPrefix,
      );

      if (!field.requiredForPublish) {
        continue;
      }

      if (!value) {
        addPublishFieldBlocker(
          result,
          path,
          definition.key,
          `${definition.label} / ${itemDefinition.label}: ${field.label} là bắt buộc khi publish.`,
        );
      }
    }
  }
}

export function validatePageSectionsForPublish(
  pageSlug: FixedPublicPageKey,
  draft: PageSectionsDraftState,
  seoHero?: PageSeoHeroValues | null,
): PageSectionsPublishValidationResult {
  const result: PageSectionsPublishValidationResult = {
    valid: true,
    fieldErrors: {},
    checklist: [],
  };
  const normalizedDraft = normalizePageSectionsDraft(pageSlug, draft);
  const sectionsByKey = new Map(
    normalizedDraft.sections.map((sectionDraft) => [
      sectionDraft.key,
      sectionDraft,
    ]),
  );

  for (const definition of getPageSectionDefinitions(pageSlug)) {
    const sectionDraft = sectionsByKey.get(definition.key);
    if (!sectionDraft) {
      continue;
    }

    if (!sectionDraft.enabled) {
      if (definition.disableRequiresConfirmation) {
        result.checklist.push({
          id: `sections.${definition.key}.disabled-critical`,
          level: "warning",
          sectionKey: definition.key,
          message: `${definition.label} đang tắt. Kiểm tra tác động chuyển đổi trước khi publish.`,
        });
      }
      continue;
    }

    validateRequiredFields(result, definition, sectionDraft);
  }

  if (seoHero) {
    for (const [fieldKey, label] of [
      ["seoTitle", "Tiêu đề SEO"],
      ["metaDescription", "Mô tả meta"],
      ["heroTitle", "Tiêu đề hero"],
      ["heroDescription", "Mô tả hero"],
      ["primaryCtaLabel", "Nhãn CTA chính"],
      ["primaryCtaHref", "URL CTA chính"],
    ] as const) {
      if (!seoHero[fieldKey]?.trim()) {
        const path = `seoHero.${fieldKey}`;
        result.valid = false;
        result.fieldErrors[path] = `${label} là bắt buộc khi publish.`;
        result.checklist.push({
          id: path,
          level: "blocker",
          fieldPath: path,
          message: `${label} là bắt buộc khi publish.`,
        });
      }
    }
  }

  if (result.checklist.length === 0) {
    result.checklist.push({
      id: "sections.ready",
      level: "ok",
      message: "Section draft đủ điều kiện kiểm tra publish ở bước này.",
    });
  }

  return result;
}

export function getPageSectionDefinitionMap(pageSlug: FixedPublicPageKey) {
  return new Map(
    getPageSectionDefinitions(pageSlug).map((definition) => [
      definition.key,
      definition,
    ]),
  );
}

export function getFixedPageSectionsOrNull(slug: string) {
  if (!isFixedPublicPageKey(slug) || !getFixedPublicPageBySlug(slug)) {
    return null;
  }

  return getPageSectionDefinitions(slug);
}
