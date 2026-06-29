import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import { mediaAssets } from "../../src/db/schema/media";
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
  getMediaUploadFileMetadata,
  getMediaReferenceMetadata,
  MEDIA_ASSET_STATUSES,
  mediaDeleteInputSchema,
  mediaLibraryFilterSchema,
  mediaMetadataInputSchema,
  mediaReferenceInputSchema,
  mediaUploadInputSchema,
} from "../../src/server/media/schemas";
import {
  getMediaStorageConfig,
  getStoredMediaPublicPath,
} from "../../src/server/media/storage";
import {
  getMediaPickerAssets,
  listMediaAssets,
  listRecentMediaAssets,
  toMediaAssetListItem,
} from "../../src/server/media/queries";
import {
  createMediaReference,
  deleteMediaAsset,
  updateMediaAssetMetadata,
  uploadMediaAsset,
} from "../../src/server/media/service";
import {
  containsMediaReference,
  summarizeMediaUsage,
} from "../../src/server/media/usage";

const mediaEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

let mediaReady = false;
let mediaSetupError: unknown;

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

function skipWhenMediaUnavailable() {
  test.skip(!mediaReady, "Database-backed media E2E environment is required");
}

function getValidMediaInput(runId = "baseline") {
  return {
    label: `Hero media ${runId}`,
    reference: `/assets/media/hero-${runId}.webp`,
    altText: `Hero image ${runId}`,
  };
}

type MediaReferenceTestInput = ReturnType<typeof getValidMediaInput>;

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

async function expectDirectMediaCreateDenied(
  browser: Browser,
  actionUrl: string,
  email: string,
  password: string,
  form: MediaReferenceTestInput = getValidMediaInput(randomUUID()),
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

test.describe("admin media model", () => {
  test("keeps Media route available to content roles only", () => {
    expect(canAccessAdminRoute("admin", "/admin/media")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/media")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/media")).toBe(false);
  });

  test("normalizes supported image and document references", () => {
    expect(
      mediaReferenceInputSchema.parse({
        label: "  Hero image  ",
        reference: " https://cdn.example.com/hero.JPG?version=2#main ",
        altText: "  Founder portrait  ",
      }),
    ).toEqual({
      label: "Hero image",
      reference: "https://cdn.example.com/hero.JPG?version=2#main",
      altText: "Founder portrait",
    });

    expect(getMediaReferenceMetadata("/assets/docs/profile.pdf")).toMatchObject({
      mediaKind: "document",
      extension: ".pdf",
    });

    expect(getMediaReferenceMetadata("/assets/brand/logo.svg?cache=1")).toMatchObject({
      mediaKind: "image",
      extension: ".svg",
    });

    expect(
      mediaReferenceInputSchema.parse({
        label: "No alt image",
        reference: "/assets/media/no-alt.webp",
      }),
    ).toEqual({
      label: "No alt image",
      reference: "/assets/media/no-alt.webp",
      altText: "",
    });
  });

  test("rejects unsafe, unsupported or overlong references", () => {
    for (const input of [
      { ...getValidMediaInput("gif"), reference: "/assets/media/hero.gif" },
      { ...getValidMediaInput("protocol-relative"), reference: "//cdn.example.com/hero.webp" },
      { ...getValidMediaInput("backslash-path"), reference: "/\\cdn.example.com/hero.webp" },
      { ...getValidMediaInput("backslash-url"), reference: "https://cdn.example.com\\hero.webp" },
      { ...getValidMediaInput("ftp"), reference: "ftp://cdn.example.com/hero.webp" },
      { ...getValidMediaInput("script"), reference: "javascript:alert(1)" },
      { ...getValidMediaInput("blob"), reference: "blob:https://example.com/123" },
      { ...getValidMediaInput("hash"), reference: "#hero" },
      { ...getValidMediaInput("malformed"), reference: "not-a-url" },
      { ...getValidMediaInput("too-long"), reference: `/assets/media/${"x".repeat(2049)}.webp` },
    ]) {
      expect(mediaReferenceInputSchema.safeParse(input).success).toBe(false);
    }
  });

  test("returns retryable result when persistence fails", async () => {
    const input = getValidMediaInput("retryable");
    const result = await createMediaReference(input, {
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

  test("media service writes normalized metadata and recent list maps display values", async () => {
    const input = getValidMediaInput("write-contract");
    let insertedValues: Record<string, unknown> | null = null;
    const revisions: unknown[] = [];

    expect(mediaAssets).toBeDefined();
    expect(typeof listRecentMediaAssets).toBe("function");

    const result = await createMediaReference(input, {
      actorUserId: "user-1",
      revisionRecorder: async (revision) => {
        revisions.push(revision);
      },
      dbClient: {
        insert: () => ({
          values: (values: Record<string, unknown>) => {
            insertedValues = values;

            return {
              returning: () =>
                Promise.resolve([
                  {
                    ...values,
                    createdAt: new Date("2026-06-21T00:00:00.000Z"),
                    updatedAt: new Date("2026-06-21T00:00:00.000Z"),
                  },
                ]),
            };
          },
        }),
      } as never,
    });

    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      label: input.label,
      reference: input.reference,
      mediaKind: "image",
      extension: ".webp",
      altText: input.altText,
      createdByUserId: "user-1",
      updatedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "media_asset",
      changeType: "created",
      previousSnapshot: null,
      newSnapshot: expect.objectContaining({
        label: input.label,
        reference: input.reference,
      }),
    });

    expect(
      toMediaAssetListItem({
        id: "asset-1",
        label: "Logo",
        reference: "/assets/media/logo.svg",
        mediaKind: "image",
        extension: ".svg",
        altText: null,
        updatedAt: new Date("2026-06-21T10:30:00.000Z"),
      }),
    ).toMatchObject({
      id: "asset-1",
      label: "Logo",
      reference: "/assets/media/logo.svg",
      mediaKind: "image",
      extension: ".svg",
      altText: "",
    });
  });

  test("validates upload files, metadata updates, library filters and delete confirmation", () => {
    const image = new File([new Uint8Array(128)], "Hero Image.WEBP", {
      type: "image/webp",
    });
    const document = new File([new Uint8Array(256)], "Profile.pdf", {
      type: "application/pdf",
    });
    const oversizedImage = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      "too-large.png",
      { type: "image/png" },
    );
    const oversizedDocument = new File(
      [new Uint8Array(20 * 1024 * 1024 + 1)],
      "too-large.pdf",
      { type: "application/pdf" },
    );

    expect(
      mediaUploadInputSchema.parse({
        label: "  Hero visual  ",
        altText: "  Hero alt  ",
        file: image,
      }),
    ).toMatchObject({
      label: "Hero visual",
      altText: "Hero alt",
      file: image,
    });
    expect(getMediaUploadFileMetadata(image)).toMatchObject({
      mediaKind: "image",
      extension: ".webp",
      mimeType: "image/webp",
      byteSize: 128,
      originalFileName: "Hero Image.WEBP",
    });
    expect(getMediaUploadFileMetadata(document)).toMatchObject({
      mediaKind: "document",
      extension: ".pdf",
      mimeType: "application/pdf",
      byteSize: 256,
    });

    for (const file of [
      new File([new Uint8Array(12)], "hero.gif", { type: "image/gif" }),
      new File([new Uint8Array(12)], "hero.jpg", { type: "application/pdf" }),
      oversizedImage,
      oversizedDocument,
    ]) {
      expect(
        mediaUploadInputSchema.safeParse({
          label: "Bad upload",
          file,
          altText: "Alt",
        }).success,
      ).toBe(false);
    }

    expect(
      mediaMetadataInputSchema.parse({
        id: "asset-1",
        label: "  Logo  ",
        altText: "  Brand logo  ",
      }),
    ).toEqual({
      id: "asset-1",
      label: "Logo",
      altText: "Brand logo",
    });
    expect(
      mediaLibraryFilterSchema.parse({
        search: "  hero  ",
        mediaKind: "image",
        extension: ".webp",
        page: "2",
      }),
    ).toEqual({
      search: "hero",
      mediaKind: "image",
      extension: ".webp",
      page: 2,
    });
    expect(
      mediaDeleteInputSchema.parse({
        id: "asset-1",
        confirmation: "Logo asset-1",
      }),
    ).toEqual({
      id: "asset-1",
      confirmation: "Logo asset-1",
    });
  });

  test("media queries expose full library search/filter/pagination and picker contracts", () => {
    const queries = readProjectFile("src/server/media/queries.ts");

    expect(typeof listMediaAssets).toBe("function");
    expect(typeof getMediaPickerAssets).toBe("function");
    expect(queries).toContain("DEFAULT_MEDIA_PAGE_SIZE = 25");
    expect(queries).toContain("currentPage");
    expect(queries).toContain("ilike(mediaAssets.label");
    expect(queries).toContain("ilike(mediaAssets.fileName");
    expect(queries).toContain("ilike(mediaAssets.reference");
    expect(queries).toContain("ilike(mediaAssets.altText");
    expect(queries).toContain("eq(mediaAssets.mediaKind");
    expect(queries).toContain("eq(mediaAssets.extension");
    expect(queries).toContain("desc(mediaAssets.updatedAt)");
    expect(queries).toContain("asc(mediaAssets.id)");
    expect(queries).toContain("count()");
  });

  test("media mutations are audited and transaction-aware", () => {
    const serviceSource = readProjectFile("src/server/media/service.ts");

    expect(serviceSource).toContain("runMediaDbMutation");
    expect(serviceSource).toContain("database.transaction");
    expect(serviceSource).toContain("recordMediaRevision");
    expect(serviceSource).toContain("createMediaReference");
    expect(serviceSource).toContain('changeType: "created"');
    expect(serviceSource).toContain("deletedAt: now");
    expect(serviceSource).toContain('status: "deleted"');
    expect(serviceSource).toContain('eq(mediaAssets.status, "active")');
  });

  test("media services upload, edit metadata, block referenced delete and delete unreferenced assets safely", async () => {
    const now = new Date("2026-06-27T07:00:00.000Z");
    const file = new File([new Uint8Array(32)], "Hero Image.WEBP", {
      type: "image/webp",
    });
    const savedFiles: Record<string, unknown>[] = [];
    const deletedStorageKeys: string[] = [];
    const revisions: unknown[] = [];
    let insertedValues: Record<string, unknown> | null = null;
    let updatedValues: Record<string, unknown> | null = null;
    let deleteMutationCalled = false;
    const previousAsset = {
      id: "asset-1",
      label: "Old hero",
      reference: "/assets/uploads/old.webp",
      publicPath: "/assets/uploads/old.webp",
      storageKey: "media/old.webp",
      mediaKind: "image",
      extension: ".webp",
      altText: "Old",
      fileName: "old.webp",
      mimeType: "image/webp",
      byteSize: 32,
      originalFileName: "old.webp",
      status: "active",
      updatedAt: now,
      createdAt: now,
    };

    const storageAdapter = {
      saveFile: async (uploadedFile: File, metadata: Record<string, unknown>) => {
        savedFiles.push({ fileName: uploadedFile.name, metadata });

        return {
          fileName: "asset-1-hero-image.webp",
          storageKey: "media/asset-1-hero-image.webp",
          publicPath: "/assets/uploads/asset-1-hero-image.webp",
        };
      },
      deleteFile: async (storageKey: string) => {
        deletedStorageKeys.push(storageKey);
      },
    };

    const uploadResult = await uploadMediaAsset(
      { label: "Hero visual", altText: "Hero alt", file },
      {
        actorUserId: "user-1",
        now,
        storageAdapter,
        revisionRecorder: async (input) => {
          revisions.push(input);
        },
        dbClient: {
          insert: () => ({
            values: (values: Record<string, unknown>) => {
              insertedValues = values;

              return {
                returning: () =>
                  Promise.resolve([
                    {
                      ...values,
                      createdAt: now,
                      updatedAt: now,
                    },
                  ]),
              };
            },
          }),
        } as never,
      },
    );

    expect(uploadResult.success).toBe(true);
    expect(savedFiles[0]).toMatchObject({ fileName: "Hero Image.WEBP" });
    expect(insertedValues).toMatchObject({
      label: "Hero visual",
      reference: "/assets/uploads/asset-1-hero-image.webp",
      publicPath: "/assets/uploads/asset-1-hero-image.webp",
      mediaKind: "image",
      extension: ".webp",
      mimeType: "image/webp",
      byteSize: 32,
      originalFileName: "Hero Image.WEBP",
      createdByUserId: "user-1",
      updatedByUserId: "user-1",
    });
    expect(revisions[0]).toMatchObject({
      entityType: "media_asset",
      changeType: "created",
      actorUserId: "user-1",
      previousSnapshot: null,
    });

    const updateResult = await updateMediaAssetMetadata(
      { id: "asset-1", label: "New hero", altText: "" },
      {
        actorUserId: "user-2",
        now,
        revisionRecorder: async (input) => {
          revisions.push(input);
        },
        dbClient: {
          select: () => ({
            from: () => ({
              where: () => ({
                limit: () => Promise.resolve([previousAsset]),
              }),
            }),
          }),
          update: () => ({
            set: (values: Record<string, unknown>) => {
              updatedValues = values;

              return {
                where: () => ({
                  returning: () =>
                    Promise.resolve([
                      {
                        ...previousAsset,
                        ...values,
                      },
                    ]),
                }),
              };
            },
          }),
        } as never,
      },
    );

    expect(updateResult.success).toBe(true);
    expect(updatedValues).toMatchObject({
      label: "New hero",
      altText: null,
      updatedByUserId: "user-2",
      updatedAt: now,
    });
    expect(revisions[1]).toMatchObject({
      entityType: "media_asset",
      changeType: "updated",
      previousSnapshot: expect.objectContaining({ label: "Old hero" }),
      newSnapshot: expect.objectContaining({ label: "New hero" }),
    });

    const blockedDelete = await deleteMediaAsset(
      { id: "asset-1", confirmation: "Old hero asset-1" },
      {
        actorUserId: "user-3",
        dbClient: {
          select: () => ({
            from: () => ({
              where: () => ({
                limit: () => Promise.resolve([previousAsset]),
              }),
            }),
          }),
          update: () => {
            deleteMutationCalled = true;
            throw new Error("delete should not run while asset is referenced");
          },
        } as never,
        usageChecker: async () => [
          {
            source: "published",
            entityType: "page_content",
            entityId: "home",
            entityLabel: "Trang chu hero",
            fieldLabel: "Hero media",
          },
        ],
      },
    );

    expect(blockedDelete).toMatchObject({
      success: false,
      blockedByUsage: true,
      usageLocations: [
        expect.objectContaining({
          entityType: "page_content",
          entityLabel: "Trang chu hero",
        }),
      ],
    });
    expect(deleteMutationCalled).toBe(false);

    const deleteResult = await deleteMediaAsset(
      { id: "asset-1", confirmation: "Old hero asset-1" },
      {
        actorUserId: "user-3",
        now,
        storageAdapter,
        usageChecker: async () => [],
        revisionRecorder: async (input) => {
          revisions.push(input);
        },
        dbClient: {
          select: () => ({
            from: () => ({
              where: () => ({
                limit: () => Promise.resolve([previousAsset]),
              }),
            }),
          }),
          update: () => ({
            set: (values: Record<string, unknown>) => ({
              where: () => ({
                returning: () =>
                  Promise.resolve([
                    {
                      ...previousAsset,
                      ...values,
                    },
                  ]),
              }),
            }),
          }),
        } as never,
      },
    );

    expect(deleteResult.success).toBe(true);
    expect(deletedStorageKeys).toContain("media/old.webp");
    expect(revisions[2]).toMatchObject({
      entityType: "media_asset",
      changeType: "archived",
      previousSnapshot: expect.objectContaining({ id: "asset-1" }),
      newSnapshot: expect.objectContaining({
        status: "deleted",
        deletedAt: now.toISOString(),
      }),
    });
  });

  test("usage helper finds exact references in structured published content and summarizes blockers", () => {
    expect(
      containsMediaReference(
        {
          hero: { mediaRef: "/assets/uploads/hero.webp" },
          gallery: [{ reference: "/assets/uploads/other.webp" }],
        },
        ["/assets/uploads/hero.webp"],
      ),
    ).toBe(true);
    expect(
      containsMediaReference(
        {
          title: "A prose mention of /assets/uploads/hero.webp should not block delete",
        },
        ["/assets/uploads/hero.webp"],
      ),
    ).toBe(false);
    expect(
      summarizeMediaUsage([
        {
          source: "published",
          entityType: "knowledge_article",
          entityId: "article-1",
          entityLabel: "Bai viet A",
          fieldLabel: "Featured image",
        },
        {
          source: "draft",
          entityType: "team_member",
          entityId: "team-1",
          entityLabel: "Thanh vien A",
          fieldLabel: "Image reference",
        },
      ]),
    ).toMatchObject({
      hasPublishedUsage: true,
      hasDraftUsage: true,
      deleteBlocked: true,
      publishedLabels: ["Knowledge Article: Bai viet A - Featured image"],
    });
  });
});

test.describe("admin media UX contract", () => {
  test("uses media action namespace, full library components and upload/delete forms", () => {
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const mediaAction = readProjectFile("src/actions/media.ts");
    const mediaPage = readProjectFile("src/pages/admin/media.astro");
    const mediaUploadForm = readProjectFile("src/components/admin/media/MediaUploadForm.astro");
    const mediaFilters = readProjectFile("src/components/admin/media/MediaLibraryFilters.astro");
    const mediaTable = readProjectFile("src/components/admin/media/MediaAssetTable.astro");
    const mediaMetadataForm = readProjectFile("src/components/admin/media/MediaAssetMetadataForm.astro");
    const mediaDeletePanel = readProjectFile("src/components/admin/media/MediaDeletePanel.astro");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const mediaSchema = readProjectFile("src/db/schema/media.ts");
    const settingsSchema = readProjectFile("src/server/settings/schemas.ts");

    expect(actionsIndex).toContain("media");
    expect(mediaAction).toContain("createMediaReference");
    expect(mediaAction).toContain("uploadMediaAsset");
    expect(mediaAction).toContain("updateMediaAssetMetadata");
    expect(mediaAction).toContain("deleteMediaAsset");
    expect(mediaAction).toContain("CONTENT_ADMIN_ROLES");
    expect(mediaPage).toContain("listMediaAssets");
    expect(mediaPage).toContain("MediaUploadForm");
    expect(mediaPage).toContain("MediaLibraryFilters");
    expect(mediaPage).toContain("MediaAssetTable");
    expect(mediaPage).toContain("actions.media.createMediaReference");
    expect(mediaUploadForm).toContain('enctype="multipart/form-data"');
    expect(mediaUploadForm).toContain('type="file"');
    expect(mediaUploadForm).toContain('name="file"');
    expect(mediaUploadForm).toContain("admin-field-message-error");
    expect(mediaFilters).toContain('name="search"');
    expect(mediaFilters).toContain('name="mediaKind"');
    expect(mediaFilters).toContain('name="extension"');
    expect(mediaFilters).toContain("resetHref");
    expect(mediaTable).toContain('item.reference.startsWith("/")');
    expect(mediaTable).toContain("MediaAssetMetadataForm");
    expect(mediaTable).toContain("result={updateResult}");
    expect(mediaTable).toContain("MediaDeletePanel");
    expect(mediaMetadataForm).toContain("fieldErrors");
    expect(mediaMetadataForm).toContain("formError");
    expect(mediaMetadataForm).toContain("targetedResult");
    expect(mediaMetadataForm).toContain("actions.media.updateMediaAssetMetadata");
    expect(mediaDeletePanel).toContain("actions.media.deleteMediaAsset");
    expect(mediaDeletePanel).toContain('name="confirmation"');
    expect(mediaPage).not.toContain("MVP-1");
    expect(schemaIndex).toContain("media");
    expect(mediaSchema).toContain('pgTable("media_assets"');
    expect(settingsSchema).toContain("@server/media/schemas");
  });

  test("picker is integrated into parent media fields while preserving manual inputs", () => {
    const picker = readProjectFile("src/components/admin/media/MediaPickerDialog.astro");
    const pageForm = readProjectFile("src/components/admin/pages/PageSeoHeroForm.astro");
    const knowledgeForm = readProjectFile("src/components/admin/knowledge/KnowledgeArticleForm.astro");
    const sampleForm = readProjectFile("src/components/admin/samples/SampleWebsiteForm.astro");
    const teamForm = readProjectFile("src/components/admin/team-timeline/TeamMemberForm.astro");
    const pagesRoute = readProjectFile("src/pages/admin/pages/[slug].astro");
    const knowledgeRoute = readProjectFile("src/pages/admin/knowledge/[id].astro");
    const samplesRoute = readProjectFile("src/pages/admin/samples/index.astro");
    const teamRoute = readProjectFile("src/pages/admin/team-timeline/index.astro");

    expect(picker).toContain("data-media-picker-dialog");
    expect(picker).toContain("data-media-picker-target");
    expect(picker).toContain("allowedMediaKinds");
    expect(picker).toContain("allowedExtensions");
    expect(picker).toContain("data-media-picker-search");
    expect(picker).toContain("data-media-picker-search-text");
    expect(picker).toContain("selectedReference");
    expect(picker).toContain("Escape");

    for (const source of [pageForm, knowledgeForm, sampleForm, teamForm]) {
      expect(source).toContain("MediaPickerDialog");
      expect(source).toContain("mediaPickerItems");
      expect(source).toMatch(/type="text"|type=\{field\.type \?\? "text"\}/);
    }

    expect(pageForm).toContain('targetFieldName="heroMediaRef"');
    expect(pageForm).toContain("HERO_IMAGE_MEDIA_EXTENSIONS");
    expect(knowledgeForm).toContain('targetFieldName="featuredImageRef"');
    expect(knowledgeForm).toContain("KNOWLEDGE_ARTICLE_IMAGE_MEDIA_EXTENSIONS");
    expect(sampleForm).toContain('targetFieldName={name as string}');
    expect(sampleForm).toContain("SAMPLE_IMAGE_MEDIA_EXTENSIONS");
    expect(teamForm).toContain('targetFieldName="imageRef"');

    for (const routeSource of [pagesRoute, knowledgeRoute, samplesRoute, teamRoute]) {
      expect(routeSource).toContain("getMediaPickerAssets");
      expect(routeSource).toContain("mediaPickerItems");
      expect(routeSource).toContain('mediaKind: "image"');
      expect(routeSource).toContain("limit: 100");
    }
  });

  test("revision history includes media_asset in content-safe audit filters", () => {
    const revisionTypes = readProjectFile("src/server/revisions/revisions.types.ts");
    const revisionsPage = readProjectFile("src/pages/admin/revisions.astro");
    const revisionsSpec = readProjectFile("tests/e2e/admin-revisions.spec.ts");

    expect(revisionTypes).toContain('"media_asset"');
    expect(revisionsPage).toContain('media_asset: "Media asset"');
    expect(revisionsPage).toContain("entityTypeLabels.media_asset");
    expect(revisionsSpec).toContain('"media_asset"');
  });

  test("media schema and migrations include media_assets metadata", () => {
    const mediaSchema = readProjectFile("src/db/schema/media.ts");
    const migrations = readDrizzleMigrations();

    expect(mediaSchema).toContain('pgTable("media_assets"');
    expect(mediaSchema).toContain("media_kind");
    expect(mediaSchema).toContain("media_assets_media_kind_check");
    expect(migrations).toContain('CREATE TABLE "media_assets"');

    for (const columnName of [
      "label",
      "reference",
      "media_kind",
      "extension",
      "alt_text",
      "file_name",
      "storage_key",
      "public_path",
      "mime_type",
      "byte_size",
      "original_file_name",
      "status",
      "deleted_at",
      "created_by_user_id",
      "updated_by_user_id",
      "created_at",
      "updated_at",
    ]) {
      expect(migrations).toContain(`"${columnName}"`);
    }

    expect(mediaSchema).toContain("media_assets_status_check");
    expect(mediaSchema).toContain("media_assets_media_kind_extension_idx");
    expect(mediaSchema).toContain("media_assets_status_updated_at_idx");
    expect(mediaSchema).toContain("media_assets_search_idx");
  });

  test("media storage config exposes local upload defaults without external SDKs", () => {
    expect(MEDIA_ASSET_STATUSES).toEqual(["active", "deleted"]);

    const config = getMediaStorageConfig({
      MEDIA_UPLOAD_DIR: "public/assets/uploads",
      MEDIA_PUBLIC_BASE_PATH: "/assets/uploads",
      MEDIA_MAX_IMAGE_BYTES: "5242880",
      MEDIA_MAX_DOCUMENT_BYTES: "20971520",
    });

    expect(config).toEqual({
      uploadDir: "public/assets/uploads",
      publicBasePath: "/assets/uploads",
      maxImageBytes: 5 * 1024 * 1024,
      maxDocumentBytes: 20 * 1024 * 1024,
    });

    expect(getStoredMediaPublicPath(config, "hero.webp")).toBe(
      "/assets/uploads/hero.webp",
    );
  });
});

test.describe("admin media by role", () => {
  test.beforeAll(async () => {
    if (mediaEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        mediaReady = true;
      } catch (error) {
        mediaSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed media E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(mediaEnvConfigured).toBe(true);
    expect(mediaSetupError).toBeUndefined();
    expect(mediaReady).toBe(true);
  });

  test("Admin and Editor can register media references and Sales is denied", async ({
    browser,
    page,
  }) => {
    skipWhenMediaUnavailable();

    const adminInput = getValidMediaInput(randomUUID());
    const editorInput = {
      ...getValidMediaInput(randomUUID()),
      reference: `https://cdn.example.com/${randomUUID()}.pdf`,
      altText: "",
    };
    const deniedSalesInput = getValidMediaInput(`sales-denied-${randomUUID()}`);

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/media");

    await expect(page.getByRole("heading", { name: "Media" })).toBeVisible();
    await expect(page.getByText("Tải media")).toBeVisible();
    await expect(page.locator('input[type="file"][name="file"]')).toBeVisible();
    await expect(page.locator("[data-media-library-filters]")).toBeVisible();
    const uploadActionPath = await page
      .locator("[data-media-upload-form]")
      .getAttribute("action");
    expect(uploadActionPath).toBeTruthy();
    const uploadActionUrl = new URL(uploadActionPath ?? "", page.url()).toString();
    await expect(page.locator("[data-media-library-table]").or(page.getByText("Chưa có media nào"))).toHaveCount(1);
    await page.getByText("Thêm reference thủ công").click();

    const actionPath = await page
      .locator("[data-media-reference-form]")
      .getAttribute("action");
    expect(actionPath).toBeTruthy();
    const actionUrl = new URL(actionPath ?? "", page.url()).toString();

    await page.getByLabel("Tên tham chiếu").fill(adminInput.label);
    await page.getByLabel("URL hoặc asset reference").fill(adminInput.reference);
    await page.getByLabel("Alt text").fill(adminInput.altText);
    await page.getByRole("button", { name: "Lưu media reference" }).click();

    await expect(page.getByText("Media reference đã được lưu.")).toBeVisible();
    await page.reload();
    await expect(page.getByText(adminInput.label)).toBeVisible();
    await expect(page.getByText(adminInput.reference)).toBeVisible();
    const adminMediaRow = page.locator("tr", { hasText: adminInput.label }).first();
    const mediaAssetId = await adminMediaRow.locator('input[name="id"]').first().inputValue();
    const updateActionPath = await adminMediaRow
      .locator("[data-media-metadata-form]")
      .getAttribute("action");
    const deleteActionPath = await adminMediaRow
      .locator("[data-media-delete-form]")
      .getAttribute("action");
    expect(updateActionPath).toBeTruthy();
    expect(deleteActionPath).toBeTruthy();
    const updateActionUrl = new URL(updateActionPath ?? "", page.url()).toString();
    const deleteActionUrl = new URL(deleteActionPath ?? "", page.url()).toString();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);
    await page.goto("/admin/media");
    await page.getByText("Thêm reference thủ công").click();
    await page.getByLabel("Tên tham chiếu").fill(editorInput.label);
    await page.getByLabel("URL hoặc asset reference").fill(editorInput.reference);
    await page.getByRole("button", { name: "Lưu media reference" }).click();

    await expect(page.getByText("Media reference đã được lưu.")).toBeVisible();
    await page.reload();
    await expect(page.getByText(editorInput.label)).toBeVisible();
    await expect(page.getByText(editorInput.reference)).toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/media");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByLabel("Tên tham chiếu")).toHaveCount(0);

    await expectDirectMediaCreateDenied(
      browser,
      actionUrl,
      TEST_SALES_EMAIL,
      TEST_SALES_PASSWORD,
      deniedSalesInput,
    );
    const deniedUpload = await page.request.post(uploadActionUrl, {
      multipart: {
        label: "Sales denied upload",
        altText: "Denied",
        file: {
          name: "sales-denied.webp",
          mimeType: "image/webp",
          buffer: Buffer.from([1, 2, 3, 4]),
        },
      },
    });
    const deniedUpdate = await page.request.post(updateActionUrl, {
      form: {
        id: mediaAssetId,
        label: "Sales denied update",
        altText: "Denied update",
      },
    });
    const deniedDelete = await page.request.post(deleteActionUrl, {
      form: {
        id: mediaAssetId,
        confirmation: `${adminInput.label} ${mediaAssetId}`,
      },
    });

    expect([401, 403]).toContain(deniedUpload.status());
    expect([401, 403]).toContain(deniedUpdate.status());
    expect([401, 403]).toContain(deniedDelete.status());

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/media");
    await expect(page.getByText(adminInput.label)).toBeVisible();
    await expect(page.getByText(editorInput.label)).toBeVisible();
    await expect(page.getByText(deniedSalesInput.label, { exact: true })).toHaveCount(0);
    await expect(page.getByText(deniedSalesInput.reference, { exact: true })).toHaveCount(0);
  });

  test("invalid media reference keeps attempted input", async ({ page }) => {
    skipWhenMediaUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/media");
    await page.getByText("Thêm reference thủ công").click();

    await page.getByLabel("Tên tham chiếu").fill("Invalid media");
    await page.getByLabel("URL hoặc asset reference").fill("//cdn.example.com/hero.gif");
    await page.getByLabel("Alt text").fill("Attempted alt");
    await page.getByRole("button", { name: "Lưu media reference" }).click();

    await expect(page.getByLabel("URL hoặc asset reference")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByText("Định dạng hỗ trợ")).toBeVisible();
    await expect(page.getByLabel("Tên tham chiếu")).toHaveValue("Invalid media");
    await expect(page.getByLabel("URL hoặc asset reference")).toHaveValue(
      "//cdn.example.com/hero.gif",
    );
    await expect(page.getByLabel("Alt text")).toHaveValue("Attempted alt");
  });
});
