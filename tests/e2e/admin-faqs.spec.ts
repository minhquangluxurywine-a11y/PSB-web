import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getPublishedFaqsForPage } from "../../src/server/faqs/public";
import {
  hideFaq,
  publishFaq,
  saveFaqDraft,
} from "../../src/server/faqs/service";
import {
  FAQ_SUPPORTED_PAGE_SLUGS,
  saveFaqDraftSchema,
} from "../../src/server/faqs/schemas";
import type {
  FaqDraftJoinRow,
  PublishedFaqJoinRow,
} from "../../src/server/faqs/faqs.types";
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
  const where = () => ({ orderBy, limit });
  const leftJoin = () => ({ leftJoin, innerJoin, where, orderBy, limit });
  const innerJoin = () => ({ leftJoin, innerJoin, where, orderBy, limit });
  const from = () => ({ leftJoin, innerJoin, where, orderBy, limit });

  return {
    select: () => ({ from }),
  };
}

function createMutationMock(
  rowsBySelect: unknown[][] = [],
  updateRowsByCall: unknown[][] = [],
) {
  const inserted: unknown[] = [];
  const updated: Record<string, unknown>[] = [];
  const deleted: string[] = [];
  const selected = createQueuedSelectMock(rowsBySelect);
  const updateRows = [...updateRowsByCall];

  return {
    inserted,
    updated,
    deleted,
    dbClient: {
      ...selected,
      insert: () => ({
        values: (values: unknown) => {
          inserted.push(values);

          return {
            onConflictDoUpdate: () => Promise.resolve(),
            onConflictDoNothing: () => Promise.resolve(),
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
      delete: () => ({
        where: () => {
          deleted.push("delete");

          return Promise.resolve();
        },
      }),
    } as never,
  };
}

function flattenInserted(inserted: unknown[]) {
  return inserted.flatMap((value) => (Array.isArray(value) ? value : [value]));
}

function getFaqDraftJoinRow(
  overrides: Partial<FaqDraftJoinRow> = {},
): FaqDraftJoinRow {
  return {
    id: "faq-seo",
    question: "Website ca nhan co can SEO khong?",
    answer: "Co. SEO giup khach hang tim thay ban tu cac truy van co y dinh.",
    visibility: "visible",
    displayOrder: 20,
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    updatedByEmail: null,
    updatedByName: null,
    publishedByEmail: null,
    publishedByName: null,
    pageSlug: "home",
    ...overrides,
  };
}

function getPublishedFaqJoinRow(
  overrides: Partial<PublishedFaqJoinRow> = {},
): PublishedFaqJoinRow {
  return {
    id: "faq-seo",
    question: "Website ca nhan co can SEO khong?",
    answer: "Co. SEO giup khach hang tim thay ban tu cac truy van co y dinh.",
    visibility: "visible",
    displayOrder: 20,
    publishedByUserId: "user-1",
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    publishedAt: new Date("2026-06-25T01:00:00.000Z"),
    pageSlug: "home",
    ...overrides,
  };
}

test.describe("FAQ management source contracts", () => {
  test("defines schema, migration, actions, route, public helper and revisions", () => {
    const schema = readProjectFile("src/db/schema/faqs.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/faqs.ts");
    const permissions = readProjectFile("src/server/auth/permissions.ts");
    const revisionTypes = readProjectFile("src/server/revisions/revisions.types.ts");
    const revisionsPage = readProjectFile("src/pages/admin/revisions.astro");
    const adminPage = readProjectFile("src/pages/admin/faqs/index.astro");
    const form = readProjectFile("src/components/admin/faqs/FaqForm.astro");
    const list = readProjectFile("src/components/admin/faqs/FaqList.astro");
    const publishPanel = readProjectFile(
      "src/components/admin/faqs/FaqPublishPanel.astro",
    );
    const publicHelper = readProjectFile("src/server/faqs/public.ts");
    const homePage = readProjectFile("src/pages/index.astro");
    const solutionPage = readProjectFile("src/pages/giai-phap.astro");
    const contactPage = readProjectFile("src/pages/lien-he.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("faqs"');
    expect(schema).toContain('pgTable("faq_page_placements"');
    expect(schema).toContain('pgTable("published_faqs"');
    expect(schema).toContain('pgTable("published_faq_page_placements"');
    expect(schema).toContain('pgTable("published_faq_page_snapshots"');
    expect(schema).toContain("faqs_visibility_check");
    expect(schema).toContain("faq_page_placements_page_slug_check");
    expect(schema).toContain('displayOrder: integer("display_order")');
    expect(schemaIndex).toContain('export * from "./faqs"');
    expect(actionsIndex).toContain("faqs");
    expect(actionsSource).toContain("saveFaqDraft");
    expect(actionsSource).toContain("publishFaq");
    expect(actionsSource).toContain("hideFaq");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(permissions).toContain("/admin/faqs");
    expect(revisionTypes).toContain('"faq"');
    expect(revisionsPage).toContain("faq:");
    expect(adminPage).toContain("getFaqAdminList");
    expect(adminPage).toContain("FaqForm");
    expect(adminPage).toContain("FaqList");
    expect(adminPage).toContain('displayOrder: formString(formData, "displayOrder")');
    expect(form).toContain('name="question"');
    expect(form).toContain('name="answer"');
    expect(form).toContain('name="displayOrder"');
    expect(form).toContain('name="pageSlugs"');
    expect(list).toContain("AdminEmptyState");
    expect(publishPanel).toContain("hideFaq");
    expect(publicHelper).toContain("getPublishedFaqsForPage");
    expect(publicHelper).toContain("publishedFaqs");
    expect(publicHelper).toContain("publishedFaqPageSnapshots");
    expect(publicHelper).not.toContain("@data/content");
    expect(homePage).toContain('getPublishedFaqsForPage("home"');
    expect(solutionPage).toContain('getPublishedFaqsForPage("giai-phap"');
    expect(contactPage).toContain('getPublishedFaqsForPage("lien-he"');
    expect(homePage).toContain("faqItems.length > 0");
    expect(solutionPage).toContain("solutionFaqs.length > 0");
    expect(contactPage).toContain("contactFaqs.length > 0");
    expect(migrations).toContain('CREATE TABLE "faqs"');
    expect(migrations).toContain('CREATE TABLE "faq_page_placements"');
    expect(migrations).toContain('CREATE TABLE "published_faqs"');
    expect(migrations).toContain('CREATE TABLE "published_faq_page_placements"');
    expect(migrations).toContain('CREATE TABLE "published_faq_page_snapshots"');
  });

  test("keeps FAQ management scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/faqs")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/faqs")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/faqs")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/faqs/faq-a")).toBe(false);
  });
});

test.describe("FAQ schemas and services", () => {
  test("validates required fields, supported pages, unique pages and order", () => {
    const missing = saveFaqDraftSchema.safeParse({
      question: "",
      answer: "",
      displayOrder: -1,
      visibility: "visible",
      pageSlugs: [],
    });
    const unsupportedPage = saveFaqDraftSchema.safeParse({
      question: "FAQ",
      answer: "Answer",
      displayOrder: 1,
      visibility: "visible",
      pageSlugs: ["website-mau"],
    });
    const duplicatePages = saveFaqDraftSchema.safeParse({
      question: "FAQ",
      answer: "Answer",
      displayOrder: 1,
      visibility: "visible",
      pageSlugs: ["home", "home"],
    });
    const blankOrder = saveFaqDraftSchema.safeParse({
      question: "FAQ",
      answer: "Answer",
      displayOrder: "",
      visibility: "visible",
      pageSlugs: ["home"],
    });
    const valid = saveFaqDraftSchema.safeParse({
      question: " FAQ ",
      answer: " Answer ",
      displayOrder: "10",
      visibility: "visible",
      pageSlugs: ["home", "lien-he"],
    });

    expect(FAQ_SUPPORTED_PAGE_SLUGS).toEqual(["home", "giai-phap", "lien-he"]);
    expect(missing.success).toBe(false);
    expect(unsupportedPage.success).toBe(false);
    expect(duplicatePages.success).toBe(false);
    expect(blankOrder.success).toBe(false);
    expect(valid.success).toBe(true);
    expect(valid.data).toMatchObject({
      question: "FAQ",
      answer: "Answer",
      displayOrder: 10,
      pageSlugs: ["home", "lien-he"],
    });
  });

  test("saves FAQ drafts, trims values, stores placements and records a revision", async () => {
    const { dbClient, inserted, deleted } = createMutationMock([[]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveFaqDraft(
      {
        question: " Website ca nhan co can SEO khong? ",
        answer: " Co. SEO giup khach hang tim thay ban. ",
        displayOrder: 10,
        visibility: "visible",
        pageSlugs: ["home", "lien-he"],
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
    const flatInserted = flattenInserted(inserted);

    expect(result.success).toBe(true);
    expect(flatInserted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          question: "Website ca nhan co can SEO khong?",
          answer: "Co. SEO giup khach hang tim thay ban.",
          displayOrder: 10,
          visibility: "visible",
          updatedByUserId: "user-1",
        }),
        expect.objectContaining({ pageSlug: "home" }),
        expect.objectContaining({ pageSlug: "lien-he" }),
      ]),
    );
    expect(deleted).toEqual(["delete"]);
    expect(revisions[0]).toMatchObject({
      entityType: "faq",
      entityLabel: "Website ca nhan co can SEO khong?",
      changeType: "draft_saved",
      actorUserId: "user-1",
    });
    expect(revisions[0]?.newSnapshot).toMatchObject({
      pageSlugs: ["home", "lien-he"],
    });
  });

  test("blocks publish when required content or page placement is missing", async () => {
    const { dbClient, inserted } = createMutationMock([
      [
        getFaqDraftJoinRow({
          question: "",
          answer: "",
          pageSlug: null,
        }),
      ],
    ]);

    const result = await publishFaq(
      { id: "faq-seo" },
      { actorUserId: "user-1", dbClient },
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors).toMatchObject({
      question: expect.any(String),
      answer: expect.any(String),
      pageSlugs: expect.any(String),
    });
    expect(inserted).toEqual([]);
  });

  test("publishes visible FAQ snapshots and placement rows", async () => {
    const { dbClient, inserted, updated, deleted } = createMutationMock([
      [
        getFaqDraftJoinRow({ pageSlug: "home" }),
        getFaqDraftJoinRow({ pageSlug: "lien-he" }),
      ],
      [],
    ]);
    const revisions: RecordRevisionInput[] = [];

    const result = await publishFaq(
      { id: "faq-seo" },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T02:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );
    const flatInserted = flattenInserted(inserted);

    expect(result.success).toBe(true);
    expect(flatInserted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "faq-seo",
          question: "Website ca nhan co can SEO khong?",
          visibility: "visible",
          displayOrder: 20,
          publishedByUserId: "user-1",
        }),
        expect.objectContaining({ faqId: "faq-seo", pageSlug: "home" }),
        expect.objectContaining({ faqId: "faq-seo", pageSlug: "lien-he" }),
      ]),
    );
    expect(updated[0]).toMatchObject({
      publishedByUserId: "user-1",
      updatedByUserId: "user-1",
    });
    expect(deleted).toEqual(["delete"]);
    expect(revisions[0]).toMatchObject({
      entityType: "faq",
      entityId: "faq-seo",
      changeType: "published",
    });
    expect(revisions[0]?.newSnapshot).toMatchObject({
      pageSlugs: ["home", "lien-he"],
    });
  });

  test("marks previous page snapshots when publishing a placement removal", async () => {
    const { dbClient, inserted } = createMutationMock([
      [getFaqDraftJoinRow({ pageSlug: "lien-he" })],
      [getPublishedFaqJoinRow({ pageSlug: "home" })],
    ]);

    const result = await publishFaq(
      { id: "faq-seo" },
      {
        actorUserId: "user-1",
        dbClient,
        now: new Date("2026-06-25T02:30:00.000Z"),
        recordRevisionFn: async () => {},
      },
    );
    const flatInserted = flattenInserted(inserted);

    expect(result.success).toBe(true);
    expect(flatInserted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          pageSlug: "home",
          publishedByUserId: "user-1",
        }),
        expect.objectContaining({
          pageSlug: "lien-he",
          publishedByUserId: "user-1",
        }),
      ]),
    );
  });

  test("hides FAQs from published snapshots while keeping admin draft manageable", async () => {
    const { dbClient, updated } = createMutationMock(
      [
        [getFaqDraftJoinRow()],
        [getPublishedFaqJoinRow()],
      ],
      [[{ id: "faq-seo" }], [{ id: "faq-seo" }]],
    );
    const revisions: RecordRevisionInput[] = [];

    const result = await hideFaq(
      { id: "faq-seo" },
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
      visibility: "hidden",
      updatedByUserId: "user-1",
    });
    expect(updated[1]).toMatchObject({
      visibility: "hidden",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "faq",
      entityId: "faq-seo",
      changeType: "hidden",
    });
  });
});

test.describe("published FAQ public helper", () => {
  test("returns fallback source before the first page snapshot", async () => {
    const result = await getPublishedFaqsForPage("home", {
      dbClient: createQueuedSelectMock([[], []]) as never,
    });

    expect(result).toEqual({ source: "fallback", items: [] });
  });

  test("keeps published source when the last placement was removed after a page snapshot", async () => {
    const result = await getPublishedFaqsForPage("home", {
      dbClient: createQueuedSelectMock([[], [{ pageSlug: "home" }]]) as never,
    });

    expect(result).toEqual({ source: "published", items: [] });
  });

  test("returns visible FAQs for the requested page only and hides internal ids", async () => {
    const result = await getPublishedFaqsForPage("home", {
      dbClient: createQueuedSelectMock([
        [
          getPublishedFaqJoinRow({
            id: "faq-visible-home",
            question: "Visible home",
            displayOrder: 2,
            pageSlug: "home",
          }),
          getPublishedFaqJoinRow({
            id: "faq-hidden-home",
            question: "Hidden home",
            visibility: "hidden",
            displayOrder: 1,
            pageSlug: "home",
          }),
          getPublishedFaqJoinRow({
            id: "faq-visible-solution",
            question: "Visible solution",
            pageSlug: "giai-phap",
          }),
        ],
      ]) as never,
    });

    expect(result.source).toBe("published");
    expect(result.items).toEqual([
      {
        question: "Visible home",
        answer: "Co. SEO giup khach hang tim thay ban tu cac truy van co y dinh.",
      },
    ]);
    expect(result.items[0]).not.toHaveProperty("id");
  });

  test("uses published source with empty items when a page snapshot only has hidden FAQs", async () => {
    const result = await getPublishedFaqsForPage("home", {
      dbClient: createQueuedSelectMock([
        [
          getPublishedFaqJoinRow({
            id: "faq-hidden-home",
            question: "Hidden home",
            visibility: "hidden",
            pageSlug: "home",
          }),
        ],
      ]) as never,
    });

    expect(result).toEqual({ source: "published", items: [] });
  });
});
