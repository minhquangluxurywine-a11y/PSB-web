import { z } from "zod";

import {
  FAQ_SUPPORTED_PAGE_SLUGS,
  FAQ_VISIBILITIES,
  type FaqPageSlug,
  type FaqVisibility,
} from "./faqs.types";

function optionalId(value: unknown) {
  const normalized = value == null ? "" : String(value).trim();

  return normalized || undefined;
}

function trimmedRequiredString(max: number, requiredMessage: string, maxMessage: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().min(1, requiredMessage).max(max, maxMessage),
  );
}

function normalizePageSlugs(value: unknown) {
  const values = Array.isArray(value) ? value : value == null || value === "" ? [] : [value];

  return values.map((item) => String(item).trim()).filter(Boolean);
}

function requiredNumericInput(value: unknown) {
  if (value == null) {
    return undefined;
  }

  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }

  return value;
}

function hasUniqueItems(values: readonly string[]) {
  return new Set(values).size === values.length;
}

export { FAQ_SUPPORTED_PAGE_SLUGS };

export const faqVisibilitySchema = z.enum(FAQ_VISIBILITIES);
export const faqPageSlugSchema = z.enum(FAQ_SUPPORTED_PAGE_SLUGS);

export const saveFaqDraftSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  question: trimmedRequiredString(
    240,
    "Cau hoi FAQ la bat buoc.",
    "Cau hoi FAQ khong duoc vuot qua 240 ky tu.",
  ),
  answer: trimmedRequiredString(
    1600,
    "Cau tra loi FAQ la bat buoc.",
    "Cau tra loi FAQ khong duoc vuot qua 1600 ky tu.",
  ),
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "draft" : value),
    faqVisibilitySchema,
  ),
  displayOrder: z.preprocess(
    requiredNumericInput,
    z.coerce
      .number({
        error: "Thu tu hien thi la bat buoc va phai la so.",
      })
      .int("Thu tu hien thi phai la so nguyen.")
      .min(0, "Thu tu hien thi khong duoc am.")
      .max(9999, "Thu tu hien thi khong duoc vuot qua 9999."),
  ),
  pageSlugs: z
    .preprocess(
      normalizePageSlugs,
      z
        .array(faqPageSlugSchema)
        .min(1, "Chon it nhat mot trang hien thi FAQ.")
        .refine(hasUniqueItems, "Moi trang chi duoc chon mot lan."),
    ),
});

export type SaveFaqDraftInput = z.infer<typeof saveFaqDraftSchema>;

export const publishFaqSchema = z.object({
  id: z.string().trim().min(1, "FAQ la bat buoc."),
});

export type PublishFaqInput = z.infer<typeof publishFaqSchema>;

export const hideFaqSchema = publishFaqSchema;

export type HideFaqInput = z.infer<typeof hideFaqSchema>;

export function isFaqVisibility(value: string): value is FaqVisibility {
  return (FAQ_VISIBILITIES as readonly string[]).includes(value);
}

export function isFaqPageSlug(value: string): value is FaqPageSlug {
  return (FAQ_SUPPORTED_PAGE_SLUGS as readonly string[]).includes(value);
}
