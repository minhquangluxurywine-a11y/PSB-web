import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type APIRequestContext } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { getPublishedFreeResources } from "../../src/server/free-resources/public";
import {
  hideFreeResource,
  publishFreeResource,
  saveFreeResourceDraft,
} from "../../src/server/free-resources/service";
import {
  FREE_RESOURCE_LEAD_FORM_SCHEMA,
  saveFreeResourceDraftSchema,
} from "../../src/server/free-resources/schemas";
import type {
  FreeResourceDraftRow,
  PublishedFreeResourceRow,
} from "../../src/server/free-resources/free-resources.types";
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

function expectActionGuardBeforeServiceCall(
  actionsSource: string,
  actionName: string,
  serviceCall: string,
) {
  const actionStart = actionsSource.indexOf(`${actionName}: defineAction`);

  expect(actionStart).toBeGreaterThanOrEqual(0);

  const actionSource = actionsSource.slice(actionStart);
  const guardIndex = actionSource.indexOf("requireFreeResourcesAction(");
  const serviceIndex = actionSource.indexOf(`return ${serviceCall}(`);

  expect(guardIndex).toBeGreaterThanOrEqual(0);
  expect(serviceIndex).toBeGreaterThan(guardIndex);
}

async function expectDirectActionDenied(
  request: APIRequestContext,
  actionName: string,
  form: Record<string, string>,
) {
  const response = await request.post(`/_actions/freeResources.${actionName}`, {
    form,
  });
  const body = await response.text();

  expect([401, 403], `${actionName}: ${body}`).toContain(response.status());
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
            onConflictDoUpdate: () => Promise.resolve(),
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

function getFreeResourceDraftRow(
  overrides: Partial<FreeResourceDraftRow> = {},
): FreeResourceDraftRow {
  return {
    id: "resource-seo",
    name: "SEO checklist",
    description: "Checklist audit website co ban.",
    fileRef: "/assets/media/seo-checklist.pdf",
    visibility: "visible",
    leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
    leadFormTitle: "Nhan checklist SEO",
    leadFormDescription: "Dien thong tin de nhan checklist.",
    leadFormSubmitLabel: "Nhan link tai",
    leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    ...overrides,
  };
}

function getPublishedFreeResourceRow(
  overrides: Partial<PublishedFreeResourceRow> = {},
): PublishedFreeResourceRow {
  return {
    id: "resource-seo",
    name: "SEO checklist",
    description: "Checklist audit website co ban.",
    fileRef: "/assets/media/seo-checklist.pdf",
    visibility: "visible",
    leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
    leadFormTitle: "Nhan checklist SEO",
    leadFormDescription: "Dien thong tin de nhan checklist.",
    leadFormSubmitLabel: "Nhan link tai",
    leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
    publishedByUserId: "user-1",
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    publishedAt: new Date("2026-06-25T01:00:00.000Z"),
    ...overrides,
  };
}

test.describe("free resource source contracts", () => {
  test("defines schema, migration, actions, route, public helper and revisions", () => {
    const schema = readProjectFile("src/db/schema/free-resources.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/free-resources.ts");
    const publicLeadActions = readProjectFile("src/actions/free-resource-leads.ts");
    const permissions = readProjectFile("src/server/auth/permissions.ts");
    const revisionTypes = readProjectFile("src/server/revisions/revisions.types.ts");
    const adminPage = readProjectFile("src/pages/admin/free-resources/index.astro");
    const form = readProjectFile(
      "src/components/admin/free-resources/FreeResourceForm.astro",
    );
    const list = readProjectFile(
      "src/components/admin/free-resources/FreeResourceList.astro",
    );
    const publishPanel = readProjectFile(
      "src/components/admin/free-resources/FreeResourcePublishPanel.astro",
    );
    const publicHelper = readProjectFile("src/server/free-resources/public.ts");
    const publicKnowledgePage = readProjectFile("src/pages/kien-thuc.astro");
    const publicLeadForm = readProjectFile("src/components/FreeResourceLeadForm.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("free_resources"');
    expect(schema).toContain('pgTable("published_free_resources"');
    expect(schema).toContain("free_resources_visibility_check");
    expect(schema).toContain("published_free_resources_visibility_check");
    expect(schema).toContain('fileRef: text("file_ref")');
    expect(schema).toContain('leadFormSchema: text("lead_form_schema")');
    expect(schema).toContain('leadFormTitle: text("lead_form_title")');
    expect(schema).toContain('leadFormSubmitLabel: text("lead_form_submit_label")');
    expect(schema).toContain('leadFormPrivacyNote: text("lead_form_privacy_note")');
    expect(schemaIndex).toContain('export * from "./free-resources"');
    expect(actionsIndex).toContain("freeResources");
    expect(actionsIndex).toContain("freeResourceLeads");
    expect(actionsSource).toContain("saveFreeResourceDraft");
    expect(actionsSource).toContain("publishFreeResource");
    expect(actionsSource).toContain("hideFreeResource");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(publicLeadActions).toContain("submitFreeResourceLead");
    expect(publicLeadActions).toContain("freeResourceLeadSubmissionSchema");
    expect(publicLeadActions).not.toContain("CONTENT_ADMIN_ROLES");
    expect(publicLeadActions).not.toContain("LEAD_ADMIN_ROLES");
    expect(permissions).toContain("/admin/free-resources");
    expect(permissions).toContain("Tài liệu miễn phí");
    expect(revisionTypes).toContain('"free_resource"');
    expect(adminPage).toContain("getFreeResourceAdminList");
    expect(adminPage).toContain("leadFormSchema");
    expect(adminPage).toContain("FreeResourceForm");
    expect(adminPage).toContain("FreeResourceList");
    expect(form).toContain("data-free-resource-draft-form");
    expect(form).toContain("fileRef");
    expect(form).toContain("leadFormSchema");
    expect(form).toContain(FREE_RESOURCE_LEAD_FORM_SCHEMA);
    expect(form).toContain("fullName");
    expect(form).toContain("phone");
    expect(form).toContain("PDF");
    expect(form).toContain("20MB");
    expect(list).toContain("AdminEmptyState");
    expect(publishPanel).toContain("hideFreeResource");
    expect(publicHelper).toContain("getPublishedFreeResources");
    expect(publicHelper).toContain("getPublishedFreeResourceLeadTarget");
    expect(publicHelper).toContain("publishedFreeResources");
    expect(publicHelper).toContain("visibility");
    expect(publicHelper).not.toContain("@data/content");
    expect(publicKnowledgePage).toContain("getPublishedFreeResources");
    expect(publicKnowledgePage).toContain("FreeResourceLeadForm");
    expect(publicKnowledgePage).toContain("publishedFreeResources.length > 0");
    expect(publicKnowledgePage).toContain("publishedFreeResources.map");
    expect(publicKnowledgePage).not.toContain("href={item.fileRef}");
    expect(publicKnowledgePage).not.toContain('name="fileRef"');
    expect(publicKnowledgePage).not.toContain("freeResources.map");
    expect(publicLeadForm).toContain("actions.freeResourceLeads.submitFreeResourceLead");
    expect(publicLeadForm).toContain('name="resourceId"');
    expect(publicLeadForm).toContain('name="fullName"');
    expect(publicLeadForm).toContain('name="phone"');
    expect(publicLeadForm).toContain('type="email"');
    expect(publicLeadForm).not.toContain('name="fileRef"');
    expect(migrations).toContain('CREATE TABLE "free_resources"');
    expect(migrations).toContain('CREATE TABLE "published_free_resources"');
    expect(migrations).toContain("lead_form_schema");
    expect(migrations).toContain("lead_form_submit_label");
  });

  test("keeps Free Resource management scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/free-resources")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/free-resources")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/free-resources")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/free-resources/resource-a")).toBe(
      false,
    );
  });

  test("denies unauthorized direct action posts before service calls", async ({
    request,
  }) => {
    const actionsSource = readProjectFile("src/actions/free-resources.ts");

    expectActionGuardBeforeServiceCall(
      actionsSource,
      "saveFreeResourceDraft",
      "saveFreeResourceDraft",
    );
    expectActionGuardBeforeServiceCall(
      actionsSource,
      "publishFreeResource",
      "publishFreeResource",
    );
    expectActionGuardBeforeServiceCall(
      actionsSource,
      "hideFreeResource",
      "hideFreeResource",
    );

    await expectDirectActionDenied(request, "saveFreeResourceDraft", {
      name: "Unauthorized resource",
      description: "Direct action must be denied.",
      fileRef: "/assets/media/seo-checklist.pdf",
      visibility: "visible",
    });
    await expectDirectActionDenied(request, "publishFreeResource", {
      id: "resource-seo",
    });
    await expectDirectActionDenied(request, "hideFreeResource", {
      id: "resource-seo",
    });
  });
});

test.describe("free resource schemas and services", () => {
  test("rejects unsupported downloadable files and accepts PDF references", () => {
    const bad = saveFreeResourceDraftSchema.safeParse({
      name: "Bad resource",
      description: "Bad file",
      fileRef: "/assets/media/resource.exe",
      visibility: "visible",
    });
    const unsafe = saveFreeResourceDraftSchema.safeParse({
      name: "Unsafe resource",
      description: "Unsafe file",
      fileRef: "javascript:alert(1).pdf",
      visibility: "visible",
    });
    const externalMedia = saveFreeResourceDraftSchema.safeParse({
      name: "External image",
      description: "External media is not a downloadable PDF.",
      fileRef: "https://cdn.example.com/resource.png",
      visibility: "visible",
    });
    const overlong = saveFreeResourceDraftSchema.safeParse({
      name: "Long resource",
      description: "Long file ref.",
      fileRef: `https://cdn.example.com/${"a".repeat(2048)}.pdf`,
      visibility: "visible",
    });
    const valid = saveFreeResourceDraftSchema.safeParse({
      name: "SEO checklist",
      description: "Tai lieu PDF.",
      fileRef: "/assets/media/seo-checklist.pdf",
      visibility: "visible",
      leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
      leadFormTitle: "Nhan tai lieu SEO",
      leadFormDescription: "Dien thong tin de nhan link tai.",
      leadFormSubmitLabel: "Nhan link tai",
      leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
    });
    const invalidConfig = saveFreeResourceDraftSchema.safeParse({
      name: "SEO checklist",
      description: "Tai lieu PDF.",
      fileRef: "/assets/media/seo-checklist.pdf",
      visibility: "visible",
      leadFormSchema: "custom-form-builder",
      leadFormTitle: "Nhan tai lieu SEO",
      leadFormDescription: "Dien thong tin de nhan link tai.",
      leadFormSubmitLabel: "Nhan link tai",
      leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
    });

    expect(bad.success).toBe(false);
    expect(unsafe.success).toBe(false);
    expect(externalMedia.success).toBe(false);
    expect(overlong.success).toBe(false);
    expect(
      bad.error?.issues.map((issue) => issue.message).join(" "),
    ).toContain("PDF");
    expect(
      externalMedia.error?.issues.map((issue) => issue.message).join(" "),
    ).toContain("20MB");
    expect(
      overlong.error?.issues.map((issue) => issue.message).join(" "),
    ).toContain("20MB");
    expect(valid.success).toBe(true);
    expect(invalidConfig.success).toBe(false);
  });

  test("saves draft values, generates server ids and records a draft revision", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveFreeResourceDraft(
      {
        name: " SEO checklist ",
        description: " Checklist audit website co ban. ",
        fileRef: "/assets/media/seo-checklist.pdf",
        visibility: "visible",
        leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
        leadFormTitle: "Nhan checklist SEO",
        leadFormDescription: "Dien thong tin de nhan checklist.",
        leadFormSubmitLabel: "Nhan link tai",
        leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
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
      name: "SEO checklist",
      description: "Checklist audit website co ban.",
      fileRef: "/assets/media/seo-checklist.pdf",
      visibility: "visible",
      leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
      leadFormTitle: "Nhan checklist SEO",
      leadFormSubmitLabel: "Nhan link tai",
      updatedByUserId: "user-1",
    });
    expect(inserted[0]?.id).toEqual(expect.any(String));
    expect(revisions[0]).toMatchObject({
      entityType: "free_resource",
      entityLabel: "SEO checklist",
      changeType: "draft_saved",
      actorUserId: "user-1",
    });
  });

  test("keeps publishedAt in draft revisions for edited published resources", async () => {
    const publishedAt = new Date("2026-06-25T01:00:00.000Z");
    const draft = getFreeResourceDraftRow({ publishedAt });
    const { dbClient } = createMutationMock([[draft]]);
    const revisions: RecordRevisionInput[] = [];

    const result = await saveFreeResourceDraft(
      {
        id: draft.id,
        name: "SEO checklist updated",
        description: "Updated checklist audit website co ban.",
        fileRef: "/assets/media/seo-checklist-updated.pdf",
        visibility: "visible",
        leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
        leadFormTitle: "Nhan checklist SEO moi",
        leadFormDescription: "Dien thong tin de nhan checklist moi.",
        leadFormSubmitLabel: "Nhan link tai",
        leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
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
    expect(revisions[0]?.newSnapshot).toMatchObject({
      publishedAt: publishedAt.toISOString(),
    });
  });

  test("rejects client-supplied ids when creating a missing resource", async () => {
    const { dbClient, inserted } = createMutationMock([[]]);

    const result = await saveFreeResourceDraft(
      {
        id: "client-picked-id",
        name: "Injected resource",
        description: "Injected",
        fileRef: "/assets/media/injected.pdf",
        visibility: "visible",
        leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
        leadFormTitle: "Injected form",
        leadFormDescription: "",
        leadFormSubmitLabel: "Nhan link tai",
        leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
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

  test("blocks publish for missing required fields and invalid file references", async () => {
    const { dbClient, inserted } = createMutationMock([
      [
        getFreeResourceDraftRow({
          name: "",
          description: "",
          fileRef: "/assets/media/resource.exe",
        }),
      ],
    ]);

    const result = await publishFreeResource(
      { id: "resource-seo" },
      { actorUserId: "user-1", dbClient },
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors).toMatchObject({
      name: expect.any(String),
      description: expect.any(String),
      fileRef: expect.any(String),
    });
    expect(inserted).toEqual([]);
  });

  test("blocks publish when required lead form configuration is missing", async () => {
    const { dbClient, inserted } = createMutationMock([
      [
        getFreeResourceDraftRow({
          leadFormSchema: "",
          leadFormTitle: "",
          leadFormSubmitLabel: "",
          leadFormPrivacyNote: "",
        }),
      ],
    ]);

    const result = await publishFreeResource(
      { id: "resource-seo" },
      { actorUserId: "user-1", dbClient },
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors).toMatchObject({
      leadFormSchema: expect.any(String),
      leadFormTitle: expect.any(String),
      leadFormSubmitLabel: expect.any(String),
      leadFormPrivacyNote: expect.any(String),
    });
    expect(result.blockers?.map((blocker) => blocker.targetId)).toEqual(
      expect.arrayContaining([
        "#free-resource-resource-seo-leadFormSchema",
        "#free-resource-resource-seo-leadFormTitle",
      ]),
    );
    expect(inserted).toEqual([]);
  });

  test("publishes a visible resource snapshot and records a revision", async () => {
    const draft = getFreeResourceDraftRow({
      publishedAt: new Date("2026-06-25T01:00:00.000Z"),
    });
    const { dbClient, inserted, updated } = createMutationMock([[draft], []]);
    const revisions: RecordRevisionInput[] = [];

    const result = await publishFreeResource(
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
      id: "resource-seo",
      name: "SEO checklist",
      fileRef: "/assets/media/seo-checklist.pdf",
      visibility: "visible",
      leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
      leadFormTitle: "Nhan checklist SEO",
      leadFormSubmitLabel: "Nhan link tai",
      publishedByUserId: "user-1",
    });
    expect(updated[0]).toMatchObject({
      publishedByUserId: "user-1",
      updatedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "free_resource",
      entityId: "resource-seo",
      changeType: "published",
      previousSnapshot: null,
    });
    expect(revisions[0]?.newSnapshot).toMatchObject({
      leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
      leadFormTitle: "Nhan checklist SEO",
    });
  });

  test("hides resources from public snapshots while keeping them manageable", async () => {
    const draft = getFreeResourceDraftRow();
    const published = getPublishedFreeResourceRow();
    const { dbClient, updated } = createMutationMock(
      [[draft], [published]],
      [[{ id: draft.id }], [{ id: draft.id }]],
    );
    const revisions: RecordRevisionInput[] = [];

    const result = await hideFreeResource(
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
      visibility: "hidden",
      updatedByUserId: "user-1",
    });
    expect(updated[1]).toMatchObject({
      visibility: "hidden",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "free_resource",
      entityId: draft.id,
      changeType: "hidden",
    });
    expect(revisions[0]?.newSnapshot).toMatchObject({
      publishedAt: "2026-06-25T01:00:00.000Z",
    });
  });
});

test.describe("published free resources public helper", () => {
  test("returns an empty list before the first publish", async () => {
    const result = await getPublishedFreeResources({
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(result.items).toEqual([]);
  });

  test("returns visible published resources and filters draft, hidden or archived snapshots", async () => {
    const result = await getPublishedFreeResources({
      dbClient: createQueuedSelectMock([
        [
          getPublishedFreeResourceRow({
            id: "resource-visible",
            name: "Visible resource",
            visibility: "visible",
          }),
          getPublishedFreeResourceRow({
            id: "resource-draft",
            name: "Draft resource",
            visibility: "draft",
          }),
          getPublishedFreeResourceRow({
            id: "resource-hidden",
            name: "Hidden resource",
            visibility: "hidden",
          }),
          getPublishedFreeResourceRow({
            id: "resource-archived",
            name: "Archived resource",
            visibility: "archived",
          }),
          getPublishedFreeResourceRow({
            id: "resource-unsafe",
            name: "Unsafe resource",
            fileRef: "javascript:alert(1).pdf",
            visibility: "visible",
          }),
        ],
      ]) as never,
    });

    expect(result.items.map((item) => item.name)).toEqual(["Visible resource"]);
  });
});
