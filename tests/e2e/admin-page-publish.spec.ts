import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "../../src/db/client";
import { user } from "../../src/db/schema/auth";
import { pages, publishedPages } from "../../src/db/schema/pages";
import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getDefaultPageSeoHeroValues } from "../../src/server/content/page-defaults";
import { getDefaultPageSectionsDraft } from "../../src/server/content/page-sections";
import {
  closeTestDb,
  ensureRoleTestAccount,
  hasRoleTestCredentials,
  TEST_ADMIN_EMAIL,
  TEST_ADMIN_PASSWORD,
} from "../support/admin-account";

const pagePublishEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

let pagePublishReady = false;
let pagePublishSetupError: unknown;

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

function getSection(draft: ReturnType<typeof getDefaultPageSectionsDraft>, key: string) {
  const section = draft.sections.find((candidate) => candidate.key === key);

  if (!section) {
    throw new Error(`Missing section ${key}`);
  }

  return section;
}

function createQueuedSelectMock(selectRows: unknown[][]) {
  const queues = [...selectRows];
  const operations: string[] = [];
  const takeRows = () => queues.shift() ?? [];
  const resolveRows = () => Promise.resolve(takeRows());

  const terminal = () => ({
    orderBy: () => ({
      limit: resolveRows,
    }),
    limit: resolveRows,
  });

  const dbClient = {
    select: () => {
      operations.push("select");
      const fromResult: Record<string, unknown> = {};
      fromResult.leftJoin = () => fromResult;
      fromResult.where = terminal;
      fromResult.orderBy = resolveRows;

      return {
        from: () => fromResult,
      };
    },
  } as never;

  return { dbClient, operations };
}

function createPublishWriteMock(selectRows: unknown[][], options: {
  failOnPublishedInsert?: boolean;
} = {}) {
  const selectMock = createQueuedSelectMock(selectRows);
  const inserts: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  const updates: unknown[] = [];
  let insertCount = 0;

  const selectDbClient = selectMock.dbClient as Record<string, unknown>;
  const dbClient = {
    ...selectDbClient,
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        insertCount += 1;
        inserts.push({ table, values });

        if (options.failOnPublishedInsert && insertCount === 1) {
          throw new Error("publish snapshot write failed");
        }

        return {
          onConflictDoUpdate: (update: unknown) => {
            updates.push(update);

            return Promise.resolve();
          },
        };
      },
    }),
  } as never;

  return {
    dbClient,
    operations: selectMock.operations,
    inserts,
    updates,
  };
}

function getValidDraftSeoHero() {
  return {
    seoTitle: "Published SEO",
    metaDescription: "Published meta description",
    heroEyebrow: "Published eyebrow",
    heroTitle: "Published hero title",
    heroDescription: "Published hero description",
    primaryCtaLabel: "Lien he",
    primaryCtaHref: "/lien-he",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    heroMediaRef: "",
  };
}

function getPublishedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "home",
    slug: "home",
    label: "Trang chu",
    publicPath: "/",
    ...getValidDraftSeoHero(),
    sectionsPublished: getDefaultPageSectionsDraft("home"),
    publishedByUserId: "user-1",
    publishedAt: new Date("2026-06-22T06:00:00.000Z"),
    ...overrides,
  };
}

function skipWhenPagePublishUnavailable() {
  test.skip(
    !pagePublishReady,
    "Database-backed page publish E2E environment is required",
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

async function getTestAdminUserId() {
  const [adminUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, TEST_ADMIN_EMAIL.trim().toLowerCase()))
    .limit(1);

  return adminUser?.id ?? null;
}

async function prepareHomeDraftForPublish(actorUserId: string | null) {
  const defaults = getDefaultPageSeoHeroValues("home");
  const now = new Date();

  await db
    .insert(pages)
    .values({
      id: "home",
      slug: "home",
      label: "Trang chủ",
      publicPath: "/",
      status: "draft",
      seoTitle: defaults.seoTitle,
      metaDescription: defaults.metaDescription,
      heroEyebrow: defaults.heroEyebrow,
      heroTitle: defaults.heroTitle,
      heroDescription: defaults.heroDescription,
      primaryCtaLabel: defaults.primaryCtaLabel,
      primaryCtaHref: defaults.primaryCtaHref,
      secondaryCtaLabel: defaults.secondaryCtaLabel,
      secondaryCtaHref: defaults.secondaryCtaHref,
      heroMediaRef: defaults.heroMediaRef,
      sectionsDraft: getDefaultPageSectionsDraft("home"),
      updatedByUserId: actorUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: pages.id,
      set: {
        seoTitle: defaults.seoTitle,
        metaDescription: defaults.metaDescription,
        heroEyebrow: defaults.heroEyebrow,
        heroTitle: defaults.heroTitle,
        heroDescription: defaults.heroDescription,
        primaryCtaLabel: defaults.primaryCtaLabel,
        primaryCtaHref: defaults.primaryCtaHref,
        secondaryCtaLabel: defaults.secondaryCtaLabel,
        secondaryCtaHref: defaults.secondaryCtaHref,
        heroMediaRef: defaults.heroMediaRef,
        sectionsDraft: getDefaultPageSectionsDraft("home"),
        updatedByUserId: actorUserId,
        updatedAt: now,
      },
    });
}

async function restoreHomeRows(input: {
  pageRow: typeof pages.$inferSelect | null;
  publishedRow: typeof publishedPages.$inferSelect | null;
}) {
  if (input.pageRow) {
    await db
      .insert(pages)
      .values(input.pageRow)
      .onConflictDoUpdate({
        target: pages.id,
        set: {
          slug: input.pageRow.slug,
          label: input.pageRow.label,
          publicPath: input.pageRow.publicPath,
          status: input.pageRow.status,
          seoTitle: input.pageRow.seoTitle,
          metaDescription: input.pageRow.metaDescription,
          heroEyebrow: input.pageRow.heroEyebrow,
          heroTitle: input.pageRow.heroTitle,
          heroDescription: input.pageRow.heroDescription,
          primaryCtaLabel: input.pageRow.primaryCtaLabel,
          primaryCtaHref: input.pageRow.primaryCtaHref,
          secondaryCtaLabel: input.pageRow.secondaryCtaLabel,
          secondaryCtaHref: input.pageRow.secondaryCtaHref,
          heroMediaRef: input.pageRow.heroMediaRef,
          sectionsDraft: input.pageRow.sectionsDraft,
          updatedByUserId: input.pageRow.updatedByUserId,
          publishedByUserId: input.pageRow.publishedByUserId,
          createdAt: input.pageRow.createdAt,
          updatedAt: input.pageRow.updatedAt,
          publishedAt: input.pageRow.publishedAt,
        },
      });
  } else {
    await db.delete(pages).where(eq(pages.slug, "home"));
  }

  if (input.publishedRow) {
    await db
      .insert(publishedPages)
      .values(input.publishedRow)
      .onConflictDoUpdate({
        target: publishedPages.id,
        set: {
          slug: input.publishedRow.slug,
          label: input.publishedRow.label,
          publicPath: input.publishedRow.publicPath,
          seoTitle: input.publishedRow.seoTitle,
          metaDescription: input.publishedRow.metaDescription,
          heroEyebrow: input.publishedRow.heroEyebrow,
          heroTitle: input.publishedRow.heroTitle,
          heroDescription: input.publishedRow.heroDescription,
          primaryCtaLabel: input.publishedRow.primaryCtaLabel,
          primaryCtaHref: input.publishedRow.primaryCtaHref,
          secondaryCtaLabel: input.publishedRow.secondaryCtaLabel,
          secondaryCtaHref: input.publishedRow.secondaryCtaHref,
          heroMediaRef: input.publishedRow.heroMediaRef,
          sectionsPublished: input.publishedRow.sectionsPublished,
          publishedByUserId: input.publishedRow.publishedByUserId,
          publishedAt: input.publishedRow.publishedAt,
        },
      });
  } else {
    await db.delete(publishedPages).where(eq(publishedPages.slug, "home"));
  }
}

test.describe("admin page publish contracts", () => {
  test("defines a separate published snapshot table and publish action boundary", () => {
    const pageSchema = readProjectFile("src/db/schema/pages.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const migrations = readDrizzleMigrations();
    const contentAction = readProjectFile("src/actions/content.ts");
    const contentService = readProjectFile("src/server/content/service.ts");
    const editorPage = readProjectFile("src/pages/admin/pages/[slug].astro");
    const previewRoute = readProjectFile("src/pages/admin/preview/pages/[slug].astro");
    const publicHelper = readProjectFile("src/server/content/public.ts");
    const knowledgePage = readProjectFile("src/pages/kien-thuc.astro");
    const publicPages = [
      "src/pages/index.astro",
      "src/pages/giai-phap.astro",
      "src/pages/website-mau.astro",
      "src/pages/kien-thuc.astro",
      "src/pages/gioi-thieu.astro",
      "src/pages/lien-he.astro",
    ].map(readProjectFile).join("\n");

    expect(schemaIndex).toContain('export * from "./pages"');
    expect(pageSchema).toContain("export const publishedPages = pgTable");
    expect(pageSchema).toContain('"published_pages"');
    expect(pageSchema).toContain('sectionsPublished: jsonb("sections_published")');
    expect(pageSchema).toContain("$type<PageSectionsDraftState>()");
    expect(migrations).toContain('CREATE TABLE "published_pages"');
    expect(migrations).toContain('"sections_published" jsonb NOT NULL');

    expect(contentAction).toContain("publishFixedPageContentSchema");
    expect(contentAction).toContain("publishFixedPageContent");
    expect(contentAction).toContain("requireRole(CONTENT_ADMIN_ROLES");
    expect(contentService).toContain("publishFixedPageContent");
    expect(contentService).toContain('changeType: "published"');
    expect(contentService).toContain('entityType: "page_content"');
    expect(contentService).toContain("lastPublishDraft");
    expect(contentService).toContain("withPageContentDraftWrite");
    expect(contentService).toContain("pg_advisory_xact_lock");

    expect(editorPage).toContain("PagePublishPanel");
    expect(editorPage).toContain("actions.content.publishFixedPageContent");
    expect(previewRoute).not.toContain("publishFixedPageContent");

    expect(publicHelper).toContain("getPublishedFixedPageContent");
    expect(publicHelper).toContain("publishedPages");
    expect(publicHelper).not.toContain("getPageSeoHeroDraftBySlug");
    expect(publicHelper).not.toContain("getPageSectionsDraftBySlug");
    expect(publicHelper).not.toContain("pages.seoTitle");
    expect(publicHelper).not.toContain("sectionsDraft");

    expect(publicPages).toContain("getPublishedFixedPageContent");
    expect(publicPages).not.toContain("getPageSeoHeroDraftBySlug");
    expect(publicPages).not.toContain("getPageSectionsDraftBySlug");
    expect(publicPages).not.toContain("getPageDraftPreviewBySlug");
    expect(publicPages).not.toContain("actions.content");
    expect(publicPages).not.toContain("sectionsDraft");
    expect(publicPages).toContain("sectionItems");
    expect(publicPages).toContain("featuredArticleCards");
    expect(publicPages).toContain("teamCards");
    expect(publicPages).toContain("contactFaqs");
    expect(knowledgePage).toContain("hero.primaryCtaHref");
    expect(knowledgePage).toContain("hero.primaryCtaLabel");
  });

  test("allows only Admin and Editor to access page publish surfaces", () => {
    expect(canAccessAdminRoute("admin", "/admin/pages/home")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/pages/home")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/pages/home")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/pages/giai-phap")).toBe(false);
  });
});

test.describe("page publish service", () => {
  test("publishes saved draft values into the public snapshot and records a published revision", async () => {
    const { publishFixedPageContent } = await import("../../src/server/content/service");
    const revisionInputs: unknown[] = [];
    const sectionsDraft = getDefaultPageSectionsDraft("home");
    const newPublishedRow = getPublishedRow({
      heroTitle: "Published hero title",
      sectionsPublished: sectionsDraft,
      publishedAt: new Date("2026-06-22T06:30:00.000Z"),
    });
    const mock = createPublishWriteMock([
      [getValidDraftSeoHero()],
      [{ sectionsDraft }],
      [],
      [newPublishedRow],
    ]);

    const result = await publishFixedPageContent(
      { pageSlug: "home" },
      {
        actorUserId: "user-1",
        dbClient: mock.dbClient,
        now: new Date("2026-06-22T06:30:00.000Z"),
        recordRevisionFn: async (input: unknown) => {
          revisionInputs.push(input);
        },
      },
    );

    expect(result).toMatchObject({
      success: true,
      publishedValues: expect.objectContaining({
        page: expect.objectContaining({
          slug: "home",
          publicPath: "/",
        }),
        seoHero: expect.objectContaining({
          heroTitle: "Published hero title",
        }),
      }),
    });
    expect(mock.inserts[0]?.values).toMatchObject({
      id: "home",
      slug: "home",
      heroTitle: "Published hero title",
      sectionsPublished: expect.objectContaining({
        version: 1,
      }),
      publishedByUserId: "user-1",
    });
    expect(mock.updates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          set: expect.objectContaining({
            status: "published",
            publishedByUserId: "user-1",
            publishedAt: new Date("2026-06-22T06:30:00.000Z"),
          }),
        }),
      ]),
    );
    expect(revisionInputs[0]).toMatchObject({
      entityType: "page_content",
      entityId: "home",
      entityLabel: expect.stringContaining("Trang"),
      changeType: "published",
      actorUserId: "user-1",
      previousSnapshot: null,
      newSnapshot: expect.objectContaining({
        slug: "home",
        heroTitle: "Published hero title",
      }),
    });
  });

  test("blocks invalid publish inputs without writing snapshots", async () => {
    const { publishFixedPageContent } = await import("../../src/server/content/service");
    const mock = createPublishWriteMock([
      [
        {
          ...getValidDraftSeoHero(),
          seoTitle: "",
          metaDescription: "",
          heroTitle: "",
          heroDescription: "",
          primaryCtaHref: "javascript:alert(1)",
        },
      ],
      [{ sectionsDraft: getDefaultPageSectionsDraft("home") }],
    ]);

    const result = await publishFixedPageContent(
      { pageSlug: "home" },
      {
        actorUserId: "user-1",
        dbClient: mock.dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      blockers: expect.arrayContaining([
        expect.objectContaining({
          fieldPath: "seoHero.heroTitle",
          targetId: "#page-seo-hero-heroTitle",
        }),
        expect.objectContaining({
          fieldPath: "seoHero.primaryCtaHref",
          targetId: "#page-seo-hero-primaryCtaHref",
        }),
      ]),
    });
    expect(mock.inserts).toHaveLength(0);
    expect(mock.updates).toHaveLength(0);
  });

  test("blocks persisted section URL violations before writing snapshots", async () => {
    const { publishFixedPageContent } = await import("../../src/server/content/service");
    const sectionsDraft = getDefaultPageSectionsDraft("home");
    getSection(sectionsDraft, "final-cta").fields.primaryCtaHref = "javascript:alert(1)";
    const mock = createPublishWriteMock([
      [getValidDraftSeoHero()],
      [{ sectionsDraft }],
    ]);

    const result = await publishFixedPageContent(
      { pageSlug: "home" },
      {
        actorUserId: "user-1",
        dbClient: mock.dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      blockers: expect.arrayContaining([
        expect.objectContaining({
          fieldPath: "sections.final-cta.fields.primaryCtaHref",
          targetId: "#section-final-cta-primaryCtaHref",
        }),
      ]),
    });
    expect(mock.inserts).toHaveLength(0);
    expect(mock.updates).toHaveLength(0);
  });

  test("returns the loaded draft when revision recording fails after publish writes", async () => {
    const { publishFixedPageContent } = await import("../../src/server/content/service");
    const sectionsDraft = getDefaultPageSectionsDraft("home");
    const mock = createPublishWriteMock([
      [getValidDraftSeoHero()],
      [{ sectionsDraft }],
      [],
      [getPublishedRow({ sectionsPublished: sectionsDraft })],
    ]);

    const result = await publishFixedPageContent(
      { pageSlug: "home" },
      {
        actorUserId: "user-1",
        dbClient: mock.dbClient,
        recordRevisionFn: async () => {
          throw new Error("revision write failed");
        },
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
      draft: expect.objectContaining({
        seoHero: expect.objectContaining({
          pageSlug: "home",
          heroTitle: "Published hero title",
        }),
      }),
    });
  });

  test("returns a retryable failure when published snapshot persistence fails", async () => {
    const { publishFixedPageContent } = await import("../../src/server/content/service");
    const mock = createPublishWriteMock(
      [
        [getValidDraftSeoHero()],
        [{ sectionsDraft: getDefaultPageSectionsDraft("home") }],
        [],
      ],
      { failOnPublishedInsert: true },
    );

    const result = await publishFixedPageContent(
      { pageSlug: "home" },
      {
        actorUserId: "user-1",
        dbClient: mock.dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
      draft: expect.objectContaining({
        seoHero: expect.objectContaining({
          pageSlug: "home",
        }),
      }),
    });
    expect(mock.updates).toHaveLength(0);
  });
});

test.describe("published page public helper", () => {
  test("falls back to default content before the first publish", async () => {
    const { getPublishedFixedPageContent } = await import("../../src/server/content/public");
    const mock = createQueuedSelectMock([[]]);

    const result = await getPublishedFixedPageContent("home", {
      dbClient: mock.dbClient,
    });

    expect(result).toMatchObject({
      source: "fallback",
      page: {
        slug: "home",
        publicPath: "/",
      },
      seoHero: {
        pageSlug: "home",
      },
      publishedAt: null,
      publishedByUserId: null,
    });
    expect(result?.sections.map((section) => section.key)).toContain("final-cta");
    expect(result).not.toHaveProperty("sectionsDraft");
  });

  test("uses published rows and omits disabled sections from the public model", async () => {
    const { getPublishedFixedPageContent } = await import("../../src/server/content/public");
    const sectionsPublished = getDefaultPageSectionsDraft("home");
    getSection(sectionsPublished, "audience-group").enabled = false;
    getSection(sectionsPublished, "final-cta").fields.title = "Published CTA";
    const mock = createQueuedSelectMock([
      [
        getPublishedRow({
          seoTitle: "Published SEO only",
          heroTitle: "Published hero only",
          sectionsPublished,
        }),
      ],
    ]);

    const result = await getPublishedFixedPageContent("home", {
      dbClient: mock.dbClient,
    });

    expect(result).toMatchObject({
      source: "published",
      seoHero: {
        seoTitle: "Published SEO only",
        heroTitle: "Published hero only",
      },
    });
    expect(result?.sections.map((section) => section.key)).not.toContain(
      "audience-group",
    );
    expect(result?.sectionsByKey.has("audience-group")).toBe(false);
    expect(result?.sectionsByKey.get("final-cta")?.fields.title).toBe(
      "Published CTA",
    );
  });

  test("returns null for unknown slugs", async () => {
    const { getPublishedFixedPageContent } = await import("../../src/server/content/public");

    await expect(
      getPublishedFixedPageContent("unknown", {
        dbClient: createQueuedSelectMock([[]]).dbClient,
      }),
    ).resolves.toBeNull();
  });
});

test.describe("page publish browser flow", () => {
  test.beforeAll(async () => {
    if (pagePublishEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        pagePublishReady = true;
      } catch (error) {
        pagePublishSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed page publish E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(pagePublishEnvConfigured).toBe(true);
    expect(pagePublishSetupError).toBeUndefined();
    expect(pagePublishReady).toBe(true);
  });

  test("publishes saved drafts and keeps later draft changes private until republish", async ({
    page,
  }) => {
    skipWhenPagePublishUnavailable();

    const runId = Date.now();
    const firstPublishedTitle = `Published hero ${runId}`;
    const draftOnlyTitle = `Draft-only hero ${runId}`;
    const [originalPageRow] = await db
      .select()
      .from(pages)
      .where(eq(pages.slug, "home"))
      .limit(1);
    const [originalPublishedRow] = await db
      .select()
      .from(publishedPages)
      .where(eq(publishedPages.slug, "home"))
      .limit(1);

    try {
      await prepareHomeDraftForPublish(await getTestAdminUserId());
      await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);

      await page.goto("/admin/pages/home");
      await page.locator("#page-seo-hero-seoTitle").fill(`SEO ${runId}`);
      await page.locator("#page-seo-hero-metaDescription").fill(`Meta ${runId}`);
      await page.locator("#page-seo-hero-heroTitle").fill(firstPublishedTitle);
      await page.locator("#page-seo-hero-heroDescription").fill(`Description ${runId}`);
      await page.locator("#page-seo-hero-primaryCtaLabel").fill("Liên hệ");
      await page.locator("#page-seo-hero-primaryCtaHref").fill("/lien-he");
      await page.locator("[data-page-seo-hero-form] button[type='submit']").click();
      await expect(page.getByText("Bản nháp SEO và hero đã được lưu.")).toBeVisible();

      await page.goto("/");
      await expect(page.getByText(firstPublishedTitle)).toHaveCount(0);

      await page.goto("/admin/pages/home");
      await page.locator("[data-page-publish-form] button[type='submit']").click();
      await expect(page.getByText("Nội dung trang công khai đã được cập nhật.")).toBeVisible();
      await page.goto("/");
      await expect(page.getByText(firstPublishedTitle)).toBeVisible();

      await page.goto("/admin/pages/home");
      await page.locator("#page-seo-hero-heroTitle").fill(draftOnlyTitle);
      await page.locator("[data-page-seo-hero-form] button[type='submit']").click();
      await expect(page.getByText("Bản nháp SEO và hero đã được lưu.")).toBeVisible();
      await page.goto("/");
      await expect(page.getByText(firstPublishedTitle)).toBeVisible();
      await expect(page.getByText(draftOnlyTitle)).toHaveCount(0);

      await page.goto("/admin/pages/home");
      await page.locator("[data-page-publish-form] button[type='submit']").click();
      await expect(page.getByText("Nội dung trang công khai đã được cập nhật.")).toBeVisible();
      await page.goto("/");
      await expect(page.getByText(draftOnlyTitle)).toBeVisible();
    } finally {
      await restoreHomeRows({
        pageRow: originalPageRow ?? null,
        publishedRow: originalPublishedRow ?? null,
      });
      await closeTestDb();
    }
  });
});
