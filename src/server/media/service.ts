import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@db/client";
import { mediaAssets } from "@db/schema/media";
import { recordRevision } from "@server/revisions/service";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import {
  getMediaReferenceMetadata,
  getMediaUploadFileMetadata,
  mediaDeleteInputSchema,
  mediaMetadataInputSchema,
  mediaReferenceInputSchema,
  mediaUploadInputSchema,
  type CreateMediaReferenceInput,
  type MediaDeleteInput,
  type MediaMetadataInput,
  type MediaUploadInput,
} from "./schemas";
import { toMediaAssetListItem } from "./queries";
import {
  createLocalMediaStorageAdapter,
  type MediaStorageAdapter,
} from "./storage";
import { getMediaAssetUsage, summarizeMediaUsage } from "./usage";
import type {
  CreateMediaReferenceResult,
  DeleteMediaAssetResult,
  MediaAssetListItem,
  MediaDeleteFieldErrors,
  MediaDeleteFormValues,
  MediaMetadataFieldErrors,
  MediaMetadataFormValues,
  MediaReferenceFieldErrors,
  MediaReferenceFormValues,
  MediaUploadFieldErrors,
  MediaUploadFormValues,
  MediaUsageLocation,
  UpdateMediaAssetMetadataResult,
  UploadMediaAssetResult,
} from "./media.types";

const saveFailureMessage = "Chua luu duoc media reference. Thu lai.";
const uploadFailureMessage = "Chua tai media len duoc. Thu lai.";
const updateFailureMessage = "Chua cap nhat media duoc. Thu lai.";
const deleteFailureMessage = "Chua xoa media duoc. Thu lai.";

type MediaInsertDbClient = Pick<typeof db, "insert">;
type MediaWriteDbClient = Pick<typeof db, "insert" | "select" | "update">;
type TransactionalDbClient<TClient> = TClient & {
  transaction?: <TResult>(
    operation: (tx: TClient) => Promise<TResult>,
  ) => Promise<TResult>;
};
type RevisionRecorder = (input: RecordRevisionInput) => Promise<unknown>;
type UsageChecker = (
  asset: MediaAssetPersistenceRow,
  database?: Pick<typeof db, "select">,
) => Promise<MediaUsageLocation[]>;

interface CreateMediaReferenceOptions {
  actorUserId: string;
  dbClient?: TransactionalDbClient<MediaInsertDbClient>;
  now?: Date;
  revisionRecorder?: RevisionRecorder;
}

interface MediaBaseMutationOptions {
  actorUserId: string;
  now?: Date;
  revisionRecorder?: RevisionRecorder;
}

interface UploadMediaAssetOptions extends MediaBaseMutationOptions {
  dbClient?: TransactionalDbClient<MediaInsertDbClient>;
  storageAdapter?: MediaStorageAdapter;
}

interface MediaMutationOptions extends MediaBaseMutationOptions {
  dbClient?: TransactionalDbClient<MediaWriteDbClient>;
}

interface DeleteMediaAssetOptions extends MediaMutationOptions {
  storageAdapter?: Pick<MediaStorageAdapter, "deleteFile">;
  usageChecker?: UsageChecker;
}

interface MediaAssetPersistenceRow {
  id: string;
  label: string;
  reference: string;
  fileName?: string | null;
  storageKey?: string | null;
  publicPath?: string | null;
  mediaKind: string;
  extension: string;
  mimeType?: string | null;
  byteSize?: number | null;
  originalFileName?: string | null;
  altText: string | null;
  status?: string | null;
  createdAt?: Date | null;
  updatedAt: Date;
  deletedAt?: Date | null;
}

function getFormValues(input: CreateMediaReferenceInput): MediaReferenceFormValues {
  return {
    label: input.label,
    reference: input.reference,
    altText: input.altText ?? "",
  };
}

function getUploadValues(input: Partial<MediaUploadInput>): MediaUploadFormValues {
  return {
    label: String(input.label ?? ""),
    altText: String(input.altText ?? ""),
    fileName:
      input.file && typeof input.file === "object" && "name" in input.file
        ? String(input.file.name)
        : "",
  };
}

function getMetadataValues(
  input: Partial<MediaMetadataInput>,
): MediaMetadataFormValues {
  return {
    id: String(input.id ?? ""),
    label: String(input.label ?? ""),
    altText: String(input.altText ?? ""),
  };
}

function getDeleteValues(input: Partial<MediaDeleteInput>): MediaDeleteFormValues {
  return {
    id: String(input.id ?? ""),
    confirmation: String(input.confirmation ?? ""),
  };
}

function toFieldErrors<T extends object>(error: z.ZodError<T>) {
  const fieldErrors = z.flattenError(error).fieldErrors as Record<
    string,
    string[] | undefined
  >;

  return Object.fromEntries(
    Object.entries(fieldErrors).flatMap(
      ([field, messages]) => (messages?.[0] ? [[field, messages[0]]] : []),
    ),
  ) as Partial<Record<keyof T, string>>;
}

function getMediaAssetSelection() {
  return {
    id: mediaAssets.id,
    label: mediaAssets.label,
    reference: mediaAssets.reference,
    fileName: mediaAssets.fileName,
    storageKey: mediaAssets.storageKey,
    publicPath: mediaAssets.publicPath,
    mediaKind: mediaAssets.mediaKind,
    extension: mediaAssets.extension,
    mimeType: mediaAssets.mimeType,
    byteSize: mediaAssets.byteSize,
    originalFileName: mediaAssets.originalFileName,
    altText: mediaAssets.altText,
    status: mediaAssets.status,
    createdAt: mediaAssets.createdAt,
    updatedAt: mediaAssets.updatedAt,
    deletedAt: mediaAssets.deletedAt,
  };
}

async function runMediaDbMutation<TClient, TResult>(
  database: TransactionalDbClient<TClient>,
  operation: (client: TClient) => Promise<TResult>,
) {
  if (database.transaction) {
    return database.transaction(operation);
  }

  return operation(database);
}

async function getActiveMediaAssetById(
  id: string,
  database: Pick<typeof db, "select">,
) {
  const [row] = (await database
    .select(getMediaAssetSelection())
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.status, "active")))
    .limit(1)) as MediaAssetPersistenceRow[];

  return row ?? null;
}

function toIsoDate(value: Date | null | undefined) {
  return value instanceof Date ? value.toISOString() : null;
}

function toMediaAssetSnapshot(row: MediaAssetPersistenceRow) {
  return {
    id: row.id,
    label: row.label,
    reference: row.reference,
    fileName: row.fileName ?? null,
    storageKey: row.storageKey ?? null,
    publicPath: row.publicPath ?? null,
    mediaKind: row.mediaKind,
    extension: row.extension,
    mimeType: row.mimeType ?? null,
    byteSize: row.byteSize ?? null,
    originalFileName: row.originalFileName ?? null,
    altText: row.altText ?? null,
    status: row.status ?? "active",
    createdAt: toIsoDate(row.createdAt),
    updatedAt: toIsoDate(row.updatedAt),
    deletedAt: toIsoDate(row.deletedAt),
  };
}

async function recordMediaRevision(
  input: RecordRevisionInput,
  database: Pick<typeof db, "insert">,
  revisionRecorder?: RevisionRecorder,
) {
  if (revisionRecorder) {
    await revisionRecorder(input);
    return;
  }

  await recordRevision(input, { dbClient: database });
}

function getMutationItem(row: MediaAssetPersistenceRow): MediaAssetListItem {
  return toMediaAssetListItem(row);
}

function confirmationMatchesAsset(input: MediaDeleteInput, asset: MediaAssetPersistenceRow) {
  const confirmation = input.confirmation.toLowerCase();

  return (
    confirmation.includes(asset.id.toLowerCase()) ||
    confirmation.includes(asset.label.toLowerCase())
  );
}

export async function createMediaReference(
  input: CreateMediaReferenceInput,
  options: CreateMediaReferenceOptions,
): Promise<CreateMediaReferenceResult> {
  const parsed = mediaReferenceInputSchema.safeParse(input);
  const values = parsed.success ? parsed.data : getFormValues(input);

  if (!parsed.success) {
    return {
      success: false,
      values,
      fieldErrors: toFieldErrors(parsed.error) as MediaReferenceFieldErrors,
    };
  }

  const metadata = getMediaReferenceMetadata(parsed.data.reference);

  if (!metadata) {
    return {
      success: false,
      values,
      fieldErrors: {
        reference:
          "Dinh dang ho tro: SVG, PNG, WEBP, JPG, JPEG, AVIF, ICO hoac PDF.",
      },
    };
  }

  const now = options.now ?? new Date();
  const database = options.dbClient ?? db;
  const insertValues = {
    id: randomUUID(),
    label: parsed.data.label,
    reference: parsed.data.reference,
    mediaKind: metadata.mediaKind,
    extension: metadata.extension,
    altText: parsed.data.altText || null,
    status: "active",
    createdByUserId: options.actorUserId,
    updatedByUserId: options.actorUserId,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const persisted = await runMediaDbMutation(database, async (transactionDb) => {
      const [row] = (await transactionDb
        .insert(mediaAssets)
        .values(insertValues)
        .returning(getMediaAssetSelection())) as MediaAssetPersistenceRow[];
      const created = row ?? insertValues;

      await recordMediaRevision(
        {
          entityType: "media_asset",
          entityId: created.id,
          entityLabel: created.label,
          changeType: "created",
          actorUserId: options.actorUserId,
          previousSnapshot: null,
          newSnapshot: toMediaAssetSnapshot(created),
          createdAt: now,
        },
        transactionDb,
        options.revisionRecorder,
      );

      return created;
    });

    return {
      success: true,
      values,
      item: toMediaAssetListItem(persisted),
      message: "Media reference da duoc luu.",
    };
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

export async function uploadMediaAsset(
  input: MediaUploadInput,
  options: UploadMediaAssetOptions,
): Promise<UploadMediaAssetResult> {
  const parsed = mediaUploadInputSchema.safeParse(input);
  const values = parsed.success ? getUploadValues(parsed.data) : getUploadValues(input);

  if (!parsed.success) {
    return {
      success: false,
      values,
      fieldErrors: toFieldErrors(parsed.error) as MediaUploadFieldErrors,
    };
  }

  const metadata = getMediaUploadFileMetadata(parsed.data.file);

  if (!metadata) {
    return {
      success: false,
      values,
      fieldErrors: {
        file: "Tep media khong nam trong whitelist hoac vuot gioi han dung luong.",
      },
    };
  }

  const database = options.dbClient ?? db;
  const storageAdapter = options.storageAdapter ?? createLocalMediaStorageAdapter();
  const id = randomUUID();
  const now = options.now ?? new Date();
  let storedFile:
    | Awaited<ReturnType<MediaStorageAdapter["saveFile"]>>
    | null = null;

  try {
    storedFile = await storageAdapter.saveFile(parsed.data.file, {
      assetId: id,
      extension: metadata.extension,
    });

    const insertValues = {
      id,
      label: parsed.data.label,
      reference: storedFile.publicPath,
      fileName: storedFile.fileName,
      storageKey: storedFile.storageKey,
      publicPath: storedFile.publicPath,
      mediaKind: metadata.mediaKind,
      extension: metadata.extension,
      mimeType: metadata.mimeType,
      byteSize: metadata.byteSize,
      originalFileName: metadata.originalFileName,
      altText: parsed.data.altText || null,
      status: "active",
      createdByUserId: options.actorUserId,
      updatedByUserId: options.actorUserId,
      createdAt: now,
      updatedAt: now,
    };
    const persisted = await runMediaDbMutation(database, async (transactionDb) => {
      const [row] = (await transactionDb
        .insert(mediaAssets)
        .values(insertValues)
        .returning(getMediaAssetSelection())) as MediaAssetPersistenceRow[];
      const created = row ?? insertValues;

      await recordMediaRevision(
        {
          entityType: "media_asset",
          entityId: created.id,
          entityLabel: created.label,
          changeType: "created",
          actorUserId: options.actorUserId,
          previousSnapshot: null,
          newSnapshot: toMediaAssetSnapshot(created),
          createdAt: now,
        },
        transactionDb,
        options.revisionRecorder,
      );

      return created;
    });

    return {
      success: true,
      values,
      item: getMutationItem(persisted),
      message: "Media da duoc tai len.",
    };
  } catch {
    if (storedFile) {
      try {
        await storageAdapter.deleteFile(storedFile.storageKey);
      } catch {
        // Best-effort cleanup only; preserve retryable error for the editor.
      }
    }

    return {
      success: false,
      values,
      formError: uploadFailureMessage,
      retryable: true,
    };
  }
}

export async function updateMediaAssetMetadata(
  input: MediaMetadataInput,
  options: MediaMutationOptions,
): Promise<UpdateMediaAssetMetadataResult> {
  const parsed = mediaMetadataInputSchema.safeParse(input);
  const values = parsed.success ? getMetadataValues(parsed.data) : getMetadataValues(input);

  if (!parsed.success) {
    return {
      success: false,
      values,
      fieldErrors: toFieldErrors(parsed.error) as MediaMetadataFieldErrors,
    };
  }

  const database = options.dbClient ?? db;
  const now = options.now ?? new Date();

  try {
    const mutationResult = await runMediaDbMutation(database, async (transactionDb) => {
      const previous = await getActiveMediaAssetById(parsed.data.id, transactionDb);

      if (!previous) {
        return {
          success: false as const,
          formError: "Khong tim thay media asset.",
        };
      }

      const [row] = (await transactionDb
        .update(mediaAssets)
        .set({
          label: parsed.data.label,
          altText: parsed.data.altText || null,
          updatedByUserId: options.actorUserId,
          updatedAt: now,
        })
        .where(and(eq(mediaAssets.id, parsed.data.id), eq(mediaAssets.status, "active")))
        .returning(getMediaAssetSelection())) as MediaAssetPersistenceRow[];

      if (!row) {
        return {
          success: false as const,
          formError: "Media da thay doi trang thai. Tai lai roi thu lai.",
        };
      }

      await recordMediaRevision(
        {
          entityType: "media_asset",
          entityId: row.id,
          entityLabel: row.label,
          changeType: "updated",
          actorUserId: options.actorUserId,
          previousSnapshot: toMediaAssetSnapshot(previous),
          newSnapshot: toMediaAssetSnapshot(row),
          createdAt: now,
        },
        transactionDb,
        options.revisionRecorder,
      );

      return {
        success: true as const,
        item: row,
      };
    });

    if (!mutationResult.success) {
      return {
        success: false,
        values,
        formError: mutationResult.formError,
      };
    }

    return {
      success: true,
      values,
      item: getMutationItem(mutationResult.item),
      message: "Metadata media da duoc cap nhat.",
    };
  } catch {
    return {
      success: false,
      values,
      formError: updateFailureMessage,
      retryable: true,
    };
  }
}

export async function deleteMediaAsset(
  input: MediaDeleteInput,
  options: DeleteMediaAssetOptions,
): Promise<DeleteMediaAssetResult> {
  const parsed = mediaDeleteInputSchema.safeParse(input);
  const values = parsed.success ? getDeleteValues(parsed.data) : getDeleteValues(input);

  if (!parsed.success) {
    return {
      success: false,
      values,
      fieldErrors: toFieldErrors(parsed.error) as MediaDeleteFieldErrors,
    };
  }

  const database = options.dbClient ?? db;
  const now = options.now ?? new Date();
  const storageAdapter = options.storageAdapter ?? createLocalMediaStorageAdapter();

  try {
    const mutationResult = await runMediaDbMutation(database, async (transactionDb) => {
      const asset = await getActiveMediaAssetById(parsed.data.id, transactionDb);

      if (!asset) {
        return {
          success: false as const,
          formError: "Khong tim thay media asset.",
        };
      }

      if (!confirmationMatchesAsset(parsed.data, asset)) {
        return {
          success: false as const,
          fieldErrors: {
            confirmation: "Xac nhan phai chua ten media hoac ID media.",
          },
        };
      }

      const usageChecker =
        options.usageChecker ??
        ((row, usageDb) => getMediaAssetUsage(row, { dbClient: usageDb ?? db }));
      const usageLocations = await usageChecker(asset, transactionDb);
      const usageSummary = summarizeMediaUsage(usageLocations);

      if (usageSummary.deleteBlocked) {
        return {
          success: false as const,
          blockedByUsage: true,
          usageLocations,
          usageSummary,
          formError: "Media dang duoc noi dung su dung nen khong the xoa.",
        };
      }

      const [deletedAsset] = (await transactionDb
        .update(mediaAssets)
        .set({
          status: "deleted",
          deletedAt: now,
          updatedByUserId: options.actorUserId,
          updatedAt: now,
        })
        .where(and(eq(mediaAssets.id, asset.id), eq(mediaAssets.status, "active")))
        .returning(getMediaAssetSelection())) as MediaAssetPersistenceRow[];

      if (!deletedAsset) {
        return {
          success: false as const,
          formError: "Media da thay doi trang thai. Tai lai roi thu lai.",
        };
      }

      await recordMediaRevision(
        {
          entityType: "media_asset",
          entityId: deletedAsset.id,
          entityLabel: deletedAsset.label,
          changeType: "archived",
          actorUserId: options.actorUserId,
          previousSnapshot: toMediaAssetSnapshot(asset),
          newSnapshot: toMediaAssetSnapshot(deletedAsset),
          createdAt: now,
        },
        transactionDb,
        options.revisionRecorder,
      );

      return {
        success: true as const,
        deletedAsset,
      };
    });

    if (!mutationResult.success) {
      return {
        success: false,
        values,
        fieldErrors: mutationResult.fieldErrors,
        formError: mutationResult.formError,
        blockedByUsage: mutationResult.blockedByUsage,
        usageLocations: mutationResult.usageLocations,
        usageSummary: mutationResult.usageSummary,
      };
    }

    if (mutationResult.deletedAsset.storageKey) {
      try {
        await storageAdapter.deleteFile(mutationResult.deletedAsset.storageKey);
      } catch {
        // The deleted media row keeps the storage key for later cleanup/retry.
      }
    }

    return {
      success: true,
      values,
      message: "Media da duoc xoa an toan.",
    };
  } catch {
    return {
      success: false,
      values,
      formError: deleteFailureMessage,
      retryable: true,
    };
  }
}
