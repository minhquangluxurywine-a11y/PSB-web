import { and, eq, inArray, or } from "drizzle-orm";

import { db } from "@db/client";
import {
  comparisonTableRows,
  comparisonTables,
  faqs,
  faqPagePlacements,
  freeResources,
  knowledgeCategories,
  knowledgeArticles,
  mediaAssets,
  pages,
  publishedComparisonTables,
  publishedFaqs,
  publishedFaqPagePlacements,
  publishedFaqPageSnapshots,
  publishedFreeResources,
  publishedKnowledgeArticles,
  publishedPages,
  publishedSampleWebsites,
  publishedServicePackages,
  publishedSiteSettings,
  publishedTeamMembers,
  publishedTimelineMilestones,
  sampleWebsites,
  servicePackages,
  siteSettings,
  teamMembers,
  timelineMilestones,
} from "@db/schema";
import { updatePageSeoHeroDraftSchema } from "@server/content/schemas";
import { validateAndNormalizePageSectionsDraft } from "@server/content/page-sections";
import { isFixedPublicPageKey } from "@server/content/page-registry";
import {
  isFaqPageSlug,
  isFaqVisibility,
} from "@server/faqs/schemas";
import {
  saveFreeResourceDraftSchema,
  isFreeResourceFileReference,
  isFreeResourceVisibility,
  isSupportedFreeResourceLeadFormSchema,
} from "@server/free-resources/schemas";
import {
  isKnowledgeArticleStatus,
  saveKnowledgeArticleDraftSchema,
  validateKnowledgeArticlePublishFields,
} from "@server/knowledge/schemas";
import { mediaMetadataInputSchema } from "@server/media/schemas";
import {
  isComparisonTableKey,
  isServicePackageVisibility,
} from "@server/pricing/schemas";
import {
  saveSampleWebsiteDraftSchema,
  isBlankOrSafeSampleLink,
  isBlankOrSampleImageReference,
  isSampleWebsiteVisibility,
} from "@server/samples/schemas";
import {
  updateBrandSeoSettingsSchema,
  updateCompanyContactSettingsSchema,
} from "@server/settings/schemas";
import {
  saveTeamMemberDraftSchema,
  saveTimelineMilestoneDraftSchema,
} from "@server/team-timeline/schemas";
import { getRevisionDetail } from "./queries";
import { recordRevision } from "./service";
import { restoreRevisionInputSchema } from "./schemas";
import type {
  RecordRevisionInput,
  RestorableRevisionEntityType,
  RevisionDetail,
  RevisionEntityType,
  RevisionRestoreResult,
  RevisionRestoreTarget,
  RevisionRestoreValues,
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "./revisions.types";

type DbLike = typeof db;

export interface RestoreAdapterResult {
  previousSnapshot: RevisionSnapshot;
  newSnapshot: RevisionSnapshotPayload;
  targetLabel: string;
}

export interface RestoreAdapterFailure {
  success: false;
  formError: string;
  retryable?: boolean;
  blocked?: boolean;
}

export type RestoreAdapterOutput = RestoreAdapterResult | RestoreAdapterFailure;

interface RestoreAdapterContext {
  revision: RevisionDetail;
  targetState: RevisionRestoreTarget;
  actorUserId: string;
  now: Date;
  dbClient: DbLike;
}

export interface RevisionRestoreAdapter {
  restore(context: RestoreAdapterContext): Promise<RestoreAdapterOutput>;
}

export type RevisionRestoreAdapterMap = Partial<
  Record<RestorableRevisionEntityType, RevisionRestoreAdapter>
>;

interface RestoreRevisionOptions {
  actorUserId: string;
  now?: Date;
  dbClient?: DbLike;
  getRevisionDetailFn?: (id: string) => Promise<RevisionDetail | null>;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
  validateRevisionFn?: (
    revision: RevisionDetail,
    targetState: RevisionRestoreTarget,
  ) => { success: true } | { success: false; formError: string };
  adapterMap?: RevisionRestoreAdapterMap;
}

type TableConfig = {
  table: unknown;
  keyColumn: unknown;
  allowedFields: readonly string[];
  targetLabel: string;
  metadata: "draft" | "published" | "none";
  identityFields?: readonly string[];
  normalize?: (context: TableRestoreValidationContext) =>
    | Record<string, unknown>
    | RestoreAdapterFailure;
  validate?: (context: TableRestoreValidationContext) =>
    | RestoreAdapterFailure
    | null
    | Promise<RestoreAdapterFailure | null>;
};

interface TableRestoreValidationContext {
  revision: RevisionDetail;
  targetState: RevisionRestoreTarget;
  snapshot: RevisionSnapshotPayload;
  values: Record<string, unknown>;
  currentRow: unknown;
  dbClient: DbLike;
}

const RESTORABLE_ENTITY_TYPES = new Set<RevisionEntityType>([
  "global_settings",
  "page_content",
  "service_package",
  "comparison_table",
  "sample_website",
  "knowledge_article",
  "faq",
  "free_resource",
  "media_asset",
  "team_member",
  "timeline_milestone",
]);

const DRAFT_CHANGE_TYPES = new Set(["created", "updated", "draft_saved"]);
const PUBLISHED_CHANGE_TYPES = new Set(["published", "hidden", "unhidden", "archived"]);

const GLOBAL_SETTINGS_FIELDS = [
  "companyName",
  "shortName",
  "slogan",
  "description",
  "hotline",
  "email",
  "address",
  "workingHours",
  "onlineSupportHours",
  "responseCommitment",
  "zaloUrl",
  "facebookUrl",
  "logoRef",
  "faviconRef",
  "defaultSeoTitle",
  "defaultMetaDescription",
] as const;

const PAGE_SEO_HERO_FIELDS = [
  "label",
  "publicPath",
  "seoTitle",
  "metaDescription",
  "heroEyebrow",
  "heroTitle",
  "heroDescription",
  "primaryCtaLabel",
  "primaryCtaHref",
  "secondaryCtaLabel",
  "secondaryCtaHref",
  "heroMediaRef",
] as const;

const DRAFT_PAGE_FIELDS = [
  ...PAGE_SEO_HERO_FIELDS,
  "status",
  "sectionsDraft",
] as const;

const PUBLISHED_PAGE_FIELDS = [
  ...PAGE_SEO_HERO_FIELDS,
  "sectionsPublished",
] as const;

const SERVICE_PACKAGE_FIELDS = [
  "name",
  "price",
  "audience",
  "description",
  "features",
  "isFeatured",
  "ctaLabel",
  "ctaHref",
  "visibility",
  "displayOrder",
] as const;

const SAMPLE_FIELDS = [
  "name",
  "industry",
  "priceFrom",
  "shortDescription",
  "thumbnailRef",
  "desktopImageRef",
  "mobileImageRef",
  "demoHref",
  "quoteCtaLabel",
  "quoteCtaHref",
  "visibility",
  "displayOrder",
] as const;

const DRAFT_KNOWLEDGE_FIELDS = [
  "title",
  "slug",
  "categoryId",
  "excerpt",
  "content",
  "featuredImageRef",
  "seoTitle",
  "metaDescription",
  "status",
] as const;

const PUBLISHED_KNOWLEDGE_FIELDS = [
  ...DRAFT_KNOWLEDGE_FIELDS,
  "isFeatured",
  "featuredOrder",
] as const;

const FREE_RESOURCE_FIELDS = [
  "name",
  "description",
  "fileRef",
  "visibility",
  "leadFormSchema",
  "leadFormTitle",
  "leadFormDescription",
  "leadFormSubmitLabel",
  "leadFormPrivacyNote",
] as const;

const TEAM_FIELDS = [
  "name",
  "roleTitle",
  "imageRef",
  "expertise",
  "shortDescription",
  "visibility",
  "displayOrder",
] as const;

const TIMELINE_FIELDS = [
  "periodLabel",
  "title",
  "description",
  "visibility",
  "displayOrder",
] as const;

const MEDIA_FIELDS = [
  "label",
  "altText",
] as const;

const snapshotSchemaDriftMessage =
  "Snapshot revision khong con khop schema hien tai; restore da bi chan de tranh ghi du lieu loi.";

function blockedRestore(formError: string): RestoreAdapterFailure {
  return {
    success: false,
    blocked: true,
    formError,
  };
}

function schemaDrift(entityLabel = "Snapshot") {
  return blockedRestore(`${entityLabel}: ${snapshotSchemaDriftMessage}`);
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  );
}

function isIntegerInRange(value: unknown, min: number, max: number) {
  return Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
}

function isOptionalTextWithin(value: unknown, max: number) {
  return typeof value === "string" && value.length <= max;
}

function safeSnapshotText(snapshot: RevisionSnapshotPayload, field: string) {
  const value = snapshot[field];

  return typeof value === "string" ? value : "";
}

function snapshotTextField(
  snapshot: RevisionSnapshotPayload,
  field: string,
  max = 2048,
) {
  if (!Object.prototype.hasOwnProperty.call(snapshot, field)) {
    return { present: false as const };
  }

  const value = snapshot[field];

  if (typeof value !== "string" || value.length > max) {
    return { present: true as const, valid: false as const };
  }

  return { present: true as const, valid: true as const, value: value.trim() };
}

function pickNormalizedFields(
  values: Record<string, unknown>,
  allowedFields: readonly string[],
) {
  return pickSnapshotFields(values as RevisionSnapshotPayload, allowedFields);
}

function ensureSnapshotStringFields(
  snapshot: RevisionSnapshotPayload,
  fields: readonly string[],
  entityLabel: string,
) {
  for (const field of fields) {
    if (
      Object.prototype.hasOwnProperty.call(snapshot, field) &&
      snapshot[field] !== null &&
      typeof snapshot[field] !== "string"
    ) {
      return schemaDrift(`${entityLabel} ${field}`);
    }
  }

  return null;
}

function ensureSnapshotEntityIdentity(
  revision: RevisionDetail,
  snapshot: RevisionSnapshotPayload,
  identityFields: readonly string[] = ["id"],
) {
  for (const field of identityFields) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, field)) {
      continue;
    }

    const value = snapshot[field];

    if (typeof value !== "string" || value !== revision.entityId) {
      return schemaDrift(`${revision.entityType} ${field}`);
    }
  }

  return null;
}

function normalizeGlobalSettingsSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const companyResult = updateCompanyContactSettingsSchema.safeParse(snapshot);
  const brandResult = updateBrandSeoSettingsSchema.safeParse(snapshot);

  if (!companyResult.success || !brandResult.success) {
    return schemaDrift("Global Settings");
  }

  return pickNormalizedFields(
    {
      ...companyResult.data,
      ...brandResult.data,
    },
    GLOBAL_SETTINGS_FIELDS,
  );
}

function normalizePageSnapshot({
  revision,
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  const pageSlug =
    typeof snapshot.pageSlug === "string"
      ? snapshot.pageSlug
      : typeof snapshot.slug === "string"
        ? snapshot.slug
        : revision.entityId;

  if (pageSlug !== revision.entityId) {
    return schemaDrift("Page Content pageSlug");
  }

  if (!isFixedPublicPageKey(pageSlug)) {
    return blockedRestore("Page Content snapshot khong thuoc 6 trang co dinh hien tai.");
  }

  const seoResult = updatePageSeoHeroDraftSchema.safeParse({
    pageSlug,
    seoTitle: safeSnapshotText(snapshot, "seoTitle"),
    metaDescription: safeSnapshotText(snapshot, "metaDescription"),
    heroEyebrow: safeSnapshotText(snapshot, "heroEyebrow"),
    heroTitle: safeSnapshotText(snapshot, "heroTitle"),
    heroDescription: safeSnapshotText(snapshot, "heroDescription"),
    primaryCtaLabel: safeSnapshotText(snapshot, "primaryCtaLabel"),
    primaryCtaHref: safeSnapshotText(snapshot, "primaryCtaHref"),
    secondaryCtaLabel: safeSnapshotText(snapshot, "secondaryCtaLabel"),
    secondaryCtaHref: safeSnapshotText(snapshot, "secondaryCtaHref"),
    heroMediaRef: safeSnapshotText(snapshot, "heroMediaRef"),
  });

  if (!seoResult.success) {
    return schemaDrift("Page Content");
  }

  const values: Record<string, unknown> = pickNormalizedFields(
    seoResult.data,
    PAGE_SEO_HERO_FIELDS,
  );

  for (const field of ["label", "publicPath"] as const) {
    const result = snapshotTextField(snapshot, field, 2048);

    if (result.present && !result.valid) {
      return schemaDrift("Page Content");
    }

    if (result.present) {
      values[field] = result.value;
    }
  }

  if (targetState === "draft") {
    if (typeof snapshot.status === "string") {
      if (snapshot.status !== "draft" && snapshot.status !== "published") {
        return schemaDrift("Page Content status");
      }

      values.status = snapshot.status;
    }

    const sections = snapshot.sectionsDraft ?? snapshot.sectionsPublished;

    if (sections !== undefined) {
      const sectionsResult = validateAndNormalizePageSectionsDraft(pageSlug, sections);

      if (!sectionsResult.success || !sectionsResult.value) {
        return schemaDrift("Page Content sections");
      }

      values.sectionsDraft = sectionsResult.value;
    }

    return values;
  }

  if (snapshot.sectionsPublished === undefined) {
    return blockedRestore("Published Page Content snapshot thieu sectionsPublished.");
  }

  const sectionsResult = validateAndNormalizePageSectionsDraft(
    pageSlug,
    snapshot.sectionsPublished,
  );

  if (!sectionsResult.success || !sectionsResult.value) {
    return schemaDrift("Page Content sections");
  }

  values.sectionsPublished = sectionsResult.value;

  return values;
}

function validateGlobalSettingsSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const companyResult = updateCompanyContactSettingsSchema.safeParse(snapshot);
  const brandResult = updateBrandSeoSettingsSchema.safeParse(snapshot);

  if (!companyResult.success || !brandResult.success) {
    return schemaDrift("Global Settings");
  }

  return null;
}

function validatePageSnapshot({
  revision,
  targetState,
  snapshot,
  values,
}: TableRestoreValidationContext) {
  const pageSlug =
    typeof snapshot.pageSlug === "string"
      ? snapshot.pageSlug
      : typeof snapshot.slug === "string"
        ? snapshot.slug
        : revision.entityId;

  if (!isFixedPublicPageKey(pageSlug)) {
    return blockedRestore("Page Content snapshot khong thuoc 6 trang co dinh hien tai.");
  }

  const seoResult = updatePageSeoHeroDraftSchema.safeParse({
    pageSlug,
    seoTitle: safeSnapshotText(snapshot, "seoTitle"),
    metaDescription: safeSnapshotText(snapshot, "metaDescription"),
    heroEyebrow: safeSnapshotText(snapshot, "heroEyebrow"),
    heroTitle: safeSnapshotText(snapshot, "heroTitle"),
    heroDescription: safeSnapshotText(snapshot, "heroDescription"),
    primaryCtaLabel: safeSnapshotText(snapshot, "primaryCtaLabel"),
    primaryCtaHref: safeSnapshotText(snapshot, "primaryCtaHref"),
    secondaryCtaLabel: safeSnapshotText(snapshot, "secondaryCtaLabel"),
    secondaryCtaHref: safeSnapshotText(snapshot, "secondaryCtaHref"),
    heroMediaRef: safeSnapshotText(snapshot, "heroMediaRef"),
  });

  if (!seoResult.success) {
    return schemaDrift("Page Content");
  }

  if (typeof values.status === "string" && values.status !== "draft" && values.status !== "published") {
    return schemaDrift("Page Content");
  }

  const sections =
    targetState === "published"
      ? snapshot.sectionsPublished
      : snapshot.sectionsDraft ?? snapshot.sectionsPublished;

  if (targetState === "published" && sections === undefined) {
    return blockedRestore("Published Page Content snapshot thieu sectionsPublished.");
  }

  if (sections !== undefined) {
    const sectionsResult = validateAndNormalizePageSectionsDraft(pageSlug, sections);

    if (!sectionsResult.success) {
      return schemaDrift("Page Content sections");
    }
  }

  return null;
}

function normalizeServicePackageSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const values: Record<string, unknown> = {};
  const textFields = [
    "name",
    "price",
    "audience",
    "description",
    "ctaLabel",
    "ctaHref",
  ] as const;

  for (const field of textFields) {
    const result = snapshotTextField(
      snapshot,
      field,
      field === "description" ? 600 : 2048,
    );

    if (result.present && !result.valid) {
      return schemaDrift("Service Package");
    }

    if (result.present) {
      values[field] = result.value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(snapshot, "features")) {
    if (!isStringArray(snapshot.features)) {
      return schemaDrift("Service Package features");
    }

    values.features = snapshot.features.map((item) => item.trim()).filter(Boolean);
  }

  if (Object.prototype.hasOwnProperty.call(snapshot, "isFeatured")) {
    if (typeof snapshot.isFeatured !== "boolean") {
      return schemaDrift("Service Package isFeatured");
    }

    values.isFeatured = snapshot.isFeatured;
  }

  if (Object.prototype.hasOwnProperty.call(snapshot, "visibility")) {
    if (typeof snapshot.visibility !== "string" || !isServicePackageVisibility(snapshot.visibility)) {
      return schemaDrift("Service Package visibility");
    }

    values.visibility = snapshot.visibility;
  }

  if (Object.prototype.hasOwnProperty.call(snapshot, "displayOrder")) {
    if (!isIntegerInRange(snapshot.displayOrder, 0, 9999)) {
      return schemaDrift("Service Package displayOrder");
    }

    values.displayOrder = Number(snapshot.displayOrder);
  }

  return values;
}

function validateServicePackageSnapshot({
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  const requiredTexts = targetState === "published" ? ["name", "price"] : [];
  const textFields = ["name", "price", "audience", "description", "ctaLabel", "ctaHref"];

  for (const field of textFields) {
    if (field in snapshot && !isOptionalTextWithin(snapshot[field], field === "description" ? 600 : 2048)) {
      return schemaDrift("Service Package");
    }
  }

  if (requiredTexts.some((field) => !hasText(snapshot[field]))) {
    return blockedRestore("Service Package snapshot thieu truong bat buoc de restore published.");
  }

  if ("features" in snapshot && !isStringArray(snapshot.features)) {
    return schemaDrift("Service Package features");
  }

  if ("isFeatured" in snapshot && typeof snapshot.isFeatured !== "boolean") {
    return schemaDrift("Service Package isFeatured");
  }

  if (typeof snapshot.visibility === "string" && !isServicePackageVisibility(snapshot.visibility)) {
    return schemaDrift("Service Package visibility");
  }

  if ("displayOrder" in snapshot && !isIntegerInRange(snapshot.displayOrder, 0, 9999)) {
    return schemaDrift("Service Package displayOrder");
  }

  const ctaLabel = safeSnapshotText(snapshot, "ctaLabel");
  const ctaHref = safeSnapshotText(snapshot, "ctaHref");

  if ((ctaLabel && !ctaHref) || (!ctaLabel && ctaHref)) {
    return blockedRestore("Service Package CTA snapshot khong du cap nhan/URL.");
  }

  return null;
}

function validateSampleWebsiteSnapshot({
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  const requiredForPublished = [
    "name",
    "industry",
    "priceFrom",
    "shortDescription",
    "thumbnailRef",
    "desktopImageRef",
    "mobileImageRef",
    "demoHref",
    "quoteCtaLabel",
    "quoteCtaHref",
  ];

  if (targetState === "published" && requiredForPublished.some((field) => !hasText(snapshot[field]))) {
    return blockedRestore("Sample Website snapshot thieu truong bat buoc de restore published.");
  }

  for (const field of ["thumbnailRef", "desktopImageRef", "mobileImageRef"] as const) {
    const value = safeSnapshotText(snapshot, field);

    if (value && !isBlankOrSampleImageReference(value)) {
      return schemaDrift("Sample Website media");
    }
  }

  const demoHref = safeSnapshotText(snapshot, "demoHref");
  const quoteCtaHref = safeSnapshotText(snapshot, "quoteCtaHref");

  if (demoHref && !isBlankOrSafeSampleLink(demoHref)) {
    return schemaDrift("Sample Website demoHref");
  }

  if (quoteCtaHref && !isBlankOrSafeSampleLink(quoteCtaHref)) {
    return schemaDrift("Sample Website quoteCtaHref");
  }

  if (typeof snapshot.visibility === "string" && !isSampleWebsiteVisibility(snapshot.visibility)) {
    return schemaDrift("Sample Website visibility");
  }

  if ("displayOrder" in snapshot && !isIntegerInRange(snapshot.displayOrder, 0, 9999)) {
    return schemaDrift("Sample Website displayOrder");
  }

  return null;
}

function normalizeSampleWebsiteSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const textFailure = ensureSnapshotStringFields(
    snapshot,
    [
      "name",
      "industry",
      "priceFrom",
      "shortDescription",
      "thumbnailRef",
      "desktopImageRef",
      "mobileImageRef",
      "demoHref",
      "quoteCtaLabel",
      "quoteCtaHref",
      "visibility",
    ],
    "Sample Website",
  );

  if (textFailure) {
    return textFailure;
  }

  const parsed = saveSampleWebsiteDraftSchema.safeParse(snapshot);

  if (!parsed.success) {
    return schemaDrift("Sample Website");
  }

  return pickNormalizedFields(parsed.data, SAMPLE_FIELDS);
}

async function selectKnowledgeCategoryRow(database: DbLike, categoryId: string) {
  const [row] = (await (database as never as {
    select: (selection: unknown) => {
      from: (table: unknown) => {
        where: (condition: unknown) => {
          limit: (limit: number) => Promise<unknown[]>;
        };
      };
    };
  })
    .select({
      id: knowledgeCategories.id,
      visibility: knowledgeCategories.visibility,
    })
    .from(knowledgeCategories)
    .where(eq(knowledgeCategories.id, categoryId))
    .limit(1)) as { id: string; visibility: string }[];

  return row ?? null;
}

async function validateKnowledgeArticleSnapshot({
  targetState,
  snapshot,
  dbClient,
}: TableRestoreValidationContext) {
  const values = {
    id: typeof snapshot.id === "string" ? snapshot.id : undefined,
    title: safeSnapshotText(snapshot, "title"),
    slug: safeSnapshotText(snapshot, "slug"),
    categoryId: safeSnapshotText(snapshot, "categoryId"),
    excerpt: safeSnapshotText(snapshot, "excerpt"),
    content: safeSnapshotText(snapshot, "content"),
    featuredImageRef: safeSnapshotText(snapshot, "featuredImageRef"),
    seoTitle: safeSnapshotText(snapshot, "seoTitle"),
    metaDescription: safeSnapshotText(snapshot, "metaDescription"),
    status: "draft" as const,
  };
  const publishFields = validateKnowledgeArticlePublishFields(values);

  if (!publishFields.success) {
    return schemaDrift("Knowledge Article");
  }

  if (typeof snapshot.status === "string" && !isKnowledgeArticleStatus(snapshot.status)) {
    return schemaDrift("Knowledge Article status");
  }

  if (targetState === "published" && snapshot.status === "draft") {
    return schemaDrift("Knowledge Article status");
  }

  const category = await selectKnowledgeCategoryRow(dbClient, values.categoryId);

  if (!category) {
    return blockedRestore("Knowledge Article category khong con ton tai.");
  }

  if (category.visibility === "archived") {
    return blockedRestore("Knowledge Article category da archive, khong the restore an toan.");
  }

  if (targetState === "published" && category.visibility !== "visible") {
    return blockedRestore("Knowledge Article category khong visible de restore published.");
  }

  return null;
}

function normalizeKnowledgeArticleSnapshot({
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  const textFailure = ensureSnapshotStringFields(
    snapshot,
    [
      "title",
      "slug",
      "categoryId",
      "excerpt",
      "content",
      "featuredImageRef",
      "seoTitle",
      "metaDescription",
      "status",
    ],
    "Knowledge Article",
  );

  if (textFailure) {
    return textFailure;
  }

  const parsed = saveKnowledgeArticleDraftSchema.safeParse(snapshot);

  if (!parsed.success) {
    return schemaDrift("Knowledge Article");
  }

  const values = pickNormalizedFields(parsed.data, DRAFT_KNOWLEDGE_FIELDS);

  if (targetState === "draft") {
    return values;
  }

  if (
    typeof snapshot.status !== "string" ||
    !isKnowledgeArticleStatus(snapshot.status) ||
    snapshot.status === "draft"
  ) {
    return schemaDrift("Knowledge Article status");
  }

  values.status = snapshot.status;

  if (Object.prototype.hasOwnProperty.call(snapshot, "isFeatured")) {
    if (typeof snapshot.isFeatured !== "boolean") {
      return schemaDrift("Knowledge Article isFeatured");
    }

    values.isFeatured = snapshot.isFeatured;
  }

  if (Object.prototype.hasOwnProperty.call(snapshot, "featuredOrder")) {
    if (
      snapshot.featuredOrder !== null &&
      !isIntegerInRange(snapshot.featuredOrder, 0, 9999)
    ) {
      return schemaDrift("Knowledge Article featuredOrder");
    }

    values.featuredOrder = snapshot.featuredOrder;
  }

  return values;
}

function validateFreeResourceSnapshot({
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  if (typeof snapshot.visibility === "string" && !isFreeResourceVisibility(snapshot.visibility)) {
    return schemaDrift("Free Resource visibility");
  }

  const fileRef = safeSnapshotText(snapshot, "fileRef");
  const leadFormSchema = safeSnapshotText(snapshot, "leadFormSchema");

  if (fileRef && !isFreeResourceFileReference(fileRef)) {
    return schemaDrift("Free Resource fileRef");
  }

  if (leadFormSchema && !isSupportedFreeResourceLeadFormSchema(leadFormSchema)) {
    return schemaDrift("Free Resource leadFormSchema");
  }

  if (targetState === "published") {
    const requiredFields = [
      "name",
      "description",
      "fileRef",
      "leadFormSchema",
      "leadFormTitle",
      "leadFormSubmitLabel",
      "leadFormPrivacyNote",
    ];

    if (requiredFields.some((field) => !hasText(snapshot[field]))) {
      return blockedRestore("Free Resource snapshot thieu truong bat buoc de restore published.");
    }
  }

  return null;
}

function normalizeFreeResourceSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const textFailure = ensureSnapshotStringFields(
    snapshot,
    FREE_RESOURCE_FIELDS,
    "Free Resource",
  );

  if (textFailure) {
    return textFailure;
  }

  const parsed = saveFreeResourceDraftSchema.safeParse(snapshot);

  if (!parsed.success) {
    return schemaDrift("Free Resource");
  }

  return pickNormalizedFields(parsed.data, FREE_RESOURCE_FIELDS);
}

function validateTeamMemberSnapshot({
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  const parsed = saveTeamMemberDraftSchema.safeParse({
    id: typeof snapshot.id === "string" ? snapshot.id : undefined,
    name: safeSnapshotText(snapshot, "name"),
    roleTitle: safeSnapshotText(snapshot, "roleTitle"),
    imageRef: safeSnapshotText(snapshot, "imageRef"),
    expertise: Array.isArray(snapshot.expertise) ? snapshot.expertise : [],
    shortDescription: safeSnapshotText(snapshot, "shortDescription"),
    visibility: snapshot.visibility,
    displayOrder: snapshot.displayOrder,
  });

  if (!parsed.success) {
    return schemaDrift("Team Member");
  }

  if (targetState === "published") {
    const values = parsed.data;

    if (
      values.visibility === "draft" ||
      !values.name.trim() ||
      !values.roleTitle.trim() ||
      values.expertise.length === 0 ||
      !values.shortDescription.trim()
    ) {
      return blockedRestore("Team Member snapshot thieu truong bat buoc de restore published.");
    }
  }

  return null;
}

function normalizeTeamMemberSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const textFailure = ensureSnapshotStringFields(
    snapshot,
    ["name", "roleTitle", "imageRef", "shortDescription", "visibility"],
    "Team Member",
  );

  if (textFailure) {
    return textFailure;
  }

  const parsed = saveTeamMemberDraftSchema.safeParse(snapshot);

  if (!parsed.success) {
    return schemaDrift("Team Member");
  }

  return pickNormalizedFields(parsed.data, TEAM_FIELDS);
}

function validateTimelineMilestoneSnapshot({
  targetState,
  snapshot,
}: TableRestoreValidationContext) {
  const parsed = saveTimelineMilestoneDraftSchema.safeParse({
    id: typeof snapshot.id === "string" ? snapshot.id : undefined,
    periodLabel: safeSnapshotText(snapshot, "periodLabel"),
    title: safeSnapshotText(snapshot, "title"),
    description: safeSnapshotText(snapshot, "description"),
    visibility: snapshot.visibility,
    displayOrder: snapshot.displayOrder,
  });

  if (!parsed.success) {
    return schemaDrift("Timeline Milestone");
  }

  if (targetState === "published") {
    const values = parsed.data;

    if (
      values.visibility === "draft" ||
      !values.periodLabel.trim() ||
      !values.title.trim() ||
      !values.description.trim()
    ) {
      return blockedRestore("Timeline Milestone snapshot thieu truong bat buoc de restore published.");
    }
  }

  return null;
}

function normalizeTimelineMilestoneSnapshot({
  snapshot,
}: TableRestoreValidationContext) {
  const textFailure = ensureSnapshotStringFields(
    snapshot,
    ["periodLabel", "title", "description", "visibility"],
    "Timeline Milestone",
  );

  if (textFailure) {
    return textFailure;
  }

  const parsed = saveTimelineMilestoneDraftSchema.safeParse(snapshot);

  if (!parsed.success) {
    return schemaDrift("Timeline Milestone");
  }

  return pickNormalizedFields(parsed.data, TIMELINE_FIELDS);
}

function validateMediaAssetSnapshot({
  snapshot,
  currentRow,
}: TableRestoreValidationContext) {
  if (!isRecord(currentRow) || currentRow.status !== "active") {
    return blockedRestore("Media asset khong active; restore metadata bi chan de khong undelete file.");
  }

  if (!hasText(snapshot.label)) {
    return blockedRestore("Media asset snapshot thieu label metadata.");
  }

  if ("altText" in snapshot && typeof snapshot.altText !== "string" && snapshot.altText !== null) {
    return schemaDrift("Media asset altText");
  }

  return null;
}

function normalizeMediaAssetSnapshot({
  revision,
  snapshot,
}: TableRestoreValidationContext) {
  const textFailure = ensureSnapshotStringFields(
    snapshot,
    ["label"],
    "Media Asset",
  );

  if (textFailure) {
    return textFailure;
  }

  const parsed = mediaMetadataInputSchema.safeParse({
    id: revision.entityId,
    label: snapshot.label,
    altText: snapshot.altText ?? "",
  });

  if (!parsed.success) {
    return schemaDrift("Media Asset");
  }

  return pickNormalizedFields(parsed.data, MEDIA_FIELDS);
}

const MEDIA_REFERENCE_FIELD_KEYS = new Set([
  "mediaRef",
  "reference",
  "imageRef",
  "heroMediaRef",
  "featuredImageRef",
  "thumbnailRef",
  "desktopImageRef",
  "mobileImageRef",
  "fileRef",
  "logoRef",
  "faviconRef",
]);

function collectMediaReferences(
  value: unknown,
  references = new Set<string>(),
  fieldKey?: string,
) {
  if (typeof value === "string") {
    if (fieldKey && MEDIA_REFERENCE_FIELD_KEYS.has(fieldKey) && value.trim()) {
      references.add(value.trim());
    }

    return references;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectMediaReferences(item, references, fieldKey);
    }

    return references;
  }

  if (isRecord(value)) {
    for (const [key, item] of Object.entries(value)) {
      collectMediaReferences(item, references, key);
    }
  }

  return references;
}

async function selectActiveMediaReferenceSet(
  database: DbLike,
  references: readonly string[],
) {
  if (references.length === 0) {
    return new Set<string>();
  }

  const rows = (await (database as never as {
    select: (selection: unknown) => {
      from: (table: unknown) => {
        where: (condition: unknown) => Promise<
          { reference: string; publicPath: string | null }[]
        >;
      };
    };
  })
    .select({
      reference: mediaAssets.reference,
      publicPath: mediaAssets.publicPath,
    })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.status, "active"),
        or(
          inArray(mediaAssets.reference, references as string[]),
          inArray(mediaAssets.publicPath, references as string[]),
        ),
      ),
    )) as { reference: string; publicPath: string | null }[];

  return new Set(
    rows.flatMap((row) => [row.reference, row.publicPath ?? ""]).filter(Boolean),
  );
}

async function validateActiveMediaReferences(
  database: DbLike,
  values: Record<string, unknown>,
) {
  const references = [...collectMediaReferences(values)];

  if (references.length === 0) {
    return null;
  }

  const activeReferences = await selectActiveMediaReferenceSet(database, references);
  const missingReference = references.find((reference) => !activeReferences.has(reference));

  if (missingReference) {
    return blockedRestore(
      `Media/file reference khong con active hoac khong ton tai: ${missingReference}`,
    );
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isAdapterFailure(value: unknown): value is RestoreAdapterFailure {
  return isRecord(value) && value.success === false;
}

function toValues(input: RevisionRestoreValues): RevisionRestoreValues {
  return {
    id: input.id,
    targetState: input.targetState,
    confirmation: input.confirmation,
  };
}

function fieldErrorsFromZod(error: {
  flatten: () => { fieldErrors: Record<string, string[]> };
}) {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors: RevisionRestoreResult["fieldErrors"] = {};

  for (const [field, messages] of Object.entries(flattened)) {
    const message = messages[0];
    if (message) {
      fieldErrors[field as keyof RevisionRestoreValues] = message;
    }
  }

  return fieldErrors;
}

function isConfirmationValid(confirmation: string, revision: RevisionDetail) {
  const normalized = confirmation.trim().toLowerCase();

  return (
    normalized === "restore" ||
    normalized === revision.entityLabel.trim().toLowerCase() ||
    normalized === revision.entityId.trim().toLowerCase()
  );
}

function deriveTargetState(revision: RevisionDetail): RevisionRestoreTarget | null {
  if (DRAFT_CHANGE_TYPES.has(revision.changeType)) {
    return "draft";
  }

  if (PUBLISHED_CHANGE_TYPES.has(revision.changeType)) {
    return "published";
  }

  return null;
}

function ensureRestorableRevision(
  revision: RevisionDetail,
  targetState: RevisionRestoreTarget,
) {
  if (!RESTORABLE_ENTITY_TYPES.has(revision.entityType)) {
    return {
      success: false as const,
      formError: "Revision nay khong nam trong nhom co the khoi phuc an toan.",
    };
  }

  if (!isRecord(revision.newSnapshot)) {
    return {
      success: false as const,
      formError: "Snapshot moi cua revision khong hop le de khoi phuc.",
    };
  }

  if (revision.entityType === "media_asset" && targetState === "published") {
    return {
      success: false as const,
      formError: "Media asset chi ho tro khoi phuc metadata tren ban ghi active.",
    };
  }

  return { success: true as const };
}

export function getRevisionRestoreEligibility(revision: RevisionDetail):
  | { canRestore: true; targetState: RevisionRestoreTarget }
  | { canRestore: false; formError: string } {
  const targetState = deriveTargetState(revision);

  if (!targetState) {
    return {
      canRestore: false,
      formError: "Khong xac dinh duoc trang thai dich cua revision nay.",
    };
  }

  const validation = ensureRestorableRevision(revision, targetState);

  if (!validation.success) {
    return {
      canRestore: false,
      formError: validation.formError,
    };
  }

  if (!defaultAdapterMap[revision.entityType as RestorableRevisionEntityType]) {
    return {
      canRestore: false,
      formError: "Revision nay chi co the xem lai; chua co adapter khoi phuc an toan.",
    };
  }

  return { canRestore: true, targetState };
}

function pickSnapshotFields(
  snapshot: RevisionSnapshotPayload,
  allowedFields: readonly string[],
) {
  const values: Record<string, unknown> = {};

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(snapshot, field)) {
      values[field] = snapshot[field];
    }
  }

  return values;
}

function snapshotForRevision(row: unknown, allowedFields: readonly string[]) {
  if (!isRecord(row)) {
    return null;
  }

  const snapshot = pickSnapshotFields(row, allowedFields);

  return Object.keys(snapshot).length > 0 ? snapshot : null;
}

async function selectCurrentRow(
  database: DbLike,
  table: unknown,
  keyColumn: unknown,
  entityId: string,
) {
  const [row] = (await (database as never as {
    select: () => {
      from: (table: unknown) => {
        where: (condition: unknown) => {
          limit: (limit: number) => Promise<unknown[]>;
        };
      };
    };
  })
    .select()
    .from(table)
    .where(eq(keyColumn as never, entityId))
    .limit(1)) as unknown[];

  return row ?? null;
}

async function updateRow(
  database: DbLike,
  table: unknown,
  keyColumn: unknown,
  entityId: string,
  values: Record<string, unknown>,
) {
  const [row] = (await (database as never as {
    update: (table: unknown) => {
      set: (values: Record<string, unknown>) => {
        where: (condition: unknown) => {
          returning: () => Promise<unknown[]>;
        };
      };
    };
  })
    .update(table)
    .set(values)
    .where(eq(keyColumn as never, entityId))
    .returning()) as unknown[];

  return row ?? null;
}

function createTableRestoreAdapter(
  configByTarget: Record<RevisionRestoreTarget, TableConfig | null>,
): RevisionRestoreAdapter {
  return {
    restore: async ({ revision, targetState, actorUserId, now, dbClient }) => {
      const config = configByTarget[targetState];

      if (!config) {
        return {
          success: false,
          blocked: true,
          formError: "Revision nay chi co the xem lai; khong du dieu kien khoi phuc an toan.",
        };
      }

      if (!isRecord(revision.newSnapshot)) {
        return {
          success: false,
          blocked: true,
          formError: "Snapshot moi cua revision khong hop le de khoi phuc.",
        };
      }

      const identityFailure = ensureSnapshotEntityIdentity(
        revision,
        revision.newSnapshot,
        config.identityFields,
      );

      if (identityFailure) {
        return identityFailure;
      }

      const current = await selectCurrentRow(
        dbClient,
        config.table,
        config.keyColumn,
        revision.entityId,
      );

      if (!current) {
        return {
          success: false,
          blocked: true,
          formError: "Khong tim thay ban ghi hien tai de khoi phuc an toan.",
        };
      }

      const rawValues = pickSnapshotFields(
        revision.newSnapshot,
        config.allowedFields,
      );

      if (Object.keys(rawValues).length === 0) {
        return {
          success: false,
          blocked: true,
          formError: "Snapshot khong co truong nao phu hop voi entity hien tai.",
        };
      }

      const normalizedValues = config.normalize?.({
        revision,
        targetState,
        snapshot: revision.newSnapshot,
        values: rawValues,
        currentRow: current,
        dbClient,
      }) ?? rawValues;

      if (isAdapterFailure(normalizedValues)) {
        return normalizedValues;
      }

      const restoredValues = normalizedValues;

      if (Object.keys(restoredValues).length === 0) {
        return {
          success: false,
          blocked: true,
          formError: "Snapshot khong co truong nao hop le de khoi phuc.",
        };
      }

      const validationFailure = await config.validate?.({
        revision,
        targetState,
        snapshot: revision.newSnapshot,
        values: restoredValues,
        currentRow: current,
        dbClient,
      });

      if (validationFailure) {
        return validationFailure;
      }

      const mediaFailure = await validateActiveMediaReferences(
        dbClient,
        restoredValues,
      );

      if (mediaFailure) {
        return mediaFailure;
      }

      if (config.metadata === "draft") {
        restoredValues.updatedByUserId = actorUserId;
        restoredValues.updatedAt = now;
      }

      if (config.metadata === "published") {
        restoredValues.publishedByUserId = actorUserId;
        restoredValues.publishedAt = now;
        if ("updatedAt" in (current as Record<string, unknown>)) {
          restoredValues.updatedAt = now;
        }
      }

      const updated = await updateRow(
        dbClient,
        config.table,
        config.keyColumn,
        revision.entityId,
        restoredValues,
      );

      if (!updated) {
        return {
          success: false,
          retryable: true,
          formError: "Khong the ghi ban khoi phuc luc nay. Hay thu lai.",
        };
      }

      const previousSnapshot = snapshotForRevision(current, config.allowedFields);
      const newSnapshot =
        snapshotForRevision(updated, config.allowedFields) ?? restoredValues;

      return {
        previousSnapshot,
        newSnapshot,
        targetLabel: config.targetLabel,
      };
    },
  };
}

async function selectRowsByCondition<T>(
  database: DbLike,
  selection: unknown,
  table: unknown,
  condition: unknown,
) {
  return (await (database as never as {
    select: (selection: unknown) => {
      from: (table: unknown) => {
        where: (condition: unknown) => Promise<T[]>;
      };
    };
  })
    .select(selection)
    .from(table)
    .where(condition)) as T[];
}

async function deleteRowsByCondition(
  database: DbLike,
  table: unknown,
  condition: unknown,
) {
  await (database as never as {
    delete: (table: unknown) => {
      where: (condition: unknown) => Promise<unknown>;
    };
  })
    .delete(table)
    .where(condition);
}

async function insertRows(
  database: DbLike,
  table: unknown,
  rows: Record<string, unknown>[],
) {
  if (rows.length === 0) {
    return;
  }

  await (database as never as {
    insert: (table: unknown) => {
      values: (rows: Record<string, unknown>[]) => Promise<unknown>;
    };
  })
    .insert(table)
    .values(rows);
}

async function upsertPublishedFaqPageSnapshots(
  database: DbLike,
  pageSlugs: string[],
  actorUserId: string,
  now: Date,
) {
  if (pageSlugs.length === 0) {
    return;
  }

  await (database as never as {
    insert: (table: unknown) => {
      values: (rows: Record<string, unknown>[]) => {
        onConflictDoUpdate: (config: unknown) => Promise<unknown>;
      };
    };
  })
    .insert(publishedFaqPageSnapshots)
    .values(
      pageSlugs.map((pageSlug) => ({
        pageSlug,
        publishedByUserId: actorUserId,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: publishedFaqPageSnapshots.pageSlug,
      set: {
        publishedByUserId: actorUserId,
        updatedAt: now,
      },
    });
}

async function selectPackageRows(
  database: DbLike,
  targetState: RevisionRestoreTarget,
  packageIds: string[],
) {
  if (packageIds.length === 0) {
    return [];
  }

  const table = targetState === "published" ? publishedServicePackages : servicePackages;
  const idColumn =
    targetState === "published"
      ? publishedServicePackages.id
      : servicePackages.id;
  const visibilityColumn =
    targetState === "published"
      ? publishedServicePackages.visibility
      : servicePackages.visibility;

  return selectRowsByCondition<{ id: string; visibility: string }>(
    database,
    {
      id: idColumn,
      visibility: visibilityColumn,
    },
    table,
    inArray(idColumn as never, packageIds),
  );
}

async function validateSelectedPackages(
  database: DbLike,
  targetState: RevisionRestoreTarget,
  packageIds: string[],
) {
  const packageRows = await selectPackageRows(database, targetState, packageIds);
  const packageById = new Map(packageRows.map((row) => [row.id, row]));

  for (const packageId of packageIds) {
    const row = packageById.get(packageId);

    if (!row) {
      return blockedRestore("Comparison Table selectedPackageIds chua package khong con ton tai.");
    }

    if (targetState === "published" && row.visibility !== "visible") {
      return blockedRestore("Comparison Table selected package khong visible de restore published.");
    }
  }

  return null;
}

function toSnapshotDate(value: unknown) {
  return value instanceof Date
    ? value.toISOString()
    : typeof value === "string"
      ? value
      : null;
}

function parseComparisonDraftSnapshot(
  revision: RevisionDetail,
): RestoreAdapterFailure | {
  tableKey: string;
  title: string;
  selectedPackageIds: string[];
  rows: {
    id: string;
    label: string;
    values: Record<string, string>;
    visibility: string;
    displayOrder: number;
  }[];
} {
  const snapshot = revision.newSnapshot;
  const tableKey =
    typeof snapshot.tableKey === "string" ? snapshot.tableKey : revision.entityId;

  if (tableKey !== revision.entityId) {
    return schemaDrift("Comparison Table tableKey");
  }

  if (!isComparisonTableKey(tableKey)) {
    return schemaDrift("Comparison Table tableKey");
  }

  if (
    !isStringArray(snapshot.selectedPackageIds) ||
    snapshot.selectedPackageIds.length === 0 ||
    new Set(snapshot.selectedPackageIds).size !== snapshot.selectedPackageIds.length
  ) {
    return blockedRestore("Comparison Table snapshot thieu selectedPackageIds.");
  }
  const selectedPackageIds = snapshot.selectedPackageIds;

  if (!Array.isArray(snapshot.rows) || snapshot.rows.length === 0) {
    return blockedRestore("Comparison Table snapshot thieu rows.");
  }

  const rows = snapshot.rows.map((row): typeof snapshot.rows[number] => row);
  const parsedRows = [];

  for (const row of rows) {
    if (!isRecord(row)) {
      return schemaDrift("Comparison Table rows");
    }

    if (
      !hasText(row.id) ||
      typeof row.label !== "string" ||
      !isStringRecord(row.values) ||
      typeof row.visibility !== "string" ||
      !isServicePackageVisibility(row.visibility) ||
      !isIntegerInRange(row.displayOrder, 0, 9999)
    ) {
      return schemaDrift("Comparison Table row");
    }

    parsedRows.push({
      id: row.id,
      label: row.label,
      values: row.values,
      visibility: row.visibility,
      displayOrder: Number(row.displayOrder),
    });
  }

  if (new Set(parsedRows.map((row) => row.id)).size !== parsedRows.length) {
    return schemaDrift("Comparison Table rows");
  }

  if (
    parsedRows.some((row) =>
      !selectedPackageIds.every((packageId) =>
        Object.prototype.hasOwnProperty.call(row.values, packageId),
      ),
    )
  ) {
    return schemaDrift("Comparison Table row values");
  }

  return {
    tableKey,
    title: safeSnapshotText(snapshot, "title"),
    selectedPackageIds,
    rows: parsedRows,
  };
}

function parsePublishedComparisonSnapshot(
  revision: RevisionDetail,
): RestoreAdapterFailure | {
  tableKey: string;
  title: string;
  selectedPackageIds: string[];
  headers: string[];
  rows: { id: string; label: string; values: string[] }[];
} {
  const snapshot = revision.newSnapshot;
  const tableKey =
    typeof snapshot.tableKey === "string" ? snapshot.tableKey : revision.entityId;

  if (tableKey !== revision.entityId) {
    return schemaDrift("Comparison Table tableKey");
  }

  if (!isComparisonTableKey(tableKey)) {
    return schemaDrift("Comparison Table tableKey");
  }

  if (
    !isStringArray(snapshot.selectedPackageIds) ||
    snapshot.selectedPackageIds.length === 0 ||
    new Set(snapshot.selectedPackageIds).size !== snapshot.selectedPackageIds.length ||
    !isStringArray(snapshot.headers) ||
    snapshot.headers.length !== snapshot.selectedPackageIds.length ||
    !Array.isArray(snapshot.rows) ||
    snapshot.rows.length === 0
  ) {
    return schemaDrift("Published Comparison Table");
  }
  const selectedPackageIds = snapshot.selectedPackageIds;

  const rows = [];

  for (const row of snapshot.rows) {
    if (
      !isRecord(row) ||
      !hasText(row.id) ||
      typeof row.label !== "string" ||
      !isStringArray(row.values) ||
      row.values.length !== snapshot.selectedPackageIds.length
    ) {
      return schemaDrift("Published Comparison Table rows");
    }

    rows.push({
      id: row.id,
      label: row.label,
      values: row.values,
    });
  }

  if (new Set(rows.map((row) => row.id)).size !== rows.length) {
    return schemaDrift("Published Comparison Table rows");
  }

  return {
    tableKey,
    title: safeSnapshotText(snapshot, "title"),
    selectedPackageIds,
    headers: snapshot.headers,
    rows,
  };
}

async function selectDraftComparisonSnapshot(database: DbLike, tableKey: string) {
  const current = await selectCurrentRow(
    database,
    comparisonTables,
    comparisonTables.tableKey,
    tableKey,
  );

  if (!isRecord(current)) {
    return null;
  }

  const rows = await selectRowsByCondition<{
    id: string;
    label: string | null;
    values: Record<string, string>;
    visibility: string;
    displayOrder: number;
    updatedAt: Date | null;
    publishedAt: Date | null;
  }>(
    database,
    {
      id: comparisonTableRows.id,
      label: comparisonTableRows.label,
      values: comparisonTableRows.values,
      visibility: comparisonTableRows.visibility,
      displayOrder: comparisonTableRows.displayOrder,
      updatedAt: comparisonTableRows.updatedAt,
      publishedAt: comparisonTableRows.publishedAt,
    },
    comparisonTableRows,
    eq(comparisonTableRows.tableKey, tableKey),
  );

  return {
    tableKey: String(current.tableKey ?? tableKey),
    title: typeof current.title === "string" ? current.title : "",
    selectedPackageIds: isStringArray(current.selectedPackageIds)
      ? current.selectedPackageIds
      : [],
    rows: rows.map((row) => ({
      id: row.id,
      label: row.label ?? "",
      values: row.values,
      visibility: row.visibility,
      displayOrder: row.displayOrder,
      updatedAt: toSnapshotDate(row.updatedAt),
      publishedAt: toSnapshotDate(row.publishedAt),
    })),
    updatedAt: toSnapshotDate(current.updatedAt),
    publishedAt: toSnapshotDate(current.publishedAt),
  };
}

async function selectPublishedComparisonSnapshot(database: DbLike, tableKey: string) {
  const current = await selectCurrentRow(
    database,
    publishedComparisonTables,
    publishedComparisonTables.tableKey,
    tableKey,
  );

  if (!isRecord(current)) {
    return null;
  }

  return {
    tableKey: String(current.tableKey ?? tableKey),
    title: typeof current.title === "string" ? current.title : "",
    selectedPackageIds: isStringArray(current.selectedPackageIds)
      ? current.selectedPackageIds
      : [],
    headers: isStringArray(current.headers) ? current.headers : [],
    rows: Array.isArray(current.rows) ? current.rows : [],
    publishedByUserId:
      typeof current.publishedByUserId === "string"
        ? current.publishedByUserId
        : null,
    publishedAt: toSnapshotDate(current.publishedAt),
  };
}

function createComparisonRestoreAdapter(): RevisionRestoreAdapter {
  return {
    restore: async ({ revision, targetState, actorUserId, now, dbClient }) => {
      if (targetState === "draft") {
        const values = parseComparisonDraftSnapshot(revision);

        if (isAdapterFailure(values)) {
          return values;
        }

        const packageFailure = await validateSelectedPackages(
          dbClient,
          "draft",
          values.selectedPackageIds,
        );

        if (packageFailure) {
          return packageFailure;
        }

        const previousSnapshot = await selectDraftComparisonSnapshot(
          dbClient,
          values.tableKey,
        );

        if (!previousSnapshot) {
          return blockedRestore("Khong tim thay Comparison Table hien tai de restore.");
        }

        const updated = await updateRow(
          dbClient,
          comparisonTables,
          comparisonTables.tableKey,
          values.tableKey,
          {
            title: values.title,
            selectedPackageIds: values.selectedPackageIds,
            updatedByUserId: actorUserId,
            updatedAt: now,
          },
        );

        if (!updated) {
          return {
            success: false,
            retryable: true,
            formError: "Khong the ghi Comparison Table luc nay. Hay thu lai.",
          };
        }

        await deleteRowsByCondition(
          dbClient,
          comparisonTableRows,
          eq(comparisonTableRows.tableKey, values.tableKey),
        );
        await insertRows(
          dbClient,
          comparisonTableRows,
          values.rows.map((row) => ({
            ...row,
            tableKey: values.tableKey,
            updatedByUserId: actorUserId,
            updatedAt: now,
          })),
        );

        return {
          previousSnapshot,
          newSnapshot: {
            ...values,
            updatedAt: now.toISOString(),
          },
          targetLabel: "ban nhap Comparison Table",
        };
      }

      const values = parsePublishedComparisonSnapshot(revision);

      if (isAdapterFailure(values)) {
        return values;
      }

      const packageFailure = await validateSelectedPackages(
        dbClient,
        "published",
        values.selectedPackageIds,
      );

      if (packageFailure) {
        return packageFailure;
      }

      const previousSnapshot = await selectPublishedComparisonSnapshot(
        dbClient,
        values.tableKey,
      );

      if (!previousSnapshot) {
        return blockedRestore("Khong tim thay published Comparison Table hien tai de restore.");
      }

      const updated = await updateRow(
        dbClient,
        publishedComparisonTables,
        publishedComparisonTables.tableKey,
        values.tableKey,
        {
          title: values.title,
          selectedPackageIds: values.selectedPackageIds,
          headers: values.headers,
          rows: values.rows,
          publishedByUserId: actorUserId,
          publishedAt: now,
        },
      );

      if (!updated) {
        return {
          success: false,
          retryable: true,
          formError: "Khong the ghi published Comparison Table luc nay. Hay thu lai.",
        };
      }

      return {
        previousSnapshot,
        newSnapshot: {
          ...values,
          publishedByUserId: actorUserId,
          publishedAt: now.toISOString(),
        },
        targetLabel: "ban published Comparison Table",
      };
    },
  };
}

function parseFaqSnapshot(
  revision: RevisionDetail,
): RestoreAdapterFailure | {
  id: string;
  question: string;
  answer: string;
  visibility: string;
  displayOrder: number;
  pageSlugs: string[];
} {
  const snapshot = revision.newSnapshot;
  const id = typeof snapshot.id === "string" ? snapshot.id : revision.entityId;

  if (id !== revision.entityId) {
    return schemaDrift("FAQ id");
  }

  if (!hasText(id) || !hasText(snapshot.question) || !hasText(snapshot.answer)) {
    return schemaDrift("FAQ");
  }

  if (typeof snapshot.visibility !== "string" || !isFaqVisibility(snapshot.visibility)) {
    return schemaDrift("FAQ visibility");
  }

  if (!isIntegerInRange(snapshot.displayOrder, 0, 9999)) {
    return schemaDrift("FAQ displayOrder");
  }

  if (
    !isStringArray(snapshot.pageSlugs) ||
    snapshot.pageSlugs.length === 0 ||
    !snapshot.pageSlugs.every(isFaqPageSlug) ||
    new Set(snapshot.pageSlugs).size !== snapshot.pageSlugs.length
  ) {
    return blockedRestore("FAQ snapshot thieu pageSlugs hop le.");
  }

  return {
    id,
    question: snapshot.question,
    answer: snapshot.answer,
    visibility: snapshot.visibility,
    displayOrder: Number(snapshot.displayOrder),
    pageSlugs: snapshot.pageSlugs,
  };
}

async function selectFaqSnapshot(
  database: DbLike,
  targetState: RevisionRestoreTarget,
  id: string,
) {
  const table = targetState === "published" ? publishedFaqs : faqs;
  const placementTable =
    targetState === "published" ? publishedFaqPagePlacements : faqPagePlacements;
  const row = await selectCurrentRow(database, table, table.id, id);

  if (!isRecord(row)) {
    return null;
  }

  const placements = await selectRowsByCondition<{ pageSlug: string }>(
    database,
    { pageSlug: placementTable.pageSlug },
    placementTable,
    eq(placementTable.faqId, id),
  );

  return {
    id: String(row.id ?? id),
    question: typeof row.question === "string" ? row.question : "",
    answer: typeof row.answer === "string" ? row.answer : "",
    visibility: typeof row.visibility === "string" ? row.visibility : "",
    displayOrder: typeof row.displayOrder === "number" ? row.displayOrder : 0,
    pageSlugs: placements.map((placement) => placement.pageSlug),
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function createFaqRestoreAdapter(): RevisionRestoreAdapter {
  return {
    restore: async ({ revision, targetState, actorUserId, now, dbClient }) => {
      const values = parseFaqSnapshot(revision);

      if (isAdapterFailure(values)) {
        return values;
      }

      const previousSnapshot = await selectFaqSnapshot(
        dbClient,
        targetState,
        values.id,
      );

      if (!previousSnapshot) {
        return blockedRestore("Khong tim thay FAQ hien tai de restore an toan.");
      }

      if (targetState === "draft") {
        const updated = await updateRow(
          dbClient,
          faqs,
          faqs.id,
          values.id,
          {
            question: values.question,
            answer: values.answer,
            visibility: values.visibility,
            displayOrder: values.displayOrder,
            updatedByUserId: actorUserId,
            updatedAt: now,
          },
        );

        if (!updated) {
          return {
            success: false,
            retryable: true,
            formError: "Khong the ghi FAQ luc nay. Hay thu lai.",
          };
        }

        await deleteRowsByCondition(
          dbClient,
          faqPagePlacements,
          eq(faqPagePlacements.faqId, values.id),
        );
        await insertRows(
          dbClient,
          faqPagePlacements,
          values.pageSlugs.map((pageSlug) => ({
            faqId: values.id,
            pageSlug,
          })),
        );

        return {
          previousSnapshot,
          newSnapshot: {
            ...values,
            updatedAt: now.toISOString(),
          },
          targetLabel: "ban nhap FAQ",
        };
      }

      const updated = await updateRow(
        dbClient,
        publishedFaqs,
        publishedFaqs.id,
        values.id,
        {
          question: values.question,
          answer: values.answer,
          visibility: values.visibility,
          displayOrder: values.displayOrder,
          publishedByUserId: actorUserId,
          updatedAt: now,
          publishedAt: now,
        },
      );

      if (!updated) {
        return {
          success: false,
          retryable: true,
          formError: "Khong the ghi published FAQ luc nay. Hay thu lai.",
        };
      }

      await deleteRowsByCondition(
        dbClient,
        publishedFaqPagePlacements,
        eq(publishedFaqPagePlacements.faqId, values.id),
      );
      await insertRows(
        dbClient,
        publishedFaqPagePlacements,
        values.pageSlugs.map((pageSlug) => ({
          faqId: values.id,
          pageSlug,
        })),
      );
      const previousPageSlugs =
        isRecord(previousSnapshot) && isStringArray(previousSnapshot.pageSlugs)
          ? previousSnapshot.pageSlugs
          : [];
      await upsertPublishedFaqPageSnapshots(
        dbClient,
        [...new Set([...previousPageSlugs, ...values.pageSlugs])],
        actorUserId,
        now,
      );

      return {
        previousSnapshot,
        newSnapshot: {
          ...values,
          publishedByUserId: actorUserId,
          publishedAt: now.toISOString(),
        },
        targetLabel: "ban published FAQ",
      };
    },
  };
}

const defaultAdapterMap: RevisionRestoreAdapterMap = {
  global_settings: createTableRestoreAdapter({
    draft: {
      table: siteSettings,
      keyColumn: siteSettings.id,
      allowedFields: GLOBAL_SETTINGS_FIELDS,
      targetLabel: "ban nhap Global Settings",
      metadata: "draft",
      normalize: normalizeGlobalSettingsSnapshot,
      validate: validateGlobalSettingsSnapshot,
    },
    published: {
      table: publishedSiteSettings,
      keyColumn: publishedSiteSettings.id,
      allowedFields: GLOBAL_SETTINGS_FIELDS,
      targetLabel: "ban published Global Settings",
      metadata: "published",
      normalize: normalizeGlobalSettingsSnapshot,
      validate: validateGlobalSettingsSnapshot,
    },
  }),
  page_content: createTableRestoreAdapter({
    draft: {
      table: pages,
      keyColumn: pages.slug,
      allowedFields: DRAFT_PAGE_FIELDS,
      targetLabel: "ban nhap Page Content",
      metadata: "draft",
      identityFields: ["pageSlug", "slug"],
      normalize: normalizePageSnapshot,
      validate: validatePageSnapshot,
    },
    published: {
      table: publishedPages,
      keyColumn: publishedPages.slug,
      allowedFields: PUBLISHED_PAGE_FIELDS,
      targetLabel: "ban published Page Content",
      metadata: "published",
      identityFields: ["pageSlug", "slug"],
      normalize: normalizePageSnapshot,
      validate: validatePageSnapshot,
    },
  }),
  service_package: createTableRestoreAdapter({
    draft: {
      table: servicePackages,
      keyColumn: servicePackages.id,
      allowedFields: SERVICE_PACKAGE_FIELDS,
      targetLabel: "ban nhap Service Package",
      metadata: "draft",
      normalize: normalizeServicePackageSnapshot,
      validate: validateServicePackageSnapshot,
    },
    published: {
      table: publishedServicePackages,
      keyColumn: publishedServicePackages.id,
      allowedFields: SERVICE_PACKAGE_FIELDS,
      targetLabel: "ban published Service Package",
      metadata: "published",
      normalize: normalizeServicePackageSnapshot,
      validate: validateServicePackageSnapshot,
    },
  }),
  comparison_table: createComparisonRestoreAdapter(),
  sample_website: createTableRestoreAdapter({
    draft: {
      table: sampleWebsites,
      keyColumn: sampleWebsites.id,
      allowedFields: SAMPLE_FIELDS,
      targetLabel: "ban nhap Sample Website",
      metadata: "draft",
      normalize: normalizeSampleWebsiteSnapshot,
      validate: validateSampleWebsiteSnapshot,
    },
    published: {
      table: publishedSampleWebsites,
      keyColumn: publishedSampleWebsites.id,
      allowedFields: SAMPLE_FIELDS,
      targetLabel: "ban published Sample Website",
      metadata: "published",
      normalize: normalizeSampleWebsiteSnapshot,
      validate: validateSampleWebsiteSnapshot,
    },
  }),
  knowledge_article: createTableRestoreAdapter({
    draft: {
      table: knowledgeArticles,
      keyColumn: knowledgeArticles.id,
      allowedFields: DRAFT_KNOWLEDGE_FIELDS,
      targetLabel: "ban nhap Knowledge Article",
      metadata: "draft",
      normalize: normalizeKnowledgeArticleSnapshot,
      validate: validateKnowledgeArticleSnapshot,
    },
    published: {
      table: publishedKnowledgeArticles,
      keyColumn: publishedKnowledgeArticles.id,
      allowedFields: PUBLISHED_KNOWLEDGE_FIELDS,
      targetLabel: "ban published Knowledge Article",
      metadata: "published",
      normalize: normalizeKnowledgeArticleSnapshot,
      validate: validateKnowledgeArticleSnapshot,
    },
  }),
  faq: createFaqRestoreAdapter(),
  free_resource: createTableRestoreAdapter({
    draft: {
      table: freeResources,
      keyColumn: freeResources.id,
      allowedFields: FREE_RESOURCE_FIELDS,
      targetLabel: "ban nhap Free Resource",
      metadata: "draft",
      normalize: normalizeFreeResourceSnapshot,
      validate: validateFreeResourceSnapshot,
    },
    published: {
      table: publishedFreeResources,
      keyColumn: publishedFreeResources.id,
      allowedFields: FREE_RESOURCE_FIELDS,
      targetLabel: "ban published Free Resource",
      metadata: "published",
      normalize: normalizeFreeResourceSnapshot,
      validate: validateFreeResourceSnapshot,
    },
  }),
  team_member: createTableRestoreAdapter({
    draft: {
      table: teamMembers,
      keyColumn: teamMembers.id,
      allowedFields: TEAM_FIELDS,
      targetLabel: "ban nhap Team Member",
      metadata: "draft",
      normalize: normalizeTeamMemberSnapshot,
      validate: validateTeamMemberSnapshot,
    },
    published: {
      table: publishedTeamMembers,
      keyColumn: publishedTeamMembers.id,
      allowedFields: TEAM_FIELDS,
      targetLabel: "ban published Team Member",
      metadata: "published",
      normalize: normalizeTeamMemberSnapshot,
      validate: validateTeamMemberSnapshot,
    },
  }),
  timeline_milestone: createTableRestoreAdapter({
    draft: {
      table: timelineMilestones,
      keyColumn: timelineMilestones.id,
      allowedFields: TIMELINE_FIELDS,
      targetLabel: "ban nhap Timeline Milestone",
      metadata: "draft",
      normalize: normalizeTimelineMilestoneSnapshot,
      validate: validateTimelineMilestoneSnapshot,
    },
    published: {
      table: publishedTimelineMilestones,
      keyColumn: publishedTimelineMilestones.id,
      allowedFields: TIMELINE_FIELDS,
      targetLabel: "ban published Timeline Milestone",
      metadata: "published",
      normalize: normalizeTimelineMilestoneSnapshot,
      validate: validateTimelineMilestoneSnapshot,
    },
  }),
  media_asset: createTableRestoreAdapter({
    draft: {
      table: mediaAssets,
      keyColumn: mediaAssets.id,
      allowedFields: MEDIA_FIELDS,
      targetLabel: "metadata Media Asset",
      metadata: "draft",
      normalize: normalizeMediaAssetSnapshot,
      validate: validateMediaAssetSnapshot,
    },
    published: null,
  }),
};

function canRunTransactionalRestore(database: DbLike) {
  const maybeTransactional = database as DbLike & {
    transaction?: unknown;
  };

  return typeof maybeTransactional.transaction === "function";
}

async function runRestoreOperation<T>(
  database: DbLike,
  operation: (tx: DbLike) => Promise<T>,
) {
  const maybeTransactional = database as DbLike & {
    transaction: <TResult>(operation: (tx: DbLike) => Promise<TResult>) => Promise<TResult>;
  };

  return maybeTransactional.transaction(operation);
}

export async function restoreRevision(
  input: unknown,
  options: RestoreRevisionOptions,
): Promise<RevisionRestoreResult> {
  const parsed = restoreRevisionInputSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      values: {
        id: isRecord(input) && typeof input.id === "string" ? input.id : "",
        targetState:
          isRecord(input) && input.targetState === "published"
            ? "published"
            : isRecord(input) && input.targetState === "draft"
              ? "draft"
              : undefined,
        confirmation:
          isRecord(input) && typeof input.confirmation === "string"
            ? input.confirmation
            : "",
      },
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const values = toValues(parsed.data);
  const database =
    options.dbClient ??
    (options.getRevisionDetailFn && options.recordRevisionFn
      ? ({} as DbLike)
      : db);
  const now = options.now ?? new Date();
  const revision =
    (await options.getRevisionDetailFn?.(values.id)) ??
    (await getRevisionDetail({
      role: "admin",
      id: values.id,
      dbClient: database,
    }));

  if (!revision) {
    return {
      success: false,
      values,
      blocked: true,
      formError: "Khong tim thay revision hoac revision khong con nam trong pham vi khoi phuc.",
    };
  }

  if (!isConfirmationValid(values.confirmation, revision)) {
    return {
      success: false,
      values,
      fieldErrors: {
        confirmation: "Nhap RESTORE, ten noi dung hoac id noi dung de xac nhan.",
      },
    };
  }

  const targetState = deriveTargetState(revision);

  if (!targetState) {
    return {
      success: false,
      values,
      blocked: true,
      formError: "Khong xac dinh duoc trang thai dich cua revision nay.",
    };
  }

  if (values.targetState && values.targetState !== targetState) {
    return {
      success: false,
      values,
      blocked: true,
      fieldErrors: {
        targetState: "Trang thai dich khong duoc phep cho revision nay.",
      },
      formError: "Restore target phai theo loai revision; khong the chon dich khac.",
    };
  }

  const validation =
    options.validateRevisionFn?.(revision, targetState) ??
    ensureRestorableRevision(revision, targetState);

  if (!validation.success) {
    return {
      success: false,
      values,
      blocked: true,
      formError: validation.formError,
    };
  }

  const adapterMap = {
    ...defaultAdapterMap,
    ...options.adapterMap,
  };
  const adapter = adapterMap[revision.entityType as RestorableRevisionEntityType];

  if (!adapter) {
    return {
      success: false,
      values,
      blocked: true,
      formError: "Revision nay chi co the xem lai; chua co adapter khoi phuc an toan.",
    };
  }

  if (!canRunTransactionalRestore(database)) {
    return {
      success: false,
      values,
      retryable: true,
      formError: "Khong the khoi phuc revision vi database client khong ho tro transaction an toan. Hay thu lai sau.",
    };
  }

  try {
    return await runRestoreOperation(database, async (transactionDb) => {
      const adapterResult = await adapter.restore({
        revision,
        targetState,
        actorUserId: options.actorUserId,
        now,
        dbClient: transactionDb,
      });

      if (isAdapterFailure(adapterResult)) {
        return {
          success: false,
          values,
          blocked: adapterResult.blocked,
          retryable: adapterResult.retryable,
          formError: adapterResult.formError,
        };
      }

      const revisionInput: RecordRevisionInput = {
        entityType: revision.entityType,
        entityId: revision.entityId,
        entityLabel: revision.entityLabel,
        changeType: "restored",
        actorUserId: options.actorUserId,
        previousSnapshot: adapterResult.previousSnapshot,
        newSnapshot: adapterResult.newSnapshot,
        createdAt: now,
      };

      if (options.recordRevisionFn) {
        await options.recordRevisionFn(revisionInput);
      } else {
        await recordRevision(revisionInput, { dbClient: transactionDb });
      }

      return {
        success: true,
        values,
        targetLabel: adapterResult.targetLabel,
        message: `Da khoi phuc ${revision.entityLabel} vao ${adapterResult.targetLabel}.`,
      };
    });
  } catch {
    return {
      success: false,
      values,
      retryable: true,
      formError: "Khong the khoi phuc revision luc nay. Hay thu lai.",
    };
  }
}
