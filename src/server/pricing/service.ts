import { randomUUID } from "node:crypto";

import { and, asc, eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import {
  comparisonTableRows,
  comparisonTables,
  publishedComparisonTables,
  publishedServicePackages,
  servicePackages,
} from "@db/schema/pricing";
import { isSafeCtaHref } from "@server/content/schemas";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import type {
  ArchiveServicePackageResult,
  ArchiveComparisonRowResult,
  ComparisonTableConfigRow,
  ComparisonTableDraftRow,
  ComparisonTableDraftValues,
  ComparisonTableFieldErrors,
  ComparisonTableKey,
  ComparisonTableMutationOptions,
  ComparisonTablePublishBlocker,
  ComparisonTableRevisionSnapshot,
  ComparisonTableRevisionSnapshotPayload,
  PublishedComparisonTableModel,
  PublishedComparisonTableRow,
  PublishedServicePackageRow,
  PublishComparisonTableResult,
  PublishServicePackageResult,
  SaveComparisonTableDraftResult,
  SaveServicePackageDraftResult,
  ServicePackageDraftRow,
  ServicePackageDraftValues,
  ServicePackageFieldErrors,
  ServicePackageMutationOptions,
  ServicePackagePublishBlocker,
  ServicePackageRevisionSnapshot,
  ServicePackageRevisionSnapshotPayload,
  UpdateComparisonRowOrderResult,
  UpdateServicePackageOrderResult,
} from "./pricing.types";
import type {
  ArchiveComparisonRowInput,
  ArchiveServicePackageInput,
  PublishComparisonTableInput,
  PublishServicePackageInput,
  SaveComparisonTableDraftInput,
  SaveServicePackageDraftInput,
  UpdateComparisonRowOrderInput,
  UpdateServicePackageOrderInput,
} from "./schemas";
import {
  isComparisonTableKey,
  isServicePackageVisibility,
  normalizeFeaturesText,
} from "./schemas";

type PricingSelectClient = Pick<typeof db, "select">;
type PricingInsertClient = Pick<typeof db, "insert">;
type PricingUpdateClient = Pick<typeof db, "update">;
type PricingWriteClient = PricingSelectClient & PricingInsertClient & PricingUpdateClient;

interface PricingServiceOptions extends Omit<ServicePackageMutationOptions, "dbClient"> {
  dbClient?: PricingWriteClient;
}

interface PricingComparisonServiceOptions
  extends Omit<ComparisonTableMutationOptions, "dbClient"> {
  dbClient?: PricingWriteClient;
}

const saveFailureMessage = "Chua luu duoc goi dich vu. Thu lai.";
const publishFailureMessage = "Chua publish duoc goi dich vu. Thu lai.";
const publishBlockedMessage =
  "Chua the publish. Kiem tra cac truong bat buoc.";
const archiveFailureMessage = "Chua luu tru duoc goi dich vu. Thu lai.";
const comparisonSaveFailureMessage = "Chua luu duoc bang so sanh. Thu lai.";
const comparisonPublishFailureMessage =
  "Chua publish duoc bang so sanh. Thu lai.";
const comparisonPublishBlockedMessage =
  "Chua the publish bang so sanh. Kiem tra cac blocker.";
const comparisonArchiveFailureMessage =
  "Chua luu tru duoc dong so sanh. Thu lai.";

async function withPricingPackageWrite<T>(
  operation: (database: PricingWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-pricing-service-packages'))`,
    );

    return operation(tx);
  });
}

async function withPricingComparisonWrite<T>(
  operation: (database: PricingWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-pricing-service-packages'))`,
    );
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-pricing-comparison-tables'))`,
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

function normalizeVisibility(value: string): ServicePackageDraftValues["visibility"] {
  return isServicePackageVisibility(value) ? value : "draft";
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getEntityLabel(values: Pick<ServicePackageDraftValues, "name" | "id">) {
  return values.name.trim() || values.id || "Goi dich vu chua dat ten";
}

function toDraftValues(
  input: SaveServicePackageDraftInput,
  id = input.id ?? randomUUID(),
): ServicePackageDraftValues {
  const features = normalizeFeaturesText(input.featuresText);

  return {
    id,
    name: input.name,
    price: input.price,
    audience: input.audience,
    description: input.description,
    features,
    featuresText: features.join("\n"),
    isFeatured: input.isFeatured,
    ctaLabel: input.ctaLabel,
    ctaHref: input.ctaHref,
    visibility: input.visibility,
    displayOrder: input.displayOrder,
  };
}

function rowToDraftValues(row: ServicePackageDraftRow): ServicePackageDraftValues {
  const features = Array.isArray(row.features) ? row.features : [];

  return {
    id: row.id,
    name: normalizeNullableText(row.name),
    price: normalizeNullableText(row.price),
    audience: normalizeNullableText(row.audience),
    description: normalizeNullableText(row.description),
    features,
    featuresText: features.join("\n"),
    isFeatured: row.isFeatured,
    ctaLabel: normalizeNullableText(row.ctaLabel),
    ctaHref: normalizeNullableText(row.ctaHref),
    visibility: normalizeVisibility(row.visibility),
    displayOrder: row.displayOrder,
  };
}

function draftValuesToInsert(
  values: ServicePackageDraftValues,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id: values.id!,
    name: trimToNull(values.name),
    price: trimToNull(values.price),
    audience: trimToNull(values.audience),
    description: trimToNull(values.description),
    features: values.features,
    isFeatured: values.isFeatured,
    ctaLabel: trimToNull(values.ctaLabel),
    ctaHref: trimToNull(values.ctaHref),
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getDraftConflictSet(values: ReturnType<typeof draftValuesToInsert>) {
  return {
    name: values.name,
    price: values.price,
    audience: values.audience,
    description: values.description,
    features: values.features,
    isFeatured: values.isFeatured,
    ctaLabel: values.ctaLabel,
    ctaHref: values.ctaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

async function getDraftPackageRow(database: PricingSelectClient, id: string) {
  const [row] = (await database
    .select({
      id: servicePackages.id,
      name: servicePackages.name,
      price: servicePackages.price,
      audience: servicePackages.audience,
      description: servicePackages.description,
      features: servicePackages.features,
      isFeatured: servicePackages.isFeatured,
      ctaLabel: servicePackages.ctaLabel,
      ctaHref: servicePackages.ctaHref,
      visibility: servicePackages.visibility,
      displayOrder: servicePackages.displayOrder,
      updatedByUserId: servicePackages.updatedByUserId,
      publishedByUserId: servicePackages.publishedByUserId,
      createdAt: servicePackages.createdAt,
      updatedAt: servicePackages.updatedAt,
      publishedAt: servicePackages.publishedAt,
    })
    .from(servicePackages)
    .where(eq(servicePackages.id, id))
    .limit(1)) as ServicePackageDraftRow[];

  return row ?? null;
}

async function getPublishedPackageRow(database: PricingSelectClient, id: string) {
  const [row] = (await database
    .select({
      id: publishedServicePackages.id,
      name: publishedServicePackages.name,
      price: publishedServicePackages.price,
      audience: publishedServicePackages.audience,
      description: publishedServicePackages.description,
      features: publishedServicePackages.features,
      isFeatured: publishedServicePackages.isFeatured,
      ctaLabel: publishedServicePackages.ctaLabel,
      ctaHref: publishedServicePackages.ctaHref,
      visibility: publishedServicePackages.visibility,
      displayOrder: publishedServicePackages.displayOrder,
      publishedByUserId: publishedServicePackages.publishedByUserId,
      publishedAt: publishedServicePackages.publishedAt,
    })
    .from(publishedServicePackages)
    .where(eq(publishedServicePackages.id, id))
    .limit(1)) as PublishedServicePackageRow[];

  return row ?? null;
}

async function getDraftPackageOrderRows(database: PricingSelectClient) {
  return (await database
    .select({
      id: servicePackages.id,
      displayOrder: servicePackages.displayOrder,
    })
    .from(servicePackages)
    .orderBy(asc(servicePackages.displayOrder))) as Pick<
    ServicePackageDraftRow,
    "id" | "displayOrder"
  >[];
}

async function syncPublishedPackageOrder(database: PricingWriteClient) {
  const rows = await getDraftPackageOrderRows(database);

  for (const row of rows) {
    await database
      .update(publishedServicePackages)
      .set({
        displayOrder: row.displayOrder,
      })
      .where(eq(publishedServicePackages.id, row.id));
  }
}

function toDraftRevisionSnapshot(
  row: ServicePackageDraftRow | null,
): ServicePackageRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    price: row.price,
    audience: row.audience,
    description: row.description,
    features: row.features,
    isFeatured: row.isFeatured,
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toDraftValuesRevisionSnapshot(
  values: ServicePackageDraftValues,
  updatedAt: Date,
): ServicePackageRevisionSnapshotPayload {
  return {
    id: values.id!,
    name: values.name,
    price: values.price,
    audience: values.audience,
    description: values.description,
    features: values.features,
    isFeatured: values.isFeatured,
    ctaLabel: values.ctaLabel,
    ctaHref: values.ctaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedAt: updatedAt.toISOString(),
  };
}

function toPublishedRevisionSnapshot(
  row: PublishedServicePackageRow | null,
): ServicePackageRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    price: row.price,
    audience: row.audience,
    description: row.description,
    features: row.features,
    isFeatured: row.isFeatured,
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    publishedByUserId: row.publishedByUserId,
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

async function recordPricingRevision(
  database: PricingInsertClient,
  input: RecordRevisionInput,
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>,
) {
  if (recordRevisionFn) {
    await recordRevisionFn(input);
  } else {
    await recordRevision(input, { dbClient: database });
  }
}

function validatePublishDraft(
  draft: ServicePackageDraftValues,
):
  | { success: true }
  | {
      success: false;
      blockers: ServicePackagePublishBlocker[];
      fieldErrors: ServicePackageFieldErrors;
    } {
  const blockers: ServicePackagePublishBlocker[] = [];
  const fieldErrors: ServicePackageFieldErrors = {};

  const addBlocker = (
    field: keyof ServicePackageFieldErrors,
    label: string,
    message: string,
  ) => {
    fieldErrors[field] = message;
    blockers.push({
      id: `service-package-${draft.id}-${field}`,
      field,
      label,
      message,
      level: "blocker",
      targetId: `#service-package-${draft.id}-${field}`,
    });
  };

  if (!draft.name.trim()) {
    addBlocker("name", "Ten goi", "Ten goi la bat buoc khi publish.");
  }

  if (!draft.price.trim()) {
    addBlocker("price", "Gia goi", "Gia goi la bat buoc khi publish.");
  }

  if ((draft.ctaLabel && !draft.ctaHref) || (!draft.ctaLabel && draft.ctaHref)) {
    addBlocker("ctaHref", "CTA", "Nhap ca nhan va URL cho CTA.");
  }

  if (draft.ctaHref && !isSafeCtaHref(draft.ctaHref)) {
    addBlocker("ctaHref", "URL CTA", "URL CTA khong hop le.");
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  return { success: true };
}

function getPublishedPackageWriteValues(
  draft: ServicePackageDraftValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: draft.id!,
    name: draft.name.trim(),
    price: draft.price.trim(),
    audience: draft.audience.trim(),
    description: draft.description.trim(),
    features: draft.features,
    isFeatured: draft.isFeatured,
    ctaLabel: draft.ctaLabel.trim(),
    ctaHref: draft.ctaHref.trim(),
    visibility: draft.visibility,
    displayOrder: draft.displayOrder,
    publishedByUserId: actorUserId,
    publishedAt,
  };
}

function getPublishedPackageConflictSet(
  values: ReturnType<typeof getPublishedPackageWriteValues>,
) {
  return {
    name: values.name,
    price: values.price,
    audience: values.audience,
    description: values.description,
    features: values.features,
    isFeatured: values.isFeatured,
    ctaLabel: values.ctaLabel,
    ctaHref: values.ctaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt,
  };
}

function toPublishedValuesRevisionSnapshot(
  values: ReturnType<typeof getPublishedPackageWriteValues>,
): ServicePackageRevisionSnapshotPayload {
  return {
    id: values.id,
    name: values.name,
    price: values.price,
    audience: values.audience,
    description: values.description,
    features: values.features,
    isFeatured: values.isFeatured,
    ctaLabel: values.ctaLabel,
    ctaHref: values.ctaHref,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt.toISOString(),
  };
}

function getMissingDraft(input: PublishServicePackageInput): ServicePackageDraftValues {
  return {
    ...toDraftValues({
      id: input.id,
      name: "",
      price: "",
      audience: "",
      description: "",
      featuresText: "",
      isFeatured: false,
      ctaLabel: "",
      ctaHref: "",
      visibility: "draft",
      displayOrder: 0,
    }),
    id: input.id,
  };
}

export async function saveServicePackageDraft(
  input: SaveServicePackageDraftInput,
  options: PricingServiceOptions,
): Promise<SaveServicePackageDraftResult> {
  const id = input.id ?? randomUUID();
  const values = toDraftValues(input, id);

  const persistDraft = async (
    database: PricingWriteClient,
  ): Promise<SaveServicePackageDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingRow = await getDraftPackageRow(database, id);

    if (input.id && !existingRow) {
      return {
        success: false,
        values,
        formError: "Khong tim thay goi dich vu.",
      };
    }

    const previousSnapshot = toDraftRevisionSnapshot(existingRow);
    const insertValues = draftValuesToInsert(values, options.actorUserId, updatedAt);

    await database
      .insert(servicePackages)
      .values(insertValues)
      .onConflictDoUpdate({
        target: servicePackages.id,
        set: getDraftConflictSet(insertValues),
      });

    await recordPricingRevision(
      database,
      {
        entityType: "service_package",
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
      message: "Ban nhap goi dich vu da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withPricingPackageWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishServicePackage(
  input: PublishServicePackageInput,
  options: PricingServiceOptions,
): Promise<PublishServicePackageResult> {
  let lastDraft: ServicePackageDraftValues | null = null;

  const publishDraft = async (
    database: PricingWriteClient,
  ): Promise<PublishServicePackageResult> => {
    const row = await getDraftPackageRow(database, input.id);

    if (!row) {
      return {
        success: false,
        draft: getMissingDraft(input),
        formError: "Khong tim thay goi dich vu.",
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
    const values = getPublishedPackageWriteValues(
      draft,
      options.actorUserId,
      publishedAt,
    );
    const previousSnapshot = toPublishedRevisionSnapshot(
      await getPublishedPackageRow(database, draft.id!),
    );

    await database
      .insert(publishedServicePackages)
      .values(values)
      .onConflictDoUpdate({
        target: publishedServicePackages.id,
        set: getPublishedPackageConflictSet(values),
      });

    await database
      .update(servicePackages)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(servicePackages.id, draft.id!));

    await syncPublishedPackageOrder(database);

    await recordPricingRevision(
      database,
      {
        entityType: "service_package",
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
      publishedValues: {
        id: values.id,
        name: values.name,
        price: values.price,
        audience: values.audience,
        description: values.description,
        features: values.features,
        highlighted: values.isFeatured,
        isFeatured: values.isFeatured,
        ctaLabel: values.ctaLabel,
        ctaHref: values.ctaHref,
      },
      message: "Goi dich vu cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withPricingPackageWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingDraft(input),
      formError: publishFailureMessage,
      retryable: true,
    };
  }
}

export async function archiveServicePackage(
  input: ArchiveServicePackageInput,
  options: PricingServiceOptions,
): Promise<ArchiveServicePackageResult> {
  const archiveDraft = async (
    database: PricingWriteClient,
  ): Promise<ArchiveServicePackageResult> => {
    const row = await getDraftPackageRow(database, input.id);

    if (!row) {
      return {
        success: false,
        formError: "Khong tim thay goi dich vu.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const previousSnapshot = toDraftRevisionSnapshot(row);
    const archivedValues = {
      ...rowToDraftValues(row),
      visibility: "archived" as const,
    };

    await database
      .update(servicePackages)
      .set({
        visibility: "archived",
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(servicePackages.id, input.id));

    await recordPricingRevision(
      database,
      {
        entityType: "service_package",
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
      message: "Goi dich vu da duoc chuyen sang luu tru.",
    };
  };

  try {
    if (options.dbClient) {
      return await archiveDraft(options.dbClient);
    }

    return await withPricingPackageWrite(archiveDraft);
  } catch {
    return {
      success: false,
      formError: archiveFailureMessage,
      retryable: true,
    };
  }
}

export async function updateServicePackageOrder(
  input: UpdateServicePackageOrderInput,
  options: PricingServiceOptions,
): Promise<UpdateServicePackageOrderResult> {
  const updateOrder = async (database: PricingWriteClient) => {
    const updatedAt = options.now ?? new Date();

    for (const item of input.order) {
      const updatedRows = (await database
        .update(servicePackages)
        .set({
          displayOrder: item.displayOrder,
          updatedByUserId: options.actorUserId,
          updatedAt,
        })
        .where(eq(servicePackages.id, item.id))
        .returning({ id: servicePackages.id })) as { id: string }[];

      if (updatedRows.length === 0) {
        throw new Error(`Service package not found: ${item.id}`);
      }
    }

    return {
      success: true,
      message: "Thu tu goi dich vu da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await updateOrder(options.dbClient);
    }

    return await withPricingPackageWrite(updateOrder);
  } catch {
    return {
      success: false,
      formError: "Chua luu duoc thu tu goi dich vu. Thu lai.",
      retryable: true,
    };
  }
}

const comparisonTableLabels = {
  full: {
    title: "Bang so sanh day du",
    entityLabel: "Bang so sanh day du",
  },
  quick: {
    title: "Bang so sanh nhanh",
    entityLabel: "Bang so sanh nhanh",
  },
} as const satisfies Record<
  ComparisonTableKey,
  {
    title: string;
    entityLabel: string;
  }
>;

function normalizeComparisonTableKey(value: string): ComparisonTableKey {
  return isComparisonTableKey(value) ? value : "full";
}

function normalizeComparisonVisibility(
  value: string,
): ServicePackageDraftValues["visibility"] {
  return isServicePackageVisibility(value) ? value : "draft";
}

function normalizeComparisonValues(value: unknown): Record<string, string> {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      item == null ? "" : String(item).trim(),
    ]),
  );
}

function normalizePackageHeaderName(name: string) {
  return name === "Professional" ? "Pro" : name;
}

function toComparisonDraftValues(
  input: SaveComparisonTableDraftInput,
): ComparisonTableDraftValues {
  const tableKey = normalizeComparisonTableKey(input.tableKey);

  return {
    tableKey,
    title:
      input.title.trim() ||
      comparisonTableLabels[tableKey].title,
    selectedPackageIds: input.selectedPackageIds.map((item) => item.trim()),
    rows: input.rows.map((row, index) => ({
      id: row.id ?? randomUUID(),
      label: row.label.trim(),
      values: normalizeComparisonValues(row.values),
      visibility: normalizeComparisonVisibility(row.visibility),
      displayOrder: row.displayOrder ?? (index + 1) * 10,
    })),
  };
}

function rowToComparisonDraftValues(
  table: ComparisonTableConfigRow,
  rows: ComparisonTableDraftRow[],
): ComparisonTableDraftValues {
  const tableKey = normalizeComparisonTableKey(table.tableKey);

  return {
    tableKey,
    title:
      normalizeNullableText(table.title) ||
      comparisonTableLabels[tableKey].title,
    selectedPackageIds: Array.isArray(table.selectedPackageIds)
      ? table.selectedPackageIds
      : [],
    rows: rows.map((row) => ({
      id: row.id,
      label: normalizeNullableText(row.label),
      values: normalizeComparisonValues(row.values),
      visibility: normalizeComparisonVisibility(row.visibility),
      displayOrder: row.displayOrder,
    })),
  };
}

function getMissingComparisonDraft(
  input: Pick<PublishComparisonTableInput, "tableKey">,
): ComparisonTableDraftValues {
  const tableKey = normalizeComparisonTableKey(input.tableKey);

  return {
    tableKey,
    title: comparisonTableLabels[tableKey].title,
    selectedPackageIds: [],
    rows: [],
  };
}

async function getComparisonConfigRow(
  database: PricingSelectClient,
  tableKey: ComparisonTableKey,
) {
  const [row] = (await database
    .select({
      tableKey: comparisonTables.tableKey,
      title: comparisonTables.title,
      selectedPackageIds: comparisonTables.selectedPackageIds,
      updatedByUserId: comparisonTables.updatedByUserId,
      publishedByUserId: comparisonTables.publishedByUserId,
      createdAt: comparisonTables.createdAt,
      updatedAt: comparisonTables.updatedAt,
      publishedAt: comparisonTables.publishedAt,
    })
    .from(comparisonTables)
    .where(eq(comparisonTables.tableKey, tableKey))
    .limit(1)) as ComparisonTableConfigRow[];

  return row ?? null;
}

async function getComparisonRows(
  database: PricingSelectClient,
  tableKey: ComparisonTableKey,
) {
  return (await database
    .select({
      id: comparisonTableRows.id,
      tableKey: comparisonTableRows.tableKey,
      label: comparisonTableRows.label,
      values: comparisonTableRows.values,
      visibility: comparisonTableRows.visibility,
      displayOrder: comparisonTableRows.displayOrder,
      updatedByUserId: comparisonTableRows.updatedByUserId,
      publishedByUserId: comparisonTableRows.publishedByUserId,
      createdAt: comparisonTableRows.createdAt,
      updatedAt: comparisonTableRows.updatedAt,
      publishedAt: comparisonTableRows.publishedAt,
    })
    .from(comparisonTableRows)
    .where(eq(comparisonTableRows.tableKey, tableKey))
    .orderBy(
      asc(comparisonTableRows.displayOrder),
      asc(comparisonTableRows.updatedAt),
    )) as ComparisonTableDraftRow[];
}

async function getComparisonRowById(
  database: PricingSelectClient,
  id: string,
) {
  const [row] = (await database
    .select({
      id: comparisonTableRows.id,
      tableKey: comparisonTableRows.tableKey,
      label: comparisonTableRows.label,
      values: comparisonTableRows.values,
      visibility: comparisonTableRows.visibility,
      displayOrder: comparisonTableRows.displayOrder,
      updatedByUserId: comparisonTableRows.updatedByUserId,
      publishedByUserId: comparisonTableRows.publishedByUserId,
      createdAt: comparisonTableRows.createdAt,
      updatedAt: comparisonTableRows.updatedAt,
      publishedAt: comparisonTableRows.publishedAt,
    })
    .from(comparisonTableRows)
    .where(eq(comparisonTableRows.id, id))
    .limit(1)) as ComparisonTableDraftRow[];

  return row ?? null;
}

async function touchComparisonTable(
  database: PricingWriteClient,
  tableKey: ComparisonTableKey,
  actorUserId: string,
  updatedAt: Date,
) {
  await database
    .update(comparisonTables)
    .set({
      updatedByUserId: actorUserId,
      updatedAt,
    })
    .where(eq(comparisonTables.tableKey, tableKey));
}

async function getAllDraftPackageRows(database: PricingSelectClient) {
  return (await database
    .select({
      id: servicePackages.id,
      name: servicePackages.name,
      price: servicePackages.price,
      audience: servicePackages.audience,
      description: servicePackages.description,
      features: servicePackages.features,
      isFeatured: servicePackages.isFeatured,
      ctaLabel: servicePackages.ctaLabel,
      ctaHref: servicePackages.ctaHref,
      visibility: servicePackages.visibility,
      displayOrder: servicePackages.displayOrder,
      updatedByUserId: servicePackages.updatedByUserId,
      publishedByUserId: servicePackages.publishedByUserId,
      createdAt: servicePackages.createdAt,
      updatedAt: servicePackages.updatedAt,
      publishedAt: servicePackages.publishedAt,
    })
    .from(servicePackages)
    .orderBy(asc(servicePackages.displayOrder))) as ServicePackageDraftRow[];
}

async function getAllPublishedPackageRows(database: PricingSelectClient) {
  return (await database
    .select({
      id: publishedServicePackages.id,
      name: publishedServicePackages.name,
      price: publishedServicePackages.price,
      audience: publishedServicePackages.audience,
      description: publishedServicePackages.description,
      features: publishedServicePackages.features,
      isFeatured: publishedServicePackages.isFeatured,
      ctaLabel: publishedServicePackages.ctaLabel,
      ctaHref: publishedServicePackages.ctaHref,
      visibility: publishedServicePackages.visibility,
      displayOrder: publishedServicePackages.displayOrder,
      publishedByUserId: publishedServicePackages.publishedByUserId,
      publishedAt: publishedServicePackages.publishedAt,
    })
    .from(publishedServicePackages)
    .orderBy(asc(publishedServicePackages.displayOrder))) as PublishedServicePackageRow[];
}

async function getPublishedComparisonTableRow(
  database: PricingSelectClient,
  tableKey: ComparisonTableKey,
) {
  const [row] = (await database
    .select({
      tableKey: publishedComparisonTables.tableKey,
      title: publishedComparisonTables.title,
      selectedPackageIds: publishedComparisonTables.selectedPackageIds,
      headers: publishedComparisonTables.headers,
      rows: publishedComparisonTables.rows,
      publishedByUserId: publishedComparisonTables.publishedByUserId,
      publishedAt: publishedComparisonTables.publishedAt,
    })
    .from(publishedComparisonTables)
    .where(eq(publishedComparisonTables.tableKey, tableKey))
    .limit(1)) as PublishedComparisonTableRow[];

  return row ?? null;
}

function toComparisonRevisionSnapshot(
  table: ComparisonTableConfigRow | null,
  rows: ComparisonTableDraftRow[] = [],
): ComparisonTableRevisionSnapshot {
  if (!table) {
    return null;
  }

  return {
    tableKey: table.tableKey,
    title: table.title,
    selectedPackageIds: table.selectedPackageIds,
    rows: rows.map((row) => ({
      id: row.id,
      label: row.label,
      values: row.values,
      visibility: row.visibility,
      displayOrder: row.displayOrder,
      updatedAt: toSnapshotDate(row.updatedAt),
      publishedAt: toSnapshotDate(row.publishedAt),
    })),
    updatedAt: toSnapshotDate(table.updatedAt),
    publishedAt: toSnapshotDate(table.publishedAt),
  };
}

function toComparisonValuesRevisionSnapshot(
  values: ComparisonTableDraftValues,
  updatedAt: Date,
): ComparisonTableRevisionSnapshotPayload {
  return {
    tableKey: values.tableKey,
    title: values.title,
    selectedPackageIds: values.selectedPackageIds,
    rows: values.rows,
    updatedAt: updatedAt.toISOString(),
  };
}

function toPublishedComparisonRevisionSnapshot(
  row: PublishedComparisonTableRow | null,
): ComparisonTableRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    tableKey: row.tableKey,
    title: row.title,
    selectedPackageIds: row.selectedPackageIds,
    headers: row.headers,
    rows: row.rows,
    publishedByUserId: row.publishedByUserId,
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toPublishedComparisonModel(
  values: {
    tableKey: ComparisonTableKey;
    title: string;
    headers: string[];
    rows: { id: string; label: string; values: string[] }[];
  },
): PublishedComparisonTableModel {
  return {
    source: "published",
    tableKey: values.tableKey,
    title: values.title,
    headers: values.headers,
    rows: values.rows.map((row) => ({
      label: row.label,
      values: row.values,
    })),
  };
}

function validateComparisonPublish(
  draft: ComparisonTableDraftValues,
  draftPackages: ServicePackageDraftRow[],
  publishedPackages: PublishedServicePackageRow[],
):
  | { success: true; headers: string[]; rows: { id: string; label: string; values: string[] }[] }
  | {
      success: false;
      blockers: ComparisonTablePublishBlocker[];
      fieldErrors: ComparisonTableFieldErrors;
    } {
  const blockers: ComparisonTablePublishBlocker[] = [];
  const fieldErrors: ComparisonTableFieldErrors = {};
  const draftPackageById = new Map(draftPackages.map((item) => [item.id, item]));
  const publishedPackageById = new Map(
    publishedPackages.map((item) => [item.id, item]),
  );
  const selectedIds = draft.selectedPackageIds;
  const addBlocker = (
    field: keyof ComparisonTableFieldErrors | "row",
    label: string,
    message: string,
    targetId: string,
  ) => {
    if (field !== "row") {
      fieldErrors[field] = message;
    }

    blockers.push({
      id: `comparison-${draft.tableKey}-${field}-${blockers.length}`,
      field,
      label,
      message,
      level: "blocker",
      targetId,
    });
  };

  if (selectedIds.length === 0) {
    addBlocker(
      "selectedPackageIds",
      "Package columns",
      "Select at least one service package before publishing.",
      `#comparison-${draft.tableKey}-packages`,
    );
  }

  for (const packageId of selectedIds) {
    const draftPackage = draftPackageById.get(packageId);
    const publishedPackage = publishedPackageById.get(packageId);

    if (!draftPackage) {
      addBlocker(
        "selectedPackageIds",
        packageId,
        "Selected package no longer exists.",
        `#comparison-${draft.tableKey}-packages`,
      );
      continue;
    }

    if (draftPackage.visibility !== "visible") {
      addBlocker(
        "selectedPackageIds",
        draftPackage.name ?? packageId,
        "Selected package must be visible before comparison publish.",
        `#comparison-${draft.tableKey}-packages`,
      );
    }

    if (!publishedPackage || publishedPackage.visibility !== "visible") {
      addBlocker(
        "selectedPackageIds",
        draftPackage.name ?? packageId,
        "Selected package needs a visible published snapshot first.",
        `#comparison-${draft.tableKey}-packages`,
      );
    }
  }

  const visibleRows = draft.rows
    .filter((row) => row.visibility === "visible")
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const visibleRowOrders = new Set<number>();

  if (visibleRows.length === 0) {
    addBlocker(
      "rows",
      "Rows",
      "At least one visible comparison row is required.",
      `#comparison-${draft.tableKey}-rows`,
    );
  }

  for (const row of visibleRows) {
    const rowLabel = row.label.trim();
    const rowTarget = `#comparison-row-${row.id ?? draft.tableKey}`;

    if (!rowLabel) {
      addBlocker("row", "Row label", "Visible rows need labels.", rowTarget);
    }

    if (visibleRowOrders.has(row.displayOrder)) {
      addBlocker(
        "row",
        rowLabel || row.id || "Comparison row",
        "Visible comparison rows cannot share the same display order.",
        rowTarget,
      );
    }

    visibleRowOrders.add(row.displayOrder);

    for (const packageId of selectedIds) {
      if (!(packageId in row.values)) {
        addBlocker(
          "row",
          rowLabel || row.id || "Comparison row",
          `Missing cell for selected package ${packageId}.`,
          rowTarget,
        );
      } else if (!row.values[packageId]?.trim()) {
        addBlocker(
          "row",
          rowLabel || row.id || "Comparison row",
          `Cell for selected package ${packageId} cannot be empty.`,
          rowTarget,
        );
      }
    }

    const extraValueKeys = Object.keys(row.values).filter(
      (packageId) => !selectedIds.includes(packageId) && row.values[packageId],
    );

    if (extraValueKeys.length > 0) {
      addBlocker(
        "row",
        rowLabel || row.id || "Comparison row",
        "Row contains cells for packages that are no longer selected.",
        rowTarget,
      );
    }
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  const headers = selectedIds.map((packageId) => {
    const row = publishedPackageById.get(packageId);

    return normalizePackageHeaderName(row?.name ?? packageId);
  });

  return {
    success: true,
    headers,
    rows: visibleRows.map((row) => ({
      id: row.id!,
      label: row.label.trim(),
      values: selectedIds.map((packageId) => row.values[packageId]?.trim() ?? ""),
    })),
  };
}

export async function saveComparisonTableDraft(
  input: SaveComparisonTableDraftInput,
  options: PricingComparisonServiceOptions,
): Promise<SaveComparisonTableDraftResult> {
  const values = toComparisonDraftValues(input);

  const persistDraft = async (
    database: PricingWriteClient,
  ): Promise<SaveComparisonTableDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingConfig = await getComparisonConfigRow(database, values.tableKey);
    const existingRows = await getComparisonRows(database, values.tableKey);

    for (let index = 0; index < input.rows.length; index++) {
      const submittedRowId = input.rows[index]?.id;

      if (!submittedRowId) {
        continue;
      }

      const existingRow = await getComparisonRowById(database, submittedRowId);

      if (existingRow && existingRow.tableKey !== values.tableKey) {
        return {
          success: false,
          values,
          formError: "Dong so sanh khong thuoc bang dang sua.",
        };
      }
    }

    const previousSnapshot = toComparisonRevisionSnapshot(
      existingConfig,
      existingRows,
    );
    const tableValues = {
      tableKey: values.tableKey,
      title: trimToNull(values.title),
      selectedPackageIds: values.selectedPackageIds,
      updatedByUserId: options.actorUserId,
      updatedAt,
    };

    await database
      .insert(comparisonTables)
      .values(tableValues)
      .onConflictDoUpdate({
        target: comparisonTables.tableKey,
        set: {
          title: tableValues.title,
          selectedPackageIds: tableValues.selectedPackageIds,
          updatedByUserId: tableValues.updatedByUserId,
          updatedAt: tableValues.updatedAt,
        },
      });

    for (const row of values.rows) {
      const rowValues = {
        id: row.id!,
        tableKey: values.tableKey,
        label: trimToNull(row.label),
        values: row.values,
        visibility: row.visibility,
        displayOrder: row.displayOrder,
        updatedByUserId: options.actorUserId,
        updatedAt,
      };

      await database
        .insert(comparisonTableRows)
        .values(rowValues)
        .onConflictDoUpdate({
          target: comparisonTableRows.id,
          set: {
            label: rowValues.label,
            values: rowValues.values,
            visibility: rowValues.visibility,
            displayOrder: rowValues.displayOrder,
            updatedByUserId: rowValues.updatedByUserId,
            updatedAt: rowValues.updatedAt,
          },
        });
    }

    await recordPricingRevision(
      database,
      {
        entityType: "comparison_table",
        entityId: values.tableKey,
        entityLabel: comparisonTableLabels[values.tableKey].entityLabel,
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toComparisonValuesRevisionSnapshot(values, updatedAt),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      message: "Ban nhap bang so sanh da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withPricingComparisonWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: comparisonSaveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishComparisonTable(
  input: PublishComparisonTableInput,
  options: PricingComparisonServiceOptions,
): Promise<PublishComparisonTableResult> {
  const tableKey = normalizeComparisonTableKey(input.tableKey);
  let lastDraft: ComparisonTableDraftValues | null = null;

  const publishDraft = async (
    database: PricingWriteClient,
  ): Promise<PublishComparisonTableResult> => {
    const config = await getComparisonConfigRow(database, tableKey);

    if (!config) {
      return {
        success: false,
        draft: getMissingComparisonDraft(input),
        formError: "Khong tim thay bang so sanh.",
      };
    }

    const rows = await getComparisonRows(database, tableKey);
    const draft = rowToComparisonDraftValues(config, rows);
    lastDraft = draft;
    const draftPackages = await getAllDraftPackageRows(database);
    const publishedPackages = await getAllPublishedPackageRows(database);
    const validation = validateComparisonPublish(
      draft,
      draftPackages,
      publishedPackages,
    );

    if (!validation.success) {
      return {
        success: false,
        draft,
        blockers: validation.blockers,
        fieldErrors: validation.fieldErrors,
        formError: comparisonPublishBlockedMessage,
      };
    }

    const publishedAt = options.now ?? new Date();
    const previousSnapshot = toPublishedComparisonRevisionSnapshot(
      await getPublishedComparisonTableRow(database, tableKey),
    );
    const publishedValues = {
      tableKey,
      title: draft.title.trim() || comparisonTableLabels[tableKey].title,
      selectedPackageIds: draft.selectedPackageIds,
      headers: validation.headers,
      rows: validation.rows,
      publishedByUserId: options.actorUserId,
      publishedAt,
    };

    await database
      .insert(publishedComparisonTables)
      .values(publishedValues)
      .onConflictDoUpdate({
        target: publishedComparisonTables.tableKey,
        set: {
          title: publishedValues.title,
          selectedPackageIds: publishedValues.selectedPackageIds,
          headers: publishedValues.headers,
          rows: publishedValues.rows,
          publishedByUserId: publishedValues.publishedByUserId,
          publishedAt: publishedValues.publishedAt,
        },
      });

    await database
      .update(comparisonTables)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(comparisonTables.tableKey, tableKey));

    for (const row of draft.rows) {
      await database
        .update(comparisonTableRows)
        .set({
          publishedByUserId: options.actorUserId,
          publishedAt,
          updatedByUserId: options.actorUserId,
          updatedAt: publishedAt,
        })
        .where(
          and(
            eq(comparisonTableRows.id, row.id!),
            eq(comparisonTableRows.tableKey, tableKey),
          ),
        );
    }

    await recordPricingRevision(
      database,
      {
        entityType: "comparison_table",
        entityId: tableKey,
        entityLabel: comparisonTableLabels[tableKey].entityLabel,
        changeType: "published",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: {
          tableKey: publishedValues.tableKey,
          title: publishedValues.title,
          selectedPackageIds: publishedValues.selectedPackageIds,
          headers: publishedValues.headers,
          rows: publishedValues.rows,
          publishedByUserId: publishedValues.publishedByUserId,
          publishedAt: publishedValues.publishedAt.toISOString(),
        },
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      draft,
      publishedTable: toPublishedComparisonModel(publishedValues),
      message: "Bang so sanh cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withPricingComparisonWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingComparisonDraft(input),
      formError: comparisonPublishFailureMessage,
      retryable: true,
    };
  }
}

export async function archiveComparisonRow(
  input: ArchiveComparisonRowInput,
  options: PricingComparisonServiceOptions,
): Promise<ArchiveComparisonRowResult> {
  const archiveRow = async (
    database: PricingWriteClient,
  ): Promise<ArchiveComparisonRowResult> => {
    const updatedAt = options.now ?? new Date();

    const updatedRows = (await database
      .update(comparisonTableRows)
      .set({
        visibility: "archived",
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(
        and(
          eq(comparisonTableRows.id, input.id),
          eq(comparisonTableRows.tableKey, input.tableKey),
        ),
      )
      .returning({ id: comparisonTableRows.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        formError: "Khong tim thay dong so sanh.",
      };
    }

    await touchComparisonTable(
      database,
      input.tableKey,
      options.actorUserId,
      updatedAt,
    );

    return {
      success: true,
      message: "Dong so sanh da duoc luu tru trong draft.",
    };
  };

  try {
    if (options.dbClient) {
      return await archiveRow(options.dbClient);
    }

    return await withPricingComparisonWrite(archiveRow);
  } catch {
    return {
      success: false,
      formError: comparisonArchiveFailureMessage,
      retryable: true,
    };
  }
}

export async function updateComparisonRowOrder(
  input: UpdateComparisonRowOrderInput,
  options: PricingComparisonServiceOptions,
): Promise<UpdateComparisonRowOrderResult> {
  const updateOrder = async (
    database: PricingWriteClient,
  ): Promise<UpdateComparisonRowOrderResult> => {
    const updatedAt = options.now ?? new Date();

    for (const item of input.order) {
      const updatedRows = (await database
        .update(comparisonTableRows)
        .set({
          displayOrder: item.displayOrder,
          updatedByUserId: options.actorUserId,
          updatedAt,
        })
        .where(
          and(
            eq(comparisonTableRows.id, item.id),
            eq(comparisonTableRows.tableKey, input.tableKey),
          ),
        )
        .returning({ id: comparisonTableRows.id })) as { id: string }[];

      if (updatedRows.length === 0) {
        throw new Error(`Comparison row not found: ${item.id}`);
      }
    }

    await touchComparisonTable(
      database,
      input.tableKey,
      options.actorUserId,
      updatedAt,
    );

    return {
      success: true,
      message: "Thu tu dong so sanh da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await updateOrder(options.dbClient);
    }

    return await withPricingComparisonWrite(updateOrder);
  } catch {
    return {
      success: false,
      formError: "Chua luu duoc thu tu dong so sanh. Thu lai.",
      retryable: true,
    };
  }
}
