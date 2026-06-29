import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import {
  closeTestDb,
  ensureRoleTestAccount,
  hasRoleTestCredentials,
  TEST_ADMIN_EMAIL,
  TEST_ADMIN_PASSWORD,
  TEST_SALES_EMAIL,
  TEST_SALES_PASSWORD,
} from "../support/admin-account";
import { FIXED_PUBLIC_PAGE_KEYS } from "../../src/server/content/page-registry";
import {
  getDefaultPageSectionsDraft,
  getPageSectionDefinitions,
  getPublishablePageSections,
  validatePageSectionsForPublish,
} from "../../src/server/content/page-sections";
import { getPageSectionsDraftBySlug } from "../../src/server/content/queries";
import { updatePageSectionsDraftSchema } from "../../src/server/content/schemas";
import { updatePageSectionsDraft } from "../../src/server/content/service";

const adminRuntimeEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL,
);

const pageContentEnvConfigured = Boolean(
  adminRuntimeEnvConfigured && hasRoleTestCredentials(),
);

let pageContentReady = false;
let pageContentSetupError: unknown;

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

function createPageSectionsSelectMock(rows: unknown[]) {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(rows),
        }),
      }),
    }),
  } as never;
}

function createPageSectionsWriteMock(existingRows: unknown[] = []) {
  const operations: unknown[] = [];
  const dbClient = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(existingRows),
        }),
      }),
    }),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        operations.push({ table, values });

        return {
          onConflictDoUpdate: (update: unknown) => {
            operations.push({ update });
            return Promise.resolve();
          },
        };
      },
    }),
  } as never;

  return { dbClient, operations };
}

function getSection(draft: ReturnType<typeof getDefaultPageSectionsDraft>, key: string) {
  const section = draft.sections.find((candidate) => candidate.key === key);

  if (!section) {
    throw new Error(`Missing section ${key}`);
  }

  return section;
}

function skipWhenPageContentUnavailable() {
  test.skip(
    !pageContentReady,
    "Database-backed page content E2E environment is required",
  );
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

test.describe("admin page fixed section model", () => {
  test("schema and migrations include section draft JSONB", () => {
    const pageSchema = readProjectFile("src/db/schema/pages.ts");
    const migrations = readDrizzleMigrations();

    expect(pageSchema).toContain("jsonb");
    expect(pageSchema).toContain('sectionsDraft: jsonb("sections_draft")');
    expect(pageSchema).toContain("$type<PageSectionsDraftState>()");
    expect(migrations).toContain('"sections_draft" jsonb');
  });

  test("defines fixed section schemas per page with user-facing labels", () => {
    expect(FIXED_PUBLIC_PAGE_KEYS).toEqual([
      "home",
      "giai-phap",
      "website-mau",
      "kien-thuc",
      "gioi-thieu",
      "lien-he",
    ]);

    const homeSections = getPageSectionDefinitions("home");
    expect(homeSections.map((section) => section.key)).toEqual([
      "audience-group",
      "benefits",
      "service-packages",
      "process",
      "featured-samples",
      "psb-values",
      "commitments",
      "final-cta",
      "faq",
    ]);
    expect(homeSections.map((section) => section.label)).toContain("Nhóm khách hàng");
    expect(homeSections.every((section) => section.label !== section.key)).toBe(true);
    expect(homeSections.every((section) => !section.label.includes("_"))).toBe(true);
    expect(homeSections.find((section) => section.key === "final-cta"))
      .toMatchObject({
        canDisable: true,
        disableRequiresConfirmation: true,
      });

    for (const slug of FIXED_PUBLIC_PAGE_KEYS) {
      const definitions = getPageSectionDefinitions(slug);
      const defaults = getDefaultPageSectionsDraft(slug);

      expect(definitions.length).toBeGreaterThan(0);
      expect(defaults.version).toBe(1);
      expect(defaults.sections.map((section) => section.key)).toEqual(
        definitions.map((section) => section.key),
      );
    }
  });

  test("validates fixed section payloads and critical disable confirmation", () => {
    const defaultDraft = getDefaultPageSectionsDraft("home");
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(defaultDraft),
    }).success).toBe(true);
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "unknown",
      sectionsJson: JSON.stringify(defaultDraft),
    }).success).toBe(false);

    const unknownSectionDraft = {
      ...defaultDraft,
      sections: [
        ...defaultDraft.sections,
        { key: "unknown", enabled: true, order: 999, fields: {} },
      ],
    };
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(unknownSectionDraft),
    }).success).toBe(false);

    const unknownFieldDraft = structuredClone(defaultDraft);
    getSection(unknownFieldDraft, "audience-group").fields.internalKey = "hidden";
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(unknownFieldDraft),
    }).success).toBe(false);

    const unknownItemDraft = structuredClone(defaultDraft);
    getSection(unknownItemDraft, "audience-group").items?.push({
      id: "unknown-item",
      order: 999,
      fields: {
        title: "Unknown",
        description: "Unknown",
      },
    });
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(unknownItemDraft),
    }).success).toBe(false);

    const missingSectionDraft = structuredClone(defaultDraft);
    missingSectionDraft.sections = missingSectionDraft.sections.filter(
      (section) => section.key !== "faq",
    );
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(missingSectionDraft),
    }).success).toBe(false);

    const missingItemDraft = structuredClone(defaultDraft);
    const missingItemSection = getSection(missingItemDraft, "audience-group");
    missingItemSection.items = missingItemSection.items?.filter(
      (item) => item.id !== "real-estate",
    );
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(missingItemDraft),
    }).success).toBe(false);

    const missingFieldDraft = structuredClone(defaultDraft);
    delete getSection(missingFieldDraft, "audience-group").fields.title;
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(missingFieldDraft),
    }).success).toBe(false);

    const invalidOrderDraft = structuredClone(defaultDraft);
    getSection(invalidOrderDraft, "audience-group").order = 0;
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(invalidOrderDraft),
    }).success).toBe(false);

    const duplicateOrderDraft = structuredClone(defaultDraft);
    getSection(duplicateOrderDraft, "benefits").order =
      getSection(duplicateOrderDraft, "audience-group").order;
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(duplicateOrderDraft),
    }).success).toBe(false);

    const duplicateItemDraft = structuredClone(defaultDraft);
    const audienceItems = getSection(duplicateItemDraft, "audience-group").items;
    audienceItems?.push(structuredClone(audienceItems[0]!));
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(duplicateItemDraft),
    }).success).toBe(false);

    const criticalDisabledDraft = structuredClone(defaultDraft);
    getSection(criticalDisabledDraft, "final-cta").enabled = false;
    const missingConfirmationResult = updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(criticalDisabledDraft),
    });
    expect(missingConfirmationResult.success).toBe(false);
    if (!missingConfirmationResult.success) {
      expect(missingConfirmationResult.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["sectionsJson.sections.final-cta.disableConfirmed"],
            message: expect.stringContaining("Cần xác nhận"),
          }),
        ]),
      );
    }

    getSection(criticalDisabledDraft, "final-cta").disableConfirmed = true;
    expect(updatePageSectionsDraftSchema.safeParse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(criticalDisabledDraft),
    }).success).toBe(true);
  });

  test("keeps disabled draft data while publish projection omits disabled sections", () => {
    const draft = getDefaultPageSectionsDraft("home");
    const audience = getSection(draft, "audience-group");
    audience.enabled = false;
    audience.fields.title = "Nhóm khách hàng đã lưu";

    const publishable = getPublishablePageSections(draft);

    expect(publishable.map((section) => section.key)).not.toContain("audience-group");
    expect(getSection(draft, "audience-group")).toMatchObject({
      enabled: false,
      fields: {
        title: "Nhóm khách hàng đã lưu",
      },
    });
  });

  test("returns section draft values from persisted rows or fallback defaults", async () => {
    const fallback = await getPageSectionsDraftBySlug("home", {
      dbClient: createPageSectionsSelectMock([]),
    });

    expect(fallback?.sections.map((section) => section.key)).toContain("final-cta");

    const persistedDraft = getDefaultPageSectionsDraft("home");
    getSection(persistedDraft, "audience-group").enabled = false;
    getSection(persistedDraft, "audience-group").order = 99;

    const persisted = await getPageSectionsDraftBySlug("home", {
      dbClient: createPageSectionsSelectMock([
        {
          sectionsDraft: persistedDraft,
        },
      ]),
    });

    expect(getSection(persisted!, "audience-group")).toMatchObject({
      enabled: false,
      order: 99,
    });
    expect(persisted?.sections.map((section) => section.key)).toContain("final-cta");
  });

  test("publish validation returns field errors and checklist blockers", () => {
    const draft = getDefaultPageSectionsDraft("home");
    getSection(draft, "final-cta").fields.title = "";

    const result = validatePageSectionsForPublish("home", draft, {
      pageSlug: "home",
      seoTitle: "SEO title",
      metaDescription: "Meta description",
      heroEyebrow: "",
      heroTitle: "",
      heroDescription: "",
      primaryCtaLabel: "",
      primaryCtaHref: "",
      secondaryCtaLabel: "",
      secondaryCtaHref: "",
      heroMediaRef: "",
    });

    expect(result.valid).toBe(false);
    expect(result.fieldErrors["sections.final-cta.fields.title"]).toContain(
      "CTA cuối trang",
    );
    expect(result.fieldErrors["seoHero.heroTitle"]).toContain("hero");
    expect(result.fieldErrors["seoHero.primaryCtaHref"]).toContain("CTA");
    expect(result.checklist).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          level: "blocker",
          sectionKey: "final-cta",
        }),
        expect.objectContaining({
          level: "blocker",
          fieldPath: "seoHero.heroTitle",
        }),
      ]),
    );
  });

  test("saves section draft rows without touching SEO or publish metadata", async () => {
    const revisionInputs: unknown[] = [];
    const sectionsDraft = getDefaultPageSectionsDraft("home");
    getSection(sectionsDraft, "audience-group").enabled = false;

    const parsedInput = updatePageSectionsDraftSchema.parse({
      pageSlug: "home",
      sectionsJson: JSON.stringify(sectionsDraft),
    });
    const { dbClient, operations } = createPageSectionsWriteMock([
      {
        id: "home",
        slug: "home",
        label: "Trang chủ",
        publicPath: "/",
        status: "published",
        sectionsDraft: getDefaultPageSectionsDraft("home"),
        updatedAt: new Date("2026-06-21T08:30:00.000Z"),
        publishedAt: new Date("2026-06-21T08:00:00.000Z"),
      },
    ]);
    const result = await updatePageSectionsDraft(parsedInput, {
      actorUserId: "user-1",
      dbClient,
      now: new Date("2026-06-22T03:00:00.000Z"),
      recordRevisionFn: async (input: unknown) => {
        revisionInputs.push(input);
      },
    });

    expect(result).toMatchObject({
      success: true,
      message: "Bản nháp section đã được lưu.",
    });
    expect(operations).toHaveLength(2);
    expect(operations[0]).toMatchObject({
      values: expect.objectContaining({
        id: "home",
        slug: "home",
        sectionsDraft: expect.objectContaining({
          version: 1,
        }),
      }),
    });
    expect(operations[1]).toMatchObject({
      update: {
        target: expect.anything(),
        set: expect.objectContaining({
          sectionsDraft: expect.anything(),
          updatedByUserId: "user-1",
        }),
      },
    });
    const updateSet = (operations[1] as {
      update: { set: Record<string, unknown> };
    }).update.set;
    expect(updateSet).not.toHaveProperty("seoTitle");
    expect(updateSet).not.toHaveProperty("publishedAt");
    expect(revisionInputs[0]).toMatchObject({
      entityType: "page_content",
      entityId: "home",
      entityLabel: "Trang chủ",
      changeType: "draft_saved",
      actorUserId: "user-1",
      newSnapshot: expect.objectContaining({
        pageSlug: "home",
        sectionsDraft: expect.objectContaining({
          version: 1,
        }),
      }),
    });
  });
});

test.describe("admin page section editor UI contract", () => {
  test("renders the section editor without publish, preview or builder controls", () => {
    const editorPage = readProjectFile("src/pages/admin/pages/[slug].astro");
    const sectionForm = readProjectFile("src/components/admin/pages/PageSectionsForm.astro");
    const contentAction = readProjectFile("src/actions/content.ts");
    const publicPages = [
      "src/pages/index.astro",
      "src/pages/giai-phap.astro",
      "src/pages/website-mau.astro",
      "src/pages/kien-thuc.astro",
      "src/pages/gioi-thieu.astro",
      "src/pages/lien-he.astro",
    ].map(readProjectFile).join("\n");

    expect(editorPage).toContain("getPageSectionsDraftBySlug");
    expect(editorPage).toContain("normalizePageSectionsDraft");
    expect(editorPage).toContain("PageSectionsForm");
    expect(editorPage).not.toContain("Story 3.3");
    expect(contentAction).toContain("updatePageSectionsDraft");
    expect(sectionForm).toContain("data-page-sections-form");
    expect(sectionForm).toContain("data-initial-snapshot");
    expect(sectionForm).toContain("beforeunload");
    expect(sectionForm).toContain("Đang hiển thị");
    expect(sectionForm).toContain("Đã tắt");
    expect(sectionForm).toContain("Tắt section này có thể làm giảm chuyển đổi");
    expect(sectionForm).toContain('type="number"');
    expect(sectionForm).not.toMatch(/draggable|ondrag|dropzone|create-new-page|duplicate/i);
    expect(editorPage).not.toContain("PreviewToolbar");
    expect(editorPage).not.toContain("actions.content.publishPage");
    expect(publicPages).not.toContain("getPageSectionsDraftBySlug");
    expect(publicPages).not.toContain("sectionsDraft");
    expect(publicPages).not.toContain("actions.content.updatePageSectionsDraft");
  });
});

test.describe("admin page sections by role", () => {
  test.beforeAll(async () => {
    if (pageContentEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("sales");
        pageContentReady = true;
      } catch (error) {
        pageContentSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed page section E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(pageContentEnvConfigured).toBe(true);
    expect(pageContentSetupError).toBeUndefined();
    expect(pageContentReady).toBe(true);
  });

  test("Admin can save section visibility and item order, Sales is denied", async ({
    page,
  }) => {
    skipWhenPageContentUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/pages/home");

    await page.getByLabel("Tắt section Nhóm khách hàng").check();
    await page.getByLabel("Thứ tự item Môi giới BĐS").fill("5");
    await page.getByLabel("Tắt section CTA cuối trang").check();
    await page.getByLabel("Tôi hiểu section này ảnh hưởng chuyển đổi").check();
    await page.getByRole("button", { name: "Lưu nháp sections" }).click();

    await expect(page.getByText("Bản nháp section đã được lưu.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Tắt section Nhóm khách hàng")).toBeChecked();
    await expect(page.getByLabel("Thứ tự item Môi giới BĐS")).toHaveValue("5");

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/pages/home");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.locator("[data-page-sections-form]")).toHaveCount(0);
  });
});
