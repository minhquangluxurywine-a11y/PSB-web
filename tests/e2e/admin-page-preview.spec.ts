import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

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
import { getDefaultPageSectionsDraft } from "../../src/server/content/page-sections";
import { getPageDraftPreviewBySlug } from "../../src/server/content/queries";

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

function createPreviewSelectMock({
  pageRows = [],
  seoRows = [],
  sectionRows = [],
}: {
  pageRows?: unknown[];
  seoRows?: unknown[];
  sectionRows?: unknown[];
}) {
  let selectCount = 0;
  const operations: string[] = [];

  return {
    operations,
    dbClient: {
      select: () => {
        selectCount += 1;
        operations.push(`select:${selectCount}`);

        if (selectCount === 1) {
          return {
            from: () => {
              const fromResult: Record<string, unknown> = {};
              fromResult.leftJoin = () => fromResult;
              fromResult.orderBy = () => Promise.resolve(pageRows);

              return fromResult;
            },
          };
        }

        if (selectCount === 2) {
          return {
            from: () => {
              const fromResult: Record<string, unknown> = {};
              fromResult.leftJoin = () => fromResult;
              fromResult.where = () => ({
                limit: () => Promise.resolve(seoRows),
              });

              return fromResult;
            },
          };
        }

        return {
          from: () => ({
            where: () => ({
              limit: () => Promise.resolve(sectionRows),
            }),
          }),
        };
      },
    } as never,
  };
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
    "Database-backed page content preview E2E environment is required",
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

async function signOutIfNeeded(page: Page) {
  await page.goto("/admin/no-permission");
  const logoutButton = page.locator('form[action="/admin/logout"] button[type="submit"]').first();

  if (await logoutButton.isVisible().catch(() => false)) {
    await logoutButton.click();
    await expect(page).toHaveURL(/\/admin\/login(?:[?#]|$)/);
  }
}

async function restoreHomeHeroTitle(page: Page, title: string) {
  await signOutIfNeeded(page);
  await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
  await page.goto("/admin/pages/home");
  await page.locator("#page-seo-hero-heroTitle").fill(title);
  await page.locator("[data-page-seo-hero-form] button[type='submit']").click();
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#page-seo-hero-heroTitle")).toHaveValue(title);
}

test.describe("admin page draft preview contracts", () => {
  test("keeps page draft preview route protected and public routes draft-free", () => {
    const previewRoute = readProjectFile("src/pages/admin/preview/pages/[slug].astro");
    const previewComponent = readProjectFile("src/components/admin/pages/PageDraftPreview.astro");
    const editorPage = readProjectFile("src/pages/admin/pages/[slug].astro");
    const queries = readProjectFile("src/server/content/queries.ts");
    const permissions = readProjectFile("src/server/auth/permissions.ts");
    const publicPages = [
      "src/pages/index.astro",
      "src/pages/giai-phap.astro",
      "src/pages/website-mau.astro",
      "src/pages/kien-thuc.astro",
      "src/pages/gioi-thieu.astro",
      "src/pages/lien-he.astro",
    ].map(readProjectFile).join("\n");

    expect(previewRoute).toContain("export const prerender = false");
    expect(previewRoute).toContain("requireRole(CONTENT_ADMIN_ROLES");
    expect(previewRoute).toContain("getPageDraftPreviewBySlug");
    expect(previewRoute).toContain("PageDraftPreview");
    expect(previewRoute).not.toContain("actions.content.publishPage");
    expect(previewRoute).not.toMatch(/src\/pages\/api|staging|previewToken/i);

    expect(previewComponent).toContain("data-page-draft-preview");
    expect(previewComponent).toContain("data-preview-viewport");
    expect(previewComponent).toContain("data-preview-frame");
    expect(previewComponent).toContain("data-preview-media-fallback");
    expect(previewComponent).toContain("preview-hero-grid");
    expect(previewComponent).toContain("isSafeCtaHref");
    expect(previewComponent).toContain(
      '.page-draft-preview-frame[data-preview-size="mobile"] .preview-hero-grid',
    );
    expect(previewComponent).toContain("Desktop");
    expect(previewComponent).toContain("Mobile");
    expect(previewComponent).toContain("Media chưa cấu hình hoặc không hợp lệ");
    expect(previewComponent).not.toMatch(/draggable|ondrag|dropzone|actions\.content\.publishPage/i);

    expect(editorPage).toContain("/admin/preview/pages/${publicPage.slug}");
    expect(editorPage).toContain('target="_blank"');
    expect(editorPage).toContain("Preview dùng bản nháp đã lưu gần nhất");
    expect(editorPage).not.toContain("PreviewToolbar");

    expect(queries).toContain("getPageDraftPreviewBySlug");
    expect(queries).toContain("getPublishablePageSections");
    expect(queries).toContain("validatePageSectionsForPublish");
    expect(permissions.indexOf('prefix: "/admin/preview/settings"')).toBeLessThan(
      permissions.indexOf('prefix: "/admin/preview"'),
    );

    expect(publicPages).not.toContain("getPageDraftPreviewBySlug");
    expect(publicPages).not.toContain("getPageSectionsDraftBySlug");
    expect(publicPages).not.toContain("getPageSeoHeroDraftBySlug");
    expect(publicPages).not.toContain("sectionsDraft");
  });

  test("allows page preview only for content roles while settings preview stays Admin-only", () => {
    expect(canAccessAdminRoute("admin", "/admin/preview/pages/home")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/preview/pages/home")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/preview/pages/home")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/preview/settings")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/preview/settings")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/preview/settings")).toBe(false);
  });

  test("builds a draft preview model from fallback or persisted draft data", async () => {
    const fallbackMock = createPreviewSelectMock({});
    const fallback = await getPageDraftPreviewBySlug("home", {
      dbClient: fallbackMock.dbClient,
    });

    expect(fallback).toMatchObject({
      page: {
        slug: "home",
        publicPath: "/",
      },
      seoHero: {
        pageSlug: "home",
      },
    });
    expect(fallback?.sections.map((section) => section.key)).toContain("final-cta");
    expect(fallback?.mediaWarnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "heroMediaRef",
          editHref: "/admin/pages/home",
        }),
      ]),
    );
    expect(fallbackMock.operations).toEqual(["select:1", "select:2", "select:3"]);

    const persistedDraft = getDefaultPageSectionsDraft("home");
    getSection(persistedDraft, "audience-group").enabled = false;
    getSection(persistedDraft, "final-cta").order = 1;
    const persistedMock = createPreviewSelectMock({
      seoRows: [
        {
          seoTitle: "SEO preview",
          metaDescription: "Meta preview",
          heroEyebrow: "Eyebrow preview",
          heroTitle: "Hero preview",
          heroDescription: "Hero description preview",
          primaryCtaLabel: "Liên hệ",
          primaryCtaHref: "/lien-he",
          secondaryCtaLabel: "",
          secondaryCtaHref: "",
          heroMediaRef: "/assets/media/guide.pdf",
        },
      ],
      sectionRows: [
        {
          sectionsDraft: persistedDraft,
        },
      ],
    });
    const persisted = await getPageDraftPreviewBySlug("home", {
      dbClient: persistedMock.dbClient,
    });

    expect(persisted?.seoHero.heroTitle).toBe("Hero preview");
    expect(persisted?.sections[0]?.key).toBe("final-cta");
    expect(persisted?.sections.map((section) => section.key)).not.toContain(
      "audience-group",
    );
    expect(persisted?.mediaWarnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "heroMediaRef",
          value: "/assets/media/guide.pdf",
          message: expect.stringContaining("Media"),
        }),
      ]),
    );
    expect(persisted).not.toHaveProperty("sectionsDraft");

    await expect(
      getPageDraftPreviewBySlug("unknown", {
        dbClient: createPreviewSelectMock({}).dbClient,
      }),
    ).resolves.toBeNull();
  });
});

test.describe("admin page draft preview by role", () => {
  test.beforeAll(async () => {
    if (pageContentEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        pageContentReady = true;
      } catch (error) {
        pageContentSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed page preview E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(pageContentEnvConfigured).toBe(true);
    expect(pageContentSetupError).toBeUndefined();
    expect(pageContentReady).toBe(true);
  });

  test("Admin and Editor can preview saved drafts without changing public pages", async ({
    page,
  }) => {
    skipWhenPageContentUnavailable();

    const previewTitle = `Hero preview ${Date.now()}`;
    let originalHeroTitle = "";

    await page.goto("/admin/preview/pages/home");
    await expect(page).toHaveURL(/\/admin\/login(?:[?#]|$)/);

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/pages/home");
    originalHeroTitle = await page.locator("#page-seo-hero-heroTitle").inputValue();

    try {
    await page.getByLabel("Tiêu đề hero").fill(previewTitle);
    await page.getByRole("button", { name: "Lưu nháp SEO và hero" }).click();
    await expect(page.getByText("Bản nháp SEO và hero đã được lưu.")).toBeVisible();

    await page.goto("/admin/preview/pages/home");
    await expect(page.getByText("Preview nháp trang")).toBeVisible();
    await expect(page.getByText(previewTitle)).toBeVisible();
    await page.getByRole("button", { name: "Mobile" }).click();
    await expect(page.locator("[data-preview-frame]")).toHaveAttribute(
      "data-preview-size",
      "mobile",
    );
    await page.goto("/");
    await expect(page.getByText(previewTitle)).toHaveCount(0);

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);
    await page.goto("/admin/preview/pages/home");
    await expect(page.getByText(previewTitle)).toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/preview/pages/home");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText(previewTitle)).toHaveCount(0);
    } finally {
      await restoreHomeHeroTitle(page, originalHeroTitle);
    }
  });
});
