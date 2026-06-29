import { asc, eq } from "drizzle-orm";

import {
  comparisonRows as fallbackComparisonRows,
  packages as fallbackPackages,
  quickComparisonRows as fallbackQuickComparisonRows,
} from "@data/content";
import { db } from "@db/client";
import {
  publishedComparisonTables,
  publishedServicePackages,
} from "@db/schema/pricing";
import type {
  ComparisonTableKey,
  PublishedComparisonTableModel,
  PublishedComparisonTableRow,
  PublishedServicePackageRow,
  PublishedServicePackagesModel,
  PublicServicePackage,
} from "./pricing.types";

type PricingSelectClient = Pick<typeof db, "select">;

interface PublishedPackageReadOptions {
  dbClient?: PricingSelectClient;
}

interface PublishedComparisonReadOptions {
  dbClient?: PricingSelectClient;
}

function getFallbackPackages(): PublishedServicePackagesModel {
  return {
    source: "fallback",
    packages: fallbackPackages.map((item) => ({
      ...item,
      highlighted: item.highlighted ?? false,
      isFeatured: item.highlighted ?? false,
      ctaLabel: "Nhận tư vấn",
      ctaHref: "/lien-he",
    })),
  };
}

function normalizePackageHeaderName(name: string) {
  return name === "Professional" ? "Pro" : name;
}

function getFallbackComparisonTable(
  tableKey: ComparisonTableKey,
): PublishedComparisonTableModel {
  const rows =
    tableKey === "full" ? fallbackComparisonRows : fallbackQuickComparisonRows;
  const columnCount = rows[0]?.values.length ?? 0;

  return {
    source: "fallback",
    tableKey,
    title:
      tableKey === "full" ? "Bang so sanh day du" : "Bang so sanh nhanh",
    headers: fallbackPackages
      .slice(0, columnCount)
      .map((item) => normalizePackageHeaderName(item.name)),
    rows: rows.map((row) => ({
      label: row.label,
      values: row.values.slice(0, columnCount),
    })),
  };
}

function toPublicServicePackage(row: PublishedServicePackageRow): PublicServicePackage {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    audience: row.audience,
    description: row.description,
    features: row.features,
    highlighted: row.isFeatured,
    isFeatured: row.isFeatured,
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
  };
}

export async function getPublishedServicePackages(
  options: PublishedPackageReadOptions = {},
): Promise<PublishedServicePackagesModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedServicePackageRow[];

  try {
    rows = (await dbClient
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
  } catch (error) {
    if (!options.dbClient) {
      return getFallbackPackages();
    }

    throw error;
  }

  if (rows.length === 0) {
    return getFallbackPackages();
  }

  return {
    source: "published",
    packages: rows
      .filter((row) => row.visibility === "visible")
      .map(toPublicServicePackage),
  };
}

function toPublishedComparisonTableModel(
  row: PublishedComparisonTableRow,
): PublishedComparisonTableModel {
  const headers = Array.isArray(row.headers) ? row.headers : [];

  return {
    source: "published",
    tableKey: row.tableKey === "quick" ? "quick" : "full",
    title: row.title,
    headers,
    rows: Array.isArray(row.rows)
      ? row.rows.map((item) => ({
          label: item.label,
          values: headers.map((_, index) => item.values[index] ?? ""),
        }))
      : [],
  };
}

export async function getPublishedComparisonTable(
  tableKey: ComparisonTableKey,
  options: PublishedComparisonReadOptions = {},
): Promise<PublishedComparisonTableModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedComparisonTableRow[];

  try {
    rows = (await dbClient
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
  } catch (error) {
    if (!options.dbClient) {
      return getFallbackComparisonTable(tableKey);
    }

    throw error;
  }

  if (rows.length === 0) {
    return getFallbackComparisonTable(tableKey);
  }

  return toPublishedComparisonTableModel(rows[0]!);
}
