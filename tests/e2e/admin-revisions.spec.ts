import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { createRevisionDiff } from "../../src/server/revisions/diff";
import {
  getAllowedRevisionEntityTypes,
  getRevisionList,
} from "../../src/server/revisions/queries";
import { restoreRevisionInputSchema } from "../../src/server/revisions/schemas";
import { recordRevision } from "../../src/server/revisions/service";
import { restoreRevision } from "../../src/server/revisions/restore";
import { REVISION_CHANGE_TYPES } from "../../src/server/revisions/revisions.types";
import {
  publishGlobalSettings,
  updateCompanyContactSettings,
} from "../../src/server/settings/service";
import {
  closeTestDb,
  ensureRoleTestAccount,
  hasRoleTestCredentials,
  TEST_ADMIN_EMAIL,
  TEST_ADMIN_PASSWORD,
  TEST_EDITOR_EMAIL,
  TEST_EDITOR_PASSWORD,
  TEST_SALES_EMAIL,
  TEST_SALES_PASSWORD,
} from "../support/admin-account";

const revisionsEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

let revisionsReady = false;
let revisionsSetupError: unknown;

function readProjectFile(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function readDrizzleMigrations() {
  return readdirSync(join(process.cwd(), "drizzle"))
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort()
    .map((fileName) => readProjectFile(`drizzle/${fileName}`))
    .join("\n");
}

function createSelectMock(rows: unknown[]) {
  return {
    select: () => ({
      from: () => ({
        leftJoin: () => ({
          where: () => ({
            orderBy: () => ({
              limit: () => Promise.resolve(rows),
            }),
            limit: () => Promise.resolve(rows),
          }),
        }),
        where: () => ({
          orderBy: () => ({
            limit: () => Promise.resolve(rows),
          }),
          limit: () => Promise.resolve(rows),
        }),
      }),
    }),
  } as never;
}

function createSettingsRevisionMock(rows: Array<Record<string, unknown> | null>) {
  const inserted: Record<string, unknown>[] = [];
  const selectRows = [...rows];

  return {
    inserted,
    dbClient: {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: () => {
              const row = selectRows.shift();

              return Promise.resolve(row ? [row] : []);
            },
          }),
        }),
      }),
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          inserted.push(values);

          if ("entityType" in values) {
            return Promise.resolve();
          }

          return {
            onConflictDoUpdate: () => Promise.resolve(),
          };
        },
      }),
    } as never,
  };
}

function createRestoreRowMock(currentRow: Record<string, unknown> | null) {
  const updates: Record<string, unknown>[] = [];
  const dbClient = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(currentRow ? [currentRow] : []),
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        updates.push(values);

        return {
          where: () => ({
            returning: () =>
              Promise.resolve(currentRow ? [{ ...currentRow, ...values }] : []),
          }),
        };
      },
    }),
    transaction: async <T>(operation: (tx: unknown) => Promise<T>) =>
      operation(dbClient),
  };

  return {
    updates,
    dbClient: dbClient as never,
  };
}

function createTransactionalNoopDb() {
  const dbClient = {
    transaction: async <T>(operation: (tx: unknown) => Promise<T>) =>
      operation(dbClient),
  };

  return dbClient as never;
}

function createRestoreRowWithMediaMock(
  currentRow: Record<string, unknown> | null,
  activeReferences: string[],
) {
  const updates: Record<string, unknown>[] = [];
  const dbClient = {
    select: (selection?: unknown) => {
      if (selection) {
        return {
          from: () => ({
            where: () =>
              Promise.resolve(
                activeReferences.map((reference) => ({
                  reference,
                  publicPath: reference,
                })),
              ),
          }),
        };
      }

      return {
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve(currentRow ? [currentRow] : []),
          }),
        }),
      };
    },
    update: () => ({
      set: (values: Record<string, unknown>) => {
        updates.push(values);

        return {
          where: () => ({
            returning: () =>
              Promise.resolve(currentRow ? [{ ...currentRow, ...values }] : []),
          }),
        };
      },
    }),
    transaction: async <T>(operation: (tx: unknown) => Promise<T>) =>
      operation(dbClient),
  };

  return {
    updates,
    dbClient: dbClient as never,
  };
}

function getValidSettingsInput(runId = "revision") {
  return {
    companyName: `PSB ${runId}`,
    shortName: "PSB",
    slogan: "Personal brand systems",
    description: "PSB builds focused web systems.",
    hotline: "0353 6688 23",
    email: `revision-${runId}@example.com`,
    address: "102 To Huu",
    workingHours: "Mon-Fri 08:00-17:30",
    onlineSupportHours: "18:00-22:00",
    responseCommitment: "Within 24 hours",
  };
}

function getValidBrandSeoInput(runId = "revision") {
  return {
    zaloUrl: `https://zalo.me/psb-${runId}`,
    facebookUrl: `https://facebook.com/psb.${runId}`,
    logoRef: "",
    faviconRef: "",
    defaultSeoTitle: `PSB ${runId}`,
    defaultMetaDescription: `Default PSB metadata ${runId}.`,
  };
}

function skipWhenRevisionsUnavailable() {
  test.skip(!revisionsReady, "Database-backed revisions E2E environment is required");
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

async function expectDirectRestoreDenied(
  browser: Browser,
  email: string,
  password: string,
) {
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await signIn(page, email, password);

    const response = await page.request.post("/_actions/revisions.restoreRevision", {
      form: {
        id: "revision-direct-submit-denied",
        confirmation: "RESTORE",
      },
    });

    expect([401, 403]).toContain(response.status());
  } finally {
    await context.close();
  }
}

test.describe("admin revisions model", () => {
  test("keeps Revision History visible only to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/revisions")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/revisions")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/revisions")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/revisions/")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/revisions-old")).toBe(false);
  });

  test("defines role-safe entity access without lead or user-management data", () => {
    expect(getAllowedRevisionEntityTypes("admin")).toEqual([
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
    expect(getAllowedRevisionEntityTypes("editor")).toEqual([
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
    expect(getAllowedRevisionEntityTypes("sales")).toEqual([]);
  });

  test("supports restored revision change type for restore audit records", () => {
    expect(REVISION_CHANGE_TYPES).toContain("restored");
  });

  test("schema and migrations include the revisions table contract", () => {
    const revisionsSchema = readProjectFile("src/db/schema/revisions.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const migrations = readDrizzleMigrations();

    expect(schemaIndex).toContain('export * from "./revisions"');
    expect(revisionsSchema).toContain('pgTable("revisions"');
    expect(revisionsSchema).toContain('jsonb("previous_snapshot").$type<RevisionSnapshot>()');
    expect(revisionsSchema).toContain('jsonb("new_snapshot").$type<RevisionSnapshotPayload>()');
    expect(revisionsSchema).toContain('createdByUserId: text("created_by_user_id").references');
    expect(revisionsSchema).toContain('onDelete: "set null"');
    expect(revisionsSchema).toContain("revisions_created_at_idx");
    expect(revisionsSchema).toContain("revisions_entity_type_created_at_idx");
    expect(revisionsSchema).toContain("revisions_entity_lookup_idx");
    expect(migrations).toContain('CREATE TABLE "revisions"');
    expect(migrations).toContain('"previous_snapshot" jsonb');
    expect(migrations).toContain('"new_snapshot" jsonb NOT NULL');
    expect(migrations).toContain('FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null');
    expect(migrations).toContain('CREATE INDEX "revisions_created_at_idx"');
    expect(migrations).toContain('CREATE INDEX "revisions_entity_type_created_at_idx"');
    expect(migrations).toContain('CREATE INDEX "revisions_entity_lookup_idx"');
  });

  test("recordRevision writes the complete revision payload", async () => {
    let insertedValues: Record<string, unknown> | null = null;

    await recordRevision(
      {
        id: "revision-1",
        entityType: "global_settings",
        entityId: "global",
        entityLabel: "Global Settings",
        changeType: "draft_saved",
        actorUserId: "user-1",
        previousSnapshot: { companyName: "Before" },
        newSnapshot: { companyName: "After" },
        createdAt: new Date("2026-06-21T01:00:00.000Z"),
      },
      {
        dbClient: {
          insert: () => ({
            values: (values: Record<string, unknown>) => {
              insertedValues = values;

              return Promise.resolve();
            },
          }),
        } as never,
      },
    );

    expect(insertedValues).toMatchObject({
      id: "revision-1",
      entityType: "global_settings",
      entityId: "global",
      entityLabel: "Global Settings",
      changeType: "draft_saved",
      createdByUserId: "user-1",
      previousSnapshot: { companyName: "Before" },
      newSnapshot: { companyName: "After" },
      createdAt: new Date("2026-06-21T01:00:00.000Z"),
    });
  });

  test("recordRevision rejects missing new snapshots before the DB write", async () => {
    let insertCalled = false;

    await expect(
      recordRevision(
        {
          id: "revision-null-new",
          entityType: "global_settings",
          entityId: "global",
          entityLabel: "Global Settings",
          changeType: "updated",
          actorUserId: "user-1",
          previousSnapshot: { companyName: "Before" },
          newSnapshot: null as never,
        },
        {
          dbClient: {
            insert: () => {
              insertCalled = true;
              throw new Error("should not insert a null new snapshot");
            },
          } as never,
        },
      ),
    ).rejects.toThrow("newSnapshot");

    expect(insertCalled).toBe(false);
  });

  test("revision list defaults to newest-first rows and author labels", async () => {
    const rows = [
      {
        id: "revision-new",
        entityType: "page_content",
        entityId: "home",
        entityLabel: "Home",
        changeType: "updated",
        createdAt: new Date("2026-06-21T02:00:00.000Z"),
        createdByUserId: "user-1",
        createdByEmail: "editor@example.com",
        createdByName: "Editor",
      },
    ];

    const list = await getRevisionList({
      role: "editor",
      dbClient: createSelectMock(rows),
    });

    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: "revision-new",
      entityType: "page_content",
      entityLabel: "Home",
      createdByEmail: "editor@example.com",
      createdByName: "Editor",
    });
    expect(list[0]?.createdAtLabel).toEqual(expect.any(String));
  });

  test("revision query source applies type filters, role filters, newest order and bounded limit", () => {
    const queries = readProjectFile("src/server/revisions/queries.ts");

    expect(queries).toContain("inArray(revisions.entityType");
    expect(queries).toContain("eq(revisions.entityType");
    expect(queries).toContain("orderBy(desc(revisions.createdAt))");
    expect(queries).toContain("Math.min(Math.max(pageSize, 1), 100)");
    expect(queries).toContain("const DEFAULT_REVISION_PAGE_SIZE = 25");
  });

  test("settings draft save records previous and new persisted snapshots after write", async () => {
    const previousRow = {
      ...getValidSettingsInput("before"),
      ...getValidBrandSeoInput("before"),
      updatedByUserId: "user-old",
      createdAt: new Date("2026-06-20T01:00:00.000Z"),
      updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    };
    const newRow = {
      ...getValidSettingsInput("after"),
      ...getValidBrandSeoInput("before"),
      updatedByUserId: "user-1",
      createdAt: previousRow.createdAt,
      updatedAt: new Date("2026-06-21T01:00:00.000Z"),
    };
    const { dbClient, inserted } = createSettingsRevisionMock([previousRow, newRow]);

    const result = await updateCompanyContactSettings(getValidSettingsInput("after"), {
      actorUserId: "user-1",
      dbClient,
    });

    expect(result.success).toBe(true);
    const revisionValues = inserted.find((values) => "entityType" in values);
    expect(revisionValues).toMatchObject({
      entityType: "global_settings",
      entityId: "global",
      entityLabel: "Global Settings",
      changeType: "draft_saved",
      createdByUserId: "user-1",
    });
    expect(revisionValues?.previousSnapshot).toMatchObject({
      companyName: previousRow.companyName,
    });
    expect(revisionValues?.newSnapshot).toMatchObject({
      companyName: newRow.companyName,
    });
    expect(revisionValues?.previousSnapshot).not.toHaveProperty("updatedByUserId");
    expect(revisionValues?.newSnapshot).not.toHaveProperty("updatedByUserId");
  });

  test("settings publish records previous and new published snapshots after write", async () => {
    const draft = {
      ...getValidSettingsInput("publish-after"),
      ...getValidBrandSeoInput("publish-after"),
    };
    const previousPublished = {
      ...getValidSettingsInput("publish-before"),
      ...getValidBrandSeoInput("publish-before"),
      publishedByUserId: "user-old",
      publishedAt: new Date("2026-06-20T01:00:00.000Z"),
    };
    const newPublished = {
      ...draft,
      publishedByUserId: "user-1",
      publishedAt: new Date("2026-06-21T02:00:00.000Z"),
    };
    const { dbClient, inserted } = createSettingsRevisionMock([
      previousPublished,
      newPublished,
    ]);

    const result = await publishGlobalSettings({
      actorUserId: "user-1",
      draft,
      now: new Date("2026-06-21T02:00:00.000Z"),
      dbClient,
    });

    expect(result.success).toBe(true);
    const revisionValues = inserted.find((values) => "entityType" in values);
    expect(revisionValues).toMatchObject({
      entityType: "global_settings",
      entityId: "global",
      entityLabel: "Global Settings",
      changeType: "published",
      createdByUserId: "user-1",
    });
    expect(revisionValues?.previousSnapshot).toMatchObject({
      companyName: previousPublished.companyName,
    });
    expect(revisionValues?.newSnapshot).toMatchObject({
      companyName: newPublished.companyName,
    });
    expect(revisionValues?.previousSnapshot).not.toHaveProperty("publishedByUserId");
    expect(revisionValues?.newSnapshot).not.toHaveProperty("publishedByUserId");
  });

  test("settings services do not report success with insert-only clients", async () => {
    const input = getValidSettingsInput("insert-only");
    const draft = {
      ...getValidSettingsInput("publish-insert-only"),
      ...getValidBrandSeoInput("publish-insert-only"),
    };
    let saveInsertCalled = false;
    let publishInsertCalled = false;

    const saveResult = await updateCompanyContactSettings(input, {
      actorUserId: "user-1",
      dbClient: {
        insert: () => {
          saveInsertCalled = true;
          throw new Error("should require snapshot reads first");
        },
      } as never,
    });
    const publishResult = await publishGlobalSettings({
      actorUserId: "user-1",
      draft,
      dbClient: {
        insert: () => {
          publishInsertCalled = true;
          throw new Error("should require snapshot reads first");
        },
      } as never,
    });

    expect(saveResult).toMatchObject({
      success: false,
      values: input,
      retryable: true,
    });
    expect(publishResult).toMatchObject({
      success: false,
      draft,
      retryable: true,
    });
    expect(saveInsertCalled).toBe(false);
    expect(publishInsertCalled).toBe(false);
  });

  test("publish service source keeps explicit draft writes inside the settings lock", () => {
    const settingsService = readProjectFile("src/server/settings/service.ts");

    expect(settingsService).toContain("if (options.draft)");
    expect(settingsService).toContain("withSettingsDraftLock((database) =>");
    expect(settingsService).toContain("publishSnapshot(database, draftSnapshot)");
  });
});

test.describe("admin revision diff and restore contracts", () => {
  test("builds readable before and after diff rows for nested snapshots", () => {
    const diff = createRevisionDiff(
      {
        title: "Before",
        seo: { description: "Old", tags: ["a"] },
        removedOnly: "gone",
      },
      {
        title: "After",
        seo: { description: "Old", tags: ["a", "b"] },
        addedOnly: "new",
      },
    );

    expect(diff).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "addedOnly",
          status: "added",
          afterLabel: '"new"',
        }),
        expect.objectContaining({
          path: "removedOnly",
          status: "removed",
          beforeLabel: '"gone"',
        }),
        expect.objectContaining({
          path: "seo.tags",
          status: "changed",
          beforeLabel: '["a"]',
          afterLabel: '["a","b"]',
        }),
        expect.objectContaining({
          path: "title",
          status: "changed",
          beforeLabel: '"Before"',
          afterLabel: '"After"',
        }),
      ]),
    );
  });

  test("validates restore action input and preserves confirmation values", () => {
    expect(
      restoreRevisionInputSchema.safeParse({
        id: "",
        confirmation: "",
      }).success,
    ).toBe(false);

    const parsed = restoreRevisionInputSchema.safeParse({
      id: "revision-1",
      targetState: "draft",
      confirmation: "RESTORE",
    });

    expect(parsed.success).toBe(true);
    expect(parsed.success ? parsed.data : null).toMatchObject({
      id: "revision-1",
      targetState: "draft",
      confirmation: "RESTORE",
    });
  });

  test("restores a revision through a safe adapter and records restored audit", async () => {
    const writes: unknown[] = [];
    const revisions: unknown[] = [];

    const result = await restoreRevision(
      {
        id: "revision-restore-1",
        targetState: "draft",
        confirmation: "RESTORE",
      },
      {
        actorUserId: "admin-1",
        now: new Date("2026-06-29T02:00:00.000Z"),
        dbClient: createTransactionalNoopDb(),
        getRevisionDetailFn: async () => ({
          id: "revision-restore-1",
          entityType: "global_settings",
          entityId: "global",
          entityLabel: "Global Settings",
          changeType: "draft_saved",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: { companyName: "Before" },
          newSnapshot: {
            companyName: "Restored",
            shortName: "PSB",
            slogan: "Personal brand systems",
            description: "PSB builds focused web systems.",
            hotline: "0353 6688 23",
            email: "restore@example.com",
            address: "102 To Huu",
            workingHours: "Mon-Fri 08:00-17:30",
            onlineSupportHours: "18:00-22:00",
            responseCommitment: "Within 24 hours",
            zaloUrl: "",
            facebookUrl: "",
            logoRef: "",
            faviconRef: "",
            defaultSeoTitle: "",
            defaultMetaDescription: "",
          },
        }),
        adapterMap: {
          global_settings: {
            restore: async ({ revision, actorUserId, now }) => {
              writes.push({ revision, actorUserId, now });

              return {
                previousSnapshot: { companyName: "Current" },
                newSnapshot: revision.newSnapshot,
                targetLabel: "ban nhap",
              };
            },
          },
        },
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result).toMatchObject({
      success: true,
      message: expect.stringContaining("Global Settings"),
    });
    expect(writes).toHaveLength(1);
    expect(revisions).toHaveLength(1);
    expect(revisions[0]).toMatchObject({
      entityType: "global_settings",
      entityId: "global",
      entityLabel: "Global Settings",
      changeType: "restored",
      actorUserId: "admin-1",
      previousSnapshot: { companyName: "Current" },
      newSnapshot: expect.objectContaining({ companyName: "Restored" }),
    });
  });

  test("restores page content through the default adapter and records current snapshots", async () => {
    const now = new Date("2026-06-29T02:30:00.000Z");
    const recorded: unknown[] = [];
    const restoreDb = createRestoreRowMock({
      id: "page-home",
      slug: "home",
      label: "Trang chu",
      publicPath: "/",
      status: "draft",
      seoTitle: "Current SEO",
      metaDescription: "Current meta",
      heroEyebrow: "",
      heroTitle: "Current hero",
      heroDescription: "Current description",
      primaryCtaLabel: "",
      primaryCtaHref: "",
      secondaryCtaLabel: "",
      secondaryCtaHref: "",
      heroMediaRef: "",
      updatedAt: new Date("2026-06-28T02:30:00.000Z"),
      publishedAt: null,
    });

    const result = await restoreRevision(
      {
        id: "revision-page-restore",
        targetState: "draft",
        confirmation: "home",
      },
      {
        actorUserId: "admin-1",
        now,
        dbClient: restoreDb.dbClient,
        getRevisionDetailFn: async () => ({
          id: "revision-page-restore",
          entityType: "page_content",
          entityId: "home",
          entityLabel: "Trang chu",
          changeType: "updated",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            pageSlug: "home",
            label: "Trang chu",
            publicPath: "/",
            status: "draft",
            seoTitle: "Restored SEO",
            metaDescription: "Restored meta",
            heroEyebrow: "",
            heroTitle: "Restored hero",
            heroDescription: "Restored description",
            primaryCtaLabel: "",
            primaryCtaHref: "",
            secondaryCtaLabel: "",
            secondaryCtaHref: "",
            heroMediaRef: "",
          },
        }),
        recordRevisionFn: async (input) => {
          recorded.push(input);
        },
      },
    );

    expect(result).toMatchObject({
      success: true,
      targetLabel: "ban nhap Page Content",
    });
    expect(restoreDb.updates[0]).toMatchObject({
      seoTitle: "Restored SEO",
      updatedByUserId: "admin-1",
      updatedAt: now,
    });
    expect(recorded[0]).toMatchObject({
      entityType: "page_content",
      entityId: "home",
      changeType: "restored",
      previousSnapshot: expect.objectContaining({ seoTitle: "Current SEO" }),
      newSnapshot: expect.objectContaining({ seoTitle: "Restored SEO" }),
    });
  });

  test("restores active media metadata only and blocks deleted media assets", async () => {
    const deletedDb = createRestoreRowMock({
      id: "asset-1",
      status: "deleted",
      label: "Deleted asset",
      altText: "Old alt",
      reference: "/uploads/deleted.png",
    });
    const activeDb = createRestoreRowMock({
      id: "asset-1",
      status: "active",
      label: "Current asset",
      altText: "Current alt",
      reference: "/uploads/current.png",
    });
    const revision = {
      id: "revision-media-restore",
      entityType: "media_asset" as const,
      entityId: "asset-1",
      entityLabel: "Media asset",
      changeType: "updated" as const,
      createdAt: new Date("2026-06-28T01:00:00.000Z"),
      createdAtLabel: "28/06/2026",
      createdByUserId: "editor-1",
      createdByEmail: "editor@example.com",
      createdByName: "Editor",
      previousSnapshot: null,
      newSnapshot: {
        label: "Restored asset",
        altText: "Restored alt",
        status: "deleted",
        reference: "/uploads/old-file.png",
      },
    };

    const blocked = await restoreRevision(
      {
        id: "revision-media-restore",
        targetState: "draft",
        confirmation: "asset-1",
      },
      {
        actorUserId: "admin-1",
        dbClient: deletedDb.dbClient,
        getRevisionDetailFn: async () => revision,
        recordRevisionFn: async () => {},
      },
    );

    expect(blocked).toMatchObject({
      success: false,
      blocked: true,
    });
    expect(deletedDb.updates).toHaveLength(0);

    const recorded: unknown[] = [];
    const restored = await restoreRevision(
      {
        id: "revision-media-restore",
        targetState: "draft",
        confirmation: "asset-1",
      },
      {
        actorUserId: "admin-1",
        dbClient: activeDb.dbClient,
        getRevisionDetailFn: async () => revision,
        recordRevisionFn: async (input) => {
          recorded.push(input);
        },
      },
    );

    expect(restored).toMatchObject({
      success: true,
      targetLabel: "metadata Media Asset",
    });
    expect(activeDb.updates[0]).toMatchObject({
      label: "Restored asset",
      altText: "Restored alt",
      updatedByUserId: "admin-1",
    });
    expect(activeDb.updates[0]).not.toHaveProperty("status");
    expect(activeDb.updates[0]).not.toHaveProperty("reference");
    expect(recorded[0]).toMatchObject({
      entityType: "media_asset",
      changeType: "restored",
      previousSnapshot: { label: "Current asset", altText: "Current alt" },
      newSnapshot: { label: "Restored asset", altText: "Restored alt" },
    });
  });

  test("blocks restore conflicts without target writes or restored revisions", async () => {
    let adapterCalled = false;
    let revisionRecorded = false;

    const result = await restoreRevision(
      {
        id: "revision-conflict",
        confirmation: "RESTORE",
      },
      {
        actorUserId: "admin-1",
        getRevisionDetailFn: async () => ({
          id: "revision-conflict",
          entityType: "knowledge_article",
          entityId: "article-1",
          entityLabel: "Article",
          changeType: "published",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            id: "article-1",
            title: "Article",
            categoryId: "missing-category",
          },
        }),
        adapterMap: {
          knowledge_article: {
            restore: async () => {
              adapterCalled = true;
              return {
                previousSnapshot: null,
                newSnapshot: {},
                targetLabel: "published",
              };
            },
          },
        },
        validateRevisionFn: () => ({
          success: false,
          formError: "Category no longer exists.",
        }),
        recordRevisionFn: async () => {
          revisionRecorded = true;
        },
      },
    );

    expect(result).toMatchObject({
      success: false,
      blocked: true,
      formError: "Category no longer exists.",
    });
    expect(adapterCalled).toBe(false);
    expect(revisionRecorded).toBe(false);
  });

  test("blocks submitted targetState when it disagrees with revision rules", async () => {
    let adapterCalled = false;

    const result = await restoreRevision(
      {
        id: "revision-target-mismatch",
        targetState: "published",
        confirmation: "RESTORE",
      },
      {
        actorUserId: "admin-1",
        getRevisionDetailFn: async () => ({
          id: "revision-target-mismatch",
          entityType: "global_settings",
          entityId: "global",
          entityLabel: "Global Settings",
          changeType: "draft_saved",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            companyName: "Restored",
          },
        }),
        adapterMap: {
          global_settings: {
            restore: async () => {
              adapterCalled = true;

              return {
                previousSnapshot: null,
                newSnapshot: {},
                targetLabel: "published",
              };
            },
          },
        },
      },
    );

    expect(result).toMatchObject({
      success: false,
      blocked: true,
      fieldErrors: {
        targetState: expect.any(String),
      },
    });
    expect(adapterCalled).toBe(false);
  });

  test("requires transaction support before restore writes", async () => {
    let adapterCalled = false;

    const result = await restoreRevision(
      {
        id: "revision-no-transaction",
        confirmation: "RESTORE",
      },
      {
        actorUserId: "admin-1",
        dbClient: {} as never,
        getRevisionDetailFn: async () => ({
          id: "revision-no-transaction",
          entityType: "global_settings",
          entityId: "global",
          entityLabel: "Global Settings",
          changeType: "draft_saved",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            companyName: "Restored",
            shortName: "PSB",
            slogan: "Personal brand systems",
            description: "PSB builds focused web systems.",
            hotline: "0353 6688 23",
            email: "restore@example.com",
            address: "102 To Huu",
            workingHours: "Mon-Fri 08:00-17:30",
            onlineSupportHours: "18:00-22:00",
            responseCommitment: "Within 24 hours",
            zaloUrl: "",
            facebookUrl: "",
            logoRef: "",
            faviconRef: "",
            defaultSeoTitle: "",
            defaultMetaDescription: "",
          },
        }),
        adapterMap: {
          global_settings: {
            restore: async () => {
              adapterCalled = true;

              return {
                previousSnapshot: null,
                newSnapshot: {},
                targetLabel: "draft",
              };
            },
          },
        },
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
    });
    expect(adapterCalled).toBe(false);
  });

  test("blocks snapshot identity mismatches before target writes", async () => {
    const restoreDb = createRestoreRowMock({
      id: "asset-1",
      status: "active",
      label: "Current asset",
      altText: "Current alt",
    });

    const result = await restoreRevision(
      {
        id: "revision-identity-mismatch",
        confirmation: "asset-1",
      },
      {
        actorUserId: "admin-1",
        dbClient: restoreDb.dbClient,
        getRevisionDetailFn: async () => ({
          id: "revision-identity-mismatch",
          entityType: "media_asset",
          entityId: "asset-1",
          entityLabel: "Media asset",
          changeType: "updated",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            id: "other-asset",
            label: "Restored asset",
            altText: "Restored alt",
          },
        }),
        recordRevisionFn: async () => {},
      },
    );

    expect(result).toMatchObject({
      success: false,
      blocked: true,
    });
    expect(restoreDb.updates).toHaveLength(0);
  });

  test("blocks invalid raw snapshot fields instead of writing picked values", async () => {
    const restoreDb = createRestoreRowMock({
      id: "resource-1",
      name: "Current resource",
      description: "Current description",
      fileRef: "",
      visibility: "draft",
      leadFormSchema: "",
      leadFormTitle: "",
      leadFormDescription: "",
      leadFormSubmitLabel: "",
      leadFormPrivacyNote: "",
    });

    const result = await restoreRevision(
      {
        id: "revision-invalid-raw-snapshot",
        confirmation: "resource-1",
      },
      {
        actorUserId: "admin-1",
        dbClient: restoreDb.dbClient,
        getRevisionDetailFn: async () => ({
          id: "revision-invalid-raw-snapshot",
          entityType: "free_resource",
          entityId: "resource-1",
          entityLabel: "Resource",
          changeType: "updated",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            id: "resource-1",
            name: { unsafe: true },
            description: "Restored description",
            fileRef: "",
            visibility: "draft",
            leadFormSchema: "",
            leadFormTitle: "",
            leadFormDescription: "",
            leadFormSubmitLabel: "",
            leadFormPrivacyNote: "",
          } as never,
        }),
        recordRevisionFn: async () => {},
      },
    );

    expect(result).toMatchObject({
      success: false,
      blocked: true,
    });
    expect(restoreDb.updates).toHaveLength(0);
  });

  test("blocks restore when referenced media/file assets are missing", async () => {
    const restoreDb = createRestoreRowWithMediaMock(
      {
        id: "sample-1",
        name: "Current sample",
        industry: "Legal",
        priceFrom: "10m",
        shortDescription: "Current",
        thumbnailRef: "",
        desktopImageRef: "",
        mobileImageRef: "",
        demoHref: "https://example.com",
        quoteCtaLabel: "Lien he",
        quoteCtaHref: "/lien-he",
        visibility: "draft",
        displayOrder: 1,
      },
      [],
    );

    const result = await restoreRevision(
      {
        id: "revision-missing-media",
        confirmation: "sample-1",
      },
      {
        actorUserId: "admin-1",
        dbClient: restoreDb.dbClient,
        getRevisionDetailFn: async () => ({
          id: "revision-missing-media",
          entityType: "sample_website",
          entityId: "sample-1",
          entityLabel: "Sample",
          changeType: "updated",
          createdAt: new Date("2026-06-28T01:00:00.000Z"),
          createdAtLabel: "28/06/2026",
          createdByUserId: "editor-1",
          createdByEmail: "editor@example.com",
          createdByName: "Editor",
          previousSnapshot: null,
          newSnapshot: {
            id: "sample-1",
            name: "Restored sample",
            industry: "Legal",
            priceFrom: "10m",
            shortDescription: "Restored",
            thumbnailRef: "/assets/media/missing-thumb.webp",
            desktopImageRef: "",
            mobileImageRef: "",
            demoHref: "https://example.com",
            quoteCtaLabel: "Lien he",
            quoteCtaHref: "/lien-he",
            visibility: "draft",
            displayOrder: 1,
          },
        }),
        recordRevisionFn: async () => {},
      },
    );

    expect(result).toMatchObject({
      success: false,
      blocked: true,
    });
    expect(result.formError).toContain("/assets/media/missing-thumb.webp");
    expect(restoreDb.updates).toHaveLength(0);
  });
});

test.describe("admin revisions UI contract", () => {
  test("uses readable diff and Admin-only restore affordances", () => {
    const revisionsPage = readProjectFile("src/pages/admin/revisions.astro");
    const revisionActions = readProjectFile("src/actions/revisions.ts");
    const actionIndex = readProjectFile("src/actions/index.ts");
    const restoreService = readProjectFile("src/server/revisions/restore.ts");

    expect(revisionsPage).toContain("requireRole(CONTENT_ADMIN_ROLES");
    expect(revisionsPage).toContain("actions.revisions.restoreRevision");
    expect(revisionsPage).toContain("createRevisionDiff");
    expect(revisionsPage).toContain("getRevisionList");
    expect(revisionsPage).toContain("getRevisionDetail");
    expect(revisionsPage).toContain("AdminPageHeader");
    expect(revisionsPage).toContain("AdminPanel");
    expect(revisionsPage).toContain("AdminEmptyState");
    expect(revisionsPage).toContain("AdminInlineMessage");
    expect(revisionsPage).toContain("AdminStatusBadge");
    expect(revisionsPage).toContain("data-revisions-filter");
    expect(revisionsPage).toContain("data-revisions-list");
    expect(revisionsPage).toContain("data-revision-detail");
    expect(revisionsPage).toContain("data-revision-diff");
    expect(revisionsPage).toContain("data-revision-restore-panel");
    expect(revisionsPage).toContain('method="POST"');
    expect(revisionsPage).toContain("session.user.role === \"admin\"");
    expect(revisionsPage).toContain("admin-button-danger");
    expect(revisionsPage).not.toMatch(/delete revision/i);

    expect(revisionActions).toContain("restoreRevision: defineAction");
    expect(revisionActions).toContain("ADMIN_ONLY_ROLES");
    expect(revisionActions).toContain("restoreRevisionInputSchema");
    expect(actionIndex).toContain('import { revisions } from "./revisions"');
    expect(actionIndex).toContain("revisions,");
    expect(restoreService).toContain("createComparisonRestoreAdapter");
    expect(restoreService).toContain("createFaqRestoreAdapter");
    expect(restoreService).toContain("validateSelectedPackages");
    expect(restoreService).toContain("publishedFaqPageSnapshots");
    expect(restoreService).toContain("validateMediaAssetSnapshot");
  });
});

test.describe("admin revisions by role", () => {
  test.beforeAll(async () => {
    if (revisionsEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        revisionsReady = true;
      } catch (error) {
        revisionsSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed revisions E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(revisionsEnvConfigured).toBe(true);
    expect(revisionsSetupError).toBeUndefined();
    expect(revisionsReady).toBe(true);
  });

  test("Admin can open Revision History and filter recent revisions", async ({
    page,
  }) => {
    skipWhenRevisionsUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/revisions");

    await expect(page.getByRole("heading", { name: "Lịch sử chỉnh sửa" }))
      .toBeVisible();
    await expect(page.locator("[data-revisions-filter]")).toBeVisible();
    await expect(page.getByText("Snapshot read-only")).toBeVisible();

    await page.locator('select[name="entityType"]').selectOption("global_settings");
    await page.getByRole("button", { name: "Lọc" }).click();

    await expect(page).toHaveURL(/entityType=global_settings/);
    await expect(page.locator("[data-revisions-filter]")).toBeVisible();
  });

  test("Editor can open Revision History but Sales is denied without snapshots", async ({
    page,
  }) => {
    skipWhenRevisionsUnavailable();

    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);
    await page.goto("/admin/revisions");

    await expect(page.getByRole("heading", { name: "Lịch sử chỉnh sửa" }))
      .toBeVisible();
    await expect(page.locator("[data-revisions-filter]")).toBeVisible();

    await page.locator('form[action="/admin/logout"] button[type="submit"]').click();
    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/revisions");

    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.locator("[data-revisions-list]")).toHaveCount(0);
    await expect(page.getByText("Snapshot read-only")).toHaveCount(0);
  });

  test("Editor, Sales and unauthenticated users cannot direct-submit restore", async ({
    browser,
    request,
  }) => {
    skipWhenRevisionsUnavailable();

    await expectDirectRestoreDenied(
      browser,
      TEST_EDITOR_EMAIL,
      TEST_EDITOR_PASSWORD,
    );
    await expectDirectRestoreDenied(
      browser,
      TEST_SALES_EMAIL,
      TEST_SALES_PASSWORD,
    );

    const unauthenticatedResponse = await request.post(
      "/_actions/revisions.restoreRevision",
      {
        form: {
          id: "revision-direct-submit-denied",
          confirmation: "RESTORE",
        },
      },
    );

    expect([401, 403]).toContain(unauthenticatedResponse.status());
  });
});
