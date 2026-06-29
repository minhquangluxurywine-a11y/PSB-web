import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import { freeResources, publishedFreeResources } from "@db/schema/free-resources";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import { getFreeResourceVisibilityPresentation } from "./queries";
import type {
  FreeResourceDraftRow,
  FreeResourceDraftValues,
  FreeResourceFieldErrors,
  FreeResourceListItem,
  FreeResourceMutationOptions,
  FreeResourcePublishBlocker,
  FreeResourceRevisionSnapshot,
  FreeResourceRevisionSnapshotPayload,
  FreeResourceVisibility,
  HideFreeResourceResult,
  PublishedFreeResourceRow,
  PublicFreeResource,
  PublishFreeResourceResult,
  SaveFreeResourceDraftResult,
} from "./free-resources.types";
import type {
  HideFreeResourceInput,
  PublishFreeResourceInput,
  SaveFreeResourceDraftInput,
} from "./schemas";
import {
  DEFAULT_FREE_RESOURCE_LEAD_FORM_VALUES,
  isFreeResourceFileReference,
  isFreeResourceVisibility,
  isSupportedFreeResourceLeadFormSchema,
} from "./schemas";

type FreeResourcesSelectClient = Pick<typeof db, "select">;
type FreeResourcesInsertClient = Pick<typeof db, "insert">;
type FreeResourcesUpdateClient = Pick<typeof db, "update">;
type FreeResourcesWriteClient = FreeResourcesSelectClient &
  FreeResourcesInsertClient &
  FreeResourcesUpdateClient;

interface FreeResourcesServiceOptions
  extends Omit<FreeResourceMutationOptions, "dbClient"> {
  dbClient?: FreeResourcesWriteClient;
}

const saveFailureMessage = "Chua luu duoc tai lieu mien phi. Thu lai.";
const publishFailureMessage = "Chua publish duoc tai lieu mien phi. Thu lai.";
const publishBlockedMessage =
  "Chua the publish tai lieu mien phi. Kiem tra cac truong bat buoc.";
const hideFailureMessage = "Chua an duoc tai lieu mien phi. Thu lai.";

async function withFreeResourceWrite<T>(
  operation: (database: FreeResourcesWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-free-resources'))`,
    );

    return operation(tx);
  });
}

function trimToNull(value: string) {
  const normalized = value.trim();

  return normalized || null;
}

function normalizeNullableText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeVisibility(value: string): FreeResourceVisibility {
  return isFreeResourceVisibility(value) ? value : "draft";
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getEntityLabel(values: Pick<FreeResourceDraftValues, "name" | "id">) {
  return values.name.trim() || values.id || "Tai lieu mien phi chua dat ten";
}

function toDraftValues(
  input: SaveFreeResourceDraftInput,
  id = input.id ?? randomUUID(),
): FreeResourceDraftValues {
  return {
    id,
    name: input.name,
    description: input.description,
    fileRef: input.fileRef,
    visibility: input.visibility,
    leadFormSchema: input.leadFormSchema,
    leadFormTitle: input.leadFormTitle,
    leadFormDescription: input.leadFormDescription,
    leadFormSubmitLabel: input.leadFormSubmitLabel,
    leadFormPrivacyNote: input.leadFormPrivacyNote,
  };
}

function rowToDraftValues(row: FreeResourceDraftRow): FreeResourceDraftValues {
  return {
    id: row.id,
    name: normalizeNullableText(row.name),
    description: normalizeNullableText(row.description),
    fileRef: normalizeNullableText(row.fileRef),
    visibility: normalizeVisibility(row.visibility),
    leadFormSchema: normalizeNullableText(row.leadFormSchema),
    leadFormTitle: normalizeNullableText(row.leadFormTitle),
    leadFormDescription: normalizeNullableText(row.leadFormDescription),
    leadFormSubmitLabel: normalizeNullableText(row.leadFormSubmitLabel),
    leadFormPrivacyNote: normalizeNullableText(row.leadFormPrivacyNote),
  };
}

function draftValuesToInsert(
  values: FreeResourceDraftValues,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id: values.id!,
    name: trimToNull(values.name),
    description: trimToNull(values.description),
    fileRef: trimToNull(values.fileRef),
    visibility: values.visibility,
    leadFormSchema: trimToNull(values.leadFormSchema),
    leadFormTitle: trimToNull(values.leadFormTitle),
    leadFormDescription: trimToNull(values.leadFormDescription),
    leadFormSubmitLabel: trimToNull(values.leadFormSubmitLabel),
    leadFormPrivacyNote: trimToNull(values.leadFormPrivacyNote),
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getDraftConflictSet(values: ReturnType<typeof draftValuesToInsert>) {
  return {
    name: values.name,
    description: values.description,
    fileRef: values.fileRef,
    visibility: values.visibility,
    leadFormSchema: values.leadFormSchema,
    leadFormTitle: values.leadFormTitle,
    leadFormDescription: values.leadFormDescription,
    leadFormSubmitLabel: values.leadFormSubmitLabel,
    leadFormPrivacyNote: values.leadFormPrivacyNote,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

async function getDraftFreeResourceRow(
  database: FreeResourcesSelectClient,
  id: string,
) {
  const [row] = (await database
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
    })
    .from(freeResources)
    .where(eq(freeResources.id, id))
    .limit(1)) as FreeResourceDraftRow[];

  return row ?? null;
}

async function getPublishedFreeResourceRow(
  database: FreeResourcesSelectClient,
  id: string,
) {
  const [row] = (await database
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
    .from(publishedFreeResources)
    .where(eq(publishedFreeResources.id, id))
    .limit(1)) as PublishedFreeResourceRow[];

  return row ?? null;
}

function toDraftRevisionSnapshot(
  row: FreeResourceDraftRow | null,
): FreeResourceRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    fileRef: row.fileRef,
    visibility: row.visibility,
    leadFormSchema: row.leadFormSchema,
    leadFormTitle: row.leadFormTitle,
    leadFormDescription: row.leadFormDescription,
    leadFormSubmitLabel: row.leadFormSubmitLabel,
    leadFormPrivacyNote: row.leadFormPrivacyNote,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toDraftValuesRevisionSnapshot(
  values: FreeResourceDraftValues,
  updatedAt: Date,
  publishedAt?: Date | null,
): FreeResourceRevisionSnapshotPayload {
  const snapshot: FreeResourceRevisionSnapshotPayload = {
    id: values.id!,
    name: values.name,
    description: values.description,
    fileRef: values.fileRef,
    visibility: values.visibility,
    leadFormSchema: values.leadFormSchema,
    leadFormTitle: values.leadFormTitle,
    leadFormDescription: values.leadFormDescription,
    leadFormSubmitLabel: values.leadFormSubmitLabel,
    leadFormPrivacyNote: values.leadFormPrivacyNote,
    updatedAt: updatedAt.toISOString(),
  };

  if (publishedAt) {
    snapshot.publishedAt = publishedAt.toISOString();
  }

  return snapshot;
}

function toPublishedRevisionSnapshot(
  row: PublishedFreeResourceRow | null,
): FreeResourceRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    fileRef: row.fileRef,
    visibility: row.visibility,
    leadFormSchema: row.leadFormSchema,
    leadFormTitle: row.leadFormTitle,
    leadFormDescription: row.leadFormDescription,
    leadFormSubmitLabel: row.leadFormSubmitLabel,
    leadFormPrivacyNote: row.leadFormPrivacyNote,
    publishedByUserId: row.publishedByUserId,
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

async function recordFreeResourceRevision(
  database: FreeResourcesInsertClient,
  input: RecordRevisionInput,
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>,
) {
  if (recordRevisionFn) {
    await recordRevisionFn(input);
  } else {
    await recordRevision(input, { dbClient: database });
  }
}

function addBlocker(
  blockers: FreeResourcePublishBlocker[],
  fieldErrors: FreeResourceFieldErrors,
  field: keyof FreeResourceFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  fieldErrors[field] = message;
  blockers.push({
    id: `free-resource-${draftId}-${field}`,
    field,
    label,
    message,
    level: "blocker",
    targetId: `#free-resource-${draftId}-${field}`,
  });
}

function validatePublishDraft(
  draft: FreeResourceDraftValues,
):
  | { success: true }
  | {
      success: false;
      blockers: FreeResourcePublishBlocker[];
      fieldErrors: FreeResourceFieldErrors;
    } {
  const blockers: FreeResourcePublishBlocker[] = [];
  const fieldErrors: FreeResourceFieldErrors = {};
  const id = draft.id ?? "unknown";

  if (!draft.name.trim()) {
    addBlocker(blockers, fieldErrors, "name", "Ten tai lieu", "Ten tai lieu la bat buoc khi publish.", id);
  }

  if (!draft.description.trim()) {
    addBlocker(blockers, fieldErrors, "description", "Mo ta", "Mo ta la bat buoc khi publish.", id);
  }

  if (!draft.fileRef.trim()) {
    addBlocker(blockers, fieldErrors, "fileRef", "File PDF", "File PDF la bat buoc khi publish.", id);
  } else if (!isFreeResourceFileReference(draft.fileRef)) {
    addBlocker(blockers, fieldErrors, "fileRef", "File PDF", "Chi ho tro PDF trong media whitelist, toi da 20MB.", id);
  }

  if (!draft.leadFormSchema.trim()) {
    addBlocker(
      blockers,
      fieldErrors,
      "leadFormSchema",
      "Lead form schema",
      "Chon schema lead form de bat dau luong tai tai lieu cong khai.",
      id,
    );
  } else if (!isSupportedFreeResourceLeadFormSchema(draft.leadFormSchema)) {
    addBlocker(
      blockers,
      fieldErrors,
      "leadFormSchema",
      "Lead form schema",
      "Schema lead form nay khong duoc ho tro cho tai lieu mien phi.",
      id,
    );
  }

  if (!draft.leadFormTitle.trim()) {
    addBlocker(
      blockers,
      fieldErrors,
      "leadFormTitle",
      "Tieu de lead form",
      "Tieu de lead form la bat buoc de hien thi form tai tai lieu.",
      id,
    );
  }

  if (!draft.leadFormSubmitLabel.trim()) {
    addBlocker(
      blockers,
      fieldErrors,
      "leadFormSubmitLabel",
      "Nut gui lead form",
      "Nhan nut gui lead form la bat buoc cho public download flow.",
      id,
    );
  }

  if (!draft.leadFormPrivacyNote.trim()) {
    addBlocker(
      blockers,
      fieldErrors,
      "leadFormPrivacyNote",
      "Ghi chu quyen rieng tu",
      "Ghi chu quyen rieng tu la bat buoc khi thu Lead truoc tai lieu.",
      id,
    );
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  return { success: true };
}

function getPublishedWriteValues(
  draft: FreeResourceDraftValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: draft.id!,
    name: draft.name.trim(),
    description: draft.description.trim(),
    fileRef: draft.fileRef.trim(),
    visibility: draft.visibility,
    leadFormSchema: draft.leadFormSchema.trim(),
    leadFormTitle: draft.leadFormTitle.trim(),
    leadFormDescription: draft.leadFormDescription.trim(),
    leadFormSubmitLabel: draft.leadFormSubmitLabel.trim(),
    leadFormPrivacyNote: draft.leadFormPrivacyNote.trim(),
    publishedByUserId: actorUserId,
    updatedAt: publishedAt,
    publishedAt,
  };
}

function getPublishedConflictSet(
  values: ReturnType<typeof getPublishedWriteValues>,
) {
  return {
    name: values.name,
    description: values.description,
    fileRef: values.fileRef,
    visibility: values.visibility,
    leadFormSchema: values.leadFormSchema,
    leadFormTitle: values.leadFormTitle,
    leadFormDescription: values.leadFormDescription,
    leadFormSubmitLabel: values.leadFormSubmitLabel,
    leadFormPrivacyNote: values.leadFormPrivacyNote,
    publishedByUserId: values.publishedByUserId,
    updatedAt: values.updatedAt,
    publishedAt: values.publishedAt,
  };
}

function toPublicFreeResource(
  values: ReturnType<typeof getPublishedWriteValues>,
): PublicFreeResource | null {
  if (values.visibility !== "visible") {
    return null;
  }

  return {
    id: values.id,
    name: values.name,
    description: values.description,
    leadFormSchema: values.leadFormSchema,
    leadFormTitle: values.leadFormTitle,
    leadFormDescription: values.leadFormDescription,
    leadFormSubmitLabel: values.leadFormSubmitLabel,
    leadFormPrivacyNote: values.leadFormPrivacyNote,
  };
}

function toPublishedValuesRevisionSnapshot(
  values: ReturnType<typeof getPublishedWriteValues>,
): FreeResourceRevisionSnapshotPayload {
  return {
    id: values.id,
    name: values.name,
    description: values.description,
    fileRef: values.fileRef,
    visibility: values.visibility,
    leadFormSchema: values.leadFormSchema,
    leadFormTitle: values.leadFormTitle,
    leadFormDescription: values.leadFormDescription,
    leadFormSubmitLabel: values.leadFormSubmitLabel,
    leadFormPrivacyNote: values.leadFormPrivacyNote,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt.toISOString(),
  };
}

function getMissingDraft(input: PublishFreeResourceInput): FreeResourceDraftValues {
  return {
    ...toDraftValues({
      id: input.id,
      name: "",
      description: "",
      fileRef: "",
      visibility: "draft",
      ...DEFAULT_FREE_RESOURCE_LEAD_FORM_VALUES,
    }),
    id: input.id,
  };
}

function toListLikeItem(
  values: FreeResourceDraftValues,
  updatedAt: Date,
): FreeResourceListItem {
  const status = getFreeResourceVisibilityPresentation(values.visibility);

  return {
    ...values,
    id: values.id!,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    fileSummary: values.fileRef ? "1/1 PDF ref" : "0/1 PDF ref",
    updatedAt,
    updatedAtLabel: new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(updatedAt),
    updatedByUserId: null,
    updatedByEmail: null,
    updatedByName: null,
    publishedAt: null,
    publishedAtLabel: "Chua publish",
    publishedByUserId: null,
    publishedByEmail: null,
    publishedByName: null,
  };
}

export async function saveFreeResourceDraft(
  input: SaveFreeResourceDraftInput,
  options: FreeResourcesServiceOptions,
): Promise<SaveFreeResourceDraftResult> {
  const id = input.id ?? randomUUID();
  const values = toDraftValues(input, id);

  const persistDraft = async (
    database: FreeResourcesWriteClient,
  ): Promise<SaveFreeResourceDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingRow = input.id
      ? await getDraftFreeResourceRow(database, input.id)
      : null;

    if (input.id && !existingRow) {
      return {
        success: false,
        values,
        formError: "Khong tim thay tai lieu mien phi.",
      };
    }

    const previousSnapshot = toDraftRevisionSnapshot(existingRow);
    const insertValues = draftValuesToInsert(values, options.actorUserId, updatedAt);

    await database
      .insert(freeResources)
      .values(insertValues)
      .onConflictDoUpdate({
        target: freeResources.id,
        set: getDraftConflictSet(insertValues),
      });

    await recordFreeResourceRevision(
      database,
      {
        entityType: "free_resource",
        entityId: id,
        entityLabel: getEntityLabel(values),
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toDraftValuesRevisionSnapshot(
          values,
          updatedAt,
          existingRow?.publishedAt,
        ),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      item: toListLikeItem(values, updatedAt),
      message: "Ban nhap tai lieu mien phi da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withFreeResourceWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishFreeResource(
  input: PublishFreeResourceInput,
  options: FreeResourcesServiceOptions,
): Promise<PublishFreeResourceResult> {
  let lastDraft: FreeResourceDraftValues | null = null;

  const publishDraft = async (
    database: FreeResourcesWriteClient,
  ): Promise<PublishFreeResourceResult> => {
    const row = await getDraftFreeResourceRow(database, input.id);

    if (!row) {
      return {
        success: false,
        draft: getMissingDraft(input),
        formError: "Khong tim thay tai lieu mien phi.",
      };
    }

    const draft = rowToDraftValues(row);
    lastDraft = draft;
    const validation = validatePublishDraft(draft);

    if (!validation.success) {
      return {
        success: false,
        draft,
        blockers: validation.blockers,
        fieldErrors: validation.fieldErrors,
        formError: publishBlockedMessage,
      };
    }

    const publishedAt = options.now ?? new Date();
    const values = getPublishedWriteValues(
      draft,
      options.actorUserId,
      publishedAt,
    );
    const previousSnapshot = toPublishedRevisionSnapshot(
      await getPublishedFreeResourceRow(database, draft.id!),
    );

    await database
      .insert(publishedFreeResources)
      .values(values)
      .onConflictDoUpdate({
        target: publishedFreeResources.id,
        set: getPublishedConflictSet(values),
      });

    await database
      .update(freeResources)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(freeResources.id, draft.id!));

    await recordFreeResourceRevision(
      database,
      {
        entityType: "free_resource",
        entityId: draft.id!,
        entityLabel: getEntityLabel(draft),
        changeType: "published",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toPublishedValuesRevisionSnapshot(values),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      draft,
      publishedItem: toPublicFreeResource(values),
      message: "Tai lieu mien phi cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withFreeResourceWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingDraft(input),
      formError: publishFailureMessage,
      retryable: true,
    };
  }
}

export async function hideFreeResource(
  input: HideFreeResourceInput,
  options: FreeResourcesServiceOptions,
): Promise<HideFreeResourceResult> {
  const hideDraft = async (
    database: FreeResourcesWriteClient,
  ): Promise<HideFreeResourceResult> => {
    const row = await getDraftFreeResourceRow(database, input.id);

    if (!row) {
      return {
        success: false,
        formError: "Khong tim thay tai lieu mien phi.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const previousPublished = await getPublishedFreeResourceRow(database, input.id);
    const previousSnapshot =
      toPublishedRevisionSnapshot(previousPublished) ?? toDraftRevisionSnapshot(row);
    const hiddenValues = {
      ...rowToDraftValues(row),
      visibility: "hidden" as const,
    };

    const updatedRows = (await database
      .update(freeResources)
      .set({
        visibility: "hidden",
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(freeResources.id, input.id))
      .returning({ id: freeResources.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        values: hiddenValues,
        formError: "Khong tim thay tai lieu mien phi.",
      };
    }

    if (previousPublished) {
      await database
        .update(publishedFreeResources)
        .set({
          visibility: "hidden",
          updatedAt,
        })
        .where(eq(publishedFreeResources.id, input.id))
        .returning({ id: publishedFreeResources.id });
    }

    await recordFreeResourceRevision(
      database,
      {
        entityType: "free_resource",
        entityId: input.id,
        entityLabel: getEntityLabel(hiddenValues),
        changeType: "hidden",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toDraftValuesRevisionSnapshot(
          hiddenValues,
          updatedAt,
          row.publishedAt ?? previousPublished?.publishedAt,
        ),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values: hiddenValues,
      message: "Tai lieu mien phi da duoc an khoi cong khai.",
    };
  };

  try {
    if (options.dbClient) {
      return await hideDraft(options.dbClient);
    }

    return await withFreeResourceWrite(hideDraft);
  } catch {
    return {
      success: false,
      formError: hideFailureMessage,
      retryable: true,
    };
  }
}
