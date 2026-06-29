import { randomUUID } from "node:crypto";

import { closeDb, db } from "../../src/db/client";
import { account, user } from "../../src/db/schema/auth";
import { hashInternalPassword } from "../../src/server/auth/password";

export type TestAdminRole = "admin" | "editor" | "sales";

export const TEST_ADMIN_EMAIL = process.env.PSB_TEST_ADMIN_EMAIL?.trim() ?? "";
export const TEST_ADMIN_PASSWORD = process.env.PSB_TEST_ADMIN_PASSWORD ?? "";
export const TEST_EDITOR_EMAIL = process.env.PSB_TEST_EDITOR_EMAIL?.trim() ?? "";
export const TEST_EDITOR_PASSWORD = process.env.PSB_TEST_EDITOR_PASSWORD ?? "";
export const TEST_SALES_EMAIL = process.env.PSB_TEST_SALES_EMAIL?.trim() ?? "";
export const TEST_SALES_PASSWORD = process.env.PSB_TEST_SALES_PASSWORD ?? "";

const roleTestAccounts: Record<
  TestAdminRole,
  { email: string; password: string; name: string }
> = {
  admin: {
    email: TEST_ADMIN_EMAIL,
    password: TEST_ADMIN_PASSWORD,
    name: "PSB E2E Admin",
  },
  editor: {
    email: TEST_EDITOR_EMAIL,
    password: TEST_EDITOR_PASSWORD,
    name: "PSB E2E Editor",
  },
  sales: {
    email: TEST_SALES_EMAIL,
    password: TEST_SALES_PASSWORD,
    name: "PSB E2E Sales",
  },
};

const ROLE_ENV_PREFIXES = {
  admin: "PSB_TEST_ADMIN",
  editor: "PSB_TEST_EDITOR",
  sales: "PSB_TEST_SALES",
} as const satisfies Record<TestAdminRole, string>;

export function hasTestAdminCredentials() {
  return Boolean(TEST_ADMIN_EMAIL && TEST_ADMIN_PASSWORD);
}

function hasDistinctConfiguredRoleEmails() {
  const configuredEmails = Object.values(roleTestAccounts)
    .map(({ email }) => email.trim().toLowerCase())
    .filter(Boolean);

  return new Set(configuredEmails).size === configuredEmails.length;
}

export function hasRoleTestCredentials() {
  return (
    Object.values(roleTestAccounts).every(({ email, password }) =>
      Boolean(email && password),
    ) && hasDistinctConfiguredRoleEmails()
  );
}

export async function closeTestDb() {
  await closeDb();
}

function normalizeTestEmail(value: string, role: TestAdminRole) {
  const email = value.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`${ROLE_ENV_PREFIXES[role]}_EMAIL must be a valid email address`);
  }

  return email;
}

export async function ensureTestAdminAccount() {
  return ensureRoleTestAccount("admin");
}

export async function ensureRoleTestAccount(role: TestAdminRole) {
  const accountConfig = roleTestAccounts[role];

  if (accountConfig.password.length < 8) {
    throw new Error(`${ROLE_ENV_PREFIXES[role]}_PASSWORD must be at least 8 characters`);
  }

  const now = new Date();
  const normalizedEmail = normalizeTestEmail(accountConfig.email, role);
  const [testUser] = await db
    .insert(user)
    .values({
      id: randomUUID(),
      name: accountConfig.name,
      email: normalizedEmail,
      emailVerified: true,
      image: null,
      role,
      banned: false,
      banReason: null,
      banExpires: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: user.email,
      set: {
        name: accountConfig.name,
        emailVerified: true,
        role,
        banned: false,
        banReason: null,
        banExpires: null,
        updatedAt: now,
      },
    })
    .returning({ id: user.id });

  const password = await hashInternalPassword(accountConfig.password);

  await db
    .insert(account)
    .values({
      id: randomUUID(),
      accountId: testUser.id,
      providerId: "credential",
      userId: testUser.id,
      password,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [account.providerId, account.accountId],
      set: {
        userId: testUser.id,
        password,
        updatedAt: now,
      },
    });
}
