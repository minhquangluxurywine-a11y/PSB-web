import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  hideFaqSchema,
  publishFaqSchema,
  saveFaqDraftSchema,
} from "@server/faqs/schemas";
import { hideFaq, publishFaq, saveFaqDraft } from "@server/faqs/service";

async function requireFaqAction(
  headers: Headers,
  message = "Khong co quyen cap nhat FAQ.",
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

export const faqs = {
  saveFaqDraft: defineAction({
    accept: "form",
    input: saveFaqDraftSchema,
    handler: async (input, context) => {
      const session = (await requireFaqAction(
        context.request.headers,
        "Khong co quyen luu FAQ.",
      )) as SessionWithRole<CurrentSession>;

      return saveFaqDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishFaq: defineAction({
    accept: "form",
    input: publishFaqSchema,
    handler: async (input, context) => {
      const session = (await requireFaqAction(
        context.request.headers,
        "Khong co quyen publish FAQ.",
      )) as SessionWithRole<CurrentSession>;

      return publishFaq(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  hideFaq: defineAction({
    accept: "form",
    input: hideFaqSchema,
    handler: async (input, context) => {
      const session = (await requireFaqAction(
        context.request.headers,
        "Khong co quyen an FAQ.",
      )) as SessionWithRole<CurrentSession>;

      return hideFaq(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
