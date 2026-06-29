import { defineMiddleware } from "astro:middleware";

import {
  buildAdminNoPermissionUrl,
  buildAdminLoginUrl,
  isAdminLogoutPath,
  isAdminLoginPath,
  isAdminNoPermissionPath,
  isAdminPath,
  isBetterAuthPath,
} from "@server/auth/guards";
import { canAccessAdminRoute } from "@server/auth/permissions";
import { parseAdminRole } from "@server/auth/roles";
import { getCurrentSession } from "@server/auth/session";

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  if (!isAdminPath(pathname) || isBetterAuthPath(pathname)) {
    return next();
  }

  if (isAdminLoginPath(pathname)) {
    const response = await next();
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  if (isAdminLogoutPath(pathname)) {
    const response = await next();
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const session = await getCurrentSession(context.request.headers);

  if (!session) {
    const response = context.redirect(buildAdminLoginUrl(context.url).toString(), 302);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  if (!isAdminNoPermissionPath(pathname)) {
    const role = parseAdminRole((session.user as { role?: unknown }).role);

    if (!role || !canAccessAdminRoute(role, pathname)) {
      const response = context.redirect(
        buildAdminNoPermissionUrl(context.url).toString(),
        303,
      );
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
  }

  const response = await next();
  response.headers.set("Cache-Control", "no-store");
  return response;
});
