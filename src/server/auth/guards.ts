import { getCurrentSession, type CurrentSession } from "./session";
import type { AdminRole, SessionWithRole } from "./roles";
import { hasAllowedRole, parseAdminRole } from "./roles";

export const ADMIN_LOGIN_PATH = "/admin/login";
export const ADMIN_LOGOUT_PATH = "/admin/logout";
export const ADMIN_NO_PERMISSION_PATH = "/admin/no-permission";
export const DEFAULT_ADMIN_PATH = "/admin";

export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isAdminLoginPath(pathname: string) {
  return pathname === ADMIN_LOGIN_PATH;
}

export function isAdminLogoutPath(pathname: string) {
  return pathname === ADMIN_LOGOUT_PATH;
}

export function isAdminNoPermissionPath(pathname: string) {
  return pathname === ADMIN_NO_PERMISSION_PATH;
}

export function isBetterAuthPath(pathname: string) {
  return pathname === "/api/auth" || pathname.startsWith("/api/auth/");
}

export function getSafeReturnPath(rawValue: string | null | undefined) {
  if (!rawValue) {
    return null;
  }

  if (rawValue.startsWith("http://") || rawValue.startsWith("https://")) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(rawValue, "http://psb.local");
  } catch {
    return null;
  }

  const safePath = `${url.pathname}${url.search}${url.hash}`;

  if (!isAdminPath(url.pathname) || isAdminLoginPath(url.pathname)) {
    return DEFAULT_ADMIN_PATH;
  }

  return safePath;
}

export function buildAdminLoginUrl(currentUrl: URL) {
  const loginUrl = new URL(ADMIN_LOGIN_PATH, currentUrl.origin);
  const returnTo = getSafeReturnPath(`${currentUrl.pathname}${currentUrl.search}`);

  if (returnTo && returnTo !== DEFAULT_ADMIN_PATH) {
    loginUrl.searchParams.set("returnTo", returnTo);
  }

  return loginUrl;
}

export function buildAdminNoPermissionUrl(currentUrl: URL) {
  const noPermissionUrl = new URL(ADMIN_NO_PERMISSION_PATH, currentUrl.origin);
  const returnTo = getSafeReturnPath(currentUrl.pathname);

  if (returnTo && returnTo !== DEFAULT_ADMIN_PATH) {
    noPermissionUrl.searchParams.set("from", returnTo);
  }

  return noPermissionUrl;
}

export async function requireUser(headers: Headers) {
  const session = await getCurrentSession(headers);

  if (!session) {
    throw new Response(null, {
      status: 303,
      headers: { Location: ADMIN_LOGIN_PATH },
    });
  }

  return session;
}

export async function requireRole(roles: readonly AdminRole[], headers: Headers) {
  const session = await requireUser(headers);
  const role = parseAdminRole((session.user as { role?: unknown }).role);

  if (!hasAllowedRole(role, roles)) {
    throw new Response(null, { status: 403 });
  }

  return session as SessionWithRole<CurrentSession>;
}

export function hasSession(value: CurrentSession): value is NonNullable<CurrentSession> {
  return Boolean(value);
}
