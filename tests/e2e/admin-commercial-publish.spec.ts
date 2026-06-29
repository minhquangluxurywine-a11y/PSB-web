import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { publishCommercialContentSchema } from "../../src/server/commercial/schemas";
import {
  getCommercialPublishOverview,
  publishCommercialContent,
} from "../../src/server/commercial/service";
import type { ComparisonTableAdminModel } from "../../src/server/pricing/pricing.types";
import type { SampleWebsiteListItem } from "../../src/server/samples/samples.types";

function readProjectFile(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function getDate(value: string) {
  return new Date(value);
}

function getPackageTarget(overrides: Record<string, unknown> = {}) {
  return {
    id: "package-pro",
    name: "Professional",
    price: "19.9tr",
    audience: "Dang co khach hang",
    description: "Nen tang ban hang.",
    featuresText: "Website",
    features: ["Website"],
    isFeatured: true,
    ctaLabel: "Nhan tu van",
    ctaHref: "/lien-he",
    visibility: "visible",
    displayOrder: 10,
    statusLabel: "Hien thi",
    statusVariant: "success",
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    updatedAt: getDate("2026-06-25T02:00:00.000Z"),
    updatedAtLabel: "25 thg 6, 2026",
    updatedByUserId: "editor-1",
    updatedByEmail: "editor@example.com",
    updatedByName: "Editor",
    publishedAt: getDate("2026-06-24T02:00:00.000Z"),
    publishedAtLabel: "24 thg 6, 2026",
    publishedByUserId: "admin-1",
    publishedByEmail: "admin@example.com",
    publishedByName: "Admin",
    ...overrides,
  } as never;
}

function getComparisonTarget(
  overrides: Partial<ComparisonTableAdminModel> = {},
): ComparisonTableAdminModel {
  return {
    tableKey: "full",
    title: "Bang so sanh day du",
    selectedPackageIds: ["package-pro"],
    rows: [
      {
        id: "row-price",
        label: "Gia",
        values: { "package-pro": "19.9tr" },
        visibility: "visible",
        displayOrder: 10,
      },
    ],
    label: "Bang so sanh day du",
    publicSurface: "/giai-phap#bang-gia",
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    updatedAt: getDate("2026-06-25T02:00:00.000Z"),
    updatedAtLabel: "25 thg 6, 2026",
    updatedByUserId: "editor-1",
    updatedByEmail: null,
    updatedByName: null,
    publishedAt: getDate("2026-06-24T02:00:00.000Z"),
    publishedAtLabel: "24 thg 6, 2026",
    publishedByUserId: "admin-1",
    publishedByEmail: null,
    publishedByName: null,
    packageOptions: [],
    selectedPackageWarnings: [],
    ...overrides,
  };
}

function getSampleTarget(
  overrides: Partial<SampleWebsiteListItem> = {},
): SampleWebsiteListItem {
  return {
    id: "sample-law",
    name: "Law Expert",
    industry: "Luat su",
    priceFrom: "Tu 19.900.000d",
    shortDescription: "Website luat su.",
    thumbnailRef: "/assets/media/sample-law-thumb.webp",
    desktopImageRef: "/assets/media/sample-law-desktop.webp",
    mobileImageRef: "/assets/media/sample-law-mobile.webp",
    demoHref: "https://demo.example.com/law",
    quoteCtaLabel: "Nhan bao gia",
    quoteCtaHref: "/lien-he",
    visibility: "visible",
    displayOrder: 20,
    statusLabel: "Hien thi",
    statusVariant: "success",
    lifecycleLabel: "Chua publish",
    lifecycleVariant: "warning",
    mediaSummary: "3/3 media refs",
    updatedAt: getDate("2026-06-25T02:00:00.000Z"),
    updatedAtLabel: "25 thg 6, 2026",
    updatedByUserId: "editor-1",
    updatedByEmail: "editor@example.com",
    updatedByName: "Editor",
    publishedAt: null,
    publishedAtLabel: "Chua publish",
    publishedByUserId: null,
    publishedByEmail: null,
    publishedByName: null,
    ...overrides,
  };
}

test.describe("commercial publish source contracts", () => {
  test("adds action namespace, overview panel and public-safe route imports", () => {
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/commercial.ts");
    const commercialService = readProjectFile("src/server/commercial/service.ts");
    const pricingPage = readProjectFile("src/pages/admin/pricing/index.astro");
    const samplesPage = readProjectFile("src/pages/admin/samples/index.astro");
    const panel = readProjectFile(
      "src/components/admin/commercial/CommercialPublishPanel.astro",
    );
    const publicPages = [
      "src/pages/index.astro",
      "src/pages/giai-phap.astro",
      "src/pages/website-mau.astro",
    ].map(readProjectFile).join("\n");

    expect(actionsIndex).toContain("commercial");
    expect(actionsSource).toContain("publishCommercialContent");
    expect(actionsSource).toContain('accept: "form"');
    expect(actionsSource).toContain("input: publishCommercialContentSchema");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(actionsSource).toContain("Khong co quyen publish noi dung thuong mai.");
    expect(commercialService).toContain("publishServicePackage");
    expect(commercialService).toContain("publishComparisonTable");
    expect(commercialService).toContain("publishSampleWebsite");
    expect(pricingPage).toContain("CommercialPublishPanel");
    expect(pricingPage).toContain("getCommercialPublishOverview");
    expect(pricingPage).toContain("actions.commercial.publishCommercialContent");
    expect(samplesPage).toContain("CommercialPublishPanel");
    expect(samplesPage).toContain("getCommercialPublishOverview");
    expect(samplesPage).toContain("actions.commercial.publishCommercialContent");
    expect(panel).toContain("data-commercial-publish-panel");
    expect(panel).toContain('fieldName: "packageIds"');
    expect(panel).toContain('fieldName: "comparisonTableKeys"');
    expect(panel).toContain('fieldName: "sampleIds"');
    expect(panel).toContain("Publish selected commercial content");
    expect(publicPages).toContain("@server/pricing/public");
    expect(publicPages).toContain("@server/samples/public");
    expect(publicPages).not.toMatch(
      /@server\/commercial|@server\/pricing\/queries|@server\/samples\/queries|@db\/schema\/pricing|@db\/schema\/samples|actions\.pricing|actions\.samples|actions\.commercial/,
    );
  });
});

test.describe("commercial publish overview", () => {
  test("returns only dirty or unpublished targets with explicit public surfaces", async () => {
    const overview = await getCommercialPublishOverview({
      servicePackageListFn: async () => [
        getPackageTarget(),
        getPackageTarget({
          id: "package-clean",
          name: "Clean",
          lifecycleLabel: "Cong khai",
          lifecycleVariant: "success",
          updatedAt: getDate("2026-06-24T02:00:00.000Z"),
          publishedAt: getDate("2026-06-25T02:00:00.000Z"),
        }),
      ],
      comparisonTableAdminModelsFn: async () => [
        getComparisonTarget(),
        getComparisonTarget({
          tableKey: "quick",
          label: "Bang so sanh nhanh",
          publicSurface: "/website-mau",
          lifecycleLabel: "Cong khai",
          lifecycleVariant: "success",
          updatedAt: getDate("2026-06-24T02:00:00.000Z"),
          publishedAt: getDate("2026-06-25T02:00:00.000Z"),
        }),
      ],
      sampleWebsiteAdminListFn: async () => [
        getSampleTarget(),
        getSampleTarget({
          id: "sample-clean",
          name: "Clean sample",
          lifecycleLabel: "Cong khai",
          lifecycleVariant: "success",
          updatedAt: getDate("2026-06-24T02:00:00.000Z"),
          publishedAt: getDate("2026-06-25T02:00:00.000Z"),
        }),
        getSampleTarget({
          id: "sample-hidden-published",
          name: "Hidden published sample",
          visibility: "hidden",
          statusLabel: "Hidden",
          statusVariant: "neutral",
          lifecycleLabel: "Hidden",
          lifecycleVariant: "neutral",
          updatedAt: getDate("2026-06-24T02:00:00.000Z"),
          publishedAt: getDate("2026-06-25T02:00:00.000Z"),
        }),
      ],
    });

    expect(overview.counts).toMatchObject({
      packages: 1,
      comparisonTables: 1,
      samples: 1,
      total: 3,
    });
    expect(overview.targets.map((target) => `${target.targetType}:${target.id}`)).toEqual([
      "service_package:package-pro",
      "comparison_table:full",
      "sample_website:sample-law",
    ]);
    expect(overview.targets[0]).toMatchObject({
      publicSurfaces: ["/", "/giai-phap", "/website-mau"],
      updatedByLabel: "Editor",
      publishedByLabel: "Admin",
      adminHref: "/admin/pricing#service-package-package-pro-name",
    });
    expect(overview.targets[1]).toMatchObject({
      publicSurfaces: ["/giai-phap"],
    });
    expect(overview.targets[2]).toMatchObject({
      publicSurfaces: ["/", "/giai-phap", "/website-mau"],
    });
    expect(overview.targets).not.toContainEqual(
      expect.objectContaining({ id: "sample-hidden-published" }),
    );
  });
});

test.describe("commercial publish schema", () => {
  test("rejects empty, duplicate and invalid target selections", () => {
    expect(publishCommercialContentSchema.safeParse({}).success).toBe(false);
    expect(
      publishCommercialContentSchema.safeParse({
        packageIds: ["package-a", " package-a "],
      }).success,
    ).toBe(false);
    expect(
      publishCommercialContentSchema.safeParse({
        comparisonTableKeys: ["full", "invalid"],
      }).success,
    ).toBe(false);
    expect(
      publishCommercialContentSchema.safeParse({
        sampleIds: ["sample-a", "sample-a"],
      }).success,
    ).toBe(false);
    expect(
      publishCommercialContentSchema.safeParse({
        packageIds: ["x".repeat(129)],
      }).success,
    ).toBe(false);
    expect(
      publishCommercialContentSchema.safeParse({
        sampleIds: Array.from({ length: 101 }, (_, index) => `sample-${index}`),
      }).success,
    ).toBe(false);
  });

  test("trims valid form target values", () => {
    const result = publishCommercialContentSchema.safeParse({
      packageIds: " package-a ",
      comparisonTableKeys: [" full ", "quick"],
      sampleIds: [" sample-a "],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        packageIds: ["package-a"],
        comparisonTableKeys: ["full", "quick"],
        sampleIds: ["sample-a"],
      });
    }
  });
});

test.describe("commercial publish service", () => {
  test("publishes packages before comparison tables and samples", async () => {
    const calls: string[] = [];
    const result = await publishCommercialContent(
      {
        packageIds: ["package-pro"],
        comparisonTableKeys: ["full"],
        sampleIds: ["sample-law"],
      },
      {
        actorUserId: "user-1",
        now: getDate("2026-06-25T03:00:00.000Z"),
        publishServicePackageFn: async (input) => {
          calls.push(`package:${input.id}`);

          return {
            success: true,
            draft: { id: input.id, name: "Professional" },
            message: "Package published.",
          } as never;
        },
        publishComparisonTableFn: async (input) => {
          calls.push(`comparison:${input.tableKey}`);

          return {
            success: true,
            draft: { tableKey: input.tableKey, title: "Bang so sanh" },
            message: "Comparison published.",
          } as never;
        },
        publishSampleWebsiteFn: async (input) => {
          calls.push(`sample:${input.id}`);

          return {
            success: true,
            draft: { id: input.id, name: "Law Expert" },
            message: "Sample published.",
          } as never;
        },
      },
    );

    expect(calls).toEqual(["package:package-pro", "comparison:full", "sample:sample-law"]);
    expect(result).toMatchObject({
      success: true,
      partial: false,
      targets: [
        {
          targetType: "service_package",
          id: "package-pro",
          success: true,
          publishedAtLabel: expect.any(String),
          publishedByLabel: "user-1",
        },
        {
          targetType: "comparison_table",
          id: "full",
          success: true,
          publishedAtLabel: expect.any(String),
          publishedByLabel: "user-1",
        },
        {
          targetType: "sample_website",
          id: "sample-law",
          success: true,
          publishedAtLabel: expect.any(String),
          publishedByLabel: "user-1",
        },
      ],
    });
  });

  test("preserves blockers with affected public surface context", async () => {
    const result = await publishCommercialContent(
      {
        packageIds: ["package-pro"],
        comparisonTableKeys: [],
        sampleIds: [],
      },
      {
        actorUserId: "user-1",
        publishServicePackageFn: async (input) => ({
          success: false,
          draft: { id: input.id, name: "" },
          blockers: [
            {
              id: "service-package-package-pro-name",
              label: "Ten goi",
              message: "Ten goi la bat buoc khi publish.",
              targetId: "#service-package-package-pro-name",
              level: "blocker",
            },
          ],
          formError: "Chua the publish.",
        }) as never,
        publishComparisonTableFn: async () => {
          throw new Error("comparison should not run");
        },
        publishSampleWebsiteFn: async () => {
          throw new Error("sample should not run");
        },
      },
    );

    expect(result).toMatchObject({
      success: false,
      partial: false,
      targets: [
        {
          targetType: "service_package",
          id: "package-pro",
          success: false,
          publicSurfaces: ["/", "/giai-phap", "/website-mau"],
          blockers: [
            expect.objectContaining({
              label: "Ten goi",
              message: expect.any(String),
              publicSurfaces: ["/", "/giai-phap", "/website-mau"],
            }),
          ],
        },
      ],
    });
  });

  test("reports partial failures without hiding successful targets", async () => {
    const result = await publishCommercialContent(
      {
        packageIds: ["package-pro"],
        comparisonTableKeys: [],
        sampleIds: ["sample-law"],
      },
      {
        actorUserId: "user-1",
        publishServicePackageFn: async (input) => ({
          success: true,
          draft: { id: input.id, name: "Professional" },
          message: "Package published.",
        }) as never,
        publishComparisonTableFn: async () => {
          throw new Error("comparison should not run");
        },
        publishSampleWebsiteFn: async (input) => ({
          success: false,
          draft: { id: input.id, name: "Law Expert" },
          formError: "Chua publish duoc website mau. Thu lai.",
          retryable: true,
        }) as never,
      },
    );

    expect(result).toMatchObject({
      success: false,
      partial: true,
      targets: [
        { targetType: "service_package", id: "package-pro", success: true },
        {
          targetType: "sample_website",
          id: "sample-law",
          success: false,
          retryable: true,
        },
      ],
    });
    expect(result.targets.map((target) => target.id)).toEqual([
      "package-pro",
      "sample-law",
    ]);
  });

  test("still attempts comparison tables when a selected package fails", async () => {
    const calls: string[] = [];
    const result = await publishCommercialContent(
      {
        packageIds: ["package-pro"],
        comparisonTableKeys: ["full"],
        sampleIds: [],
      },
      {
        actorUserId: "user-1",
        publishServicePackageFn: async (input) => {
          calls.push(`package:${input.id}`);

          return {
            success: false,
            draft: { id: input.id, name: "Professional" },
            formError: "Chua publish duoc goi dich vu.",
            retryable: true,
          } as never;
        },
        publishComparisonTableFn: async (input) => {
          calls.push(`comparison:${input.tableKey}`);

          return {
            success: true,
            draft: { tableKey: input.tableKey },
          } as never;
        },
        publishSampleWebsiteFn: async () => {
          throw new Error("sample should not run");
        },
      },
    );

    expect(calls).toEqual(["package:package-pro", "comparison:full"]);
    expect(result).toMatchObject({
      success: false,
      partial: true,
      targets: [
        { targetType: "service_package", id: "package-pro", success: false },
        {
          targetType: "comparison_table",
          id: "full",
          success: true,
          publishedAtLabel: expect.any(String),
          publishedByLabel: "user-1",
        },
      ],
    });
  });
});
