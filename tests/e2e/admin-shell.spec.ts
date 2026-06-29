import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  canAccessAdminRoute,
  getAdminNavItemsForRole,
  getAdminRouteAccess,
} from "../../src/server/auth/permissions";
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

const ADMIN_NAV_HREFS = [
  "/admin",
  "/admin/settings",
  "/admin/pages",
  "/admin/pricing",
  "/admin/samples",
  "/admin/knowledge",
  "/admin/faqs",
  "/admin/team-timeline",
  "/admin/free-resources",
  "/admin/leads",
  "/admin/media",
  "/admin/users",
  "/admin/revisions",
];

const EDITOR_NAV_HREFS = [
  "/admin",
  "/admin/pages",
  "/admin/pricing",
  "/admin/samples",
  "/admin/knowledge",
  "/admin/faqs",
  "/admin/team-timeline",
  "/admin/free-resources",
  "/admin/media",
  "/admin/revisions",
];

const SALES_NAV_HREFS = ["/admin", "/admin/leads"];

const ADMIN_NAV_LABELS = [
  "Tổng quan",
  "Cài đặt website",
  "Quản lý trang",
  "Gói dịch vụ & bảng giá",
  "Website mẫu",
  "Kiến thức",
  "FAQ",
  "Team & Timeline",
  "Tài liệu miễn phí",
  "Lead tư vấn",
  "Media",
  "Người dùng & phân quyền",
  "Lịch sử chỉnh sửa",
];

const EDITOR_NAV_LABELS = [
  "Tổng quan",
  "Quản lý trang",
  "Gói dịch vụ & bảng giá",
  "Website mẫu",
  "Kiến thức",
  "FAQ",
  "Team & Timeline",
  "Tài liệu miễn phí",
  "Media",
  "Lịch sử chỉnh sửa",
];

const SALES_NAV_LABELS = ["Tổng quan", "Lead tư vấn"];

const adminSourceRoot = join(process.cwd(), "src", "components", "admin");
const adminPageRoot = join(process.cwd(), "src", "pages", "admin");

function readProjectFile(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function collectAstroFiles(root: string): string[] {
  return readdirSync(root).flatMap((entry) => {
    const path = join(root, entry);
    const stat = statSync(path);

    if (stat.isDirectory()) {
      return collectAstroFiles(path);
    }

    return path.endsWith(".astro") ? [path] : [];
  });
}

function extractStaticClassTokens(source: string) {
  const classes = new Set<string>();
  const classAttributePattern = /\bclass=(["'])(.*?)\1/gs;

  for (const match of source.matchAll(classAttributePattern)) {
    const classValue = match[2] ?? "";
    for (const className of classValue.split(/\s+/)) {
      if (className) {
        classes.add(className);
      }
    }
  }

  return classes;
}

const roleShellEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

let roleShellReady = false;
let roleShellSetupError: unknown;

function skipWhenRoleShellUnavailable() {
  test.skip(!roleShellReady, "Database-backed role shell E2E environment is required");
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
}

async function expectFocusedAndVisible(locator: Locator) {
  await expect(locator).toBeFocused();
  await expect(locator).toBeVisible();
}

async function expectMinTouchTarget(locator: Locator) {
  const box = await locator.boundingBox();

  expect(box).not.toBeNull();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
}

async function expectKeyboardFocusOrder(page: Page, navLabels: readonly string[]) {
  await page.evaluate(() => {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) {
      activeElement.blur();
    }
  });

  await page.keyboard.press("Tab");
  await expectFocusedAndVisible(page.getByRole("link", { name: "PSB Admin" }));

  for (const label of navLabels) {
    await page.keyboard.press("Tab");
    await expectFocusedAndVisible(page.getByRole("link", { name: label }));
  }

  await page.keyboard.press("Tab");
  await expectFocusedAndVisible(
    page.getByRole("link", { name: "Mở website công khai PSB" }),
  );

  await page.keyboard.press("Tab");
  await expectFocusedAndVisible(page.getByRole("button", { name: "Đăng xuất" }));
}

test.describe("admin route permission model", () => {
  test("maps route access by role without loose prefix matches or unknown-route access", () => {
    expect(canAccessAdminRoute("admin", "/admin/settings")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/settings")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/settings")).toBe(false);

    expect(canAccessAdminRoute("editor", "/admin/pages")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/pages")).toBe(false);

    expect(canAccessAdminRoute("editor", "/admin/team-timeline")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/team-timeline")).toBe(false);

    expect(canAccessAdminRoute("sales", "/admin/leads")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/leads")).toBe(false);

    expect(getAdminRouteAccess("/admin/pages-old")).toBeNull();
    expect(canAccessAdminRoute("admin", "/admin/pages-old")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/pages-old")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/unknown")).toBe(false);
  });

  test("shapes navigation exactly for Admin, Editor, and Sales", () => {
    expect(getAdminNavItemsForRole("admin").map((item) => item.href)).toEqual(
      ADMIN_NAV_HREFS,
    );

    expect(getAdminNavItemsForRole("editor").map((item) => item.href)).toEqual(
      EDITOR_NAV_HREFS,
    );

    expect(getAdminNavItemsForRole("sales").map((item) => item.href)).toEqual(
      SALES_NAV_HREFS,
    );
  });
});

test.describe("admin UX foundation contracts", () => {
  test("marks admin layout as a neutral workspace and exposes shared primitives", () => {
    const adminLayout = readProjectFile("src/layouts/AdminLayout.astro");
    const globalCss = readProjectFile("src/styles/global.css");

    expect(adminLayout).toContain("admin-workspace");
    expect(globalCss).toContain(".admin-workspace");
    expect(globalCss).toContain(".admin-panel");
    expect(globalCss).toContain(".admin-button-primary");
    expect(globalCss).toContain(".admin-button-secondary");
    expect(globalCss).toContain(".admin-button-danger");
    expect(globalCss).toContain(".admin-inline-message");
    expect(globalCss).toContain(".admin-status-badge");
    expect(globalCss).toContain("min-height: 44px");
  });

  test("keeps admin class tokens free from landing-page presentation patterns", () => {
    const files = [
      ...collectAstroFiles(adminSourceRoot),
      ...collectAstroFiles(adminPageRoot),
    ];
    const forbiddenClassTokens = [
      "section-band",
      "image-grid-bg",
      "hero",
      "text-5xl",
      "text-6xl",
      "rounded-3xl",
    ];

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const classTokens = extractStaticClassTokens(source);

      for (const className of classTokens) {
        expect(
          forbiddenClassTokens,
          `${file} must not use landing-page class ${className}`,
        ).not.toContain(className);
        expect(
          className.startsWith("bg-gradient"),
          `${file} must not use gradient class ${className}`,
        ).toBe(false);
      }
    }
  });
});

test.describe("admin shell by role", () => {
  test.beforeAll(async () => {
    if (roleShellEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        roleShellReady = true;
      } catch (error) {
        roleShellSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed role shell E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(roleShellEnvConfigured).toBe(true);
    expect(roleShellSetupError).toBeUndefined();
    expect(roleShellReady).toBe(true);
  });

  test("Admin sees the shell and all MVP-1 navigation", async ({ page }) => {
    skipWhenRoleShellUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);

    await expect(page.getByRole("banner")).toContainText(TEST_ADMIN_EMAIL);
    await expect(page.getByText("Quản trị viên", { exact: true })).toBeVisible();
    const adminNav = page.getByRole("navigation", { name: "Điều hướng quản trị" });
    await expect(adminNav).toBeVisible();
    await expect(adminNav.getByRole("link")).toHaveText(ADMIN_NAV_LABELS);
    await expect(page.getByRole("link", { name: "Tổng quan" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await expectMinTouchTarget(page.getByRole("link", { name: "PSB Admin" }));
    await expectMinTouchTarget(
      adminNav.getByRole("link", { name: ADMIN_NAV_LABELS[0] }),
    );
    await expectMinTouchTarget(
      page.getByRole("link", { name: "Má»Ÿ website cÃ´ng khai PSB" }),
    );
    await expectMinTouchTarget(page.getByRole("button", { name: "ÄÄƒng xuáº¥t" }));

    await expectKeyboardFocusOrder(page, ADMIN_NAV_LABELS);

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("Editor sees content navigation and cannot direct-open leads", async ({ page }) => {
    skipWhenRoleShellUnavailable();

    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);

    await expect(page.getByText("Biên tập viên", { exact: true })).toBeVisible();
    const editorNav = page.getByRole("navigation", { name: "Điều hướng quản trị" });
    await expect(editorNav.getByRole("link")).toHaveText(EDITOR_NAV_LABELS);

    await page.goto("/admin/leads");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByRole("heading", { name: "Không có quyền truy cập" }))
      .toBeVisible();
    await expect(page.getByText("Dữ liệu lead")).toHaveCount(0);
    await page.goto("/admin/leads/lead-a");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByText("lead-a")).toHaveCount(0);
  });

  test("Sales sees lead navigation and cannot direct-open content", async ({ page }) => {
    skipWhenRoleShellUnavailable();

    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);

    await expect(page.getByText("Kinh doanh", { exact: true })).toBeVisible();
    const salesNav = page.getByRole("navigation", { name: "Điều hướng quản trị" });
    await expect(salesNav.getByRole("link")).toHaveText(SALES_NAV_LABELS);

    await page.goto("/admin/pages");
    await expect(page).toHaveURL(/\/admin\/no-permission/);
    await expect(page.getByRole("heading", { name: "Không có quyền truy cập" }))
      .toBeVisible();
    await expect(page.getByText("Draft content")).toHaveCount(0);
  });
});
