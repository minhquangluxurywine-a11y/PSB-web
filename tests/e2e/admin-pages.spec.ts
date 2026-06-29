import { readdirSync, readFileSync } from "node:fs";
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
import {
  FIXED_PUBLIC_PAGE_KEYS,
  FIXED_PUBLIC_PAGES,
} from "../../src/server/content/page-registry";
import { getDefaultPageSeoHeroValues } from "../../src/server/content/page-defaults";
import {
  getAdminPublicPageBySlug,
  getAdminPublicPageList,
  getPageSeoHeroDraftBySlug,
} from "../../src/server/content/queries";
import {
  isHeroImageMediaReference,
  isSafeCtaHref,
  updatePageSeoHeroDraftSchema,
} from "../../src/server/content/schemas";
import { updatePageSeoHeroDraft } from "../../src/server/content/service";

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

function createPageSelectMock(rows: unknown[]) {
  return {
    select: () => ({
      from: () => {
        const fromResult: Record<string, unknown> = {};
        fromResult.leftJoin = () => fromResult;
        fromResult.orderBy = () => Promise.resolve(rows);

        return fromResult;
      },
    }),
  } as never;
}

function createPageSeoHeroSelectMock(rows: unknown[]) {
  return {
    select: () => ({
      from: () => {
        const fromResult: Record<string, unknown> = {};
        fromResult.leftJoin = () => fromResult;
        fromResult.where = () => ({
          limit: () => Promise.resolve(rows),
        });

        return fromResult;
      },
    }),
  } as never;
}

function createPageSeoHeroWriteMock(existingRows: unknown[] = []) {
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

test.describe("admin page content model", () => {
  test("keeps Page Content routes available to content roles only", () => {
    expect(canAccessAdminRoute("admin", "/admin/pages")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/pages")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/pages")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/pages/home")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/pages/giai-phap")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/pages/home")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/pages-old")).toBe(false);
  });

  test("defines exactly the six fixed public pages in product order", () => {
    expect(FIXED_PUBLIC_PAGE_KEYS).toEqual([
      "home",
      "giai-phap",
      "website-mau",
      "kien-thuc",
      "gioi-thieu",
      "lien-he",
    ]);
    expect(FIXED_PUBLIC_PAGES.map((page) => page.label)).toEqual([
      "Trang chủ",
      "Giải pháp",
      "Website mẫu",
      "Kiến thức",
      "Giới thiệu",
      "Liên hệ",
    ]);
    expect(FIXED_PUBLIC_PAGES.map((page) => page.publicPath)).toEqual([
      "/",
      "/giai-phap",
      "/website-mau",
      "/kien-thuc",
      "/gioi-thieu",
      "/lien-he",
    ]);
  });

  test("returns six setup rows when persisted page rows are missing", async () => {
    const rows = await getAdminPublicPageList({
      dbClient: createPageSelectMock([]),
    });

    expect(rows).toHaveLength(6);
    expect(rows.map((row) => row.slug)).toEqual(FIXED_PUBLIC_PAGE_KEYS);
    expect(rows[0]).toMatchObject({
      key: "home",
      slug: "home",
      label: "Trang chủ",
      publicPath: "/",
      editorPath: "/admin/pages/home",
      status: "setup_required",
      statusLabel: "Chưa khởi tạo",
      statusVariant: "warning",
      updatedAt: null,
      updatedAtLabel: "Chưa có cập nhật",
      updatedByEmail: null,
      updatedByName: null,
    });
  });

  test("maps persisted page status and last editor metadata", async () => {
    const updatedAt = new Date("2026-06-21T08:30:00.000Z");
    const rows = await getAdminPublicPageList({
      dbClient: createPageSelectMock([
        {
          id: "home",
          slug: "home",
          label: "Trang chủ",
          publicPath: "/",
          status: "draft",
          updatedAt,
          publishedAt: null,
          updatedByUserId: "user-1",
          updatedByEmail: "editor@example.com",
          updatedByName: "Editor",
          publishedByUserId: "publisher-1",
          publishedByEmail: "publisher@example.com",
          publishedByName: "Publisher",
        },
      ]),
    });

    expect(rows[0]).toMatchObject({
      status: "draft",
      statusLabel: "Nháp",
      statusVariant: "info",
      updatedAt,
      updatedByUserId: "user-1",
      updatedByEmail: "editor@example.com",
      updatedByName: "Editor",
      publishedByUserId: "publisher-1",
      publishedByEmail: "publisher@example.com",
      publishedByName: "Publisher",
    });
    expect(rows[0]?.updatedAtLabel).toEqual(expect.any(String));
  });

  test("keeps legacy published rows published when the timestamp is missing", async () => {
    const updatedAt = new Date("2026-06-21T08:30:00.000Z");
    const rows = await getAdminPublicPageList({
      dbClient: createPageSelectMock([
        {
          id: "home",
          slug: "home",
          label: "Trang chủ",
          publicPath: "/",
          status: "published",
          updatedAt,
          publishedAt: null,
          updatedByUserId: null,
          updatedByEmail: null,
          updatedByName: null,
        },
      ]),
    });

    expect(rows[0]).toMatchObject({
      status: "published",
      statusLabel: "Công khai",
      statusVariant: "success",
    });
  });

  test("normalizes blank last editor metadata to fallback-ready values", async () => {
    const rows = await getAdminPublicPageList({
      dbClient: createPageSelectMock([
        {
          id: "home",
          slug: "home",
          label: "Trang chủ",
          publicPath: "/",
          status: "draft",
          updatedAt: new Date("2026-06-21T08:30:00.000Z"),
          publishedAt: null,
          updatedByUserId: "user-1",
          updatedByEmail: "  ",
          updatedByName: "\t",
        },
      ]),
    });

    expect(rows[0]).toMatchObject({
      updatedByEmail: null,
      updatedByName: null,
    });
  });

  test("resolves valid editor slugs and rejects unknown slugs", async () => {
    const dbClient = createPageSelectMock([]);

    await expect(getAdminPublicPageBySlug("giai-phap", { dbClient }))
      .resolves.toMatchObject({
        key: "giai-phap",
        label: "Giải pháp",
        editorPath: "/admin/pages/giai-phap",
      });
    await expect(getAdminPublicPageBySlug("unknown", { dbClient })).resolves.toBeNull();
  });

  test("schema and migrations include fixed page content status metadata", () => {
    const pageSchema = readProjectFile("src/db/schema/pages.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const migrations = readDrizzleMigrations();

    expect(schemaIndex).toContain('export * from "./pages"');
    expect(pageSchema).toContain('pgTable("pages"');
    expect(pageSchema).toContain('slug: text("slug").notNull().unique()');
    expect(pageSchema).toContain('publicPath: text("public_path").notNull()');
    expect(pageSchema).toContain('status: text("status").notNull().default("draft")');
    expect(pageSchema).toContain('updatedByUserId: text("updated_by_user_id").references');
    expect(pageSchema).toContain('publishedByUserId: text("published_by_user_id").references');
    expect(pageSchema).toContain(
      "${table.status} <> 'published' or ${table.publishedAt} is not null",
    );
    expect(pageSchema).toContain("pages_status_updated_at_idx");
    expect(migrations).toContain('CREATE TABLE "pages"');
    expect(migrations).toContain(
      "\"pages\".\"status\" <> 'published' or \"pages\".\"published_at\" is not null",
    );

    for (const columnName of [
      "id",
      "slug",
      "label",
      "public_path",
      "status",
      "updated_by_user_id",
      "published_by_user_id",
      "created_at",
      "updated_at",
      "published_at",
    ]) {
      expect(migrations).toContain(`"${columnName}"`);
    }
  });

  test("schema and migrations include SEO and hero draft fields", () => {
    const pageSchema = readProjectFile("src/db/schema/pages.ts");
    const migrations = readDrizzleMigrations();

    for (const [propertyName, columnName] of [
      ["seoTitle", "seo_title"],
      ["metaDescription", "meta_description"],
      ["heroEyebrow", "hero_eyebrow"],
      ["heroTitle", "hero_title"],
      ["heroDescription", "hero_description"],
      ["primaryCtaLabel", "primary_cta_label"],
      ["primaryCtaHref", "primary_cta_href"],
      ["secondaryCtaLabel", "secondary_cta_label"],
      ["secondaryCtaHref", "secondary_cta_href"],
      ["heroMediaRef", "hero_media_ref"],
    ] as const) {
      expect(pageSchema).toContain(`${propertyName}: text("${columnName}")`);
      expect(migrations).toContain(`"${columnName}"`);
    }
  });
});

test.describe("admin page SEO and hero editor model", () => {
  const validSeoHeroInput = {
    pageSlug: "home",
    seoTitle: "Trang chủ PSB",
    metaDescription: "PSB giúp chuyên gia xây dựng website và thương hiệu cá nhân.",
    heroEyebrow: "Website & Personal Branding System",
    heroTitle: "Biến thương hiệu cá nhân thành tài sản kinh doanh",
    heroDescription: "PSB giúp chuyên gia sở hữu hệ thống online rõ ràng.",
    primaryCtaLabel: "Xem bảng giá",
    primaryCtaHref: "/giai-phap#bang-gia",
    secondaryCtaLabel: "Đăng ký tư vấn",
    secondaryCtaHref: "/lien-he",
    heroMediaRef: "/assets/media/hero.webp",
  } as const;

  test("validates fixed page slug, SEO caps, CTA pairs and hero image refs", () => {
    expect(updatePageSeoHeroDraftSchema.safeParse(validSeoHeroInput).success)
      .toBe(true);
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      pageSlug: "unknown",
    }).success).toBe(false);
    const paddedSlugResult = updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      pageSlug: " home ",
    });

    expect(paddedSlugResult.success).toBe(true);
    if (!paddedSlugResult.success) {
      throw new Error("Expected padded fixed page slug to parse");
    }
    expect(paddedSlugResult.data.pageSlug).toBe("home");
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      seoTitle: "x".repeat(71),
    }).success).toBe(false);
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      metaDescription: "x".repeat(171),
    }).success).toBe(false);
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      primaryCtaLabel: "Xem chi tiết",
      primaryCtaHref: "",
    }).success).toBe(false);
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      secondaryCtaLabel: "",
      secondaryCtaHref: "/lien-he",
    }).success).toBe(false);
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      primaryCtaHref: "javascript:alert(1)",
    }).success).toBe(false);
    expect(updatePageSeoHeroDraftSchema.safeParse({
      ...validSeoHeroInput,
      heroMediaRef: "/assets/media/guide.pdf",
    }).success).toBe(false);

    expect(isSafeCtaHref("/lien-he")).toBe(true);
    expect(isSafeCtaHref("/giai-phap#bang-gia")).toBe(true);
    expect(isSafeCtaHref("#bang-gia")).toBe(true);
    expect(isSafeCtaHref("https://psb.example/lien-he")).toBe(true);
    expect(isSafeCtaHref("//psb.example/lien-he")).toBe(false);
    expect(isSafeCtaHref("mailto:contact@example.com")).toBe(false);
    expect(isSafeCtaHref("javascript:alert(1)")).toBe(false);
    expect(isSafeCtaHref("/lien-he\\bad")).toBe(false);

    expect(isHeroImageMediaReference("/assets/media/hero.svg")).toBe(true);
    expect(isHeroImageMediaReference("https://cdn.example/hero.avif")).toBe(true);
    expect(isHeroImageMediaReference("/assets/media/guide.pdf")).toBe(false);
    expect(isHeroImageMediaReference("/favicon.ico")).toBe(false);
  });

  test("provides public-content defaults for every fixed editor page", () => {
    for (const slug of FIXED_PUBLIC_PAGE_KEYS) {
      const defaults = getDefaultPageSeoHeroValues(slug);

      expect(defaults.pageSlug).toBe(slug);
      expect(defaults.seoTitle.length).toBeGreaterThan(0);
      expect(defaults.metaDescription.length).toBeGreaterThan(0);
      expect(defaults.heroTitle.length).toBeGreaterThan(0);
      expect(defaults.primaryCtaLabel || defaults.secondaryCtaLabel).toBeTruthy();
    }
  });

  test("returns SEO and hero draft values from persisted rows or fallback defaults", async () => {
    const fallback = await getPageSeoHeroDraftBySlug("home", {
      dbClient: createPageSeoHeroSelectMock([]),
    });

    expect(fallback).toMatchObject({
      pageSlug: "home",
      heroTitle: "Biến thương hiệu cá nhân thành tài sản kinh doanh trên Internet",
    });

    const persisted = await getPageSeoHeroDraftBySlug("home", {
      dbClient: createPageSeoHeroSelectMock([
        {
          seoTitle: "SEO đã lưu",
          metaDescription: "Meta đã lưu",
          heroEyebrow: "Eyebrow đã lưu",
          heroTitle: "Hero đã lưu",
          heroDescription: "Mô tả đã lưu",
          primaryCtaLabel: "Nút chính",
          primaryCtaHref: "/lien-he",
          secondaryCtaLabel: "Nút phụ",
          secondaryCtaHref: "/giai-phap",
          heroMediaRef: "/assets/media/hero.png",
        },
      ]),
    });

    expect(persisted).toMatchObject({
      pageSlug: "home",
      seoTitle: "SEO đã lưu",
      heroTitle: "Hero đã lưu",
      primaryCtaHref: "/lien-he",
      heroMediaRef: "/assets/media/hero.png",
    });
  });

  test("saves page SEO and hero draft rows and records page_content revisions", async () => {
    const revisionInputs: unknown[] = [];
    const { dbClient } = createPageSeoHeroWriteMock();
    const result = await updatePageSeoHeroDraft(validSeoHeroInput, {
      actorUserId: "user-1",
      dbClient,
      recordRevisionFn: async (input: unknown) => {
        revisionInputs.push(input);
      },
    });

    expect(result).toMatchObject({
      success: true,
      values: validSeoHeroInput,
      message: "Bản nháp SEO và hero đã được lưu.",
    });
    expect(revisionInputs).toHaveLength(1);
    expect(revisionInputs[0]).toMatchObject({
      entityType: "page_content",
      entityId: "home",
      entityLabel: "Trang chủ",
      changeType: "draft_saved",
      actorUserId: "user-1",
      newSnapshot: expect.objectContaining({
        pageSlug: "home",
        seoTitle: "Trang chủ PSB",
        heroTitle: "Biến thương hiệu cá nhân thành tài sản kinh doanh",
      }),
    });
  });
});

test.describe("admin page content UI contract", () => {
  test("renders fixed page list without destructive or builder affordances", () => {
    const indexPage = readProjectFile("src/pages/admin/pages/index.astro");
    const editorPage = readProjectFile("src/pages/admin/pages/[slug].astro");

    expect(indexPage).toContain("requireRole(CONTENT_ADMIN_ROLES");
    expect(indexPage).toContain("getAdminPublicPageList");
    expect(indexPage).toContain("AdminPageHeader");
    expect(indexPage).toContain("AdminPanel");
    expect(indexPage).toContain("AdminStatusBadge");
    expect(indexPage).toContain("data-public-page-list");
    expect(indexPage).toContain("Mở editor");
    expect(indexPage).toContain("updatedByName?.trim()");
    expect(indexPage).not.toContain("AdminPagePlaceholder");
    expect(indexPage).not.toMatch(/delete|archive|create-new-page|duplicate|drag|drop/i);
    expect(indexPage).not.toContain('method="post"');

    expect(editorPage).toContain("getAdminPublicPageBySlug");
    expect(editorPage).toContain("getPageSeoHeroDraftBySlug");
    expect(editorPage).toContain("CONTENT_ADMIN_ROLES");
    expect(editorPage).toContain("getLastEditorLabel(publicPage)");
    expect(editorPage).toContain("updatedByEmail?.trim()");
    expect(editorPage).toContain("PageSeoHeroForm");
    expect(editorPage).toContain("getPageSectionsDraftBySlug");
    expect(editorPage).toContain("PageSectionsForm");
    expect(editorPage).toContain("actions.content.updatePageSeoHeroDraft");
    expect(editorPage).toContain("actions.content.updatePageSectionsDraft");
    expect(editorPage).not.toContain("actions.content.publishPage");
    expect(editorPage).not.toContain("PreviewToolbar");
    expect(editorPage).not.toContain("SectionEditor");
    expect(editorPage).not.toMatch(/delete|archive|create-new-page|duplicate|drag|drop/i);
  });

  test("renders SEO and hero editor grouped by user intent", () => {
    const editorPage = readProjectFile("src/pages/admin/pages/[slug].astro");
    const editorForm = readProjectFile("src/components/admin/pages/PageSeoHeroForm.astro");
    const actionIndex = readProjectFile("src/actions/index.ts");
    const contentAction = readProjectFile("src/actions/content.ts");
    const service = readProjectFile("src/server/content/service.ts");
    const publicPages = [
      "src/pages/index.astro",
      "src/pages/giai-phap.astro",
      "src/pages/website-mau.astro",
      "src/pages/kien-thuc.astro",
      "src/pages/gioi-thieu.astro",
      "src/pages/lien-he.astro",
    ].map(readProjectFile).join("\n");

    expect(actionIndex).toContain('import { content } from "./content"');
    expect(actionIndex).toContain("content,");
    expect(contentAction).toContain("updatePageSeoHeroDraft");
    expect(contentAction).toContain("CONTENT_ADMIN_ROLES");
    expect(service).toContain('entityType: "page_content"');
    expect(service).toContain('changeType: "draft_saved"');
    expect(editorPage).toContain("getPageSeoHeroDraftBySlug");
    expect(editorPage).toContain("PageSeoHeroForm");
    expect(editorForm).toContain("Tiêu đề SEO");
    expect(editorForm).toContain("Mô tả meta");
    expect(editorForm).toContain("Eyebrow hero");
    expect(editorForm).toContain("Tiêu đề hero");
    expect(editorForm).toContain("Mô tả hero");
    expect(editorForm).toContain("Nút chính");
    expect(editorForm).toContain("Nút phụ");
    expect(editorForm).toContain("Hero media");
    expect(editorForm).toContain("data-page-seo-hero-form");
    expect(editorForm).toContain("data-initial-snapshot");
    expect(editorForm).toContain("beforeunload");
    expect(editorForm).toContain("data-seo-title-count");
    expect(editorForm).toContain("data-meta-description-count");
    expect(publicPages).not.toContain("getPageSeoHeroDraftBySlug");
    expect(publicPages).not.toContain("actions.content");
  });
});

test.describe("admin page content by role", () => {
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

  test("requires DB-backed page content E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(pageContentEnvConfigured).toBe(true);
    expect(pageContentSetupError).toBeUndefined();
    expect(pageContentReady).toBe(true);
  });

  test("redirects unauthenticated direct page content URLs before rendering", async ({
    page,
  }) => {
    test.skip(
      !adminRuntimeEnvConfigured,
      "Admin auth runtime environment is required",
    );

    await page.goto("/admin/pages");
    await expect(page).toHaveURL(/\/admin\/login(?:[?#]|$)/);
    await expect(page.locator("[data-public-page-list]")).toHaveCount(0);
    await expect(page.getByText("Trang chủ")).toHaveCount(0);

    await page.goto("/admin/pages/home");
    await expect(page).toHaveURL(/\/admin\/login(?:[?#]|$)/);
    await expect(page.getByRole("heading", { name: "Trang chủ" })).toHaveCount(0);
    await expect(page.getByText("Story 3.2")).toHaveCount(0);
  });

  test("Admin and Editor can open the six-page list and editor shell, Sales is denied", async ({
    page,
  }) => {
    skipWhenPageContentUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/pages");

    await expect(page.getByRole("heading", { name: "Quản lý trang" })).toBeVisible();
    await expect(page.locator("[data-public-page-list] tbody tr")).toHaveCount(6);
    await expect(page.getByRole("link", { name: "Mở editor Trang chủ" }))
      .toHaveAttribute("href", "/admin/pages/home");

    await page.getByRole("link", { name: "Mở editor Trang chủ" }).click();
    await expect(page).toHaveURL(/\/admin\/pages\/home/);
    await expect(page.getByRole("heading", { name: "Trang chủ" })).toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);
    await page.goto("/admin/pages/giai-phap");
    await expect(page.getByRole("heading", { name: "Giải pháp" })).toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/pages");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.locator("[data-public-page-list]")).toHaveCount(0);
    await expect(page.getByText("Draft page content")).toHaveCount(0);
  });

  test("Admin can save SEO/hero draft, reload persisted values, and preserve invalid CTA input", async ({
    page,
  }) => {
    skipWhenPageContentUnavailable();

    const runId = Date.now().toString(36);
    const savedSeoTitle = `Trang chủ PSB ${runId}`;
    const savedMetaDescription = `Meta draft ${runId} cho luồng kiểm thử SEO và hero.`;
    const savedHeroTitle = `Hero draft ${runId}`;
    const invalidHeroTitle = `Hero invalid ${runId}`;
    const invalidCtaHref = "javascript:alert(1)";

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/pages/home");

    await page.getByLabel("Tiêu đề SEO").fill(savedSeoTitle);
    await page.getByLabel("Mô tả meta").fill(savedMetaDescription);
    await page.getByLabel("Tiêu đề hero").fill(savedHeroTitle);
    await page.getByLabel("Nút chính").fill("Đăng ký tư vấn");
    await page.getByLabel("URL nút chính").fill("/lien-he");
    await page.getByRole("button", { name: "Lưu nháp SEO và hero" }).click();

    await expect(page.getByText("Bản nháp SEO và hero đã được lưu.")).toBeVisible();
    await expect(page.getByText("Có thay đổi chưa lưu.")).toBeHidden();

    await page.reload();
    await expect(page.getByLabel("Tiêu đề SEO")).toHaveValue(savedSeoTitle);
    await expect(page.getByLabel("Mô tả meta")).toHaveValue(savedMetaDescription);
    await expect(page.getByLabel("Tiêu đề hero")).toHaveValue(savedHeroTitle);
    await expect(page.getByLabel("URL nút chính")).toHaveValue("/lien-he");

    await page.getByLabel("Tiêu đề hero").fill(invalidHeroTitle);
    await page.getByLabel("URL nút chính").fill(invalidCtaHref);
    await page.getByRole("button", { name: "Lưu nháp SEO và hero" }).click();

    await expect(page.getByText("URL CTA không hợp lệ.")).toBeVisible();
    await expect(page.getByLabel("Tiêu đề hero")).toHaveValue(invalidHeroTitle);
    await expect(page.getByLabel("URL nút chính")).toHaveValue(invalidCtaHref);
    await expect(page.getByText("Có thay đổi chưa lưu.")).toBeVisible();
  });
});
