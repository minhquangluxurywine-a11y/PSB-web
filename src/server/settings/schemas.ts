import { z } from "zod";

import {
  IMAGE_MEDIA_EXTENSIONS,
  isBlankOrSupportedMediaReference,
} from "@server/media/schemas";

const requiredMessage = {
  companyName: "Tên công ty là bắt buộc.",
  shortName: "Tên ngắn là bắt buộc.",
  slogan: "Slogan là bắt buộc.",
  description: "Mô tả công ty là bắt buộc.",
  hotline: "Hotline là bắt buộc.",
  email: "Email là bắt buộc.",
  address: "Địa chỉ là bắt buộc.",
  workingHours: "Giờ làm việc là bắt buộc.",
  onlineSupportHours: "Giờ hỗ trợ online là bắt buộc.",
  responseCommitment: "Cam kết phản hồi là bắt buộc.",
} as const;

const phoneLikePattern = /^[+()\d.\-\s]+$/;
const logoExtensions = IMAGE_MEDIA_EXTENSIONS.filter(
  (extension) => extension !== ".ico",
);
const faviconExtensions = [".ico", ".svg", ".png"];

function trimmedRequiredString(
  field: keyof typeof requiredMessage,
  max: number,
  maxMessage: string,
) {
  return z
    .string()
    .trim()
    .min(1, requiredMessage[field])
    .max(max, maxMessage);
}

export function normalizeSettingsEmail(value: string) {
  return value.trim().toLowerCase();
}

export function isValidSettingsPhone(value: string) {
  const trimmed = value.trim();
  const digitCount = trimmed.replace(/\D/g, "").length;

  return phoneLikePattern.test(trimmed) && digitCount >= 8;
}

function optionalTrimmedString(max: number, maxMessage: string) {
  return z.string().trim().max(max, maxMessage);
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);

    return Boolean(url.hostname) && (url.protocol === "http:" || url.protocol === "https:");
  } catch {
    return false;
  }
}

function isBlankOrHttpUrl(value: string) {
  return value === "" || isHttpUrl(value);
}

export const updateCompanyContactSettingsSchema = z.object({
  companyName: trimmedRequiredString(
    "companyName",
    160,
    "Tên công ty không được vượt quá 160 ký tự.",
  ),
  shortName: trimmedRequiredString(
    "shortName",
    40,
    "Tên ngắn không được vượt quá 40 ký tự.",
  ),
  slogan: trimmedRequiredString(
    "slogan",
    220,
    "Slogan không được vượt quá 220 ký tự.",
  ),
  description: trimmedRequiredString(
    "description",
    600,
    "Mô tả công ty không được vượt quá 600 ký tự.",
  ),
  hotline: trimmedRequiredString(
    "hotline",
    40,
    "Hotline không được vượt quá 40 ký tự.",
  ).refine(isValidSettingsPhone, "Hotline không hợp lệ."),
  email: z
    .string()
    .transform(normalizeSettingsEmail)
    .pipe(
      z
        .string()
        .min(1, requiredMessage.email)
        .max(254, "Email không được vượt quá 254 ký tự.")
        .pipe(z.email({ message: "Email không hợp lệ." })),
    ),
  address: trimmedRequiredString(
    "address",
    300,
    "Địa chỉ không được vượt quá 300 ký tự.",
  ),
  workingHours: trimmedRequiredString(
    "workingHours",
    160,
    "Giờ làm việc không được vượt quá 160 ký tự.",
  ),
  onlineSupportHours: trimmedRequiredString(
    "onlineSupportHours",
    160,
    "Giờ hỗ trợ online không được vượt quá 160 ký tự.",
  ),
  responseCommitment: trimmedRequiredString(
    "responseCommitment",
    160,
    "Cam kết phản hồi không được vượt quá 160 ký tự.",
  ),
});

export type UpdateCompanyContactSettingsInput = z.infer<
  typeof updateCompanyContactSettingsSchema
>;

export const updateBrandSeoSettingsSchema = z.object({
  zaloUrl: optionalTrimmedString(
    2048,
    "URL Zalo không được vượt quá 2048 ký tự.",
  ).refine(isBlankOrHttpUrl, "URL Zalo không hợp lệ."),
  facebookUrl: optionalTrimmedString(
    2048,
    "URL Facebook không được vượt quá 2048 ký tự.",
  ).refine(isBlankOrHttpUrl, "URL Facebook không hợp lệ."),
  logoRef: optionalTrimmedString(
    2048,
    "Tham chiếu logo không được vượt quá 2048 ký tự.",
  ).refine(
    (value) => isBlankOrSupportedMediaReference(value, logoExtensions),
    "Logo chỉ hỗ trợ SVG, PNG, WEBP, JPG, JPEG hoặc AVIF.",
  ),
  faviconRef: optionalTrimmedString(
    2048,
    "Tham chiếu favicon không được vượt quá 2048 ký tự.",
  ).refine(
    (value) => isBlankOrSupportedMediaReference(value, faviconExtensions),
    "Favicon chỉ hỗ trợ ICO, SVG hoặc PNG.",
  ),
  defaultSeoTitle: z
    .string()
    .trim()
    .min(1, "Tiêu đề SEO mặc định là bắt buộc.")
    .max(70, "Tiêu đề SEO mặc định không được vượt quá 70 ký tự."),
  defaultMetaDescription: z
    .string()
    .trim()
    .min(1, "Mô tả meta mặc định là bắt buộc.")
    .max(
      170,
      "Mô tả meta mặc định không được vượt quá 170 ký tự.",
    ),
});

export type UpdateBrandSeoSettingsInput = z.infer<
  typeof updateBrandSeoSettingsSchema
>;
