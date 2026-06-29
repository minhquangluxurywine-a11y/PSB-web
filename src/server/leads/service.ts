import { createHash, randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { db } from "@db/client";
import { leads, leadNotes, leadStatusHistory } from "@db/schema/leads";
import type { AdminRole } from "@server/auth/roles";
import { getPublishedFreeResourceLeadTarget } from "@server/free-resources/public";
import {
  type CreateFreeResourceLeadResult,
  type FreeResourceLeadValues,
  LEAD_STATUSES,
  type LeadNoteValues,
  type LeadStatus,
  type SaveLeadNoteResult,
  type UpdateLeadStatusResult,
} from "./leads.types";
import { getLeadStatusPresentation } from "./queries";
import type {
  CreateLeadNoteInput,
  FreeResourceLeadSubmissionInput,
  LeadStatusUpdateInput,
  UpdateLeadNoteInput,
} from "./schemas";

type FreeResourceLeadWriteClient = Pick<typeof db, "select" | "insert">;
type LeadStatusWriteClient = Pick<typeof db, "select" | "update" | "insert">;
type LeadStatusTransactionClient = LeadStatusWriteClient & Pick<typeof db, "transaction">;
type LeadNoteWriteClient = Pick<typeof db, "select" | "update" | "insert">;
type LeadNoteTransactionClient = LeadNoteWriteClient & Pick<typeof db, "transaction">;

interface UpdateLeadStatusOptions {
  actorUserId: string;
  now?: Date;
  dbClient?: LeadStatusTransactionClient;
}

interface CreateLeadNoteOptions {
  actorUserId: string;
  now?: Date;
  dbClient?: LeadNoteTransactionClient;
}

interface UpdateLeadNoteOptions {
  actorUserId: string;
  actorRole: AdminRole;
  now?: Date;
  dbClient?: LeadNoteTransactionClient;
}

interface CreateFreeResourceLeadOptions {
  now?: Date;
  dbClient?: FreeResourceLeadWriteClient;
}

type LeadStatusRow = {
  id: string;
  status: string;
};

type LeadNoteRow = {
  id: string;
  leadId: string;
  createdByUserId: string | null;
  createdAt: Date;
};

const missingLeadMessage = "Không tìm thấy lead cần cập nhật.";
const missingLeadNoteMessage = "Không tìm thấy lead cần ghi chú.";
const missingNoteMessage = "Không tìm thấy ghi chú cần cập nhật.";
const emptyNoteMessage = "Nhập nội dung ghi chú.";
const maxNoteBodyLength = 4000;
const tooLongNoteMessage = `Ghi chú không được vượt quá ${maxNoteBodyLength} ký tự.`;
const createNoteSuccessMessage = "Đã thêm ghi chú cho lead.";
const updateNoteSuccessMessage = "Đã cập nhật ghi chú lead.";
const updateNotePermissionMessage = "Không có quyền sửa ghi chú lead.";
const retryableNoteMessage =
  "Không thể lưu ghi chú lead lúc này. Vui lòng thử lại.";
const invalidPersistedStatusMessage =
  "Trạng thái hiện tại của lead không hợp lệ. Vui lòng kiểm tra dữ liệu trước khi cập nhật.";
const retryableStatusMessage =
  "Không thể cập nhật trạng thái lead lúc này. Vui lòng thử lại.";
const staleStatusMessage =
  "Trạng thái lead đã thay đổi. Vui lòng kiểm tra lại trước khi cập nhật.";

const missingFreeResourceMessage = "Tai lieu nay hien khong kha dung.";
const retryableFreeResourceLeadMessage =
  "Chua the tao lead tai lieu luc nay. Vui long thu lai.";

function normalizeLeadText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function nullableLeadText(value: string) {
  const normalized = normalizeLeadText(value);

  return normalized || null;
}

function getFreeResourceLeadValues(
  input: FreeResourceLeadSubmissionInput,
): FreeResourceLeadValues {
  return {
    resourceId: normalizeLeadText(input.resourceId),
    fullName: normalizeLeadText(input.fullName),
    phone: normalizeLeadText(input.phone),
    email: normalizeLeadText(input.email),
    field: normalizeLeadText(input.field),
    budget: normalizeLeadText(input.budget),
    goal: normalizeLeadText(input.goal),
  };
}

function getFreeResourceLeadSource(resourceId: string) {
  return `free-resource:${resourceId}`;
}

function getFreeResourceLeadId(resourceId: string, submissionKey: string) {
  const normalizedKey = normalizeLeadText(submissionKey);

  if (!normalizedKey) {
    return randomUUID();
  }

  const digest = createHash("sha256")
    .update(`${resourceId}:${normalizedKey}`)
    .digest("hex")
    .slice(0, 32);

  return `free-resource-lead-${digest}`;
}

function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

function getStatusLabel(status: LeadStatus) {
  return getLeadStatusPresentation(status).label;
}

function getBaseResult(input: LeadStatusUpdateInput): Pick<
  UpdateLeadStatusResult,
  "leadId" | "status" | "statusLabel"
> {
  return {
    leadId: input.leadId,
    status: input.status,
    statusLabel: getStatusLabel(input.status),
  };
}

async function withLeadStatusTransaction<T>(
  operation: (database: LeadStatusWriteClient) => Promise<T>,
  dbClient?: LeadStatusTransactionClient,
) {
  const transactionClient = dbClient ?? db;

  return transactionClient.transaction(async (tx) =>
    operation(tx as LeadStatusWriteClient),
  );
}

async function withLeadNoteTransaction<T>(
  operation: (database: LeadNoteWriteClient) => Promise<T>,
  dbClient?: LeadNoteTransactionClient,
) {
  const transactionClient = dbClient ?? db;

  return transactionClient.transaction(async (tx) =>
    operation(tx as LeadNoteWriteClient),
  );
}

async function getLeadStatusRow(
  database: LeadStatusWriteClient,
  leadId: string,
): Promise<LeadStatusRow | null> {
  const rows = (await database
    .select({
      id: leads.id,
      status: leads.status,
    })
    .from(leads)
    .where(eq(leads.id, leadId))
    .limit(1)) as LeadStatusRow[];

  return rows[0] ?? null;
}

async function getLeadExists(
  database: LeadNoteWriteClient,
  leadId: string,
): Promise<boolean> {
  const rows = (await database
    .select({
      id: leads.id,
    })
    .from(leads)
    .where(eq(leads.id, leadId))
    .limit(1)) as Array<{ id: string }>;

  return rows.length > 0;
}

async function getLeadNoteRow(
  database: LeadNoteWriteClient,
  noteId: string,
): Promise<LeadNoteRow | null> {
  const rows = (await database
    .select({
      id: leadNotes.id,
      leadId: leadNotes.leadId,
      createdByUserId: leadNotes.createdByUserId,
      createdAt: leadNotes.createdAt,
    })
    .from(leadNotes)
    .where(eq(leadNotes.id, noteId))
    .limit(1)) as LeadNoteRow[];

  return rows[0] ?? null;
}

function getLeadNoteValues(
  input: CreateLeadNoteInput | UpdateLeadNoteInput,
): LeadNoteValues {
  return "noteId" in input
    ? { leadId: input.leadId, noteId: input.noteId, body: input.body }
    : { leadId: input.leadId, body: input.body };
}

function getBlankNoteResult(
  input: CreateLeadNoteInput | UpdateLeadNoteInput,
): SaveLeadNoteResult {
  return {
    success: false,
    values: getLeadNoteValues(input),
    fieldErrors: {
      body: emptyNoteMessage,
    },
  };
}

function getTooLongNoteResult(
  input: CreateLeadNoteInput | UpdateLeadNoteInput,
): SaveLeadNoteResult {
  return {
    success: false,
    values: getLeadNoteValues(input),
    fieldErrors: {
      body: tooLongNoteMessage,
    },
  };
}

function canUpdateLeadNote({
  actorRole,
  actorUserId,
  note,
}: {
  actorRole: AdminRole;
  actorUserId: string;
  note: LeadNoteRow;
}) {
  return (
    actorRole === "admin" ||
    (actorRole === "sales" && note.createdByUserId === actorUserId)
  );
}

export async function createFreeResourceLead(
  input: FreeResourceLeadSubmissionInput,
  options: CreateFreeResourceLeadOptions = {},
): Promise<CreateFreeResourceLeadResult> {
  const values = getFreeResourceLeadValues(input);
  const database = options.dbClient ?? db;

  try {
    if (normalizeLeadText(input.companyWebsite)) {
      return {
        success: false,
        values,
        resourceId: values.resourceId,
        formError: retryableFreeResourceLeadMessage,
        retryable: true,
      };
    }

    const resource = await getPublishedFreeResourceLeadTarget({
      id: values.resourceId,
      dbClient: database,
    });

    if (!resource) {
      return {
        success: false,
        values,
        resourceId: values.resourceId,
        formError: missingFreeResourceMessage,
      };
    }

    const now = options.now ?? new Date();
    const leadId = getFreeResourceLeadId(resource.id, input.leadSubmissionKey);
    const submittedPayload = {
      sourceType: "free_resource",
      freeResourceId: resource.id,
      freeResourceName: resource.name,
      freeResourceFileRef: resource.fileRef,
      leadFormSchema: resource.leadFormSchema,
      fullName: values.fullName,
      phone: values.phone,
      email: values.email || null,
      field: values.field || null,
      budget: values.budget || null,
      goal: values.goal || null,
    };
    const insertedRows = (await database
      .insert(leads)
      .values({
        id: leadId,
        fullName: values.fullName,
        phone: values.phone,
        email: nullableLeadText(values.email),
        source: getFreeResourceLeadSource(resource.id),
        field: nullableLeadText(values.field),
        budget: nullableLeadText(values.budget),
        submittedPayload,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: leads.id })
      .returning({ id: leads.id })) as Array<{ id: string }>;

    if (insertedRows.length === 0) {
      const isDuplicateSubmission = Boolean(normalizeLeadText(input.leadSubmissionKey));

      if (!isDuplicateSubmission) {
        return {
          success: false,
          values,
          resourceId: values.resourceId,
          formError: retryableFreeResourceLeadMessage,
          retryable: true,
        };
      }
    }

    return {
      success: true,
      values,
      resourceId: resource.id,
      resourceName: resource.name,
      downloadUrl: resource.fileRef,
      message: "Lead da duoc tao. Ban co the tai tai lieu.",
    };
  } catch {
    return {
      success: false,
      values,
      resourceId: values.resourceId,
      formError: retryableFreeResourceLeadMessage,
      retryable: true,
    };
  }
}

export async function createLeadNote(
  input: CreateLeadNoteInput,
  options: CreateLeadNoteOptions,
): Promise<SaveLeadNoteResult> {
  const values = getLeadNoteValues(input);
  const body = input.body.trim();

  if (!body) {
    return getBlankNoteResult(input);
  }

  if (body.length > maxNoteBodyLength) {
    return getTooLongNoteResult(input);
  }

  try {
    return await withLeadNoteTransaction(async (database) => {
      const leadExists = await getLeadExists(database, input.leadId);

      if (!leadExists) {
        return {
          success: false,
          values,
          formError: missingLeadNoteMessage,
        };
      }

      const now = options.now ?? new Date();
      const noteId = randomUUID();
      const insertedRows = (await database
        .insert(leadNotes)
        .values({
          id: noteId,
          leadId: input.leadId,
          body,
          createdByUserId: options.actorUserId,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: leadNotes.id })) as Array<{ id: string }>;

      if (insertedRows.length === 0) {
        return {
          success: false,
          values,
          formError: retryableNoteMessage,
          retryable: true,
        };
      }

      return {
        success: true,
        values,
        noteId: insertedRows[0]?.id ?? noteId,
        message: createNoteSuccessMessage,
      };
    }, options.dbClient);
  } catch {
    return {
      success: false,
      values,
      formError: retryableNoteMessage,
      retryable: true,
    };
  }
}

export async function updateLeadNote(
  input: UpdateLeadNoteInput,
  options: UpdateLeadNoteOptions,
): Promise<SaveLeadNoteResult> {
  const values = getLeadNoteValues(input);
  const body = input.body.trim();

  if (!body) {
    return getBlankNoteResult(input);
  }

  if (body.length > maxNoteBodyLength) {
    return getTooLongNoteResult(input);
  }

  try {
    return await withLeadNoteTransaction(async (database) => {
      const note = await getLeadNoteRow(database, input.noteId);

      if (!note || note.leadId !== input.leadId) {
        return {
          success: false,
          values,
          formError: missingNoteMessage,
        };
      }

      if (!canUpdateLeadNote({
        actorRole: options.actorRole,
        actorUserId: options.actorUserId,
        note,
      })) {
        return {
          success: false,
          values,
          formError: updateNotePermissionMessage,
        };
      }

      const updatedAt = options.now ?? new Date();
      const updatedRows = (await database
        .update(leadNotes)
        .set({
          body,
          updatedAt,
        })
        .where(and(eq(leadNotes.id, input.noteId), eq(leadNotes.leadId, input.leadId))!)
        .returning({ id: leadNotes.id })) as Array<{ id: string }>;

      if (updatedRows.length === 0) {
        return {
          success: false,
          values,
          formError: retryableNoteMessage,
          retryable: true,
        };
      }

      return {
        success: true,
        values,
        noteId: input.noteId,
        message: updateNoteSuccessMessage,
      };
    }, options.dbClient);
  } catch {
    return {
      success: false,
      values,
      formError: retryableNoteMessage,
      retryable: true,
    };
  }
}

export async function updateLeadStatus(
  input: LeadStatusUpdateInput,
  options: UpdateLeadStatusOptions,
): Promise<UpdateLeadStatusResult> {
  const baseResult = getBaseResult(input);

  try {
    return await withLeadStatusTransaction(async (database) => {
      const lead = await getLeadStatusRow(database, input.leadId);

      if (!lead) {
        return {
          ...baseResult,
          success: false,
          formError: missingLeadMessage,
        };
      }

      if (!isLeadStatus(lead.status)) {
        return {
          ...baseResult,
          success: false,
          formError: invalidPersistedStatusMessage,
        };
      }

      const previousStatus = lead.status;
      const previousStatusLabel = getStatusLabel(previousStatus);

      if (previousStatus !== input.previousStatus) {
        return {
          ...baseResult,
          success: false,
          previousStatus,
          previousStatusLabel,
          formError: staleStatusMessage,
          retryable: true,
        };
      }

      if (previousStatus === input.status) {
        return {
          ...baseResult,
          success: true,
          previousStatus,
          previousStatusLabel,
          changed: false,
          message: `Trạng thái lead đang là ${baseResult.statusLabel}.`,
        };
      }

      const updatedAt = options.now ?? new Date();
      const updatedRows = (await database
        .update(leads)
        .set({
          status: input.status,
          updatedAt,
        })
        .where(and(eq(leads.id, input.leadId), eq(leads.status, previousStatus))!)
        .returning({
          id: leads.id,
          status: leads.status,
        })) as LeadStatusRow[];

      if (updatedRows.length === 0) {
        return {
          ...baseResult,
          success: false,
          previousStatus,
          previousStatusLabel,
          formError: retryableStatusMessage,
          retryable: true,
        };
      }

      await database
        .insert(leadStatusHistory)
        .values({
          id: randomUUID(),
          leadId: input.leadId,
          previousStatus,
          newStatus: input.status,
          createdByUserId: options.actorUserId,
          createdAt: updatedAt,
        })
        .returning({ id: leadStatusHistory.id });

      return {
        ...baseResult,
        success: true,
        previousStatus,
        previousStatusLabel,
        changed: true,
        message: `Lead đã chuyển sang ${baseResult.statusLabel}.`,
      };
    }, options.dbClient);
  } catch {
    return {
      ...baseResult,
      success: false,
      formError: retryableStatusMessage,
      retryable: true,
    };
  }
}
