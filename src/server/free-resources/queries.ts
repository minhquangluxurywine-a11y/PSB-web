import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { freeResources } from "@db/schema/free-resources";
import type {
  FreeResourceDraftRow,
  FreeResourceDraftValues,
  FreeResourceListItem,
  FreeResourceStatusVariant,
  FreeResourceVisibility,
} from "./free-resources.types";
import {
  DEFAULT_FREE_RESOURCE_LEAD_FORM_VALUES,
  isFreeResourceVisibility,
} from "./schemas";

type FreeResourcesSelectClient = Pick<typeof db, "select">;

type FreeResourceListRow = FreeResourceDraftRow & {
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
};

const updatedByUser = alias(user, "free_resource_updated_by_user");
const publishedByUser = alias(user, "free_resource_published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getDateLabel(date: Date | null, fallback: string) {
  return date ? dateTimeFormatter.format(date) : fallback;
}

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeVisibility(value: string): FreeResourceVisibility {
  return isFreeResourceVisibility(value) ? value : "draft";
}

export function getDefaultFreeResourceValues(): FreeResourceDraftValues {
  return {
    name: "",
    description: "",
    fileRef: "",
    visibility: "draft",
    ...DEFAULT_FREE_RESOURCE_LEAD_FORM_VALUES,
  };
}

export function getFreeResourceVisibilityPresentation(
  visibility: string,
): { label: string; variant: FreeResourceStatusVariant } {
  switch (visibility) {
    case "visible":
      return { label: "Hien thi", variant: "success" };
    case "hidden":
      return { label: "An", variant: "warning" };
    case "archived":
      return { label: "Luu tru", variant: "neutral" };
    case "draft":
    default:
      return { label: "Nhap", variant: "info" };
  }
}

function getLifecyclePresentation(
  row: FreeResourceDraftRow,
): { label: string; variant: FreeResourceStatusVariant } {
  if (!row.publishedAt) {
    return { label: "Chua publish", variant: "warning" };
  }

  if (row.updatedAt > row.publishedAt) {
    return { label: "Co thay doi nhap", variant: "warning" };
  }

  if (row.visibility === "hidden") {
    return { label: "An cong khai", variant: "warning" };
  }

  if (row.visibility === "archived") {
    return { label: "Da luu tru", variant: "neutral" };
  }

  return { label: "Cong khai", variant: "success" };
}

function getFileSummary(row: FreeResourceDraftRow) {
  return normalizeOptionalText(row.fileRef) ? "1/1 PDF ref" : "0/1 PDF ref";
}

function selectFreeResourceRows(dbClient: FreeResourcesSelectClient) {
  return dbClient
    .select({
      id: freeResources.id,
      name: freeResources.name,
      description: freeResources.description,
      fileRef: freeResources.fileRef,
      visibility: freeResources.visibility,
      leadFormSchema: freeResources.leadFormSchema,
      leadFormTitle: freeResources.leadFormTitle,
      leadFormDescription: freeResources.leadFormDescription,
      leadFormSubmitLabel: freeResources.leadFormSubmitLabel,
      leadFormPrivacyNote: freeResources.leadFormPrivacyNote,
      updatedByUserId: freeResources.updatedByUserId,
      publishedByUserId: freeResources.publishedByUserId,
      createdAt: freeResources.createdAt,
      updatedAt: freeResources.updatedAt,
      publishedAt: freeResources.publishedAt,
      updatedByEmail: updatedByUser.email,
      updatedByName: updatedByUser.name,
      publishedByEmail: publishedByUser.email,
      publishedByName: publishedByUser.name,
    })
    .from(freeResources)
    .leftJoin(updatedByUser, eq(freeResources.updatedByUserId, updatedByUser.id))
    .leftJoin(
      publishedByUser,
      eq(freeResources.publishedByUserId, publishedByUser.id),
    );
}

function toFreeResourceListItem(row: FreeResourceListRow): FreeResourceListItem {
  const visibility = normalizeVisibility(row.visibility);
  const status = getFreeResourceVisibilityPresentation(visibility);
  const lifecycle = getLifecyclePresentation({ ...row, visibility });

  return {
    id: row.id,
    name: normalizeOptionalText(row.name),
    description: normalizeOptionalText(row.description),
    fileRef: normalizeOptionalText(row.fileRef),
    visibility,
    leadFormSchema: normalizeOptionalText(row.leadFormSchema),
    leadFormTitle: normalizeOptionalText(row.leadFormTitle),
    leadFormDescription: normalizeOptionalText(row.leadFormDescription),
    leadFormSubmitLabel: normalizeOptionalText(row.leadFormSubmitLabel),
    leadFormPrivacyNote: normalizeOptionalText(row.leadFormPrivacyNote),
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    fileSummary: getFileSummary(row),
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt, "Chua cap nhat"),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: normalizeOptionalText(row.updatedByEmail) || null,
    updatedByName: normalizeOptionalText(row.updatedByName) || null,
    publishedAt: row.publishedAt,
    publishedAtLabel: getDateLabel(row.publishedAt, "Chua publish"),
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: normalizeOptionalText(row.publishedByEmail) || null,
    publishedByName: normalizeOptionalText(row.publishedByName) || null,
  };
}

export async function getFreeResourceAdminList({
  dbClient = db,
}: { dbClient?: FreeResourcesSelectClient } = {}): Promise<
  FreeResourceListItem[]
> {
  const rows = (await selectFreeResourceRows(dbClient)
    .orderBy(desc(freeResources.updatedAt), desc(freeResources.id))) as
    FreeResourceListRow[];

  return rows.map(toFreeResourceListItem);
}

export async function getFreeResourceDraftById({
  id,
  dbClient = db,
}: {
  id: string;
  dbClient?: FreeResourcesSelectClient;
}): Promise<FreeResourceListItem | null> {
  const [row] = (await selectFreeResourceRows(dbClient)
    .where(eq(freeResources.id, id))
    .limit(1)) as FreeResourceListRow[];

  return row ? toFreeResourceListItem(row) : null;
}
