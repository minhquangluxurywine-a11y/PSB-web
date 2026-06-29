import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import { publishCommercialContentSchema } from "@server/commercial/schemas";
import { publishCommercialContent } from "@server/commercial/service";

async function requireCommercialAction(
  headers: Headers,
  message = "Khong co quyen publish noi dung thuong mai.",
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

export const commercial = {
  publishCommercialContent: defineAction({
    accept: "form",
    input: publishCommercialContentSchema,
    handler: async (input, context) => {
      const session = (await requireCommercialAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return publishCommercialContent(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
