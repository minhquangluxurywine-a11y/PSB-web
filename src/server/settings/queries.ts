import { eq } from "drizzle-orm";

import { siteConfig } from "@config/site";
import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { publishedSiteSettings, siteSettings } from "@db/schema/settings";
import type {
  BrandSeoSettingsValues,
  CompanyContactSettingsValues,
  GlobalSettingsPublishState,
  GlobalSettingsValues,
  PublishedGlobalSettings,
} from "./settings.types";

export const SITE_SETTINGS_ID = "global";

type SelectDbClient = Pick<typeof db, "select">;

interface SettingsReadOptions {
  dbClient?: SelectDbClient;
}

export interface PublishDraftSettingsSnapshot {
  values: GlobalSettingsValues;
  validationValues: GlobalSettingsValues;
  updatedAt: Date | null;
}

type SiteSettingsRow = Pick<
  typeof siteSettings.$inferSelect,
  | "companyName"
  | "shortName"
  | "slogan"
  | "description"
  | "hotline"
  | "email"
  | "address"
  | "workingHours"
  | "onlineSupportHours"
  | "responseCommitment"
>;

type BrandSeoSettingsRow = Pick<
  typeof siteSettings.$inferSelect,
  | "zaloUrl"
  | "facebookUrl"
  | "logoRef"
  | "faviconRef"
  | "defaultSeoTitle"
  | "defaultMetaDescription"
>;

type DraftGlobalSettingsRow = SiteSettingsRow &
  BrandSeoSettingsRow &
  Pick<typeof siteSettings.$inferSelect, "updatedAt">;

type PublishedSiteSettingsRow = Pick<
  typeof publishedSiteSettings.$inferSelect,
  | "companyName"
  | "shortName"
  | "slogan"
  | "description"
  | "hotline"
  | "email"
  | "address"
  | "workingHours"
  | "onlineSupportHours"
  | "responseCommitment"
  | "zaloUrl"
  | "facebookUrl"
  | "logoRef"
  | "faviconRef"
  | "defaultSeoTitle"
  | "defaultMetaDescription"
  | "publishedByUserId"
  | "publishedAt"
> & {
  publishedByEmail?: string | null;
};

const publishedAtFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function getDefaultCompanyContactSettingsValues(): CompanyContactSettingsValues {
  return {
    companyName: siteConfig.companyName,
    shortName: siteConfig.name,
    slogan: siteConfig.tagline,
    description: siteConfig.description,
    hotline: siteConfig.phone,
    email: siteConfig.email,
    address: siteConfig.address,
    workingHours: siteConfig.workingHours,
    onlineSupportHours: siteConfig.onlineSupport,
    responseCommitment: siteConfig.responseTime,
  };
}

function normalizeOptionalDefaultUrl(value: string | undefined) {
  const normalized = (value ?? "").trim();

  return normalized === "#" ? "" : normalized;
}

export function getDefaultBrandSeoSettingsValues(): BrandSeoSettingsValues {
  return {
    zaloUrl: normalizeOptionalDefaultUrl(siteConfig.zaloUrl),
    facebookUrl: normalizeOptionalDefaultUrl(siteConfig.facebookUrl),
    logoRef: "",
    faviconRef: "",
    defaultSeoTitle: siteConfig.companyName,
    defaultMetaDescription: siteConfig.description,
  };
}

export function getDefaultGlobalSettingsValues(): GlobalSettingsValues {
  return {
    ...getDefaultCompanyContactSettingsValues(),
    ...getDefaultBrandSeoSettingsValues(),
  };
}

export function toCompanyContactSettingsValues(
  row: SiteSettingsRow,
): CompanyContactSettingsValues {
  return {
    companyName: row.companyName,
    shortName: row.shortName,
    slogan: row.slogan,
    description: row.description,
    hotline: row.hotline,
    email: row.email,
    address: row.address,
    workingHours: row.workingHours,
    onlineSupportHours: row.onlineSupportHours,
    responseCommitment: row.responseCommitment,
  };
}

export function toBrandSeoSettingsValues(row: BrandSeoSettingsRow): BrandSeoSettingsValues {
  const defaults = getDefaultBrandSeoSettingsValues();

  return {
    zaloUrl: row.zaloUrl ?? defaults.zaloUrl,
    facebookUrl: row.facebookUrl ?? defaults.facebookUrl,
    logoRef: row.logoRef ?? defaults.logoRef,
    faviconRef: row.faviconRef ?? defaults.faviconRef,
    defaultSeoTitle: row.defaultSeoTitle ?? defaults.defaultSeoTitle,
    defaultMetaDescription:
      row.defaultMetaDescription ?? defaults.defaultMetaDescription,
  };
}

export function toGlobalSettingsValues(
  row: SiteSettingsRow & BrandSeoSettingsRow,
): GlobalSettingsValues {
  return {
    ...toCompanyContactSettingsValues(row),
    ...toBrandSeoSettingsValues(row),
  };
}

function toPublishValidationGlobalSettingsValues(
  row: SiteSettingsRow & BrandSeoSettingsRow,
): GlobalSettingsValues {
  return {
    ...toCompanyContactSettingsValues(row),
    zaloUrl: row.zaloUrl ?? "",
    facebookUrl: row.facebookUrl ?? "",
    logoRef: row.logoRef ?? "",
    faviconRef: row.faviconRef ?? "",
    defaultSeoTitle: row.defaultSeoTitle ?? "",
    defaultMetaDescription: row.defaultMetaDescription ?? "",
  };
}

function getPublishedAtLabel(date: Date | null) {
  return date ? publishedAtFormatter.format(date) : "Chưa xuất bản";
}

function isServerEnvironmentUnavailable(error: unknown) {
  return (
    error instanceof Error &&
    error.message.startsWith("Invalid server environment:")
  );
}

export function toPublishedGlobalSettings(
  row?: PublishedSiteSettingsRow | null,
): PublishedGlobalSettings {
  if (!row) {
    return {
      ...getDefaultGlobalSettingsValues(),
      source: "fallback",
      publishedAt: null,
      publishedAtLabel: getPublishedAtLabel(null),
      publishedByUserId: null,
      publishedByEmail: null,
    };
  }

  return {
    ...toCompanyContactSettingsValues(row),
    ...toBrandSeoSettingsValues(row),
    source: "published",
    publishedAt: row.publishedAt,
    publishedAtLabel: getPublishedAtLabel(row.publishedAt),
    publishedByUserId: row.publishedByUserId ?? null,
    publishedByEmail: row.publishedByEmail ?? null,
  };
}

export async function getCompanyContactSettings() {
  const [row] = await db
    .select({
      companyName: siteSettings.companyName,
      shortName: siteSettings.shortName,
      slogan: siteSettings.slogan,
      description: siteSettings.description,
      hotline: siteSettings.hotline,
      email: siteSettings.email,
      address: siteSettings.address,
      workingHours: siteSettings.workingHours,
      onlineSupportHours: siteSettings.onlineSupportHours,
      responseCommitment: siteSettings.responseCommitment,
    })
    .from(siteSettings)
    .where(eq(siteSettings.id, SITE_SETTINGS_ID))
    .limit(1);

  return row
    ? toCompanyContactSettingsValues(row)
    : getDefaultCompanyContactSettingsValues();
}

export async function getBrandSeoSettings() {
  const [row] = await db
    .select({
      zaloUrl: siteSettings.zaloUrl,
      facebookUrl: siteSettings.facebookUrl,
      logoRef: siteSettings.logoRef,
      faviconRef: siteSettings.faviconRef,
      defaultSeoTitle: siteSettings.defaultSeoTitle,
      defaultMetaDescription: siteSettings.defaultMetaDescription,
    })
    .from(siteSettings)
    .where(eq(siteSettings.id, SITE_SETTINGS_ID))
    .limit(1);

  return row ? toBrandSeoSettingsValues(row) : getDefaultBrandSeoSettingsValues();
}

async function getDraftGlobalSettingsRow({
  dbClient = db,
}: SettingsReadOptions = {}) {
  const [row] = await dbClient
    .select({
      companyName: siteSettings.companyName,
      shortName: siteSettings.shortName,
      slogan: siteSettings.slogan,
      description: siteSettings.description,
      hotline: siteSettings.hotline,
      email: siteSettings.email,
      address: siteSettings.address,
      workingHours: siteSettings.workingHours,
      onlineSupportHours: siteSettings.onlineSupportHours,
      responseCommitment: siteSettings.responseCommitment,
      zaloUrl: siteSettings.zaloUrl,
      facebookUrl: siteSettings.facebookUrl,
      logoRef: siteSettings.logoRef,
      faviconRef: siteSettings.faviconRef,
      defaultSeoTitle: siteSettings.defaultSeoTitle,
      defaultMetaDescription: siteSettings.defaultMetaDescription,
      updatedAt: siteSettings.updatedAt,
    })
    .from(siteSettings)
    .where(eq(siteSettings.id, SITE_SETTINGS_ID))
    .limit(1);

  return row ? (row as DraftGlobalSettingsRow) : null;
}

async function getDraftGlobalSettingsWithMetadata(options: SettingsReadOptions = {}) {
  const draftRow = await getDraftGlobalSettingsRow(options);

  if (!draftRow) {
    return {
      values: getDefaultGlobalSettingsValues(),
      updatedAt: null,
    };
  }

  return {
    values: toGlobalSettingsValues(draftRow),
    updatedAt: draftRow.updatedAt,
  };
}

export async function getDraftGlobalSettings(options: SettingsReadOptions = {}) {
  const draft = await getDraftGlobalSettingsWithMetadata(options);

  return draft.values;
}

export async function getPublishDraftSettingsWithMetadata(
  options: SettingsReadOptions = {},
): Promise<PublishDraftSettingsSnapshot> {
  const draftRow = await getDraftGlobalSettingsRow(options);

  if (!draftRow) {
    const defaults = getDefaultGlobalSettingsValues();

    return {
      values: defaults,
      validationValues: defaults,
      updatedAt: null,
    };
  }

  return {
    values: toGlobalSettingsValues(draftRow),
    validationValues: toPublishValidationGlobalSettingsValues(draftRow),
    updatedAt: draftRow.updatedAt,
  };
}

export async function getPublishedGlobalSettings(options: SettingsReadOptions = {}) {
  const dbClient = options.dbClient ?? db;
  let row: PublishedSiteSettingsRow | undefined;

  try {
    [row] = (await dbClient
      .select({
        companyName: publishedSiteSettings.companyName,
        shortName: publishedSiteSettings.shortName,
        slogan: publishedSiteSettings.slogan,
        description: publishedSiteSettings.description,
        hotline: publishedSiteSettings.hotline,
        email: publishedSiteSettings.email,
        address: publishedSiteSettings.address,
        workingHours: publishedSiteSettings.workingHours,
        onlineSupportHours: publishedSiteSettings.onlineSupportHours,
        responseCommitment: publishedSiteSettings.responseCommitment,
        zaloUrl: publishedSiteSettings.zaloUrl,
        facebookUrl: publishedSiteSettings.facebookUrl,
        logoRef: publishedSiteSettings.logoRef,
        faviconRef: publishedSiteSettings.faviconRef,
        defaultSeoTitle: publishedSiteSettings.defaultSeoTitle,
        defaultMetaDescription: publishedSiteSettings.defaultMetaDescription,
        publishedByUserId: publishedSiteSettings.publishedByUserId,
        publishedAt: publishedSiteSettings.publishedAt,
        publishedByEmail: user.email,
      })
      .from(publishedSiteSettings)
      .leftJoin(user, eq(publishedSiteSettings.publishedByUserId, user.id))
      .where(eq(publishedSiteSettings.id, SITE_SETTINGS_ID))
      .limit(1)) as PublishedSiteSettingsRow[];
  } catch (error) {
    if (!options.dbClient && isServerEnvironmentUnavailable(error)) {
      return toPublishedGlobalSettings();
    }

    throw error;
  }

  return toPublishedGlobalSettings(row);
}

export async function getGlobalSettingsPublishState({
  draftDbClient,
  publishedDbClient,
}: {
  draftDbClient?: SelectDbClient;
  publishedDbClient?: SelectDbClient;
} = {}): Promise<GlobalSettingsPublishState> {
  const [draft, published] = await Promise.all([
    getDraftGlobalSettingsWithMetadata({ dbClient: draftDbClient }),
    getPublishedGlobalSettings({ dbClient: publishedDbClient }),
  ]);

  return {
    draft: draft.values,
    published,
    draftUpdatedAt: draft.updatedAt,
    hasUnpublishedChanges: Boolean(
      draft.updatedAt &&
        (!published.publishedAt || draft.updatedAt > published.publishedAt),
    ),
  };
}
