import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  hideFreeResourceSchema,
  publishFreeResourceSchema,
  saveFreeResourceDraftSchema,
} from "@server/free-resources/schemas";
import {
  hideFreeResource,
  publishFreeResource,
  saveFreeResourceDraft,
} from "@server/free-resources/service";

async function requireFreeResourcesAction(
  headers: Headers,
  message = "Khong co quyen cap nhat tai lieu mien phi.",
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

export const freeResources = {
  saveFreeResourceDraft: defineAction({
    accept: "form",
    input: saveFreeResourceDraftSchema,
    handler: async (input, context) => {
      const session = (await requireFreeResourcesAction(
        context.request.headers,
        "Khong co quyen luu tai lieu mien phi.",
      )) as SessionWithRole<CurrentSession>;

      return saveFreeResourceDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishFreeResource: defineAction({
    accept: "form",
    input: publishFreeResourceSchema,
    handler: async (input, context) => {
      const session = (await requireFreeResourcesAction(
        context.request.headers,
        "Khong co quyen publish tai lieu mien phi.",
      )) as SessionWithRole<CurrentSession>;

      return publishFreeResource(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  hideFreeResource: defineAction({
    accept: "form",
    input: hideFreeResourceSchema,
    handler: async (input, context) => {
      const session = (await requireFreeResourcesAction(
        context.request.headers,
        "Khong co quyen an tai lieu mien phi.",
      )) as SessionWithRole<CurrentSession>;

      return hideFreeResource(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
