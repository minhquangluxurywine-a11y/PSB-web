import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";
import { and, count, eq, inArray } from "drizzle-orm";

import { db } from "../../src/db/client";
import { account, session as authSession, user } from "../../src/db/schema/auth";
import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import {
  closeTestDb,
  ensureRoleTestAccount,
  hasRoleTestCredentials,
  TEST_ADMIN_EMAIL,
  TEST_ADMIN_PASSWORD,
  TEST_EDITOR_EMAIL,
  TEST_EDITOR_PASSWORD,
  TEST_SALES_EMAIL,
  TEST_SALES_PASSWORD,
} from "../support/admin-account";
import {
  createUserInputSchema,
  disableUserInputSchema,
  doesDisableConfirmationMatchAccount,
  revokeUserSessionsInputSchema,
  updateUserProfileInputSchema,
  updateUserRoleInputSchema,
  updateUserStatusInputSchema,
} from "../../src/server/users/schemas";
import {
  shouldBlockLastActiveAdminDisable,
  shouldBlockLastActiveAdminRoleChange,
} from "../../src/server/users/service";
import {
  USER_AUDIT_CHANGE_TYPES,
  sanitizeUserAuditSnapshot,
} from "../../src/server/users/audit";
import {
  getUserAccountDetail,
  getUserSessionSummary,
  isActiveAdminAccount,
  listUserAuditEvents,
  toUserAccountListItem,
} from "../../src/server/users/queries";
import { USER_ROLE_SCOPE } from "../../src/server/users/users.types";
import { userAuditEvents } from "../../src/db/schema/user-audit";
import type { UserAuditChangeType } from "../../src/server/users/audit";

const usersEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

function readProjectFile(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

let usersReady = false;
let usersSetupError: unknown;

function skipWhenUsersUnavailable() {
  test.skip(!usersReady, "Database-backed user management E2E environment is required");
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

function getCreateUserForm(page: Page) {
  return page.locator("form").filter({
    has: page.getByRole("button", { name: "Tạo tài khoản" }),
  });
}

function emailRowName(email: string) {
  return new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

async function expectSignInDenied(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/login(?:[/?#]|$)/);
}

async function cleanupDisposableUserAccounts(emails: string[]) {
  const normalizedEmails = Array.from(
    new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean)),
  );

  if (normalizedEmails.length === 0) {
    return;
  }

  const disposableUsers = await db
    .select({ id: user.id })
    .from(user)
    .where(inArray(user.email, normalizedEmails));
  const userIds = disposableUsers.map(({ id }) => id);

  if (userIds.length > 0) {
    await db
      .delete(userAuditEvents)
      .where(inArray(userAuditEvents.targetUserId, userIds));
    await db.delete(authSession).where(inArray(authSession.userId, userIds));
    await db.delete(account).where(inArray(account.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  }

  await db
    .delete(userAuditEvents)
    .where(inArray(userAuditEvents.targetEmailSnapshot, normalizedEmails));
}

async function countUserAuditRows(
  targetUserId: string,
  changeType?: UserAuditChangeType,
) {
  const [row] = await db
    .select({ value: count() })
    .from(userAuditEvents)
    .where(
      changeType
        ? and(
            eq(userAuditEvents.targetUserId, targetUserId),
            eq(userAuditEvents.changeType, changeType),
          )
        : eq(userAuditEvents.targetUserId, targetUserId),
    );

  return Number(row?.value ?? 0);
}

async function expectDirectRoleChangeDenied(
  browser: Browser,
  actionUrl: string,
  userId: string,
  email: string,
  password: string,
) {
  return expectDirectUserActionDenied(
    browser,
    actionUrl,
    {
      userId,
      role: "admin",
    },
    email,
    password,
  );
}

async function expectDirectUserActionDenied(
  browser: Browser,
  actionUrl: string,
  form: Record<string, string>,
  email: string,
  password: string,
) {
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await signIn(page, email, password);

    const response = await page.request.post(actionUrl, { form });

    expect([401, 403]).toContain(response.status());
  } finally {
    await context.close();
  }
}

async function expectDirectUserActionDeniedUnauthenticated(
  browser: Browser,
  actionUrl: string,
  form: Record<string, string>,
) {
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const response = await page.request.post(actionUrl, { form });

    expect([401, 403]).toContain(response.status());
  } finally {
    await context.close();
  }
}

test.describe("admin user management model", () => {
  test("keeps User Management route Admin-only", () => {
    expect(canAccessAdminRoute("admin", "/admin/users")).toBe(true);
    expect(canAccessAdminRoute("admin", "/admin/users/user-123")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/users")).toBe(false);
    expect(canAccessAdminRoute("editor", "/admin/users/user-123")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/users")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/users/user-123")).toBe(false);
  });

  test("normalizes and validates create-account input", () => {
    const parsed = createUserInputSchema.parse({
      name: "  Linh Nguyen  ",
      email: "LINH.NGUYEN@EXAMPLE.COM ",
      role: "sales",
      temporaryPassword: "TempPass123",
    });

    expect(parsed).toEqual({
      name: "Linh Nguyen",
      email: "linh.nguyen@example.com",
      role: "sales",
      temporaryPassword: "TempPass123",
    });

    expect(() =>
      createUserInputSchema.parse({
        name: "",
        email: "not-an-email",
        role: "viewer",
        temporaryPassword: "short",
      }),
    ).toThrow();
  });

  test("validates disable confirmation against the account email", () => {
    const parsed = disableUserInputSchema.parse({
      userId: "user-123",
      confirmation: " Target@Example.com ",
    });

    expect(parsed).toEqual({
      userId: "user-123",
      confirmation: "target@example.com",
    });

    expect(
      doesDisableConfirmationMatchAccount("target@example.com", {
        email: "target@example.com",
      }),
    ).toBe(true);
    expect(
      doesDisableConfirmationMatchAccount("wrong@example.com", {
        email: "target@example.com",
      }),
    ).toBe(false);
  });

  test("normalizes and validates role-update input", () => {
    const parsed = updateUserRoleInputSchema.parse({
      userId: " user-123 ",
      role: "admin",
    });

    expect(parsed).toEqual({
      userId: "user-123",
      role: "admin",
    });

    expect(() =>
      updateUserRoleInputSchema.parse({
        userId: "",
        role: "owner",
      }),
    ).toThrow();
  });

  test("normalizes and validates detailed profile, status and session inputs", () => {
    expect(
      updateUserProfileInputSchema.parse({
        userId: " user-123 ",
        name: "  PSB Admin  ",
        email: "ADMIN@EXAMPLE.COM ",
      }),
    ).toEqual({
      userId: "user-123",
      name: "PSB Admin",
      email: "admin@example.com",
    });

    expect(
      updateUserStatusInputSchema.parse({
        userId: "user-123",
        status: "temporary_disabled",
        banExpires: "2026-07-01T00:00:00.000Z",
        confirmation: " Target@Example.com ",
      }),
    ).toEqual({
      userId: "user-123",
      status: "temporary_disabled",
      banExpires: new Date("2026-07-01T00:00:00.000Z"),
      confirmation: "target@example.com",
    });

    expect(
      revokeUserSessionsInputSchema.parse({
        userId: " user-123 ",
        confirmation: " Target@Example.com ",
      }),
    ).toEqual({
      userId: "user-123",
      confirmation: "target@example.com",
    });

    expect(() =>
      updateUserStatusInputSchema.parse({
        userId: "user-123",
        status: "temporary_disabled",
        confirmation: "target@example.com",
      }),
    ).toThrow();
  });

  test("keeps role scope helper copy available for each supported role", () => {
    expect(Object.keys(USER_ROLE_SCOPE).sort()).toEqual([
      "admin",
      "editor",
      "sales",
    ]);
    expect(USER_ROLE_SCOPE.admin).toContain("MVP-1");
    expect(USER_ROLE_SCOPE.editor).toContain("media");
    expect(USER_ROLE_SCOPE.sales).toContain("lead");
  });

  test("counts only active Admin accounts for last-admin protection", () => {
    const now = new Date("2026-06-21T00:00:00.000Z");

    expect(
      isActiveAdminAccount(
        {
          role: "admin",
          banned: false,
          banExpires: null,
        },
        now,
      ),
    ).toBe(true);

    expect(
      isActiveAdminAccount(
        {
          role: "admin",
          banned: null,
          banExpires: null,
        },
        now,
      ),
    ).toBe(true);

    expect(
      isActiveAdminAccount(
        {
          role: "admin",
          banned: true,
          banExpires: null,
        },
        now,
      ),
    ).toBe(false);

    expect(
      isActiveAdminAccount(
        {
          role: "admin",
          banned: true,
          banExpires: new Date("2026-06-20T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe(true);

    expect(
      isActiveAdminAccount(
        {
          role: "editor",
          banned: false,
          banExpires: null,
        },
        now,
      ),
    ).toBe(false);
  });

  test("blocks only role and disable changes that would remove the last active Admin", () => {
    expect(
      shouldBlockLastActiveAdminRoleChange({
        currentRole: "admin",
        nextRole: "editor",
        isTargetActive: true,
        otherActiveAdminCount: 0,
      }),
    ).toBe(true);

    expect(
      shouldBlockLastActiveAdminRoleChange({
        currentRole: "admin",
        nextRole: "sales",
        isTargetActive: true,
        otherActiveAdminCount: 1,
      }),
    ).toBe(false);

    expect(
      shouldBlockLastActiveAdminRoleChange({
        currentRole: "admin",
        nextRole: "admin",
        isTargetActive: true,
        otherActiveAdminCount: 0,
      }),
    ).toBe(false);

    expect(
      shouldBlockLastActiveAdminDisable({
        currentRole: "admin",
        isTargetActive: true,
        otherActiveAdminCount: 0,
      }),
    ).toBe(true);

    expect(
      shouldBlockLastActiveAdminDisable({
        currentRole: "admin",
        isTargetActive: false,
        otherActiveAdminCount: 0,
      }),
    ).toBe(false);
  });

  test("maps auth rows to safe list items with role and status labels", () => {
    const active = toUserAccountListItem({
      id: "user-1",
      name: "PSB Editor",
      email: "editor@example.com",
      role: "editor",
      banned: false,
      banReason: null,
      banExpires: null,
      updatedAt: new Date("2026-06-21T00:00:00.000Z"),
    });

    expect(active).toMatchObject({
      id: "user-1",
      name: "PSB Editor",
      email: "editor@example.com",
      role: "editor",
      roleLabel: "Biên tập viên",
      status: "active",
      statusLabel: "Đang hoạt động",
    });

    const disabled = toUserAccountListItem({
      ...active,
      id: "user-2",
      role: "sales",
      banned: true,
      banReason: "disabled_by_admin",
      banExpires: null,
    });

    expect(disabled).toMatchObject({
      role: "sales",
      roleLabel: "Kinh doanh",
      status: "disabled",
      statusLabel: "Đã vô hiệu hóa",
    });
    const temporarilyDisabled = toUserAccountListItem({
      ...active,
      id: "user-3",
      role: "editor",
      banned: true,
      banReason: "temporary_disabled_by_admin",
      banExpires: new Date("2026-07-22T00:00:00.000Z"),
    });

    expect(temporarilyDisabled).toMatchObject({
      status: "temporary_disabled",
      statusLabel: "Tam vo hieu hoa",
    });
  });

  test("defines dedicated user audit schema and sanitized change contracts", () => {
    expect(USER_AUDIT_CHANGE_TYPES).toEqual([
      "created",
      "profile_updated",
      "email_updated",
      "role_updated",
      "status_updated",
      "sessions_revoked",
    ]);

    expect(userAuditEvents.actorUserId.name).toBe("actor_user_id");
    expect(userAuditEvents.targetUserId.name).toBe("target_user_id");
    expect(userAuditEvents.targetEmailSnapshot.name).toBe(
      "target_email_snapshot",
    );
    expect(userAuditEvents.previousSnapshot.name).toBe("previous_snapshot");
    expect(userAuditEvents.newSnapshot.name).toBe("new_snapshot");
    expect(readProjectFile("src/db/schema/user-audit.ts")).toContain(
      "user_audit_events_change_type_check",
    );
    expect(readProjectFile("drizzle/0029_user_audit_change_type_check.sql"))
      .toContain("user_audit_events_change_type_check");

    const sanitized = sanitizeUserAuditSnapshot({
      name: "PSB User",
      temporaryPassword: "TempPass123!",
      passwordHash: "hash-value",
      nested: {
        sessionToken: "session-token-value",
        cookie: "psb_session=secret-cookie",
        safe: "visible",
      },
      list: [{ resetToken: "reset-token-value", note: "kept" }],
    });
    const serialized = JSON.stringify(sanitized);

    expect(serialized).toContain("PSB User");
    expect(serialized).toContain("visible");
    expect(serialized).toContain("kept");
    expect(serialized).not.toContain("TempPass123");
    expect(serialized).not.toContain("hash-value");
    expect(serialized).not.toContain("session-token-value");
    expect(serialized).not.toContain("secret-cookie");
    expect(serialized).not.toContain("reset-token-value");
  });

  test("exposes detail, audit and session query helpers for detailed user management", () => {
    expect(typeof getUserAccountDetail).toBe("function");
    expect(typeof listUserAuditEvents).toBe("function");
    expect(typeof getUserSessionSummary).toBe("function");
  });

  test("keeps failed or blocked detailed mutations ahead of writes and audit rows", () => {
    const service = readProjectFile("src/server/users/service.ts");
    const profileStart = service.indexOf("export async function updateInternalUserProfile");
    const statusStart = service.indexOf("export async function updateInternalUserStatus");
    const revokeStart = service.indexOf("export async function revokeUserSessions");
    const profileBody = service.slice(profileStart, statusStart);
    const statusBody = service.slice(statusStart, revokeStart);
    const revokeBody = service.slice(revokeStart);

    const profileDuplicateGuard = profileBody.indexOf(
      "fieldErrors: { email: duplicateEmailMessage }",
    );
    expect(profileDuplicateGuard).toBeGreaterThan(-1);
    expect(profileDuplicateGuard).toBeLessThan(profileBody.indexOf(".update(user)"));
    expect(profileDuplicateGuard).toBeLessThan(
      profileBody.indexOf("recordUserAuditEvent"),
    );

    expect(statusBody).toContain(
      'input.status === "disabled" || input.status === "temporary_disabled"',
    );
    const selfStatusGuard = statusBody.indexOf(
      "targetUser.id === actor.id && nextIsDisabled",
    );
    const lastAdminStatusGuard = statusBody.indexOf(
      "shouldBlockLastActiveAdminDisable",
    );
    expect(selfStatusGuard).toBeGreaterThan(-1);
    expect(lastAdminStatusGuard).toBeGreaterThan(-1);
    expect(selfStatusGuard).toBeLessThan(statusBody.indexOf(".update(user)"));
    expect(lastAdminStatusGuard).toBeLessThan(statusBody.indexOf(".update(user)"));
    expect(lastAdminStatusGuard).toBeLessThan(
      statusBody.indexOf("recordUserAuditEvent"),
    );

    const selfRevokeGuard = revokeBody.indexOf("targetUser.id === actor.id");
    expect(selfRevokeGuard).toBeGreaterThan(-1);
    expect(selfRevokeGuard).toBeLessThan(revokeBody.indexOf("tx.delete(session)"));
    expect(selfRevokeGuard).toBeLessThan(revokeBody.indexOf("recordUserAuditEvent"));
  });
});

test.describe("admin user management UX foundation", () => {
  test("uses shared badges and field-level message primitives", () => {
    const roleBadge = readProjectFile("src/components/admin/users/UserRoleBadge.astro");
    const statusBadge = readProjectFile(
      "src/components/admin/users/UserStatusBadge.astro",
    );
    const createUserForm = readProjectFile(
      "src/components/admin/users/CreateUserForm.astro",
    );
    const inlineMessage = readProjectFile(
      "src/components/admin/common/AdminInlineMessage.astro",
    );
    const roleAssignmentForm = readProjectFile(
      "src/components/admin/users/RoleAssignmentForm.astro",
    );
    const disableUserForm = readProjectFile(
      "src/components/admin/users/DisableUserForm.astro",
    );
    const userAccountList = readProjectFile(
      "src/components/admin/users/UserAccountList.astro",
    );
    const userDetailPage = readProjectFile("src/pages/admin/users/[id].astro");
    const userStatusForm = readProjectFile(
      "src/components/admin/users/UserStatusForm.astro",
    );
    const userSessionSummary = readProjectFile(
      "src/components/admin/users/UserSessionSummary.astro",
    );
    const userAuditList = readProjectFile(
      "src/components/admin/users/UserAuditList.astro",
    );
    const userQueries = readProjectFile("src/server/users/queries.ts");
    const userActions = readProjectFile("src/actions/users.ts");

    expect(roleBadge).toContain("AdminStatusBadge");
    expect(statusBadge).toContain("AdminStatusBadge");
    expect(createUserForm).toContain("AdminInlineMessage");
    expect(createUserForm).toContain("admin-field-message-error");
    expect(createUserForm).toContain('aria-invalid={nameError ? "true" : undefined}');
    expect(createUserForm).toContain("passwordDescriptionIds");
    expect(inlineMessage).toContain("role={messageRole}");
    expect(inlineMessage).toContain("aria-live={liveMode}");
    expect(roleAssignmentForm).toContain("admin-field-message-error");
    expect(roleAssignmentForm).toContain("admin-button-primary");
    expect(disableUserForm).toContain("admin-field-message-error");
    expect(userAccountList).toContain("/admin/users/${account.id}");
    expect(userDetailPage).toContain("requireRole(ADMIN_ONLY_ROLES");
    expect(userDetailPage).toContain("getUserAccountDetail");
    expect(userDetailPage).toContain("listUserAuditEvents");
    expect(userDetailPage).toContain("getUserSessionSummary");
    expect(userAuditList).toContain("event.targetLabel");
    expect(userAuditList).toContain("buildAuditPageHref");
    expect(userAuditList).toContain("sanitizeUserAuditSnapshot");
    expect(userQueries).toContain("Number.isFinite(page)");
    expect(userQueries).toContain("MAX_USER_AUDIT_PAGE");
    expect(userStatusForm).toContain("Khong the vo hieu hoa chinh ban");
    expect(userStatusForm).toContain("account.email");
    expect(userStatusForm).toContain("aria-describedby");
    expect(userStatusForm).toContain("formatDateTimeLocal");
    expect(userSessionSummary).toContain("isSelf ?");
    expect(userSessionSummary).toContain("Khong the thu hoi phien");
    expect(userSessionSummary).toContain("aria-describedby");
    expect(userActions).toContain("updateUserProfile");
    expect(userActions).toContain("updateUserStatus");
    expect(userActions).toContain("revokeUserSessions");
  });
});

test.describe("admin user management by role", () => {
  test.beforeAll(async () => {
    if (usersEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        usersReady = true;
      } catch (error) {
        usersSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed user management E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(usersEnvConfigured).toBe(true);
    expect(usersSetupError).toBeUndefined();
    expect(usersReady).toBe(true);
  });

  test("Admin can view, create, change role, reject duplicate, and disable an account", async ({
    browser,
    page,
  }) => {
    skipWhenUsersUnavailable();

    const runId = randomUUID();
    const createdEmail = `psb-e2e-user-${runId}@example.com`;
    const updatedEmail = `psb-e2e-user-updated-${runId}@example.com`;
    const temporaryPassword = `TempPass${runId.slice(0, 8)}!`;

    try {
      await cleanupDisposableUserAccounts([createdEmail, updatedEmail]);

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    await page.goto("/admin/users");

    await expect(
      page.getByRole("heading", { name: "Người dùng & phân quyền" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Danh sách tài khoản" }))
      .toBeVisible();
    await expect(page.getByText(TEST_ADMIN_EMAIL)).toBeVisible();

    const deniedSetRoleResponse = await page.request.post("/api/auth/admin/set-role", {
      data: {
        userId: "missing-user",
        role: "editor",
      },
    });
    expect(deniedSetRoleResponse.status()).toBe(403);

    const adminRow = page.getByRole("row", { name: emailRowName(TEST_ADMIN_EMAIL) });
    await expect(adminRow).toContainText("Không thể vô hiệu hóa chính bạn.");
    await expect(
      adminRow.getByRole("button", { name: new RegExp(`Vô hiệu hóa ${TEST_ADMIN_EMAIL}`, "i") }),
    ).toHaveCount(0);
    const adminUserId = await adminRow
      .locator('[data-role-assignment-form] input[name="userId"]')
      .inputValue();
    const deniedBanResponse = await page.request.post("/api/auth/admin/ban-user", {
      data: {
        userId: adminUserId,
      },
    });
    expect(deniedBanResponse.status()).toBe(403);

    await adminRow.locator('select[name="role"]').selectOption("editor");
    await adminRow.locator("[data-role-submit]").click();
    await expect(adminRow.locator('select[name="role"]')).toHaveValue("admin");
    await expect(adminRow.locator('[id$="-message"]')).toContainText("Admin");

    await adminRow.getByRole("link", { name: "Mo chi tiet" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/users/${adminUserId}(?:[?#]|$)`));
    await expect(
      page.getByText("Khong the thu hoi phien dang nhap cua chinh ban tai day."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Thu hoi phien" })).toHaveCount(0);
    await page.getByLabel("Trang thai").selectOption("disabled");
    await page
      .getByLabel(new RegExp(`Xac nhan email ${TEST_ADMIN_EMAIL} khi vo hieu hoa`, "i"))
      .fill(TEST_ADMIN_EMAIL);
    await page.getByRole("button", { name: "Luu trang thai" }).click();
    await expect(
      page.getByText("Khong the vo hieu hoa tai khoan dang dang nhap."),
    ).toBeVisible();

    await page.goto("/admin/users");

    const createUserForm = getCreateUserForm(page);
    await createUserForm.getByLabel("Tên hiển thị").fill("PSB E2E Created User");
    await createUserForm.getByLabel("Email", { exact: true }).fill(createdEmail);
    await createUserForm.getByLabel("Vai trò").selectOption("sales");
    await createUserForm.getByLabel("Mật khẩu tạm thời").fill(temporaryPassword);
    await createUserForm.getByRole("button", { name: "Tạo tài khoản" }).click();

    const createdRow = page.getByRole("row", { name: emailRowName(createdEmail) });
    await expect(createdRow).toContainText("Kinh doanh");
    await expect(createdRow).toContainText("Đang hoạt động");

    await createdRow.getByRole("link", { name: "Mo chi tiet" }).click();
    await expect(page).toHaveURL(/\/admin\/users\/[^/]+(?:[?#]|$)/);
    await expect(
      page.getByRole("heading", { name: "PSB E2E Created User" }),
    ).toBeVisible();
    const detailUserId = new URL(page.url()).pathname.split("/").pop() ?? "";
    expect(await countUserAuditRows(detailUserId, "created")).toBe(1);
    const auditCountBeforeDuplicateProfile = await countUserAuditRows(detailUserId);
    const profileForm = page.locator("form").filter({
      has: page.getByRole("button", { name: "Luu ho so" }),
    });
    const auditRegion = page.getByRole("region", {
      name: "Lich su thay doi nguoi dung",
    });

    await profileForm.getByLabel("Ten hien thi").fill("PSB E2E Updated User");
    await profileForm.getByLabel("Email", { exact: true }).fill(TEST_ADMIN_EMAIL);
    await profileForm.getByRole("button", { name: "Luu ho so" }).click();
    await expect(
      page.locator(".admin-field-message-error").filter({ hasText: "Email" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "PSB E2E Created User" }),
    ).toBeVisible();
    await expect(auditRegion.getByRole("row", { name: /Cap nhat email/ })).toHaveCount(0);
    expect(await countUserAuditRows(detailUserId)).toBe(auditCountBeforeDuplicateProfile);

    await profileForm.getByLabel("Ten hien thi").fill("PSB E2E Updated User");
    await profileForm.getByLabel("Email", { exact: true }).fill(updatedEmail);
    await profileForm.getByRole("button", { name: "Luu ho so" }).click();
    await expect(page.getByText("Ho so tai khoan da duoc cap nhat.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "PSB E2E Updated User" }),
    ).toBeVisible();
    await expect(auditRegion.getByRole("row", { name: /Cap nhat email/ })).toBeVisible();
    expect(await countUserAuditRows(detailUserId, "email_updated")).toBe(1);

    await page.getByLabel("Trang thai").selectOption("temporary_disabled");
    await page.getByLabel("Het han tam vo hieu hoa").fill("2026-07-15T10:30");
    await page
      .getByLabel(new RegExp(`Xac nhan email ${updatedEmail} khi vo hieu hoa`, "i"))
      .fill(updatedEmail);
    await page.getByRole("button", { name: "Luu trang thai" }).click();
    await expect(page.getByText("Tam vo hieu hoa").first()).toBeVisible();
    await expect(auditRegion.getByRole("row", { name: /Cap nhat trang thai/ }).first()).toBeVisible();

    const tempDisabledContext = await browser.newContext();
    try {
      const tempDisabledPage = await tempDisabledContext.newPage();
      await expectSignInDenied(tempDisabledPage, updatedEmail, temporaryPassword);
    } finally {
      await tempDisabledContext.close();
    }

    await page.getByLabel("Trang thai").selectOption("active");
    await page.getByRole("button", { name: "Luu trang thai" }).click();
    await expect(page.getByText("Trang thai tai khoan da duoc cap nhat.")).toBeVisible();
    expect(await countUserAuditRows(detailUserId, "status_updated")).toBe(2);
    const profileActionPath = await page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Luu ho so" }) })
      .getAttribute("action");
    const statusActionPath = await page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Luu trang thai" }) })
      .getAttribute("action");
    const revokeActionPath = await page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Thu hoi phien" }) })
      .getAttribute("action");
    expect(profileActionPath).toBeTruthy();
    expect(statusActionPath).toBeTruthy();
    expect(revokeActionPath).toBeTruthy();
    const profileActionUrl = new URL(profileActionPath ?? "", page.url()).toString();
    const statusActionUrl = new URL(statusActionPath ?? "", page.url()).toString();
    const revokeActionUrl = new URL(revokeActionPath ?? "", page.url()).toString();

    await page.goto("/admin/users");
    const updatedRow = page.getByRole("row", { name: emailRowName(updatedEmail) });
    await expect(updatedRow).toContainText("PSB E2E Updated User");

    const createdContext = await browser.newContext();
    const createdSessionPage = await createdContext.newPage();

    try {
      await signIn(createdSessionPage, updatedEmail, temporaryPassword);

      await updatedRow.locator('select[name="role"]').selectOption("editor");
      await updatedRow.locator("[data-role-submit]").click();

      await expect(updatedRow.locator('select[name="role"]')).toHaveValue("editor");

      const roleActionPath = await updatedRow
        .locator("[data-role-assignment-form]")
        .getAttribute("action");
      expect(roleActionPath).toBeTruthy();
      const roleActionUrl = new URL(roleActionPath ?? "", page.url()).toString();
      const createdUserId = await updatedRow
        .locator('[data-role-assignment-form] input[name="userId"]')
        .inputValue();

      await createdSessionPage.goto("/admin");
      const changedUserNav = createdSessionPage.getByRole("navigation", {
        name: "Điều hướng quản trị",
      });
      await expect(
        changedUserNav.getByRole("link", { name: "Quản lý trang" }),
      ).toBeVisible();
      await expect(
        changedUserNav.getByRole("link", { name: "Lead tư vấn" }),
      ).toHaveCount(0);
      await expect(
        changedUserNav.getByRole("link", { name: "Người dùng & phân quyền" }),
      ).toHaveCount(0);

      await createdSessionPage.goto("/admin/pages");
      await expect(createdSessionPage).toHaveURL(/\/admin\/pages(?:[/?#]|$)/);
      await createdSessionPage.goto("/admin/leads");
      await expect(createdSessionPage).toHaveURL(/\/admin\/no-permission/);

      await expectDirectRoleChangeDenied(
        browser,
        roleActionUrl,
        createdUserId,
        TEST_EDITOR_EMAIL,
        TEST_EDITOR_PASSWORD,
      );
      await expectDirectRoleChangeDenied(
        browser,
        roleActionUrl,
        createdUserId,
        TEST_SALES_EMAIL,
        TEST_SALES_PASSWORD,
      );
      const directUserActionCases: Array<{
        actionUrl: string;
        form: Record<string, string>;
      }> = [
        {
          actionUrl: profileActionUrl,
          form: {
            userId: detailUserId,
            name: "Blocked Direct Update",
            email: updatedEmail,
          },
        },
        {
          actionUrl: statusActionUrl,
          form: {
            userId: detailUserId,
            status: "disabled",
            confirmation: updatedEmail,
          },
        },
        {
          actionUrl: revokeActionUrl,
          form: {
            userId: detailUserId,
            confirmation: updatedEmail,
          },
        },
      ];
      const nonAdminActors = [
        { email: TEST_EDITOR_EMAIL, password: TEST_EDITOR_PASSWORD },
        { email: TEST_SALES_EMAIL, password: TEST_SALES_PASSWORD },
      ];

      for (const actionCase of directUserActionCases) {
        for (const actor of nonAdminActors) {
          await expectDirectUserActionDenied(
            browser,
            actionCase.actionUrl,
            actionCase.form,
            actor.email,
            actor.password,
          );
        }

        await expectDirectUserActionDeniedUnauthenticated(
          browser,
          actionCase.actionUrl,
          actionCase.form,
        );
      }
      await page.goto("/admin/users");
      await expect(updatedRow.locator('select[name="role"]')).toHaveValue("editor");
      expect(await countUserAuditRows(detailUserId, "role_updated")).toBe(1);

      const duplicateCreateUserForm = getCreateUserForm(page);
      await duplicateCreateUserForm.getByLabel("Tên hiển thị").fill("Duplicate User");
      await duplicateCreateUserForm.getByLabel("Email", { exact: true }).fill(updatedEmail);
      await duplicateCreateUserForm.getByLabel("Vai trò").selectOption("editor");
      await duplicateCreateUserForm.getByLabel("Mật khẩu tạm thời").fill("AnotherTemp123");
      await duplicateCreateUserForm.getByRole("button", { name: "Tạo tài khoản" }).click();

      await expect(page.getByText("Email này đã được sử dụng.")).toBeVisible();
      await expect(page.getByRole("row", { name: emailRowName(updatedEmail) })).toHaveCount(1);

      await updatedRow
        .getByLabel(`Nhập email ${updatedEmail} để xác nhận`)
        .fill(updatedEmail);
      await updatedRow
        .getByRole("button", { name: `Vô hiệu hóa ${updatedEmail}` })
        .click();

      await expect(updatedRow).toContainText("Đã vô hiệu hóa");
      expect(await countUserAuditRows(detailUserId, "status_updated")).toBe(3);

      await createdSessionPage.goto("/admin");
      await expect(createdSessionPage).toHaveURL(/\/admin\/login(?:[/?#]|$)/);
    } finally {
      await createdContext.close();
    }

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);

    await page.getByLabel("Email").fill(updatedEmail);
    await page.getByLabel("Mật khẩu").fill(temporaryPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page.getByText("Email hoặc mật khẩu không đúng.")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
    } finally {
      await cleanupDisposableUserAccounts([createdEmail, updatedEmail]);
      await closeTestDb();
    }
  });

  test("Editor and Sales cannot direct-open User Management or see account data", async ({
    page,
  }) => {
    skipWhenUsersUnavailable();

    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText(TEST_ADMIN_EMAIL)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tạo tài khoản" })).toHaveCount(0);
    await page.goto("/admin/users/blocked-target");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText(TEST_ADMIN_EMAIL)).toHaveCount(0);

    await page.getByRole("button", { name: "Đăng xuất" }).click();

    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText(TEST_ADMIN_EMAIL)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tạo tài khoản" })).toHaveCount(0);
    await page.goto("/admin/users/blocked-target");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText(TEST_ADMIN_EMAIL)).toHaveCount(0);
  });
});
