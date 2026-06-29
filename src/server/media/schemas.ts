import { z } from "zod";

import {
  getMediaStorageConfig,
  type MediaStorageConfig,
} from "./storage";

export type MediaReferenceKind = "image" | "document";

export const MEDIA_ASSET_STATUSES = ["active", "deleted"] as const;
export type MediaAssetStatus = (typeof MEDIA_ASSET_STATUSES)[number];

export interface MediaReferenceMetadata {
  mediaKind: MediaReferenceKind;
  extension: string;
  pathname: string;
}

export const IMAGE_MEDIA_EXTENSIONS = [
  ".svg",
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".avif",
  ".ico",
] as const;
export const DOCUMENT_MEDIA_EXTENSIONS = [".pdf"] as const;
export const SUPPORTED_MEDIA_EXTENSIONS = [
  ...IMAGE_MEDIA_EXTENSIONS,
  ...DOCUMENT_MEDIA_EXTENSIONS,
] as const;

const IMAGE_MEDIA_MIME_TYPES: Record<string, readonly string[]> = {
  ".svg": ["image/svg+xml"],
  ".png": ["image/png"],
  ".webp": ["image/webp"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".avif": ["image/avif"],
  ".ico": ["image/x-icon", "image/vnd.microsoft.icon"],
};

const DOCUMENT_MEDIA_MIME_TYPES: Record<string, readonly string[]> = {
  ".pdf": ["application/pdf"],
};

const mediaReferenceMessage =
  "Định dạng hỗ trợ: SVG, PNG, WEBP, JPG, JPEG, AVIF, ICO hoặc PDF. Ảnh tối đa 5MB, tài liệu PDF tối đa 20MB.";

function getReferencePathname(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }

  if (trimmed.startsWith("/")) {
    try {
      return new URL(trimmed, "https://psb.local").pathname.toLowerCase();
    } catch {
      return null;
    }
  }

  try {
    const url = new URL(trimmed);
    if (
      !url.hostname ||
      (url.protocol !== "http:" && url.protocol !== "https:")
    ) {
      return null;
    }

    return url.pathname.toLowerCase();
  } catch {
    return null;
  }
}

function getExtension(pathname: string, extensions: readonly string[]) {
  return extensions.find((extension) => pathname.endsWith(extension)) ?? null;
}

export function getMediaReferenceMetadata(
  value: string,
  extensions: readonly string[] = SUPPORTED_MEDIA_EXTENSIONS,
): MediaReferenceMetadata | null {
  const pathname = getReferencePathname(value);

  if (!pathname) {
    return null;
  }

  const extension = getExtension(pathname, extensions);

  if (!extension) {
    return null;
  }

  return {
    mediaKind: extension === ".pdf" ? "document" : "image",
    extension,
    pathname,
  };
}

export function isSupportedMediaReference(
  value: string,
  extensions: readonly string[] = SUPPORTED_MEDIA_EXTENSIONS,
) {
  return Boolean(getMediaReferenceMetadata(value, extensions));
}

export function isBlankOrSupportedMediaReference(
  value: string,
  extensions: readonly string[] = SUPPORTED_MEDIA_EXTENSIONS,
) {
  return value === "" || isSupportedMediaReference(value, extensions);
}

function isFileLike(value: unknown): value is File {
  return (
    (typeof File !== "undefined" && value instanceof File) ||
    (value !== null &&
      typeof value === "object" &&
      "name" in value &&
      "size" in value &&
      "type" in value &&
      "arrayBuffer" in value)
  );
}

function getFileExtension(fileName: string) {
  const normalized = fileName.trim().toLowerCase();
  const lastDotIndex = normalized.lastIndexOf(".");

  return lastDotIndex >= 0 ? normalized.slice(lastDotIndex) : "";
}

function getAllowedMimeTypes(extension: string) {
  return IMAGE_MEDIA_MIME_TYPES[extension] ?? DOCUMENT_MEDIA_MIME_TYPES[extension];
}

export interface MediaUploadFileMetadata {
  mediaKind: MediaReferenceKind;
  extension: string;
  mimeType: string;
  byteSize: number;
  originalFileName: string;
}

export function getMediaUploadFileMetadata(
  file: File,
  config: Pick<MediaStorageConfig, "maxImageBytes" | "maxDocumentBytes"> =
    getMediaStorageConfig(),
): MediaUploadFileMetadata | null {
  const extension = getFileExtension(file.name);
  const mediaKind = DOCUMENT_MEDIA_EXTENSIONS.includes(
    extension as (typeof DOCUMENT_MEDIA_EXTENSIONS)[number],
  )
    ? "document"
    : IMAGE_MEDIA_EXTENSIONS.includes(
        extension as (typeof IMAGE_MEDIA_EXTENSIONS)[number],
      )
      ? "image"
      : null;

  if (!mediaKind) {
    return null;
  }

  const allowedMimeTypes = getAllowedMimeTypes(extension);
  const mimeType = file.type.trim().toLowerCase();

  if (!allowedMimeTypes?.includes(mimeType)) {
    return null;
  }

  const maxBytes =
    mediaKind === "image" ? config.maxImageBytes : config.maxDocumentBytes;

  if (file.size <= 0 || file.size > maxBytes) {
    return null;
  }

  return {
    mediaKind,
    extension,
    mimeType,
    byteSize: file.size,
    originalFileName: file.name,
  };
}

export const mediaReferenceInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Tên tham chiếu là bắt buộc.")
    .max(120, "Tên tham chiếu không được vượt quá 120 ký tự."),
  reference: z
    .string()
    .trim()
    .min(1, "URL hoặc asset reference là bắt buộc.")
    .max(2048, "URL hoặc asset reference không được vượt quá 2048 ký tự.")
    .refine(isSupportedMediaReference, mediaReferenceMessage),
  altText: z.preprocess(
    (value) => value ?? "",
    z.string().trim().max(180, "Alt text không được vượt quá 180 ký tự."),
  ),
});

export const mediaUploadInputSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, "Ten media la bat buoc.")
      .max(120, "Ten media khong duoc vuot qua 120 ky tu."),
    altText: z.preprocess(
      (value) => value ?? "",
      z.string().trim().max(180, "Alt text khong duoc vuot qua 180 ky tu."),
    ),
    file: z.custom<File>(isFileLike, {
      message: "Chon tep media hop le.",
    }),
  })
  .superRefine((value, context) => {
    if (!getMediaUploadFileMetadata(value.file)) {
      context.addIssue({
        code: "custom",
        path: ["file"],
        message:
          "Chi ho tro SVG, PNG, WEBP, JPG, JPEG, AVIF, ICO toi da 5MB hoac PDF toi da 20MB.",
      });
    }
  });

export const mediaMetadataInputSchema = z.object({
  id: z.string().trim().min(1, "Thieu media asset."),
  label: z
    .string()
    .trim()
    .min(1, "Ten media la bat buoc.")
    .max(120, "Ten media khong duoc vuot qua 120 ky tu."),
  altText: z.preprocess(
    (value) => value ?? "",
    z.string().trim().max(180, "Alt text khong duoc vuot qua 180 ky tu."),
  ),
});

const mediaKindFilterSchema = z.preprocess(
  (value) => {
    const normalized = String(value ?? "all").trim();

    return normalized || "all";
  },
  z.enum(["all", "image", "document"]).default("all"),
);

const extensionFilterSchema = z.preprocess(
  (value) => {
    const normalized = String(value ?? "all").trim().toLowerCase();

    return normalized || "all";
  },
  z
    .string()
    .refine(
      (value) =>
        value === "all" ||
        (SUPPORTED_MEDIA_EXTENSIONS as readonly string[]).includes(value),
      "Dinh dang media khong hop le.",
    )
    .default("all"),
);

const pageFilterSchema = z.preprocess((value) => {
  const parsed = Number(value ?? 1);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}, z.number().int().min(1).max(999).default(1));

export const mediaLibraryFilterSchema = z.object({
  search: z.preprocess(
    (value) => String(value ?? "").trim(),
    z.string().max(120, "Tu khoa tim kiem khong duoc vuot qua 120 ky tu."),
  ),
  mediaKind: mediaKindFilterSchema,
  extension: extensionFilterSchema,
  page: pageFilterSchema,
});

export const mediaPickerFilterSchema = mediaLibraryFilterSchema
  .omit({ search: true, page: true })
  .extend({
    search: z.preprocess(
      (value) => String(value ?? "").trim(),
      z.string().max(120).default(""),
    ),
    limit: z.preprocess((value) => {
      const parsed = Number(value ?? 25);

      return Number.isInteger(parsed) && parsed > 0 ? parsed : 25;
    }, z.number().int().min(1).max(100).default(25)),
  });

export const mediaDeleteInputSchema = z.object({
  id: z.string().trim().min(1, "Thieu media asset."),
  confirmation: z
    .string()
    .trim()
    .min(1, "Nhap ten hoac ID media de xac nhan xoa.")
    .max(160, "Xac nhan xoa khong duoc vuot qua 160 ky tu."),
});

export type MediaReferenceInput = z.infer<typeof mediaReferenceInputSchema>;
export type CreateMediaReferenceInput = MediaReferenceInput;
export type MediaUploadInput = z.infer<typeof mediaUploadInputSchema>;
export type MediaMetadataInput = z.infer<typeof mediaMetadataInputSchema>;
export type MediaLibraryFilters = z.infer<typeof mediaLibraryFilterSchema>;
export type MediaPickerFilters = z.infer<typeof mediaPickerFilterSchema>;
export type MediaDeleteInput = z.infer<typeof mediaDeleteInputSchema>;
