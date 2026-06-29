import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { ADMIN_ONLY_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  createInternalUser,
  disableInternalUser,
  revokeUserSessions,
  updateInternalUserProfile,
  updateInternalUserRole,
  updateInternalUserStatus,
} from "@server/users/service";
import {
  createUserInputSchema,
  disableUserInputSchema,
  revokeUserSessionsInputSchema,
  updateUserProfileInputSchema,
  updateUserRoleInputSchema,
  updateUserStatusInputSchema,
} from "@server/users/schemas";

async function requireAdminAction(headers: Headers) {
  try {
    return await requireRole(ADMIN_ONLY_ROLES, headers);
  } catch (error) {
    if (error instanceof Response) {
      throw new ActionError({
        code: error.status === 303 ? "UNAUTHORIZED" : "FORBIDDEN",
        message: "Không có quyền thực hiện thao tác người dùng.",
      });
    }

    throw error;
  }
}

export const users = {
  createUser: defineAction({
    accept: "form",
    input: createUserInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return createInternalUser(input, {
        id: session.user.id,
        role: session.user.role,
      });
    },
  }),
  disableUser: defineAction({
    accept: "form",
    input: disableUserInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return disableInternalUser(input, context.request.headers, {
        id: session.user.id,
        role: session.user.role,
      });
    },
  }),
  updateUserRole: defineAction({
    accept: "form",
    input: updateUserRoleInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return updateInternalUserRole(input, {
        id: session.user.id,
        role: session.user.role,
      });
    },
  }),
  updateUserProfile: defineAction({
    accept: "form",
    input: updateUserProfileInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return updateInternalUserProfile(input, {
        id: session.user.id,
        role: session.user.role,
      });
    },
  }),
  updateUserStatus: defineAction({
    accept: "form",
    input: updateUserStatusInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return updateInternalUserStatus(input, {
        id: session.user.id,
        role: session.user.role,
      });
    },
  }),
  revokeUserSessions: defineAction({
    accept: "form",
    input: revokeUserSessionsInputSchema,
    handler: async (input, context) => {
      const session = (await requireAdminAction(
        context.request.headers,
      )) as SessionWithRole<CurrentSession>;

      return revokeUserSessions(input, {
        id: session.user.id,
        role: session.user.role,
      });
    },
  }),
};
