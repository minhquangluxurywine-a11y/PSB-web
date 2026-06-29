import { eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import { pages, publishedPages } from "@db/schema/pages";
import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
  RecordRevisionInput,
} from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import type {
  PageSeoHeroValues,
  PagePublishBlocker,
  PagePublishDraftSnapshot,
  PageSectionDraft,
  PageSectionsDraftState,
  PageSectionsDraftValues,
  PageSectionsPublishValidationResult,
  PublishedFixedPageContentModel,
  PublishedFixedPageSummary,
  PublishFixedPageContentResult,
  UpdatePageSeoHeroDraftResult,
  UpdatePageSectionsDraftResult,
} from "./content.types";
import { getDefaultPageSeoHeroValues } from "./page-defaults";
import { getPageSeoHeroDraftBySlug, getPageSectionsDraftBySlug } from "./queries";
import {
  getDefaultPageSectionsDraft,
  getPageSectionDefinitionMap,
  getPublishablePageSections,
  resolvePageSectionsDraft,
  validatePageSectionsForPublish,
} from "./page-sections";
import { getFixedPublicPageBySlug } from "./page-registry";
import type {
  PublishFixedPageContentInput,
  UpdatePageSectionsDraftInput,
  UpdatePageSeoHeroDraftInput,
} from "./schemas";
import { updatePageSeoHeroDraftSchema } from "./schemas";

type PageContentSelectClient = Pick<typeof db, "select">;
type PageContentInsertClient = Pick<typeof db, "insert">;
type PageContentWriteClient = PageContentSelectClient & PageContentInsertClient;

type PageSeoHeroRevisionRow = Pick<
  typeof pages.$inferSelect,
  | "id"
  | "slug"
  | "label"
  | "publicPath"
  | "status"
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
  | "updatedAt"
  | "publishedAt"
>;

interface UpdatePageSeoHeroDraftOptions {
  actorUserId: string;
  dbClient?: PageContentWriteClient;
  now?: Date;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
}

type PageSectionsRevisionRow = Pick<
  typeof pages.$inferSelect,
  | "id"
  | "slug"
  | "label"
  | "publicPath"
  | "status"
  | "sectionsDraft"
  | "updatedAt"
  | "publishedAt"
>;

interface UpdatePageSectionsDraftOptions {
  actorUserId: string;
  dbClient?: PageContentWriteClient;
  now?: Date;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
}

type FixedPageDefinition = NonNullable<ReturnType<typeof getFixedPublicPageBySlug>>;

type PublishedPageRevisionRow = Pick<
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

interface PublishFixedPageContentOptions {
  actorUserId: string;
  dbClient?: PageContentWriteClient;
  now?: Date;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
}

const saveFailureMessage = "Chưa lưu được nội dung trang. Thử lại.";
const publishFailureMessage = "Chưa publish được nội dung trang. Thử lại.";
const publishBlockedMessage =
  "Chưa thể publish. Kiểm tra các trường bắt buộc.";

function toPageSeoHeroValues(
  input: UpdatePageSeoHeroDraftInput,
): PageSeoHeroValues {
  return { ...input };
}

function toPageSectionsDraftValues(
  input: UpdatePageSectionsDraftInput,
): PageSectionsDraftValues {
  return {
    pageSlug: input.pageSlug,
    sectionsDraft: input.sectionsDraft,
  };
}

async function getPageSeoHeroRevisionRow(
  database: PageContentSelectClient,
  pageSlug: string,
) {
  const [row] = (await database
    .select({
      id: pages.id,
      slug: pages.slug,
      label: pages.label,
      publicPath: pages.publicPath,
      status: pages.status,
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
      updatedAt: pages.updatedAt,
      publishedAt: pages.publishedAt,
    })
    .from(pages)
    .where(eq(pages.slug, pageSlug))
    .limit(1)) as PageSeoHeroRevisionRow[];

  return row ?? null;
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function toRevisionSnapshot(row: PageSeoHeroRevisionRow | null): RevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    publicPath: row.publicPath,
    status: row.status,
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
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toNewRevisionSnapshot(
  values: PageSeoHeroValues,
  {
    label,
    publicPath,
    updatedAt,
  }: {
    label: string;
    publicPath: string;
    updatedAt: Date;
  },
): RevisionSnapshotPayload {
  return {
    pageSlug: values.pageSlug,
    label,
    publicPath,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    heroEyebrow: values.heroEyebrow,
    heroTitle: values.heroTitle,
    heroDescription: values.heroDescription,
    primaryCtaLabel: values.primaryCtaLabel,
    primaryCtaHref: values.primaryCtaHref,
    secondaryCtaLabel: values.secondaryCtaLabel,
    secondaryCtaHref: values.secondaryCtaHref,
    heroMediaRef: values.heroMediaRef,
    updatedAt: updatedAt.toISOString(),
  };
}

async function getPageSectionsRevisionRow(
  database: PageContentSelectClient,
  pageSlug: string,
) {
  const [row] = (await database
    .select({
      id: pages.id,
      slug: pages.slug,
      label: pages.label,
      publicPath: pages.publicPath,
      status: pages.status,
      sectionsDraft: pages.sectionsDraft,
      updatedAt: pages.updatedAt,
      publishedAt: pages.publishedAt,
    })
    .from(pages)
    .where(eq(pages.slug, pageSlug))
    .limit(1)) as PageSectionsRevisionRow[];

  return row ?? null;
}

function toSectionsRevisionSnapshot(
  row: PageSectionsRevisionRow | null,
): RevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    publicPath: row.publicPath,
    status: row.status,
    sectionsDraft: row.sectionsDraft,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toNewSectionsRevisionSnapshot(
  values: PageSectionsDraftValues,
  {
    label,
    publicPath,
    updatedAt,
  }: {
    label: string;
    publicPath: string;
    updatedAt: Date;
  },
): RevisionSnapshotPayload {
  return {
    pageSlug: values.pageSlug,
    label,
    publicPath,
    sectionsDraft: values.sectionsDraft as unknown as Record<string, unknown>,
    updatedAt: updatedAt.toISOString(),
  };
}

async function withPageContentDraftWrite<T>(
  operation: (database: PageContentWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-page-content-publish'))`,
    );

    return operation(tx);
  });
}

async function withPageContentPublishWrite<T>(
  operation: (database: PageContentWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-page-content-publish'))`,
    );

    return operation(tx);
  });
}

function toPublishedSummary(
  definition: FixedPageDefinition,
): PublishedFixedPageSummary {
  return {
    key: definition.key,
    slug: definition.slug,
    label: definition.label,
    publicPath: definition.publicPath,
  };
}

function getFallbackPublishDraftSnapshot(
  definition: FixedPageDefinition,
): PagePublishDraftSnapshot {
  const sectionsState = getDefaultPageSectionsDraft(definition.slug);
  const seoHero = getDefaultPageSeoHeroValues(definition.slug);

  return {
    page: toPublishedSummary(definition),
    seoHero,
    sectionsDraft: sectionsState,
    publishValidation: validatePageSectionsForPublish(
      definition.slug,
      sectionsState,
      seoHero,
    ),
  };
}

async function getPublishDraftSnapshot(
  database: PageContentSelectClient,
  definition: FixedPageDefinition,
): Promise<PagePublishDraftSnapshot> {
  const seoHero = await getPageSeoHeroDraftBySlug(definition.slug, {
    dbClient: database,
  });
  const sectionsState = await getPageSectionsDraftBySlug(definition.slug, {
    dbClient: database,
  });

  if (!seoHero || !sectionsState) {
    return getFallbackPublishDraftSnapshot(definition);
  }

  return {
    page: toPublishedSummary(definition),
    seoHero,
    sectionsDraft: sectionsState,
    publishValidation: validatePageSectionsForPublish(
      definition.slug,
      sectionsState,
      seoHero,
    ),
  };
}

const seoHeroPublishFieldLabels: Record<keyof PageSeoHeroValues, string> = {
  pageSlug: "Trang",
  seoTitle: "Tiêu đề SEO",
  metaDescription: "Mô tả meta",
  heroEyebrow: "Eyebrow hero",
  heroTitle: "Tiêu đề hero",
  heroDescription: "Mô tả hero",
  primaryCtaLabel: "Nhãn CTA chính",
  primaryCtaHref: "URL CTA chính",
  secondaryCtaLabel: "Nhãn CTA phụ",
  secondaryCtaHref: "URL CTA phụ",
  heroMediaRef: "Hero media",
};

function getPublishTargetId(fieldPath?: string) {
  if (!fieldPath) {
    return "#page-sections-title";
  }

  if (fieldPath.startsWith("seoHero.")) {
    return `#page-seo-hero-${fieldPath.slice("seoHero.".length)}`;
  }

  const sectionFieldMatch = fieldPath.match(
    /^sections\.([^.]+)\.fields\.([^.]+)$/,
  );
  if (sectionFieldMatch) {
    return `#section-${sectionFieldMatch[1]}-${sectionFieldMatch[2]}`;
  }

  const sectionItemFieldMatch = fieldPath.match(
    /^sections\.([^.]+)\.items\.([^.]+)\.fields\.([^.]+)$/,
  );
  if (sectionItemFieldMatch) {
    return `#section-${sectionItemFieldMatch[1]}-${sectionItemFieldMatch[2]}-${sectionItemFieldMatch[3]}`;
  }

  return "#page-sections-title";
}

function getBlockerLabel(fieldPath?: string) {
  if (!fieldPath) {
    return "Publish checklist";
  }

  if (fieldPath.startsWith("seoHero.")) {
    const field = fieldPath.slice("seoHero.".length) as keyof PageSeoHeroValues;

    return seoHeroPublishFieldLabels[field] ?? "SEO và hero";
  }

  return "Nội dung section";
}

function checklistToPublishBlockers(
  validation: PageSectionsPublishValidationResult,
  publicPath: string,
) {
  return validation.checklist
    .filter((item) => item.level === "blocker" || item.level === "warning")
    .map((item): PagePublishBlocker => ({
      id: item.id,
      level: item.level === "warning" ? "warning" : "blocker",
      message: item.message,
      label: getBlockerLabel(item.fieldPath),
      fieldPath: item.fieldPath,
      sectionKey: item.sectionKey,
      targetId: getPublishTargetId(item.fieldPath),
      publicPath,
    }));
}

function schemaIssuesToPublishBlockers(
  issues: Array<{ path: PropertyKey[]; message: string }>,
  publicPath: string,
) {
  return issues.flatMap((issue): PagePublishBlocker[] => {
    const field = issue.path[0] as keyof PageSeoHeroValues | undefined;

    if (!field || field === "pageSlug") {
      return [];
    }

    const fieldPath = `seoHero.${field}`;

    return [
      {
        id: fieldPath,
        level: "blocker",
        message: issue.message,
        label: seoHeroPublishFieldLabels[field] ?? "SEO và hero",
        fieldPath,
        targetId: getPublishTargetId(fieldPath),
        publicPath,
      },
    ];
  });
}

function uniquePublishBlockers(blockers: PagePublishBlocker[]) {
  const seen = new Set<string>();

  return blockers.filter((blocker) => {
    if (seen.has(blocker.id)) {
      return false;
    }

    seen.add(blocker.id);
    return true;
  });
}

function validatePublishDraftSnapshot(draft: PagePublishDraftSnapshot) {
  const schemaResult = updatePageSeoHeroDraftSchema.safeParse(draft.seoHero);
  const schemaBlockers = schemaResult.success
    ? []
    : schemaIssuesToPublishBlockers(
        schemaResult.error.issues,
        draft.page.publicPath,
      );
  const checklistBlockers = checklistToPublishBlockers(
    draft.publishValidation,
    draft.page.publicPath,
  );
  const blockers = uniquePublishBlockers([
    ...schemaBlockers,
    ...checklistBlockers,
  ]);
  const hasBlockingIssue = blockers.some((blocker) => blocker.level === "blocker");

  if (hasBlockingIssue || !schemaResult.success || !draft.publishValidation.valid) {
    return {
      success: false as const,
      blockers,
      fieldErrors: {
        ...draft.publishValidation.fieldErrors,
        ...Object.fromEntries(
          schemaBlockers
            .filter((blocker) => blocker.fieldPath)
            .map((blocker) => [blocker.fieldPath!, blocker.message]),
        ),
      },
    };
  }

  return {
    success: true as const,
    values: schemaResult.data,
    warnings: blockers.filter((blocker) => blocker.level === "warning"),
  };
}

async function getPublishedPageRevisionRow(
  database: PageContentSelectClient,
  pageSlug: string,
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
    .where(eq(publishedPages.slug, pageSlug))
    .limit(1)) as PublishedPageRevisionRow[];

  return row ?? null;
}

function toPublishedPageRevisionSnapshot(
  row: PublishedPageRevisionRow | null,
): RevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    publicPath: row.publicPath,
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
    sectionsPublished: row.sectionsPublished as unknown as Record<string, unknown>,
    publishedByUserId: row.publishedByUserId,
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function requirePublishedRevisionSnapshot(
  snapshot: RevisionSnapshot,
): RevisionSnapshotPayload {
  if (!snapshot) {
    throw new Error("published page revision snapshot was not persisted");
  }

  return snapshot;
}

function toPublishedFixedPageContentModel(
  definition: FixedPageDefinition,
  row: PublishedPageRevisionRow,
): PublishedFixedPageContentModel {
  const sectionState = resolvePageSectionsDraft(
    definition.slug,
    row.sectionsPublished,
  );
  const sections: PageSectionDraft[] = getPublishablePageSections(sectionState);

  return {
    source: "published",
    page: toPublishedSummary(definition),
    seoHero: {
      pageSlug: definition.slug,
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
    },
    sections,
    definitionsByKey: getPageSectionDefinitionMap(definition.slug),
    sectionsByKey: new Map(sections.map((section) => [section.key, section])),
    publishedAt: row.publishedAt,
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: null,
    publishedByName: null,
  };
}

function getPublishedPageWriteValues(
  definition: FixedPageDefinition,
  seoHero: PageSeoHeroValues,
  sectionState: PageSectionsDraftState,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: definition.key,
    slug: definition.slug,
    label: definition.label,
    publicPath: definition.publicPath,
    seoTitle: seoHero.seoTitle,
    metaDescription: seoHero.metaDescription,
    heroEyebrow: seoHero.heroEyebrow,
    heroTitle: seoHero.heroTitle,
    heroDescription: seoHero.heroDescription,
    primaryCtaLabel: seoHero.primaryCtaLabel,
    primaryCtaHref: seoHero.primaryCtaHref,
    secondaryCtaLabel: seoHero.secondaryCtaLabel,
    secondaryCtaHref: seoHero.secondaryCtaHref,
    heroMediaRef: seoHero.heroMediaRef,
    sectionsPublished: resolvePageSectionsDraft(definition.slug, sectionState),
    publishedByUserId: actorUserId,
    publishedAt,
  };
}

function getPublishedPageConflictSet(
  values: ReturnType<typeof getPublishedPageWriteValues>,
) {
  return {
    label: values.label,
    publicPath: values.publicPath,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    heroEyebrow: values.heroEyebrow,
    heroTitle: values.heroTitle,
    heroDescription: values.heroDescription,
    primaryCtaLabel: values.primaryCtaLabel,
    primaryCtaHref: values.primaryCtaHref,
    secondaryCtaLabel: values.secondaryCtaLabel,
    secondaryCtaHref: values.secondaryCtaHref,
    heroMediaRef: values.heroMediaRef,
    sectionsPublished: values.sectionsPublished,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt,
  };
}

export async function publishFixedPageContent(
  input: PublishFixedPageContentInput,
  options: PublishFixedPageContentOptions,
): Promise<PublishFixedPageContentResult> {
  const pageDefinition = getFixedPublicPageBySlug(input.pageSlug);
  let lastPublishDraft: PagePublishDraftSnapshot | null = null;

  if (!pageDefinition) {
    const fallbackDefinition = getFixedPublicPageBySlug("home")!;

    return {
      success: false,
      draft: getFallbackPublishDraftSnapshot(fallbackDefinition),
      formError: "Trang không thuộc danh sách 6 trang cố định.",
    };
  }

  const publishSnapshot = async (
    database: PageContentWriteClient,
  ): Promise<PublishFixedPageContentResult> => {
    const draft = await getPublishDraftSnapshot(database, pageDefinition);
    lastPublishDraft = draft;
    const validation = validatePublishDraftSnapshot(draft);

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
    const values = getPublishedPageWriteValues(
      pageDefinition,
      validation.values,
      draft.sectionsDraft,
      options.actorUserId,
      publishedAt,
    );

    const previousSnapshot = toPublishedPageRevisionSnapshot(
      await getPublishedPageRevisionRow(database, pageDefinition.slug),
    );

    await database
      .insert(publishedPages)
      .values(values)
      .onConflictDoUpdate({
        target: publishedPages.id,
        set: getPublishedPageConflictSet(values),
      });

    await database
      .insert(pages)
      .values({
        id: pageDefinition.key,
        slug: pageDefinition.slug,
        label: pageDefinition.label,
        publicPath: pageDefinition.publicPath,
        status: "published",
        seoTitle: validation.values.seoTitle,
        metaDescription: validation.values.metaDescription,
        heroEyebrow: validation.values.heroEyebrow,
        heroTitle: validation.values.heroTitle,
        heroDescription: validation.values.heroDescription,
        primaryCtaLabel: validation.values.primaryCtaLabel,
        primaryCtaHref: validation.values.primaryCtaHref,
        secondaryCtaLabel: validation.values.secondaryCtaLabel,
        secondaryCtaHref: validation.values.secondaryCtaHref,
        heroMediaRef: validation.values.heroMediaRef,
        sectionsDraft: draft.sectionsDraft,
        updatedByUserId: options.actorUserId,
        publishedByUserId: options.actorUserId,
        updatedAt: publishedAt,
        publishedAt,
      })
      .onConflictDoUpdate({
        target: pages.id,
        set: {
          status: "published",
          updatedByUserId: options.actorUserId,
          publishedByUserId: options.actorUserId,
          updatedAt: publishedAt,
          publishedAt,
        },
      });

    const newPublishedRow = await getPublishedPageRevisionRow(
      database,
      pageDefinition.slug,
    );
    const newSnapshot = requirePublishedRevisionSnapshot(
      toPublishedPageRevisionSnapshot(newPublishedRow),
    );
    const revisionInput: RecordRevisionInput = {
      entityType: "page_content",
      entityId: pageDefinition.slug,
      entityLabel: pageDefinition.label,
      changeType: "published",
      actorUserId: options.actorUserId,
      previousSnapshot,
      newSnapshot,
    };

    if (options.recordRevisionFn) {
      await options.recordRevisionFn(revisionInput);
    } else {
      await recordRevision(revisionInput, { dbClient: database });
    }

    return {
      success: true,
      publishedValues: toPublishedFixedPageContentModel(
        pageDefinition,
        newPublishedRow!,
      ),
      message: "Nội dung trang công khai đã được cập nhật.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishSnapshot(options.dbClient);
    }

    return await withPageContentPublishWrite(publishSnapshot);
  } catch {
    return {
      success: false,
      draft: lastPublishDraft ?? getFallbackPublishDraftSnapshot(pageDefinition),
      formError: publishFailureMessage,
      retryable: true,
    };
  }
}

export async function updatePageSeoHeroDraft(
  input: UpdatePageSeoHeroDraftInput,
  options: UpdatePageSeoHeroDraftOptions,
): Promise<UpdatePageSeoHeroDraftResult> {
  const pageDefinition = getFixedPublicPageBySlug(input.pageSlug);
  const values = toPageSeoHeroValues(input);

  if (!pageDefinition) {
    return {
      success: false,
      values,
      formError: "Trang không thuộc danh sách 6 trang cố định.",
    };
  }

  const persistDraft = async (
    database: PageContentWriteClient,
  ): Promise<UpdatePageSeoHeroDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const previousSnapshot = toRevisionSnapshot(
      await getPageSeoHeroRevisionRow(database, pageDefinition.slug),
    );
    const defaults = getDefaultPageSeoHeroValues(pageDefinition.slug);
    const insertValues = {
      id: pageDefinition.key,
      slug: pageDefinition.slug,
      label: pageDefinition.label,
      publicPath: pageDefinition.publicPath,
      status: "draft",
      seoTitle: values.seoTitle,
      metaDescription: values.metaDescription,
      heroEyebrow: values.heroEyebrow,
      heroTitle: values.heroTitle,
      heroDescription: values.heroDescription,
      primaryCtaLabel: values.primaryCtaLabel,
      primaryCtaHref: values.primaryCtaHref,
      secondaryCtaLabel: values.secondaryCtaLabel,
      secondaryCtaHref: values.secondaryCtaHref,
      heroMediaRef: values.heroMediaRef,
      updatedByUserId: options.actorUserId,
      updatedAt,
    };

    await database
      .insert(pages)
      .values(insertValues)
      .onConflictDoUpdate({
        target: pages.id,
        set: {
          seoTitle: insertValues.seoTitle,
          metaDescription: insertValues.metaDescription,
          heroEyebrow: insertValues.heroEyebrow,
          heroTitle: insertValues.heroTitle,
          heroDescription: insertValues.heroDescription,
          primaryCtaLabel: insertValues.primaryCtaLabel,
          primaryCtaHref: insertValues.primaryCtaHref,
          secondaryCtaLabel: insertValues.secondaryCtaLabel,
          secondaryCtaHref: insertValues.secondaryCtaHref,
          heroMediaRef: insertValues.heroMediaRef,
          updatedByUserId: insertValues.updatedByUserId,
          updatedAt: insertValues.updatedAt,
        },
      });

    const newSnapshot = toNewRevisionSnapshot(
      {
        ...defaults,
        ...values,
      },
      {
        label: pageDefinition.label,
        publicPath: pageDefinition.publicPath,
        updatedAt,
      },
    );
    const revisionInput: RecordRevisionInput = {
      entityType: "page_content",
      entityId: pageDefinition.slug,
      entityLabel: pageDefinition.label,
      changeType: "draft_saved",
      actorUserId: options.actorUserId,
      previousSnapshot,
      newSnapshot,
    };

    if (options.recordRevisionFn) {
      await options.recordRevisionFn(revisionInput);
    } else {
      await recordRevision(revisionInput, { dbClient: database });
    }

    return {
      success: true,
      values,
      message: "Bản nháp SEO và hero đã được lưu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withPageContentDraftWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function updatePageSectionsDraft(
  input: UpdatePageSectionsDraftInput,
  options: UpdatePageSectionsDraftOptions,
): Promise<UpdatePageSectionsDraftResult> {
  const pageDefinition = getFixedPublicPageBySlug(input.pageSlug);
  const values = toPageSectionsDraftValues(input);

  if (!pageDefinition) {
    return {
      success: false,
      values,
      formError: "Trang không thuộc danh sách 6 trang cố định.",
    };
  }

  const persistDraft = async (
    database: PageContentWriteClient,
  ): Promise<UpdatePageSectionsDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const previousRow = await getPageSectionsRevisionRow(
      database,
      pageDefinition.slug,
    );
    const previousSnapshot = toSectionsRevisionSnapshot(previousRow);
    const sectionsDraft: PageSectionsDraftState = resolvePageSectionsDraft(
      pageDefinition.slug,
      values.sectionsDraft,
    );
    const insertValues = {
      id: pageDefinition.key,
      slug: pageDefinition.slug,
      label: pageDefinition.label,
      publicPath: pageDefinition.publicPath,
      status: "draft",
      sectionsDraft,
      updatedByUserId: options.actorUserId,
      updatedAt,
    };

    await database
      .insert(pages)
      .values(insertValues)
      .onConflictDoUpdate({
        target: pages.id,
        set: {
          sectionsDraft: insertValues.sectionsDraft,
          updatedByUserId: insertValues.updatedByUserId,
          updatedAt: insertValues.updatedAt,
        },
      });

    const newValues: PageSectionsDraftValues = {
      pageSlug: values.pageSlug,
      sectionsDraft,
    };
    const revisionInput: RecordRevisionInput = {
      entityType: "page_content",
      entityId: pageDefinition.slug,
      entityLabel: pageDefinition.label,
      changeType: "draft_saved",
      actorUserId: options.actorUserId,
      previousSnapshot,
      newSnapshot: toNewSectionsRevisionSnapshot(newValues, {
        label: pageDefinition.label,
        publicPath: pageDefinition.publicPath,
        updatedAt,
      }),
    };

    if (options.recordRevisionFn) {
      await options.recordRevisionFn(revisionInput);
    } else {
      await recordRevision(revisionInput, { dbClient: database });
    }

    return {
      success: true,
      values: newValues,
      message: "Bản nháp section đã được lưu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withPageContentDraftWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}
