import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getPublishedSampleWebsites } from "../../src/server/samples/public";
import { getSampleWebsiteAdminListPage } from "../../src/server/samples/queries";
import {
  archiveSampleWebsite,
  publishSampleWebsite,
  saveSampleWebsiteDraft,
  updateSampleWebsiteOrder,
} from "../../src/server/samples/service";
import {
  saveSampleWebsiteDraftSchema,
  updateSampleWebsiteOrderSchema,
} from "../../src/server/samples/schemas";
import type { SampleWebsiteDraftRow } from "../../src/server/samples/samples.types";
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
  const leftJoin = () => ({ leftJoin, where, orderBy, limit });
  const from = () => ({ leftJoin, where, orderBy, limit });

  return {
    select: () => ({ from }),
  };
}

function createPagedSelectMock(rowsByCall: unknown[][]) {
  const calls = [...rowsByCall];
  const nextRows = () => Promise.resolve(calls.shift() ?? []);
  type PagedSelectChain = {
    innerJoin: () => PagedSelectChain;
    leftJoin: () => PagedSelectChain;
    where: () => PagedSelectChain;
    orderBy: () => PagedSelectChain;
    limit: () => PagedSelectChain;
    offset: () => Promise<unknown[]>;
  };
  const chain: PagedSelectChain = {
    innerJoin: () => chain,
    leftJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => chain,
    offset: () => nextRows(),
  };

  return {
    select: () => ({
      from: () => chain,
    }),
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

function getSampleDraftRow(
  overrides: Partial<SampleWebsiteDraftRow> = {},
): SampleWebsiteDraftRow {
  return {
    id: "sample-law",
    name: "Law Expert",
    industry: "Luat su",
    priceFrom: "Tu 19.900.000d",
    shortDescription: "Website luat su chuyen nghiep.",
    thumbnailRef: "/assets/media/sample-law-thumb.webp",
    desktopImageRef: "/assets/media/sample-law-desktop.webp",
    mobileImageRef: "/assets/media/sample-law-mobile.webp",
    demoHref: "https://demo.example.com/law",
    quoteCtaLabel: "Nhan bao gia",
    quoteCtaHref: "/lien-he",
    visibility: "visible",
    displayOrder: 20,
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    ...overrides,
  };
}

test.describe("sample website source contracts", () => {
  test("defines schema, migrations, actions, admin UI and public-safe imports", () => {
    const schema = readProjectFile("src/db/schema/samples.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/samples.ts");
    const sampleQueries = readProjectFile("src/server/samples/queries.ts");
    const sampleTypes = readProjectFile("src/server/samples/samples.types.ts");
    const samplesPage = readProjectFile("src/pages/admin/samples/index.astro");
    const sampleFilters = readProjectFile(
      "src/components/admin/samples/SampleWebsiteFilters.astro",
    );
    const sampleOrderControls = readProjectFile(
      "src/components/admin/samples/SampleWebsiteOrderControls.astro",
    );
    const sampleMedia = readProjectFile("src/components/SampleWebsiteMedia.astro");
    const sampleForm = readProjectFile(
      "src/components/admin/samples/SampleWebsiteForm.astro",
    );
    const sampleList = readProjectFile(
      "src/components/admin/samples/SampleWebsiteList.astro",
    );
    const samplePublishPanel = readProjectFile(
      "src/components/admin/samples/SampleWebsitePublishPanel.astro",
    );
    const samplePreview = readProjectFile(
      "src/components/admin/samples/SampleWebsitePreview.astro",
    );
    const publicSamples = readProjectFile("src/server/samples/public.ts");
    const homePage = readProjectFile("src/pages/index.astro");
    const solutionPage = readProjectFile("src/pages/giai-phap.astro");
    const publicSamplesPage = readProjectFile("src/pages/website-mau.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("sample_websites"');
    expect(schema).toContain('pgTable("published_sample_websites"');
    expect(schema).toContain("sample_websites_visibility_check");
    expect(schema).toContain("sample_websites_visibility_order_idx");
    expect(schema).toContain("published_sample_websites_visibility_order_idx");
    expect(schema).toContain('thumbnailRef: text("thumbnail_ref")');
    expect(schema).toContain('desktopImageRef: text("desktop_image_ref")');
    expect(schema).toContain('mobileImageRef: text("mobile_image_ref")');
    expect(schemaIndex).toContain('export * from "./samples"');
    expect(actionsIndex).toContain("samples");
    expect(actionsSource).toContain("saveSampleWebsiteDraft");
    expect(actionsSource).toContain("publishSampleWebsite");
    expect(actionsSource).toContain("archiveSampleWebsite");
    expect(actionsSource).toContain("updateSampleWebsiteOrder");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(sampleQueries).toContain("getSampleWebsiteAdminListPage");
    expect(sampleQueries).toContain("getSampleWebsiteIndustryOptions");
    expect(sampleQueries).toContain("search");
    expect(sampleQueries).toContain("industry");
    expect(sampleQueries).toContain("publishedSampleWebsites");
    expect(sampleQueries).toContain(".innerJoin(");
    expect(sampleQueries).toContain(".offset(offset)");
    expect(sampleTypes).toContain("UpdateSampleWebsiteOrderResult");
    expect(samplesPage).toContain("getSampleWebsiteAdminList");
    expect(samplesPage).toContain("getSampleWebsiteAdminListPage");
    expect(samplesPage).toContain("SampleWebsiteFilters");
    expect(samplesPage).toContain("SampleWebsiteOrderControls");
    expect(samplesPage).toContain("samples={samples}");
    expect(samplesPage).not.toContain("samples={allSamples}");
    expect(samplesPage).toContain("SampleWebsiteForm");
    expect(samplesPage).toContain("SampleWebsiteList");
    expect(samplesPage).not.toContain("AdminPagePlaceholder");
    expect(sampleFilters).toContain('name="search"');
    expect(sampleFilters).toContain('name="industry"');
    expect(sampleFilters).toContain('name="visibility"');
    expect(sampleFilters).toContain("Reset");
    expect(sampleOrderControls).toContain("data-sample-website-order-form");
    expect(sampleOrderControls).toContain("data-sample-website-order-json");
    expect(sampleOrderControls).toContain("submittedOrders");
    expect(sampleMedia).toContain("data-sample-media-img");
    expect(sampleMedia).toContain("data-sample-media-fallback");
    expect(sampleForm).toContain("data-sample-website-draft-form");
    expect(sampleForm).toContain("thumbnailRef");
    expect(sampleForm).toContain("desktopImageRef");
    expect(sampleForm).toContain("mobileImageRef");
    expect(sampleList).toContain("AdminEmptyState");
    expect(sampleList).toContain("Không có website mẫu phù hợp bộ lọc");
    expect(sampleList).toContain("hasNextPage");
    expect(sampleList).toContain("Sample website pages");
    expect(samplePublishPanel).toContain("archiveBound");
    expect(samplePreview).toContain("data-sample-preview-mobile");
    expect(publicSamples).toContain("getPublishedSampleWebsites");
    expect(publicSamples).toContain("industry");
    expect(publicSamples).toContain("industries");
    expect(publicSamples).toContain("asc(publishedSampleWebsites.id)");
    expect(publicSamples).toContain("source: \"fallback\"");
    expect(homePage).toContain("@server/samples/public");
    expect(homePage).toContain("SampleWebsiteMedia");
    expect(homePage).toContain("featuredSampleCards.length > 0");
    expect(solutionPage).toContain("@server/samples/public");
    expect(solutionPage).toContain("SampleWebsiteMedia");
    expect(solutionPage).toContain("solutionSampleCards.length > 0");
    expect(publicSamplesPage).toContain("@server/samples/public");
    expect(publicSamplesPage).toContain("SampleWebsiteMedia");
    expect(publicSamplesPage).toContain("selectedIndustry");
    expect(publicSamplesPage).toContain("normalizeIndustryLabel");
    expect(publicSamplesPage).toContain("publishedSamples.length > 0 ?");
    expect(publicSamplesPage).toContain("Không có website mẫu phù hợp ngành này");
    expect(publicSamplesPage).toContain("publishedSamples.length > 0");
    expect(`${homePage}\n${solutionPage}\n${publicSamplesPage}`).not.toMatch(
      /@server\/samples\/queries|@db\/schema\/samples|actions\.samples|sampleWebsites/,
    );
    expect(migrations).toContain('CREATE TABLE "sample_websites"');
    expect(migrations).toContain('CREATE TABLE "published_sample_websites"');
  });

  test("keeps Sample Website admin scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/samples")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/samples")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/samples")).toBe(false);
  });

  test("guards direct sample order posts and wraps production order writes in a transaction", () => {
    const actionsSource = readProjectFile("src/actions/samples.ts");
    const serviceSource = readProjectFile("src/server/samples/service.ts");
    const orderActionSource = actionsSource.slice(
      actionsSource.indexOf("updateSampleWebsiteOrder: defineAction"),
    );

    expect(orderActionSource).toContain('accept: "form"');
    expect(orderActionSource).toContain("input: updateSampleWebsiteOrderSchema");
    expect(orderActionSource).toContain("requireSamplesAction(");
    expect(orderActionSource).toContain("context.request.headers");
    expect(orderActionSource).toContain("Khong co quyen sap xep website mau.");
    expect(serviceSource).toContain("db.transaction");
    expect(serviceSource).toContain("pg_advisory_xact_lock");
    expect(serviceSource).toContain("return await withSampleWebsiteWrite(updateOrder)");
  });
});

test.describe("sample website admin queries", () => {
  test("recovers out-of-range filtered pages to the first matching page", async () => {
    const row = {
      ...getSampleDraftRow({
        id: "sample-law",
        name: "Law Expert",
        industry: "Luat su",
        visibility: "visible",
      }),
      updatedByEmail: null,
      updatedByName: null,
      publishedByEmail: null,
      publishedByName: null,
    };

    const result = await getSampleWebsiteAdminListPage({
      visibility: "visible",
      search: "law",
      industry: "Luat su",
      page: 3,
      dbClient: createPagedSelectMock([[], [row]]) as never,
    });

    expect(result.page).toBe(1);
    expect(result.hasPreviousPage).toBe(false);
    expect(result.items.map((item) => item.name)).toEqual(["Law Expert"]);
  });
});

test.describe("sample website schemas and services", () => {
  test("rejects unsafe demo, CTA and non-image media references", () => {
    const result = saveSampleWebsiteDraftSchema.safeParse({
      name: "Bad sample",
      industry: "Luat su",
      priceFrom: "Tu 19.900.000d",
      shortDescription: "Mo ta ngan",
      thumbnailRef: "/assets/media/sample.pdf",
      desktopImageRef: "/assets/media/sample.webp",
      mobileImageRef: "/assets/media/sample-mobile.webp",
      demoHref: "javascript:alert(1)",
      quoteCtaLabel: "Nhan bao gia",
      quoteCtaHref: "//evil.example.com",
      visibility: "visible",
      displayOrder: 10,
    });

    expect(result.success).toBe(false);
  });

  test("rejects invalid and duplicate sample order payloads", () => {
    const emptyOrder = updateSampleWebsiteOrderSchema.safeParse({
      "displayOrder:sample-a": "",
    });
    const duplicateIds = updateSampleWebsiteOrderSchema.safeParse({
      orderJson: JSON.stringify([
        { id: "sample-a", displayOrder: 10 },
        { id: "sample-a", displayOrder: 20 },
      ]),
    });
    const duplicateOrders = updateSampleWebsiteOrderSchema.safeParse({
      orderJson: JSON.stringify([
        { id: "sample-a", displayOrder: 10 },
        { id: "sample-b", displayOrder: 10 },
      ]),
    });
    const booleanOrder = updateSampleWebsiteOrderSchema.safeParse({
      orderJson: JSON.stringify([{ id: "sample-a", displayOrder: true }]),
    });
    const arrayOrder = updateSampleWebsiteOrderSchema.safeParse({
      orderJson: JSON.stringify([{ id: "sample-a", displayOrder: [] }]),
    });
    const valid = updateSampleWebsiteOrderSchema.safeParse({
      "displayOrder:sample-a": "10",
      "displayOrder:sample-b": "20",
    });

    expect(emptyOrder.success).toBe(false);
    expect(duplicateIds.success).toBe(false);
    expect(duplicateOrders.success).toBe(false);
    expect(booleanOrder.success).toBe(false);
    expect(arrayOrder.success).toBe(false);
    expect(valid.success).toBe(true);
  });

  test("saves draft values, generates server ids and records a revision", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveSampleWebsiteDraft(
      {
        name: " Law Expert ",
        industry: " Luat su ",
        priceFrom: " Tu 19.900.000d ",
        shortDescription: " Website luat su chuyen nghiep. ",
        thumbnailRef: "/assets/media/sample-law-thumb.webp",
        desktopImageRef: "/assets/media/sample-law-desktop.webp",
        mobileImageRef: "/assets/media/sample-law-mobile.webp",
        demoHref: "https://demo.example.com/law",
        quoteCtaLabel: "Nhan bao gia",
        quoteCtaHref: "/lien-he",
        visibility: "visible",
        displayOrder: 20,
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
      name: "Law Expert",
      industry: "Luat su",
      priceFrom: "Tu 19.900.000d",
      thumbnailRef: "/assets/media/sample-law-thumb.webp",
      visibility: "visible",
      displayOrder: 20,
      updatedByUserId: "user-1",
    });
    expect(inserted[0]?.id).toEqual(expect.any(String));
    expect(revisions[0]).toMatchObject({
      entityType: "sample_website",
      entityLabel: "Law Expert",
      changeType: "draft_saved",
      actorUserId: "user-1",
    });
  });

  test("rejects client-supplied ids when creating a missing sample", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);

    const result = await saveSampleWebsiteDraft(
      {
        id: "client-picked-id",
        name: "Injected sample",
        industry: "Luat su",
        priceFrom: "Tu 1d",
        shortDescription: "Injected",
        thumbnailRef: "/assets/media/sample.webp",
        desktopImageRef: "/assets/media/sample-desktop.webp",
        mobileImageRef: "/assets/media/sample-mobile.webp",
        demoHref: "https://demo.example.com/injected",
        quoteCtaLabel: "Nhan bao gia",
        quoteCtaHref: "/lien-he",
        visibility: "visible",
        displayOrder: 10,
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

  test("blocks publish for missing required fields and invalid references", async () => {
    const { dbClient, inserted } = createMutationMock([
      [
        getSampleDraftRow({
          name: "",
          industry: "",
          priceFrom: "",
          shortDescription: "",
          thumbnailRef: "/assets/media/sample.pdf",
          demoHref: "mailto:sales@example.com",
          quoteCtaLabel: "Nhan bao gia",
          quoteCtaHref: "javascript:alert(1)",
        }),
      ],
    ]);

    const result = await publishSampleWebsite(
      { id: "sample-law" },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors).toMatchObject({
      name: expect.any(String),
      industry: expect.any(String),
      priceFrom: expect.any(String),
      shortDescription: expect.any(String),
      thumbnailRef: expect.any(String),
      demoHref: expect.any(String),
      quoteCtaHref: expect.any(String),
    });
    expect(inserted).toEqual([]);
  });

  test("publishes a coherent sample snapshot and records a revision", async () => {
    const draft = getSampleDraftRow();
    const { dbClient, inserted, updated } = createMutationMock([[draft], []]);
    const revisions: RecordRevisionInput[] = [];

    const result = await publishSampleWebsite(
      { id: draft.id },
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
      id: "sample-law",
      name: "Law Expert",
      industry: "Luat su",
      priceFrom: "Tu 19.900.000d",
      visibility: "visible",
      displayOrder: 20,
      publishedByUserId: "user-1",
    });
    expect(updated[0]).toMatchObject({
      publishedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "sample_website",
      entityId: "sample-law",
      changeType: "published",
      previousSnapshot: null,
    });
  });

  test("archives samples as soft state and records an archived revision", async () => {
    const draft = getSampleDraftRow();
    const { dbClient, updated } = createMutationMock([[draft]], [[{ id: draft.id }]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await archiveSampleWebsite(
      { id: draft.id },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T03:00:00.000Z"),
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
    expect(revisions[0]).toMatchObject({
      entityType: "sample_website",
      entityId: draft.id,
      changeType: "archived",
    });
  });

  test("updates sample order and syncs only published order metadata", async () => {
    const draftA = getSampleDraftRow({
      id: "sample-a",
      name: "Sample A",
      displayOrder: 30,
      shortDescription: "Draft-only updated copy",
    });
    const draftB = getSampleDraftRow({
      id: "sample-b",
      name: "Sample B",
      displayOrder: 40,
    });
    const { dbClient, updated } = createMutationMock(
      [[draftA, draftB]],
      [[{ id: "sample-a" }], [{ id: "sample-b" }], [{ id: "sample-a" }], [{ id: "sample-b" }]],
    );
    const revisions: RecordRevisionInput[] = [];

    const result = await updateSampleWebsiteOrder(
      {
        order: [
          { id: "sample-a", displayOrder: 10 },
          { id: "sample-b", displayOrder: 20 },
        ],
      },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T04:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(updated).toEqual([
      expect.objectContaining({ displayOrder: 10, updatedByUserId: "user-1" }),
      expect.objectContaining({ displayOrder: 20, updatedByUserId: "user-1" }),
      { displayOrder: 10 },
      { displayOrder: 20 },
    ]);
    expect(revisions).toHaveLength(2);
    expect(revisions[0]).toMatchObject({
      entityType: "sample_website",
      entityId: "sample-a",
      changeType: "updated",
      previousSnapshot: expect.objectContaining({ displayOrder: 30 }),
      newSnapshot: expect.objectContaining({ displayOrder: 10 }),
    });
  });

  test("rejects stale partial order updates that duplicate unsubmitted draft rows", async () => {
    const draftA = getSampleDraftRow({
      id: "sample-a",
      name: "Sample A",
      displayOrder: 30,
    });
    const draftB = getSampleDraftRow({
      id: "sample-b",
      name: "Sample B",
      displayOrder: 40,
    });
    const { dbClient, updated } = createMutationMock([[draftA, draftB]]);

    const result = await updateSampleWebsiteOrder(
      {
        order: [{ id: "sample-a", displayOrder: 40 }],
      },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      formError: "Thu tu hien thi khong duoc trung voi website mau khac.",
    });
    expect(updated).toEqual([]);
  });

  test("rejects stale sample ids without committing a partial order update", async () => {
    const draftA = getSampleDraftRow({ id: "sample-a" });
    const { dbClient, updated } = createMutationMock(
      [[draftA]],
      [[{ id: "sample-a" }], []],
    );

    const result = await updateSampleWebsiteOrder(
      {
        order: [
          { id: "sample-a", displayOrder: 10 },
          { id: "missing-sample", displayOrder: 20 },
        ],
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
    expect(updated).toEqual([]);
  });
});

test.describe("published sample website public helper", () => {
  test("returns static fallback before the first publish", async () => {
    const result = await getPublishedSampleWebsites({
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(result.source).toBe("fallback");
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0]).toHaveProperty("name");
  });

  test("returns visible published samples and filters hidden or archived snapshots", async () => {
    const result = await getPublishedSampleWebsites({
      dbClient: createQueuedSelectMock([
        [
          getSampleDraftRow({
            id: "sample-visible",
            name: "Visible sample",
            visibility: "visible",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
          getSampleDraftRow({
            id: "sample-hidden",
            name: "Hidden sample",
            visibility: "hidden",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
          getSampleDraftRow({
            id: "sample-archived",
            name: "Archived sample",
            visibility: "archived",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
        ],
      ]) as never,
    });

    expect(result.source).toBe("published");
    expect(result.items.map((item) => item.name)).toEqual(["Visible sample"]);
  });

  test("filters fallback and published samples by industry", async () => {
    const fallbackResult = await getPublishedSampleWebsites({
      industry: "Luáº­t sÆ°",
      dbClient: createQueuedSelectMock([[]]) as never,
    });
    const publishedResult = await getPublishedSampleWebsites({
      industry: "Luat su",
      dbClient: createQueuedSelectMock([
        [
          getSampleDraftRow({
            id: "sample-law",
            name: "Law sample",
            industry: "Luat su",
            visibility: "visible",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
          getSampleDraftRow({
            id: "sample-accounting",
            name: "Accounting sample",
            industry: "Ke toan",
            visibility: "visible",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
        ],
      ]) as never,
    });

    expect(fallbackResult.source).toBe("fallback");
    expect(fallbackResult.items.every((item) => item.industry === "Luáº­t sÆ°")).toBe(true);
    expect(fallbackResult.industries.length).toBeGreaterThan(0);
    expect(publishedResult.source).toBe("published");
    expect(publishedResult.items.map((item) => item.name)).toEqual(["Law sample"]);
    expect(publishedResult.industries).toEqual(["Ke toan", "Luat su"]);
  });

  test("does not fall back when a published industry filter has no visible matches", async () => {
    const result = await getPublishedSampleWebsites({
      industry: "Y te",
      dbClient: createQueuedSelectMock([
        [
          getSampleDraftRow({
            id: "sample-law",
            industry: "Luat su",
            visibility: "visible",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
        ],
      ]) as never,
    });

    expect(result.source).toBe("published");
    expect(result.items).toEqual([]);
    expect(result.industries).toEqual(["Luat su"]);
  });

  test("does not fall back when a published snapshot exists but has no visible rows", async () => {
    const result = await getPublishedSampleWebsites({
      dbClient: createQueuedSelectMock([
        [
          getSampleDraftRow({
            id: "sample-hidden",
            name: "Hidden sample",
            visibility: "hidden",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-25T02:00:00.000Z"),
          }),
        ],
      ]) as never,
    });

    expect(result.source).toBe("published");
    expect(result.items).toEqual([]);
  });
});
