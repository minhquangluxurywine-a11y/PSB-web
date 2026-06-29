import { asc } from "drizzle-orm";

import { sampleWebsites as fallbackSampleWebsites } from "@data/content";
import { db } from "@db/client";
import { publishedSampleWebsites } from "@db/schema/samples";
import type {
  PublishedSampleWebsiteRow,
  PublishedSampleWebsitesModel,
  PublicSampleWebsite,
} from "./samples.types";

type SamplesSelectClient = Pick<typeof db, "select">;

interface PublishedSamplesReadOptions {
  industry?: string | null;
  dbClient?: SamplesSelectClient;
}

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeIndustry(value: string | null | undefined) {
  return normalizeOptionalText(value).toLocaleLowerCase("vi-VN");
}

function getIndustryOptions(items: PublicSampleWebsite[]) {
  const optionsByKey = new Map<string, string>();

  for (const item of items) {
    const industry = item.industry.trim();
    const key = normalizeIndustry(industry);

    if (industry && !optionsByKey.has(key)) {
      optionsByKey.set(key, industry);
    }
  }

  return Array.from(optionsByKey.values()).sort((left, right) =>
    left.localeCompare(right, "vi"),
  );
}

function filterSamplesByIndustry(
  items: PublicSampleWebsite[],
  industry: string | null | undefined,
) {
  const normalizedIndustry = normalizeIndustry(industry);

  if (!normalizedIndustry) {
    return items;
  }

  return items.filter(
    (item) => normalizeIndustry(item.industry) === normalizedIndustry,
  );
}

function getFallbackSamples(
  industry?: string | null,
): PublishedSampleWebsitesModel {
  const items = fallbackSampleWebsites.map((item, index) => ({
      id: `fallback-sample-${index}`,
      name: item.name,
      industry: item.industry,
      priceFrom: item.price,
      price: item.price,
      shortDescription: item.caption,
      caption: item.caption,
      thumbnailRef: "",
      desktopImageRef: "",
      mobileImageRef: "",
      demoHref: "/lien-he",
      quoteCtaLabel: "Nhan bao gia",
      quoteCtaHref: "/lien-he",
    }));

  return {
    source: "fallback",
    items: filterSamplesByIndustry(items, industry),
    industries: getIndustryOptions(items),
  };
}

function toPublicSampleWebsite(row: PublishedSampleWebsiteRow): PublicSampleWebsite {
  const priceFrom = normalizeOptionalText(row.priceFrom);
  const shortDescription = normalizeOptionalText(row.shortDescription);

  return {
    id: row.id,
    name: normalizeOptionalText(row.name),
    industry: normalizeOptionalText(row.industry),
    priceFrom,
    price: priceFrom,
    shortDescription,
    caption: shortDescription,
    thumbnailRef: normalizeOptionalText(row.thumbnailRef),
    desktopImageRef: normalizeOptionalText(row.desktopImageRef),
    mobileImageRef: normalizeOptionalText(row.mobileImageRef),
    demoHref: normalizeOptionalText(row.demoHref) || "/lien-he",
    quoteCtaLabel: normalizeOptionalText(row.quoteCtaLabel) || "Nhan bao gia",
    quoteCtaHref: normalizeOptionalText(row.quoteCtaHref) || "/lien-he",
  };
}

export async function getPublishedSampleWebsites(
  options: PublishedSamplesReadOptions = {},
): Promise<PublishedSampleWebsitesModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedSampleWebsiteRow[];

  try {
    rows = (await dbClient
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
      .orderBy(
        asc(publishedSampleWebsites.displayOrder),
        asc(publishedSampleWebsites.id),
      )) as PublishedSampleWebsiteRow[];
  } catch (error) {
    if (!options.dbClient) {
      return getFallbackSamples(options.industry);
    }

    throw error;
  }

  if (rows.length === 0) {
    return getFallbackSamples(options.industry);
  }

  const visibleItems = rows
    .filter((row) => row.visibility === "visible")
    .map(toPublicSampleWebsite);

  return {
    source: "published",
    items: filterSamplesByIndustry(visibleItems, options.industry),
    industries: getIndustryOptions(visibleItems),
  };
}
