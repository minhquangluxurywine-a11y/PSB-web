import { ActionError, defineAction } from "astro:actions";
import { z } from "zod";

import { requireRole } from "@server/auth/guards";
import { ADMIN_ONLY_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  publishGlobalSettings,
  updateBrandSeoSettings,
  updateCompanyContactSettings,
} from "@server/settings/service";
import {
  updateBrandSeoSettingsSchema,
  updateCompanyContactSettingsSchema,
} from "@server/settings/schemas";

async function requireAdminAction(
  headers: Headers,
  message = "Không có quyền cập nhật cài đặt website.",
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

export const settings = {
  updateCompanyContactSettings: defineAction({
    accept: "form",
    input: updateCompanyContactSettingsSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return updateCompanyContactSettings(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updateBrandSeoSettings: defineAction({
    accept: "form",
    input: updateBrandSeoSettingsSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
        "Không có quyền cập nhật nhận diện và SEO website.",
      )) as SessionWithRole<CurrentSession>;

      return updateBrandSeoSettings(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishGlobalSettings: defineAction({
    accept: "form",
    input: z.object({}),
    handler: async (_input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
        "Không có quyền xuất bản cài đặt website.",
      )) as SessionWithRole<CurrentSession>;

      return publishGlobalSettings({
        actorUserId: session.user.id,
      });
    },
  }),
};
