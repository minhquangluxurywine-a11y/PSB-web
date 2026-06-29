export const ADMIN_ROLES = ["admin", "editor", "sales"] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const DEFAULT_INTERNAL_ROLE: AdminRole = "editor";

export const ADMIN_ROLE_LABELS = {
  admin: "Quản trị viên",
  editor: "Biên tập viên",
  sales: "Kinh doanh",
} as const satisfies Record<AdminRole, string>;

export type SessionWithRole<TSession extends { user: object } | null> =
  NonNullable<TSession> & {
  user: NonNullable<TSession>["user"] & { role: AdminRole };
};

export function isAdminRole(value: unknown): value is AdminRole {
  return (
    typeof value === "string" &&
    (ADMIN_ROLES as readonly string[]).includes(value)
  );
}

export function parseAdminRole(value: unknown): AdminRole | null {
  return isAdminRole(value) ? value : null;
}

export function hasAllowedRole(
  role: AdminRole | null,
  allowedRoles: readonly AdminRole[],
) {
  return Boolean(role && allowedRoles.includes(role));
}
