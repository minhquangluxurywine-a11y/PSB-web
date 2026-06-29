import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import {
  getPublicKnowledgeArticleBySlug,
  getPublicFeaturedKnowledgeArticles,
  getPublicKnowledgeArticles,
} from "../../src/server/knowledge/public";
import {
  getFeaturedKnowledgeArticleAdminModel,
  getKnowledgeArticleAdminListPage,
} from "../../src/server/knowledge/queries";
import {
  knowledgeArticleStatusSchema,
  publishKnowledgeArticleSchema,
  saveFeaturedKnowledgeArticlesSchema,
  saveKnowledgeArticleDraftSchema,
  validateKnowledgeArticlePublishFields,
} from "../../src/server/knowledge/schemas";
import {
  publishKnowledgeArticle,
  saveFeaturedKnowledgeArticles,
  saveKnowledgeArticleDraft,
} from "../../src/server/knowledge/service";
import type {
  KnowledgeArticleDraftRow,
  KnowledgeCategoryRow,
} from "../../src/server/knowledge/knowledge.types";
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
  type SimpleSelectChain = {
    innerJoin: () => SimpleSelectChain;
    leftJoin: () => SimpleSelectChain;
    where: () => SimpleSelectChain;
    orderBy: () => SimpleSelectChain;
    limit: () => Promise<unknown[]>;
    then: Promise<unknown[]>["then"];
  };
  const chain: SimpleSelectChain = {
    innerJoin: () => chain,
    leftJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => nextRows(),
    then: (onFulfilled, onRejected) => nextRows().then(onFulfilled, onRejected),
  };
  const from = () => chain;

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

function createMutationMock(
  rowsBySelect: unknown[][] = [],
  updateRowsByCall: unknown[][] = [],
  { failInsert = false }: { failInsert?: boolean } = {},
) {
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
          if (failInsert) {
            throw new Error("insert failed");
          }

          inserted.push(values);

          return {
            onConflictDoUpdate: () => Promise.resolve([{ id: values.id }]),
            returning: () => Promise.resolve([{ id: values.id }]),
          };
        },
      }),
      update: () => ({
        set: (values: Record<string, unknown>) => {
          updated.push(values);

          return {
            where: () => ({
              returning: () =>
                Promise.resolve(updateRows.shift() ?? [{ id: "updated" }]),
            }),
          };
        },
      }),
    } as never,
  };
}

function getCategoryRow(
  overrides: Partial<KnowledgeCategoryRow> = {},
): KnowledgeCategoryRow {
  return {
    id: "category-seo",
    name: "SEO Basics",
    nameKey: "seo basics",
    slug: "seo-basics",
    visibility: "visible",
    displayOrder: 10,
    updatedByUserId: "user-old",
    createdAt: new Date("2026-06-25T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    ...overrides,
  };
}

function getArticleRow(
  overrides: Partial<KnowledgeArticleDraftRow> = {},
): KnowledgeArticleDraftRow {
  return {
    id: "article-seo",
    title: "SEO cho doanh nghiep",
    slug: "seo-cho-doanh-nghiep",
    categoryId: "category-seo",
    excerpt: "Huong dan SEO co ban cho doanh nghiep dich vu.",
    content: "Noi dung bai viet SEO.",
    featuredImageRef: "/assets/media/knowledge-seo.webp",
    seoTitle: "SEO cho doanh nghiep",
    metaDescription: "Cach xay dung nen tang SEO cho doanh nghiep.",
    status: "draft",
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-25T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    publishedAt: null,
    ...overrides,
  };
}

function getPublishedArticleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "article-seo",
    title: "SEO cho doanh nghiep",
    slug: "seo-cho-doanh-nghiep",
    categoryId: "category-seo",
    excerpt: "Huong dan SEO co ban cho doanh nghiep dich vu.",
    content: "Noi dung bai viet SEO.\n\nDoan thu hai.",
    featuredImageRef: "/assets/media/knowledge-seo.webp",
    seoTitle: "SEO cho doanh nghiep",
    metaDescription: "Cach xay dung nen tang SEO cho doanh nghiep.",
    status: "published",
    publishedByUserId: "user-1",
    publishedAt: new Date("2026-06-25T02:00:00.000Z"),
    updatedAt: new Date("2026-06-25T02:00:00.000Z"),
    isFeatured: false,
    featuredOrder: null,
    categoryName: "SEO Basics",
    categorySlug: "seo-basics",
    categoryVisibility: "visible",
    ...overrides,
  };
}

const validArticlePayload = {
  title: " SEO cho doanh nghiep ",
  slug: " SEO cho doanh nghiep ",
  categoryId: "category-seo",
  excerpt: " Huong dan SEO co ban cho doanh nghiep dich vu. ",
  content: " Noi dung bai viet SEO. ",
  featuredImageRef: "/assets/media/knowledge-seo.webp",
  seoTitle: " SEO cho doanh nghiep ",
  metaDescription: " Cach xay dung nen tang SEO cho doanh nghiep. ",
  status: "draft" as const,
};

test.describe("knowledge article source contracts", () => {
  test("defines schema, migration, actions, admin UI and public-safe imports", () => {
    const schema = readProjectFile("src/db/schema/knowledge.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/knowledge.ts");
    const articleQueries = readProjectFile("src/server/knowledge/queries.ts");
    const articleService = readProjectFile("src/server/knowledge/service.ts");
    const articleTypes = readProjectFile("src/server/knowledge/knowledge.types.ts");
    const publicKnowledge = readProjectFile("src/server/knowledge/public.ts");
    const articleListPage = readProjectFile("src/pages/admin/knowledge/index.astro");
    const categoryPage = readProjectFile("src/pages/admin/knowledge/categories.astro");
    const editorPage = readProjectFile("src/pages/admin/knowledge/[id].astro");
    const previewPage = readProjectFile(
      "src/pages/admin/preview/knowledge/[id].astro",
    );
    const publicArticlePage = readProjectFile("src/pages/kien-thuc/[slug].astro");
    const articleForm = readProjectFile(
      "src/components/admin/knowledge/KnowledgeArticleForm.astro",
    );
    const articleList = readProjectFile(
      "src/components/admin/knowledge/KnowledgeArticleList.astro",
    );
    const featuredForm = readProjectFile(
      "src/components/admin/knowledge/KnowledgeFeaturedArticleForm.astro",
    );
    const publishPanel = readProjectFile(
      "src/components/admin/knowledge/KnowledgeArticlePublishPanel.astro",
    );
    const previewComponent = readProjectFile(
      "src/components/admin/knowledge/KnowledgeArticlePreview.astro",
    );
    const dashboardQueries = readProjectFile("src/server/dashboard/dashboard.queries.ts");
    const publicKnowledgePage = readProjectFile("src/pages/kien-thuc.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("knowledge_articles"');
    expect(schema).toContain('pgTable("published_knowledge_articles"');
    expect(schema).toContain("knowledge_articles_status_check");
    expect(schema).toContain("published_knowledge_articles_status_check");
    expect(schema).toContain("published_knowledge_articles_slug_unique_idx");
    expect(schema).toContain("published_knowledge_articles_status_published_at_idx");
    expect(schema).toContain("isFeatured: boolean(\"is_featured\")");
    expect(schema).toContain("featuredOrder: integer(\"featured_order\")");
    expect(schema).toContain("published_knowledge_articles_featured_order_idx");
    expect(schema).toContain("published_knowledge_articles_category_idx");
    expect(schema).toContain("knowledge_articles_slug_unique_idx");
    expect(schema).toContain("knowledge_articles_status_updated_idx");
    expect(schema).toContain("knowledge_articles_category_idx");
    expect(schema).toContain("knowledge_articles_published_at_idx");
    expect(schema).toContain("categoryId: text(\"category_id\")");
    expect(schema).toContain("references(() => knowledgeCategories.id");
    expect(schemaIndex).toContain('export * from "./knowledge"');
    expect(actionsIndex).toContain("knowledge");
    expect(actionsSource).toContain("saveKnowledgeArticleDraft");
    expect(actionsSource).toContain("publishKnowledgeArticle");
    expect(actionsSource).toContain("saveFeaturedKnowledgeArticles");
    expect(actionsSource).toContain("saveKnowledgeArticleDraftSchema");
    expect(actionsSource).toContain("publishKnowledgeArticleSchema");
    expect(actionsSource).toContain("saveFeaturedKnowledgeArticlesSchema");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(articleQueries).toContain("getDefaultKnowledgeArticleDraftValues");
    expect(articleQueries).toContain("getKnowledgeArticleAdminListPage");
    expect(articleQueries).toContain("getKnowledgeArticleDraftById");
    expect(articleQueries).toContain("getFeaturedKnowledgeArticleAdminModel");
    expect(articleQueries).toContain("publishedKnowledgeArticles.isFeatured");
    expect(articleQueries).toContain("search");
    expect(articleQueries).toContain("categoryId");
    expect(articleQueries).toContain("published");
    expect(articleQueries).toContain("totalCount");
    expect(articleQueries).toContain("Công khai");
    expect(articleQueries).toContain(".offset(offset)");
    expect(articleService).toContain("psb-knowledge-articles");
    expect(articleService).toContain("db.transaction");
    expect(articleService).toContain("pg_advisory_xact_lock");
    expect(articleService).toContain('entityType: "knowledge_article"');
    expect(articleService).toContain('changeType: "draft_saved"');
    expect(articleService).toContain('changeType: "published"');
    expect(articleService).toContain("publishedKnowledgeArticles");
    expect(articleService).toContain("saveFeaturedKnowledgeArticles");
    expect(articleService).toContain("featuredOrder");
    expect(articleService).toContain('changeType: "updated"');
    expect(articleService).toContain("onConflictDoUpdate");
    expect(articleService).toContain("newSnapshot");
    expect(articleTypes).toContain("KNOWLEDGE_ARTICLE_STATUSES");
    expect(articleTypes).toContain('"published"');
    expect(articleTypes).toContain("KnowledgeArticleDraftValues");
    expect(articleTypes).toContain("KnowledgeFeaturedArticleSlotValues");
    expect(articleTypes).toContain("SaveFeaturedKnowledgeArticlesResult");
    expect(articleTypes).toContain("PublishKnowledgeArticleResult");
    expect(publicKnowledge).toContain("getPublicKnowledgeArticles");
    expect(publicKnowledge).toContain("getPublicFeaturedKnowledgeArticles");
    expect(publicKnowledge).toContain("getPublicKnowledgeArticleBySlug");
    expect(publicKnowledge).toContain("categorySlug");
    expect(publicKnowledge).toContain("hasActiveFilters");
    expect(publicKnowledge).toContain("publishedKnowledgeArticles");
    expect(publicKnowledge).toContain("publishedKnowledgeArticles.status");
    expect(publicKnowledge).toContain("publishedKnowledgeArticles.isFeatured");
    expect(publicKnowledge).toContain("ilike(");
    expect(publicKnowledge).toContain('"published"');
    expect(publicKnowledge).not.toContain("knowledgeArticles");
    expect(articleListPage).toContain("KnowledgeArticleList");
    expect(articleListPage).toContain("KnowledgeFeaturedArticleForm");
    expect(articleListPage).toContain("publishedCount");
    expect(articleListPage).toContain("/admin/knowledge/new");
    expect(articleListPage).toContain("/admin/knowledge/categories");
    expect(articleListPage).not.toContain("KnowledgeCategoryForm");
    expect(categoryPage).toContain("KnowledgeCategoryForm");
    expect(categoryPage).toContain("KnowledgeCategoryList");
    expect(editorPage).toContain("KnowledgeArticleForm");
    expect(editorPage).toContain("KnowledgeArticlePublishPanel");
    expect(editorPage).toContain("getKnowledgeArticleDraftById");
    expect(editorPage).toContain("actions.knowledge.publishKnowledgeArticle");
    expect(editorPage).toContain("includeCurrentArchivedCategory");
    expect(editorPage).toContain('category.visibility !== "archived"');
    expect(editorPage).toContain("saveDataForForm");
    expect(editorPage).toContain("actionErrorResult");
    expect(editorPage).toContain("values: submittedValues");
    expect(articleForm).toContain("actions.knowledge.saveKnowledgeArticleDraft");
    expect(articleForm).toContain("data-knowledge-article-draft-form");
    expect(articleForm).toContain('name="status" value="draft"');
    expect(articleForm).toContain("data-knowledge-article-dirty-state");
    expect(articleForm).toContain("data-knowledge-article-starts-dirty");
    expect(articleForm).toContain("setDirty(startsDirty)");
    expect(articleForm).toContain("beforeunload");
    expect(articleForm).toContain("window.confirm");
    expect(articleForm).toContain('name="content"');
    expect(publishPanel).toContain("actions.knowledge.publishKnowledgeArticle");
    expect(publishPanel).toContain("/admin/preview/knowledge/");
    expect(publishPanel).toContain("last saved draft");
    expect(previewPage).toContain("requireRole(CONTENT_ADMIN_ROLES");
    expect(previewPage).toContain("getKnowledgeArticleDraftById");
    expect(previewPage).toContain("KnowledgeArticlePreview");
    expect(previewPage).not.toMatch(/publishedKnowledgeArticles|publishKnowledgeArticle|recordRevision/);
    expect(previewComponent).toContain("Article preview");
    expect(articleList).toContain("AdminEmptyState");
    expect(articleList).toContain("publishedAtLabel");
    expect(articleList).toContain("publishedByName");
    expect(articleList).toContain("/admin/knowledge/new");
    expect(featuredForm).toContain("actions.knowledge.saveFeaturedKnowledgeArticles");
    expect(featuredForm).toContain('field: "slot1ArticleId"');
    expect(featuredForm).toContain('field: "slot2ArticleId"');
    expect(featuredForm).toContain('field: "slot3ArticleId"');
    expect(featuredForm).toContain("name={slot.field}");
    expect(featuredForm).toContain("Maximum 3 featured articles");
    expect(dashboardQueries).toContain('href: "/admin/knowledge/new"');
    expect(publicKnowledgePage).toContain("@server/knowledge/public");
    expect(publicKnowledgePage).toContain("getPublicKnowledgeArticles");
    expect(publicKnowledgePage).toContain("getPublicFeaturedKnowledgeArticles");
    expect(publicKnowledgePage).toContain("Astro.url.searchParams");
    expect(publicKnowledgePage).toContain("buildKnowledgeListHref");
    expect(publicKnowledgePage).toContain("requestedPublicCategorySlug");
    expect(publicKnowledgePage).toContain(
      "publicCategoryBySlug.get(requestedPublicCategorySlug)",
    );
    expect(publicKnowledgePage).toContain(
      "publicCategoryModel.items.find((category) => category.name === name)",
    );
    expect(publicKnowledgePage).toContain(".slice(0, 3).map");
    expect(publicKnowledgePage).toContain('method="GET"');
    expect(publicKnowledgePage).toContain('name="search"');
    expect(publicKnowledgePage).toContain('name="category"');
    expect(publicKnowledgePage).toContain("data-knowledge-result-count");
    expect(publicKnowledgePage).toContain('data-knowledge-list-state="no-match"');
    expect(publicKnowledgePage).toContain('data-knowledge-list-state="empty"');
    expect(publicKnowledgePage).toContain("/kien-thuc#bai-viet");
    expect(publicKnowledgePage).not.toContain("publishedArticleCards.slice(0, 3)");
    expect(publicKnowledgePage).not.toMatch(
      /@server\/knowledge\/queries|@server\/knowledge\/service|@db\/schema\/knowledge|actions\.knowledge|knowledgeArticles/,
    );
    expect(publicArticlePage).toContain("getPublicKnowledgeArticleBySlug");
    expect(publicArticlePage).toContain("Astro.response.status = 404");
    expect(publicArticlePage).not.toContain("set:html");
    expect(migrations).toContain('CREATE TABLE "knowledge_articles"');
    expect(migrations).toContain('CREATE TABLE "published_knowledge_articles"');
    expect(migrations).toContain("knowledge_articles_slug_unique_idx");
    expect(migrations).toContain("published_knowledge_articles_slug_unique_idx");
    expect(migrations).toContain('"is_featured" boolean DEFAULT false NOT NULL');
    expect(migrations).toContain('"featured_order" integer');
    expect(migrations).toContain("published_knowledge_articles_featured_order_idx");
  });

  test("keeps Knowledge article admin scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/knowledge/new")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/knowledge/new")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/knowledge/new")).toBe(false);
  });

  test("guards direct article draft posts with form actions and content roles", () => {
    const actionsSource = readProjectFile("src/actions/knowledge.ts");
    const articleActionSource = actionsSource.slice(
      actionsSource.indexOf("saveKnowledgeArticleDraft: defineAction"),
    );

    expect(articleActionSource).toContain('accept: "form"');
    expect(articleActionSource).toContain("input: saveKnowledgeArticleDraftSchema");
    expect(articleActionSource).toContain("requireKnowledgeAction(");
    expect(articleActionSource).toContain("context.request.headers");
    expect(articleActionSource).toContain("No permission to save knowledge articles.");

    const publishActionSource = actionsSource.slice(
      actionsSource.indexOf("publishKnowledgeArticle: defineAction"),
    );

    expect(publishActionSource).toContain('accept: "form"');
    expect(publishActionSource).toContain("input: publishKnowledgeArticleSchema");
    expect(publishActionSource).toContain("requireKnowledgeAction(");
    expect(publishActionSource).toContain("No permission to publish knowledge articles.");

    const featuredActionSource = actionsSource.slice(
      actionsSource.indexOf("saveFeaturedKnowledgeArticles: defineAction"),
    );

    expect(featuredActionSource).toContain('accept: "form"');
    expect(featuredActionSource).toContain("input: saveFeaturedKnowledgeArticlesSchema");
    expect(featuredActionSource).toContain("requireKnowledgeAction(");
    expect(featuredActionSource).toContain("No permission to change featured knowledge articles.");
  });
});

test.describe("knowledge article admin queries", () => {
  test("returns filtered article pages and recovers out-of-range pages", async () => {
    const row = {
      ...getArticleRow(),
      categoryName: "SEO Basics",
      categorySlug: "seo-basics",
      categoryVisibility: "visible",
      updatedByEmail: null,
      updatedByName: null,
      publishedByEmail: null,
      publishedByName: null,
    };

    const result = await getKnowledgeArticleAdminListPage({
      status: "draft",
      categoryId: "category-seo",
      search: "seo",
      page: 3,
      dbClient: createPagedSelectMock([[], [row]]) as never,
    });

    expect(result.page).toBe(1);
    expect(result.hasPreviousPage).toBe(false);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      title: "SEO cho doanh nghiep",
      slug: "seo-cho-doanh-nghiep",
      categoryName: "SEO Basics",
      status: "draft",
      statusLabel: "Draft",
      editHref: "/admin/knowledge/article-seo",
    });
  });

  test("reports filtered result count with the default 25 item page size", async () => {
    const row = {
      ...getArticleRow(),
      categoryName: "SEO Basics",
      categorySlug: "seo-basics",
      categoryVisibility: "visible",
      updatedByEmail: null,
      updatedByName: null,
      publishedByEmail: null,
      publishedByName: null,
    };

    const result = await getKnowledgeArticleAdminListPage({
      status: "draft",
      categoryId: "category-seo",
      search: "seo",
      dbClient: createPagedSelectMock([[row], [{ value: 42 }]]) as never,
    });

    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(25);
    expect(result.totalCount).toBe(42);
    expect(result.items).toHaveLength(1);
  });

  test("maps published article status to public admin metadata", async () => {
    const row = {
      ...getArticleRow({
        status: "published",
        publishedAt: new Date("2026-06-25T02:00:00.000Z"),
        publishedByUserId: "publisher-1",
      }),
      categoryName: "SEO Basics",
      categorySlug: "seo-basics",
      categoryVisibility: "visible",
      updatedByEmail: "editor@psb.local",
      updatedByName: "Editor",
      publishedByEmail: "publisher@psb.local",
      publishedByName: "Publisher",
    };

    const result = await getKnowledgeArticleAdminListPage({
      status: "published",
      dbClient: createPagedSelectMock([[row]]) as never,
    });

    expect(result.items[0]).toMatchObject({
      status: "published",
      statusLabel: "Công khai",
      statusVariant: "success",
      publishedByName: "Publisher",
      publishedAtLabel: expect.not.stringContaining("Not published"),
    });
  });
  test("builds featured admin slots from public-safe snapshots and flags unsafe selections", async () => {
    const result = await getFeaturedKnowledgeArticleAdminModel({
      dbClient: createQueuedSelectMock([
        [
          getPublishedArticleRow({
            id: "featured-safe",
            title: "Featured safe",
            slug: "featured-safe",
            isFeatured: true,
            featuredOrder: 1,
          }),
          getPublishedArticleRow({
            id: "featured-hidden-category",
            title: "Featured hidden category",
            slug: "featured-hidden-category",
            isFeatured: true,
            featuredOrder: 2,
            categoryVisibility: "hidden",
          }),
          getPublishedArticleRow({
            id: "eligible",
            title: "Eligible article",
            slug: "eligible",
            isFeatured: false,
          }),
        ],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.values).toEqual({
      slot1ArticleId: "featured-safe",
      slot2ArticleId: "featured-hidden-category",
      slot3ArticleId: undefined,
    });
    expect(result.options.map((option) => option.id)).toEqual([
      "featured-safe",
      "featured-hidden-category",
      "eligible",
    ]);
    expect(result.unsafeFeatured).toHaveLength(1);
    expect(result.unsafeFeatured[0]).toMatchObject({
      id: "featured-hidden-category",
      isPublicSafe: false,
      statusVariant: "warning",
    });
  });
});

test.describe("knowledge article schemas and services", () => {
  test("rejects blank required fields, invalid raw slug, overlong fields and non-image media", () => {
    const blankRequired = saveKnowledgeArticleDraftSchema.safeParse({
      title: "",
      slug: "",
      categoryId: "",
      excerpt: "",
      content: "",
      featuredImageRef: "",
      seoTitle: "",
      metaDescription: "",
      status: "draft",
    });
    const invalidSlug = saveKnowledgeArticleDraftSchema.safeParse({
      ...validArticlePayload,
      slug: "###",
    });
    const overlong = saveKnowledgeArticleDraftSchema.safeParse({
      ...validArticlePayload,
      title: "x".repeat(161),
      excerpt: "x".repeat(601),
      content: "x".repeat(50001),
      seoTitle: "x".repeat(121),
      metaDescription: "x".repeat(301),
    });
    const icoMedia = saveKnowledgeArticleDraftSchema.safeParse({
      ...validArticlePayload,
      featuredImageRef: "/assets/media/favicon.ico",
    });
    const pdfMedia = saveKnowledgeArticleDraftSchema.safeParse({
      ...validArticlePayload,
      featuredImageRef: "/assets/media/article.pdf",
    });
    const nonDraftStatus = saveKnowledgeArticleDraftSchema.safeParse({
      ...validArticlePayload,
      status: "hidden",
    });
    const valid = saveKnowledgeArticleDraftSchema.safeParse(validArticlePayload);
    const publishValid = publishKnowledgeArticleSchema.safeParse({ id: "article-seo" });
    const publishInvalid = publishKnowledgeArticleSchema.safeParse({ id: "" });
    const publishedStatus = knowledgeArticleStatusSchema.safeParse("published");
    const featuredValid = saveFeaturedKnowledgeArticlesSchema.safeParse({
      slot1ArticleId: "article-seo",
      slot2ArticleId: "",
      slot3ArticleId: "  ",
    });

    expect(blankRequired.success).toBe(false);
    expect(invalidSlug.success).toBe(false);
    expect(overlong.success).toBe(false);
    expect(icoMedia.success).toBe(false);
    expect(pdfMedia.success).toBe(false);
    expect(nonDraftStatus.success).toBe(true);
    if (nonDraftStatus.success) {
      expect(nonDraftStatus.data.status).toBe("draft");
    }
    expect(valid.success).toBe(true);
    expect(publishValid.success).toBe(true);
    expect(publishInvalid.success).toBe(false);
    expect(publishedStatus.success).toBe(true);
    expect(featuredValid.success).toBe(true);
    if (featuredValid.success) {
      expect(featuredValid.data).toEqual({
        slot1ArticleId: "article-seo",
        slot2ArticleId: undefined,
        slot3ArticleId: undefined,
      });
    }
  });

  test("exposes publish validation blockers without wiring publish actions", () => {
    const validation = validateKnowledgeArticlePublishFields({
      title: "",
      slug: "###",
      categoryId: "",
      excerpt: "",
      content: "",
      featuredImageRef: "/assets/media/article.pdf",
      seoTitle: "",
      metaDescription: "",
      status: "draft",
    });

    expect(validation.success).toBe(false);
    expect(validation.fieldErrors).toMatchObject({
      title: expect.any(String),
      slug: expect.any(String),
      categoryId: expect.any(String),
      excerpt: expect.any(String),
      content: expect.any(String),
      featuredImageRef: expect.any(String),
      seoTitle: expect.any(String),
      metaDescription: expect.any(String),
    });
  });

  test("saves article drafts with generated ids, normalized slugs and revisions", async () => {
    const { dbClient, inserted } = createMutationMock([[], [getCategoryRow()]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveKnowledgeArticleDraft(
      { ...validArticlePayload, status: "hidden" as never },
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
      title: "SEO cho doanh nghiep",
      slug: "seo-cho-doanh-nghiep",
      categoryId: "category-seo",
      excerpt: "Huong dan SEO co ban cho doanh nghiep dich vu.",
      content: "Noi dung bai viet SEO.",
      featuredImageRef: "/assets/media/knowledge-seo.webp",
      seoTitle: "SEO cho doanh nghiep",
      metaDescription: "Cach xay dung nen tang SEO cho doanh nghiep.",
      status: "draft",
      updatedByUserId: "user-1",
    });
    expect(inserted[0]?.id).toEqual(expect.any(String));
    expect(revisions[0]).toMatchObject({
      entityType: "knowledge_article",
      entityLabel: "SEO cho doanh nghiep",
      changeType: "draft_saved",
      actorUserId: "user-1",
      previousSnapshot: null,
      newSnapshot: expect.objectContaining({
        title: "SEO cho doanh nghiep",
        content: "Noi dung bai viet SEO.",
      }),
    });
  });

  test("blocks duplicate slugs without writing article rows", async () => {
    const { dbClient, inserted, updated } = createMutationMock([
      [getArticleRow({ id: "existing-article", slug: "seo-cho-doanh-nghiep" })],
      [getCategoryRow()],
    ]);

    const result = await saveKnowledgeArticleDraft(validArticlePayload, {
      actorUserId: "user-1",
      dbClient,
    });

    expect(result).toMatchObject({
      success: false,
      fieldErrors: { slug: expect.any(String) },
      values: { id: undefined },
    });
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
  });

  test("rejects stale update ids without inserting replacement rows", async () => {
    const { dbClient, inserted, updated } = createMutationMock([[]]);

    const result = await saveKnowledgeArticleDraft(
      { ...validArticlePayload, id: "missing-article" },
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
    expect(updated).toEqual([]);
  });

  test("blocks missing or archived categories while allowing hidden categories", async () => {
    const missingCategory = createMutationMock([[], []]);
    const archivedCategory = createMutationMock([
      [],
      [getCategoryRow({ visibility: "archived" })],
    ]);
    const hiddenCategory = createMutationMock([
      [],
      [getCategoryRow({ visibility: "hidden" })],
    ]);

    const missingResult = await saveKnowledgeArticleDraft(validArticlePayload, {
      actorUserId: "user-1",
      dbClient: missingCategory.dbClient,
    });
    const archivedResult = await saveKnowledgeArticleDraft(validArticlePayload, {
      actorUserId: "user-1",
      dbClient: archivedCategory.dbClient,
    });
    const hiddenResult = await saveKnowledgeArticleDraft(validArticlePayload, {
      actorUserId: "user-1",
      dbClient: hiddenCategory.dbClient,
      recordRevisionFn: async () => undefined,
    });

    expect(missingResult).toMatchObject({
      success: false,
      fieldErrors: { categoryId: expect.any(String) },
    });
    expect(archivedResult).toMatchObject({
      success: false,
      fieldErrors: { categoryId: expect.any(String) },
    });
    expect(hiddenResult.success).toBe(true);
    expect(missingCategory.inserted).toEqual([]);
    expect(archivedCategory.inserted).toEqual([]);
    expect(hiddenCategory.inserted).toHaveLength(1);
  });

  test("returns retryable transient failures and preserves submitted long content", async () => {
    const longContent = `Mo dau.\n\n${"Noi dung dai. ".repeat(700)}`;
    const { dbClient, inserted } = createMutationMock(
      [[], [getCategoryRow()]],
      [],
      { failInsert: true },
    );

    const result = await saveKnowledgeArticleDraft(
      {
        ...validArticlePayload,
        content: longContent,
        metaDescription: "Meta duoc giu nguyen sau loi transient.",
      },
      {
        actorUserId: "user-1",
        dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
      values: {
        content: longContent,
        metaDescription: "Meta duoc giu nguyen sau loi transient.",
      },
    });
    expect(inserted).toEqual([]);
  });

  test("publishes a saved draft snapshot and records a published revision", async () => {
    const now = new Date("2026-06-25T02:00:00.000Z");
    const { dbClient, inserted, updated } = createMutationMock(
      [[getArticleRow()], [getCategoryRow()], []],
      [[{ id: "article-seo" }]],
    );
    const revisions: RecordRevisionInput[] = [];

    const result = await publishKnowledgeArticle(
      { id: "article-seo" },
      {
        actorUserId: "publisher-1",
        dbClient,
        now,
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      id: "article-seo",
      title: "SEO cho doanh nghiep",
      slug: "seo-cho-doanh-nghiep",
      categoryId: "category-seo",
      status: "published",
      publishedByUserId: "publisher-1",
      publishedAt: now,
    });
    expect(updated[0]).toMatchObject({
      status: "published",
      publishedByUserId: "publisher-1",
      publishedAt: now,
      updatedByUserId: "publisher-1",
      updatedAt: now,
    });
    expect(revisions[0]).toMatchObject({
      entityType: "knowledge_article",
      entityId: "article-seo",
      entityLabel: "SEO cho doanh nghiep",
      changeType: "published",
      actorUserId: "publisher-1",
      previousSnapshot: expect.objectContaining({
        status: "draft",
        slug: "seo-cho-doanh-nghiep",
        updatedAt: "2026-06-25T01:00:00.000Z",
      }),
      newSnapshot: expect.objectContaining({
        status: "published",
        slug: "seo-cho-doanh-nghiep",
      }),
    });
  });

  test("blocks publish for missing, hidden or archived categories", async () => {
    for (const category of [
      null,
      getCategoryRow({ visibility: "hidden" }),
      getCategoryRow({ visibility: "archived" }),
    ]) {
      const { dbClient, inserted, updated } = createMutationMock([
        [getArticleRow()],
        category ? [category] : [],
        [],
      ]);

      const result = await publishKnowledgeArticle(
        { id: "article-seo" },
        {
          actorUserId: "publisher-1",
          dbClient,
        },
      );

      expect(result).toMatchObject({
        success: false,
        fieldErrors: { categoryId: expect.any(String) },
        blockers: [
          expect.objectContaining({
            field: "categoryId",
            publicPath: "/kien-thuc/seo-cho-doanh-nghiep",
          }),
        ],
      });
      expect(inserted).toEqual([]);
      expect(updated).toEqual([]);
    }
  });

  test("blocks publish when another draft or published snapshot uses the slug", async () => {
    const duplicateDraft = createMutationMock([
      [
        getArticleRow(),
        getArticleRow({ id: "other-draft", slug: "seo-cho-doanh-nghiep" }),
      ],
      [getCategoryRow()],
      [],
    ]);
    const duplicatePublished = createMutationMock([
      [getArticleRow()],
      [getCategoryRow()],
      [getPublishedArticleRow({ id: "other-published" })],
    ]);

    const draftResult = await publishKnowledgeArticle(
      { id: "article-seo" },
      {
        actorUserId: "publisher-1",
        dbClient: duplicateDraft.dbClient,
      },
    );
    const publishedResult = await publishKnowledgeArticle(
      { id: "article-seo" },
      {
        actorUserId: "publisher-1",
        dbClient: duplicatePublished.dbClient,
      },
    );

    expect(draftResult).toMatchObject({
      success: false,
      fieldErrors: { slug: expect.any(String) },
    });
    expect(publishedResult).toMatchObject({
      success: false,
      fieldErrors: { slug: expect.any(String) },
    });
    expect(duplicateDraft.inserted).toEqual([]);
    expect(duplicatePublished.inserted).toEqual([]);
  });

  test("returns retryable publish failures without updating draft status", async () => {
    const { dbClient, inserted, updated } = createMutationMock(
      [[getArticleRow()], [getCategoryRow()], []],
      [],
      { failInsert: true },
    );

    const result = await publishKnowledgeArticle(
      { id: "article-seo" },
      {
        actorUserId: "publisher-1",
        dbClient,
      },
    );

    expect(result).toMatchObject({
      success: false,
      retryable: true,
      values: { id: "article-seo", content: "Noi dung bai viet SEO." },
    });
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
  });

  test("saves featured article slots, clears removed slots and records changed revisions", async () => {
    const now = new Date("2026-06-25T03:00:00.000Z");
    const { dbClient, updated } = createMutationMock([
      [
        getPublishedArticleRow({
          id: "article-seo",
          slug: "article-seo",
          isFeatured: false,
        }),
        getPublishedArticleRow({
          id: "article-brand",
          title: "Brand article",
          slug: "brand-article",
          isFeatured: false,
        }),
        getPublishedArticleRow({
          id: "article-old-featured",
          title: "Old featured",
          slug: "old-featured",
          isFeatured: true,
          featuredOrder: 1,
        }),
      ],
      [getCategoryRow()],
    ]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveFeaturedKnowledgeArticles(
      {
        slot1ArticleId: "article-brand",
        slot2ArticleId: "article-seo",
        slot3ArticleId: undefined,
      },
      {
        actorUserId: "editor-1",
        dbClient,
        now,
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result).toMatchObject({
      success: true,
      values: {
        slot1ArticleId: "article-brand",
        slot2ArticleId: "article-seo",
        slot3ArticleId: undefined,
      },
    });
    expect(updated).toEqual([
      expect.objectContaining({ isFeatured: true, featuredOrder: 2, updatedAt: now }),
      expect.objectContaining({ isFeatured: true, featuredOrder: 1, updatedAt: now }),
      expect.objectContaining({ isFeatured: false, featuredOrder: null, updatedAt: now }),
    ]);
    expect(revisions).toHaveLength(3);
    expect(revisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityType: "knowledge_article",
          changeType: "updated",
          actorUserId: "editor-1",
          newSnapshot: expect.objectContaining({ isFeatured: true }),
        }),
      ]),
    );
  });

  test("rejects duplicate, unknown and unsafe featured selections without writes", async () => {
    const duplicate = createMutationMock([
      [getPublishedArticleRow({ id: "article-seo" })],
      [getCategoryRow()],
    ]);
    const hidden = createMutationMock([
      [getPublishedArticleRow({ id: "hidden-article", status: "hidden" })],
      [getCategoryRow()],
    ]);
    const unknown = createMutationMock([
      [getPublishedArticleRow({ id: "article-seo" })],
      [getCategoryRow()],
    ]);
    const hiddenCategory = createMutationMock([
      [getPublishedArticleRow({ id: "hidden-category", categoryId: "hidden-category" })],
      [getCategoryRow({ id: "hidden-category", visibility: "hidden" })],
    ]);

    const duplicateResult = await saveFeaturedKnowledgeArticles(
      {
        slot1ArticleId: "article-seo",
        slot2ArticleId: "article-seo",
        slot3ArticleId: undefined,
      },
      {
        actorUserId: "editor-1",
        dbClient: duplicate.dbClient,
      },
    );
    const hiddenResult = await saveFeaturedKnowledgeArticles(
      {
        slot1ArticleId: "hidden-article",
        slot2ArticleId: undefined,
        slot3ArticleId: undefined,
      },
      {
        actorUserId: "editor-1",
        dbClient: hidden.dbClient,
      },
    );
    const unknownResult = await saveFeaturedKnowledgeArticles(
      {
        slot1ArticleId: "missing-published-article",
        slot2ArticleId: undefined,
        slot3ArticleId: undefined,
      },
      {
        actorUserId: "editor-1",
        dbClient: unknown.dbClient,
      },
    );
    const hiddenCategoryResult = await saveFeaturedKnowledgeArticles(
      {
        slot1ArticleId: "hidden-category",
        slot2ArticleId: undefined,
        slot3ArticleId: undefined,
      },
      {
        actorUserId: "editor-1",
        dbClient: hiddenCategory.dbClient,
      },
    );

    expect(duplicateResult).toMatchObject({
      success: false,
      fieldErrors: {
        slot2ArticleId: expect.any(String),
      },
    });
    expect(hiddenResult).toMatchObject({
      success: false,
      fieldErrors: {
        slot1ArticleId: expect.any(String),
      },
    });
    expect(unknownResult).toMatchObject({
      success: false,
      fieldErrors: {
        slot1ArticleId: expect.any(String),
      },
    });
    expect(hiddenCategoryResult).toMatchObject({
      success: false,
      fieldErrors: {
        slot1ArticleId: expect.any(String),
      },
    });
    expect(duplicate.updated).toEqual([]);
    expect(hidden.updated).toEqual([]);
    expect(unknown.updated).toEqual([]);
    expect(hiddenCategory.updated).toEqual([]);
  });

  test("does not write revisions when featured slots are unchanged", async () => {
    const { dbClient, updated } = createMutationMock([
      [
        getPublishedArticleRow({
          id: "article-seo",
          isFeatured: true,
          featuredOrder: 1,
        }),
      ],
      [getCategoryRow()],
    ]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveFeaturedKnowledgeArticles(
      {
        slot1ArticleId: "article-seo",
        slot2ArticleId: undefined,
        slot3ArticleId: undefined,
      },
      {
        actorUserId: "editor-1",
        dbClient,
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(result.success).toBe(true);
    expect(updated).toEqual([]);
    expect(revisions).toEqual([]);
  });

  test("preserves existing featured metadata when republishing a snapshot", async () => {
    const now = new Date("2026-06-25T04:00:00.000Z");
    const { dbClient, inserted } = createMutationMock(
      [
        [getArticleRow()],
        [getCategoryRow()],
        [getPublishedArticleRow({ isFeatured: true, featuredOrder: 2 })],
      ],
      [[{ id: "article-seo" }]],
    );

    const result = await publishKnowledgeArticle(
      { id: "article-seo" },
      {
        actorUserId: "publisher-1",
        dbClient,
        now,
        recordRevisionFn: async () => undefined,
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      id: "article-seo",
      isFeatured: true,
      featuredOrder: 2,
      publishedAt: now,
    });
  });
});

test.describe("published knowledge article public helper", () => {
  test("returns fallback articles before persisted published rows exist", async () => {
    const result = await getPublicKnowledgeArticles({
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(result.source).toBe("fallback");
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0]).toHaveProperty("href");
  });

  test("returns only published, current and category-visible rows", async () => {
    const result = await getPublicKnowledgeArticles({
      dbClient: createQueuedSelectMock([
        [
          getPublishedArticleRow(),
          getPublishedArticleRow({ id: "hidden", slug: "hidden", status: "hidden" }),
          getPublishedArticleRow({
            id: "future",
            slug: "future",
            publishedAt: new Date("2035-01-01T00:00:00.000Z"),
          }),
          getPublishedArticleRow({
            id: "hidden-category",
            slug: "hidden-category",
            categoryVisibility: "hidden",
          }),
        ],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("published");
    expect(result.items.map((item) => item.slug)).toEqual(["seo-cho-doanh-nghiep"]);
    expect(result.items[0]).toMatchObject({
      href: "/kien-thuc/seo-cho-doanh-nghiep",
      categoryName: "SEO Basics",
    });
  });

  test("filters public articles by visible category slug and search text", async () => {
    const result = await getPublicKnowledgeArticles({
      search: "brand",
      categorySlug: "brand-system",
      dbClient: createQueuedSelectMock([
        [
          getPublishedArticleRow({
            id: "brand-article",
            title: "Brand system cho CEO",
            slug: "brand-system-cho-ceo",
            excerpt: "Xay dung brand system cho CEO.",
            categoryName: "Brand System",
            categorySlug: "brand-system",
          }),
          getPublishedArticleRow({
            id: "seo-article",
            title: "SEO cho doanh nghiep",
            slug: "seo-cho-doanh-nghiep",
            categoryName: "SEO Basics",
            categorySlug: "seo-basics",
          }),
          getPublishedArticleRow({
            id: "hidden-category",
            title: "Brand hidden",
            slug: "brand-hidden",
            categoryName: "Brand System",
            categorySlug: "brand-system",
            categoryVisibility: "hidden",
          }),
        ],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("published");
    expect(result.hasActiveFilters).toBe(true);
    expect(result.totalCount).toBe(1);
    expect(result.items.map((item) => item.slug)).toEqual(["brand-system-cho-ceo"]);
  });

  test("returns an active-filter no-match instead of unfiltered fallback rows", async () => {
    const result = await getPublicKnowledgeArticles({
      search: "khong-co-ket-qua",
      dbClient: createQueuedSelectMock([[], [getPublishedArticleRow()]]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("published");
    expect(result.hasActiveFilters).toBe(true);
    expect(result.totalCount).toBe(0);
    expect(result.items).toEqual([]);
  });

  test("filters fallback articles when no public-safe published rows exist", async () => {
    const result = await getPublicKnowledgeArticles({
      categorySlug: "thuong-hieu-ca-nhan-bds",
      dbClient: createQueuedSelectMock([[], []]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("fallback");
    expect(result.hasActiveFilters).toBe(true);
    expect(result.totalCount).toBeGreaterThan(0);
    expect(new Set(result.items.map((item) => item.categorySlug))).toEqual(
      new Set(["thuong-hieu-ca-nhan-bds"]),
    );
  });

  test("falls back when snapshots exist but none are public-safe", async () => {
    const result = await getPublicKnowledgeArticles({
      dbClient: createQueuedSelectMock([
        [
          getPublishedArticleRow({ id: "hidden", slug: "hidden", status: "hidden" }),
          getPublishedArticleRow({
            id: "hidden-category",
            slug: "hidden-category",
            categoryVisibility: "hidden",
          }),
        ],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("fallback");
    expect(result.items.length).toBeGreaterThan(0);
  });

  test("returns explicit featured articles only, ordered and capped to three", async () => {
    const result = await getPublicFeaturedKnowledgeArticles({
      dbClient: createQueuedSelectMock([
        [
          getPublishedArticleRow({
            id: "featured-1",
            slug: "featured-1",
            isFeatured: true,
            featuredOrder: 1,
          }),
          getPublishedArticleRow({
            id: "featured-2",
            slug: "featured-2",
            isFeatured: true,
            featuredOrder: 2,
          }),
          getPublishedArticleRow({
            id: "featured-3",
            slug: "featured-3",
            isFeatured: true,
            featuredOrder: 3,
          }),
          getPublishedArticleRow({
            id: "featured-4",
            slug: "featured-4",
            isFeatured: true,
            featuredOrder: 4,
          }),
          getPublishedArticleRow({
            id: "not-featured",
            slug: "not-featured",
            isFeatured: false,
          }),
        ],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("published");
    expect(result.items.map((item) => item.slug)).toEqual([
      "featured-1",
      "featured-2",
      "featured-3",
    ]);
    expect(result.items[0]).toMatchObject({
      isFeatured: true,
      featuredOrder: 1,
      href: "/kien-thuc/featured-1",
    });
  });

  test("featured helper falls back instead of auto-selecting unsafe or normal published rows", async () => {
    const result = await getPublicFeaturedKnowledgeArticles({
      dbClient: createQueuedSelectMock([
        [
          getPublishedArticleRow({ id: "normal", slug: "normal", isFeatured: false }),
          getPublishedArticleRow({
            id: "featured-hidden-category",
            slug: "featured-hidden-category",
            isFeatured: true,
            featuredOrder: 1,
            categoryVisibility: "hidden",
          }),
          getPublishedArticleRow({
            id: "featured-future",
            slug: "featured-future",
            isFeatured: true,
            featuredOrder: 2,
            publishedAt: new Date("2035-01-01T00:00:00.000Z"),
          }),
        ],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(result.source).toBe("fallback");
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items).toHaveLength(3);
    expect(result.items.map((item) => item.slug)).not.toContain("normal");
  });

  test("resolves public articles by slug without revealing unsafe rows", async () => {
    const visible = await getPublicKnowledgeArticleBySlug("seo-cho-doanh-nghiep", {
      dbClient: createQueuedSelectMock([[getPublishedArticleRow()]]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });
    const hidden = await getPublicKnowledgeArticleBySlug("hidden", {
      dbClient: createQueuedSelectMock([
        [getPublishedArticleRow({ slug: "hidden", status: "hidden" })],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });
    const hiddenCategory = await getPublicKnowledgeArticleBySlug("hidden-category", {
      dbClient: createQueuedSelectMock([
        [getPublishedArticleRow({
          slug: "hidden-category",
          categoryVisibility: "hidden",
        })],
      ]) as never,
      now: new Date("2026-06-25T03:00:00.000Z"),
    });

    expect(visible).toMatchObject({
      title: "SEO cho doanh nghiep",
      href: "/kien-thuc/seo-cho-doanh-nghiep",
    });
    expect(hidden).toBeNull();
    expect(hiddenCategory).toBeNull();
  });
});
