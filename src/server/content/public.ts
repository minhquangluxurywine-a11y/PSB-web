import { eq } from "drizzle-orm";

import { db } from "@db/client";
import { publishedPages } from "@db/schema/pages";
import type {
  PageSeoHeroValues,
  PageSectionsDraftState,
  PublishedFixedPageContentModel,
  PublishedFixedPageSummary,
} from "./content.types";
import { getDefaultPageSeoHeroValues } from "./page-defaults";
import {
  getDefaultPageSectionsDraft,
  getPageSectionDefinitionMap,
  getPublishablePageSections,
  resolvePageSectionsDraft,
} from "./page-sections";
import {
  getFixedPublicPageBySlug,
  type FixedPublicPageDefinition,
} from "./page-registry";

type PagePublicSelectClient = Pick<typeof db, "select">;

interface PublishedFixedPageContentOptions {
  dbClient?: PagePublicSelectClient;
}

type PublishedPageRow = Pick<
  typeof publishedPages.$inferSelect,
  | "id"
  | "slug"
  | "label"
  | "publicPath"
  | "seoTitle"
  | "metaDescription"
  | "heroEyebrow"
  | "heroTitle"
  | "heroDescription"
  | "primaryCtaLabel"
  | "primaryCtaHref"
  | "secondaryCtaLabel"
  | "secondaryCtaHref"
  | "heroMediaRef"
  | "sectionsPublished"
  | "publishedByUserId"
  | "publishedAt"
>;

function toPublishedSummary(
  definition: FixedPublicPageDefinition,
): PublishedFixedPageSummary {
  return {
    key: definition.key,
    slug: definition.slug,
    label: definition.label,
    publicPath: definition.publicPath,
  };
}

function toPublishedSeoHeroValues(
  pageSlug: FixedPublicPageDefinition["slug"],
  row: PublishedPageRow,
): PageSeoHeroValues {
  return {
    pageSlug,
    seoTitle: row.seoTitle,
    metaDescription: row.metaDescription,
    heroEyebrow: row.heroEyebrow,
    heroTitle: row.heroTitle,
    heroDescription: row.heroDescription,
    primaryCtaLabel: row.primaryCtaLabel,
    primaryCtaHref: row.primaryCtaHref,
    secondaryCtaLabel: row.secondaryCtaLabel,
    secondaryCtaHref: row.secondaryCtaHref,
    heroMediaRef: row.heroMediaRef,
  };
}

function toPublicModel(input: {
  definition: FixedPublicPageDefinition;
  source: PublishedFixedPageContentModel["source"];
  seoHero: PageSeoHeroValues;
  sectionState: PageSectionsDraftState;
  publishedAt: Date | null;
  publishedByUserId: string | null;
  publishedByEmail?: string | null;
  publishedByName?: string | null;
}): PublishedFixedPageContentModel {
  const sections = getPublishablePageSections(input.sectionState);

  return {
    source: input.source,
    page: toPublishedSummary(input.definition),
    seoHero: input.seoHero,
    sections,
    definitionsByKey: getPageSectionDefinitionMap(input.definition.slug),
    sectionsByKey: new Map(sections.map((section) => [section.key, section])),
    publishedAt: input.publishedAt,
    publishedByUserId: input.publishedByUserId,
    publishedByEmail: input.publishedByEmail ?? null,
    publishedByName: input.publishedByName ?? null,
  };
}

function getFallbackModel(definition: FixedPublicPageDefinition) {
  return toPublicModel({
    definition,
    source: "fallback",
    seoHero: getDefaultPageSeoHeroValues(definition.slug),
    sectionState: getDefaultPageSectionsDraft(definition.slug),
    publishedAt: null,
    publishedByUserId: null,
  });
}

async function getPublishedRow(
  database: PagePublicSelectClient,
  slug: FixedPublicPageDefinition["slug"],
) {
  const [row] = (await database
    .select({
      id: publishedPages.id,
      slug: publishedPages.slug,
      label: publishedPages.label,
      publicPath: publishedPages.publicPath,
      seoTitle: publishedPages.seoTitle,
      metaDescription: publishedPages.metaDescription,
      heroEyebrow: publishedPages.heroEyebrow,
      heroTitle: publishedPages.heroTitle,
      heroDescription: publishedPages.heroDescription,
      primaryCtaLabel: publishedPages.primaryCtaLabel,
      primaryCtaHref: publishedPages.primaryCtaHref,
      secondaryCtaLabel: publishedPages.secondaryCtaLabel,
      secondaryCtaHref: publishedPages.secondaryCtaHref,
      heroMediaRef: publishedPages.heroMediaRef,
      sectionsPublished: publishedPages.sectionsPublished,
      publishedByUserId: publishedPages.publishedByUserId,
      publishedAt: publishedPages.publishedAt,
    })
    .from(publishedPages)
    .where(eq(publishedPages.slug, slug))
    .limit(1)) as PublishedPageRow[];

  return row ?? null;
}

export async function getPublishedFixedPageContent(
  slug: string,
  { dbClient = db }: PublishedFixedPageContentOptions = {},
): Promise<PublishedFixedPageContentModel | null> {
  const definition = getFixedPublicPageBySlug(slug);

  if (!definition) {
    return null;
  }

  try {
    const row = await getPublishedRow(dbClient, definition.slug);

    if (!row) {
      return getFallbackModel(definition);
    }

    return toPublicModel({
      definition,
      source: "published",
      seoHero: toPublishedSeoHeroValues(definition.slug, row),
      sectionState: resolvePageSectionsDraft(
        definition.slug,
        row.sectionsPublished,
      ),
      publishedAt: row.publishedAt,
      publishedByUserId: row.publishedByUserId,
    });
  } catch {
    return getFallbackModel(definition);
  }
}
