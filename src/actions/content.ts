import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  publishFixedPageContentSchema,
  updatePageSectionsDraftSchema,
  updatePageSeoHeroDraftSchema,
} from "@server/content/schemas";
import {
  publishFixedPageContent,
  updatePageSectionsDraft,
  updatePageSeoHeroDraft,
} from "@server/content/service";

async function requireContentAction(
  headers: Headers,
  message = "Không có quyền cập nhật nội dung trang.",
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

export const content = {
  updatePageSeoHeroDraft: defineAction({
    accept: "form",
    input: updatePageSeoHeroDraftSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Không có quyền lưu SEO và hero của trang.",
      )) as SessionWithRole<CurrentSession>;

      return updatePageSeoHeroDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updatePageSectionsDraft: defineAction({
    accept: "form",
    input: updatePageSectionsDraftSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Không có quyền lưu section của trang.",
      )) as SessionWithRole<CurrentSession>;

      return updatePageSectionsDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishFixedPageContent: defineAction({
    accept: "form",
    input: publishFixedPageContentSchema,
    handler: async (input, context) => {
      const session = (await requireContentAction(
        context.request.headers,
        "Không có quyền publish nội dung trang.",
      )) as SessionWithRole<CurrentSession>;

      return publishFixedPageContent(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
