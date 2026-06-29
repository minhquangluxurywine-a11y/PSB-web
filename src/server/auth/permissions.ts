import type { AdminRole } from "./roles";
import { ADMIN_ROLES } from "./roles";

type RouteMatch = "exact" | "prefix";

export interface AdminRouteAccess {
  prefix: string;
  match: RouteMatch;
  roles: readonly AdminRole[];
}

export interface AdminNavItem extends AdminRouteAccess {
  label: string;
  href: string;
  phase: "mvp-1" | "mvp-2";
  status: "enabled" | "disabled";
}

export const ALL_ADMIN_ROLES = ADMIN_ROLES;
export const CONTENT_ADMIN_ROLES = ["admin", "editor"] as const;
export const LEAD_ADMIN_ROLES = ["admin", "sales"] as const;
export const ADMIN_ONLY_ROLES = ["admin"] as const;

export const ADMIN_NAV_ITEMS = [
  {
    label: "Tổng quan",
    href: "/admin",
    prefix: "/admin",
    match: "exact",
    phase: "mvp-1",
    status: "enabled",
    roles: ALL_ADMIN_ROLES,
  },
  {
    label: "Cài đặt website",
    href: "/admin/settings",
    prefix: "/admin/settings",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: ADMIN_ONLY_ROLES,
  },
  {
    label: "Quản lý trang",
    href: "/admin/pages",
    prefix: "/admin/pages",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Gói dịch vụ & bảng giá",
    href: "/admin/pricing",
    prefix: "/admin/pricing",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Website mẫu",
    href: "/admin/samples",
    prefix: "/admin/samples",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Kiến thức",
    href: "/admin/knowledge",
    prefix: "/admin/knowledge",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "FAQ",
    href: "/admin/faqs",
    prefix: "/admin/faqs",
    match: "prefix",
    phase: "mvp-2",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Team & Timeline",
    href: "/admin/team-timeline",
    prefix: "/admin/team-timeline",
    match: "prefix",
    phase: "mvp-2",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Tài liệu miễn phí",
    href: "/admin/free-resources",
    prefix: "/admin/free-resources",
    match: "prefix",
    phase: "mvp-2",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Lead tư vấn",
    href: "/admin/leads",
    prefix: "/admin/leads",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: LEAD_ADMIN_ROLES,
  },
  {
    label: "Media",
    href: "/admin/media",
    prefix: "/admin/media",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
  {
    label: "Người dùng & phân quyền",
    href: "/admin/users",
    prefix: "/admin/users",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: ADMIN_ONLY_ROLES,
  },
  {
    label: "Lịch sử chỉnh sửa",
    href: "/admin/revisions",
    prefix: "/admin/revisions",
    match: "prefix",
    phase: "mvp-1",
    status: "enabled",
    roles: CONTENT_ADMIN_ROLES,
  },
] as const satisfies readonly AdminNavItem[];

const NON_NAV_ADMIN_ROUTES = [
  {
    prefix: "/admin/no-permission",
    match: "exact",
    roles: ALL_ADMIN_ROLES,
  },
  {
    prefix: "/admin/logout",
    match: "exact",
    roles: ALL_ADMIN_ROLES,
  },
  {
    prefix: "/admin/preview/settings",
    match: "exact",
    roles: ADMIN_ONLY_ROLES,
  },
  {
    prefix: "/admin/preview",
    match: "prefix",
    roles: CONTENT_ADMIN_ROLES,
  },
] as const satisfies readonly AdminRouteAccess[];

const ADMIN_ROUTE_ACCESS = [
  ...NON_NAV_ADMIN_ROUTES,
  ...ADMIN_NAV_ITEMS.filter((item) => item.status === "enabled"),
] as const satisfies readonly AdminRouteAccess[];

function includesRole(roles: readonly AdminRole[], role: AdminRole) {
  return roles.includes(role);
}

function normalizeRoutePathname(pathname: string) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function getAdminNavItemsForRole(role: AdminRole) {
  return ADMIN_NAV_ITEMS.filter(
    (item) => item.status === "enabled" && includesRole(item.roles, role),
  );
}

export function doesAdminRouteMatch(
  pathname: string,
  prefix: string,
  match: RouteMatch,
) {
  const normalizedPathname = normalizeRoutePathname(pathname);
  const normalizedPrefix = normalizeRoutePathname(prefix);

  if (match === "exact") {
    return normalizedPathname === normalizedPrefix;
  }

  return (
    normalizedPathname === normalizedPrefix ||
    normalizedPathname.startsWith(`${normalizedPrefix}/`)
  );
}

export function getAdminRouteAccess(pathname: string) {
  const matchedRoute = ADMIN_ROUTE_ACCESS.find((route) =>
    doesAdminRouteMatch(pathname, route.prefix, route.match),
  );

  return matchedRoute?.roles ?? null;
}

export function canAccessAdminRoute(role: AdminRole, pathname: string) {
  const allowedRoles = getAdminRouteAccess(pathname);

  if (!allowedRoles) {
    return false;
  }

  return includesRole(allowedRoles, role);
}
