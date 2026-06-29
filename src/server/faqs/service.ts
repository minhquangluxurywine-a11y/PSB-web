import { randomUUID } from "node:crypto";

import { asc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import {
  faqPagePlacements,
  faqs,
  publishedFaqPagePlacements,
  publishedFaqPageSnapshots,
  publishedFaqs,
} from "@db/schema/faqs";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import {
  getFaqVisibilityPresentation,
} from "./queries";
import type {
  FaqDraftJoinRow,
  FaqDraftValues,
  FaqFieldErrors,
  FaqListItem,
  FaqMutationOptions,
  FaqPageSlug,
  FaqPublishBlocker,
  FaqRevisionSnapshot,
  FaqRevisionSnapshotPayload,
  FaqVisibility,
  HideFaqResult,
  PublishedFaqJoinRow,
  PublishFaqResult,
  PublicFaq,
  SaveFaqDraftResult,
} from "./faqs.types";
import type {
  HideFaqInput,
  PublishFaqInput,
  SaveFaqDraftInput,
} from "./schemas";
import { isFaqPageSlug, isFaqVisibility } from "./schemas";

type FaqsSelectClient = Pick<typeof db, "select">;
type FaqsInsertClient = Pick<typeof db, "insert">;
type FaqsUpdateClient = Pick<typeof db, "update">;
type FaqsDeleteClient = Pick<typeof db, "delete">;
type FaqsWriteClient = FaqsSelectClient &
  FaqsInsertClient &
  FaqsUpdateClient &
  FaqsDeleteClient;

interface FaqsServiceOptions extends Omit<FaqMutationOptions, "dbClient"> {
  dbClient?: FaqsWriteClient;
}

const saveFailureMessage = "Chua luu duoc FAQ. Thu lai.";
const publishFailureMessage = "Chua publish duoc FAQ. Thu lai.";
const publishBlockedMessage = "Chua the publish FAQ. Kiem tra cac truong bat buoc.";
const hideFailureMessage = "Chua an duoc FAQ. Thu lai.";

const updatedByUser = alias(user, "faq_service_updated_by_user");
const publishedByUser = alias(user, "faq_service_published_by_user");

async function withFaqWrite<T>(
  operation: (database: FaqsWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psb-faqs'))`);

    return operation(tx);
  });
}

function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeVisibility(value: string): FaqVisibility {
  return isFaqVisibility(value) ? value : "draft";
}

function normalizePageSlugs(values: readonly string[]): FaqPageSlug[] {
  const pageSlugs = values.flatMap((value) =>
    isFaqPageSlug(value) ? [value] : [],
  );

  return [...new Set(pageSlugs)];
}

function pageSlugsFromRows(rows: readonly { pageSlug: string | null }[]) {
  return normalizePageSlugs(
    rows.flatMap((row) => (row.pageSlug ? [row.pageSlug] : [])),
  );
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getEntityLabel(values: Pick<FaqDraftValues, "question" | "id">) {
  return values.question.trim() || values.id || "FAQ chua dat cau hoi";
}

function toDraftValues(
  input: SaveFaqDraftInput,
  id = input.id ?? randomUUID(),
): FaqDraftValues {
  return {
    id,
    question: input.question.trim(),
    answer: input.answer.trim(),
    visibility: input.visibility,
    displayOrder: input.displayOrder,
    pageSlugs: normalizePageSlugs(input.pageSlugs),
  };
}

function rowsToDraftValues(rows: FaqDraftJoinRow[]): FaqDraftValues | null {
  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    question: normalizeText(row.question),
    answer: normalizeText(row.answer),
    visibility: normalizeVisibility(row.visibility),
    displayOrder: row.displayOrder,
    pageSlugs: pageSlugsFromRows(rows),
  };
}

function draftValuesToInsert(
  values: FaqDraftValues,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id: values.id!,
    question: values.question.trim(),
    answer: values.answer.trim(),
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getDraftConflictSet(values: ReturnType<typeof draftValuesToInsert>) {
  return {
    question: values.question,
    answer: values.answer,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

function getPublishedWriteValues(
  draft: FaqDraftValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: draft.id!,
    question: draft.question.trim(),
    answer: draft.answer.trim(),
    visibility: draft.visibility,
    displayOrder: draft.displayOrder,
    publishedByUserId: actorUserId,
    updatedAt: publishedAt,
    publishedAt,
  };
}

function getPublishedConflictSet(
  values: ReturnType<typeof getPublishedWriteValues>,
) {
  return {
    question: values.question,
    answer: values.answer,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    updatedAt: values.updatedAt,
    publishedAt: values.publishedAt,
  };
}

function getPlacementRows(values: Pick<FaqDraftValues, "id" | "pageSlugs">) {
  return values.pageSlugs.map((pageSlug) => ({
    faqId: values.id!,
    pageSlug,
  }));
}

async function replaceDraftPlacements(
  database: FaqsInsertClient & FaqsDeleteClient,
  values: FaqDraftValues,
) {
  await database.delete(faqPagePlacements).where(eq(faqPagePlacements.faqId, values.id!));

  const placementRows = getPlacementRows(values);

  if (placementRows.length > 0) {
    await database
      .insert(faqPagePlacements)
      .values(placementRows)
      .onConflictDoNothing();
  }
}

async function replacePublishedPlacements(
  database: FaqsInsertClient & FaqsDeleteClient,
  values: FaqDraftValues,
) {
  await database
    .delete(publishedFaqPagePlacements)
    .where(eq(publishedFaqPagePlacements.faqId, values.id!));

  const placementRows = getPlacementRows(values);

  if (placementRows.length > 0) {
    await database
      .insert(publishedFaqPagePlacements)
      .values(placementRows)
      .onConflictDoNothing();
  }
}

async function markPublishedPageSnapshots(
  database: FaqsInsertClient,
  pageSlugs: readonly FaqPageSlug[],
  actorUserId: string,
  updatedAt: Date,
) {
  const snapshotRows = normalizePageSlugs(pageSlugs).map((pageSlug) => ({
    pageSlug,
    publishedByUserId: actorUserId,
    updatedAt,
  }));

  if (snapshotRows.length === 0) {
    return;
  }

  await database
    .insert(publishedFaqPageSnapshots)
    .values(snapshotRows)
    .onConflictDoUpdate({
      target: publishedFaqPageSnapshots.pageSlug,
      set: {
        publishedByUserId: actorUserId,
        updatedAt,
      },
    });
}

function selectDraftFaqRows(dbClient: FaqsSelectClient, id: string) {
  return dbClient
    .select({
      id: faqs.id,
      question: faqs.question,
      answer: faqs.answer,
      visibility: faqs.visibility,
      displayOrder: faqs.displayOrder,
      updatedByUserId: faqs.updatedByUserId,
      publishedByUserId: faqs.publishedByUserId,
      createdAt: faqs.createdAt,
      updatedAt: faqs.updatedAt,
      publishedAt: faqs.publishedAt,
      updatedByEmail: updatedByUser.email,
      updatedByName: updatedByUser.name,
      publishedByEmail: publishedByUser.email,
      publishedByName: publishedByUser.name,
      pageSlug: faqPagePlacements.pageSlug,
    })
    .from(faqs)
    .leftJoin(updatedByUser, eq(faqs.updatedByUserId, updatedByUser.id))
    .leftJoin(publishedByUser, eq(faqs.publishedByUserId, publishedByUser.id))
    .leftJoin(faqPagePlacements, eq(faqs.id, faqPagePlacements.faqId))
    .where(eq(faqs.id, id))
    .orderBy(asc(faqPagePlacements.pageSlug));
}

function selectPublishedFaqRows(dbClient: FaqsSelectClient, id: string) {
  return dbClient
    .select({
      id: publishedFaqs.id,
      question: publishedFaqs.question,
      answer: publishedFaqs.answer,
      visibility: publishedFaqs.visibility,
      displayOrder: publishedFaqs.displayOrder,
      publishedByUserId: publishedFaqs.publishedByUserId,
      createdAt: publishedFaqs.createdAt,
      updatedAt: publishedFaqs.updatedAt,
      publishedAt: publishedFaqs.publishedAt,
      pageSlug: publishedFaqPagePlacements.pageSlug,
    })
    .from(publishedFaqs)
    .leftJoin(
      publishedFaqPagePlacements,
      eq(publishedFaqs.id, publishedFaqPagePlacements.faqId),
    )
    .where(eq(publishedFaqs.id, id))
    .orderBy(asc(publishedFaqPagePlacements.pageSlug));
}

function toRevisionSnapshot(
  rows: FaqDraftJoinRow[] | PublishedFaqJoinRow[],
): FaqRevisionSnapshot {
  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    question: row.question,
    answer: row.answer,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    pageSlugs: pageSlugsFromRows(rows),
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toDraftValuesRevisionSnapshot(
  values: FaqDraftValues,
  updatedAt: Date,
  publishedAt?: Date | null,
): FaqRevisionSnapshotPayload {
  const snapshot: FaqRevisionSnapshotPayload = {
    id: values.id!,
    question: values.question,
    answer: values.answer,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    pageSlugs: values.pageSlugs,
    updatedAt: updatedAt.toISOString(),
  };

  if (publishedAt) {
    snapshot.publishedAt = publishedAt.toISOString();
  }

  return snapshot;
}

function toPublishedValuesRevisionSnapshot(
  values: ReturnType<typeof getPublishedWriteValues>,
  pageSlugs: FaqPageSlug[],
): FaqRevisionSnapshotPayload {
  return {
    id: values.id,
    question: values.question,
    answer: values.answer,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    pageSlugs,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt.toISOString(),
  };
}

async function recordFaqRevision(
  database: FaqsInsertClient,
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
  blockers: FaqPublishBlocker[],
  fieldErrors: FaqFieldErrors,
  field: keyof FaqFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  fieldErrors[field] = message;
  blockers.push({
    id: `faq-${draftId}-${field}`,
    field,
    label,
    message,
    level: "blocker",
    targetId: `#faq-${draftId}-${field}`,
  });
}

function validateFaqDraft(
  draft: FaqDraftValues,
):
  | { success: true }
  | {
      success: false;
      blockers: FaqPublishBlocker[];
      fieldErrors: FaqFieldErrors;
    } {
  const blockers: FaqPublishBlocker[] = [];
  const fieldErrors: FaqFieldErrors = {};
  const id = draft.id ?? "unknown";

  if (!draft.question.trim()) {
    addBlocker(
      blockers,
      fieldErrors,
      "question",
      "Cau hoi",
      "Cau hoi FAQ la bat buoc.",
      id,
    );
  }

  if (!draft.answer.trim()) {
    addBlocker(
      blockers,
      fieldErrors,
      "answer",
      "Cau tra loi",
      "Cau tra loi FAQ la bat buoc.",
      id,
    );
  }

  if (draft.pageSlugs.length === 0) {
    addBlocker(
      blockers,
      fieldErrors,
      "pageSlugs",
      "Trang hien thi",
      "Chon it nhat mot trang hien thi FAQ.",
      id,
    );
  }

  if (!Number.isInteger(draft.displayOrder) || draft.displayOrder < 0) {
    addBlocker(
      blockers,
      fieldErrors,
      "displayOrder",
      "Thu tu",
      "Thu tu hien thi phai la so nguyen khong am.",
      id,
    );
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  return { success: true };
}

function toPublicFaq(values: FaqDraftValues): PublicFaq | null {
  if (values.visibility !== "visible") {
    return null;
  }

  return {
    question: values.question,
    answer: values.answer,
  };
}

function getMissingDraft(input: PublishFaqInput): FaqDraftValues {
  return {
    id: input.id,
    question: "",
    answer: "",
    visibility: "draft",
    displayOrder: 0,
    pageSlugs: [],
  };
}

function toListLikeItem(values: FaqDraftValues, updatedAt: Date): FaqListItem {
  const status = getFaqVisibilityPresentation(values.visibility);

  return {
    ...values,
    id: values.id!,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    pageSummary: values.pageSlugs.length > 0
      ? values.pageSlugs.join(", ")
      : "Chua chon trang",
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

export async function saveFaqDraft(
  input: SaveFaqDraftInput,
  options: FaqsServiceOptions,
): Promise<SaveFaqDraftResult> {
  const id = input.id ?? randomUUID();
  const values = toDraftValues(input, id);
  const validation = validateFaqDraft(values);

  if (!validation.success) {
    return {
      success: false,
      values,
      fieldErrors: validation.fieldErrors,
      formError: publishBlockedMessage,
    };
  }

  const persistDraft = async (
    database: FaqsWriteClient,
  ): Promise<SaveFaqDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingRows = input.id
      ? ((await selectDraftFaqRows(database, input.id)) as FaqDraftJoinRow[])
      : [];

    if (input.id && existingRows.length === 0) {
      return {
        success: false,
        values,
        formError: "Khong tim thay FAQ.",
      };
    }

    const previousSnapshot = toRevisionSnapshot(existingRows);
    const insertValues = draftValuesToInsert(values, options.actorUserId, updatedAt);

    await database
      .insert(faqs)
      .values(insertValues)
      .onConflictDoUpdate({
        target: faqs.id,
        set: getDraftConflictSet(insertValues),
      });

    await replaceDraftPlacements(database, values);

    await recordFaqRevision(
      database,
      {
        entityType: "faq",
        entityId: id,
        entityLabel: getEntityLabel(values),
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toDraftValuesRevisionSnapshot(
          values,
          updatedAt,
          existingRows[0]?.publishedAt,
        ),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      item: toListLikeItem(values, updatedAt),
      message: "Ban nhap FAQ da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withFaqWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishFaq(
  input: PublishFaqInput,
  options: FaqsServiceOptions,
): Promise<PublishFaqResult> {
  let lastDraft: FaqDraftValues | null = null;

  const publishDraft = async (
    database: FaqsWriteClient,
  ): Promise<PublishFaqResult> => {
    const rows = (await selectDraftFaqRows(database, input.id)) as FaqDraftJoinRow[];
    const draft = rowsToDraftValues(rows);

    if (!draft) {
      return {
        success: false,
        draft: getMissingDraft(input),
        formError: "Khong tim thay FAQ.",
      };
    }

    lastDraft = draft;
    const validation = validateFaqDraft(draft);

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
    const previousPublishedRows = (await selectPublishedFaqRows(
      database,
      draft.id!,
    )) as PublishedFaqJoinRow[];

    await database
      .insert(publishedFaqs)
      .values(values)
      .onConflictDoUpdate({
        target: publishedFaqs.id,
        set: getPublishedConflictSet(values),
      });

    await replacePublishedPlacements(database, draft);
    await markPublishedPageSnapshots(
      database,
      [...pageSlugsFromRows(previousPublishedRows), ...draft.pageSlugs],
      options.actorUserId,
      publishedAt,
    );

    await database
      .update(faqs)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(faqs.id, draft.id!))
      .returning({ id: faqs.id });

    await recordFaqRevision(
      database,
      {
        entityType: "faq",
        entityId: draft.id!,
        entityLabel: getEntityLabel(draft),
        changeType: "published",
        actorUserId: options.actorUserId,
        previousSnapshot: toRevisionSnapshot(previousPublishedRows),
        newSnapshot: toPublishedValuesRevisionSnapshot(values, draft.pageSlugs),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      draft,
      publishedItems: [toPublicFaq(draft)].filter((item): item is PublicFaq =>
        Boolean(item),
      ),
      message: "FAQ cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withFaqWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingDraft(input),
      formError: publishFailureMessage,
      retryable: true,
    };
  }
}

export async function hideFaq(
  input: HideFaqInput,
  options: FaqsServiceOptions,
): Promise<HideFaqResult> {
  const hideDraft = async (
    database: FaqsWriteClient,
  ): Promise<HideFaqResult> => {
    const rows = (await selectDraftFaqRows(database, input.id)) as FaqDraftJoinRow[];
    const draft = rowsToDraftValues(rows);

    if (!draft) {
      return {
        success: false,
        formError: "Khong tim thay FAQ.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const previousPublishedRows = (await selectPublishedFaqRows(
      database,
      input.id,
    )) as PublishedFaqJoinRow[];
    const previousSnapshot =
      toRevisionSnapshot(previousPublishedRows) ?? toRevisionSnapshot(rows);
    const hiddenValues = {
      ...draft,
      visibility: "hidden" as const,
    };

    const updatedRows = (await database
      .update(faqs)
      .set({
        visibility: "hidden",
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(faqs.id, input.id))
      .returning({ id: faqs.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        values: hiddenValues,
        formError: "Khong tim thay FAQ.",
      };
    }

    if (previousPublishedRows.length > 0) {
      await database
        .update(publishedFaqs)
        .set({
          visibility: "hidden",
          updatedAt,
        })
        .where(eq(publishedFaqs.id, input.id))
        .returning({ id: publishedFaqs.id });

      await markPublishedPageSnapshots(
        database,
        pageSlugsFromRows(previousPublishedRows),
        options.actorUserId,
        updatedAt,
      );
    }

    await recordFaqRevision(
      database,
      {
        entityType: "faq",
        entityId: input.id,
        entityLabel: getEntityLabel(hiddenValues),
        changeType: "hidden",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toDraftValuesRevisionSnapshot(
          hiddenValues,
          updatedAt,
          rows[0]?.publishedAt ?? previousPublishedRows[0]?.publishedAt,
        ),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values: hiddenValues,
      message: "FAQ da duoc an khoi public pages.",
    };
  };

  try {
    if (options.dbClient) {
      return await hideDraft(options.dbClient);
    }

    return await withFaqWrite(hideDraft);
  } catch {
    return {
      success: false,
      formError: hideFailureMessage,
      retryable: true,
    };
  }
}
