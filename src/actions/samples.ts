import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  archiveSampleWebsiteSchema,
  publishSampleWebsiteSchema,
  saveSampleWebsiteDraftSchema,
  updateSampleWebsiteOrderSchema,
} from "@server/samples/schemas";
import {
  archiveSampleWebsite,
  publishSampleWebsite,
  saveSampleWebsiteDraft,
  updateSampleWebsiteOrder,
} from "@server/samples/service";

async function requireSamplesAction(
  headers: Headers,
  message = "Khong co quyen cap nhat website mau.",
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

export const samples = {
  saveSampleWebsiteDraft: defineAction({
    accept: "form",
    input: saveSampleWebsiteDraftSchema,
    handler: async (input, context) => {
      const session = (await requireSamplesAction(
        context.request.headers,
        "Khong co quyen luu website mau.",
      )) as SessionWithRole<CurrentSession>;

      return saveSampleWebsiteDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishSampleWebsite: defineAction({
    accept: "form",
    input: publishSampleWebsiteSchema,
    handler: async (input, context) => {
      const session = (await requireSamplesAction(
        context.request.headers,
        "Khong co quyen publish website mau.",
      )) as SessionWithRole<CurrentSession>;

      return publishSampleWebsite(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  archiveSampleWebsite: defineAction({
    accept: "form",
    input: archiveSampleWebsiteSchema,
    handler: async (input, context) => {
      const session = (await requireSamplesAction(
        context.request.headers,
        "Khong co quyen luu tru website mau.",
      )) as SessionWithRole<CurrentSession>;

      return archiveSampleWebsite(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updateSampleWebsiteOrder: defineAction({
    accept: "form",
    input: updateSampleWebsiteOrderSchema,
    handler: async (input, context) => {
      const session = (await requireSamplesAction(
        context.request.headers,
        "Khong co quyen sap xep website mau.",
      )) as SessionWithRole<CurrentSession>;

      return updateSampleWebsiteOrder(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
