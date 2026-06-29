import { mkdir, rm, writeFile } from "node:fs/promises";
import { basename, extname, isAbsolute, join, relative, resolve } from "node:path";

export interface MediaStorageConfig {
  uploadDir: string;
  publicBasePath: string;
  maxImageBytes: number;
  maxDocumentBytes: number;
}

export interface StoredMediaFile {
  fileName: string;
  storageKey: string;
  publicPath: string;
}

export interface MediaStorageAdapter {
  saveFile(file: File, metadata: { assetId: string; extension: string }): Promise<StoredMediaFile>;
  deleteFile(storageKey: string): Promise<void>;
}

type MediaStorageEnv = Partial<
  Record<
    | "MEDIA_UPLOAD_DIR"
    | "MEDIA_PUBLIC_BASE_PATH"
    | "MEDIA_MAX_IMAGE_BYTES"
    | "MEDIA_MAX_DOCUMENT_BYTES",
    string
  >
>;

const defaultMaxImageBytes = 5 * 1024 * 1024;
const defaultMaxDocumentBytes = 20 * 1024 * 1024;

function normalizePublicBasePath(value: string) {
  const trimmed = value.trim() || "/assets/uploads";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;

  return withLeadingSlash.replace(/\/+$/, "");
}

function parsePositiveInteger(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getMediaStorageConfig(
  env: MediaStorageEnv = process.env,
): MediaStorageConfig {
  return {
    uploadDir: env.MEDIA_UPLOAD_DIR?.trim() || "public/assets/uploads",
    publicBasePath: normalizePublicBasePath(
      env.MEDIA_PUBLIC_BASE_PATH ?? "/assets/uploads",
    ),
    maxImageBytes: parsePositiveInteger(
      env.MEDIA_MAX_IMAGE_BYTES,
      defaultMaxImageBytes,
    ),
    maxDocumentBytes: parsePositiveInteger(
      env.MEDIA_MAX_DOCUMENT_BYTES,
      defaultMaxDocumentBytes,
    ),
  };
}

export function getStoredMediaPublicPath(
  config: Pick<MediaStorageConfig, "publicBasePath">,
  fileName: string,
) {
  return `${config.publicBasePath}/${fileName.replace(/^\/+/, "")}`;
}

export function sanitizeStoredMediaFileName(fileName: string) {
  const extension = extname(fileName).toLowerCase();
  const stem = basename(fileName, extension)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return `${stem || "media"}${extension}`;
}

export function createStoredMediaFileName(assetId: string, originalFileName: string) {
  const safeName = sanitizeStoredMediaFileName(originalFileName);

  return `${assetId}-${safeName}`;
}

export function createLocalMediaStorageAdapter(
  config: MediaStorageConfig = getMediaStorageConfig(),
): MediaStorageAdapter {
  const uploadRoot = resolve(config.uploadDir);

  function assertInsideUploadRoot(targetPath: string) {
    const relativePath = relative(uploadRoot, targetPath);

    if (relativePath.startsWith("..") || isAbsolute(relativePath)) {
      throw new Error("Media storage target escaped configured directory");
    }
  }

  return {
    async saveFile(file, metadata) {
      const fileName = createStoredMediaFileName(metadata.assetId, file.name);
      const storageKey = fileName;
      const targetPath = resolve(join(uploadRoot, storageKey));

      assertInsideUploadRoot(targetPath);

      await mkdir(uploadRoot, { recursive: true });
      await writeFile(targetPath, Buffer.from(await file.arrayBuffer()));

      return {
        fileName,
        storageKey,
        publicPath: getStoredMediaPublicPath(config, fileName),
      };
    },

    async deleteFile(storageKey) {
      if (!storageKey.trim()) {
        return;
      }

      const targetPath = resolve(join(uploadRoot, storageKey));

      assertInsideUploadRoot(targetPath);

      await rm(targetPath, { force: true });
    },
  };
}
