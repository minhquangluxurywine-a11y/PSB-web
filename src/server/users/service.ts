import { randomUUID } from "node:crypto";

import { count, eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import { account, session, user } from "@db/schema/auth";
import { hashInternalPassword } from "@server/auth/password";
import {
  DEFAULT_INTERNAL_ROLE,
  parseAdminRole,
  type AdminRole,
} from "@server/auth/roles";
import { isUserAccountActive } from "./queries";
import { recordUserAuditEvent } from "./audit";
import {
  type CreateUserResult,
  type DisableUserResult,
  type RevokeUserSessionsResult,
  type UpdateUserProfileFormValues,
  type UpdateUserProfileResult,
  type UpdateUserRoleResult,
  type UpdateUserStatusFormValues,
  type UpdateUserStatusResult,
  type UserAccountStatus,
} from "./users.types";
import {
  type CreateUserInput,
  type DisableUserInput,
  type RevokeUserSessionsInput,
  type UpdateUserProfileInput,
  type UpdateUserRoleInput,
  type UpdateUserStatusInput,
  doesDisableConfirmationMatchAccount,
} from "./schemas";

const duplicateEmailMessage = "Email nÃ y Ä‘Ã£ Ä‘Æ°á»£c sá»­ dá»¥ng.";
const disableSelfMessage = "KhÃ´ng thá»ƒ vÃ´ hiá»‡u hÃ³a tÃ i khoáº£n Ä‘ang Ä‘Äƒng nháº­p.";
const disableMissingMessage = "KhÃ´ng tÃ¬m tháº¥y tÃ i khoáº£n cáº§n vÃ´ hiá»‡u hÃ³a.";
const disableConfirmationMessage = "Email xÃ¡c nháº­n khÃ´ng khá»›p vá»›i tÃ i khoáº£n.";
const disableGenericMessage =
  "KhÃ´ng thá»ƒ vÃ´ hiá»‡u hÃ³a tÃ i khoáº£n lÃºc nÃ y. Vui lÃ²ng thá»­ láº¡i.";
const lastActiveAdminMessage =
  "Pháº£i cÃ²n Ã­t nháº¥t má»™t tÃ i khoáº£n Admin Ä‘ang hoáº¡t Ä‘á»™ng.";
const updateRoleMissingMessage =
  "KhÃ´ng tÃ¬m tháº¥y tÃ i khoáº£n cáº§n cáº­p nháº­t vai trÃ².";
const updateRoleGenericMessage =
  "KhÃ´ng thá»ƒ cáº­p nháº­t vai trÃ² lÃºc nÃ y. Vui lÃ²ng thá»­ láº¡i.";
const profileMissingMessage = "Khong tim thay tai khoan can cap nhat ho so.";
const profileGenericMessage =
  "Khong the cap nhat ho so luc nay. Vui long thu lai.";
const statusMissingMessage = "Khong tim thay tai khoan can cap nhat trang thai.";
const statusGenericMessage =
  "Khong the cap nhat trang thai luc nay. Vui long thu lai.";
const statusSelfDisableMessage =
  "Khong the vo hieu hoa tai khoan dang dang nhap.";
const statusTemporaryDateMessage =
  "Thoi diem ket thuc tam vo hieu hoa phai nam trong tuong lai.";
const revokeSelfMessage = "Khong the thu hoi phien dang nhap hien tai cua chinh ban.";
const revokeMissingMessage = "Khong tim thay tai khoan can thu hoi phien.";
const revokeGenericMessage =
  "Khong the thu hoi phien dang nhap luc nay. Vui long thu lai.";

interface LastActiveAdminRoleChangeInput {
  currentRole: AdminRole;
  nextRole: AdminRole;
  isTargetActive: boolean;
  otherActiveAdminCount: number;
}

interface LastActiveAdminDisableInput {
  currentRole: AdminRole;
  isTargetActive: boolean;
  otherActiveAdminCount: number;
}

interface ActorContext {
  id: string;
  role: AdminRole;
}

interface UserMutationRow {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | null;
  emailVerified?: boolean;
  image?: string | null;
}

type SelectClient = Pick<typeof db, "select">;

function getCreateValues(input: CreateUserInput) {
  return {
    name: input.name,
    email: input.email,
    role: input.role,
  };
}

function getProfileValues(input: UpdateUserProfileInput): UpdateUserProfileFormValues {
  return {
    name: input.name,
    email: input.email,
  };
}

function getStatusValues(input: UpdateUserStatusInput): UpdateUserStatusFormValues {
  return {
    status: input.status,
    banExpires: input.banExpires?.toISOString(),
    confirmation: input.confirmation,
  };
}

function isDuplicateEmailError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

function getPersistedRole(value: string) {
  return parseAdminRole(value) ?? DEFAULT_INTERNAL_ROLE;
}

function getPersistedStatus(
  row: Pick<UserMutationRow, "banned" | "banExpires">,
  now = new Date(),
): UserAccountStatus {
  if (isUserAccountActive(row, now)) {
    return "active";
  }

  if (row.banExpires && row.banExpires > now) {
    return "temporary_disabled";
  }

  return "disabled";
}

function activeAdminWhere(excludedUserId: string, now: Date) {
  return andActiveAdmin(excludedUserId, now);
}

function andActiveAdmin(excludedUserId: string, now: Date) {
  return sql`${user.role} = 'admin'
    and ${user.id} <> ${excludedUserId}
    and (${user.banned} is null or ${user.banned} = false or ${user.banExpires} < ${now})`;
}

function toAccountAuditSnapshot(row: UserMutationRow, now = new Date()) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: getPersistedRole(row.role),
    status: getPersistedStatus(row, now),
    banned: Boolean(row.banned),
    banReason: row.banReason,
    banExpires: row.banExpires?.toISOString() ?? null,
  };
}

async function getAuditUserSnapshot(dbClient: SelectClient, userId: string) {
  const [row] = await dbClient
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  return row ?? null;
}

async function getActorAuditSnapshot(dbClient: SelectClient, actor: ActorContext) {
  const row = await getAuditUserSnapshot(dbClient, actor.id);

  return {
    actorUserId: actor.id,
    actorEmailSnapshot: row?.email ?? null,
    actorNameSnapshot: row?.name ?? null,
  };
}

export function shouldBlockLastActiveAdminRoleChange({
  currentRole,
  nextRole,
  isTargetActive,
  otherActiveAdminCount,
}: LastActiveAdminRoleChangeInput) {
  return (
    currentRole === "admin" &&
    nextRole !== "admin" &&
    isTargetActive &&
    otherActiveAdminCount < 1
  );
}

export function shouldBlockLastActiveAdminDisable({
  currentRole,
  isTargetActive,
  otherActiveAdminCount,
}: LastActiveAdminDisableInput) {
  return currentRole === "admin" && isTargetActive && otherActiveAdminCount < 1;
}

async function getOtherActiveAdminCount(
  dbClient: SelectClient,
  targetUserId: string,
  now: Date,
) {
  const [otherActiveAdminRow] = await dbClient
    .select({ value: count() })
    .from(user)
    .where(activeAdminWhere(targetUserId, now));

  return Number(otherActiveAdminRow?.value ?? 0);
}

export async function createInternalUser(
  input: CreateUserInput,
  actor: ActorContext,
): Promise<CreateUserResult> {
  const password = await hashInternalPassword(input.temporaryPassword);

  try {
    return await db.transaction(async (tx) => {
      const [existingUser] = await tx
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, input.email))
        .limit(1);

      if (existingUser) {
        return {
          success: false,
          values: getCreateValues(input),
          fieldErrors: { email: duplicateEmailMessage },
        };
      }

      const now = new Date();
      const userId = randomUUID();
      const [createdUser] = await tx
        .insert(user)
        .values({
          id: userId,
          name: input.name,
          email: input.email,
          emailVerified: true,
          image: null,
          role: input.role,
          banned: false,
          banReason: null,
          banExpires: null,
          createdAt: now,
          updatedAt: now,
        })
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        });

      await tx.insert(account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password,
        createdAt: now,
        updatedAt: now,
      });

      const actorSnapshot = await getActorAuditSnapshot(tx, actor);
      await recordUserAuditEvent(
        {
          ...actorSnapshot,
          targetUserId: createdUser.id,
          targetEmailSnapshot: createdUser.email,
          targetNameSnapshot: createdUser.name,
          changeType: "created",
          previousSnapshot: null,
          newSnapshot: toAccountAuditSnapshot(createdUser, now),
          createdAt: now,
        },
        { dbClient: tx },
      );

      return {
        success: true,
        userId: createdUser.id,
        message: "TÃ i khoáº£n Ä‘Ã£ Ä‘Æ°á»£c táº¡o.",
      };
    });
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      return {
        success: false,
        values: getCreateValues(input),
        fieldErrors: { email: duplicateEmailMessage },
      };
    }

    return {
      success: false,
      values: getCreateValues(input),
      formError: "KhÃ´ng thá»ƒ táº¡o tÃ i khoáº£n lÃºc nÃ y. Vui lÃ²ng thá»­ láº¡i.",
      retryable: true,
    };
  }
}

export async function disableInternalUser(
  input: DisableUserInput,
  _headers: Headers,
  actor: ActorContext,
): Promise<DisableUserResult> {
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('psb-active-admin-guard'))`,
      );

      const [targetUser] = await tx
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      if (!targetUser) {
        return {
          success: false,
          userId: input.userId,
          formError: disableMissingMessage,
        };
      }

      if (targetUser.id === actor.id) {
        return {
          success: false,
          userId: input.userId,
          formError: disableSelfMessage,
        };
      }

      if (!doesDisableConfirmationMatchAccount(input.confirmation, targetUser)) {
        return {
          success: false,
          userId: input.userId,
          fieldError: disableConfirmationMessage,
        };
      }

      const now = new Date();
      const currentRole = getPersistedRole(targetUser.role);
      const otherActiveAdminCount = await getOtherActiveAdminCount(tx, targetUser.id, now);

      if (
        shouldBlockLastActiveAdminDisable({
          currentRole,
          isTargetActive: isUserAccountActive(targetUser, now),
          otherActiveAdminCount,
        })
      ) {
        return {
          success: false,
          userId: targetUser.id,
          formError: lastActiveAdminMessage,
        };
      }

      const [updatedUser] = await tx
        .update(user)
        .set({
          banned: true,
          banReason: "disabled_by_admin",
          banExpires: null,
          updatedAt: now,
        })
        .where(eq(user.id, targetUser.id))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        });

      await tx.delete(session).where(eq(session.userId, targetUser.id));

      const actorSnapshot = await getActorAuditSnapshot(tx, actor);
      await recordUserAuditEvent(
        {
          ...actorSnapshot,
          targetUserId: targetUser.id,
          targetEmailSnapshot: targetUser.email,
          targetNameSnapshot: targetUser.name,
          changeType: "status_updated",
          previousSnapshot: toAccountAuditSnapshot(targetUser, now),
          newSnapshot: toAccountAuditSnapshot(updatedUser, now),
          createdAt: now,
        },
        { dbClient: tx },
      );

      return {
        success: true,
        userId: targetUser.id,
        message: "TÃ i khoáº£n Ä‘Ã£ Ä‘Æ°á»£c vÃ´ hiá»‡u hÃ³a.",
      };
    });
  } catch {
    return {
      success: false,
      userId: input.userId,
      formError: disableGenericMessage,
      retryable: true,
    };
  }
}

export async function updateInternalUserRole(
  input: UpdateUserRoleInput,
  actor: ActorContext,
): Promise<UpdateUserRoleResult> {
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('psb-active-admin-guard'))`,
      );

      const [targetUser] = await tx
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      if (!targetUser) {
        return {
          success: false,
          userId: input.userId,
          role: input.role,
          formError: updateRoleMissingMessage,
        };
      }

      const now = new Date();
      const currentRole = getPersistedRole(targetUser.role);
      const otherActiveAdminCount = await getOtherActiveAdminCount(tx, targetUser.id, now);

      if (
        shouldBlockLastActiveAdminRoleChange({
          currentRole,
          nextRole: input.role,
          isTargetActive: isUserAccountActive(targetUser, now),
          otherActiveAdminCount,
        })
      ) {
        return {
          success: false,
          userId: targetUser.id,
          role: currentRole,
          formError: lastActiveAdminMessage,
        };
      }

      if (currentRole === input.role) {
        return {
          success: true,
          userId: targetUser.id,
          role: currentRole,
          message: "Vai trÃ² Ä‘Ã£ Ä‘Æ°á»£c giá»¯ nguyÃªn.",
        };
      }

      const [updatedUser] = await tx
        .update(user)
        .set({
          role: input.role,
          updatedAt: now,
        })
        .where(eq(user.id, targetUser.id))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        });

      const actorSnapshot = await getActorAuditSnapshot(tx, actor);
      await recordUserAuditEvent(
        {
          ...actorSnapshot,
          targetUserId: targetUser.id,
          targetEmailSnapshot: targetUser.email,
          targetNameSnapshot: targetUser.name,
          changeType: "role_updated",
          previousSnapshot: toAccountAuditSnapshot(targetUser, now),
          newSnapshot: toAccountAuditSnapshot(updatedUser, now),
          createdAt: now,
        },
        { dbClient: tx },
      );

      return {
        success: true,
        userId: updatedUser?.id ?? targetUser.id,
        role: getPersistedRole(updatedUser?.role ?? input.role),
        message: "Vai trÃ² Ä‘Ã£ Ä‘Æ°á»£c cáº­p nháº­t.",
      };
    });
  } catch {
    return {
      success: false,
      userId: input.userId,
      role: input.role,
      formError: updateRoleGenericMessage,
      retryable: true,
    };
  }
}

export async function updateInternalUserProfile(
  input: UpdateUserProfileInput,
  actor: ActorContext,
): Promise<UpdateUserProfileResult> {
  try {
    return await db.transaction(async (tx) => {
      const [targetUser] = await tx
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      if (!targetUser) {
        return {
          success: false,
          userId: input.userId,
          values: getProfileValues(input),
          formError: profileMissingMessage,
        };
      }

      if (targetUser.email !== input.email) {
        const [emailOwner] = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, input.email))
          .limit(1);

        if (emailOwner && emailOwner.id !== targetUser.id) {
          return {
            success: false,
            userId: targetUser.id,
            values: getProfileValues(input),
            fieldErrors: { email: duplicateEmailMessage },
          };
        }
      }

      const now = new Date();
      const [updatedUser] = await tx
        .update(user)
        .set({
          name: input.name,
          email: input.email,
          updatedAt: now,
        })
        .where(eq(user.id, targetUser.id))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        });

      const actorSnapshot = await getActorAuditSnapshot(tx, actor);
      await recordUserAuditEvent(
        {
          ...actorSnapshot,
          targetUserId: targetUser.id,
          targetEmailSnapshot: updatedUser.email,
          targetNameSnapshot: updatedUser.name,
          changeType: targetUser.email === updatedUser.email
            ? "profile_updated"
            : "email_updated",
          previousSnapshot: toAccountAuditSnapshot(targetUser, now),
          newSnapshot: toAccountAuditSnapshot(updatedUser, now),
          createdAt: now,
        },
        { dbClient: tx },
      );

      return {
        success: true,
        userId: updatedUser.id,
        message: "Ho so tai khoan da duoc cap nhat.",
      };
    });
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      return {
        success: false,
        userId: input.userId,
        values: getProfileValues(input),
        fieldErrors: { email: duplicateEmailMessage },
      };
    }

    return {
      success: false,
      userId: input.userId,
      values: getProfileValues(input),
      formError: profileGenericMessage,
      retryable: true,
    };
  }
}

export async function updateInternalUserStatus(
  input: UpdateUserStatusInput,
  actor: ActorContext,
): Promise<UpdateUserStatusResult> {
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('psb-active-admin-guard'))`,
      );

      const [targetUser] = await tx
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      if (!targetUser) {
        return {
          success: false,
          userId: input.userId,
          values: getStatusValues(input),
          formError: statusMissingMessage,
        };
      }

      const nextIsDisabled =
        input.status === "disabled" || input.status === "temporary_disabled";

      if (targetUser.id === actor.id && nextIsDisabled) {
        return {
          success: false,
          userId: targetUser.id,
          values: getStatusValues(input),
          formError: statusSelfDisableMessage,
        };
      }

      if (
        nextIsDisabled &&
        !doesDisableConfirmationMatchAccount(input.confirmation, targetUser)
      ) {
        return {
          success: false,
          userId: targetUser.id,
          values: getStatusValues(input),
          fieldErrors: { confirmation: disableConfirmationMessage },
        };
      }

      const now = new Date();
      if (
        input.status === "temporary_disabled" &&
        (!input.banExpires || input.banExpires <= now)
      ) {
        return {
          success: false,
          userId: targetUser.id,
          values: getStatusValues(input),
          fieldErrors: { banExpires: statusTemporaryDateMessage },
        };
      }

      const currentRole = getPersistedRole(targetUser.role);
      const otherActiveAdminCount = await getOtherActiveAdminCount(tx, targetUser.id, now);

      if (
        nextIsDisabled &&
        shouldBlockLastActiveAdminDisable({
          currentRole,
          isTargetActive: isUserAccountActive(targetUser, now),
          otherActiveAdminCount,
        })
      ) {
        return {
          success: false,
          userId: targetUser.id,
          values: getStatusValues(input),
          formError: lastActiveAdminMessage,
        };
      }

      const nextStatusValues =
        input.status === "active"
          ? { banned: false, banReason: null, banExpires: null }
          : input.status === "temporary_disabled"
            ? {
                banned: true,
                banReason: "temporary_disabled_by_admin",
                banExpires: input.banExpires ?? null,
              }
            : {
                banned: true,
                banReason: "disabled_by_admin",
                banExpires: null,
              };

      const [updatedUser] = await tx
        .update(user)
        .set({
          ...nextStatusValues,
          updatedAt: now,
        })
        .where(eq(user.id, targetUser.id))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        });

      if (nextIsDisabled) {
        await tx.delete(session).where(eq(session.userId, targetUser.id));
      }

      const actorSnapshot = await getActorAuditSnapshot(tx, actor);
      await recordUserAuditEvent(
        {
          ...actorSnapshot,
          targetUserId: targetUser.id,
          targetEmailSnapshot: targetUser.email,
          targetNameSnapshot: targetUser.name,
          changeType: "status_updated",
          previousSnapshot: toAccountAuditSnapshot(targetUser, now),
          newSnapshot: toAccountAuditSnapshot(updatedUser, now),
          createdAt: now,
        },
        { dbClient: tx },
      );

      return {
        success: true,
        userId: updatedUser.id,
        status: getPersistedStatus(updatedUser, now),
        message: "Trang thai tai khoan da duoc cap nhat.",
      };
    });
  } catch {
    return {
      success: false,
      userId: input.userId,
      values: getStatusValues(input),
      formError: statusGenericMessage,
      retryable: true,
    };
  }
}

export async function revokeUserSessions(
  input: RevokeUserSessionsInput,
  actor: ActorContext,
): Promise<RevokeUserSessionsResult> {
  try {
    return await db.transaction(async (tx) => {
      const [targetUser] = await tx
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      if (!targetUser) {
        return {
          success: false,
          userId: input.userId,
          formError: revokeMissingMessage,
        };
      }

      if (targetUser.id === actor.id) {
        return {
          success: false,
          userId: targetUser.id,
          formError: revokeSelfMessage,
        };
      }

      if (!doesDisableConfirmationMatchAccount(input.confirmation, targetUser)) {
        return {
          success: false,
          userId: targetUser.id,
          fieldError: disableConfirmationMessage,
        };
      }

      const [sessionCount] = await tx
        .select({ value: count() })
        .from(session)
        .where(eq(session.userId, targetUser.id));
      const revokedCount = Number(sessionCount?.value ?? 0);

      await tx.delete(session).where(eq(session.userId, targetUser.id));

      const now = new Date();
      const actorSnapshot = await getActorAuditSnapshot(tx, actor);
      const targetSnapshot = toAccountAuditSnapshot(targetUser, now);
      await recordUserAuditEvent(
        {
          ...actorSnapshot,
          targetUserId: targetUser.id,
          targetEmailSnapshot: targetUser.email,
          targetNameSnapshot: targetUser.name,
          changeType: "sessions_revoked",
          previousSnapshot: targetSnapshot,
          newSnapshot: targetSnapshot,
          metadata: { revokedCount },
          createdAt: now,
        },
        { dbClient: tx },
      );

      return {
        success: true,
        userId: targetUser.id,
        revokedCount,
        message: "Phien dang nhap da duoc thu hoi.",
      };
    });
  } catch {
    return {
      success: false,
      userId: input.userId,
      formError: revokeGenericMessage,
      retryable: true,
    };
  }
}
