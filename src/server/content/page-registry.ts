export const FIXED_PUBLIC_PAGE_KEYS = [
  "home",
  "giai-phap",
  "website-mau",
  "kien-thuc",
  "gioi-thieu",
  "lien-he",
] as const;

export type FixedPublicPageKey = (typeof FIXED_PUBLIC_PAGE_KEYS)[number];

export interface FixedPublicPageDefinition {
  key: FixedPublicPageKey;
  slug: FixedPublicPageKey;
  label: string;
  publicPath: string;
  editorPath: string;
}

export const FIXED_PUBLIC_PAGES = [
  {
    key: "home",
    slug: "home",
    label: "Trang chủ",
    publicPath: "/",
    editorPath: "/admin/pages/home",
  },
  {
    key: "giai-phap",
    slug: "giai-phap",
    label: "Giải pháp",
    publicPath: "/giai-phap",
    editorPath: "/admin/pages/giai-phap",
  },
  {
    key: "website-mau",
    slug: "website-mau",
    label: "Website mẫu",
    publicPath: "/website-mau",
    editorPath: "/admin/pages/website-mau",
  },
  {
    key: "kien-thuc",
    slug: "kien-thuc",
    label: "Kiến thức",
    publicPath: "/kien-thuc",
    editorPath: "/admin/pages/kien-thuc",
  },
  {
    key: "gioi-thieu",
    slug: "gioi-thieu",
    label: "Giới thiệu",
    publicPath: "/gioi-thieu",
    editorPath: "/admin/pages/gioi-thieu",
  },
  {
    key: "lien-he",
    slug: "lien-he",
    label: "Liên hệ",
    publicPath: "/lien-he",
    editorPath: "/admin/pages/lien-he",
  },
] as const satisfies readonly FixedPublicPageDefinition[];

export function isFixedPublicPageKey(value: string): value is FixedPublicPageKey {
  return (FIXED_PUBLIC_PAGE_KEYS as readonly string[]).includes(value);
}

export function getFixedPublicPageBySlug(slug: string) {
  return FIXED_PUBLIC_PAGES.find((page) => page.slug === slug) ?? null;
}
