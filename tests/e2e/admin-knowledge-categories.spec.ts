import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getPublicKnowledgeCategories } from "../../src/server/knowledge/public";
import {
  getKnowledgeCategoryOptions,
} from "../../src/server/knowledge/queries";
import {
  archiveKnowledgeCategorySchema,
  saveKnowledgeCategorySchema,
} from "../../src/server/knowledge/schemas";
import {
  archiveKnowledgeCategory,
  saveKnowledgeCategory,
} from "../../src/server/knowledge/service";
import type { KnowledgeCategoryRow } from "../../src/server/knowledge/knowledge.types";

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
  const from = () => ({ where, orderBy, limit });

  return {
    select: () => ({ from }),
  };
}

function createMutationMock(
  rowsBySelect: unknown[][] = [],
  updateRowsByCall: unknown[][] = [],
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
          inserted.push(values);

          return {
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

test.describe("knowledge category source contracts", () => {
  test("defines schema, migrations, actions, admin UI and public-safe imports", () => {
    const schema = readProjectFile("src/db/schema/knowledge.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/knowledge.ts");
    const knowledgeQueries = readProjectFile("src/server/knowledge/queries.ts");
    const knowledgeService = readProjectFile("src/server/knowledge/service.ts");
    const knowledgePublic = readProjectFile("src/server/knowledge/public.ts");
    const knowledgePage = readProjectFile("src/pages/admin/knowledge/categories.astro");
    const knowledgeIndexPage = readProjectFile("src/pages/admin/knowledge/index.astro");
    const categoryForm = readProjectFile(
      "src/components/admin/knowledge/KnowledgeCategoryForm.astro",
    );
    const categoryList = readProjectFile(
      "src/components/admin/knowledge/KnowledgeCategoryList.astro",
    );
    const publicKnowledgePage = readProjectFile("src/pages/kien-thuc.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("knowledge_categories"');
    expect(schema).toContain("knowledge_categories_visibility_check");
    expect(schema).toContain("knowledge_categories_visibility_order_idx");
    expect(schema).toContain("knowledge_categories_slug_unique_idx");
    expect(schema).toContain("knowledge_categories_name_key_unique_idx");
    expect(schemaIndex).toContain('export * from "./knowledge"');
    expect(actionsIndex).toContain("knowledge");
    expect(actionsSource).toContain("saveKnowledgeCategory");
    expect(actionsSource).toContain("archiveKnowledgeCategory");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(knowledgeQueries).toContain("getKnowledgeCategoryAdminList");
    expect(knowledgeQueries).toContain("getKnowledgeCategoryOptions");
    expect(knowledgeService).toContain("psb-knowledge-categories");
    expect(knowledgeService).toContain("getPublishedArticleCountByCategoryFn");
    expect(knowledgePublic).toContain("getPublicKnowledgeCategories");
    expect(knowledgePublic).toContain("source: \"fallback\"");
    expect(knowledgePage).toContain("KnowledgeCategoryForm");
    expect(knowledgePage).toContain("KnowledgeCategoryList");
    expect(knowledgePage).not.toContain("AdminPagePlaceholder");
    expect(knowledgeIndexPage).toContain("/admin/knowledge/categories");
    expect(knowledgeIndexPage).toContain("KnowledgeArticleList");
    expect(categoryForm).toContain("actions.knowledge.saveKnowledgeCategory");
    expect(categoryList).toContain("actions.knowledge.archiveKnowledgeCategory");
    expect(publicKnowledgePage).toContain("@server/knowledge/public");
    expect(publicKnowledgePage).not.toMatch(
      /@server\/knowledge\/queries|@server\/knowledge\/service|@db\/schema\/knowledge|actions\.knowledge/,
    );
    expect(publicKnowledgePage).not.toContain("categories, freeResources");
    expect(migrations).toContain('CREATE TABLE "knowledge_categories"');
    expect(migrations).toContain("knowledge_categories_slug_unique_idx");
    expect(migrations).toContain("knowledge_categories_name_key_unique_idx");
  });

  test("keeps Knowledge category admin scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/knowledge")).toBe(true);
    expect(canAccessAdminRoute("admin", "/admin/knowledge/categories")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/knowledge")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/knowledge/categories")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/knowledge")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/knowledge/categories")).toBe(false);
  });
});

test.describe("knowledge category schemas and services", () => {
  test("rejects invalid category payloads", () => {
    const validPayload = {
      name: "SEO Basics",
      slug: "",
      visibility: "visible",
      displayOrder: "10",
    };
    const blankName = saveKnowledgeCategorySchema.safeParse({
      ...validPayload,
      name: "",
    });
    const invalidSlug = saveKnowledgeCategorySchema.safeParse({
      ...validPayload,
      slug: "###",
    });
    const invalidVisibility = saveKnowledgeCategorySchema.safeParse({
      ...validPayload,
      visibility: "public",
    });
    const invalidDisplayOrder = saveKnowledgeCategorySchema.safeParse({
      ...validPayload,
      displayOrder: "not-a-number",
    });
    const overlongName = saveKnowledgeCategorySchema.safeParse({
      ...validPayload,
      name: "x".repeat(121),
    });
    const overlongSlug = saveKnowledgeCategorySchema.safeParse({
      ...validPayload,
      slug: "x".repeat(121),
    });
    const invalidArchive = archiveKnowledgeCategorySchema.safeParse({ id: "" });
    const validSave = saveKnowledgeCategorySchema.safeParse(validPayload);

    expect(blankName.success).toBe(false);
    expect(invalidSlug.success).toBe(false);
    expect(invalidVisibility.success).toBe(false);
    expect(invalidDisplayOrder.success).toBe(false);
    expect(overlongName.success).toBe(false);
    expect(overlongSlug.success).toBe(false);
    expect(invalidArchive.success).toBe(false);
    expect(validSave.success).toBe(true);
  });

  test("saves a category with generated id and normalized slug/name key", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);

    const result = await saveKnowledgeCategory(
      {
        name: " SEO Basics ",
        slug: "",
        visibility: "visible",
        displayOrder: 10,
      },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T02:00:00.000Z"),
      },
    );

    expect(result.success).toBe(true);
    expect(inserted[0]).toMatchObject({
      name: "SEO Basics",
      nameKey: "seo basics",
      slug: "seo-basics",
      visibility: "visible",
      displayOrder: 10,
      updatedByUserId: "user-1",
    });
    expect(inserted[0]?.id).toEqual(expect.any(String));
  });

  test("blocks duplicate normalized name and duplicate slug without writing", async () => {
    const duplicateName = createMutationMock([
      [getCategoryRow({ id: "category-existing", nameKey: "seo basics" })],
    ]);
    const duplicateSlug = createMutationMock([
      [getCategoryRow({ id: "category-existing", slug: "seo-basics" })],
    ]);

    const duplicateNameResult = await saveKnowledgeCategory(
      {
        name: " SEO   Basics ",
        slug: "seo-guide",
        visibility: "visible",
        displayOrder: 10,
      },
      { actorUserId: "user-1", dbClient: duplicateName.dbClient },
    );
    const duplicateSlugResult = await saveKnowledgeCategory(
      {
        name: "SEO Guide",
        slug: "seo basics",
        visibility: "visible",
        displayOrder: 10,
      },
      { actorUserId: "user-1", dbClient: duplicateSlug.dbClient },
    );

    expect(duplicateNameResult).toMatchObject({
      success: false,
      fieldErrors: { name: expect.any(String) },
      values: { id: undefined },
    });
    expect(duplicateSlugResult).toMatchObject({
      success: false,
      fieldErrors: { slug: expect.any(String) },
      values: { id: undefined },
    });
    expect(duplicateName.inserted).toEqual([]);
    expect(duplicateSlug.inserted).toEqual([]);
  });

  test("blocks archiving through the save path", async () => {
    const row = getCategoryRow();
    const { dbClient, updated } = createMutationMock([[row]]);

    const result = await saveKnowledgeCategory(
      {
        id: row.id,
        name: row.name,
        slug: row.slug,
        visibility: "archived",
        displayOrder: row.displayOrder,
      },
      { actorUserId: "user-1", dbClient },
    );

    expect(result).toMatchObject({
      success: false,
      fieldErrors: { visibility: expect.any(String) },
    });
    expect(updated).toEqual([]);
  });

  test("rejects client-supplied ids when updating a missing category", async () => {
    const { dbClient, inserted, updated } = createMutationMock([[]]);

    const result = await saveKnowledgeCategory(
      {
        id: "client-picked-id",
        name: "Injected Category",
        slug: "injected-category",
        visibility: "visible",
        displayOrder: 10,
      },
      { actorUserId: "user-1", dbClient },
    );

    expect(result).toMatchObject({
      success: false,
      formError: expect.any(String),
    });
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
  });

  test("archives unused categories and blocks categories with published articles", async () => {
    const row = getCategoryRow();
    const unused = createMutationMock([[row]], [[{ id: row.id }]]);
    const used = createMutationMock([[row]]);

    const unusedResult = await archiveKnowledgeCategory(
      { id: row.id },
      {
        actorUserId: "user-1",
        dbClient: unused.dbClient,
        now: new Date("2026-06-25T03:00:00.000Z"),
        getPublishedArticleCountByCategoryFn: async () => 0,
      },
    );
    const usedResult = await archiveKnowledgeCategory(
      { id: row.id },
      {
        actorUserId: "user-1",
        dbClient: used.dbClient,
        getPublishedArticleCountByCategoryFn: async () => 2,
      },
    );

    expect(unusedResult).toMatchObject({
      success: true,
      values: { id: row.id, visibility: "archived" },
    });
    expect(unused.updated[0]).toMatchObject({
      visibility: "archived",
      updatedByUserId: "user-1",
    });
    expect(usedResult).toMatchObject({
      success: false,
      formError: expect.stringContaining("move"),
    });
    expect(used.updated).toEqual([]);
  });

  test("returns category options for article editor selection without archived rows", async () => {
    const result = await getKnowledgeCategoryOptions({
      dbClient: createQueuedSelectMock([
        [
          getCategoryRow({ id: "visible", name: "Visible", visibility: "visible" }),
          getCategoryRow({ id: "hidden", name: "Hidden", visibility: "hidden" }),
          getCategoryRow({ id: "archived", name: "Archived", visibility: "archived" }),
        ],
      ]) as never,
    });

    expect(result.map((category) => category.id)).toEqual(["visible", "hidden"]);
  });
});

test.describe("public knowledge categories", () => {
  test("returns static fallback before persisted categories exist", async () => {
    const result = await getPublicKnowledgeCategories({
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(result.source).toBe("fallback");
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0]).toHaveProperty("name");
  });

  test("returns only visible persisted categories and does not resurrect fallback", async () => {
    const visibleResult = await getPublicKnowledgeCategories({
      dbClient: createQueuedSelectMock([
        [
          getCategoryRow({ id: "visible", name: "Visible", visibility: "visible" }),
          getCategoryRow({ id: "hidden", name: "Hidden", visibility: "hidden" }),
          getCategoryRow({ id: "archived", name: "Archived", visibility: "archived" }),
        ],
      ]) as never,
    });
    const hiddenOnlyResult = await getPublicKnowledgeCategories({
      dbClient: createQueuedSelectMock([
        [getCategoryRow({ id: "hidden", name: "Hidden", visibility: "hidden" })],
      ]) as never,
    });

    expect(visibleResult.source).toBe("persisted");
    expect(visibleResult.items.map((category) => category.name)).toEqual(["Visible"]);
    expect(hiddenOnlyResult.source).toBe("persisted");
    expect(hiddenOnlyResult.items).toEqual([]);
  });
});
