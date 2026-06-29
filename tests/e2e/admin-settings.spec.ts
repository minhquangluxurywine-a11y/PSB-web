import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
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
import {
  getDefaultBrandSeoSettingsValues,
  getDefaultCompanyContactSettingsValues,
  getDraftGlobalSettings,
  getGlobalSettingsPublishState,
  getPublishedGlobalSettings,
  toBrandSeoSettingsValues,
  toCompanyContactSettingsValues,
} from "../../src/server/settings/queries";
import {
  updateBrandSeoSettingsSchema,
  updateCompanyContactSettingsSchema,
} from "../../src/server/settings/schemas";
import {
  publishGlobalSettings,
  updateBrandSeoSettings,
  updateCompanyContactSettings,
} from "../../src/server/settings/service";

const settingsEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

let settingsReady = false;
let settingsSetupError: unknown;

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

function skipWhenSettingsUnavailable() {
  test.skip(!settingsReady, "Database-backed settings E2E environment is required");
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

async function expectDirectSettingsUpdateDenied(
  browser: Browser,
  actionUrl: string,
  email: string,
  password: string,
  form: Record<string, string> = getValidSettingsInput(randomUUID()),
) {
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await signIn(page, email, password);

    const response = await page.request.post(actionUrl, {
      form,
    });

    expect([401, 403]).toContain(response.status());
  } finally {
    await context.close();
  }
}

function getValidSettingsInput(runId = "baseline") {
  return {
    companyName: `Công ty PSB ${runId}`,
    shortName: "PSB",
    slogan: "Website và thương hiệu cá nhân cho chuyên gia",
    description: "PSB giúp chuyên gia xây dựng hệ thống hiện diện online rõ ràng.",
    hotline: "0353 6688 23",
    email: `settings-${runId}@example.com`,
    address: "102 Tố Hữu, Hà Đông",
    workingHours: "Thứ 2 - Thứ 6, 08:00 - 17:30",
    onlineSupportHours: "18:00 - 22:00",
    responseCommitment: "Trong vòng 24 giờ làm việc",
  };
}

function getValidBrandSeoInput(runId = "baseline") {
  return {
    zaloUrl: `https://zalo.me/psb-${runId}`,
    facebookUrl: `https://facebook.com/psb.${runId}`,
    logoRef: `/assets/brand/psb-${runId}.svg`,
    faviconRef: `/assets/brand/favicon-${runId}.ico`,
    defaultSeoTitle: `PSB ${runId}`,
    defaultMetaDescription: `Default metadata for PSB ${runId}.`,
  };
}

function createSelectMock(rows: unknown[]) {
  return {
    select: () => ({
      from: () => ({
        leftJoin: () => ({
          where: () => ({
            limit: () => Promise.resolve(rows),
          }),
        }),
        where: () => ({
          limit: () => Promise.resolve(rows),
        }),
      }),
    }),
  } as never;
}

function createSettingsRevisionMock(rows: Array<Record<string, unknown> | null>) {
  const inserted: Record<string, unknown>[] = [];
  const conflictSets: Record<string, unknown>[] = [];
  const selectRows = [...rows];

  return {
    inserted,
    conflictSets,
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
            onConflictDoUpdate: (config: { set: Record<string, unknown> }) => {
              conflictSets.push(config.set);

              return Promise.resolve();
            },
          };
        },
      }),
    } as never,
  };
}

test.describe("admin settings model", () => {
  test("keeps Website Settings route Admin-only", () => {
    expect(canAccessAdminRoute("admin", "/admin/settings")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/settings")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/settings")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/preview/settings")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/preview/settings")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/preview/settings")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/preview/settings/")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/preview/settings/")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/preview/settings/")).toBe(false);
    expect(canAccessAdminRoute("editor", "/admin/preview/content")).toBe(true);
  });

  test("provides defaults from transitional site config", () => {
    expect(getDefaultCompanyContactSettingsValues()).toMatchObject({
      companyName: "Công ty PSB",
      shortName: "PSB",
      hotline: "0353 6688 23",
      email: "contact.psbrand@gmail.com",
      workingHours: "Thứ 2 - Thứ 6, 08:00 - 17:30",
      onlineSupportHours: "18:00 - 22:00",
      responseCommitment: "Trong vòng 24 giờ làm việc",
    });
  });

  test("provides brand and SEO defaults from transitional site config", () => {
    const companyDefaults = getDefaultCompanyContactSettingsValues();

    expect(getDefaultBrandSeoSettingsValues()).toEqual({
      zaloUrl: "",
      facebookUrl: "",
      logoRef: "",
      faviconRef: "",
      defaultSeoTitle: companyDefaults.companyName,
      defaultMetaDescription: companyDefaults.description,
    });
  });

  test("normalizes and validates company/contact settings input", () => {
    const parsed = updateCompanyContactSettingsSchema.parse({
      companyName: "  Công ty PSB  ",
      shortName: " PSB ",
      slogan: "  Xây dựng Website & Thương hiệu cá nhân  ",
      description: "  Mô tả đủ rõ về PSB.  ",
      hotline: "  +84 353 6688 23  ",
      email: " CONTACT.PSBRAND@GMAIL.COM ",
      address: "  102 Tố Hữu, Hà Đông  ",
      workingHours: "  Thứ 2 - Thứ 6, 08:00 - 17:30  ",
      onlineSupportHours: "  18:00 - 22:00  ",
      responseCommitment: "  Trong vòng 24 giờ làm việc  ",
    });

    expect(parsed).toEqual({
      companyName: "Công ty PSB",
      shortName: "PSB",
      slogan: "Xây dựng Website & Thương hiệu cá nhân",
      description: "Mô tả đủ rõ về PSB.",
      hotline: "+84 353 6688 23",
      email: "contact.psbrand@gmail.com",
      address: "102 Tố Hữu, Hà Đông",
      workingHours: "Thứ 2 - Thứ 6, 08:00 - 17:30",
      onlineSupportHours: "18:00 - 22:00",
      responseCommitment: "Trong vòng 24 giờ làm việc",
    });
  });

  test("rejects missing required fields and invalid email or hotline", () => {
    const parsed = updateCompanyContactSettingsSchema.safeParse({
      companyName: "",
      shortName: "",
      slogan: "",
      description: "",
      hotline: "call-me",
      email: "not-an-email",
      address: "",
      workingHours: "",
      onlineSupportHours: "",
      responseCommitment: "",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining([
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
        ]),
      );
    }
  });

  test("normalizes and validates brand and SEO settings input", () => {
    const parsed = updateBrandSeoSettingsSchema.parse({
      zaloUrl: " https://zalo.me/psb ",
      facebookUrl: " http://facebook.com/psb ",
      logoRef: " /assets/brand/psb-logo.svg ",
      faviconRef: " https://cdn.example.com/favicon.ico?cache=1 ",
      defaultSeoTitle: " PSB Admin ",
      defaultMetaDescription: " Default metadata for PSB public pages. ",
    });

    expect(parsed).toEqual({
      zaloUrl: "https://zalo.me/psb",
      facebookUrl: "http://facebook.com/psb",
      logoRef: "/assets/brand/psb-logo.svg",
      faviconRef: "https://cdn.example.com/favicon.ico?cache=1",
      defaultSeoTitle: "PSB Admin",
      defaultMetaDescription: "Default metadata for PSB public pages.",
    });
  });

  test("allows blank optional brand links and asset references", () => {
    expect(
      updateBrandSeoSettingsSchema.parse({
        zaloUrl: "",
        facebookUrl: "   ",
        logoRef: "",
        faviconRef: "   ",
        defaultSeoTitle: "PSB",
        defaultMetaDescription: "PSB default description.",
      }),
    ).toEqual({
      zaloUrl: "",
      facebookUrl: "",
      logoRef: "",
      faviconRef: "",
      defaultSeoTitle: "PSB",
      defaultMetaDescription: "PSB default description.",
    });
  });

  test("rejects invalid brand links, asset references and SEO fields", () => {
    const parsed = updateBrandSeoSettingsSchema.safeParse({
      zaloUrl: "#",
      facebookUrl: "javascript:alert(1)",
      logoRef: "/assets/logo.gif",
      faviconRef: "data:image/png;base64,abc",
      defaultSeoTitle: "",
      defaultMetaDescription: "x".repeat(171),
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining([
          "zaloUrl",
          "facebookUrl",
          "logoRef",
          "faviconRef",
          "defaultSeoTitle",
          "defaultMetaDescription",
        ]),
      );
    }
  });

  test("rejects malformed, non-http and protocol-relative brand inputs", () => {
    for (const input of [
      {
        ...getValidBrandSeoInput("malformed-url"),
        zaloUrl: "not-a-url",
      },
      {
        ...getValidBrandSeoInput("non-http-zalo"),
        zaloUrl: "mailto:contact@example.com",
      },
      {
        ...getValidBrandSeoInput("non-http-facebook"),
        facebookUrl: "ftp://facebook.com/psb",
      },
      {
        ...getValidBrandSeoInput("protocol-relative-logo"),
        logoRef: "//cdn.example.com/psb-logo.svg",
      },
      {
        ...getValidBrandSeoInput("protocol-relative-favicon"),
        faviconRef: "//cdn.example.com/favicon.ico",
      },
    ]) {
      expect(updateBrandSeoSettingsSchema.safeParse(input).success).toBe(false);
    }
  });

  test("maps persisted rows to form values", () => {
    expect(
      toCompanyContactSettingsValues({
        companyName: "Công ty PSB",
        shortName: "PSB",
        slogan: "Slogan",
        description: "Description",
        hotline: "0353 6688 23",
        email: "contact@example.com",
        address: "Hà Đông",
        workingHours: "08:00 - 17:30",
        onlineSupportHours: "18:00 - 22:00",
        responseCommitment: "Trong vòng 24 giờ",
      }),
    ).toEqual({
      companyName: "Công ty PSB",
      shortName: "PSB",
      slogan: "Slogan",
      description: "Description",
      hotline: "0353 6688 23",
      email: "contact@example.com",
      address: "Hà Đông",
      workingHours: "08:00 - 17:30",
      onlineSupportHours: "18:00 - 22:00",
      responseCommitment: "Trong vòng 24 giờ",
    });
  });

  test("maps persisted brand and SEO rows with fallback defaults", () => {
    const defaults = getDefaultBrandSeoSettingsValues();

    expect(
      toBrandSeoSettingsValues({
        zaloUrl: null,
        facebookUrl: "https://facebook.com/psb",
        logoRef: null,
        faviconRef: "/favicon.svg",
        defaultSeoTitle: null,
        defaultMetaDescription: "Persisted description",
      }),
    ).toEqual({
      ...defaults,
      facebookUrl: "https://facebook.com/psb",
      faviconRef: "/favicon.svg",
      defaultMetaDescription: "Persisted description",
    });
  });

  test("published global settings fall back to site config before first publish", async () => {
    const published = await getPublishedGlobalSettings({
      dbClient: createSelectMock([]),
    });

    expect(published).toMatchObject({
      source: "fallback",
      publishedAt: null,
      publishedByUserId: null,
      publishedByEmail: null,
      zaloUrl: "",
      facebookUrl: "",
      logoRef: "",
      faviconRef: "",
    });
    expect(published.companyName).toBe(getDefaultCompanyContactSettingsValues().companyName);
    expect(published.defaultSeoTitle).toBe(
      getDefaultBrandSeoSettingsValues().defaultSeoTitle,
    );
  });

  test("draft and publish state read models keep draft separate from published", async () => {
    const draftRow = {
      ...getValidSettingsInput("draft-read"),
      ...getValidBrandSeoInput("draft-read"),
      updatedAt: new Date("2026-06-21T01:00:00.000Z"),
    };
    const publishedRow = {
      id: "global",
      ...getValidSettingsInput("published-read"),
      ...getValidBrandSeoInput("published-read"),
      publishedAt: new Date("2026-06-20T01:00:00.000Z"),
      publishedByUserId: "user-1",
      publishedByEmail: "admin@example.com",
    };

    const draft = await getDraftGlobalSettings({
      dbClient: createSelectMock([draftRow]),
    });
    const state = await getGlobalSettingsPublishState({
      draftDbClient: createSelectMock([draftRow]),
      publishedDbClient: createSelectMock([publishedRow]),
    });

    expect(draft.companyName).toBe(draftRow.companyName);
    expect(state.draft.companyName).toBe(draftRow.companyName);
    expect(state.published.companyName).toBe(publishedRow.companyName);
    expect(state.hasUnpublishedChanges).toBe(true);
    expect(state.published.publishedByEmail).toBe("admin@example.com");
  });

  test("returns retryable service result when persistence fails", async () => {
    const input = getValidSettingsInput("retryable");
    const result = await updateCompanyContactSettings(input, {
      actorUserId: "user-1",
      dbClient: {
        insert: () => {
          throw new Error("database unavailable");
        },
      },
    });

    expect(result).toMatchObject({
      success: false,
      values: input,
      retryable: true,
    });
    if (!result.success) {
      expect(result.formError).toContain("Chưa lưu được cài đặt");
    }
  });
  test("returns retryable brand/SEO service result when persistence fails", async () => {
    const input = getValidBrandSeoInput("retryable");
    const result = await updateBrandSeoSettings(input, {
      actorUserId: "user-1",
      dbClient: {
        insert: () => {
          throw new Error("database unavailable");
        },
      },
    });

    expect(result).toMatchObject({
      success: false,
      values: input,
      retryable: true,
    });
  });

  test("brand/SEO service insert uses contact defaults and conflict update preserves contact fields", async () => {
    const input = getValidBrandSeoInput("write-contract");
    const companyDefaults = getDefaultCompanyContactSettingsValues();
    const newDraftRow = {
      id: "global",
      ...companyDefaults,
      ...input,
      updatedByUserId: "user-1",
      createdAt: new Date("2026-06-21T01:00:00.000Z"),
      updatedAt: new Date("2026-06-21T01:00:00.000Z"),
    };
    const { dbClient, inserted, conflictSets } = createSettingsRevisionMock([
      null,
      newDraftRow,
    ]);

    const result = await updateBrandSeoSettings(input, {
      actorUserId: "user-1",
      dbClient,
    });

    const insertedValues = inserted.find((values) => !("entityType" in values));
    const revisionValues = inserted.find((values) => "entityType" in values);
    const conflictSet = conflictSets[0];

    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      id: "global",
      ...companyDefaults,
      ...input,
      updatedByUserId: "user-1",
    });
    expect(conflictSet).toMatchObject({
      ...input,
      updatedByUserId: "user-1",
    });
    expect(conflictSet).not.toHaveProperty("companyName");
    expect(conflictSet).not.toHaveProperty("hotline");
    expect(revisionValues).toMatchObject({
      entityType: "global_settings",
      changeType: "draft_saved",
      createdByUserId: "user-1",
    });
    expect(revisionValues?.newSnapshot).not.toHaveProperty("updatedByUserId");
  });

  test("publish service copies validated draft to published snapshot with metadata", async () => {
    const draft = {
      ...getValidSettingsInput("publish"),
      ...getValidBrandSeoInput("publish"),
    };
    const publishedAt = new Date("2026-06-21T02:30:00.000Z");
    const newPublishedRow = {
      id: "global",
      ...draft,
      publishedByUserId: "user-1",
      publishedAt,
    };
    const { dbClient, inserted, conflictSets } = createSettingsRevisionMock([
      null,
      newPublishedRow,
    ]);

    const result = await publishGlobalSettings({
      actorUserId: "user-1",
      draft,
      now: publishedAt,
      dbClient,
    });

    const insertedValues = inserted.find((values) => !("entityType" in values));
    const revisionValues = inserted.find((values) => "entityType" in values);
    const conflictSet = conflictSets[0];

    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      id: "global",
      ...draft,
      publishedByUserId: "user-1",
      publishedAt,
    });
    expect(conflictSet).toMatchObject({
      ...draft,
      publishedByUserId: "user-1",
      publishedAt,
    });

    if (result.success) {
      expect(result.publishedValues).toMatchObject({
        source: "published",
        companyName: draft.companyName,
        defaultSeoTitle: draft.defaultSeoTitle,
        publishedByUserId: "user-1",
        publishedAt,
      });
    }
    expect(revisionValues).toMatchObject({
      entityType: "global_settings",
      changeType: "published",
      createdByUserId: "user-1",
    });
    expect(revisionValues?.newSnapshot).not.toHaveProperty("publishedByUserId");
  });

  test("publish service blocks invalid draft with target field anchors before writing", async () => {
    const draft = {
      ...getValidSettingsInput("publish-blocked"),
      ...getValidBrandSeoInput("publish-blocked"),
      companyName: "",
      email: "not-an-email",
      defaultSeoTitle: "",
    };
    let insertCalled = false;

    const result = await publishGlobalSettings({
      actorUserId: "user-1",
      draft,
      dbClient: {
        insert: () => {
          insertCalled = true;
          throw new Error("should not write invalid draft");
        },
      } as never,
    });

    expect(result.success).toBe(false);
    expect(insertCalled).toBe(false);
    if (!result.success) {
      expect(result.blockers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: "companyName",
            targetId: "#settings-companyName",
            section: "companyContact",
          }),
          expect.objectContaining({
            field: "defaultSeoTitle",
            targetId: "#brand-seo-defaultSeoTitle",
            section: "brandSeo",
          }),
        ]),
      );
    }
  });

  test("publish service blocks legacy null required SEO fields before writing", async () => {
    const draftRow = {
      ...getValidSettingsInput("legacy-null-seo"),
      zaloUrl: null,
      facebookUrl: null,
      logoRef: null,
      faviconRef: null,
      defaultSeoTitle: null,
      defaultMetaDescription: null,
      updatedAt: new Date("2026-06-21T03:00:00.000Z"),
    };
    const selectMock = createSelectMock([draftRow]) as { select: () => unknown };
    let insertCalled = false;

    const result = await publishGlobalSettings({
      actorUserId: "user-1",
      dbClient: {
        select: selectMock.select,
        insert: () => {
          insertCalled = true;
          throw new Error("should not write invalid legacy draft");
        },
      } as never,
    });

    expect(result.success).toBe(false);
    expect(insertCalled).toBe(false);
    if (!result.success) {
      expect(result.blockers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: "defaultSeoTitle",
            targetId: "#brand-seo-defaultSeoTitle",
            section: "brandSeo",
          }),
          expect.objectContaining({
            field: "defaultMetaDescription",
            targetId: "#brand-seo-defaultMetaDescription",
            section: "brandSeo",
          }),
        ]),
      );
    }
  });

  test("publish service returns retryable failure without changing draft on persistence error", async () => {
    const draft = {
      ...getValidSettingsInput("publish-retry"),
      ...getValidBrandSeoInput("publish-retry"),
    };

    const result = await publishGlobalSettings({
      actorUserId: "user-1",
      draft,
      dbClient: {
        insert: () => {
          throw new Error("database unavailable");
        },
      } as never,
    });

    expect(result).toMatchObject({
      success: false,
      draft,
      retryable: true,
    });
  });
});

test.describe("admin settings UX contract", () => {
  test("uses shared form primitives and settings action namespace", () => {
    const settingsPage = readProjectFile("src/pages/admin/settings.astro");
    const settingsForm = readProjectFile(
      "src/components/admin/settings/CompanyContactSettingsForm.astro",
    );
    const brandSeoForm = readProjectFile(
      "src/components/admin/settings/BrandSeoSettingsForm.astro",
    );
    const publishPanel = readProjectFile(
      "src/components/admin/settings/PublishSettingsPanel.astro",
    );
    const previewPage = readProjectFile("src/pages/admin/preview/settings.astro");
    const permissions = readProjectFile("src/server/auth/permissions.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const settingsAction = readProjectFile("src/actions/settings.ts");
    const settingsService = readProjectFile("src/server/settings/service.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const settingsSchema = readProjectFile("src/db/schema/settings.ts");
    const baseLayout = readProjectFile("src/layouts/BaseLayout.astro");
    const publicHeader = readProjectFile("src/components/Header.astro");
    const publicFooter = readProjectFile("src/components/Footer.astro");
    const contactPage = readProjectFile("src/pages/lien-he.astro");

    expect(settingsPage).toContain("actions.settings.updateCompanyContactSettings");
    expect(settingsPage).toContain("actions.settings.updateBrandSeoSettings");
    expect(settingsPage).toContain("getGlobalSettingsPublishState");
    expect(settingsPage).toContain("PublishSettingsPanel");
    expect(settingsPage).toContain("formData.has(field)");
    expect(settingsPage).toContain(': ""');
    expect(settingsForm).toContain("AdminPanel");
    expect(settingsForm).toContain("AdminInlineMessage");
    expect(settingsForm).toContain("admin-field-message-error");
    expect(settingsForm).toContain("data-settings-form");
    expect(settingsForm).toContain("beforeunload");
    expect(settingsForm).toContain('aria-invalid={Boolean(error) ? "true" : undefined}');
    expect(brandSeoForm).toContain("AdminPanel");
    expect(brandSeoForm).toContain("AdminInlineMessage");
    expect(brandSeoForm).toContain("admin-field-message-error");
    expect(brandSeoForm).toContain("data-brand-seo-settings-form");
    expect(brandSeoForm).toContain("data-brand-seo-dirty-indicator");
    expect(brandSeoForm).toContain("beforeunload");
    expect(brandSeoForm).toContain("actions.settings.updateBrandSeoSettings");
    expect(brandSeoForm).toContain('aria-invalid={Boolean(error) ? "true" : undefined}');
    expect(publishPanel).toContain("actions.settings.publishGlobalSettings");
    expect(publishPanel).toContain("/admin/preview/settings");
    expect(publishPanel).toContain("data-publish-settings-form");
    expect(publishPanel).toContain("blockers.map");
    expect(previewPage).toContain("requireRole(ADMIN_ONLY_ROLES");
    expect(previewPage).toContain("getDraftGlobalSettings");
    expect(previewPage).not.toContain("getPublishedGlobalSettings");
    expect(permissions.indexOf('prefix: "/admin/preview/settings"')).toBeLessThan(
      permissions.indexOf('prefix: "/admin/preview"'),
    );
    expect(actionsIndex).toContain("settings");
    expect(settingsAction).toContain("requireRole(ADMIN_ONLY_ROLES");
    expect(settingsAction).toContain("updateCompanyContactSettings");
    expect(settingsAction).toContain("updateBrandSeoSettings");
    expect(settingsAction).toContain("publishGlobalSettings");
    expect(settingsAction).toContain("updateBrandSeoSettingsSchema");
    expect(settingsAction).toContain("Không có quyền xuất bản cài đặt website.");
    expect(settingsService).toContain("psb-site-settings-draft");
    expect(settingsService).toContain("getPublishDraftSettingsWithMetadata");
    expect(schemaIndex).toContain("settings");
    expect(settingsSchema).toContain('pgTable("site_settings"');
    expect(baseLayout).toContain("getPublishedGlobalSettings");
    expect(baseLayout).toContain("settings?: PublishedGlobalSettings");
    expect(baseLayout).not.toContain("getDraftGlobalSettings");
    expect(publicHeader).toContain("settings: PublishedGlobalSettings");
    expect(publicHeader).toContain("settings.hotline");
    expect(publicHeader).not.toContain("siteConfig.phone");
    expect(publicFooter).toContain("settings: PublishedGlobalSettings");
    expect(publicFooter).not.toContain("siteConfig.companyName");
    expect(contactPage).toContain("getPublishedGlobalSettings");
    expect(contactPage).toContain("settings={publicSettings}");
    expect(contactPage).toContain("quickContactCards");
    expect(contactPage).not.toContain("siteConfig.");
  });

  test("settings schema and migrations include brand and SEO columns", () => {
    const settingsSchema = readProjectFile("src/db/schema/settings.ts");
    const migrations = readDrizzleMigrations();

    for (const [propertyName, columnName] of [
      ["zaloUrl", "zalo_url"],
      ["facebookUrl", "facebook_url"],
      ["logoRef", "logo_ref"],
      ["faviconRef", "favicon_ref"],
      ["defaultSeoTitle", "default_seo_title"],
      ["defaultMetaDescription", "default_meta_description"],
    ] as const) {
      expect(settingsSchema).toContain(`${propertyName}: text("${columnName}")`);
      expect(migrations).toContain(`"${columnName}" text`);
    }
  });

  test("settings schema and migrations include published global settings snapshot", () => {
    const settingsSchema = readProjectFile("src/db/schema/settings.ts");
    const migrations = readDrizzleMigrations();

    expect(settingsSchema).toContain('publishedSiteSettings');
    expect(settingsSchema).toContain('pgTable("published_site_settings"');
    expect(settingsSchema).toContain("publishedByUserId");
    expect(settingsSchema).toContain("publishedAt");
    expect(migrations).toContain('CREATE TABLE "published_site_settings"');

    for (const columnName of [
      "company_name",
      "short_name",
      "slogan",
      "description",
      "hotline",
      "email",
      "address",
      "working_hours",
      "online_support_hours",
      "response_commitment",
      "zalo_url",
      "facebook_url",
      "logo_ref",
      "favicon_ref",
      "default_seo_title",
      "default_meta_description",
      "published_by_user_id",
      "published_at",
    ]) {
      expect(migrations).toContain(`"${columnName}"`);
    }
  });
});

test.describe("admin settings by role", () => {
  test.beforeAll(async () => {
    if (settingsEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        settingsReady = true;
      } catch (error) {
        settingsSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed settings E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(settingsEnvConfigured).toBe(true);
    expect(settingsSetupError).toBeUndefined();
    expect(settingsReady).toBe(true);
  });

  test("Admin can view and save company/contact settings", async ({ page }) => {
    skipWhenSettingsUnavailable();

    const runId = randomUUID();
    const input = getValidSettingsInput(runId);

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/settings");

    await expect(page.getByRole("heading", { name: "Cài đặt website" })).toBeVisible();
    await expect(page.getByLabel("Tên công ty")).toBeVisible();
    await expect(page.locator("[data-settings-form]").getByText("Bắt buộc")).toHaveCount(10);

    await page.getByLabel("Tên công ty").fill(input.companyName);
    await page.getByLabel("Tên ngắn").fill(input.shortName);
    await page.getByLabel("Slogan").fill(input.slogan);
    await page.getByLabel("Mô tả công ty").fill(input.description);
    await page.getByLabel("Hotline").fill(input.hotline);
    await page.getByLabel("Email").fill(input.email);
    await page.getByLabel("Địa chỉ").fill(input.address);
    await page.getByLabel("Giờ làm việc").fill(input.workingHours);
    await page.getByLabel("Giờ hỗ trợ online").fill(input.onlineSupportHours);
    await page.getByLabel("Cam kết phản hồi").fill(input.responseCommitment);

    await expect(page.locator("[data-dirty-indicator]")).toBeVisible();
    await page.getByRole("button", { name: "Lưu nháp thông tin" }).click();

    await expect(page.getByText("Bản nháp cài đặt website đã được lưu.")).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Tên công ty")).toHaveValue(input.companyName);
    await expect(page.getByLabel("Email")).toHaveValue(input.email);
  });

  test("Admin sees field-level errors and keeps attempted input", async ({ page }) => {
    skipWhenSettingsUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/settings");

    await page.getByLabel("Tên công ty").fill("");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Hotline").fill("call-me");
    await page.getByRole("button", { name: "Lưu nháp thông tin" }).click();

    await expect(page.getByText("Tên công ty là bắt buộc.")).toBeVisible();
    await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
    await expect(page.getByText("Hotline không hợp lệ.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("not-an-email");
    await expect(page.getByLabel("Hotline")).toHaveValue("call-me");
  });

  test("Admin can view and save brand/SEO settings", async ({ page }) => {
    skipWhenSettingsUnavailable();

    const runId = randomUUID();
    const input = getValidBrandSeoInput(runId);

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/settings");

    await expect(
      page.getByRole("heading", { name: "Nhận diện thương hiệu và SEO" }),
    ).toBeVisible();
    await expect(page.getByLabel("URL Zalo")).toBeVisible();
    await expect(page.getByLabel("Tiêu đề SEO mặc định")).toBeVisible();

    await page.getByLabel("URL Zalo").fill(input.zaloUrl);
    await page.getByLabel("URL Facebook").fill(input.facebookUrl);
    await page.getByLabel("Tham chiếu logo").fill(input.logoRef);
    await page.getByLabel("Tham chiếu favicon").fill(input.faviconRef);
    await page.getByLabel("Tiêu đề SEO mặc định").fill(input.defaultSeoTitle);
    await page
      .getByLabel("Mô tả meta mặc định")
      .fill(input.defaultMetaDescription);

    await expect(page.locator("[data-brand-seo-dirty-indicator]")).toBeVisible();
    await page.getByRole("button", { name: "Lưu nháp nhận diện và SEO" }).click();

    await expect(
      page.getByText("Bản nháp nhận diện và SEO đã được lưu."),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("URL Zalo")).toHaveValue(input.zaloUrl);
    await expect(page.getByLabel("URL Facebook")).toHaveValue(input.facebookUrl);
    await expect(page.getByLabel("Tham chiếu logo")).toHaveValue(input.logoRef);
    await expect(page.getByLabel("Tham chiếu favicon")).toHaveValue(
      input.faviconRef,
    );
    await expect(page.getByLabel("Tiêu đề SEO mặc định")).toHaveValue(
      input.defaultSeoTitle,
    );
    await expect(page.getByLabel("Mô tả meta mặc định")).toHaveValue(
      input.defaultMetaDescription,
    );
  });

  test("Admin sees brand/SEO field-level errors and keeps attempted input", async ({
    page,
  }) => {
    skipWhenSettingsUnavailable();

    const savedInput = getValidBrandSeoInput(randomUUID());

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/settings");

    await page.getByLabel("URL Zalo").fill(savedInput.zaloUrl);
    await page.getByLabel("URL Facebook").fill(savedInput.facebookUrl);
    await page.getByLabel("Tham chiếu logo").fill(savedInput.logoRef);
    await page.getByLabel("Tham chiếu favicon").fill(savedInput.faviconRef);
    await page.getByLabel("Tiêu đề SEO mặc định").fill(savedInput.defaultSeoTitle);
    await page
      .getByLabel("Mô tả meta mặc định")
      .fill(savedInput.defaultMetaDescription);
    await page.getByRole("button", { name: "Lưu nháp nhận diện và SEO" }).click();
    await expect(
      page.getByText("Bản nháp nhận diện và SEO đã được lưu."),
    ).toBeVisible();

    await page.getByLabel("URL Zalo").fill("#");
    await page.getByLabel("URL Facebook").fill("javascript:alert(1)");
    await page.getByLabel("Tham chiếu logo").fill("/assets/logo.gif");
    await page.getByLabel("Tham chiếu favicon").fill("data:image/png;base64,abc");
    await page.getByLabel("Tiêu đề SEO mặc định").fill("");
    await page
      .getByLabel("Mô tả meta mặc định")
      .fill("x".repeat(171));
    await page.getByRole("button", { name: "Lưu nháp nhận diện và SEO" }).click();

    await expect(page.getByLabel("URL Zalo")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByLabel("Tham chiếu logo")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByLabel("URL Zalo")).toHaveValue("#");
    await expect(page.getByLabel("URL Facebook")).toHaveValue(
      "javascript:alert(1)",
    );
    await expect(page.getByLabel("Tham chiếu logo")).toHaveValue(
      "/assets/logo.gif",
    );

    await page.reload();
    await expect(page.getByLabel("URL Zalo")).toHaveValue(savedInput.zaloUrl);
    await expect(page.getByLabel("URL Facebook")).toHaveValue(
      savedInput.facebookUrl,
    );
    await expect(page.getByLabel("Tham chiếu logo")).toHaveValue(
      savedInput.logoRef,
    );
    await expect(page.getByLabel("Tham chiếu favicon")).toHaveValue(
      savedInput.faviconRef,
    );
    await expect(page.getByLabel("Tiêu đề SEO mặc định")).toHaveValue(
      savedInput.defaultSeoTitle,
    );
    await expect(page.getByLabel("Mô tả meta mặc định")).toHaveValue(
      savedInput.defaultMetaDescription,
    );
  });

  test("Admin draft save stays private until published to public pages", async ({
    page,
  }) => {
    skipWhenSettingsUnavailable();

    const runId = randomUUID();
    const baselineContact = {
      ...getValidSettingsInput(`public-baseline-${runId}`),
      companyName: `Công ty public baseline ${runId}`,
      hotline: "0353 6611 00",
      email: `public-baseline-${runId}@example.com`,
      responseCommitment: `Phản hồi baseline ${runId}`,
    };
    const draftContact = {
      ...getValidSettingsInput(`public-draft-${runId}`),
      companyName: `Công ty public draft ${runId}`,
      hotline: "0353 6622 00",
      email: `public-draft-${runId}@example.com`,
      responseCommitment: `Phản hồi draft ${runId}`,
    };
    const baselineBrand = {
      ...getValidBrandSeoInput(`public-baseline-${runId}`),
      logoRef: "",
      faviconRef: "",
    };
    const draftBrand = {
      ...getValidBrandSeoInput(`public-draft-${runId}`),
      logoRef: "",
      faviconRef: "",
    };

    const saveDraft = async (
      contact: ReturnType<typeof getValidSettingsInput>,
      brand: ReturnType<typeof getValidBrandSeoInput>,
    ) => {
      await page.goto("/admin/settings");
      await page.getByLabel("Tên công ty").fill(contact.companyName);
      await page.getByLabel("Tên ngắn").fill(contact.shortName);
      await page.getByLabel("Slogan").fill(contact.slogan);
      await page.getByLabel("Mô tả công ty").fill(contact.description);
      await page.getByLabel("Hotline").fill(contact.hotline);
      await page.getByLabel("Email").fill(contact.email);
      await page.getByLabel("Địa chỉ").fill(contact.address);
      await page.getByLabel("Giờ làm việc").fill(contact.workingHours);
      await page.getByLabel("Giờ hỗ trợ online").fill(contact.onlineSupportHours);
      await page
        .getByLabel("Cam kết phản hồi")
        .fill(contact.responseCommitment);
      await page.getByRole("button", { name: "Lưu nháp thông tin" }).click();
      await expect(
        page.getByText("Bản nháp cài đặt website đã được lưu."),
      ).toBeVisible();

      await page.getByLabel("URL Zalo").fill(brand.zaloUrl);
      await page.getByLabel("URL Facebook").fill(brand.facebookUrl);
      await page.getByLabel("Tham chiếu logo").fill(brand.logoRef);
      await page.getByLabel("Tham chiếu favicon").fill(brand.faviconRef);
      await page.getByLabel("Tiêu đề SEO mặc định").fill(brand.defaultSeoTitle);
      await page
        .getByLabel("Mô tả meta mặc định")
        .fill(brand.defaultMetaDescription);
      await page
        .getByRole("button", { name: "Lưu nháp nhận diện và SEO" })
        .click();
      await expect(
        page.getByText("Bản nháp nhận diện và SEO đã được lưu."),
      ).toBeVisible();
    };

    const publishDraft = async () => {
      await page.getByRole("button", { name: "Publish cài đặt global" }).click();
      await expect(
        page.getByText("Cài đặt công khai đã được cập nhật."),
      ).toBeVisible();
    };

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await saveDraft(baselineContact, baselineBrand);
    await publishDraft();
    await saveDraft(draftContact, draftBrand);

    await page.goto("/lien-he");
    await expect(page.getByText(baselineContact.companyName).first()).toBeVisible();
    await expect(page.getByText(baselineContact.email).first()).toBeVisible();
    await expect(page.getByText(draftContact.companyName)).toHaveCount(0);
    await expect(page.getByText(draftContact.email)).toHaveCount(0);

    await page.goto("/admin/settings");
    await publishDraft();
    await page.goto("/lien-he");
    await expect(page.getByText(draftContact.companyName).first()).toBeVisible();
    await expect(page.getByText(draftContact.email).first()).toBeVisible();
  });

  test("Editor and Sales cannot direct-open or direct-post settings", async ({
    browser,
    page,
  }) => {
    skipWhenSettingsUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/settings");
    const actionPath = await page.locator("[data-settings-form]").getAttribute("action");
    const brandSeoActionPath = await page
      .locator("[data-brand-seo-settings-form]")
      .getAttribute("action");
    const publishActionPath = await page
      .locator("[data-publish-settings-form]")
      .getAttribute("action");
    expect(actionPath).toBeTruthy();
    expect(brandSeoActionPath).toBeTruthy();
    expect(publishActionPath).toBeTruthy();
    const actionUrl = new URL(actionPath ?? "", page.url()).toString();
    const brandSeoActionUrl = new URL(brandSeoActionPath ?? "", page.url()).toString();
    const publishActionUrl = new URL(publishActionPath ?? "", page.url()).toString();
    const protectedBrandSeoValues = {
      zaloUrl: await page.getByLabel("URL Zalo").inputValue(),
      facebookUrl: await page.getByLabel("URL Facebook").inputValue(),
      logoRef: await page.getByLabel("Tham chiếu logo").inputValue(),
      faviconRef: await page.getByLabel("Tham chiếu favicon").inputValue(),
      defaultSeoTitle: await page
        .getByLabel("Tiêu đề SEO mặc định")
        .inputValue(),
      defaultMetaDescription: await page
        .getByLabel("Mô tả meta mặc định")
        .inputValue(),
    };

    await page.getByRole("button", { name: "Đăng xuất" }).click();

    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByLabel("Tên công ty")).toHaveCount(0);
    await page.goto("/admin/preview/settings");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText("Preview nháp cài đặt website")).toHaveCount(0);

    await page.getByRole("button", { name: "Đăng xuất" }).click();

    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByLabel("Tên công ty")).toHaveCount(0);
    await page.goto("/admin/preview/settings");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText("Preview nháp cài đặt website")).toHaveCount(0);

    await expectDirectSettingsUpdateDenied(
      browser,
      actionUrl,
      TEST_EDITOR_EMAIL,
      TEST_EDITOR_PASSWORD,
    );
    await expectDirectSettingsUpdateDenied(
      browser,
      brandSeoActionUrl,
      TEST_EDITOR_EMAIL,
      TEST_EDITOR_PASSWORD,
      getValidBrandSeoInput(randomUUID()),
    );
    await expectDirectSettingsUpdateDenied(
      browser,
      publishActionUrl,
      TEST_EDITOR_EMAIL,
      TEST_EDITOR_PASSWORD,
      {},
    );
    await expectDirectSettingsUpdateDenied(
      browser,
      actionUrl,
      TEST_SALES_EMAIL,
      TEST_SALES_PASSWORD,
    );
    await expectDirectSettingsUpdateDenied(
      browser,
      brandSeoActionUrl,
      TEST_SALES_EMAIL,
      TEST_SALES_PASSWORD,
      getValidBrandSeoInput(randomUUID()),
    );
    await expectDirectSettingsUpdateDenied(
      browser,
      publishActionUrl,
      TEST_SALES_EMAIL,
      TEST_SALES_PASSWORD,
      {},
    );

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/settings");
    await expect(page.getByLabel("URL Zalo")).toHaveValue(
      protectedBrandSeoValues.zaloUrl,
    );
    await expect(page.getByLabel("URL Facebook")).toHaveValue(
      protectedBrandSeoValues.facebookUrl,
    );
    await expect(page.getByLabel("Tham chiếu logo")).toHaveValue(
      protectedBrandSeoValues.logoRef,
    );
    await expect(page.getByLabel("Tham chiếu favicon")).toHaveValue(
      protectedBrandSeoValues.faviconRef,
    );
    await expect(page.getByLabel("Tiêu đề SEO mặc định")).toHaveValue(
      protectedBrandSeoValues.defaultSeoTitle,
    );
    await expect(page.getByLabel("Mô tả meta mặc định")).toHaveValue(
      protectedBrandSeoValues.defaultMetaDescription,
    );
  });
});
