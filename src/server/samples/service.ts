import { randomUUID } from "node:crypto";

import { asc, eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import { publishedSampleWebsites, sampleWebsites } from "@db/schema/samples";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import {
  getVisibilityPresentation,
} from "./queries";
import type {
  ArchiveSampleWebsiteResult,
  PublishedSampleWebsiteRow,
  PublicSampleWebsite,
  PublishSampleWebsiteResult,
  SampleWebsiteDraftRow,
  SampleWebsiteDraftValues,
  SampleWebsiteFieldErrors,
  SampleWebsiteListItem,
  SampleWebsiteMutationOptions,
  SampleWebsitePublishBlocker,
  SampleWebsiteRevisionSnapshot,
  SampleWebsiteRevisionSnapshotPayload,
  SampleWebsiteVisibility,
  SaveSampleWebsiteDraftResult,
  UpdateSampleWebsiteOrderResult,
} from "./samples.types";
import type {
  ArchiveSampleWebsiteInput,
  PublishSampleWebsiteInput,
  SaveSampleWebsiteDraftInput,
  UpdateSampleWebsiteOrderInput,
} from "./schemas";
import {
  isBlankOrSampleImageReference,
  isSafeSampleLink,
  isSampleWebsiteVisibility,
} from "./schemas";

type SamplesSelectClient = Pick<typeof db, "select">;
type SamplesInsertClient = Pick<typeof db, "insert">;
type SamplesUpdateClient = Pick<typeof db, "update">;
type SamplesWriteClient = SamplesSelectClient & SamplesInsertClient & SamplesUpdateClient;

interface SamplesServiceOptions extends Omit<SampleWebsiteMutationOptions, "dbClient"> {
  dbClient?: SamplesWriteClient;
}

const saveFailureMessage = "Chua luu duoc website mau. Thu lai.";
const publishFailureMessage = "Chua publish duoc website mau. Thu lai.";
const publishBlockedMessage = "Chua the publish website mau. Kiem tra cac truong bat buoc.";
const archiveFailureMessage = "Chua luu tru duoc website mau. Thu lai.";
const orderFailureMessage = "Chua luu duoc thu tu website mau. Thu lai.";

async function withSampleWebsiteWrite<T>(
  operation: (database: SamplesWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-sample-websites'))`,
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

function normalizeVisibility(value: string): SampleWebsiteVisibility {
  return isSampleWebsiteVisibility(value) ? value : "draft";
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getEntityLabel(values: Pick<SampleWebsiteDraftValues, "name" | "id">) {
  return values.name.trim() || values.id || "Website mau chua dat ten";
}

function toDraftValues(
  input: SaveSampleWebsiteDraftInput,
  id = input.id ?? randomUUID(),
): SampleWebsiteDraftValues {
  return {
    id,
    name: input.name,
    industry: input.industry,
    priceFrom: input.priceFrom,
    shortDescription: input.shortDescription,
    thumbnailRef: input.thumbnailRef,
    desktopImageRef: input.desktopImageRef,
    mobileImageRef: input.mobileImageRef,
    demoHref: input.demoHref,
    quoteCtaLabel: input.quoteCtaLabel,
    quoteCtaHref: input.quoteCtaHref,
    visibility: input.visibility,
    displayOrder: input.displayOrder,
  };
}

function rowToDraftValues(row: SampleWebsiteDraftRow): SampleWebsiteDraftValues {
  return {
    id: row.id,
    name: normalizeNullableText(row.name),
    industry: normalizeNullableText(row.industry),
    priceFrom: normalizeNullableText(row.priceFrom),
    shortDescription: normalizeNullableText(row.shortDescription),
    thumbnailRef: normalizeNullableText(row.thumbnailRef),
    desktopImageRef: normalizeNullableText(row.desktopImageRef),
    mobileImageRef: normalizeNullableText(row.mobileImageRef),
    demoHref: normalizeNullableText(row.demoHref),
    quoteCtaLabel: normalizeNullableText(row.quoteCtaLabel),
    quoteCtaHref: normalizeNullableText(row.quoteCtaHref),
    visibility: normalizeVisibility(row.visibility),
    displayOrder: row.displayOrder,
  };
}

function draftValuesToInsert(
  values: SampleWebsiteDraftValues,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id: values.id!,
    name: trimToNull(values.name),
    industry: trimToNull(values.industry),
    priceFrom: trimToNull(values.priceFrom),
    shortDescription: trimToNull(values.shortDescription),
    thumbnailRef: trimToNull(values.thumbnailRef),
    desktopImageRef: trimToNull(values.desktopImageRef),
    mobileImageRef: trimToNull(values.mobileImageRef),
    demoHref: trimToNull(values.demoHref),
    quoteCtaLabel: trimToNull(values.quoteCtaLabel),
    quoteCtaHref: trimToNull(values.quoteCtaHref),
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getDraftConflictSet(values: ReturnType<typeof draftValuesToInsert>) {
  return {
    name: values.name,
    industry: values.industry,
    priceFrom: values.priceFrom,
    shortDescription: values.shortDescription,
    thumbnailRef: values.thumbnailRef,
    desktopImageRef: values.desktopImageRef,
    mobileImageRef: values.mobileImageRef,
    demoHref: values.demoHref,
    quoteCtaLabel: values.quoteCtaLabel,
    quoteCtaHref: values.quoteCtaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

async function getDraftSampleRow(database: SamplesSelectClient, id: string) {
  const [row] = (await database
    .select({
      id: sampleWebsites.id,
      name: sampleWebsites.name,
      industry: sampleWebsites.industry,
      priceFrom: sampleWebsites.priceFrom,
      shortDescription: sampleWebsites.shortDescription,
      thumbnailRef: sampleWebsites.thumbnailRef,
      desktopImageRef: sampleWebsites.desktopImageRef,
      mobileImageRef: sampleWebsites.mobileImageRef,
      demoHref: sampleWebsites.demoHref,
      quoteCtaLabel: sampleWebsites.quoteCtaLabel,
      quoteCtaHref: sampleWebsites.quoteCtaHref,
      visibility: sampleWebsites.visibility,
      displayOrder: sampleWebsites.displayOrder,
      updatedByUserId: sampleWebsites.updatedByUserId,
      publishedByUserId: sampleWebsites.publishedByUserId,
      createdAt: sampleWebsites.createdAt,
      updatedAt: sampleWebsites.updatedAt,
      publishedAt: sampleWebsites.publishedAt,
    })
    .from(sampleWebsites)
    .where(eq(sampleWebsites.id, id))
    .limit(1)) as SampleWebsiteDraftRow[];

  return row ?? null;
}

async function getPublishedSampleRow(database: SamplesSelectClient, id: string) {
  const [row] = (await database
    .select({
      id: publishedSampleWebsites.id,
      name: publishedSampleWebsites.name,
      industry: publishedSampleWebsites.industry,
      priceFrom: publishedSampleWebsites.priceFrom,
      shortDescription: publishedSampleWebsites.shortDescription,
      thumbnailRef: publishedSampleWebsites.thumbnailRef,
      desktopImageRef: publishedSampleWebsites.desktopImageRef,
      mobileImageRef: publishedSampleWebsites.mobileImageRef,
      demoHref: publishedSampleWebsites.demoHref,
      quoteCtaLabel: publishedSampleWebsites.quoteCtaLabel,
      quoteCtaHref: publishedSampleWebsites.quoteCtaHref,
      visibility: publishedSampleWebsites.visibility,
      displayOrder: publishedSampleWebsites.displayOrder,
      publishedByUserId: publishedSampleWebsites.publishedByUserId,
      publishedAt: publishedSampleWebsites.publishedAt,
    })
    .from(publishedSampleWebsites)
    .where(eq(publishedSampleWebsites.id, id))
    .limit(1)) as PublishedSampleWebsiteRow[];

  return row ?? null;
}

async function getDraftSampleOrderRows(database: SamplesSelectClient) {
  return (await database
    .select({
      id: sampleWebsites.id,
      name: sampleWebsites.name,
      industry: sampleWebsites.industry,
      priceFrom: sampleWebsites.priceFrom,
      shortDescription: sampleWebsites.shortDescription,
      thumbnailRef: sampleWebsites.thumbnailRef,
      desktopImageRef: sampleWebsites.desktopImageRef,
      mobileImageRef: sampleWebsites.mobileImageRef,
      demoHref: sampleWebsites.demoHref,
      quoteCtaLabel: sampleWebsites.quoteCtaLabel,
      quoteCtaHref: sampleWebsites.quoteCtaHref,
      visibility: sampleWebsites.visibility,
      displayOrder: sampleWebsites.displayOrder,
      updatedByUserId: sampleWebsites.updatedByUserId,
      publishedByUserId: sampleWebsites.publishedByUserId,
      createdAt: sampleWebsites.createdAt,
      updatedAt: sampleWebsites.updatedAt,
      publishedAt: sampleWebsites.publishedAt,
    })
    .from(sampleWebsites)
    .orderBy(asc(sampleWebsites.displayOrder))) as SampleWebsiteDraftRow[];
}

function toDraftRevisionSnapshot(
  row: SampleWebsiteDraftRow | null,
): SampleWebsiteRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    priceFrom: row.priceFrom,
    shortDescription: row.shortDescription,
    thumbnailRef: row.thumbnailRef,
    desktopImageRef: row.desktopImageRef,
    mobileImageRef: row.mobileImageRef,
    demoHref: row.demoHref,
    quoteCtaLabel: row.quoteCtaLabel,
    quoteCtaHref: row.quoteCtaHref,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toDraftValuesRevisionSnapshot(
  values: SampleWebsiteDraftValues,
  updatedAt: Date,
): SampleWebsiteRevisionSnapshotPayload {
  return {
    id: values.id!,
    name: values.name,
    industry: values.industry,
    priceFrom: values.priceFrom,
    shortDescription: values.shortDescription,
    thumbnailRef: values.thumbnailRef,
    desktopImageRef: values.desktopImageRef,
    mobileImageRef: values.mobileImageRef,
    demoHref: values.demoHref,
    quoteCtaLabel: values.quoteCtaLabel,
    quoteCtaHref: values.quoteCtaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedAt: updatedAt.toISOString(),
  };
}

function toPublishedRevisionSnapshot(
  row: PublishedSampleWebsiteRow | null,
): SampleWebsiteRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    priceFrom: row.priceFrom,
    shortDescription: row.shortDescription,
    thumbnailRef: row.thumbnailRef,
    desktopImageRef: row.desktopImageRef,
    mobileImageRef: row.mobileImageRef,
    demoHref: row.demoHref,
    quoteCtaLabel: row.quoteCtaLabel,
    quoteCtaHref: row.quoteCtaHref,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    publishedByUserId: row.publishedByUserId,
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

async function recordSamplesRevision(
  database: SamplesInsertClient,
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
  blockers: SampleWebsitePublishBlocker[],
  fieldErrors: SampleWebsiteFieldErrors,
  field: keyof SampleWebsiteFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  fieldErrors[field] = message;
  blockers.push({
    id: `sample-${draftId}-${field}`,
    field,
    label,
    message,
    level: "blocker",
    targetId: `#sample-${draftId}-${field}`,
  });
}

function validatePublishDraft(
  draft: SampleWebsiteDraftValues,
):
  | { success: true }
  | {
      success: false;
      blockers: SampleWebsitePublishBlocker[];
      fieldErrors: SampleWebsiteFieldErrors;
    } {
  const blockers: SampleWebsitePublishBlocker[] = [];
  const fieldErrors: SampleWebsiteFieldErrors = {};
  const id = draft.id ?? "unknown";

  if (!draft.name.trim()) {
    addBlocker(blockers, fieldErrors, "name", "Ten sample", "Ten sample la bat buoc khi publish.", id);
  }

  if (!draft.industry.trim()) {
    addBlocker(blockers, fieldErrors, "industry", "Nganh nghe", "Nganh nghe la bat buoc khi publish.", id);
  }

  if (!draft.priceFrom.trim()) {
    addBlocker(blockers, fieldErrors, "priceFrom", "Gia tu", "Gia tu la bat buoc khi publish.", id);
  }

  if (!draft.shortDescription.trim()) {
    addBlocker(blockers, fieldErrors, "shortDescription", "Mo ta ngan", "Mo ta ngan la bat buoc khi publish.", id);
  }

  for (const field of ["thumbnailRef", "desktopImageRef", "mobileImageRef"] as const) {
    if (!draft[field].trim()) {
      addBlocker(blockers, fieldErrors, field, field, "Media image la bat buoc khi publish.", id);
    } else if (!isBlankOrSampleImageReference(draft[field])) {
      addBlocker(blockers, fieldErrors, field, field, "Media image khong hop le.", id);
    }
  }

  if (!draft.demoHref.trim()) {
    addBlocker(blockers, fieldErrors, "demoHref", "Demo link", "Demo link la bat buoc khi publish.", id);
  } else if (!isSafeSampleLink(draft.demoHref)) {
    addBlocker(blockers, fieldErrors, "demoHref", "Demo link", "Demo link khong hop le.", id);
  }

  if (!draft.quoteCtaLabel.trim()) {
    addBlocker(blockers, fieldErrors, "quoteCtaLabel", "CTA label", "Nhan CTA la bat buoc khi publish.", id);
  }

  if (!draft.quoteCtaHref.trim()) {
    addBlocker(blockers, fieldErrors, "quoteCtaHref", "CTA URL", "URL CTA la bat buoc khi publish.", id);
  } else if (!isSafeSampleLink(draft.quoteCtaHref)) {
    addBlocker(blockers, fieldErrors, "quoteCtaHref", "CTA URL", "URL CTA khong hop le.", id);
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  return { success: true };
}

function getPublishedSampleWriteValues(
  draft: SampleWebsiteDraftValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: draft.id!,
    name: draft.name.trim(),
    industry: draft.industry.trim(),
    priceFrom: draft.priceFrom.trim(),
    shortDescription: draft.shortDescription.trim(),
    thumbnailRef: draft.thumbnailRef.trim(),
    desktopImageRef: draft.desktopImageRef.trim(),
    mobileImageRef: draft.mobileImageRef.trim(),
    demoHref: draft.demoHref.trim(),
    quoteCtaLabel: draft.quoteCtaLabel.trim(),
    quoteCtaHref: draft.quoteCtaHref.trim(),
    visibility: draft.visibility,
    displayOrder: draft.displayOrder,
    publishedByUserId: actorUserId,
    publishedAt,
  };
}

function getPublishedSampleConflictSet(
  values: ReturnType<typeof getPublishedSampleWriteValues>,
) {
  return {
    name: values.name,
    industry: values.industry,
    priceFrom: values.priceFrom,
    shortDescription: values.shortDescription,
    thumbnailRef: values.thumbnailRef,
    desktopImageRef: values.desktopImageRef,
    mobileImageRef: values.mobileImageRef,
    demoHref: values.demoHref,
    quoteCtaLabel: values.quoteCtaLabel,
    quoteCtaHref: values.quoteCtaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt,
  };
}

function toPublicSampleWebsite(
  values: ReturnType<typeof getPublishedSampleWriteValues>,
): PublicSampleWebsite | null {
  if (values.visibility !== "visible") {
    return null;
  }

  return {
    id: values.id,
    name: values.name,
    industry: values.industry,
    priceFrom: values.priceFrom,
    price: values.priceFrom,
    shortDescription: values.shortDescription,
    caption: values.shortDescription,
    thumbnailRef: values.thumbnailRef,
    desktopImageRef: values.desktopImageRef,
    mobileImageRef: values.mobileImageRef,
    demoHref: values.demoHref,
    quoteCtaLabel: values.quoteCtaLabel,
    quoteCtaHref: values.quoteCtaHref,
  };
}

function toPublishedValuesRevisionSnapshot(
  values: ReturnType<typeof getPublishedSampleWriteValues>,
): SampleWebsiteRevisionSnapshotPayload {
  return {
    id: values.id,
    name: values.name,
    industry: values.industry,
    priceFrom: values.priceFrom,
    shortDescription: values.shortDescription,
    thumbnailRef: values.thumbnailRef,
    desktopImageRef: values.desktopImageRef,
    mobileImageRef: values.mobileImageRef,
    demoHref: values.demoHref,
    quoteCtaLabel: values.quoteCtaLabel,
    quoteCtaHref: values.quoteCtaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt.toISOString(),
  };
}

function getMissingDraft(input: PublishSampleWebsiteInput): SampleWebsiteDraftValues {
  return {
    ...toDraftValues({
      id: input.id,
      name: "",
      industry: "",
      priceFrom: "",
      shortDescription: "",
      thumbnailRef: "",
      desktopImageRef: "",
      mobileImageRef: "",
      demoHref: "",
      quoteCtaLabel: "",
      quoteCtaHref: "",
      visibility: "draft",
      displayOrder: 0,
    }),
    id: input.id,
  };
}

function toListLikeItem(
  values: SampleWebsiteDraftValues,
  updatedAt: Date,
): SampleWebsiteListItem {
  const status = getVisibilityPresentation(values.visibility);

  return {
    ...values,
    id: values.id!,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    mediaSummary: [
      values.thumbnailRef,
      values.desktopImageRef,
      values.mobileImageRef,
    ].filter(Boolean).length + "/3 media refs",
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

export async function saveSampleWebsiteDraft(
  input: SaveSampleWebsiteDraftInput,
  options: SamplesServiceOptions,
): Promise<SaveSampleWebsiteDraftResult> {
  const id = input.id ?? randomUUID();
  const values = toDraftValues(input, id);

  const persistDraft = async (
    database: SamplesWriteClient,
  ): Promise<SaveSampleWebsiteDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingRow = input.id ? await getDraftSampleRow(database, input.id) : null;

    if (input.id && !existingRow) {
      return {
        success: false,
        values,
        formError: "Khong tim thay website mau.",
      };
    }

    const previousSnapshot = toDraftRevisionSnapshot(existingRow);
    const insertValues = draftValuesToInsert(values, options.actorUserId, updatedAt);

    await database
      .insert(sampleWebsites)
      .values(insertValues)
      .onConflictDoUpdate({
        target: sampleWebsites.id,
        set: getDraftConflictSet(insertValues),
      });

    await recordSamplesRevision(
      database,
      {
        entityType: "sample_website",
        entityId: id,
        entityLabel: getEntityLabel(values),
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toDraftValuesRevisionSnapshot(values, updatedAt),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      item: toListLikeItem(values, updatedAt),
      message: "Ban nhap website mau da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withSampleWebsiteWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishSampleWebsite(
  input: PublishSampleWebsiteInput,
  options: SamplesServiceOptions,
): Promise<PublishSampleWebsiteResult> {
  let lastDraft: SampleWebsiteDraftValues | null = null;

  const publishDraft = async (
    database: SamplesWriteClient,
  ): Promise<PublishSampleWebsiteResult> => {
    const row = await getDraftSampleRow(database, input.id);

    if (!row) {
      return {
        success: false,
        draft: getMissingDraft(input),
        formError: "Khong tim thay website mau.",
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
    const values = getPublishedSampleWriteValues(
      draft,
      options.actorUserId,
      publishedAt,
    );
    const previousSnapshot = toPublishedRevisionSnapshot(
      await getPublishedSampleRow(database, draft.id!),
    );

    await database
      .insert(publishedSampleWebsites)
      .values(values)
      .onConflictDoUpdate({
        target: publishedSampleWebsites.id,
        set: getPublishedSampleConflictSet(values),
      });

    await database
      .update(sampleWebsites)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(sampleWebsites.id, draft.id!));

    await recordSamplesRevision(
      database,
      {
        entityType: "sample_website",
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
      publishedItem: toPublicSampleWebsite(values),
      message: "Website mau cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withSampleWebsiteWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingDraft(input),
      formError: publishFailureMessage,
      retryable: true,
    };
  }
}

export async function archiveSampleWebsite(
  input: ArchiveSampleWebsiteInput,
  options: SamplesServiceOptions,
): Promise<ArchiveSampleWebsiteResult> {
  const archiveDraft = async (
    database: SamplesWriteClient,
  ): Promise<ArchiveSampleWebsiteResult> => {
    const row = await getDraftSampleRow(database, input.id);

    if (!row) {
      return {
        success: false,
        formError: "Khong tim thay website mau.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const previousSnapshot = toDraftRevisionSnapshot(row);
    const archivedValues = {
      ...rowToDraftValues(row),
      visibility: "archived" as const,
    };

    const updatedRows = (await database
      .update(sampleWebsites)
      .set({
        visibility: "archived",
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(sampleWebsites.id, input.id))
      .returning({ id: sampleWebsites.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        values: archivedValues,
        formError: "Khong tim thay website mau.",
      };
    }

    await recordSamplesRevision(
      database,
      {
        entityType: "sample_website",
        entityId: input.id,
        entityLabel: getEntityLabel(archivedValues),
        changeType: "archived",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toDraftValuesRevisionSnapshot(archivedValues, updatedAt),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values: archivedValues,
      message: "Website mau da duoc luu tru trong draft.",
    };
  };

  try {
    if (options.dbClient) {
      return await archiveDraft(options.dbClient);
    }

    return await withSampleWebsiteWrite(archiveDraft);
  } catch {
    return {
      success: false,
      formError: archiveFailureMessage,
      retryable: true,
    };
  }
}

export async function updateSampleWebsiteOrder(
  input: UpdateSampleWebsiteOrderInput,
  options: SamplesServiceOptions,
): Promise<UpdateSampleWebsiteOrderResult> {
  const updateOrder = async (
    database: SamplesWriteClient,
  ): Promise<UpdateSampleWebsiteOrderResult> => {
    const rows = await getDraftSampleOrderRows(database);
    const rowById = new Map(rows.map((row) => [row.id, row]));
    const missingItem = input.order.find((item) => !rowById.has(item.id));

    if (missingItem) {
      return {
        success: false,
        formError: `Khong tim thay website mau ${missingItem.id}. Tai lai trang va thu lai.`,
      };
    }

    const nextOrderById = new Map(rows.map((row) => [row.id, row.displayOrder]));

    for (const item of input.order) {
      nextOrderById.set(item.id, item.displayOrder);
    }

    const orderOwnerByValue = new Map<number, string>();
    const duplicateOrder = Array.from(nextOrderById.entries()).find(
      ([id, displayOrder]) => {
        const existingId = orderOwnerByValue.get(displayOrder);

        if (existingId) {
          return true;
        }

        orderOwnerByValue.set(displayOrder, id);

        return false;
      },
    );

    if (duplicateOrder) {
      return {
        success: false,
        formError: "Thu tu hien thi khong duoc trung voi website mau khac.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const revisions: RecordRevisionInput[] = [];

    for (const item of input.order) {
      const row = rowById.get(item.id)!;
      const updatedRows = (await database
        .update(sampleWebsites)
        .set({
          displayOrder: item.displayOrder,
          updatedByUserId: options.actorUserId,
          updatedAt,
        })
        .where(eq(sampleWebsites.id, item.id))
        .returning({ id: sampleWebsites.id })) as { id: string }[];

      if (updatedRows.length === 0) {
        throw new Error(`Sample website not found: ${item.id}`);
      }

      const newValues = {
        ...rowToDraftValues(row),
        displayOrder: item.displayOrder,
      };

      revisions.push({
        entityType: "sample_website",
        entityId: item.id,
        entityLabel: getEntityLabel(newValues),
        changeType: "updated",
        actorUserId: options.actorUserId,
        previousSnapshot: toDraftRevisionSnapshot(row),
        newSnapshot: toDraftValuesRevisionSnapshot(newValues, updatedAt),
      });
    }

    for (const item of input.order) {
      await database
        .update(publishedSampleWebsites)
        .set({
          displayOrder: item.displayOrder,
        })
        .where(eq(publishedSampleWebsites.id, item.id))
        .returning({ id: publishedSampleWebsites.id });
    }

    for (const revision of revisions) {
      await recordSamplesRevision(
        database,
        revision,
        options.recordRevisionFn,
      );
    }

    return {
      success: true,
      message: "Thu tu website mau da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await updateOrder(options.dbClient);
    }

    return await withSampleWebsiteWrite(updateOrder);
  } catch {
    return {
      success: false,
      formError: orderFailureMessage,
      retryable: true,
    };
  }
}
