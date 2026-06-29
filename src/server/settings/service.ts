import { eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import { publishedSiteSettings, siteSettings } from "@db/schema/settings";
import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import {
  getDefaultCompanyContactSettingsValues,
  getDefaultGlobalSettingsValues,
  getDraftGlobalSettings,
  getPublishDraftSettingsWithMetadata,
  SITE_SETTINGS_ID,
  toPublishedGlobalSettings,
} from "./queries";
import type { PublishDraftSettingsSnapshot } from "./queries";
import {
  updateBrandSeoSettingsSchema,
  updateCompanyContactSettingsSchema,
  type UpdateBrandSeoSettingsInput,
  type UpdateCompanyContactSettingsInput,
} from "./schemas";
import type {
  GlobalSettingsValues,
  PublishBlocker,
  PublishedGlobalSettings,
  PublishGlobalSettingsResult,
  UpdateBrandSeoSettingsResult,
  UpdateCompanyContactSettingsResult,
} from "./settings.types";

const saveFailureMessage = "Chưa lưu được cài đặt. Thử lại.";

const publishFailureMessage =
  "Chưa xuất bản được cài đặt. Thử lại.";
const publishBlockedMessage =
  "Chưa thể xuất bản. Kiểm tra các trường bắt buộc.";

type SettingsInsertClient = Pick<typeof db, "insert">;
type SettingsSelectClient = Pick<typeof db, "select">;
type SettingsReadWriteClient = SettingsInsertClient & SettingsSelectClient;
type PublishDbClient = SettingsInsertClient & Partial<SettingsSelectClient>;

interface UpdateSettingsOptions {
  actorUserId: string;
  dbClient?: PublishDbClient;
}

interface PublishGlobalSettingsOptions {
  actorUserId: string;
  dbClient?: PublishDbClient;
  draft?: GlobalSettingsValues;
  now?: Date;
}

async function withSettingsDraftLock<T>(
  operation: (database: SettingsReadWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-site-settings-draft'))`,
    );

    return operation(tx);
  });
}

function hasSelectClient(database: PublishDbClient): database is SettingsReadWriteClient {
  return typeof database.select === "function";
}

function requireSettingsReadWriteClient(
  database: PublishDbClient,
): SettingsReadWriteClient {
  if (!hasSelectClient(database)) {
    throw new Error("settings revision capture requires a read/write dbClient");
  }

  return database;
}

const publishFieldMeta: Record<
  keyof GlobalSettingsValues,
  Omit<PublishBlocker, "field" | "message">
> = {
  companyName: {
    label: "Tên công ty",
    targetId: "#settings-companyName",
    section: "companyContact",
  },
  shortName: {
    label: "Tên ngắn",
    targetId: "#settings-shortName",
    section: "companyContact",
  },
  slogan: {
    label: "Slogan",
    targetId: "#settings-slogan",
    section: "companyContact",
  },
  description: {
    label: "Mô tả công ty",
    targetId: "#settings-description",
    section: "companyContact",
  },
  hotline: {
    label: "Hotline",
    targetId: "#settings-hotline",
    section: "companyContact",
  },
  email: {
    label: "Email",
    targetId: "#settings-email",
    section: "companyContact",
  },
  address: {
    label: "Địa chỉ",
    targetId: "#settings-address",
    section: "companyContact",
  },
  workingHours: {
    label: "Giờ làm việc",
    targetId: "#settings-workingHours",
    section: "companyContact",
  },
  onlineSupportHours: {
    label: "Giờ hỗ trợ online",
    targetId: "#settings-onlineSupportHours",
    section: "companyContact",
  },
  responseCommitment: {
    label: "Cam kết phản hồi",
    targetId: "#settings-responseCommitment",
    section: "companyContact",
  },
  zaloUrl: {
    label: "URL Zalo",
    targetId: "#brand-seo-zaloUrl",
    section: "brandSeo",
  },
  facebookUrl: {
    label: "URL Facebook",
    targetId: "#brand-seo-facebookUrl",
    section: "brandSeo",
  },
  logoRef: {
    label: "Logo",
    targetId: "#brand-seo-logoRef",
    section: "brandSeo",
  },
  faviconRef: {
    label: "Favicon",
    targetId: "#brand-seo-faviconRef",
    section: "brandSeo",
  },
  defaultSeoTitle: {
    label: "Tiêu đề SEO mặc định",
    targetId: "#brand-seo-defaultSeoTitle",
    section: "brandSeo",
  },
  defaultMetaDescription: {
    label: "Mô tả meta mặc định",
    targetId: "#brand-seo-defaultMetaDescription",
    section: "brandSeo",
  },
};

function getSettingsWriteValues(
  input: UpdateCompanyContactSettingsInput,
  actorUserId: string,
) {
  return {
    id: SITE_SETTINGS_ID,
    companyName: input.companyName,
    shortName: input.shortName,
    slogan: input.slogan,
    description: input.description,
    hotline: input.hotline,
    email: input.email,
    address: input.address,
    workingHours: input.workingHours,
    onlineSupportHours: input.onlineSupportHours,
    responseCommitment: input.responseCommitment,
    updatedByUserId: actorUserId,
    updatedAt: new Date(),
  };
}

function getBrandSeoSettingsWriteValues(
  input: UpdateBrandSeoSettingsInput,
  actorUserId: string,
) {
  return {
    id: SITE_SETTINGS_ID,
    ...getDefaultCompanyContactSettingsValues(),
    zaloUrl: input.zaloUrl,
    facebookUrl: input.facebookUrl,
    logoRef: input.logoRef,
    faviconRef: input.faviconRef,
    defaultSeoTitle: input.defaultSeoTitle,
    defaultMetaDescription: input.defaultMetaDescription,
    updatedByUserId: actorUserId,
    updatedAt: new Date(),
  };
}

function toPublishBlocker(issue: { path: PropertyKey[]; message: string }) {
  const field = issue.path[0] as keyof GlobalSettingsValues | undefined;

  if (!field || !(field in publishFieldMeta)) {
    return null;
  }

  return {
    ...publishFieldMeta[field],
    field,
    message: issue.message,
  };
}

function validatePublishDraft(draft: GlobalSettingsValues) {
  const companyResult = updateCompanyContactSettingsSchema.safeParse(draft);
  const brandResult = updateBrandSeoSettingsSchema.safeParse(draft);

  if (!companyResult.success || !brandResult.success) {
    const issues = [
      ...(companyResult.success ? [] : companyResult.error.issues),
      ...(brandResult.success ? [] : brandResult.error.issues),
    ];
    const blockers = issues.flatMap((issue) => {
      const blocker = toPublishBlocker(issue);

      return blocker ? [blocker] : [];
    });

    return {
      success: false as const,
      blockers,
    };
  }

  return {
    success: true as const,
    values: {
      ...companyResult.data,
      ...brandResult.data,
    },
  };
}

function getPublishedSettingsWriteValues(
  values: GlobalSettingsValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: SITE_SETTINGS_ID,
    companyName: values.companyName,
    shortName: values.shortName,
    slogan: values.slogan,
    description: values.description,
    hotline: values.hotline,
    email: values.email,
    address: values.address,
    workingHours: values.workingHours,
    onlineSupportHours: values.onlineSupportHours,
    responseCommitment: values.responseCommitment,
    zaloUrl: values.zaloUrl,
    facebookUrl: values.facebookUrl,
    logoRef: values.logoRef,
    faviconRef: values.faviconRef,
    defaultSeoTitle: values.defaultSeoTitle,
    defaultMetaDescription: values.defaultMetaDescription,
    publishedByUserId: actorUserId,
    publishedAt,
  };
}

function getPublishedSettingsConflictSet(
  values: ReturnType<typeof getPublishedSettingsWriteValues>,
) {
  return {
    companyName: values.companyName,
    shortName: values.shortName,
    slogan: values.slogan,
    description: values.description,
    hotline: values.hotline,
    email: values.email,
    address: values.address,
    workingHours: values.workingHours,
    onlineSupportHours: values.onlineSupportHours,
    responseCommitment: values.responseCommitment,
    zaloUrl: values.zaloUrl,
    facebookUrl: values.facebookUrl,
    logoRef: values.logoRef,
    faviconRef: values.faviconRef,
    defaultSeoTitle: values.defaultSeoTitle,
    defaultMetaDescription: values.defaultMetaDescription,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt,
  };
}

function toPublishedResultValues(
  values: ReturnType<typeof getPublishedSettingsWriteValues>,
): PublishedGlobalSettings {
  return toPublishedGlobalSettings({
    ...values,
    publishedByEmail: null,
  });
}

type SiteSettingsRevisionRow = Pick<
  typeof siteSettings.$inferSelect,
  | "id"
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
  | "createdAt"
  | "updatedAt"
>;

type PublishedSettingsRevisionRow = Pick<
  typeof publishedSiteSettings.$inferSelect,
  | "id"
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
  | "publishedAt"
>;

async function getDraftSettingsRevisionRow(database: SettingsSelectClient) {
  const [row] = await database
    .select({
      id: siteSettings.id,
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
      createdAt: siteSettings.createdAt,
      updatedAt: siteSettings.updatedAt,
    })
    .from(siteSettings)
    .where(eq(siteSettings.id, SITE_SETTINGS_ID))
    .limit(1);

  return (row as SiteSettingsRevisionRow | undefined) ?? null;
}

async function getPublishedSettingsRevisionRow(database: SettingsSelectClient) {
  const [row] = await database
    .select({
      id: publishedSiteSettings.id,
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
      publishedAt: publishedSiteSettings.publishedAt,
    })
    .from(publishedSiteSettings)
    .where(eq(publishedSiteSettings.id, SITE_SETTINGS_ID))
    .limit(1);

  return (row as PublishedSettingsRevisionRow | undefined) ?? null;
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function toDraftSettingsRevisionSnapshot(
  row: SiteSettingsRevisionRow | null,
): RevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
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
    zaloUrl: row.zaloUrl,
    facebookUrl: row.facebookUrl,
    logoRef: row.logoRef,
    faviconRef: row.faviconRef,
    defaultSeoTitle: row.defaultSeoTitle,
    defaultMetaDescription: row.defaultMetaDescription,
    createdAt: toSnapshotDate(row.createdAt),
    updatedAt: toSnapshotDate(row.updatedAt),
  };
}

function toPublishedSettingsRevisionSnapshot(
  row: PublishedSettingsRevisionRow | null,
): RevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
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
    zaloUrl: row.zaloUrl,
    facebookUrl: row.facebookUrl,
    logoRef: row.logoRef,
    faviconRef: row.faviconRef,
    defaultSeoTitle: row.defaultSeoTitle,
    defaultMetaDescription: row.defaultMetaDescription,
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function requireRevisionSnapshotPayload(
  snapshot: RevisionSnapshot,
  source: string,
): RevisionSnapshotPayload {
  if (!snapshot) {
    throw new Error(`${source} revision snapshot was not persisted`);
  }

  return snapshot;
}

async function recordGlobalSettingsRevision(
  database: SettingsInsertClient,
  {
    actorUserId,
    changeType,
    previousSnapshot,
    newSnapshot,
  }: {
    actorUserId: string;
    changeType: "draft_saved" | "published";
    previousSnapshot: RevisionSnapshot;
    newSnapshot: RevisionSnapshotPayload;
  },
) {
  await recordRevision(
    {
      entityType: "global_settings",
      entityId: SITE_SETTINGS_ID,
      entityLabel: "Global Settings",
      changeType,
      actorUserId,
      previousSnapshot,
      newSnapshot,
    },
    { dbClient: database },
  );
}

async function persistDraftWithRevision(
  database: SettingsReadWriteClient,
  actorUserId: string,
  persist: (database: SettingsInsertClient) => Promise<unknown>,
) {
  const previousSnapshot = toDraftSettingsRevisionSnapshot(
    await getDraftSettingsRevisionRow(database),
  );

  await persist(database);

  const newSnapshot = toDraftSettingsRevisionSnapshot(
    await getDraftSettingsRevisionRow(database),
  );

  await recordGlobalSettingsRevision(database, {
    actorUserId,
    changeType: "draft_saved",
    previousSnapshot,
    newSnapshot: requireRevisionSnapshotPayload(newSnapshot, "site_settings"),
  });
}

export async function updateCompanyContactSettings(
  input: UpdateCompanyContactSettingsInput,
  options: UpdateSettingsOptions,
): Promise<UpdateCompanyContactSettingsResult> {
  const values = getSettingsWriteValues(input, options.actorUserId);
  const persist = (database: SettingsInsertClient) =>
    database
      .insert(siteSettings)
      .values(values)
      .onConflictDoUpdate({
        target: siteSettings.id,
        set: {
          companyName: values.companyName,
          shortName: values.shortName,
          slogan: values.slogan,
          description: values.description,
          hotline: values.hotline,
          email: values.email,
          address: values.address,
          workingHours: values.workingHours,
          onlineSupportHours: values.onlineSupportHours,
          responseCommitment: values.responseCommitment,
          updatedByUserId: values.updatedByUserId,
          updatedAt: values.updatedAt,
        },
      });

  try {
    if (options.dbClient) {
      await persistDraftWithRevision(
        requireSettingsReadWriteClient(options.dbClient),
        options.actorUserId,
        persist,
      );
    } else {
      await withSettingsDraftLock((database) =>
        persistDraftWithRevision(database, options.actorUserId, persist),
      );
    }

    return {
      success: true,
      values: input,
      message: "Bản nháp cài đặt website đã được lưu.",
    };
  } catch {
    return {
      success: false,
      values: input,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function updateBrandSeoSettings(
  input: UpdateBrandSeoSettingsInput,
  options: UpdateSettingsOptions,
): Promise<UpdateBrandSeoSettingsResult> {
  const values = getBrandSeoSettingsWriteValues(input, options.actorUserId);
  const persist = (database: SettingsInsertClient) =>
    database
      .insert(siteSettings)
      .values(values)
      .onConflictDoUpdate({
        target: siteSettings.id,
        set: {
          zaloUrl: values.zaloUrl,
          facebookUrl: values.facebookUrl,
          logoRef: values.logoRef,
          faviconRef: values.faviconRef,
          defaultSeoTitle: values.defaultSeoTitle,
          defaultMetaDescription: values.defaultMetaDescription,
          updatedByUserId: values.updatedByUserId,
          updatedAt: values.updatedAt,
        },
      });

  try {
    if (options.dbClient) {
      await persistDraftWithRevision(
        requireSettingsReadWriteClient(options.dbClient),
        options.actorUserId,
        persist,
      );
    } else {
      await withSettingsDraftLock((database) =>
        persistDraftWithRevision(database, options.actorUserId, persist),
      );
    }

    return {
      success: true,
      values: input,
      message: "Bản nháp nhận diện và SEO đã được lưu.",
    };
  } catch {
    return {
      success: false,
      values: input,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishGlobalSettings(
  options: PublishGlobalSettingsOptions,
): Promise<PublishGlobalSettingsResult> {
  const publishSnapshot = async (
    database: PublishDbClient,
    draftSnapshot: PublishDraftSettingsSnapshot,
  ): Promise<PublishGlobalSettingsResult> => {
    const validation = validatePublishDraft(draftSnapshot.validationValues);

    if (!validation.success) {
      return {
        success: false,
        draft: draftSnapshot.values,
        blockers: validation.blockers,
        formError: publishBlockedMessage,
      };
    }

    const publishedAt = options.now ?? new Date();
    const values = getPublishedSettingsWriteValues(
      validation.values,
      options.actorUserId,
      publishedAt,
    );

    try {
      const revisionDatabase = requireSettingsReadWriteClient(database);
      const previousSnapshot = toPublishedSettingsRevisionSnapshot(
        await getPublishedSettingsRevisionRow(revisionDatabase),
      );

      await revisionDatabase
        .insert(publishedSiteSettings)
        .values(values)
        .onConflictDoUpdate({
          target: publishedSiteSettings.id,
          set: getPublishedSettingsConflictSet(values),
        });

      const newSnapshot = toPublishedSettingsRevisionSnapshot(
        await getPublishedSettingsRevisionRow(revisionDatabase),
      );

      await recordGlobalSettingsRevision(revisionDatabase, {
        actorUserId: options.actorUserId,
        changeType: "published",
        previousSnapshot,
        newSnapshot: requireRevisionSnapshotPayload(
          newSnapshot,
          "published_site_settings",
        ),
      });

      return {
        success: true,
        publishedValues: toPublishedResultValues(values),
        message: "Cài đặt công khai đã được cập nhật.",
      };
    } catch {
      return {
        success: false,
        draft: draftSnapshot.values,
        formError: publishFailureMessage,
        retryable: true,
      };
    }
  };

  try {
    if (options.draft) {
      const draftSnapshot = {
        values: options.draft,
        validationValues: options.draft,
        updatedAt: null,
      };

      if (options.dbClient) {
        return publishSnapshot(options.dbClient, draftSnapshot);
      }

      return await withSettingsDraftLock((database) =>
        publishSnapshot(database, draftSnapshot),
      );
    }

    if (options.dbClient) {
      if (!hasSelectClient(options.dbClient)) {
        throw new Error("publish dbClient must include select when draft is omitted");
      }

      const draftSnapshot = await getPublishDraftSettingsWithMetadata({
        dbClient: options.dbClient,
      });

      return publishSnapshot(options.dbClient, draftSnapshot);
    }

    return await withSettingsDraftLock(async (database) => {
      const draftSnapshot = await getPublishDraftSettingsWithMetadata({
        dbClient: database,
      });

      return publishSnapshot(database, draftSnapshot);
    });
  } catch {
    return {
      success: false,
      draft: await getDraftGlobalSettings().catch(() =>
        getDefaultGlobalSettingsValues(),
      ),
      formError: publishFailureMessage,
      retryable: true,
    };
  }
}
