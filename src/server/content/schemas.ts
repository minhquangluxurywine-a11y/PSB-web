import { z } from "zod";

import {
  IMAGE_MEDIA_EXTENSIONS,
  isSupportedMediaReference,
} from "@server/media/schemas";
import {
  isFixedPublicPageKey,
  type FixedPublicPageKey,
} from "./page-registry";
import { parsePageSectionsDraftJson } from "./page-sections";

export const HERO_IMAGE_MEDIA_EXTENSIONS = IMAGE_MEDIA_EXTENSIONS.filter(
  (extension) => extension !== ".ico",
);

const ctaPairMessage = "Nhập cả nhãn và URL cho CTA, hoặc để trống cả hai.";

function trimmedString(max: number, message: string) {
  return z.string().trim().max(max, message);
}

function fixedPublicPageKey(value: string): value is FixedPublicPageKey {
  return isFixedPublicPageKey(value);
}

const fixedPublicPageKeySchema = z
  .string()
  .trim()
  .refine(fixedPublicPageKey, {
    message: "Trang không thuộc danh sách 6 trang cố định.",
  })
  .transform((value) => value as FixedPublicPageKey);

export function isSafeCtaHref(value: string) {
  const trimmed = value.trim();

  if (
    !trimmed ||
    trimmed === "#" ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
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

export function isHeroImageMediaReference(value: string) {
  return isSupportedMediaReference(value, HERO_IMAGE_MEDIA_EXTENSIONS);
}

function isBlankOrHeroImageMediaReference(value: string) {
  return value === "" || isHeroImageMediaReference(value);
}

function validateCtaPair(
  value: {
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  },
  ctx: z.RefinementCtx,
  labelField: "primaryCtaLabel" | "secondaryCtaLabel",
  hrefField: "primaryCtaHref" | "secondaryCtaHref",
) {
  const label = value[labelField];
  const href = value[hrefField];

  if ((label && !href) || (!label && href)) {
    ctx.addIssue({
      code: "custom",
      path: [label ? hrefField : labelField],
      message: ctaPairMessage,
    });
    return;
  }

  if (href && !isSafeCtaHref(href)) {
    ctx.addIssue({
      code: "custom",
      path: [hrefField],
      message: "URL CTA không hợp lệ.",
    });
  }
}

export const updatePageSeoHeroDraftSchema = z
  .object({
    pageSlug: fixedPublicPageKeySchema,
    seoTitle: trimmedString(70, "Tiêu đề SEO không được vượt quá 70 ký tự."),
    metaDescription: trimmedString(
      170,
      "Mô tả meta không được vượt quá 170 ký tự.",
    ),
    heroEyebrow: trimmedString(
      120,
      "Eyebrow hero không được vượt quá 120 ký tự.",
    ),
    heroTitle: trimmedString(
      180,
      "Tiêu đề hero không được vượt quá 180 ký tự.",
    ),
    heroDescription: trimmedString(
      500,
      "Mô tả hero không được vượt quá 500 ký tự.",
    ),
    primaryCtaLabel: trimmedString(
      80,
      "Nhãn nút chính không được vượt quá 80 ký tự.",
    ),
    primaryCtaHref: trimmedString(
      2048,
      "URL nút chính không được vượt quá 2048 ký tự.",
    ),
    secondaryCtaLabel: trimmedString(
      80,
      "Nhãn nút phụ không được vượt quá 80 ký tự.",
    ),
    secondaryCtaHref: trimmedString(
      2048,
      "URL nút phụ không được vượt quá 2048 ký tự.",
    ),
    heroMediaRef: trimmedString(
      2048,
      "Hero media không được vượt quá 2048 ký tự.",
    ).refine(
      isBlankOrHeroImageMediaReference,
      "Hero media chỉ hỗ trợ SVG, PNG, WebP, JPG, JPEG hoặc AVIF.",
    ),
  })
  .superRefine((value, ctx) => {
    validateCtaPair(value, ctx, "primaryCtaLabel", "primaryCtaHref");
    validateCtaPair(value, ctx, "secondaryCtaLabel", "secondaryCtaHref");
  });

export type UpdatePageSeoHeroDraftInput = z.infer<
  typeof updatePageSeoHeroDraftSchema
>;

export const publishFixedPageContentSchema = z.object({
  pageSlug: fixedPublicPageKeySchema,
});

export type PublishFixedPageContentInput = z.infer<
  typeof publishFixedPageContentSchema
>;

export const updatePageSectionsDraftSchema = z
  .object({
    pageSlug: fixedPublicPageKeySchema,
    sectionsJson: z.string().min(1, "Dữ liệu section không hợp lệ."),
  })
  .transform((value, ctx) => {
    const result = parsePageSectionsDraftJson(value.pageSlug, value.sectionsJson);

    if (!result.success || !result.value) {
      for (const issue of result.issues) {
        ctx.addIssue({
          code: "custom",
          path: issue.path === "sectionsJson"
            ? ["sectionsJson"]
            : [`sectionsJson.${issue.path}`],
          message: issue.message,
        });
      }

      return z.NEVER;
    }

    return {
      pageSlug: value.pageSlug,
      sectionsDraft: result.value,
    };
  });

export type UpdatePageSectionsDraftInput = z.infer<
  typeof updatePageSectionsDraftSchema
>;
