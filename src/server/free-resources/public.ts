import { asc, desc, eq } from "drizzle-orm";

import { db } from "@db/client";
import { publishedFreeResources } from "@db/schema/free-resources";
import type {
  PublishedFreeResourceRow,
  PublishedFreeResourceLeadTarget,
  PublishedFreeResourcesModel,
  PublicFreeResource,
} from "./free-resources.types";
import {
  FREE_RESOURCE_LEAD_FORM_SCHEMA,
  isFreeResourceFileReference,
} from "./schemas";

type FreeResourcesSelectClient = Pick<typeof db, "select">;

interface PublishedFreeResourcesReadOptions {
  dbClient?: FreeResourcesSelectClient;
}

interface PublishedFreeResourceLeadTargetOptions
  extends PublishedFreeResourcesReadOptions {
  id: string;
}

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function isConfiguredPublishedResource(row: PublishedFreeResourceRow) {
  const fileRef = normalizeOptionalText(row.fileRef);

  return (
    row.visibility === "visible" &&
    normalizeOptionalText(row.leadFormSchema) === FREE_RESOURCE_LEAD_FORM_SCHEMA &&
    Boolean(normalizeOptionalText(row.leadFormTitle)) &&
    Boolean(normalizeOptionalText(row.leadFormSubmitLabel)) &&
    Boolean(normalizeOptionalText(row.leadFormPrivacyNote)) &&
    isFreeResourceFileReference(fileRef)
  );
}

function toPublicFreeResource(row: PublishedFreeResourceRow): PublicFreeResource {
  return {
    id: row.id,
    name: normalizeOptionalText(row.name),
    description: normalizeOptionalText(row.description),
    leadFormSchema: normalizeOptionalText(row.leadFormSchema),
    leadFormTitle: normalizeOptionalText(row.leadFormTitle),
    leadFormDescription: normalizeOptionalText(row.leadFormDescription),
    leadFormSubmitLabel: normalizeOptionalText(row.leadFormSubmitLabel),
    leadFormPrivacyNote: normalizeOptionalText(row.leadFormPrivacyNote),
  };
}

function toPublishedFreeResourceLeadTarget(
  row: PublishedFreeResourceRow,
): PublishedFreeResourceLeadTarget {
  return {
    ...toPublicFreeResource(row),
    fileRef: normalizeOptionalText(row.fileRef),
  };
}

function selectPublishedResourceRows(dbClient: FreeResourcesSelectClient) {
  return dbClient
    .select({
      id: publishedFreeResources.id,
      name: publishedFreeResources.name,
      description: publishedFreeResources.description,
      fileRef: publishedFreeResources.fileRef,
      visibility: publishedFreeResources.visibility,
      leadFormSchema: publishedFreeResources.leadFormSchema,
      leadFormTitle: publishedFreeResources.leadFormTitle,
      leadFormDescription: publishedFreeResources.leadFormDescription,
      leadFormSubmitLabel: publishedFreeResources.leadFormSubmitLabel,
      leadFormPrivacyNote: publishedFreeResources.leadFormPrivacyNote,
      publishedByUserId: publishedFreeResources.publishedByUserId,
      createdAt: publishedFreeResources.createdAt,
      updatedAt: publishedFreeResources.updatedAt,
      publishedAt: publishedFreeResources.publishedAt,
    })
    .from(publishedFreeResources);
}

export async function getPublishedFreeResources(
  options: PublishedFreeResourcesReadOptions = {},
): Promise<PublishedFreeResourcesModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedFreeResourceRow[];

  try {
    rows = (await selectPublishedResourceRows(dbClient)
      .orderBy(
        desc(publishedFreeResources.publishedAt),
        asc(publishedFreeResources.id),
      )) as PublishedFreeResourceRow[];
  } catch (error) {
    if (!options.dbClient) {
      return { source: "published", items: [] };
    }

    throw error;
  }

  return {
    source: "published",
    items: rows.filter(isConfiguredPublishedResource).map(toPublicFreeResource),
  };
}

export async function getPublishedFreeResourceLeadTarget({
  id,
  dbClient = db,
}: PublishedFreeResourceLeadTargetOptions): Promise<
  PublishedFreeResourceLeadTarget | null
> {
  const [row] = (await selectPublishedResourceRows(dbClient)
    .where(eq(publishedFreeResources.id, id))
    .limit(1)) as PublishedFreeResourceRow[];

  if (!row || !isConfiguredPublishedResource(row)) {
    return null;
  }

  return toPublishedFreeResourceLeadTarget(row);
}
