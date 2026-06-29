import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { defaultStatements } from "better-auth/plugins/admin/access";
import { createAccessControl } from "better-auth/plugins/access";

import { getServerEnv } from "@config/env";
import { db } from "@db/client";
import * as authSchema from "@db/schema/auth";
import {
  SESSION_EXPIRES_IN_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from "./session-policy";
import { DEFAULT_INTERNAL_ROLE } from "./roles";

export { SESSION_EXPIRES_IN_SECONDS, SESSION_UPDATE_AGE_SECONDS };

const userManagementAccessControl = createAccessControl(defaultStatements);
const userManagerRole = userManagementAccessControl.newRole({
  user: ["create", "list"],
  session: [],
});
const noUserManagementRole = userManagementAccessControl.newRole({
  user: [],
  session: [],
});

function createAuth() {
  const env = getServerEnv();

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.BETTER_AUTH_URL],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
      camelCase: true,
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          input: false,
          returned: true,
          defaultValue: DEFAULT_INTERNAL_ROLE,
        },
      },
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
    },
    plugins: [
      admin({
        defaultRole: DEFAULT_INTERNAL_ROLE,
        adminRoles: ["admin"],
        roles: {
          admin: userManagerRole,
          editor: noUserManagementRole,
          sales: noUserManagementRole,
        },
        defaultBanReason: "disabled_by_admin",
        bannedUserMessage: "Tài khoản này đã bị vô hiệu hóa.",
      }),
    ],
    advanced: {
      useSecureCookies: new URL(env.BETTER_AUTH_URL).protocol === "https:",
    },
  });
}

type AuthInstance = ReturnType<typeof createAuth>;

let authInstance: AuthInstance | null = null;

export function getAuth(): AuthInstance {
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}
