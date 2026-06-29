import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { LEAD_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  createLeadNoteSchema,
  leadStatusUpdateSchema,
  updateLeadNoteSchema,
} from "@server/leads/schemas";
import {
  createLeadNote,
  updateLeadNote,
  updateLeadStatus,
} from "@server/leads/service";

async function requireLeadAction(
  headers: Headers,
  message = "Không có quyền cập nhật trạng thái lead.",
) {
  try {
    return await requireRole(LEAD_ADMIN_ROLES, headers);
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

export const leads = {
  createLeadNote: defineAction({
    accept: "form",
    input: createLeadNoteSchema,
    handler: async (input, context) => {
      const session = (await requireLeadAction(
        context.request.headers,
        "Không có quyền thêm ghi chú lead.",
      )) as SessionWithRole<CurrentSession>;

      return createLeadNote(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updateLeadNote: defineAction({
    accept: "form",
    input: updateLeadNoteSchema,
    handler: async (input, context) => {
      const session = (await requireLeadAction(
        context.request.headers,
        "Không có quyền sửa ghi chú lead.",
      )) as SessionWithRole<CurrentSession>;

      return updateLeadNote(input, {
        actorUserId: session.user.id,
        actorRole: session.user.role,
      });
    },
  }),
  updateLeadStatus: defineAction({
    accept: "form",
    input: leadStatusUpdateSchema,
    handler: async (input, context) => {
      const session = (await requireLeadAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return updateLeadStatus(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
