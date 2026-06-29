import {
  ADMIN_ROLE_LABELS,
  type AdminRole,
} from "@server/auth/roles";
import type { UserAuditChangeType } from "./audit";

export type UserAccountStatus = "active" | "disabled" | "temporary_disabled";

export interface UserAccountListItem {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  roleLabel: string;
  roleScope: string;
  status: UserAccountStatus;
  statusLabel: string;
  updatedAt: Date;
  updatedAtLabel: string;
}

export interface UserAccountDetail extends UserAccountListItem {
  image: string | null;
  emailVerified: boolean;
  createdAt: Date;
  createdAtLabel: string;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | null;
  banExpiresLabel: string | null;
}

export type CreateUserFieldErrors = Partial<
  Record<"name" | "email" | "role" | "temporaryPassword", string>
>;

export interface CreateUserFormValues {
  name: string;
  email: string;
  role: AdminRole;
}

export type CreateUserResult =
  | {
      success: true;
      userId: string;
      message: string;
    }
  | {
      success: false;
      values: CreateUserFormValues;
      fieldErrors?: CreateUserFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export type DisableUserResult =
  | {
      success: true;
      userId: string;
      message: string;
    }
  | {
      success: false;
      userId: string;
      fieldError?: string;
      formError?: string;
      retryable?: boolean;
    };

export type UpdateUserRoleFieldErrors = Partial<Record<"role", string>>;

export type UpdateUserRoleResult =
  | {
      success: true;
      userId: string;
      role: AdminRole;
      message: string;
    }
  | {
      success: false;
      userId: string;
      role?: AdminRole;
      fieldErrors?: UpdateUserRoleFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export type UpdateUserProfileFieldErrors = Partial<
  Record<"name" | "email", string>
>;

export interface UpdateUserProfileFormValues {
  name: string;
  email: string;
}

export type UpdateUserProfileResult =
  | {
      success: true;
      userId: string;
      message: string;
    }
  | {
      success: false;
      userId: string;
      values: UpdateUserProfileFormValues;
      fieldErrors?: UpdateUserProfileFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export type UpdateUserStatusFieldErrors = Partial<
  Record<"status" | "banExpires" | "confirmation", string>
>;

export interface UpdateUserStatusFormValues {
  status: UserAccountStatus;
  banExpires?: string;
  confirmation: string;
}

export type UpdateUserStatusResult =
  | {
      success: true;
      userId: string;
      status: UserAccountStatus;
      message: string;
    }
  | {
      success: false;
      userId: string;
      values: UpdateUserStatusFormValues;
      fieldErrors?: UpdateUserStatusFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export type RevokeUserSessionsResult =
  | {
      success: true;
      userId: string;
      revokedCount: number;
      message: string;
    }
  | {
      success: false;
      userId: string;
      fieldError?: string;
      formError?: string;
      retryable?: boolean;
    };

export interface UserAuditListItem {
  id: string;
  actorUserId: string | null;
  actorLabel: string;
  targetUserId: string | null;
  targetLabel: string;
  changeType: UserAuditChangeType;
  changeTypeLabel: string;
  previousSnapshot: Record<string, unknown> | null;
  newSnapshot: Record<string, unknown>;
  metadata: Record<string, unknown> | null;
  summary: string;
  createdAt: Date;
  createdAtLabel: string;
}

export interface UserAuditListResult {
  events: UserAuditListItem[];
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

export interface UserSessionSummaryItem {
  createdAt: Date;
  createdAtLabel: string;
  updatedAt: Date;
  updatedAtLabel: string;
  expiresAt: Date;
  expiresAtLabel: string;
}

export interface UserSessionSummary {
  activeSessionCount: number;
  sessions: UserSessionSummaryItem[];
}

export const USER_ROLE_SCOPE = {
  admin: "Toàn quyền MVP-1, bao gồm quản lý người dùng, nội dung và lead.",
  editor: "Quản lý nội dung, website mẫu, kiến thức, media cơ bản và revision nội dung.",
  sales: "Xem dashboard và xử lý lead tư vấn; không có quyền xuất bản nội dung.",
} as const satisfies Record<AdminRole, string>;

export const USER_STATUS_LABELS = {
  active: "Đang hoạt động",
  temporary_disabled: "Tam vo hieu hoa",
  disabled: "Đã vô hiệu hóa",
} as const satisfies Record<UserAccountStatus, string>;

export function getUserRoleLabel(role: AdminRole) {
  return ADMIN_ROLE_LABELS[role];
}
