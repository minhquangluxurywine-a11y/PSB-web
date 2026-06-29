import { and, asc, count, desc, eq, ilike, or } from "drizzle-orm";

import { db } from "@db/client";
import { mediaAssets } from "@db/schema/media";
import type { MediaAssetListItem, MediaAssetListPage } from "./media.types";
import {
  mediaLibraryFilterSchema,
  mediaPickerFilterSchema,
  type MediaAssetStatus,
  type MediaLibraryFilters,
  type MediaReferenceKind,
} from "./schemas";

export const DEFAULT_MEDIA_PAGE_SIZE = 25;

const defaultMediaLibraryFilters: MediaLibraryFilters = {
  search: "",
  mediaKind: "all",
  extension: "all",
  page: 1,
};

export interface MediaAssetRow {
  id: string;
  label: string;
  reference: string;
  fileName?: string | null;
  storageKey?: string | null;
  publicPath?: string | null;
  mediaKind: string;
  extension: string;
  mimeType?: string | null;
  byteSize?: number | null;
  originalFileName?: string | null;
  altText: string | null;
  status?: string | null;
  createdAt?: Date | null;
  updatedAt: Date;
}

const updatedAtFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getMediaKind(value: string): MediaReferenceKind {
  return value === "document" ? "document" : "image";
}

function getMediaStatus(value: string | null | undefined): MediaAssetStatus {
  return value === "deleted" ? "deleted" : "active";
}

const bytesFormatter = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 1,
});

function formatBytes(value: number | null | undefined) {
  if (!value || value <= 0) {
    return "Chua co dung luong";
  }

  if (value >= 1024 * 1024) {
    return `${bytesFormatter.format(value / (1024 * 1024))} MB`;
  }

  return `${bytesFormatter.format(value / 1024)} KB`;
}

function getDateLabel(value: Date | null | undefined) {
  return value ? updatedAtFormatter.format(value) : "Chua co du lieu";
}

export function toMediaAssetListItem(row: MediaAssetRow): MediaAssetListItem {
  const publicPath = row.publicPath ?? "";
  const reference = publicPath || row.reference;

  return {
    id: row.id,
    label: row.label,
    reference,
    fileName: row.fileName ?? "",
    storageKey: row.storageKey ?? "",
    publicPath,
    mediaKind: getMediaKind(row.mediaKind),
    extension: row.extension,
    mimeType: row.mimeType ?? "",
    byteSize: row.byteSize ?? null,
    byteSizeLabel: formatBytes(row.byteSize),
    originalFileName: row.originalFileName ?? "",
    altText: row.altText ?? "",
    status: getMediaStatus(row.status),
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt),
    createdAt: row.createdAt ?? null,
    createdAtLabel: getDateLabel(row.createdAt),
  };
}

function getMediaSelectColumns() {
  return {
    id: mediaAssets.id,
    label: mediaAssets.label,
    reference: mediaAssets.reference,
    fileName: mediaAssets.fileName,
    storageKey: mediaAssets.storageKey,
    publicPath: mediaAssets.publicPath,
    mediaKind: mediaAssets.mediaKind,
    extension: mediaAssets.extension,
    mimeType: mediaAssets.mimeType,
    byteSize: mediaAssets.byteSize,
    originalFileName: mediaAssets.originalFileName,
    altText: mediaAssets.altText,
    status: mediaAssets.status,
    createdAt: mediaAssets.createdAt,
    updatedAt: mediaAssets.updatedAt,
  };
}

function getListConditions(filters: MediaLibraryFilters) {
  const conditions = [eq(mediaAssets.status, "active")];

  if (filters.search) {
    const pattern = `%${filters.search}%`;

    conditions.push(
      or(
        ilike(mediaAssets.label, pattern),
        ilike(mediaAssets.fileName, pattern),
        ilike(mediaAssets.reference, pattern),
        ilike(mediaAssets.altText, pattern),
      )!,
    );
  }

  if (filters.mediaKind !== "all") {
    conditions.push(eq(mediaAssets.mediaKind, filters.mediaKind));
  }

  if (filters.extension !== "all") {
    conditions.push(eq(mediaAssets.extension, filters.extension));
  }

  return conditions;
}

function getTotalCount(value: unknown) {
  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "bigint") {
    return Number(value);
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

function getPageHref(basePath: string, filters: MediaLibraryFilters, page: number) {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.mediaKind !== "all") {
    params.set("mediaKind", filters.mediaKind);
  }

  if (filters.extension !== "all") {
    params.set("extension", filters.extension);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();

  return query ? `${basePath}?${query}` : basePath;
}

type MediaSelectClient = Pick<typeof db, "select">;

export async function listMediaAssets(
  input: Partial<MediaLibraryFilters> = {},
  {
    dbClient = db,
    pageSize = DEFAULT_MEDIA_PAGE_SIZE,
  }: { dbClient?: MediaSelectClient; pageSize?: number } = {},
): Promise<MediaAssetListPage> {
  const parsedFilters = mediaLibraryFilterSchema.safeParse(input);
  const filters = parsedFilters.success ? parsedFilters.data : defaultMediaLibraryFilters;
  const conditions = getListConditions(filters);
  const whereClause = and(...conditions);
  const boundedPageSize = Math.min(Math.max(pageSize, 1), 100);

  const [totalRow] = await dbClient
    .select({ total: count() })
    .from(mediaAssets)
    .where(whereClause);
  const totalCount = getTotalCount(totalRow?.total);
  const totalPages = Math.max(1, Math.ceil(totalCount / boundedPageSize));
  const currentPage = Math.min(filters.page, totalPages);
  const currentFilters = { ...filters, page: currentPage };
  const offset = (currentPage - 1) * boundedPageSize;
  const rows = (await dbClient
    .select(getMediaSelectColumns())
    .from(mediaAssets)
    .where(whereClause)
    .orderBy(desc(mediaAssets.updatedAt), asc(mediaAssets.id))
    .limit(boundedPageSize)
    .offset(offset)) as MediaAssetRow[];

  return {
    items: rows.map(toMediaAssetListItem),
    filters: currentFilters,
    page: currentPage,
    pageSize: boundedPageSize,
    totalCount,
    totalPages,
    hasPreviousPage: currentPage > 1,
    hasNextPage: currentPage < totalPages,
  };
}

export async function getMediaPickerAssets(
  input: Partial<MediaLibraryFilters & { limit: number }> = {},
  { dbClient = db }: { dbClient?: MediaSelectClient } = {},
) {
  const filters = mediaPickerFilterSchema.parse(input);
  const conditions = getListConditions({ ...filters, page: 1 });

  const rows = (await dbClient
    .select(getMediaSelectColumns())
    .from(mediaAssets)
    .where(and(...conditions))
    .orderBy(desc(mediaAssets.updatedAt), asc(mediaAssets.id))
    .limit(filters.limit)) as MediaAssetRow[];

  return rows.map(toMediaAssetListItem);
}

export function getMediaPageHref(filters: MediaLibraryFilters, page: number) {
  return getPageHref("/admin/media", filters, page);
}

export async function listRecentMediaAssets(limit = 25) {
  const rows = await db
    .select(getMediaSelectColumns())
    .from(mediaAssets)
    .where(eq(mediaAssets.status, "active"))
    .orderBy(desc(mediaAssets.updatedAt), asc(mediaAssets.id))
    .limit(limit);

  return rows.map(toMediaAssetListItem);
}
