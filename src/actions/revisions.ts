import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { ADMIN_ONLY_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import { restoreRevisionInputSchema } from "@server/revisions/schemas";
import { restoreRevision as restoreRevisionService } from "@server/revisions/restore";

async function requireAdminAction(
  headers: Headers,
  message = "Khong co quyen khoi phuc revision.",
) {
  try {
    return await requireRole(ADMIN_ONLY_ROLES, headers);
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

export const revisions = {
  restoreRevision: defineAction({
    accept: "form",
    input: restoreRevisionInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return restoreRevisionService(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
