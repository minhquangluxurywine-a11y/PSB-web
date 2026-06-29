import { asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { pages } from "@db/schema/pages";
import type {
  AdminPublicPageListItem,
  PageDraftPreviewMediaWarning,
  PageDraftPreviewModel,
  PageSectionDefinition,
  PageSectionDraft,
  PageSectionItemDraft,
  PageSectionItemDefinition,
  PageSeoHeroValues,
  PageSectionsDraftState,
  PublicPageLifecycleStatus,
  PublicPageStatusVariant,
} from "./content.types";
import { getDefaultPageSeoHeroValues } from "./page-defaults";
import {
  getDefaultPageSectionsDraft,
  getPageSectionDefinitionMap,
  getPublishablePageSections,
  resolvePageSectionsDraft,
  validatePageSectionsForPublish,
} from "./page-sections";
import {
  FIXED_PUBLIC_PAGES,
  getFixedPublicPageBySlug,
  type FixedPublicPageDefinition,
} from "./page-registry";
import { getMediaReferenceMetadata } from "@server/media/schemas";
import { isHeroImageMediaReference } from "./schemas";

type PageSelectDbClient = Pick<typeof db, "select">;

interface PageContentReadOptions {
  dbClient?: PageSelectDbClient;
}

interface PersistedPageRow {
  id: string;
  slug: string;
  label: string;
  publicPath: string;
  status: string;
  updatedAt: Date;
  publishedAt: Date | null;
  updatedByUserId: string | null;
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedByUserId: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
}

type PageSeoHeroRow = Pick<
  typeof pages.$inferSelect,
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
>;

type PageSectionsRow = Pick<typeof pages.$inferSelect, "sectionsDraft">;

const mediaWarningMessage = "Media chưa cấu hình hoặc không hợp lệ.";
const updatedByUser = alias(user, "updated_by_user");
const publishedByUser = alias(user, "published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getUpdatedAtLabel(date: Date | null) {
  return date ? dateTimeFormatter.format(date) : "Chưa có cập nhật";
}

function getPublishedAtLabel(date: Date | null) {
  return date ? dateTimeFormatter.format(date) : "Chưa publish";
}

function getLifecycleStatus(row?: PersistedPageRow | null): PublicPageLifecycleStatus {
  if (!row) {
    return "setup_required";
  }

  if (row.status === "published") {
    if (row.publishedAt && row.updatedAt > row.publishedAt) {
      return "draft_changes";
    }

    return "published";
  }

  if (row.publishedAt && row.updatedAt > row.publishedAt) {
    return "draft_changes";
  }

  return "draft";
}

function getStatusPresentation(status: PublicPageLifecycleStatus): {
  label: string;
  variant: PublicPageStatusVariant;
} {
  switch (status) {
    case "published":
      return { label: "Công khai", variant: "success" };
    case "draft_changes":
      return { label: "Có thay đổi nháp", variant: "warning" };
    case "draft":
      return { label: "Nháp", variant: "info" };
    case "setup_required":
    default:
      return { label: "Chưa khởi tạo", variant: "warning" };
  }
}

function normalizeOptionalDisplayText(value?: string | null) {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

function addMediaWarning(
  warnings: PageDraftPreviewMediaWarning[],
  input: {
    id: string;
    label: string;
    value?: string | null;
    editHref: string;
  },
) {
  warnings.push({
    id: input.id,
    label: input.label,
    value: input.value?.trim() ?? "",
    message: mediaWarningMessage,
    editHref: input.editHref,
  });
}

function collectSectionMediaWarnings(
  page: AdminPublicPageListItem,
  sections: PageSectionDraft[],
  definitionsByKey: Map<string, PageSectionDefinition>,
) {
  const warnings: PageDraftPreviewMediaWarning[] = [];

  for (const section of sections) {
    const definition = definitionsByKey.get(section.key);

    if (!definition) {
      continue;
    }

    for (const field of definition.fields) {
      if (field.type !== "mediaRef" && field.type !== "reference") {
        continue;
      }

      const value = section.fields[field.key] ?? "";
      if (!getMediaReferenceMetadata(value)) {
        addMediaWarning(warnings, {
          id: `sections.${section.key}.fields.${field.key}`,
          label: `${definition.label}: ${field.label}`,
          value,
          editHref: page.editorPath,
        });
      }
    }

    const itemDefinitionsById = new Map(
      (definition.items ?? []).map((itemDefinition) => [
        itemDefinition.id,
        itemDefinition,
      ]),
    );
    for (const item of section.items ?? []) {
      const itemDefinition = itemDefinitionsById.get(item.id);

      if (!itemDefinition) {
        continue;
      }

      collectSectionItemMediaWarnings(
        warnings,
        page,
        definition,
        itemDefinition,
        item,
      );
    }
  }

  return warnings;
}

function collectSectionItemMediaWarnings(
  warnings: PageDraftPreviewMediaWarning[],
  page: AdminPublicPageListItem,
  sectionDefinition: PageSectionDefinition,
  itemDefinition: PageSectionItemDefinition,
  item: PageSectionItemDraft,
) {
  for (const field of itemDefinition.fields) {
    if (field.type !== "mediaRef" && field.type !== "reference") {
      continue;
    }

    const value = item.fields[field.key] ?? "";
    if (!getMediaReferenceMetadata(value)) {
      addMediaWarning(warnings, {
        id: `sections.${sectionDefinition.key}.items.${item.id}.fields.${field.key}`,
        label: `${sectionDefinition.label} / ${itemDefinition.label}: ${field.label}`,
        value,
        editHref: page.editorPath,
      });
    }
  }
}

function collectPreviewMediaWarnings(
  page: AdminPublicPageListItem,
  seoHero: PageSeoHeroValues,
  sections: PageSectionDraft[],
  definitionsByKey: Map<string, PageSectionDefinition>,
) {
  const warnings: PageDraftPreviewMediaWarning[] = [];

  if (!isHeroImageMediaReference(seoHero.heroMediaRef)) {
    addMediaWarning(warnings, {
      id: "heroMediaRef",
      label: "Hero media",
      value: seoHero.heroMediaRef,
      editHref: page.editorPath,
    });
  }

  warnings.push(...collectSectionMediaWarnings(page, sections, definitionsByKey));

  return warnings;
}

function toAdminPublicPageListItem(
  definition: FixedPublicPageDefinition,
  row?: PersistedPageRow | null,
): AdminPublicPageListItem {
  const status = getLifecycleStatus(row);
  const presentation = getStatusPresentation(status);

  return {
    key: definition.key,
    slug: definition.slug,
    label: definition.label,
    publicPath: definition.publicPath,
    editorPath: definition.editorPath,
    status,
    statusLabel: presentation.label,
    statusVariant: presentation.variant,
    updatedAt: row?.updatedAt ?? null,
    updatedAtLabel: getUpdatedAtLabel(row?.updatedAt ?? null),
    updatedByUserId: row?.updatedByUserId ?? null,
    updatedByEmail: normalizeOptionalDisplayText(row?.updatedByEmail),
    updatedByName: normalizeOptionalDisplayText(row?.updatedByName),
    publishedAt: row?.publishedAt ?? null,
    publishedAtLabel: getPublishedAtLabel(row?.publishedAt ?? null),
    publishedByUserId: row?.publishedByUserId ?? null,
    publishedByEmail: normalizeOptionalDisplayText(row?.publishedByEmail),
    publishedByName: normalizeOptionalDisplayText(row?.publishedByName),
  };
}

async function getPersistedPageRows({
  dbClient = db,
}: PageContentReadOptions = {}) {
  return (await dbClient
    .select({
      id: pages.id,
      slug: pages.slug,
      label: pages.label,
      publicPath: pages.publicPath,
      status: pages.status,
      updatedAt: pages.updatedAt,
      publishedAt: pages.publishedAt,
      updatedByUserId: pages.updatedByUserId,
      updatedByEmail: updatedByUser.email,
      updatedByName: updatedByUser.name,
      publishedByUserId: pages.publishedByUserId,
      publishedByEmail: publishedByUser.email,
      publishedByName: publishedByUser.name,
    })
    .from(pages)
    .leftJoin(updatedByUser, eq(pages.updatedByUserId, updatedByUser.id))
    .leftJoin(publishedByUser, eq(pages.publishedByUserId, publishedByUser.id))
    .orderBy(asc(pages.id))) as PersistedPageRow[];
}

export async function getAdminPublicPageList(
  options: PageContentReadOptions = {},
): Promise<AdminPublicPageListItem[]> {
  const rowsBySlug = new Map(
    (await getPersistedPageRows(options)).map((row) => [row.slug, row]),
  );

  return FIXED_PUBLIC_PAGES.map((definition) =>
    toAdminPublicPageListItem(definition, rowsBySlug.get(definition.slug)),
  );
}

export async function getAdminPublicPageBySlug(
  slug: string,
  options: PageContentReadOptions = {},
) {
  const definition = getFixedPublicPageBySlug(slug);

  if (!definition) {
    return null;
  }

  const rows = await getAdminPublicPageList(options);

  return rows.find((row) => row.slug === definition.slug) ?? null;
}

function toPageSeoHeroValues(
  pageSlug: FixedPublicPageDefinition["slug"],
  row?: PageSeoHeroRow | null,
): PageSeoHeroValues {
  const defaults = getDefaultPageSeoHeroValues(pageSlug);

  if (!row) {
    return defaults;
  }

  return {
    pageSlug,
    seoTitle: row.seoTitle ?? defaults.seoTitle,
    metaDescription: row.metaDescription ?? defaults.metaDescription,
    heroEyebrow: row.heroEyebrow ?? defaults.heroEyebrow,
    heroTitle: row.heroTitle ?? defaults.heroTitle,
    heroDescription: row.heroDescription ?? defaults.heroDescription,
    primaryCtaLabel: row.primaryCtaLabel ?? defaults.primaryCtaLabel,
    primaryCtaHref: row.primaryCtaHref ?? defaults.primaryCtaHref,
    secondaryCtaLabel: row.secondaryCtaLabel ?? defaults.secondaryCtaLabel,
    secondaryCtaHref: row.secondaryCtaHref ?? defaults.secondaryCtaHref,
    heroMediaRef: row.heroMediaRef ?? defaults.heroMediaRef,
  };
}

export async function getPageSeoHeroDraftBySlug(
  slug: string,
  { dbClient = db }: PageContentReadOptions = {},
): Promise<PageSeoHeroValues | null> {
  const definition = getFixedPublicPageBySlug(slug);

  if (!definition) {
    return null;
  }

  const [row] = (await dbClient
    .select({
      seoTitle: pages.seoTitle,
      metaDescription: pages.metaDescription,
      heroEyebrow: pages.heroEyebrow,
      heroTitle: pages.heroTitle,
      heroDescription: pages.heroDescription,
      primaryCtaLabel: pages.primaryCtaLabel,
      primaryCtaHref: pages.primaryCtaHref,
      secondaryCtaLabel: pages.secondaryCtaLabel,
      secondaryCtaHref: pages.secondaryCtaHref,
      heroMediaRef: pages.heroMediaRef,
    })
    .from(pages)
    .leftJoin(user, eq(pages.updatedByUserId, user.id))
    .where(eq(pages.slug, definition.slug))
    .limit(1)) as PageSeoHeroRow[];

  return toPageSeoHeroValues(definition.slug, row ?? null);
}

export async function getPageSectionsDraftBySlug(
  slug: string,
  { dbClient = db }: PageContentReadOptions = {},
): Promise<PageSectionsDraftState | null> {
  const definition = getFixedPublicPageBySlug(slug);

  if (!definition) {
    return null;
  }

  const [row] = (await dbClient
    .select({
      sectionsDraft: pages.sectionsDraft,
    })
    .from(pages)
    .where(eq(pages.slug, definition.slug))
    .limit(1)) as PageSectionsRow[];

  if (!row?.sectionsDraft) {
    return getDefaultPageSectionsDraft(definition.slug);
  }

  return resolvePageSectionsDraft(definition.slug, row.sectionsDraft);
}

export async function getPageDraftPreviewBySlug(
  slug: string,
  options: PageContentReadOptions = {},
): Promise<PageDraftPreviewModel | null> {
  const definition = getFixedPublicPageBySlug(slug);

  if (!definition) {
    return null;
  }

  const page = await getAdminPublicPageBySlug(definition.slug, options);
  const seoHero = await getPageSeoHeroDraftBySlug(definition.slug, options);
  const draft = await getPageSectionsDraftBySlug(definition.slug, options);

  if (!page || !seoHero || !draft) {
    return null;
  }

  const sections = getPublishablePageSections(draft);
  const definitionsByKey = getPageSectionDefinitionMap(definition.slug);

  return {
    page,
    seoHero,
    sections,
    definitionsByKey,
    publishValidation: validatePageSectionsForPublish(
      definition.slug,
      draft,
      seoHero,
    ),
    mediaWarnings: collectPreviewMediaWarnings(
      page,
      seoHero,
      sections,
      definitionsByKey,
    ),
  };
}
