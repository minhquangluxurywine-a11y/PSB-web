import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getPublishedComparisonTable } from "../../src/server/pricing/public";
import {
  archiveComparisonRow,
  publishComparisonTable,
  saveComparisonTableDraft,
  updateComparisonRowOrder,
} from "../../src/server/pricing/service";
import { updateComparisonRowOrderSchema } from "../../src/server/pricing/schemas";
import type {
  ComparisonTableDraftRow,
  PublishedServicePackageRow,
  ServicePackageDraftRow,
} from "../../src/server/pricing/pricing.types";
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
  const selected = createQueuedSelectMock(rowsBySelect);
  const updateRows = [...updateRowsByCall];

  return {
    inserted,
    updated,
    dbClient: {
      ...selected,
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          inserted.push(values);

          return {
            onConflictDoUpdate: () => Promise.resolve(),
          };
        },
      }),
      update: () => ({
        set: (values: Record<string, unknown>) => {
          updated.push(values);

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

function getDraftPackage(
  overrides: Partial<ServicePackageDraftRow> = {},
): ServicePackageDraftRow {
  return {
    id: "package-pro",
    name: "Professional",
    price: "19.9tr",
    audience: "Dang co khach hang",
    description: "Nen tang ban hang.",
    features: ["Website", "Blog", "SEO"],
    isFeatured: true,
    ctaLabel: "Nhan tu van",
    ctaHref: "/lien-he",
    visibility: "visible",
    displayOrder: 20,
    updatedByUserId: "user-old",
    publishedByUserId: "user-old",
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: new Date("2026-06-20T02:00:00.000Z"),
    ...overrides,
  };
}

function getPublishedPackage(
  overrides: Partial<PublishedServicePackageRow> = {},
): PublishedServicePackageRow {
  return {
    ...getDraftPackage(overrides),
    name: overrides.name ?? "Professional",
    price: overrides.price ?? "19.9tr",
    audience: overrides.audience ?? "Dang co khach hang",
    description: overrides.description ?? "Nen tang ban hang.",
    ctaLabel: overrides.ctaLabel ?? "Nhan tu van",
    ctaHref: overrides.ctaHref ?? "/lien-he",
    visibility: overrides.visibility ?? "visible",
    publishedByUserId: overrides.publishedByUserId ?? "user-old",
    publishedAt: overrides.publishedAt ?? new Date("2026-06-20T02:00:00.000Z"),
  };
}

function getComparisonRow(
  overrides: Partial<ComparisonTableDraftRow> = {},
): ComparisonTableDraftRow {
  return {
    id: "row-price",
    tableKey: "full",
    label: "Gia",
    values: {
      "package-basic": "9.9tr",
      "package-pro": "19.9tr",
    },
    visibility: "visible",
    displayOrder: 10,
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    ...overrides,
  };
}

test.describe("comparison table source contracts", () => {
  test("defines schema, migrations, actions, admin editor and public-safe imports", () => {
    const schema = readProjectFile("src/db/schema/pricing.ts");
    const actionsSource = readProjectFile("src/actions/pricing.ts");
    const pricingPage = readProjectFile("src/pages/admin/pricing/index.astro");
    const pricingService = readProjectFile("src/server/pricing/service.ts");
    const comparisonEditor = readProjectFile(
      "src/components/admin/pricing/ComparisonTableEditor.astro",
    );
    const solutionPage = readProjectFile("src/pages/giai-phap.astro");
    const samplesPage = readProjectFile("src/pages/website-mau.astro");
    const publicPricing = readProjectFile("src/server/pricing/public.ts");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("comparison_tables"');
    expect(schema).toContain('pgTable("comparison_table_rows"');
    expect(schema).toContain('pgTable("published_comparison_tables"');
    expect(schema).toContain('jsonb("selected_package_ids").$type<string[]>()');
    expect(schema).toContain('jsonb("rows")');
    expect(actionsSource).toContain("saveComparisonTableDraft");
    expect(actionsSource).toContain("publishComparisonTable");
    expect(actionsSource).toContain("archiveComparisonRow");
    expect(actionsSource).toContain("updateComparisonRowOrder");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(pricingPage).toContain("ComparisonTableEditor");
    expect(pricingPage).toContain("getComparisonTableAdminModels");
    expect(comparisonEditor).toContain("data-comparison-table-editor");
    expect(comparisonEditor).toContain("data-comparison-selected-package");
    expect(comparisonEditor).toContain("data-comparison-preview-mobile");
    expect(comparisonEditor).toContain("reconcileRowCells");
    expect(comparisonEditor).toContain("Archive row");
    expect(pricingService).toContain("psb-pricing-service-packages");
    expect(pricingService).toContain("psb-pricing-comparison-tables");
    expect(pricingService).toContain("touchComparisonTable");
    expect(publicPricing).toContain("getPublishedComparisonTable");
    expect(solutionPage).toContain("getPublishedComparisonTable");
    expect(solutionPage).not.toContain("comparisonRows");
    expect(samplesPage).toContain("getPublishedComparisonTable");
    expect(samplesPage).not.toContain("quickComparisonRows");
    expect(`${solutionPage}\n${samplesPage}`).not.toMatch(
      /@server\/pricing\/queries|@db\/schema\/pricing|actions\.pricing/,
    );
    expect(migrations).toContain('CREATE TABLE "comparison_tables"');
    expect(migrations).toContain('CREATE TABLE "comparison_table_rows"');
    expect(migrations).toContain('CREATE TABLE "published_comparison_tables"');
  });

  test("keeps Pricing admin scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/pricing")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/pricing")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/pricing")).toBe(false);
  });
});

test.describe("comparison table services", () => {
  test("saves comparison draft table config, row values and revision", async () => {
    const { dbClient, inserted } = createMutationMock([[null], [], []]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveComparisonTableDraft(
      {
        tableKey: "full",
        title: "Bang so sanh day du",
        selectedPackageIds: ["package-basic", "package-pro"],
        rows: [
          {
            id: "row-price",
            label: "Gia",
            values: {
              "package-basic": "9.9tr",
              "package-pro": "19.9tr",
            },
            visibility: "visible",
            displayOrder: 10,
          },
        ],
      },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T01:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      tableKey: "full",
      title: "Bang so sanh day du",
      selectedPackageIds: ["package-basic", "package-pro"],
      updatedByUserId: "user-1",
    });
    expect(inserted[1]).toMatchObject({
      id: "row-price",
      tableKey: "full",
      label: "Gia",
      values: {
        "package-basic": "9.9tr",
        "package-pro": "19.9tr",
      },
      visibility: "visible",
      displayOrder: 10,
    });
    expect(revisions[0]).toMatchObject({
      entityType: "comparison_table",
      entityId: "full",
      changeType: "draft_saved",
      actorUserId: "user-1",
    });
  });

  test("rejects draft row ids that belong to another comparison table", async () => {
    const { dbClient, inserted } = createMutationMock([
      [],
      [],
      [getComparisonRow({ id: "row-shared", tableKey: "quick" })],
    ]);

    const result = await saveComparisonTableDraft(
      {
        tableKey: "full",
        title: "Bang so sanh day du",
        selectedPackageIds: ["package-pro"],
        rows: [
          {
            id: "row-shared",
            label: "Gia",
            values: {
              "package-pro": "19.9tr",
            },
            visibility: "visible",
            displayOrder: 10,
          },
        ],
      },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result.success).toBe(false);
    expect(result.formError).toEqual(expect.any(String));
    expect(inserted).toEqual([]);
  });

  test("blocks publish when selected packages are stale or hidden", async () => {
    const row = getComparisonRow();
    const hiddenPackage = getDraftPackage({
      id: "package-basic",
      visibility: "hidden",
    });
    const proPackage = getDraftPackage({ id: "package-pro" });
    const { dbClient, inserted } = createMutationMock([
      [
        {
          tableKey: "full",
          title: "Bang so sanh day du",
          selectedPackageIds: ["package-basic", "package-pro", "missing-package"],
          updatedByUserId: "user-old",
          publishedByUserId: null,
          createdAt: new Date("2026-06-20T01:00:00.000Z"),
          updatedAt: new Date("2026-06-20T01:00:00.000Z"),
          publishedAt: null,
        },
      ],
      [row],
      [hiddenPackage, proPackage],
      [getPublishedPackage({ id: "package-pro" })],
    ]);

    const result = await publishComparisonTable(
      { tableKey: "full" },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result.success).toBe(false);
    expect(result.formError).toEqual(expect.any(String));
    expect(result.blockers?.map((blocker) => blocker.field)).toEqual(
      expect.arrayContaining(["selectedPackageIds"]),
    );
    expect(inserted).toEqual([]);
  });

  test("publishes a coherent snapshot and records a comparison revision", async () => {
    const row = getComparisonRow();
    const packages = [
      getDraftPackage({ id: "package-basic", name: "Starter", displayOrder: 10 }),
      getDraftPackage({ id: "package-pro", name: "Professional", displayOrder: 20 }),
    ];
    const publishedPackages = [
      getPublishedPackage({ id: "package-basic", name: "Starter", displayOrder: 10 }),
      getPublishedPackage({ id: "package-pro", name: "Professional", displayOrder: 20 }),
    ];
    const { dbClient, inserted, updated } = createMutationMock([
      [
        {
          tableKey: "full",
          title: "Bang so sanh day du",
          selectedPackageIds: ["package-basic", "package-pro"],
          updatedByUserId: "user-old",
          publishedByUserId: null,
          createdAt: new Date("2026-06-20T01:00:00.000Z"),
          updatedAt: new Date("2026-06-20T01:00:00.000Z"),
          publishedAt: null,
        },
      ],
      [row],
      packages,
      publishedPackages,
      [],
    ]);
    const revisions: RecordRevisionInput[] = [];

    const result = await publishComparisonTable(
      { tableKey: "full" },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T02:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      tableKey: "full",
      selectedPackageIds: ["package-basic", "package-pro"],
      headers: ["Starter", "Pro"],
      rows: [
        {
          id: "row-price",
          label: "Gia",
          values: ["9.9tr", "19.9tr"],
        },
      ],
      publishedByUserId: "user-1",
    });
    expect(updated[0]).toMatchObject({
      publishedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "comparison_table",
      entityId: "full",
      changeType: "published",
      previousSnapshot: null,
    });
    expect(revisions[0]?.newSnapshot).toMatchObject({
      tableKey: "full",
      headers: ["Starter", "Pro"],
    });
  });

  test("blocks publish when visible rows have duplicate order or blank selected cells", async () => {
    const { dbClient, inserted } = createMutationMock([
      [
        {
          tableKey: "full",
          title: "Bang so sanh day du",
          selectedPackageIds: ["package-basic", "package-pro"],
          updatedByUserId: "user-old",
          publishedByUserId: null,
          createdAt: new Date("2026-06-20T01:00:00.000Z"),
          updatedAt: new Date("2026-06-20T01:00:00.000Z"),
          publishedAt: null,
        },
      ],
      [
        getComparisonRow({
          id: "row-price",
          values: {
            "package-basic": "9.9tr",
            "package-pro": "",
          },
          displayOrder: 10,
        }),
        getComparisonRow({
          id: "row-speed",
          label: "Toc do",
          values: {
            "package-basic": "Nhanh",
            "package-pro": "Rat nhanh",
          },
          displayOrder: 10,
        }),
      ],
      [
        getDraftPackage({ id: "package-basic", name: "Starter", displayOrder: 10 }),
        getDraftPackage({ id: "package-pro", name: "Professional", displayOrder: 20 }),
      ],
      [
        getPublishedPackage({ id: "package-basic", name: "Starter", displayOrder: 10 }),
        getPublishedPackage({ id: "package-pro", name: "Professional", displayOrder: 20 }),
      ],
    ]);

    const result = await publishComparisonTable(
      { tableKey: "full" },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result.success).toBe(false);
    expect(result.blockers?.map((blocker) => blocker.message)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("cannot share the same display order"),
        expect.stringContaining("cannot be empty"),
      ]),
    );
    expect(inserted).toEqual([]);
  });

  test("validates row order updates and marks the table draft as dirty", async () => {
    expect(
      updateComparisonRowOrderSchema.safeParse({
        tableKey: "full",
        order: [
          { id: "row-price", displayOrder: 10 },
          { id: "row-speed", displayOrder: 10 },
        ],
      }).success,
    ).toBe(false);

    const { dbClient, updated } = createMutationMock([], [[{ id: "row-price" }]]);

    const result = await updateComparisonRowOrder(
      {
        tableKey: "full",
        order: [{ id: "row-price", displayOrder: 30 }],
      },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T03:00:00.000Z"),
      },
    );

    expect(result.success).toBe(true);
    expect(updated).toEqual([
      expect.objectContaining({
        displayOrder: 30,
        updatedByUserId: "user-1",
      }),
      expect.objectContaining({
        updatedByUserId: "user-1",
        updatedAt: new Date("2026-06-25T03:00:00.000Z"),
      }),
    ]);
  });

  test("archives rows as table-scoped draft mutations", async () => {
    const { dbClient, updated } = createMutationMock([], [[{ id: "row-price" }]]);

    const result = await archiveComparisonRow(
      { tableKey: "full", id: "row-price" },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T04:00:00.000Z"),
      },
    );

    expect(result.success).toBe(true);
    expect(updated).toEqual([
      expect.objectContaining({
        visibility: "archived",
        updatedByUserId: "user-1",
      }),
      expect.objectContaining({
        updatedByUserId: "user-1",
        updatedAt: new Date("2026-06-25T04:00:00.000Z"),
      }),
    ]);
  });
});

test.describe("published comparison public helper", () => {
  test("returns static fallback before the first publish", async () => {
    const result = await getPublishedComparisonTable("quick", {
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(result.source).toBe("fallback");
    expect(result.headers).toEqual(["Starter", "Pro", "Authority"]);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0]?.values).toHaveLength(result.headers.length);
  });

  test("returns published rows already aligned to headers", async () => {
    const result = await getPublishedComparisonTable("full", {
      dbClient: createQueuedSelectMock([
        [
          {
            tableKey: "full",
            title: "Bang so sanh day du",
            selectedPackageIds: ["package-basic", "package-pro"],
            headers: ["Starter", "Pro"],
            rows: [
              {
                id: "row-price",
                label: "Gia",
                values: ["9.9tr", "19.9tr"],
              },
            ],
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          },
        ],
      ]) as never,
    });

    expect(result.source).toBe("published");
    expect(result.headers).toEqual(["Starter", "Pro"]);
    expect(result.rows).toEqual([
      {
        label: "Gia",
        values: ["9.9tr", "19.9tr"],
      },
    ]);
  });
});
