import { z } from "zod";

import { isSafeCtaHref } from "@server/content/schemas";
import {
  IMAGE_MEDIA_EXTENSIONS,
  isBlankOrSupportedMediaReference,
} from "@server/media/schemas";
import {
  SAMPLE_WEBSITE_VISIBILITIES,
  type SampleWebsiteVisibility,
} from "./samples.types";

export const SAMPLE_IMAGE_MEDIA_EXTENSIONS = IMAGE_MEDIA_EXTENSIONS.filter(
  (extension) => extension !== ".ico",
);

const unsafeUrlMessage = "URL khong hop le.";
const mediaMessage = "Media chi ho tro SVG, PNG, WebP, JPG, JPEG hoac AVIF.";

function optionalId(value: unknown) {
  const normalized = value == null ? "" : String(value).trim();

  return normalized || undefined;
}

function trimmedString(max: number, message: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().max(max, message),
  );
}

function numberFromForm(value: unknown) {
  if (value == null || value === "") {
    return 0;
  }

  return Number(value);
}

function strictNumberFromForm(value: unknown) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : Number.NaN;
  }

  if (typeof value !== "string") {
    return Number.NaN;
  }

  const normalized = value.trim();

  if (!/^-?\d+$/.test(normalized)) {
    return Number.NaN;
  }

  return Number(normalized);
}

function parseJsonField(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export function isSafeSampleLink(value: string) {
  const trimmed = value.trim();

  return Boolean(trimmed && !trimmed.startsWith("#") && isSafeCtaHref(trimmed));
}

export function isBlankOrSafeSampleLink(value: string) {
  return value === "" || isSafeSampleLink(value);
}

export function isBlankOrSampleImageReference(value: string) {
  return isBlankOrSupportedMediaReference(value, SAMPLE_IMAGE_MEDIA_EXTENSIONS);
}

export const sampleWebsiteVisibilitySchema = z.enum(SAMPLE_WEBSITE_VISIBILITIES);

export const saveSampleWebsiteDraftSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  name: trimmedString(120, "Ten sample khong duoc vuot qua 120 ky tu."),
  industry: trimmedString(120, "Nganh nghe khong duoc vuot qua 120 ky tu."),
  priceFrom: trimmedString(80, "Gia tu khong duoc vuot qua 80 ky tu."),
  shortDescription: trimmedString(
    600,
    "Mo ta ngan khong duoc vuot qua 600 ky tu.",
  ),
  thumbnailRef: trimmedString(
    2048,
    "Thumbnail reference khong duoc vuot qua 2048 ky tu.",
  ).refine(isBlankOrSampleImageReference, mediaMessage),
  desktopImageRef: trimmedString(
    2048,
    "Desktop image reference khong duoc vuot qua 2048 ky tu.",
  ).refine(isBlankOrSampleImageReference, mediaMessage),
  mobileImageRef: trimmedString(
    2048,
    "Mobile image reference khong duoc vuot qua 2048 ky tu.",
  ).refine(isBlankOrSampleImageReference, mediaMessage),
  demoHref: trimmedString(2048, "Demo URL khong duoc vuot qua 2048 ky tu.")
    .refine(isBlankOrSafeSampleLink, unsafeUrlMessage),
  quoteCtaLabel: trimmedString(80, "Nhan CTA khong duoc vuot qua 80 ky tu."),
  quoteCtaHref: trimmedString(2048, "URL CTA khong duoc vuot qua 2048 ky tu.")
    .refine(isBlankOrSafeSampleLink, unsafeUrlMessage),
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "draft" : value),
    sampleWebsiteVisibilitySchema,
  ),
  displayOrder: z.preprocess(
    numberFromForm,
    z
      .number({ error: "Thu tu hien thi phai la so." })
      .int("Thu tu hien thi phai la so nguyen.")
      .min(0, "Thu tu hien thi khong duoc nho hon 0.")
      .max(9999, "Thu tu hien thi khong duoc vuot qua 9999."),
  ),
});

export type SaveSampleWebsiteDraftInput = z.infer<
  typeof saveSampleWebsiteDraftSchema
>;

export const publishSampleWebsiteSchema = z.object({
  id: z.string().trim().min(1, "Sample website la bat buoc."),
});

export type PublishSampleWebsiteInput = z.infer<
  typeof publishSampleWebsiteSchema
>;

export const archiveSampleWebsiteSchema = publishSampleWebsiteSchema;

export type ArchiveSampleWebsiteInput = z.infer<
  typeof archiveSampleWebsiteSchema
>;

const sampleWebsiteOrderItemSchema = z.object({
  id: z.string().trim().min(1, "Website mau la bat buoc."),
  displayOrder: z.preprocess(
    strictNumberFromForm,
    z
      .number({ error: "Thu tu hien thi phai la so." })
      .int("Thu tu hien thi phai la so nguyen.")
      .min(0, "Thu tu hien thi khong duoc nho hon 0.")
      .max(9999, "Thu tu hien thi khong duoc vuot qua 9999."),
  ),
});

function sampleWebsiteOrderFromFormObject(value: unknown) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const record = value as Record<string, unknown>;

  if (Array.isArray(record.order)) {
    return record;
  }

  const namedOrderEntries = Object.entries(record)
    .filter(([key]) => key.startsWith("displayOrder:"))
    .map(([key, displayOrder]) => ({
      id: key.slice("displayOrder:".length),
      displayOrder,
    }));

  if (namedOrderEntries.length > 0) {
    return {
      order: namedOrderEntries,
    };
  }

  return {
    order: parseJsonField(record.orderJson),
  };
}

export const updateSampleWebsiteOrderSchema = z
  .preprocess(
    sampleWebsiteOrderFromFormObject,
    z.object({
      order: z
        .array(sampleWebsiteOrderItemSchema)
        .min(1, "Du lieu thu tu website mau la bat buoc."),
    }),
  )
  .superRefine((value, ctx) => {
    const uniqueIds = new Set(value.order.map((item) => item.id));

    if (uniqueIds.size !== value.order.length) {
      ctx.addIssue({
        code: "custom",
        path: ["order"],
        message: "Du lieu thu tu khong duoc trung website mau.",
      });
    }

    const uniqueOrders = new Set(value.order.map((item) => item.displayOrder));

    if (uniqueOrders.size !== value.order.length) {
      ctx.addIssue({
        code: "custom",
        path: ["order"],
        message: "Thu tu hien thi khong duoc trung nhau.",
      });
    }
  });

export type UpdateSampleWebsiteOrderInput = z.infer<
  typeof updateSampleWebsiteOrderSchema
>;

export function isSampleWebsiteVisibility(
  value: string,
): value is SampleWebsiteVisibility {
  return (SAMPLE_WEBSITE_VISIBILITIES as readonly string[]).includes(value);
}
