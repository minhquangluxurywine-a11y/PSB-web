import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  createMediaReference,
  deleteMediaAsset as deleteMediaAssetService,
  updateMediaAssetMetadata as updateMediaAssetMetadataService,
  uploadMediaAsset as uploadMediaAssetService,
} from "@server/media/service";
import {
  mediaDeleteInputSchema,
  mediaMetadataInputSchema,
  mediaReferenceInputSchema,
  mediaUploadInputSchema,
} from "@server/media/schemas";

async function requireContentAction(
  headers: Headers,
  message = "Không có quyền cập nhật media.",
) {
  try {
    return await requireRole(CONTENT_ADMIN_ROLES, headers);
  } catch (error) {
    if (error instanceof Response) {
      throw new ActionError({
        code: error.status === 303 ? "UNAUTHORIZED" : "FORBIDDEN",
        message,
      });
    }

    throw error;
  }
}

export const media = {
  createMediaReference: defineAction({
    accept: "form",
    input: mediaReferenceInputSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Không có quyền lưu media reference.",
      )) as SessionWithRole<CurrentSession>;

      return createMediaReference(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  uploadMediaAsset: defineAction({
    accept: "form",
    input: mediaUploadInputSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Khong co quyen tai media.",
      )) as SessionWithRole<CurrentSession>;

      return uploadMediaAssetService(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updateMediaAssetMetadata: defineAction({
    accept: "form",
    input: mediaMetadataInputSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Khong co quyen cap nhat media.",
      )) as SessionWithRole<CurrentSession>;

      return updateMediaAssetMetadataService(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  deleteMediaAsset: defineAction({
    accept: "form",
    input: mediaDeleteInputSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Khong co quyen xoa media.",
      )) as SessionWithRole<CurrentSession>;

      return deleteMediaAssetService(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
