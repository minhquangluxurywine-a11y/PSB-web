import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getPublishedServicePackages } from "../../src/server/pricing/public";
import {
  archiveServicePackage,
  publishServicePackage,
  saveServicePackageDraft,
  updateServicePackageOrder,
} from "../../src/server/pricing/service";
import { updateServicePackageOrderSchema } from "../../src/server/pricing/schemas";
import type { ServicePackageDraftRow } from "../../src/server/pricing/pricing.types";
import type { RecordRevisionInput } from "../../src/server/revisions/revisions.types";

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

function createQueuedSelectMock(rowsByCall: unknown[][]) {
  const calls = [...rowsByCall];
  const nextRows = () => Promise.resolve(calls.shift() ?? []);
  const limit = () => nextRows();
  const orderBy = () => nextRows();
  const where = () => ({ limit, orderBy });
  const leftJoin = () => ({ leftJoin, where, orderBy });
  const from = () => ({ leftJoin, where, orderBy, limit });

  return {
    select: () => ({ from }),
  };
}

function createMutationMock(rowsBySelect: unknown[][] = [], updateRowsByCall: unknown[][] = []) {
  const inserted: Record<string, unknown>[] = [];
  const updated: Record<string, unknown>[] = [];
  const updateTables: unknown[] = [];
  const selectMock = createQueuedSelectMock(rowsBySelect);
  const updateRows = [...updateRowsByCall];

  return {
    inserted,
    updated,
    updateTables,
    dbClient: {
      ...selectMock,
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          inserted.push(values);

          return {
            onConflictDoUpdate: () => Promise.resolve(),
          };
        },
      }),
      update: (table: unknown) => ({
        set: (values: Record<string, unknown>) => {
          updated.push(values);
          updateTables.push(table);

          return {
            where: () => ({
              returning: () => Promise.resolve(updateRows.shift() ?? [{ id: "updated" }]),
            }),
          };
        },
      }),
    } as never,
  };
}

function getDraftRow(overrides: Partial<ServicePackageDraftRow> = {}) {
  return {
    id: "package-pro",
    name: "Professional",
    price: "19.9tr",
    audience: "Đã có khách hàng",
    description: "Nền tảng bán hàng và xây dựng nội dung đều đặn.",
    features: ["Website", "Blog", "SEO cơ bản"],
    isFeatured: true,
    ctaLabel: "Nhận tư vấn",
    ctaHref: "/lien-he",
    visibility: "visible",
    displayOrder: 20,
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    ...overrides,
  } satisfies ServicePackageDraftRow;
}

test.describe("service package source contracts", () => {
  test("defines schema, migrations, actions and public-safe route imports", () => {
    const schema = readProjectFile("src/db/schema/pricing.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/pricing.ts");
    const pricingPage = readProjectFile("src/pages/admin/pricing/index.astro");
    const servicePackageForm = readProjectFile(
      "src/components/admin/pricing/ServicePackageForm.astro",
    );
    const servicePackageList = readProjectFile(
      "src/components/admin/pricing/ServicePackageList.astro",
    );
    const servicePackageOrderControls = readProjectFile(
      "src/components/admin/pricing/ServicePackageOrderControls.astro",
    );
    const servicePackagePublishPanel = readProjectFile(
      "src/components/admin/pricing/ServicePackagePublishPanel.astro",
    );
    const homePage = readProjectFile("src/pages/index.astro");
    const solutionPage = readProjectFile("src/pages/giai-phap.astro");
    const samplesPage = readProjectFile("src/pages/website-mau.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("service_packages"');
    expect(schema).toContain('pgTable("published_service_packages"');
    expect(schema).toContain('jsonb("features").$type<string[]>()');
    expect(schema).toContain("service_packages_visibility_check");
    expect(schema).toContain("service_packages_visibility_order_idx");
    expect(schemaIndex).toContain('export * from "./pricing"');
    expect(actionsIndex).toContain("pricing");
    expect(actionsSource).toContain("saveServicePackageDraft");
    expect(actionsSource).toContain("publishServicePackage");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(pricingPage).toContain("getServicePackageList");
    expect(pricingPage).toContain("allServicePackages");
    expect(pricingPage).toContain("filteredSaveResult");
    expect(pricingPage).not.toContain("AdminPagePlaceholder");
    expect(servicePackageForm).toContain("data-service-package-draft-form");
    expect(servicePackageForm).toContain("data-service-package-visibility");
    expect(servicePackageList).toContain("globalActionError");
    expect(servicePackageList).toContain("No packages match the");
    expect(servicePackageOrderControls).toContain("name={`displayOrder:${item.id}`}");
    expect(servicePackagePublishPanel).toContain("archiveBound");
    expect(homePage).toContain("@server/pricing/public");
    expect(homePage).toContain("const packageCards = publishedPackages");
    expect(homePage).not.toContain("publishedPackages.slice(servicePackageItems.length)");
    expect(solutionPage).toContain("@server/pricing/public");
    expect(solutionPage).toContain("comparisonHeaders");
    expect(solutionPage).not.toContain("headers={publishedPackages.map");
    expect(samplesPage).toContain("@server/pricing/public");
    expect(samplesPage).toContain("popularPackages.length > 0");
    expect(`${homePage}\n${solutionPage}\n${samplesPage}`).not.toMatch(
      /@server\/pricing\/queries|@db\/schema\/pricing|actions\.pricing/,
    );
    expect(migrations).toContain('CREATE TABLE "service_packages"');
    expect(migrations).toContain('CREATE TABLE "published_service_packages"');
  });

  test("keeps route access scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/pricing")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/pricing")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/pricing")).toBe(false);
  });
});

test.describe("service package services", () => {
  test("saves draft values with normalized features and records a revision", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveServicePackageDraft(
      {
        name: " Professional ",
        price: " 19.9tr ",
        audience: "Đã có khách hàng",
        description: "Nền tảng bán hàng.",
        featuresText: "Website\n\nBlog\nSEO cơ bản",
        isFeatured: true,
        ctaLabel: "Nhận tư vấn",
        ctaHref: "/lien-he",
        visibility: "visible",
        displayOrder: 20,
      },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-22T01:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      name: "Professional",
      price: "19.9tr",
      features: ["Website", "Blog", "SEO cơ bản"],
      isFeatured: true,
      ctaHref: "/lien-he",
      visibility: "visible",
      displayOrder: 20,
      updatedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "service_package",
      entityLabel: "Professional",
      changeType: "draft_saved",
      actorUserId: "user-1",
    });
  });

  test("rejects client-supplied ids when creating a new package", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);

    const result = await saveServicePackageDraft(
      {
        id: "client-picked-id",
        name: "Injected",
        price: "1tr",
        audience: "Audience",
        description: "Description",
        featuresText: "Feature",
        isFeatured: false,
        ctaLabel: "Nhan tu van",
        ctaHref: "/lien-he",
        visibility: "visible",
        displayOrder: 30,
      },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      formError: expect.any(String),
    });
    expect(inserted).toEqual([]);
  });

  test("blocks publish when name, price or CTA are invalid", async () => {
    const draft = getDraftRow({
      name: "",
      price: "",
      ctaLabel: "Nhận tư vấn",
      ctaHref: "javascript:alert(1)",
    });
    const { dbClient, inserted } = createMutationMock([[draft]]);

    const result = await publishServicePackage(
      { id: draft.id },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors).toMatchObject({
      name: expect.any(String),
      price: expect.any(String),
      ctaHref: expect.any(String),
    });
    expect(inserted).toEqual([]);
  });

  test("publishes a package snapshot and records published revision metadata", async () => {
    const draft = getDraftRow();
    const { dbClient, inserted, updated } = createMutationMock([[draft], []]);
    const revisions: RecordRevisionInput[] = [];

    const result = await publishServicePackage(
      { id: draft.id },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-22T02:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      id: "package-pro",
      name: "Professional",
      price: "19.9tr",
      visibility: "visible",
      displayOrder: 20,
      publishedByUserId: "user-1",
    });
    expect(updated[0]).toMatchObject({
      publishedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "service_package",
      entityId: "package-pro",
      entityLabel: "Professional",
      changeType: "published",
      previousSnapshot: null,
    });
    expect(revisions[0]?.newSnapshot).toMatchObject({
      name: "Professional",
      publishedByUserId: "user-1",
    });
  });

  test("syncs published order from all draft packages during publish", async () => {
    const draft = getDraftRow({ id: "package-pro", displayOrder: 30 });
    const basicDraft = getDraftRow({ id: "package-basic", displayOrder: 10 });
    const { dbClient, updated } = createMutationMock([[draft], [], [draft, basicDraft]]);

    const result = await publishServicePackage(
      { id: draft.id },
      {
        actorUserId: "user-1",
        dbClient,
        recordRevisionFn: async () => {},
      },
    );

    expect(result.success).toBe(true);
    expect(updated.slice(1)).toEqual([
      expect.objectContaining({ displayOrder: 30 }),
      expect.objectContaining({ displayOrder: 10 }),
    ]);
  });

  test("returns retryable publish failure when revision recording fails", async () => {
    const draft = getDraftRow();
    const { dbClient } = createMutationMock([[draft], []]);

    const result = await publishServicePackage(
      { id: draft.id },
      {
        actorUserId: "user-1",
        dbClient,
        recordRevisionFn: async () => {
          throw new Error("revision failure");
        },
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
      draft: expect.objectContaining({ id: draft.id }),
    });
  });

  test("archives package as a soft state and records an archived revision", async () => {
    const draft = getDraftRow();
    const { dbClient, updated } = createMutationMock([[draft]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await archiveServicePackage(
      { id: draft.id },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-22T03:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(updated[0]).toMatchObject({
      visibility: "archived",
      updatedByUserId: "user-1",
    });
    expect(updated).toHaveLength(1);
    expect(revisions[0]).toMatchObject({
      entityType: "service_package",
      entityId: draft.id,
      changeType: "archived",
    });
  });

  test("rejects empty, duplicate, and stale package order updates", async () => {
    const dynamicOrderResult = updateServicePackageOrderSchema.safeParse({
      "displayOrder:package-pro": "10",
    });

    expect(dynamicOrderResult.success).toBe(true);
    if (dynamicOrderResult.success) {
      expect(dynamicOrderResult.data.order).toEqual([
        { id: "package-pro", displayOrder: 10 },
      ]);
    }

    expect(
      updateServicePackageOrderSchema.safeParse({
        "displayOrder:package-pro": "",
      }).success,
    ).toBe(false);
    expect(
      updateServicePackageOrderSchema.safeParse({
        "displayOrder:package-pro": "10.5",
      }).success,
    ).toBe(false);
    expect(updateServicePackageOrderSchema.safeParse({ orderJson: "[]" }).success).toBe(false);
    expect(
      updateServicePackageOrderSchema.safeParse({
        orderJson: JSON.stringify([
          { id: "package-pro", displayOrder: 10 },
          { id: "package-pro", displayOrder: 20 },
        ]),
      }).success,
    ).toBe(false);

    const { dbClient } = createMutationMock([], [[]]);
    const result = await updateServicePackageOrder(
      {
        order: [{ id: "missing-package", displayOrder: 10 }],
      },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
    });
  });
});

test.describe("published package public helper", () => {
  test("returns fallback packages before the first publish", async () => {
    const result = await getPublishedServicePackages({
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(result.source).toBe("fallback");
    expect(result.packages.length).toBeGreaterThan(0);
    expect(result.packages[0]).toHaveProperty("name");
  });

  test("filters hidden and archived published packages out of public output", async () => {
    const rows = [
      getDraftRow({
        id: "visible-package",
        name: "Visible",
        visibility: "visible",
        publishedByUserId: "user-1",
        publishedAt: new Date("2026-06-22T02:00:00.000Z"),
      }),
      getDraftRow({
        id: "hidden-package",
        name: "Hidden",
        visibility: "hidden",
        publishedByUserId: "user-1",
        publishedAt: new Date("2026-06-22T02:00:00.000Z"),
      }),
      getDraftRow({
        id: "archived-package",
        name: "Archived",
        visibility: "archived",
        publishedByUserId: "user-1",
        publishedAt: new Date("2026-06-22T02:00:00.000Z"),
      }),
    ];

    const result = await getPublishedServicePackages({
      dbClient: createQueuedSelectMock([rows]) as never,
    });

    expect(result.source).toBe("published");
    expect(result.packages.map((item) => item.name)).toEqual(["Visible"]);
  });
});
