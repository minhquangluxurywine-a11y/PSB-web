import { randomUUID } from "node:crypto";
import "dotenv/config";

import { and, eq } from "drizzle-orm";

import { db, closeDb } from "../src/db/client";
import { account, user } from "../src/db/schema/auth";
import { hashInternalPassword } from "../src/server/auth/password";

function normalizeEmail(value: string | undefined) {
  const email = value?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("PSB_ADMIN_EMAIL must be a valid email address");
  }

  return email;
}

const email = normalizeEmail(process.env.PSB_ADMIN_EMAIL);
const password = process.env.PSB_ADMIN_PASSWORD ?? "";
const name = process.env.PSB_ADMIN_NAME?.trim() || "PSB Admin";
const allowPromoteExisting = process.env.PSB_ADMIN_ALLOW_PROMOTE_EXISTING === "true";

if (password.length < 8) {
  throw new Error("PSB_ADMIN_PASSWORD must be at least 8 characters");
}

async function main() {
  const now = new Date();
  const passwordHash = await hashInternalPassword(password);

  await db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    let adminUserId: string;

    if (existingUser) {
      const [existingCredentialAccount] = await tx
        .select({ id: account.id })
        .from(account)
        .where(
          and(
            eq(account.userId, existingUser.id),
            eq(account.providerId, "credential"),
          ),
        )
        .limit(1);

      if (existingUser.role !== "admin" && !allowPromoteExisting) {
        throw new Error(
          "Refusing to promote an existing non-admin account. Set PSB_ADMIN_ALLOW_PROMOTE_EXISTING=true only when this email is intentionally becoming the bootstrap Admin.",
        );
      }

      if (!existingCredentialAccount && !allowPromoteExisting) {
        throw new Error(
          "Refusing to attach password credentials to an existing account. Set PSB_ADMIN_ALLOW_PROMOTE_EXISTING=true only when this is intentional.",
        );
      }

      await tx
        .update(user)
        .set({
          name,
          emailVerified: true,
          role: "admin",
          updatedAt: now,
        })
        .where(eq(user.id, existingUser.id));

      adminUserId = existingUser.id;
    } else {
      const [adminUser] = await tx
        .insert(user)
        .values({
          id: randomUUID(),
          name,
          email,
          emailVerified: true,
          image: null,
          role: "admin",
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: user.id });

      adminUserId = adminUser.id;
    }

    await tx
      .insert(account)
      .values({
        id: randomUUID(),
        accountId: adminUserId,
        providerId: "credential",
        userId: adminUserId,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [account.providerId, account.accountId],
        set: {
          userId: adminUserId,
          password: passwordHash,
          updatedAt: now,
        },
      });
  });

  console.log(`Admin account ready: ${email}`);
}

try {
  await main();
} finally {
  await closeDb();
}
