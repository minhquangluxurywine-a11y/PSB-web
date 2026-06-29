import { test, expect } from "@playwright/test";

import {
  closeTestDb,
  ensureTestAdminAccount,
  hasTestAdminCredentials,
  TEST_ADMIN_EMAIL,
  TEST_ADMIN_PASSWORD,
} from "../support/admin-account";
import { SESSION_EXPIRES_IN_SECONDS } from "../../src/server/auth/session-policy";

const authEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasTestAdminCredentials(),
);

let authReady = false;
let authSetupError: unknown;

function skipWhenAuthUnavailable() {
  test.skip(!authReady, "Database-backed auth E2E environment is required");
}

test.describe("admin authentication", () => {
  test.beforeAll(async () => {
    if (authEnvConfigured) {
      try {
        await ensureTestAdminAccount();
        authReady = true;
      } catch (error) {
        authSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed auth E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(authEnvConfigured).toBe(true);
    expect(authSetupError).toBeUndefined();
    expect(authReady).toBe(true);
  });

  test("keeps public routes accessible without authentication", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/PSB|Personal Branding|Website/i);
    await expect(page).not.toHaveURL(/\/admin\/login/);
  });

  test("redirects unauthenticated admin access to login without rendering admin data", async ({
    page,
  }) => {
    skipWhenAuthUnavailable();

    const response = await page.request.get("/admin", { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toContain("/admin/login");
    expect(await response.text()).not.toContain("Không gian quản trị PSB");

    await page.goto("/admin");

    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(page.getByRole("heading", { name: "Đăng nhập quản trị" }))
      .toBeVisible();
    await expect(page.getByText("Không gian quản trị PSB")).not
      .toBeVisible();
  });

  test("keeps the configured session expiry at 24 hours", async () => {
    expect(SESSION_EXPIRES_IN_SECONDS).toBe(60 * 60 * 24);
  });

  test("shows a generic Vietnamese error for invalid credentials", async ({
    page,
  }) => {
    skipWhenAuthUnavailable();

    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("missing@example.com");
    await page.getByLabel("Mật khẩu").fill("WrongPassword123!");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page.getByText("Email hoặc mật khẩu không đúng."))
      .toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("missing@example.com");
    await expect(page.getByLabel("Mật khẩu")).toHaveValue("");
  });

  test("signs in with a valid internal account, restores return URL, and logs out", async ({
    page,
  }) => {
    skipWhenAuthUnavailable();

    await page.goto("/admin?from=e2e");
    await expect(page).toHaveURL(/\/admin\/login/);

    await page.getByLabel("Email").fill(TEST_ADMIN_EMAIL);
    await page.getByLabel("Mật khẩu").fill(TEST_ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/admin\?from=e2e$/);
    await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Dashboard vận hành" }))
      .toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();

    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
