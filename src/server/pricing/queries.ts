import { and, asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import {
  comparisonRows as fallbackComparisonRows,
  packages as fallbackPackages,
  quickComparisonRows as fallbackQuickComparisonRows,
} from "@data/content";
import { db } from "@db/client";
import { user } from "@db/schema/auth";
import {
  comparisonTableRows,
  comparisonTables,
  servicePackages,
} from "@db/schema/pricing";
import {
  COMPARISON_TABLE_KEYS,
  SERVICE_PACKAGE_VISIBILITIES,
  type ComparisonPackageOption,
  type ComparisonTableAdminModel,
  type ComparisonTableConfigRow,
  type ComparisonTableDraftRow,
  type ComparisonTableKey,
  type ComparisonTableRowDraftValues,
  type ServicePackageDraftRow,
  type ServicePackageListItem,
  type ServicePackageStatusVariant,
  type ServicePackageVisibility,
} from "./pricing.types";
import { isComparisonTableKey, isServicePackageVisibility } from "./schemas";

type PricingSelectClient = Pick<typeof db, "select">;

interface ServicePackageListOptions {
  visibility?: ServicePackageVisibility | "all" | null;
  dbClient?: PricingSelectClient;
}

interface ServicePackageDetailOptions {
  id: string;
  dbClient?: PricingSelectClient;
}

interface ComparisonTableListOptions {
  tableKey?: ComparisonTableKey | null;
  dbClient?: PricingSelectClient;
}

type ServicePackageListRow = ServicePackageDraftRow & {
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
};

const updatedByUser = alias(user, "service_package_updated_by_user");
const publishedByUser = alias(user, "service_package_published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

const comparisonTableMeta = {
  full: {
    title: "Bang so sanh day du",
    label: "Bang so sanh day du",
    publicSurface: "/giai-phap#bang-gia",
  },
  quick: {
    title: "Bang so sanh nhanh",
    label: "Bang so sanh nhanh",
    publicSurface: "/website-mau",
  },
} as const satisfies Record<
  ComparisonTableKey,
  {
    title: string;
    label: string;
    publicSurface: string;
  }
>;

function getDateLabel(date: Date | null, fallback: string) {
  return date ? dateTimeFormatter.format(date) : fallback;
}

export function getDefaultServicePackageValues(): Omit<
  ServicePackageListItem,
  | "id"
  | "statusLabel"
  | "statusVariant"
  | "lifecycleLabel"
  | "lifecycleVariant"
  | "updatedAt"
  | "updatedAtLabel"
  | "updatedByUserId"
  | "updatedByEmail"
  | "updatedByName"
  | "publishedAt"
  | "publishedAtLabel"
  | "publishedByUserId"
  | "publishedByEmail"
  | "publishedByName"
> {
  return {
    name: "",
    price: "",
    audience: "",
    description: "",
    featuresText: "",
    features: [],
    isFeatured: false,
    ctaLabel: "Nhận tư vấn",
    ctaHref: "/lien-he",
    visibility: "draft",
    displayOrder: 0,
  };
}

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeFeatures(value: unknown) {
  return Array.isArray(value)
    ? value.flatMap((item) => {
        const normalized = typeof item === "string" ? item.trim() : "";

        return normalized ? [normalized] : [];
      })
    : [];
}

function normalizeStringRecord(value: unknown): Record<string, string> {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      item == null ? "" : String(item),
    ]),
  );
}

export function getVisibilityPresentation(
  visibility: string,
): { label: string; variant: ServicePackageStatusVariant } {
  switch (visibility) {
    case "visible":
      return { label: "Hiển thị", variant: "success" };
    case "hidden":
      return { label: "Ẩn", variant: "warning" };
    case "archived":
      return { label: "Lưu trữ", variant: "neutral" };
    case "draft":
    default:
      return { label: "Nháp", variant: "info" };
  }
}

function getLifecyclePresentation(
  row: ServicePackageDraftRow,
): { label: string; variant: ServicePackageStatusVariant } {
  if (!row.publishedAt) {
    return { label: "Chưa publish", variant: "warning" };
  }

  if (row.updatedAt > row.publishedAt) {
    return { label: "Có thay đổi nháp", variant: "warning" };
  }

  return { label: "Công khai", variant: "success" };
}

function getComparisonLifecyclePresentation(
  config: Pick<ComparisonTableConfigRow, "updatedAt" | "publishedAt"> | null,
): { label: string; variant: ServicePackageStatusVariant } {
  if (!config?.publishedAt) {
    return { label: "Chua publish", variant: "warning" };
  }

  if (config.updatedAt > config.publishedAt) {
    return { label: "Co thay doi nhap", variant: "warning" };
  }

  return { label: "Cong khai", variant: "success" };
}

function toServicePackageListItem(row: ServicePackageListRow): ServicePackageListItem {
  const visibility = isServicePackageVisibility(row.visibility)
    ? row.visibility
    : "draft";
  const status = getVisibilityPresentation(visibility);
  const lifecycle = getLifecyclePresentation(row);
  const features = normalizeFeatures(row.features);

  return {
    id: row.id,
    name: normalizeOptionalText(row.name),
    price: normalizeOptionalText(row.price),
    audience: normalizeOptionalText(row.audience),
    description: normalizeOptionalText(row.description),
    featuresText: features.join("\n"),
    features,
    isFeatured: row.isFeatured,
    ctaLabel: normalizeOptionalText(row.ctaLabel),
    ctaHref: normalizeOptionalText(row.ctaHref),
    visibility,
    displayOrder: row.displayOrder,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt, "Chưa cập nhật"),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: normalizeOptionalText(row.updatedByEmail) || null,
    updatedByName: normalizeOptionalText(row.updatedByName) || null,
    publishedAt: row.publishedAt,
    publishedAtLabel: getDateLabel(row.publishedAt, "Chưa publish"),
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: normalizeOptionalText(row.publishedByEmail) || null,
    publishedByName: normalizeOptionalText(row.publishedByName) || null,
  };
}

function selectServicePackageRows(dbClient: PricingSelectClient) {
  return dbClient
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
      updatedByEmail: updatedByUser.email,
      updatedByName: updatedByUser.name,
      publishedByEmail: publishedByUser.email,
      publishedByName: publishedByUser.name,
    })
    .from(servicePackages)
    .leftJoin(updatedByUser, eq(servicePackages.updatedByUserId, updatedByUser.id))
    .leftJoin(
      publishedByUser,
      eq(servicePackages.publishedByUserId, publishedByUser.id),
    );
}

export async function getServicePackageList({
  visibility,
  dbClient = db,
}: ServicePackageListOptions = {}): Promise<ServicePackageListItem[]> {
  const shouldFilter =
    visibility &&
    visibility !== "all" &&
    (SERVICE_PACKAGE_VISIBILITIES as readonly string[]).includes(visibility);
  const baseQuery = selectServicePackageRows(dbClient);
  const rows = (shouldFilter
    ? await baseQuery
        .where(eq(servicePackages.visibility, visibility))
        .orderBy(asc(servicePackages.displayOrder), desc(servicePackages.updatedAt))
    : await baseQuery.orderBy(
        asc(servicePackages.displayOrder),
        desc(servicePackages.updatedAt),
      )) as ServicePackageListRow[];

  return rows.map(toServicePackageListItem);
}

export async function getServicePackageDraftById({
  id,
  dbClient = db,
}: ServicePackageDetailOptions): Promise<ServicePackageListItem | null> {
  const [row] = (await selectServicePackageRows(dbClient)
    .where(and(eq(servicePackages.id, id)))
    .limit(1)) as ServicePackageListRow[];

  return row ? toServicePackageListItem(row) : null;
}

function toComparisonPackageOption(
  item: ServicePackageListItem,
): ComparisonPackageOption {
  return {
    id: item.id,
    name: item.name || item.id,
    visibility: item.visibility,
    displayOrder: item.displayOrder,
    statusLabel: item.statusLabel,
    statusVariant: item.statusVariant,
    publishedAt: item.publishedAt,
  };
}

function getFallbackHeadersForKey(tableKey: ComparisonTableKey) {
  const rows =
    tableKey === "full" ? fallbackComparisonRows : fallbackQuickComparisonRows;
  const columnCount = rows[0]?.values.length ?? 0;

  return fallbackPackages.slice(0, columnCount).map((item) => ({
    name: item.name === "Professional" ? "Pro" : item.name,
  }));
}

function toFallbackComparisonRows(
  tableKey: ComparisonTableKey,
  selectedPackageIds: string[],
): ComparisonTableRowDraftValues[] {
  const rows =
    tableKey === "full" ? fallbackComparisonRows : fallbackQuickComparisonRows;

  return rows.map((row, index) => ({
    id: `${tableKey}-fallback-row-${index}`,
    label: row.label,
    values: Object.fromEntries(
      selectedPackageIds.map((packageId, valueIndex) => [
        packageId,
        row.values[valueIndex] ?? "",
      ]),
    ),
    visibility: "visible",
    displayOrder: (index + 1) * 10,
  }));
}

function toComparisonRowDraftValues(
  row: ComparisonTableDraftRow,
): ComparisonTableRowDraftValues {
  return {
    id: row.id,
    label: normalizeOptionalText(row.label),
    values: normalizeStringRecord(row.values),
    visibility: isServicePackageVisibility(row.visibility) ? row.visibility : "draft",
    displayOrder: row.displayOrder,
  };
}

async function getComparisonTableConfigRow(
  tableKey: ComparisonTableKey,
  dbClient: PricingSelectClient,
) {
  const [row] = (await dbClient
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

async function getComparisonTableRowsForKey(
  tableKey: ComparisonTableKey,
  dbClient: PricingSelectClient,
) {
  return (await dbClient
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
      desc(comparisonTableRows.updatedAt),
    )) as ComparisonTableDraftRow[];
}

function getSelectedPackageWarnings(
  selectedPackageIds: string[],
  packageOptions: ComparisonPackageOption[],
) {
  const packageById = new Map(packageOptions.map((item) => [item.id, item]));

  return selectedPackageIds.flatMap((packageId) => {
    const option = packageById.get(packageId);

    if (!option) {
      return [`Package ${packageId} khong con ton tai trong Service Packages.`];
    }

    if (option.visibility !== "visible") {
      return [
        `${option.name} dang o trang thai ${option.statusLabel}; publish se bi chan.`,
      ];
    }

    if (!option.publishedAt) {
      return [`${option.name} chua co snapshot public; publish se bi chan.`];
    }

    return [];
  });
}

async function getComparisonTableAdminModel(
  tableKey: ComparisonTableKey,
  packageOptions: ComparisonPackageOption[],
  dbClient: PricingSelectClient,
): Promise<ComparisonTableAdminModel> {
  const config = await getComparisonTableConfigRow(tableKey, dbClient);
  const rows = await getComparisonTableRowsForKey(tableKey, dbClient);
  const meta = comparisonTableMeta[tableKey];
  const fallbackColumnCount = getFallbackHeadersForKey(tableKey).length;
  const defaultSelectedPackageIds = packageOptions
    .slice(0, fallbackColumnCount)
    .map((item) => item.id);
  const selectedPackageIds =
    config?.selectedPackageIds.length
      ? config.selectedPackageIds
      : defaultSelectedPackageIds;
  const lifecycle = getComparisonLifecyclePresentation(config);
  const draftRows = rows.length > 0
    ? rows.map(toComparisonRowDraftValues)
    : toFallbackComparisonRows(tableKey, selectedPackageIds);

  return {
    tableKey,
    title: normalizeOptionalText(config?.title) || meta.title,
    selectedPackageIds,
    rows: draftRows,
    label: meta.label,
    publicSurface: meta.publicSurface,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    updatedAt: config?.updatedAt ?? null,
    updatedAtLabel: getDateLabel(config?.updatedAt ?? null, "Chua luu draft"),
    updatedByUserId: config?.updatedByUserId ?? null,
    updatedByEmail: null,
    updatedByName: null,
    publishedAt: config?.publishedAt ?? null,
    publishedAtLabel: getDateLabel(config?.publishedAt ?? null, "Chua publish"),
    publishedByUserId: config?.publishedByUserId ?? null,
    publishedByEmail: null,
    publishedByName: null,
    packageOptions,
    selectedPackageWarnings: getSelectedPackageWarnings(
      selectedPackageIds,
      packageOptions,
    ),
  };
}

export async function getComparisonTableAdminModels({
  tableKey,
  dbClient = db,
}: ComparisonTableListOptions = {}): Promise<ComparisonTableAdminModel[]> {
  const packageOptions = (await getServicePackageList({
    visibility: "all",
    dbClient,
  })).map(toComparisonPackageOption);
  const keys = tableKey && isComparisonTableKey(tableKey)
    ? [tableKey]
    : [...COMPARISON_TABLE_KEYS];

  return Promise.all(
    keys.map((key) => getComparisonTableAdminModel(key, packageOptions, dbClient)),
  );
}
