import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { leadNotes, leads, leadStatusHistory } from "@db/schema/leads";
import {
  LEAD_STATUSES,
  type LeadDetail,
  type LeadDetailNote,
  type LeadDetailRow,
  type LeadFilterOptions,
  type LeadListFilters,
  type LeadListItem,
  type LeadListPage,
  type LeadListRow,
  type LeadStatus,
  type LeadStatusFilter,
  type LeadStatusPresentation,
  type LeadStatusReadValue,
  type LeadStatusHistoryEntry,
  type LeadSubmittedPayloadEntry,
} from "./leads.types";

type LeadSelectClient = Pick<typeof db, "select">;
type LeadFilterOptionClient = Pick<typeof db, "selectDistinct">;

type LeadNoteRow = {
  id: string;
  body: string;
  createdByUserId: string | null;
  authorName: string | null;
  authorEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type LeadStatusHistoryRow = {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  createdByUserId: string | null;
  authorName: string | null;
  authorEmail: string | null;
  createdAt: Date;
};

export const FOLLOW_UP_LEAD_STATUSES = [
  "new",
  "contacted",
  "consulting",
] as const satisfies readonly LeadStatus[];

const LEAD_TIME_ZONE = "Asia/Ho_Chi_Minh";
const VIETNAM_UTC_OFFSET_HOURS = 7;
const dateFilterPattern = /^(\d{4})-(\d{2})-(\d{2})$/;

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: LEAD_TIME_ZONE,
});

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeReadStatus(value: string): LeadStatusReadValue {
  return (LEAD_STATUSES as readonly string[]).includes(value)
    ? (value as LeadStatus)
    : "unsupported";
}

function normalizeNullableStatus(
  value: string | null | undefined,
): LeadStatusReadValue | null {
  if (!value) {
    return null;
  }

  return normalizeReadStatus(value);
}

function normalizePage(value: number | null | undefined) {
  return Number.isFinite(value) ? Math.max(1, Math.trunc(value ?? 1)) : 1;
}

function normalizeLimit(value: number | null | undefined) {
  return Number.isFinite(value)
    ? Math.min(5000, Math.max(1, Math.trunc(value ?? 25)))
    : 25;
}

function getDateParts(value: string) {
  const match = dateFilterPattern.exec(value);

  if (!match) {
    return null;
  }

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
    ? { year, month, day }
    : null;
}

export function getLeadDateFilter(value: string | null | undefined) {
  const normalized = normalizeOptionalText(value);

  return getDateParts(normalized) ? normalized : "";
}

function normalizeDateStart(value: string | null | undefined) {
  const normalized = getLeadDateFilter(value);
  const dateParts = getDateParts(normalized);

  if (!dateParts) {
    return null;
  }

  return new Date(
    Date.UTC(
      dateParts.year,
      dateParts.month - 1,
      dateParts.day,
      -VIETNAM_UTC_OFFSET_HOURS,
      0,
      0,
      0,
    ),
  );
}

function normalizeDateEnd(value: string | null | undefined) {
  const normalized = getLeadDateFilter(value);
  const dateParts = getDateParts(normalized);

  if (!dateParts) {
    return null;
  }

  return new Date(
    Date.UTC(
      dateParts.year,
      dateParts.month - 1,
      dateParts.day,
      23 - VIETNAM_UTC_OFFSET_HOURS,
      59,
      59,
      999,
    ),
  );
}

export function escapeLeadSearchPattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function getLeadStatusFilter(value: string | null): LeadStatusFilter {
  if (!value || value === "all") {
    return "all";
  }

  return (LEAD_STATUSES as readonly string[]).includes(value)
    ? (value as LeadStatus)
    : "all";
}

export function getLeadQueueFilter(value: string | null) {
  return value === "follow-up" ? FOLLOW_UP_LEAD_STATUSES : null;
}

export function getLeadStatusPresentation(
  status: string,
): LeadStatusPresentation {
  switch (status) {
    case "contacted":
      return { label: "Đã liên hệ", variant: "warning" };
    case "consulting":
      return { label: "Đang tư vấn", variant: "info" };
    case "won":
      return { label: "Đã chốt", variant: "success" };
    case "unqualified":
      return { label: "Không phù hợp", variant: "neutral" };
    case "new":
      return { label: "Mới", variant: "info" };
    default:
      return {
        label: "Trạng thái không hỗ trợ",
        variant: "danger",
        unsupported: true,
      };
  }
}

function formatPayloadValue(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value, null, 2) ?? String(value);
}

function isPayloadRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toSubmittedPayloadEntries(
  payload: unknown,
): LeadSubmittedPayloadEntry[] {
  if (payload == null) {
    return [];
  }

  const entries = isPayloadRecord(payload)
    ? Object.entries(payload)
    : [["payload", payload] as const];

  return entries.map(([key, value]) => ({
    key,
    label: key,
    value: formatPayloadValue(value),
  }));
}

function getAuthorLabel(row: { authorName: string | null; authorEmail: string | null }) {
  return normalizeOptionalText(row.authorName) || normalizeOptionalText(row.authorEmail) || "Không rõ";
}

function toLeadDetailNote(row: LeadNoteRow): LeadDetailNote {
  const wasEdited = row.updatedAt.getTime() !== row.createdAt.getTime();

  return {
    id: row.id,
    body: normalizeOptionalText(row.body),
    authorLabel: getAuthorLabel(row),
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    createdAtLabel: dateTimeFormatter.format(row.createdAt),
    updatedAt: row.updatedAt,
    updatedAtLabel: dateTimeFormatter.format(row.updatedAt),
    wasEdited,
  };
}

function toLeadStatusHistoryEntry(
  row: LeadStatusHistoryRow,
): LeadStatusHistoryEntry {
  const previousStatus = normalizeNullableStatus(row.previousStatus);
  const newStatus = normalizeReadStatus(row.newStatus);

  return {
    id: row.id,
    previousStatus,
    previousStatusLabel: previousStatus
      ? getLeadStatusPresentation(previousStatus).label
      : "Chưa có",
    newStatus,
    newStatusLabel: getLeadStatusPresentation(newStatus).label,
    authorLabel: getAuthorLabel(row),
    createdAt: row.createdAt,
    createdAtLabel: dateTimeFormatter.format(row.createdAt),
  };
}

function toLeadDetail(
  row: LeadDetailRow,
  noteRows: LeadNoteRow[],
  statusHistoryRows: LeadStatusHistoryRow[],
): LeadDetail {
  const status = normalizeReadStatus(row.status);
  const presentation = getLeadStatusPresentation(status);

  return {
    id: row.id,
    fullName: normalizeOptionalText(row.fullName),
    phone: normalizeOptionalText(row.phone),
    email: normalizeOptionalText(row.email) || null,
    source: normalizeOptionalText(row.source),
    status,
    statusLabel: presentation.label,
    statusVariant: presentation.variant,
    field: normalizeOptionalText(row.field),
    budget: normalizeOptionalText(row.budget),
    createdAt: row.createdAt,
    createdAtLabel: dateTimeFormatter.format(row.createdAt),
    updatedAt: row.updatedAt,
    updatedAtLabel: dateTimeFormatter.format(row.updatedAt),
    submittedPayloadEntries: toSubmittedPayloadEntries(row.submittedPayload),
    notes: noteRows.map(toLeadDetailNote),
    statusHistory: statusHistoryRows.map(toLeadStatusHistoryEntry),
  };
}

function toLeadListItem(row: LeadListRow): LeadListItem {
  const status = normalizeReadStatus(row.status);
  const presentation = getLeadStatusPresentation(status);

  return {
    id: row.id,
    fullName: normalizeOptionalText(row.fullName),
    phone: normalizeOptionalText(row.phone),
    email: normalizeOptionalText(row.email) || null,
    source: normalizeOptionalText(row.source),
    status,
    statusLabel: presentation.label,
    statusVariant: presentation.variant,
    field: normalizeOptionalText(row.field),
    budget: normalizeOptionalText(row.budget),
    createdAt: row.createdAt,
    createdAtLabel: dateTimeFormatter.format(row.createdAt),
    detailHref: `/admin/leads/${encodeURIComponent(row.id)}`,
  };
}

function selectLeadListRows(dbClient: LeadSelectClient) {
  return dbClient
    .select({
      id: leads.id,
      fullName: leads.fullName,
      phone: leads.phone,
      email: leads.email,
      source: leads.source,
      status: leads.status,
      field: leads.field,
      budget: leads.budget,
      createdAt: leads.createdAt,
      updatedAt: leads.updatedAt,
    })
    .from(leads);
}

function selectLeadDetailRows(dbClient: LeadSelectClient) {
  return dbClient
    .select({
      id: leads.id,
      fullName: leads.fullName,
      phone: leads.phone,
      email: leads.email,
      source: leads.source,
      status: leads.status,
      field: leads.field,
      budget: leads.budget,
      submittedPayload: leads.submittedPayload,
      createdAt: leads.createdAt,
      updatedAt: leads.updatedAt,
    })
    .from(leads);
}

async function selectLeadNotes(dbClient: LeadSelectClient, leadId: string) {
  return (await dbClient
    .select({
      id: leadNotes.id,
      body: leadNotes.body,
      createdByUserId: leadNotes.createdByUserId,
      authorName: user.name,
      authorEmail: user.email,
      createdAt: leadNotes.createdAt,
      updatedAt: leadNotes.updatedAt,
    })
    .from(leadNotes)
    .leftJoin(user, eq(leadNotes.createdByUserId, user.id))
    .where(eq(leadNotes.leadId, leadId))
    .orderBy(asc(leadNotes.createdAt), asc(leadNotes.id))) as LeadNoteRow[];
}

async function selectLeadStatusHistory(dbClient: LeadSelectClient, leadId: string) {
  return (await dbClient
    .select({
      id: leadStatusHistory.id,
      previousStatus: leadStatusHistory.previousStatus,
      newStatus: leadStatusHistory.newStatus,
      createdByUserId: leadStatusHistory.createdByUserId,
      authorName: user.name,
      authorEmail: user.email,
      createdAt: leadStatusHistory.createdAt,
    })
    .from(leadStatusHistory)
    .leftJoin(user, eq(leadStatusHistory.createdByUserId, user.id))
    .where(eq(leadStatusHistory.leadId, leadId))
    .orderBy(
      asc(leadStatusHistory.createdAt),
      asc(leadStatusHistory.id),
    )) as LeadStatusHistoryRow[];
}

function selectLeadCountRows(dbClient: LeadSelectClient) {
  return dbClient
    .select({
      value: count(),
    })
    .from(leads);
}

function getLeadListConditions({
  status,
  queue,
  source,
  field,
  budget,
  createdFrom,
  createdTo,
  search,
}: LeadListFilters) {
  const conditions: SQL<unknown>[] = [];
  const filter = status ?? "all";
  const queueStatuses = filter === "all" ? getLeadQueueFilter(queue ?? null) : null;
  const normalizedSource = normalizeOptionalText(source);
  const normalizedField = normalizeOptionalText(field);
  const normalizedBudget = normalizeOptionalText(budget);
  const normalizedSearch = normalizeOptionalText(search);
  const fromDate = normalizeDateStart(createdFrom);
  const toDate = normalizeDateEnd(createdTo);

  if (filter !== "all") {
    conditions.push(eq(leads.status, filter));
  } else if (queueStatuses) {
    conditions.push(inArray(leads.status, [...queueStatuses]));
  }

  if (normalizedSource) {
    conditions.push(eq(leads.source, normalizedSource));
  }

  if (normalizedField) {
    conditions.push(eq(leads.field, normalizedField));
  }

  if (normalizedBudget) {
    conditions.push(eq(leads.budget, normalizedBudget));
  }

  if (fromDate) {
    conditions.push(gte(leads.createdAt, fromDate));
  }

  if (toDate) {
    conditions.push(lte(leads.createdAt, toDate));
  }

  if (normalizedSearch) {
    const searchPattern = `%${escapeLeadSearchPattern(normalizedSearch)}%`;
    const searchCondition = or(
      ilike(leads.fullName, searchPattern),
      ilike(leads.phone, searchPattern),
      ilike(leads.email, searchPattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return conditions;
}

const leadStatusOrder = sql`
  case ${leads.status}
    when 'new' then 0
    when 'contacted' then 1
    when 'consulting' then 2
    when 'won' then 3
    when 'unqualified' then 4
    else 5
  end
`;

export async function getLeadAdminListPage({
  status = "all",
  queue,
  source,
  field,
  budget,
  createdFrom,
  createdTo,
  search,
  limit = 25,
  page = 1,
  dbClient = db,
}: LeadListFilters & { dbClient?: LeadSelectClient } = {}): Promise<LeadListPage> {
  const currentPage = normalizePage(page);
  const pageSize = normalizeLimit(limit);
  const offset = (currentPage - 1) * pageSize;
  const conditions = getLeadListConditions({
    status,
    queue,
    source,
    field,
    budget,
    createdFrom,
    createdTo,
    search,
  });
  const order = [leadStatusOrder, desc(leads.createdAt), leads.id];
  const baseQuery = selectLeadListRows(dbClient);
  const rows = (conditions.length > 0
    ? await baseQuery
        .where(and(...conditions)!)
        .orderBy(...order)
        .limit(pageSize + 1)
        .offset(offset)
    : await baseQuery
        .orderBy(...order)
        .limit(pageSize + 1)
        .offset(offset)) as LeadListRow[];

  if (rows.length === 0 && currentPage > 1) {
    return getLeadAdminListPage({
      status,
      queue,
      source,
      field,
      budget,
      createdFrom,
      createdTo,
      search,
      limit: pageSize,
      page: 1,
      dbClient,
    });
  }

  const countRows = (conditions.length > 0
    ? await selectLeadCountRows(dbClient)
        .where(and(...conditions)!)
        .limit(1)
        .offset(0)
    : await selectLeadCountRows(dbClient).limit(1).offset(0)) as {
    value: number | string | bigint;
  }[];
  const parsedCount = Number(countRows[0]?.value);
  const totalCount = Number.isFinite(parsedCount)
    ? parsedCount
    : rows.slice(0, pageSize).length;

  return {
    items: rows.slice(0, pageSize).map(toLeadListItem),
    page: currentPage,
    pageSize,
    totalCount,
    hasPreviousPage: currentPage > 1,
    hasNextPage: rows.length > pageSize,
  };
}

export async function getLeadAdminDetailById({
  id,
  dbClient = db,
}: {
  id: string | null | undefined;
  dbClient?: LeadSelectClient;
}): Promise<LeadDetail | null> {
  const normalizedId = normalizeOptionalText(id);

  if (!normalizedId) {
    return null;
  }

  const rows = (await selectLeadDetailRows(dbClient)
    .where(eq(leads.id, normalizedId))
    .limit(1)) as LeadDetailRow[];
  const lead = rows[0];

  if (!lead) {
    return null;
  }

  const [noteRows, statusHistoryRows] = await Promise.all([
    selectLeadNotes(dbClient, normalizedId),
    selectLeadStatusHistory(dbClient, normalizedId),
  ]);

  return toLeadDetail(lead, noteRows, statusHistoryRows);
}

function uniqueSorted(values: Array<string | null>) {
  return Array.from(
    new Set(values.map((value) => normalizeOptionalText(value)).filter(Boolean)),
  ).sort((left, right) => left.localeCompare(right, "vi-VN"));
}

export async function getLeadFilterOptions({
  dbClient = db,
}: { dbClient?: LeadFilterOptionClient } = {}): Promise<LeadFilterOptions> {
  const [sourceRows, fieldRows, budgetRows] = (await Promise.all([
    dbClient
      .selectDistinct({ value: leads.source })
      .from(leads)
      .orderBy(leads.source),
    dbClient
      .selectDistinct({ value: leads.field })
      .from(leads)
      .orderBy(leads.field),
    dbClient
      .selectDistinct({ value: leads.budget })
      .from(leads)
      .orderBy(leads.budget),
  ])) as Array<Array<{ value: string | null }>>;

  return {
    sources: uniqueSorted(sourceRows.map((row) => row.value)),
    fields: uniqueSorted(fieldRows.map((row) => row.value)),
    budgets: uniqueSorted(budgetRows.map((row) => row.value)),
  };
}
